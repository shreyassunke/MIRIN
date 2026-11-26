import { HEIGHT_KEY, type Gender } from "../../lib/body";
import { db, type Exercise } from "../../db/db";
import { regionForExercise } from "../../lib/muscleRegions";
import { AGE_KEY, GENDER_KEY } from "../../lib/profile";
import { toLocalISODate } from "../../lib/rotation";
import {
  DAYS_KEY,
  EQUIPMENT_KEY,
  INJURIES_KEY,
  TRAINING_AGE_KEY,
  parseDays,
  parseEquipment,
  parseTrainingAge,
} from "./survey";
import type { BlueprintInputs, NutritionDay, SetSample } from "./types";
import type { Unit } from "../../lib/units";

function settingMap(rows: { key: string; value: string }[]): Map<string, string> {
  return new Map(rows.map((row) => [row.key, row.value]));
}

function latestReading(
  entries: { fieldId: string; dateKey: string; value: number }[],
  fieldId: string,
  today: string,
): number | null {
  const rows = entries
    .filter((row) => row.fieldId === fieldId && row.dateKey <= today && row.value > 0)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return rows.length ? rows[rows.length - 1].value : null;
}

/**
 * The only blueprint function that reads the database.
 * `now` is injectable so a test can pin the calendar day.
 */
export async function gatherInputs(now = new Date()): Promise<BlueprintInputs> {
  const today = toLocalISODate(now);
  const [settings, entries, nutrition, sessions, logs, exercises] = await Promise.all([
    db.settings.toArray(),
    db.measurementEntries.toArray(),
    db.nutritionLogs.toArray(),
    db.sessions.toArray(),
    db.setLogs.toArray(),
    db.exercises.toArray(),
  ]);
  const saved = settingMap(settings);
  const age = Number(saved.get(AGE_KEY));
  const gender = saved.get(GENDER_KEY);
  const height = Number(saved.get(HEIGHT_KEY));
  const unit = saved.get("unit") === "kg" ? "kg" : "lb";
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const sessionById = new Map(sessions.map((session) => [session.id, session]));

  const sets: SetSample[] = [];
  for (const log of logs) {
    const session = sessionById.get(log.sessionId);
    const exercise = exerciseById.get(log.exerciseId);
    if (!session || !exercise) continue;
    sets.push({
      sessionId: session.id,
      dateKey: toLocalISODate(new Date(session.date)),
      completed: session.completed,
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      region: regionForExercise(exercise as Exercise),
      isWarmup: log.isWarmup === true,
      weightLbs: log.weight,
      reps: log.reps,
    });
  }

  const nutritionDays: NutritionDay[] = nutrition.map((day) => ({
    dateKey: day.id,
    proteinG: day.proteinG,
    calories: day.calories,
  }));

  return {
    now: today,
    unit: unit as Unit,
    ageYears: Number.isInteger(age) && age > 0 ? age : null,
    gender: gender === "male" || gender === "female" ? (gender as Gender) : null,
    heightCm: Number.isFinite(height) && height > 0 ? height : null,
    weights: entries
      .filter((row) => row.fieldId === "body-weight")
      .map((row) => ({ dateKey: row.dateKey, lbs: row.value })),
    waistCm: latestReading(entries, "waist", today),
    neckCm: latestReading(entries, "neck", today),
    hipsCm: latestReading(entries, "hips", today),
    nutrition: nutritionDays,
    sets,
    trainingAge: parseTrainingAge(saved.get(TRAINING_AGE_KEY)),
    daysPerWeek: parseDays(saved.get(DAYS_KEY)),
    equipment: parseEquipment(saved.get(EQUIPMENT_KEY)),
    injuries: saved.get(INJURIES_KEY)?.trim() || null,
  };
}
