import { describe, expect, it } from "vitest";
import { buildBlueprint } from "./build";
import { inputs } from "./fixture";

describe("buildBlueprint", () => {
  it("orders chapters and keeps the Shreyas lines", () => {
    const lines = buildBlueprint(inputs());
    const ids = lines.map((line) => line.id);
    expect(ids.indexOf("phase")).toBeLessThan(ids.indexOf("protein"));
    expect(ids.indexOf("protein")).toBeLessThan(ids.indexOf("sets"));
    expect(ids.indexOf("sets")).toBeLessThan(ids.indexOf("sleep"));
    expect(ids.indexOf("sleep")).toBeLessThan(ids.indexOf("habit"));
    expect(lines.find((line) => line.id === "phase")?.value).toBe("Lean bulk");
    expect(lines.find((line) => line.id === "protein")?.value).toBe("102–140 g");
    expect(lines.find((line) => line.id === "rate")?.value).toBe("0.35–0.7 lb/wk");
  });

  it("suppresses phase lines under 18 and still shows protein and training", () => {
    const lines = buildBlueprint(inputs({ ageYears: 16 }));
    expect(lines.some((line) => line.chapter === "phase")).toBe(false);
    expect(lines.find((line) => line.id === "protein")?.value).toBe("102–140 g");
    expect(lines.find((line) => line.id === "sets")).toBeDefined();
    expect(lines.find((line) => line.id === "sleep")).toBeDefined();
  });

  it("stays finite for an empty log, a minor, and an extreme weight", () => {
    const empty = buildBlueprint(
      inputs({
        ageYears: null,
        gender: null,
        heightCm: null,
        weights: [],
        trainingAge: null,
        injuries: null,
      }),
    );
    expect(empty.find((line) => line.id === "phase")?.value).toBeNull();
    expect(empty.find((line) => line.id === "phase")?.needs).toEqual(
      expect.arrayContaining(["height", "weight"]),
    );
    expect(empty.some((line) => line.value === "NaN" || line.working?.includes("NaN"))).toBe(false);

    const minor = buildBlueprint(inputs({ ageYears: 16, weights: [] }));
    expect(minor.some((line) => line.chapter === "phase")).toBe(false);
    expect(minor.find((line) => line.id === "protein")?.needs).toEqual(["weight"]);

    const heavy = buildBlueprint(inputs({ weights: [{ dateKey: "2026-10-29", lbs: 400 }] }));
    expect(heavy.find((line) => line.id === "protein")?.value).toMatch(/^\d+–\d+ g$/);
    expect(heavy.find((line) => line.id === "rate")?.value).toMatch(/lb\/wk$/);

    const noted = buildBlueprint(
      inputs({
        injuries: "No behind-the-neck press, and no straight-bar curl — Aleksandra Wiśniewska-Kowalczyk",
      }),
    );
    const avoid = noted.find((line) => line.id === "avoid");
    expect(avoid?.label).toContain("Wiśniewska");
    expect(avoid?.value).toBe("Noted");
  });

  it("never quotes an FFMI ceiling", () => {
    const text = buildBlueprint(
      inputs({ waistCm: 76.2, neckCm: 38.1 }),
    )
      .flatMap((line) => [line.value, line.working])
      .join(" ");
    expect(text).not.toMatch(/natural limit|FFMI ceiling|25 FFMI/i);
  });
});
