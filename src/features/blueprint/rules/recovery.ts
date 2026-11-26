import type { BlueprintLine } from "../types";

/** Cited lines that do not depend on the log. The numbers are the library's. */
export function recoveryLines(): BlueprintLine[] {
  return [
    {
      id: "sleep",
      chapter: "recovery",
      label: "Short sleep",
      value: "−7.6%",
      working:
        "Sleep of 6 hours or less cut performance 7.56% across 69 papers. This is the group result, not a reading from your log.",
      sourceIds: ["craven-2022"],
      entryId: "sleep",
      confidence: "cited",
    },
    {
      id: "missed",
      chapter: "recovery",
      label: "A missed day",
      value: "No",
      working:
        "One missed repetition did not materially affect habit formation. The median time to the plateau was 66 days, range 18–254.",
      sourceIds: ["lally-2010"],
      entryId: "missed-day",
      confidence: "cited",
    },
    {
      id: "targets",
      chapter: "habits",
      label: "A target",
      value: "Specific, hard",
      working:
        "Specific and difficult goals led to higher performance than vague or easy ones, when there was commitment, ability, and feedback.",
      sourceIds: ["locke-2002"],
      entryId: "targets",
      confidence: "cited",
    },
    {
      id: "habit",
      chapter: "habits",
      label: "A habit",
      value: "66 days",
      working:
        "Median 66 days to 95% of the plateau, among 39 good fits out of 96 people who started. Range 18–254.",
      sourceIds: ["lally-2010"],
      entryId: "habits",
      confidence: "cited",
    },
  ];
}
