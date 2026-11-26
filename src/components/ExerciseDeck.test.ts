import { describe, expect, it } from "vitest";
import {
  commitIndex,
  pagerKeyStep,
  pagerLock,
  settleDurationMs,
} from "../hooks/usePagerGesture";
import { nextDetent } from "./sheetDetent";

describe("exercise page swipe", () => {
  it("commits flicks and scales settle duration with distance and velocity", () => {
    expect(commitIndex(0.18, -0.32, 6)).toBe(1);
    expect(commitIndex(1.82, 0.32, 6)).toBe(1);
    expect(commitIndex(0.55, 0, 6)).toBe(1);

    const fullStep = settleDurationMs(1, 0, 360);
    const halfStep = settleDurationMs(0.4, 0, 360);
    const flickStep = settleDurationMs(0.75, -0.8, 360);

    expect(fullStep).toBeLessThanOrEqual(220);
    expect(halfStep).toBeLessThan(fullStep);
    expect(flickStep).toBeLessThan(fullStep);
    expect(settleDurationMs(0, 0, 360)).toBe(0);
  });

  it("locks a vertical feed on an upward finger and leaves a sideways drag alone", () => {
    expect(pagerLock(0, 0, "y")).toBe("pending");
    expect(pagerLock(2, -30, "y")).toBe("lock");
    expect(pagerLock(-30, 4, "y")).toBe("yield");
    expect(pagerLock(-30, 4, "x")).toBe("lock");
    expect(pagerLock(4, -30, "x")).toBe("yield");
  });

  it("uses the same flick commit for a finger moving up as for a finger moving left", () => {
    expect(commitIndex(0.2, -0.4, 6)).toBe(1);
    expect(commitIndex(1.2, 0.4, 6)).toBe(1);
  });

  it("maps arrow keys to the axis", () => {
    expect(pagerKeyStep("ArrowDown", "y")).toBe(1);
    expect(pagerKeyStep("ArrowUp", "y")).toBe(-1);
    expect(pagerKeyStep("ArrowLeft", "y")).toBe(0);
    expect(pagerKeyStep("ArrowRight", "x")).toBe(1);
    expect(pagerKeyStep("ArrowLeft", "x")).toBe(-1);
    expect(pagerKeyStep("ArrowDown", "x")).toBe(0);
  });

  it("snaps the history sheet between half, full, and closed", () => {
    expect(nextDetent("half", 0)).toBe("half");
    expect(nextDetent("half", 80)).toBe("closed");
    expect(nextDetent("half", -60)).toBe("full");
    expect(nextDetent("full", 80)).toBe("half");
    expect(nextDetent("full", -40)).toBe("full");
  });
});
