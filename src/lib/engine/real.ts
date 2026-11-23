import { levelAt } from "./series";
import type { Contribution, Currency, FxRates, MonthKey, Series } from "./types";

/**
 * Restate `amount` (in money of `fromMonth`) in the purchasing power of `baseMonth`.
 * Example: 200 in 2025, prices up 55% since 2005 -> 129 in 2005 money.
 */
export function toBaseMonthMoney(
  amount: number,
  fromMonth: MonthKey,
  baseMonth: MonthKey,
  cpi: Series,
): number | null {
  const fromLevel = levelAt(cpi, fromMonth);
  const baseLevel = levelAt(cpi, baseMonth);
  if (fromLevel === null || baseLevel === null) return null;
  return (amount * baseLevel) / fromLevel;
}

/**
 * What all the money put in would need to be worth at `month` just to keep its
 * purchasing power: each contribution grown by inflation since it was made.
 */
export function inflationBreakEven(contributions: Contribution[], month: MonthKey, cpi: Series): number | null {
  let total = 0;
  for (const c of contributions) {
    const value = toBaseMonthMoney(c.amount, c.month, month, cpi);
    if (value === null) return null;
    total += value;
  }
  return total;
}

/**
 * Convert between currencies at a month's rate, going through USD:
 * divide by "from per USD", multiply by "to per USD".
 */
export function convertCurrency(
  amount: number,
  from: Currency,
  to: Currency,
  month: MonthKey,
  fx: FxRates | undefined,
): number | null {
  if (from === to) return amount;
  const perUsd = (currency: Currency): number | null => {
    if (currency === "USD") return 1;
    const rates = fx?.[currency];
    return rates ? levelAt(rates, month) : null;
  };
  const fromRate = perUsd(from);
  const toRate = perUsd(to);
  if (fromRate === null || toRate === null) return null;
  return (amount / fromRate) * toRate;
}
