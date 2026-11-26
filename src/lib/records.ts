import type { SetLog } from "../db/db";
import { workingSets } from "./exerciseMeta";
import { bestE1rm } from "./overload";

export interface RecordHit {
  id: string;
  /** Estimated 1RM in canonical pounds. */
  estimateLb: number;
}

/**
 * Working sets that beat the best estimate logged before them, in order.
 * A lift with no prior working set has nothing to beat, so the first one
 * is not a record. Warm-ups never are.
 */
export function recordHits(sets: SetLog[], prior: SetLog[]): RecordHit[] {
  let best = bestE1rm(workingSets(prior), "lb");
  if (!(best > 0)) return [];
  const hits: RecordHit[] = [];
  const ordered = [...sets].sort((a, b) => a.setNumber - b.setNumber);
  for (const set of ordered) {
    if (set.isWarmup) continue;
    const estimateLb = bestE1rm([set], "lb");
    if (estimateLb > best) {
      hits.push({ id: set.id, estimateLb });
      best = estimateLb;
    }
  }
  return hits;
}
