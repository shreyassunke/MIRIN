import { addDays } from "../dates";
import { kgFromLbs } from "../format";
import type { BlueprintInputs, BlueprintLine } from "../types";

function latestWeight(input: BlueprintInputs): number | null {
  const eligible = input.weights.filter((row) => row.dateKey <= input.now && row.lbs > 0);
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return eligible[eligible.length - 1].lbs;
}

/** 1.6–2.2 g/kg, and how many of the last 7 days cleared the low end. */
export function proteinLines(input: BlueprintInputs): BlueprintLine[] {
  const lbs = latestWeight(input);
  if (lbs == null) {
    const waiting: BlueprintLine = {
      id: "protein",
      chapter: "nutrition",
      label: "Protein",
      value: null,
      working: null,
      sourceIds: ["morton-2018"],
      entryId: "daily-protein",
      confidence: "cited",
      needs: ["weight"],
    };
    return [waiting];
  }

  const kg = kgFromLbs(lbs);
  const low = Math.round(1.6 * kg);
  const high = Math.round(2.2 * kg);
  const adult =
    input.ageYears != null && input.ageYears < 18
      ? " The range is from adult trials."
      : "";
  const days = Array.from({ length: 7 }, (_, index) => addDays(input.now, -index));
  const byDay = new Map(input.nutrition.map((day) => [day.dateKey, day.proteinG]));
  const met = days.filter((day) => (byDay.get(day) ?? 0) >= low).length;

  return [
    {
      id: "protein",
      chapter: "nutrition",
      label: "Protein",
      value: `${low}–${high} g`,
      working: `${low} g = 1.6 × ${kg} kg. ${high} g = 2.2 × ${kg} kg.${adult}`,
      sourceIds: ["morton-2018"],
      entryId: "daily-protein",
      confidence: "cited",
    },
    {
      id: "protein-days",
      chapter: "nutrition",
      label: "Protein logged",
      value: `${met} of 7`,
      working: `${met} of the last 7 days reached ${low} g.`,
      sourceIds: ["morton-2018"],
      entryId: "daily-protein",
      confidence: "cited",
    },
  ];
}
