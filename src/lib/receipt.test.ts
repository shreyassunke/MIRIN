import { describe, expect, it } from "vitest";
import type { SetLog } from "../db/db";
import { buildReceipt, formatDuration, sessionVolumeLb } from "./receipt";
import { recordHits } from "./records";
import { rotationNumber } from "./rotation";

function log(partial: Pick<SetLog, "id" | "weight" | "reps"> & Partial<SetLog>): SetLog {
  return {
    id: partial.id,
    sessionId: partial.sessionId ?? "last",
    exerciseId: partial.exerciseId ?? "press",
    setNumber: partial.setNumber ?? 1,
    weight: partial.weight,
    reps: partial.reps,
    isWarmup: partial.isWarmup,
    drops: partial.drops,
  };
}

describe("recordHits", () => {
  const prior = [log({ id: "old", weight: 100, reps: 5 })];

  it("ignores the first working set of a lift", () => {
    expect(recordHits([log({ id: "a", weight: 200, reps: 8 })], [])).toEqual([]);
  });

  it("marks a working set that beats the prior estimate, and not a tie", () => {
    const hits = recordHits(
      [
        log({ id: "tie", weight: 100, reps: 5 }),
        log({ id: "up", weight: 100, reps: 8, setNumber: 2 }),
      ],
      prior,
    );
    expect(hits.map((hit) => hit.id)).toEqual(["up"]);
  });

  it("does not mark a warm-up", () => {
    expect(
      recordHits([log({ id: "warm", weight: 200, reps: 12, isWarmup: true })], prior),
    ).toEqual([]);
  });
});

describe("formatDuration", () => {
  it("states a short session and an hour", () => {
    expect(formatDuration(20_000)).toBe("Under 1 min");
    expect(formatDuration(42 * 60_000)).toBe("42 min");
    expect(formatDuration(72 * 60_000)).toBe("1 h 12 min");
  });
});

describe("sessionVolumeLb", () => {
  it("sums working sets and drops, and skips warm-ups", () => {
    expect(
      sessionVolumeLb([
        log({ id: "w", weight: 45, reps: 10, isWarmup: true }),
        log({
          id: "a",
          weight: 100,
          reps: 8,
          drops: [{ weight: 80, reps: 6 }],
        }),
      ]),
    ).toBe(100 * 8 + 80 * 6);
  });
});

describe("buildReceipt", () => {
  const startedAt = "2026-11-07T15:00:00.000Z";
  const finishedAt = "2026-11-07T15:42:00.000Z";

  it("states the volume change against the last session of the day", () => {
    const receipt = buildReceipt({
      dayName: "Push",
      startedAt,
      finishedAt,
      volumeLb: 1042,
      priorVolumeLb: 1000,
      workingSets: 18,
      rotation: 14,
      records: [{ id: "s2", name: "Incline Press", estimateLb: 100 * (1 + 10 / 30) }],
      unit: "lb",
      now: new Date("2026-11-07T20:00:00.000Z"),
    });
    expect(receipt.summary).toBe(
      "Push. 18 working sets. Volume +4.2% against last Push.",
    );
    expect(receipt.rows.map((row) => row.label)).toEqual([
      "Duration",
      "Working sets",
      "Volume",
      "Rotation",
    ]);
    expect(receipt.rows[0]?.value).toBe("42 min");
    expect(receipt.rows[2]?.value).toBe("1042 lb · +4.2%");
    expect(receipt.rows[3]?.value).toBe("14");
    expect(receipt.records).toEqual([
      { id: "s2", name: "Incline Press", estimate: "133 lb" },
    ]);
  });

  it("names the volume when there is no earlier session", () => {
    const receipt = buildReceipt({
      dayName: "Push",
      startedAt,
      finishedAt,
      volumeLb: 800,
      priorVolumeLb: null,
      workingSets: 1,
      rotation: null,
      records: [],
      unit: "lb",
      now: new Date("2026-11-07T20:00:00.000Z"),
    });
    expect(receipt.summary).toBe("Push. 1 working set. Volume 800 lb.");
    expect(receipt.rows.map((row) => row.label)).not.toContain("Rotation");
  });

  it("calls a flat volume unchanged", () => {
    const receipt = buildReceipt({
      dayName: "Pull",
      startedAt,
      finishedAt,
      volumeLb: 1000,
      priorVolumeLb: 1000,
      workingSets: 4,
      rotation: 2,
      records: [],
      unit: "lb",
    });
    expect(receipt.summary).toBe(
      "Pull. 4 working sets. Volume unchanged against last Pull.",
    );
    expect(receipt.rows[2]?.value).toBe("1000 lb · unchanged");
  });
});

describe("rotationNumber", () => {
  const split = {
    dayTemplateIds: ["a", "b", "c", "d", "e", "f", "g"],
    anchorDate: "2024-01-01",
    anchorIndex: 0,
  };

  it("counts passes through the loop without resetting on a gap", () => {
    expect(rotationNumber(split, new Date(2024, 0, 1))).toBe(1);
    expect(rotationNumber(split, new Date(2024, 0, 7))).toBe(1);
    expect(rotationNumber(split, new Date(2024, 0, 8))).toBe(2);
  });

  it("is null for an empty split", () => {
    expect(rotationNumber({ dayTemplateIds: [] })).toBeNull();
  });
});
