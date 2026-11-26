import { describe, expect, it } from "vitest";
import { LIBRARY_ENTRIES, entryById } from "./data";
import { ROOTS, nodeAtPath, pathFor, pathForEntry, walk, type RefNode } from "./tree";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const REQUIRED = [
  "training",
  "training/gym-splits",
  "training/gym-splits/push-pull-legs",
  "training/gym-splits/upper-lower",
  "training/gym-splits/full-body",
  "training/calisthenics",
  "training/cardio",
  "training/programming",
  "training/programming/weekly-sets",
  "training/programming/proximity",
  "training/programming/load",
  "training/programming/frequency",
  "training/programming/rest-intervals",
  "training/programming/warmup",
  "training/programming/progression",
  "training/anatomy",
  "training/anatomy/chest",
  "training/anatomy/shoulders",
  "training/anatomy/back",
  "training/anatomy/arms",
  "training/anatomy/legs",
  "training/anatomy/core",
  "nutrition",
  "nutrition/bulk",
  "nutrition/lean-bulk",
  "nutrition/recomp",
  "nutrition/cut",
  "nutrition/meal-prep",
  "nutrition/watch-outs",
  "nutrition/supplements",
  "nutrition/supplements/creatine",
  "nutrition/protein",
  "nutrition/protein/daily-protein",
  "nutrition/protein/protein-meal",
  "nutrition/rate-of-change",
  "nutrition/rate-of-change/energy-balance",
  "recovery",
  "recovery/quality-sleep",
  "recovery/stretching",
  "recovery/meditation",
  "recovery/sauna",
  "recovery/deloading",
  "recovery/soreness",
  "system",
  "system/life-is-getting-harder",
  "system/greg-plitt-talks",
  "system/self-sabotage",
  "system/self-sabotage/if-then",
  "system/self-sabotage/hard-day",
  "system/routine-templates",
  "system/momentum-tracking",
  "system/momentum-tracking/targets",
  "system/momentum-tracking/habits",
  "system/momentum-tracking/missed-day",
];

function siblingSlugs(nodes: readonly RefNode[]) {
  const seen = new Set<string>();
  for (const item of nodes) {
    expect(seen.has(item.slug)).toBe(false);
    seen.add(item.slug);
    expect(item.slug).toMatch(SLUG);
    if (item.children) siblingSlugs(item.children);
  }
}

describe("library tree", () => {
  it("keeps four roots and a unique slug at each level", () => {
    expect(ROOTS.map((item) => item.slug)).toEqual([
      "training",
      "nutrition",
      "recovery",
      "system",
    ]);
    siblingSlugs(ROOTS);
  });

  it("lists every subpage and round-trips each path", () => {
    const paths = new Set(walk().map((item) => pathFor(item).slice("/library/".length)));
    for (const path of REQUIRED) {
      expect(paths.has(path)).toBe(true);
      const node = nodeAtPath(path.split("/"));
      expect(node).not.toBeNull();
      expect(pathFor(node!)).toBe(`/library/${path}`);
    }
    expect(nodeAtPath([])).toBeNull();
    expect(nodeAtPath(["training", "missing"])).toBeNull();
  });

  it("maps every cited entry once", () => {
    const ids = walk()
      .map((item) => item.entryId)
      .filter((id): id is string => !!id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(LIBRARY_ENTRIES.length);
    for (const entry of LIBRARY_ENTRIES) {
      expect(entryById(entry.id)).toBeDefined();
      expect(ids.filter((id) => id === entry.id)).toHaveLength(1);
      const path = pathForEntry(entry.id);
      expect(path).toBeTruthy();
      const node = nodeAtPath(path!.slice("/library/".length).split("/"));
      expect(node?.entryId).toBe(entry.id);
    }
    expect(pathForEntry("missing")).toBeNull();
  });

  it("joins diagram sentences into the summary", () => {
    for (const item of walk()) {
      expect(item.summary.trim().length).toBeGreaterThan(0);
      expect(item.blurb.trim().length).toBeGreaterThan(0);
      expect(item.title.trim().length).toBeGreaterThan(0);
      if (!item.parts?.length) continue;
      expect(item.visual).toBeTruthy();
      expect(item.summary).toBe(item.parts.map((part) => part.text).join(" "));
      const names = item.parts.map((part) => part.part);
      expect(new Set(names).size).toBe(names.length);
    }
    expect(nodeAtPath(["system"])?.parts?.map((part) => part.part)).toEqual([
      "hour",
      "food",
      "sleep",
    ]);
    expect(nodeAtPath(["system", "greg-plitt-talks"])?.clipsFrom).toBe("hard-day");
  });
});
