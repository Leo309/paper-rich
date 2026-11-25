import { fxRatesFrom, markets, selectBaselines, type AssetClass, type Market } from "@/data/markets";
import { mirrorBaseline } from "./baseline";
import { buildCashflows, type InvestmentInput } from "./cashflows";
import { addMonths, monthsBetween } from "./months";
import { inflationBreakEven } from "./real";
import type { MonthKey, Series } from "./types";

export interface TimelinePoint {
  month: MonthKey;
  /**
   * The user's position (value minus any loan still owed). We only know the start
   * and end values, so the path in between assumes steady growth — the chart says so.
   */
  user: number;
  /** What everything put in so far would need to be worth to keep its purchasing power. */
  inflation: number | null;
  /** Each baseline's value by id (comparison set plus national average); null = no data. */
  baselines: Record<string, number | null>;
}

interface TimelineInput {
  market: Market;
  asset: AssetClass;
  /** US metro (CBSA code) for a US home: its average replaces the national one. */
  city?: string;
  investment: InvestmentInput;
  series: Record<string, Series>;
}

/** Year-by-year points for the "race" chart, from the purchase month to the end month. */
export function buildTimeline({ market, asset, city, investment, series }: TimelineInput) {
  const def = markets[market];
  const { baselines, national } = selectBaselines(market, asset, city);
  const compared = national ? [...baselines, national] : baselines;
  const fx = fxRatesFrom(series);

  const { buyMonth, endMonth, price, currentValue } = investment;
  const totalMonths = monthsBetween(buyMonth, endMonth);
  const checkpoints: MonthKey[] = [];
  for (let k = 0; k < totalMonths; k += 12) checkpoints.push(addMonths(buyMonth, k));
  checkpoints.push(endMonth);

  const points: TimelinePoint[] = checkpoints.map((month) => {
    const elapsed = monthsBetween(buyMonth, month);
    const assetValue = totalMonths > 0 ? price * Math.pow(currentValue / price, elapsed / totalMonths) : currentValue;
    // Re-run the cash flows "as if we stopped here" so loans and fees are reflected at every point.
    const { contributions, endValue } = buildCashflows({ ...investment, endMonth: month, currentValue: assetValue });

    const values: Record<string, number | null> = {};
    for (const baseline of compared) {
      values[baseline.id] = mirrorBaseline({
        contributions,
        series: series[baseline.seriesId],
        endMonth: month,
        homeCurrency: def.currency,
        fx,
      });
    }
    return {
      month,
      user: endValue,
      inflation: inflationBreakEven(contributions, month, series[def.cpiSeriesId]),
      baselines: values,
    };
  });

  return { points, baselineIds: compared.map((b) => b.id) };
}
