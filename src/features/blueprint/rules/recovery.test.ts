import { describe, expect, it } from "vitest";
import { recoveryLines } from "./recovery";

describe("recovery", () => {
  it("keeps the cited library figures and does not invent a personal sleep number", () => {
    const lines = recoveryLines();
    expect(lines.find((line) => line.id === "sleep")?.value).toBe("−7.6%");
    expect(lines.find((line) => line.id === "sleep")?.working).toContain("not a reading from your log");
    expect(lines.find((line) => line.id === "missed")?.value).toBe("No");
    expect(lines.find((line) => line.id === "habit")?.value).toBe("66 days");
    expect(lines.find((line) => line.id === "targets")?.value).toBe("Specific, hard");
    for (const line of lines) {
      expect(line.confidence).toBe("cited");
      expect(line.sourceIds.length).toBeGreaterThan(0);
      expect(line.working).not.toMatch(/FFMI ceiling|natural limit/i);
    }
  });
});
