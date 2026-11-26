import { describe, expect, it } from "vitest";
import { bmi, navyBodyFat } from "../../../lib/bodyMetrics";
import { formatMeasure } from "../../../lib/units";
import { inputs, NOW } from "../fixture";
import { fatBand } from "../format";
import { phaseLines } from "./phase";

const height = 68 * 2.54;

describe("phase", () => {
  it("reads a lean bulk from BMI when the tape is missing", () => {
    const lines = phaseLines(inputs());
    const phase = lines.find((line) => line.id === "phase");
    expect(phase?.value).toBe("Lean bulk");
    expect(phase?.working).toContain(`BMI ${formatMeasure(bmi(140, height) ?? 0)}`);
    expect(phase?.needs).toEqual(expect.arrayContaining(["waist", "neck"]));
    expect(phase?.confidence).toBe("convention");
    const stop = lines.find((line) => line.id === "stop");
    expect(stop?.value).toBe("15–17%");
    expect(stop?.confidence).toBe("convention");
  });

  it("turns the Shreyas body into 0.35–0.7 lb a week", () => {
    const rate = phaseLines(inputs()).find((line) => line.id === "rate");
    expect(rate?.value).toBe("0.35–0.7 lb/wk");
    expect(rate?.working).toContain("0.25–0.5%");
    expect(rate?.working).toContain("63.5 kg");
    expect(rate?.sourceIds).toContain("iraki-2019");
    expect(rate?.confidence).toBe("cited");
  });

  it("does not invent a second number for an advanced lifter", () => {
    const rate = phaseLines(inputs({ trainingAge: "3-plus" })).find((line) => line.id === "rate");
    expect(rate?.value).toBe("Under 0.35 lb/wk");
    expect(rate?.confidence).toBe("convention");
  });

  it("asks for training age without hiding the novice band", () => {
    const rate = phaseLines(inputs({ trainingAge: null })).find((line) => line.id === "rate");
    expect(rate?.value).toBe("0.35–0.7 lb/wk");
    expect(rate?.needs).toContain("training-age");
  });

  it("keeps a cut inside 0.5–1% of body weight", () => {
    const rate = phaseLines(inputs({ weights: [{ dateKey: NOW, lbs: 210 }] })).find(
      (line) => line.id === "rate",
    );
    expect(phaseLines(inputs({ weights: [{ dateKey: NOW, lbs: 210 }] })).find((line) => line.id === "phase")?.value).toBe(
      "Cut",
    );
    expect(rate?.value).toBe("1.05–2.1 lb/wk");
    expect(rate?.working).toContain("The floor stays at 0.5%.");
    expect(rate?.sourceIds).toContain("helms-2014");
  });

  it("will not prescribe a cut under BMI 18.5", () => {
    const phase = phaseLines(inputs({ weights: [{ dateKey: NOW, lbs: 110 }] })).find(
      (line) => line.id === "phase",
    );
    expect(phase?.value).toBe("Lean bulk");
    expect(phase?.working).toContain("Below 18.5");
  });

  it("uses a body-fat band and never the point estimate", () => {
    const waistCm = 30 * 2.54;
    const neckCm = 15 * 2.54;
    const point = navyBodyFat({ gender: "male", heightCm: height, waistCm, neckCm });
    expect(point).not.toBeNull();
    const phase = phaseLines(inputs({ waistCm, neckCm })).find((line) => line.id === "phase");
    const band = fatBand(point ?? 0);
    expect(phase?.value).toBe("Lean bulk");
    expect(phase?.confidence).toBe("estimate");
    expect(phase?.working).toContain(band.text);
    expect(phase?.working).not.toContain(`${formatMeasure(point ?? 0)}%`);
    expect(phase?.needs).toBeUndefined();
  });

  it("cuts when the whole band sits above the ceiling", () => {
    const phase = phaseLines(
      inputs({ waistCm: 40 * 2.54, neckCm: 15 * 2.54 }),
    ).find((line) => line.id === "phase");
    expect(phase?.value).toBe("Cut");
  });

  it("recomps when the band crosses the ceiling", () => {
    const phase = phaseLines(
      inputs({ waistCm: 34 * 2.54, neckCm: 15 * 2.54 }),
    ).find((line) => line.id === "phase");
    expect(phase?.value).toBe("Recomp");
    expect(phaseLines(inputs({ waistCm: 34 * 2.54, neckCm: 15 * 2.54 })).find((line) => line.id === "stop")).toBeUndefined();
  });

  it("nudges calories from a 14-day slope once three weeks exist", () => {
    const calories = phaseLines(
      inputs({
        weights: [
          { dateKey: "2026-09-01", lbs: 130 },
          { dateKey: "2026-10-22", lbs: 136.4 },
          { dateKey: "2026-10-29", lbs: 137.6 },
        ],
      }),
    ).find((line) => line.id === "calories");
    expect(calories?.value).toBe("−200 kcal");
    expect(calories?.working).toContain("Gaining 1.2 lb a week");
    expect(calories?.confidence).toBe("convention");
  });

  it("waits for three weeks of weight before a calorie nudge", () => {
    const calories = phaseLines(inputs()).find((line) => line.id === "calories");
    expect(calories?.value).toBeNull();
    expect(calories?.needs).toContain("weight-history");
  });

  it("drops the phase chapter under 18", () => {
    expect(phaseLines(inputs({ ageYears: 16 }))).toEqual([]);
  });

  it("slows a cut that is already faster than 1% a week", () => {
    const calories = phaseLines(
      inputs({
        weights: [
          { dateKey: "2026-09-01", lbs: 220 },
          { dateKey: "2026-10-22", lbs: 210 },
          { dateKey: "2026-10-29", lbs: 206 },
        ],
      }),
    ).find((line) => line.id === "calories");
    expect(calories?.value).toBe("+200 kcal");
    expect(calories?.working).toContain("Eat about 200 kcal more");
  });
});
