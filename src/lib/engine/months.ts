import type { MonthKey } from "./types";

// Convert "YYYY-MM" to a running month count so month math is plain integer math.
function toIndex(month: MonthKey): number {
  const [year, mon] = month.split("-").map(Number);
  return year * 12 + (mon - 1);
}

function fromIndex(index: number): MonthKey {
  const year = Math.floor(index / 12);
  const mon = (index % 12) + 1;
  return `${year}-${String(mon).padStart(2, "0")}`;
}

/** Number of months from `start` to `end` (negative if `end` is earlier). */
export function monthsBetween(start: MonthKey, end: MonthKey): number {
  return toIndex(end) - toIndex(start);
}

export function addMonths(month: MonthKey, count: number): MonthKey {
  return fromIndex(toIndex(month) + count);
}
