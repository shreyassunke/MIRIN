import { KG_PER_LB, formatMeasure, type Unit } from "../../lib/units";

export function kgFromLbs(lbs: number): number {
  return Math.round(lbs * KG_PER_LB * 10) / 10;
}

function trim(n: number): string {
  return String(parseFloat((Math.round(n * 100) / 100).toFixed(2)));
}

function toUnit(lbs: number, unit: Unit): number {
  return unit === "kg" ? lbs * KG_PER_LB : lbs;
}

/** One weight, in the app's unit, without a rate suffix. */
export function formatWeight(lbs: number, unit: Unit): string {
  const suffix = unit === "kg" ? "kg" : "lb";
  return `${trim(toUnit(lbs, unit))} ${suffix}`;
}

/**
 * A weekly rate in the app's weight unit. Pounds in, display out.
 * `highLbs` null means "under lowLbs", used for the advanced gain ceiling.
 */
export function formatWeekly(lowLbs: number, highLbs: number | null, unit: Unit): string {
  const suffix = unit === "kg" ? "kg/wk" : "lb/wk";
  if (highLbs == null) return `Under ${trim(toUnit(lowLbs, unit))} ${suffix}`;
  return `${trim(toUnit(lowLbs, unit))}–${trim(toUnit(highLbs, unit))} ${suffix}`;
}

export function formatCount(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : formatMeasure(rounded);
}

/** Body-fat estimate as a band. The point value is never the thing we show. */
export function fatBand(point: number): { low: number; high: number; text: string } {
  const low = Math.max(2, point - 4);
  const high = Math.min(70, point + 4);
  return {
    low,
    high,
    text: `${formatMeasure(low)}–${formatMeasure(high)}%`,
  };
}
