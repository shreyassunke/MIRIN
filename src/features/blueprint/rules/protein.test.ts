import { describe, expect, it } from "vitest";
import { inputs, NOW } from "../fixture";
import { proteinLines } from "./protein";

describe("protein", () => {
  it("scales 1.6–2.2 g/kg to 140 lb", () => {
    const protein = proteinLines(inputs()).find((line) => line.id === "protein");
    expect(protein?.value).toBe("102–140 g");
    expect(protein?.working).toBe("102 g = 1.6 × 63.5 kg. 140 g = 2.2 × 63.5 kg.");
    expect(protein?.sourceIds).toEqual(["morton-2018"]);
    expect(protein?.confidence).toBe("cited");
  });

  it("counts the last 7 days against the low end", () => {
    const days = proteinLines(
      inputs({
        nutrition: [
          { dateKey: NOW, proteinG: 110, calories: 2400 },
          { dateKey: "2026-10-28", proteinG: 90, calories: 2400 },
          { dateKey: "2026-10-27", proteinG: 130, calories: 2400 },
        ],
      }),
    ).find((line) => line.id === "protein-days");
    expect(days?.value).toBe("2 of 7");
  });

  it("waits for a body weight", () => {
    const protein = proteinLines(inputs({ weights: [] })).find((line) => line.id === "protein");
    expect(protein?.value).toBeNull();
    expect(protein?.needs).toEqual(["weight"]);
  });

  it("says the range is from adult trials when the lifter is under 18", () => {
    const protein = proteinLines(inputs({ ageYears: 16 })).find((line) => line.id === "protein");
    expect(protein?.value).toBe("102–140 g");
    expect(protein?.working).toContain("adult trials");
  });

  it("shows the same grams in kilograms", () => {
    const protein = proteinLines(inputs({ unit: "kg" })).find((line) => line.id === "protein");
    expect(protein?.value).toBe("102–140 g");
  });
});
