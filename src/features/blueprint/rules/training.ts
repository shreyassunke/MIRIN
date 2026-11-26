import { REGION_LABEL, type RegionId } from "../../../lib/muscleRegions";
import { addDays } from "../dates";
import { formatCount } from "../format";
import { equipmentLabel } from "../survey";
import type { BlueprintInputs, BlueprintLine, SetSample } from "../types";

/** Product priority, then anything else that was actually trained. */
const PRIORITY: RegionId[] = ["rear-delt", "side-delt", "chest"];

const SET_TARGET = 10;

function epley(weightLbs: number, reps: number): number {
  return reps <= 1 ? weightLbs : weightLbs * (1 + reps / 30);
}

function weeklySets(input: BlueprintInputs): Map<RegionId, number> {
  const start = addDays(input.now, -13);
  const counts = new Map<RegionId, number>();
  for (const set of input.sets) {
    if (!set.completed || set.isWarmup || set.region == null) continue;
    if (set.dateKey < start || set.dateKey > input.now) continue;
    counts.set(set.region, (counts.get(set.region) ?? 0) + 1);
  }
  const weekly = new Map<RegionId, number>();
  for (const [region, count] of counts) weekly.set(region, count / 2);
  return weekly;
}

function shortfalls(weekly: Map<RegionId, number>): { region: RegionId; sets: number }[] {
  const rows: { region: RegionId; sets: number }[] = [];
  for (const region of PRIORITY) {
    const sets = weekly.get(region) ?? 0;
    if (sets < SET_TARGET) rows.push({ region, sets });
  }
  const rest = [...weekly.entries()]
    .filter(([region, sets]) => !PRIORITY.includes(region) && sets > 0 && sets < SET_TARGET)
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  for (const [region, sets] of rest) rows.push({ region, sets });
  return rows;
}

function setsLine(input: BlueprintInputs): BlueprintLine {
  const weekly = weeklySets(input);
  if (weekly.size === 0) {
    return {
      id: "sets",
      chapter: "training",
      label: "Sets per muscle",
      value: "None logged",
      working: "No working sets in the last 14 days. Warm-ups are not counted.",
      sourceIds: ["schoenfeld-2017-volume"],
      entryId: "weekly-sets",
      confidence: "cited",
    };
  }
  const short = shortfalls(weekly);
  if (short.length === 0) {
    return {
      id: "sets",
      chapter: "training",
      label: "Sets per muscle",
      value: "10+ sets",
      working: "Rear delts, side delts, chest, and every region that was trained are at 10 or more working sets a week.",
      sourceIds: ["schoenfeld-2017-volume"],
      entryId: "weekly-sets",
      confidence: "cited",
    };
  }
  const lead = short[0];
  const listed = short
    .map((row) => `${REGION_LABEL[row.region]} ${formatCount(row.sets)}`)
    .join(", ");
  return {
    id: "sets",
    chapter: "training",
    label: "Sets per muscle",
    value: `${REGION_LABEL[lead.region]} ${formatCount(lead.sets)} sets`,
    working: `${listed}. Counted over the last 14 days and scaled to a week. Warm-ups are not included. The 10-set line is the top bin in Schoenfeld 2017, which was a trend (p = 0.074), not a cutoff.`,
    sourceIds: ["schoenfeld-2017-volume"],
    entryId: "weekly-sets",
    confidence: "cited",
  };
}

interface SessionEstimate {
  dateKey: string;
  e1rm: number;
}

function stalledExercises(sets: SetSample[]): { id: string; name: string }[] {
  const byExercise = new Map<string, { name: string; sessions: Map<string, SessionEstimate> }>();
  for (const set of sets) {
    if (!set.completed || set.isWarmup || set.reps <= 0 || set.weightLbs <= 0) continue;
    const bucket = byExercise.get(set.exerciseId) ?? {
      name: set.exerciseName,
      sessions: new Map(),
    };
    const estimate = Math.round(epley(set.weightLbs, set.reps) * 10) / 10;
    const prior = bucket.sessions.get(set.sessionId);
    if (!prior || estimate > prior.e1rm) {
      bucket.sessions.set(set.sessionId, { dateKey: set.dateKey, e1rm: estimate });
    }
    byExercise.set(set.exerciseId, bucket);
  }

  const stalled: { id: string; name: string }[] = [];
  for (const [id, bucket] of byExercise) {
    const sessions = [...bucket.sessions.values()].sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey),
    );
    if (sessions.length < 4) continue;
    const lastFour = sessions.slice(-4);
    const priorMax = Math.max(lastFour[0].e1rm, lastFour[1].e1rm, lastFour[2].e1rm);
    if (lastFour[3].e1rm <= priorMax) stalled.push({ id, name: bucket.name });
  }
  const priority = ["lateral-raise", "rear-delt-flye", "incline-barbell-press"];
  stalled.sort((a, b) => {
    const ai = priority.indexOf(a.id);
    const bi = priority.indexOf(b.id);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    return a.name.localeCompare(b.name);
  });
  return stalled;
}

function stallLine(input: BlueprintInputs): BlueprintLine {
  const stalled = stalledExercises(input.sets);
  if (stalled.length === 0) {
    const enough = new Set(
      input.sets.filter((set) => set.completed && !set.isWarmup).map((set) => `${set.exerciseId}:${set.sessionId}`),
    );
    const perExercise = new Map<string, number>();
    for (const key of enough) {
      const id = key.slice(0, key.indexOf(":"));
      perExercise.set(id, (perExercise.get(id) ?? 0) + 1);
    }
    const ready = [...perExercise.values()].some((count) => count >= 4);
    return {
      id: "stall",
      chapter: "training",
      label: "Progress",
      value: ready ? "Still rising" : "Need 4 sessions",
      working: ready
        ? "Every lift with four sessions has a higher estimate than the three before it."
        : "A stall is four sessions of one lift with no rise in the estimated 1RM. The window is a rule of the log, not of the Plotkin trial.",
      sourceIds: ["plotkin-2022"],
      entryId: "progression",
      confidence: "convention",
    };
  }
  const [lead, ...rest] = stalled;
  const also = rest.length ? ` Also flat: ${rest.map((row) => row.name).join(", ")}.` : "";
  return {
    id: "stall",
    chapter: "training",
    label: "Stalled",
    value: lead.name,
    working: `${lead.name}: the estimated 1RM did not rise over the last 4 sessions.${also}`,
    sourceIds: ["plotkin-2022"],
    entryId: "progression",
    confidence: "convention",
  };
}

export function trainingLines(input: BlueprintInputs): BlueprintLine[] {
  const lines: BlueprintLine[] = [setsLine(input), stallLine(input)];

  lines.push({
    id: "days",
    chapter: "training",
    label: "Days",
    value: input.daysPerWeek != null ? `${input.daysPerWeek} days` : null,
    working:
      input.daysPerWeek != null
        ? `You said ${input.daysPerWeek} days a week. The split is still what you log.`
        : null,
    sourceIds: [],
    entryId: null,
    confidence: "convention",
    needs: input.daysPerWeek == null ? ["days"] : undefined,
  });

  lines.push({
    id: "equipment",
    chapter: "training",
    label: "Equipment",
    value: input.equipment ? equipmentLabel(input.equipment) : null,
    working: input.equipment ? "What you said you have. It does not change the set counts." : null,
    sourceIds: [],
    entryId: null,
    confidence: "convention",
    needs: input.equipment == null ? ["equipment"] : undefined,
  });

  const note = input.injuries?.trim() ?? "";
  lines.push({
    id: "avoid",
    chapter: "training",
    label: note ? note : "Lifts to avoid",
    value: note ? "Noted" : null,
    working: note ? "What you wrote. It is not a diagnosis." : null,
    sourceIds: [],
    entryId: null,
    confidence: "convention",
    needs: note ? undefined : ["injuries"],
  });

  return lines;
}
