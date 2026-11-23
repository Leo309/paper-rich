import { monthsBetween } from "./months";
import type { MonthKey, Series } from "./types";

// "YYYY-MM" keys sort correctly as plain strings.
function sortedMonths(series: Series): MonthKey[] {
  return Object.keys(series.values).sort();
}

export function latestMonth(series: Series): MonthKey {
  const months = sortedMonths(series);
  return months[months.length - 1];
}

/**
 * Level of a series in a given month, or null when the data does not cover it.
 *
 * Quarterly series (e.g. house prices) are filled in between quarter points with
 * geometric interpolation: prices compound, so a straight line would overstate
 * mid-quarter values when prices grow quickly.
 */
export function levelAt(series: Series, month: MonthKey): number | null {
  const exact = series.values[month];
  if (exact !== undefined) return exact;
  if (series.frequency === "monthly") return null;

  const months = sortedMonths(series);
  const nextIndex = months.findIndex((m) => m > month);
  // Before the first point or after the last one: we never extrapolate.
  if (nextIndex <= 0) return null;

  const before = months[nextIndex - 1];
  const after = months[nextIndex];
  const fraction = monthsBetween(before, month) / monthsBetween(before, after);
  const startLevel = series.values[before];
  const endLevel = series.values[after];
  return startLevel * Math.pow(endLevel / startLevel, fraction);
}
