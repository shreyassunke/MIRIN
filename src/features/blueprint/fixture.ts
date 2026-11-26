import type { BlueprintInputs, SetSample } from "./types";

/** Local calendar day the fixtures are judged against. */
export const NOW = "2026-10-29";

/** 21, male, 140 lb, 5 ft 8 in. Tape and training answers are left unset. */
export function inputs(partial: Partial<BlueprintInputs> = {}): BlueprintInputs {
  return {
    now: NOW,
    unit: "lb",
    ageYears: 21,
    gender: "male",
    heightCm: 68 * 2.54,
    weights: [{ dateKey: NOW, lbs: 140 }],
    waistCm: null,
    neckCm: null,
    hipsCm: null,
    nutrition: [],
    sets: [],
    trainingAge: "1-3",
    daysPerWeek: null,
    equipment: null,
    injuries: null,
    ...partial,
  };
}

export function setSample(partial: Partial<SetSample> & Pick<SetSample, "sessionId" | "dateKey" | "exerciseId">): SetSample {
  return {
    completed: true,
    exerciseName: partial.exerciseId,
    region: null,
    isWarmup: false,
    weightLbs: 100,
    reps: 8,
    ...partial,
  };
}
