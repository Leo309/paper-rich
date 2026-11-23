import { convertCurrency } from "./real";
import { levelAt } from "./series";
import type { Contribution, Currency, FxRates, MonthKey, Series } from "./types";

interface MirrorInput {
  /** The user's own cash flows, replayed into the baseline on the same months. */
  contributions: Contribution[];
  /** Undefined when the series was never loaded — treated like missing data. */
  series: Series | undefined;
  endMonth: MonthKey;
  homeCurrency: Currency;
  /** Only needed when the baseline is priced in another currency. */
  fx?: FxRates;
}

/**
 * "What if the same money had gone into this baseline on the same days?"
 *
 * Each contribution buys units at that month's index level (money taken out sells
 * units), and the units are valued at the end month. Returns the value in the
 * user's home currency, or null when the data does not cover every month —
 * the UI shows that as "not enough data" instead of guessing.
 */
export function mirrorBaseline({
  contributions,
  series,
  endMonth,
  homeCurrency,
  fx,
}: MirrorInput): number | null {
  if (!series) return null;
  const seriesCurrency = series.currency ?? homeCurrency;
  let units = 0;

  for (const { month, amount } of contributions) {
    const level = levelAt(series, month);
    const converted = convertCurrency(amount, homeCurrency, seriesCurrency, month, fx);
    if (level === null || converted === null) return null;
    units += converted / level;
  }

  const endLevel = levelAt(series, endMonth);
  if (endLevel === null) return null;
  return convertCurrency(units * endLevel, seriesCurrency, homeCurrency, endMonth, fx);
}
