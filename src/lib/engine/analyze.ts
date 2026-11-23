import { fxRatesFrom, markets, selectBaselines, type AssetClass, type BaselineDef, type Market } from "@/data/markets";
import { mirrorBaseline } from "./baseline";
import { buildCashflows, type InvestmentInput } from "./cashflows";
import { inflationBreakEven, toBaseMonthMoney } from "./real";
import type { Contribution, MonthKey, Series } from "./types";
import { xirr } from "./xirr";

export type Outcome = "win" | "lose" | "tie" | "insufficient";

export interface BaselineResult {
  id: string;
  /** Value at the end month in the user's currency; null when data does not cover the period. */
  endValue: number | null;
  annualizedPct: number | null;
  /** User's end value minus the baseline's: positive means the user did better. */
  difference: number | null;
  outcome: Outcome;
}

export interface Analysis {
  totalPutIn: number;
  nominal: { endValue: number; gainPct: number; annualizedPct: number | null };
  /** Same numbers after removing inflation (in money of the purchase month). */
  real: { gainPct: number | null; annualizedPct: number | null };
  /** End value needed just to keep the purchasing power of everything put in. */
  inflationBreakEven: number | null;
  baselines: BaselineResult[];
  national: BaselineResult | null;
}

interface AnalyzeInput {
  market: Market;
  asset: AssetClass;
  investment: InvestmentInput;
  /** All series the market needs, keyed by seriesId. */
  series: Record<string, Series>;
}

// XIRR wants money in as negative and money out as positive.
function toFlows(contributions: Contribution[], endMonth: MonthKey, endValue: number) {
  return [...contributions.map((c) => ({ month: c.month, amount: -c.amount })), { month: endMonth, amount: endValue }];
}

const toPct = (rate: number | null) => (rate === null ? null : rate * 100);

function sumOrNull(values: (number | null)[]): number | null {
  if (values.some((v) => v === null)) return null;
  return (values as number[]).reduce((a, b) => a + b, 0);
}

export function analyzeInvestment({ market, asset, investment, series }: AnalyzeInput): Analysis {
  const def = markets[market];
  const cpi = series[def.cpiSeriesId];
  const { buyMonth, endMonth } = investment;
  const { contributions, endValue } = buildCashflows(investment);
  const totalPutIn = contributions.reduce((sum, c) => sum + c.amount, 0);

  // Real terms: restate every flow in purchase-month money, then measure as usual.
  const realContributions = contributions.map((c) => toBaseMonthMoney(c.amount, c.month, buyMonth, cpi));
  const realEnd = toBaseMonthMoney(endValue, endMonth, buyMonth, cpi);
  const realPutIn = sumOrNull(realContributions);
  const realReady = realPutIn !== null && realEnd !== null;
  const realFlows = realReady
    ? toFlows(
        contributions.map((c, i) => ({ month: c.month, amount: realContributions[i] as number })),
        endMonth,
        realEnd,
      )
    : null;

  const fx = fxRatesFrom(series);

  const compare = (baseline: BaselineDef): BaselineResult => {
    const baselineEnd = mirrorBaseline({
      contributions,
      series: series[baseline.seriesId],
      endMonth,
      homeCurrency: def.currency,
      fx,
    });
    if (baselineEnd === null) {
      return { id: baseline.id, endValue: null, annualizedPct: null, difference: null, outcome: "insufficient" };
    }
    const difference = endValue - baselineEnd;
    const outcome: Outcome = Math.abs(difference) < 1e-9 ? "tie" : difference > 0 ? "win" : "lose";
    return {
      id: baseline.id,
      endValue: baselineEnd,
      annualizedPct: toPct(xirr(toFlows(contributions, endMonth, baselineEnd))),
      difference,
      outcome,
    };
  };

  const { baselines, national } = selectBaselines(market, asset);
  return {
    totalPutIn,
    nominal: {
      endValue,
      gainPct: (endValue / totalPutIn - 1) * 100,
      annualizedPct: toPct(xirr(toFlows(contributions, endMonth, endValue))),
    },
    real: {
      gainPct: realReady ? (realEnd / realPutIn - 1) * 100 : null,
      annualizedPct: realFlows ? toPct(xirr(realFlows)) : null,
    },
    inflationBreakEven: inflationBreakEven(contributions, endMonth, cpi),
    baselines: baselines.map(compare),
    national: national ? compare(national) : null,
  };
}
