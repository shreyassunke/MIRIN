import { describe, expect, it } from "vitest";
import { inputs, NOW, setSample } from "../fixture";
import { trainingLines } from "./training";

describe("training", () => {
  it("names rear delts first when they are under 10 sets", () => {
    const sets = [
      ...Array.from({ length: 8 }, (_, index) =>
        setSample({
          sessionId: `rear-${index}`,
          dateKey: index < 4 ? "2026-10-20" : "2026-10-27",
          exerciseId: "rear-delt-flye",
          exerciseName: "Rear Delt Flye",
          region: "rear-delt",
        }),
      ),
      ...Array.from({ length: 20 }, (_, index) =>
        setSample({
          sessionId: `chest-${index}`,
          dateKey: "2026-10-22",
          exerciseId: "incline-barbell-press",
          exerciseName: "Incline Press",
          region: "chest",
        }),
      ),
      setSample({
        sessionId: "warm",
        dateKey: "2026-10-27",
        exerciseId: "rear-delt-flye",
        region: "rear-delt",
        isWarmup: true,
      }),
    ];
    const line = trainingLines(inputs({ sets })).find((row) => row.id === "sets");
    expect(line?.value).toBe("Rear delts 4 sets");
    expect(line?.working).toContain("Side delts 0");
    expect(line?.working).not.toContain("Chest");
    expect(line?.sourceIds).toContain("schoenfeld-2017-volume");
  });

  it("ignores sets older than 14 days", () => {
    const line = trainingLines(
      inputs({
        sets: [
          setSample({
            sessionId: "old",
            dateKey: "2026-09-01",
            exerciseId: "squat",
            region: "quads",
          }),
        ],
      }),
    ).find((row) => row.id === "sets");
    expect(line?.value).toBe("None logged");
  });

  it("calls a lift stalled when four sessions do not rise", () => {
    const sets = ["2026-10-01", "2026-10-08", "2026-10-15", "2026-10-22"].flatMap((dateKey, index) => [
      setSample({
        sessionId: `lat-${index}`,
        dateKey,
        exerciseId: "lateral-raise",
        exerciseName: "Lateral Raise",
        region: "side-delt",
        weightLbs: 20,
        reps: 12,
      }),
      setSample({
        sessionId: `row-${index}`,
        dateKey,
        exerciseId: "barbell-row",
        exerciseName: "Barbell Row",
        region: "lats",
        weightLbs: 95 + index * 5,
        reps: 8,
      }),
    ]);
    const stall = trainingLines(inputs({ sets })).find((row) => row.id === "stall");
    expect(stall?.value).toBe("Lateral Raise");
    expect(stall?.entryId).toBe("progression");
    expect(stall?.working).not.toContain("Barbell Row");
  });

  it("waits until a lift has four sessions", () => {
    const stall = trainingLines(
      inputs({
        sets: [
          setSample({
            sessionId: "one",
            dateKey: NOW,
            exerciseId: "squat",
            exerciseName: "Squat",
            region: "quads",
          }),
        ],
      }),
    ).find((row) => row.id === "stall");
    expect(stall?.value).toBe("Need 4 sessions");
  });

  it("keeps days, equipment, and the avoid note as what was entered", () => {
    const lines = trainingLines(
      inputs({ daysPerWeek: 4, equipment: "gym", injuries: "No overhead press" }),
    );
    expect(lines.find((line) => line.id === "days")?.value).toBe("4 days");
    expect(lines.find((line) => line.id === "equipment")?.value).toBe("Full gym");
    expect(lines.find((line) => line.id === "avoid")?.label).toBe("No overhead press");
    expect(lines.find((line) => line.id === "days")?.confidence).toBe("convention");
  });
});
