import type { RegionId } from "../../lib/muscleRegions";
import type { Unit } from "../../lib/units";
import type { Gender } from "../../lib/body";

export type Confidence = "cited" | "convention" | "estimate";

export const CHAPTERS = [
  { id: "phase", title: "Phase" },
  { id: "nutrition", title: "Nutrition" },
  { id: "training", title: "Training" },
  { id: "recovery", title: "Recovery" },
  { id: "habits", title: "Habits" },
] as const;

export type ChapterId = (typeof CHAPTERS)[number]["id"];

export type NeedId =
  | "height"
  | "weight"
  | "weight-history"
  | "waist"
  | "neck"
  | "hips"
  | "gender"
  | "training-age"
  | "days"
  | "equipment"
  | "injuries";

export type TrainingAge = "under-1" | "1-3" | "3-plus";
export type Equipment = "gym" | "dumbbells" | "bodyweight";
export type PhaseName = "lean-bulk" | "cut" | "recomp";

/** One tailored row. `value` is null while the line is still waiting on `needs`. */
export interface BlueprintLine {
  id: string;
  chapter: ChapterId;
  label: string;
  value: string | null;
  /** How the number was produced. Shown on the entry, not instead of a source. */
  working: string | null;
  sourceIds: string[];
  entryId: string | null;
  confidence: Confidence | null;
  needs?: NeedId[];
}

export interface DatedLbs {
  dateKey: string;
  lbs: number;
}

export interface NutritionDay {
  dateKey: string;
  proteinG: number;
  calories: number;
}

/** One logged set, already joined to its session and exercise. */
export interface SetSample {
  sessionId: string;
  dateKey: string;
  completed: boolean;
  exerciseId: string;
  exerciseName: string;
  region: RegionId | null;
  isWarmup: boolean;
  weightLbs: number;
  reps: number;
}

/** Plain data. `buildBlueprint` does not read the database. */
export interface BlueprintInputs {
  /** Local calendar day the rules are judged against, YYYY-MM-DD. */
  now: string;
  unit: Unit;
  ageYears: number | null;
  gender: Gender | null;
  heightCm: number | null;
  weights: DatedLbs[];
  waistCm: number | null;
  neckCm: number | null;
  hipsCm: number | null;
  nutrition: NutritionDay[];
  sets: SetSample[];
  trainingAge: TrainingAge | null;
  daysPerWeek: number | null;
  equipment: Equipment | null;
  injuries: string | null;
}
