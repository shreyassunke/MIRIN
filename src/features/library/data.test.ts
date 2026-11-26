import { describe, expect, it } from "vitest";
import { LIBRARY_ENTRIES, entryById, entryForMuscleGroup, searchLibrary } from "./data";
import { TOPIC_IDS } from "./types";

const VIDEO_ID = /^[\w-]{11}$/;

describe("library data", () => {
  it("cites every point and rejects an unverified one", () => {
    expect(LIBRARY_ENTRIES.length).toBeGreaterThan(20);
    for (const entry of LIBRARY_ENTRIES) {
      expect(entry.points.length).toBeGreaterThan(0);
      const sourceIds = new Set(entry.sources.map((source) => source.id));
      for (const point of entry.points) {
        expect(point.verified).toBe(true);
        expect(sourceIds.has(point.source)).toBe(true);
        expect(point.text.trim().length).toBeGreaterThan(0);
      }
      for (const source of entry.sources) {
        expect(source.url.startsWith("https://")).toBe(true);
        expect(entry.points.some((point) => point.source === source.id)).toBe(true);
      }
    }
  });

  it("keeps video ids and covers every topic, including an entry with no clip", () => {
    for (const topic of TOPIC_IDS) {
      expect(LIBRARY_ENTRIES.some((entry) => entry.topicId === topic)).toBe(true);
    }
    expect(LIBRARY_ENTRIES.some((entry) => !entry.clips?.length)).toBe(true);
    for (const entry of LIBRARY_ENTRIES) {
      for (const clip of entry.clips ?? []) {
        expect(clip.videoId).toMatch(VIDEO_ID);
        expect(["nippard", "athleanx", "plitt"]).toContain(clip.creator);
      }
    }
  });

  it("resolves a muscle label and a search", () => {
    expect(entryById("daily-protein")?.answer).toBe("1.6 g/kg");
    expect(entryForMuscleGroup("Chest")?.id).toBe("chest");
    expect(entryForMuscleGroup("Neck")).toBeUndefined();
    expect(searchLibrary("").length).toBe(LIBRARY_ENTRIES.length);
    expect(searchLibrary("protein").some((entry) => entry.id === "daily-protein")).toBe(
      true,
    );
  });
});
