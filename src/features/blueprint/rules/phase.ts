import { deriveMetrics } from "../../../lib/bodyMetrics";
import { formatMeasure } from "../../../lib/units";
import { addDays, daysBetween } from "../dates";
import { fatBand, formatWeekly, formatWeight, kgFromLbs } from "../format";
import type { BlueprintInputs, BlueprintLine, NeedId, PhaseName } from "../types";

const BULK_CEILING = { male: 17, female: 24 } as const;
const STOP_LABEL = { male: "15–17%", female: "23–25%" } as const;

interface RateBand {
  /** Weekly change in pounds. Positive is a gain. `high` null means "under low". */
  low: number;
  high: number | null;
}

function latestWeight(input: BlueprintInputs): number | null {
  const eligible = input.weights.filter((row) => row.dateKey <= input.now && row.lbs > 0);
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return eligible[eligible.length - 1].lbs;
}

function tapeNeeds(input: BlueprintInputs): NeedId[] {
  const needs: NeedId[] = [];
  if (input.gender == null) needs.push("gender");
  if (input.waistCm == null) needs.push("waist");
  if (input.neckCm == null) needs.push("neck");
  if (input.gender === "female" && input.hipsCm == null) needs.push("hips");
  return needs;
}

function percentOf(lbs: number, fraction: number): number {
  return lbs * fraction;
}

/** Weekly rate the phase is aiming at, in pounds. Loss is negative. */
export function rateBand(input: BlueprintInputs, phase: PhaseName, lbs: number): RateBand {
  if (phase === "cut") {
    return { low: -percentOf(lbs, 0.01), high: -percentOf(lbs, 0.005) };
  }
  if (phase === "recomp") {
    const hold = percentOf(lbs, 0.0025);
    return { low: -hold, high: hold };
  }
  if (input.trainingAge === "3-plus") {
    return { low: percentOf(lbs, 0.0025), high: null };
  }
  return { low: percentOf(lbs, 0.0025), high: percentOf(lbs, 0.005) };
}

function slopeLbPerWeek(input: BlueprintInputs): number | null {
  const points = input.weights
    .filter((row) => row.dateKey <= input.now && row.lbs > 0)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  if (points.length < 2) return null;
  const first = points[0].dateKey;
  const last = points[points.length - 1].dateKey;
  if (daysBetween(first, last) < 21) return null;
  const windowStart = addDays(last, -13);
  const window = points.filter((row) => row.dateKey >= windowStart);
  if (window.length < 2) return null;
  const origin = window[0].dateKey;
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const row of window) {
    const x = daysBetween(origin, row.dateKey);
    n += 1;
    sx += x;
    sy += row.lbs;
    sxx += x * x;
    sxy += x * row.lbs;
  }
  const den = n * sxx - sx * sx;
  if (den === 0) return 0;
  return ((n * sxy - sx * sy) / den) * 7;
}

function phaseFromMetrics(input: BlueprintInputs): {
  phase: PhaseName | null;
  working: string | null;
  confidence: BlueprintLine["confidence"];
  needs: NeedId[];
} {
  const metrics = deriveMetrics({
    gender: input.gender,
    heightCm: input.heightCm,
    weightLbs: latestWeight(input),
    waistCm: input.waistCm,
    neckCm: input.neckCm,
    hipsCm: input.hipsCm,
  });
  const needs: NeedId[] = [];
  if (input.heightCm == null) needs.push("height");
  if (latestWeight(input) == null) needs.push("weight");

  if (metrics.bmi == null) {
    return { phase: null, working: null, confidence: null, needs };
  }

  const bmiText = `BMI ${formatMeasure(metrics.bmi)}, ${metrics.bmiBand?.toLowerCase() ?? "no band"}.`;
  // Under the underweight line, a cut is not on offer.
  if (metrics.bmi < 18.5) {
    return {
      phase: "lean-bulk",
      working: `${bmiText} Below 18.5 the phase stays a gain.`,
      confidence: "convention",
      needs,
    };
  }

  if (metrics.bodyFatPct != null && input.gender != null) {
    const band = fatBand(metrics.bodyFatPct);
    const ceiling = BULK_CEILING[input.gender];
    const ffmi =
      metrics.ffmi != null ? ` FFMI ${formatMeasure(metrics.ffmi)}.` : "";
    const working = `${bmiText} Tape estimate ${band.text}, four points either side of the US Navy figure.${ffmi}`;
    let phase: PhaseName;
    if (band.high <= ceiling) phase = "lean-bulk";
    else if (band.low > ceiling) phase = "cut";
    else phase = "recomp";
    return { phase, working, confidence: "estimate", needs };
  }

  needs.push(...tapeNeeds(input));
  let phase: PhaseName;
  if (metrics.bmi < 23) phase = "lean-bulk";
  else if (metrics.bmi >= 30) phase = "cut";
  else phase = "recomp";
  return {
    phase,
    working: `${bmiText} Waist and neck would replace this with a body-fat range.`,
    confidence: "convention",
    needs,
  };
}

const PHASE_LABEL: Record<PhaseName, string> = {
  "lean-bulk": "Lean bulk",
  cut: "Cut",
  recomp: "Recomp",
};

const PHASE_SOURCE: Record<PhaseName, string[]> = {
  "lean-bulk": ["iraki-2019"],
  cut: ["helms-2014"],
  recomp: [],
};

function kcalStep(gapLb: number): number {
  return Math.abs(gapLb) >= 0.4 ? 200 : 100;
}

/**
 * Phase, the bulk ceiling, the weekly rate, and the calorie nudge.
 * Omitted entirely under 18: those lines are diet direction.
 */
export function phaseLines(input: BlueprintInputs): BlueprintLine[] {
  if (input.ageYears != null && input.ageYears < 18) return [];

  const decided = phaseFromMetrics(input);
  const lines: BlueprintLine[] = [
    {
      id: "phase",
      chapter: "phase",
      label: "Now",
      value: decided.phase ? PHASE_LABEL[decided.phase] : null,
      working: decided.working,
      sourceIds: decided.phase ? PHASE_SOURCE[decided.phase] : [],
      entryId: "energy-balance",
      confidence: decided.confidence,
      needs: decided.needs.length ? decided.needs : undefined,
    },
  ];

  if (decided.phase === "lean-bulk") {
    const gender = input.gender;
    lines.push({
      id: "stop",
      chapter: "phase",
      label: "Stop the bulk",
      value: gender ? STOP_LABEL[gender] : null,
      working: gender
        ? "Stop when the low end of the tape estimate passes this. A coaching limit, not a trial result."
        : null,
      sourceIds: [],
      entryId: "energy-balance",
      confidence: "convention",
      needs: gender ? undefined : ["gender"],
    });
  }

  const lbs = latestWeight(input);
  const rateNeeds: NeedId[] = [];
  if (lbs == null) rateNeeds.push("weight");
  if (input.trainingAge == null) rateNeeds.push("training-age");

  if (decided.phase && lbs != null) {
    const band = rateBand(input, decided.phase, lbs);
    const gaining = decided.phase === "lean-bulk";
    const losing = decided.phase === "cut";
    lines.push({
      id: "rate",
      chapter: "phase",
      label: gaining ? "Gain" : losing ? "Lose" : "Weight",
      value:
        decided.phase === "recomp"
          ? "Hold"
          : losing
            ? formatWeekly(Math.abs(band.high ?? band.low), Math.abs(band.low), input.unit)
            : formatWeekly(band.low, band.high, input.unit),
      working:
        decided.phase === "recomp"
          ? "Hold body weight within 0.25% a week. A coaching reading of a recomp, not a trial dose."
          : losing
            ? `${formatWeekly(Math.abs(band.high ?? band.low), Math.abs(band.low), input.unit)} is 0.5–1% of ${kgFromLbs(lbs)} kg. The floor stays at 0.5%.`
            : input.trainingAge === "3-plus"
              ? `${formatWeekly(band.low, null, input.unit)} is 0.25% of body weight. Iraki 2019 tells advanced lifters to go slower than the 0.25–0.5% novice band, and does not give a second number.`
              : `${formatWeekly(band.low, band.high, input.unit)} is 0.25–0.5% of ${kgFromLbs(lbs)} kg.`,
      sourceIds: losing ? ["helms-2014"] : ["iraki-2019"],
      entryId: "energy-balance",
      confidence: input.trainingAge === "3-plus" || decided.phase === "recomp" ? "convention" : "cited",
      needs: decided.phase === "lean-bulk" && input.trainingAge == null ? ["training-age"] : undefined,
    });
  } else if (decided.phase) {
    lines.push({
      id: "rate",
      chapter: "phase",
      label: "Rate",
      value: null,
      working: null,
      sourceIds: [],
      entryId: "energy-balance",
      confidence: null,
      needs: rateNeeds,
    });
  }

  const slope = slopeLbPerWeek(input);
  if (decided.phase && lbs != null && slope != null) {
    const band = rateBand(input, decided.phase, lbs);
    const ceiling = band.high ?? band.low;
    const floor = band.high == null ? 0 : band.low;
    let value = "On pace";
    let nudge = "Inside the band.";
    if (slope > ceiling + 0.05) {
      const kcal = kcalStep(slope - ceiling);
      value = `−${kcal} kcal`;
      nudge = `Eat about ${kcal} kcal less.`;
    } else if (slope < floor - 0.05) {
      const kcal = kcalStep(floor - slope);
      value = `+${kcal} kcal`;
      nudge = `Eat about ${kcal} kcal more.`;
    }
    const direction = slope >= 0 ? "Gaining" : "Losing";
    lines.push({
      id: "calories",
      chapter: "phase",
      label: "Calories",
      value,
      working: `${direction} ${formatWeight(Math.abs(slope), input.unit)} a week. ${nudge} The 100 or 200 kcal step is a convention, not a measured expenditure.`,
      sourceIds: decided.phase === "cut" ? ["helms-2014"] : ["iraki-2019"],
      entryId: "energy-balance",
      confidence: "convention",
    });
  } else if (decided.phase) {
    lines.push({
      id: "calories",
      chapter: "phase",
      label: "Calories",
      value: null,
      working: null,
      sourceIds: [],
      entryId: "energy-balance",
      confidence: null,
      needs: ["weight-history"],
    });
  }

  return lines;
}
