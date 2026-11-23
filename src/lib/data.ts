import { devSeries } from "@/data/dev-fixtures";
import { markets, type Market } from "@/data/markets";
import type { MonthKey, Series } from "@/lib/engine/types";

// TODO: switch to the real series from `src/data/series` once the data pipeline branch is merged.
export const allSeries: Record<string, Series> = devSeries;
export const isDevData = true;

/** Months the calculator can use for a market: limited by that market's CPI coverage. */
export function dataRange(market: Market): { first: MonthKey; last: MonthKey } {
  const months = Object.keys(allSeries[markets[market].cpiSeriesId].values).sort();
  return { first: months[0], last: months[months.length - 1] };
}
