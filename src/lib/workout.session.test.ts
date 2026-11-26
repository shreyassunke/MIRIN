import { describe, expect, it } from "vitest";
import type { SetLog } from "../db/db";
import { sessionGroups, setNeedsSideNote } from "./workout";

function set(partial: Partial<SetLog> & Pick<SetLog, "id">): SetLog {
  return {
    sessionId: "s",
    exerciseId: "pulldown",
    setNumber: 1,
    weight: 100,
    reps: 8,
    ...partial,
  };
}

describe("sessionGroups", () => {
  it("keeps one substitute name across the sets that share it", () => {
    const groups = sessionGroups([
      set({ id: "a", setNumber: 1, variationLabel: "Machine lat pulldown" }),
      set({ id: "b", setNumber: 2, variationLabel: "Machine lat pulldown" }),
    ]);
    expect(groups).toEqual([
      {
        label: "Machine lat pulldown",
        sets: [
          expect.objectContaining({ id: "a" }),
          expect.objectContaining({ id: "b" }),
        ],
      },
    ]);
  });

  it("starts a new line when the substitute changes", () => {
    const groups = sessionGroups([
      set({ id: "a", variationLabel: "Machine lat pulldown" }),
      set({ id: "b", setNumber: 2, variationLabel: "Cable pulldown" }),
    ]);
    expect(groups.map((group) => group.label)).toEqual([
      "Machine lat pulldown",
      "Cable pulldown",
    ]);
  });

  it("leaves the programmed station unlabeled", () => {
    expect(sessionGroups([set({ id: "a", variationLabel: "  " })])[0]?.label).toBeNull();
  });
});

describe("setNeedsSideNote", () => {
  it("notes a single side when the name does not already say so", () => {
    expect(setNeedsSideNote(set({ id: "a", laterality: "unilateral" }))).toBe(true);
    expect(
      setNeedsSideNote(
        set({
          id: "b",
          laterality: "unilateral",
          variationLabel: "One-arm cable pulldown",
        }),
      ),
    ).toBe(false);
    expect(setNeedsSideNote(set({ id: "c", laterality: "bilateral" }))).toBe(false);
  });
});
