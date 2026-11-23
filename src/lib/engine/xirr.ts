import { monthsBetween } from "./months";
import type { MonthKey } from "./types";

interface Flow {
  month: MonthKey;
  /** Negative = paid in, positive = received. */
  amount: number;
}

/**
 * Money-weighted annual return (the rate that makes the flows' present value zero).
 * With one buy and one sell this equals the plain compound annual growth rate;
 * with monthly mortgage payments it weights each payment by how long it was invested.
 *
 * Solved with bisection rather than Newton's method: slower, but it cannot
 * diverge, and a few dozen flows make speed irrelevant.
 */
export function xirr(flows: Flow[]): number | null {
  const hasOut = flows.some((f) => f.amount < 0);
  const hasIn = flows.some((f) => f.amount > 0);
  if (!hasOut || !hasIn) return null;

  const first = flows.reduce((min, f) => (f.month < min ? f.month : min), flows[0].month);
  const timed = flows.map((f) => ({ years: monthsBetween(first, f.month) / 12, amount: f.amount }));

  const presentValue = (rate: number) =>
    timed.reduce((sum, f) => sum + f.amount / Math.pow(1 + rate, f.years), 0);

  let low = -0.9999;
  let high = 100;
  let pvLow = presentValue(low);
  if (Math.sign(pvLow) === Math.sign(presentValue(high))) return null;

  for (let i = 0; i < 200; i++) {
    const mid = (low + high) / 2;
    const pvMid = presentValue(mid);
    if (Math.sign(pvMid) === Math.sign(pvLow)) {
      low = mid;
      pvLow = pvMid;
    } else {
      high = mid;
    }
  }
  return (low + high) / 2;
}
