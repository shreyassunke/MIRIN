import { parseLocalDate, toLocalISODate } from "../../lib/rotation";

export function addDays(iso: string, days: number): string {
  const date = parseLocalDate(iso);
  date.setDate(date.getDate() + days);
  return toLocalISODate(date);
}

/** Whole days from `earlier` to `later`. Negative when `later` comes first. */
export function daysBetween(earlier: string, later: string): number {
  const ms = parseLocalDate(later).getTime() - parseLocalDate(earlier).getTime();
  return Math.round(ms / 86_400_000);
}
