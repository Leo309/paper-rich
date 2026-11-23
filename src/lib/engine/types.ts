/** A calendar month written as "YYYY-MM", e.g. "2005-01". */
export type MonthKey = string;

export type Currency = "USD" | "CAD" | "CNY";

/**
 * Exchange rates as series of "units of this currency per 1 USD" (FRED's EXCAUS
 * convention). USD itself needs no entry; any pair converts through USD.
 */
export type FxRates = Partial<Record<Exclude<Currency, "USD">, Series>>;

/**
 * A time series stored as index LEVELS (total-return index, CPI index, FX rate),
 * never as period-over-period % changes. Any return is then simply
 * level(end) / level(start), so there is no compounding drift.
 */
export interface Series {
  id: string;
  frequency: "monthly" | "quarterly";
  /** Currency the levels are denominated in; null for unitless series like CPI. */
  currency: Currency | null;
  values: Record<MonthKey, number>;
}

/**
 * One movement of money between the user's pocket and the investment.
 * Positive = money put in (a purchase, a mortgage payment, a fee).
 * Negative = money taken out (rent received, a partial sale).
 */
export interface Contribution {
  month: MonthKey;
  amount: number;
}
