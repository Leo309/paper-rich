import { fxRatesFrom, markets, selectBaselines, sp500Baseline, type AssetClass, type BaselineDef, type Market } from "@/data/markets";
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
  /** All money the user put in (purchase, payments, fees). */
  totalPutIn: number;
  /** All money the user got out along the way (rent), as a positive number. */
  totalTakenOut: number;
  nominal: { endValue: number; gainPct: number; annualizedPct: number | null };
  /** Same numbers after removing inflation (in money of the purchase month). */
  real: { gainPct: number | null; annualizedPct: number | null };
  /** End value needed just to keep the purchasing power of everything put in. */
  inflationBreakEven: number | null;
  baselines: BaselineResult[];
  national: BaselineResult | null;
  /** The user against the S&P 500 with the same cash flows, whether or not it is in the comparison set. */
  sp500: BaselineResult | null;
}

interface AnalyzeInput {
  market: Market;
  asset: AssetClass;
  /** US metro (CBSA code) for a US home: its average replaces the national one. */
  city?: string;
  investment: InvestmentInput;
  /** All series the market needs (and the city's, if any), keyed by seriesId. */
  series: Record<string, Series>;
}

// XIRR wants money in as negative and money out as positive.
function toFlows(contributions: Contribution[], endMonth: MonthKey, endValue: number) {
  return [...contributions.map((c) => ({ month: c.month, amount: -c.amount })), { month: endMonth, amount: endValue }];
}

const toPct = (rate: number | null) => (rate === null ? null : rate * 100);

// Split flows into money in and money out. Measuring the gain against money *in* keeps the
// percentage meaningful even when rent covers most of the mortgage (net money in near zero).
function totals(amounts: number[]) {
  let putIn = 0;
  let takenOut = 0;
  for (const amount of amounts) {
    if (amount > 0) putIn += amount;
    else takenOut -= amount;
  }
  return { putIn, takenOut };
}

const gainPct = (endValue: number, putIn: number, takenOut: number) => ((endValue + takenOut) / putIn - 1) * 100;

export function analyzeInvestment({ market, asset, city, investment, series }: AnalyzeInput): Analysis {
  const def = markets[market];
  const cpi = series[def.cpiSeriesId];
  const { buyMonth, endMonth } = investment;
  const { contributions, endValue } = buildCashflows(investment);
  const { putIn, takenOut } = totals(contributions.map((c) => c.amount));

  // Real terms: restate every flow in purchase-month money, then measure as usual.
  const realContributions = contributions.map((c) => toBaseMonthMoney(c.amount, c.month, buyMonth, cpi));
  const realEnd = toBaseMonthMoney(endValue, endMonth, buyMonth, cpi);
  const realReady = realEnd !== null && realContributions.every((v) => v !== null);
  const realTotals = realReady ? totals(realContributions as number[]) : null;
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

  const { baselines, national } = selectBaselines(market, asset, city);
  const sp500 = sp500Baseline(market);
  return {
    totalPutIn: putIn,
    totalTakenOut: takenOut,
    nominal: {
      endValue,
      gainPct: gainPct(endValue, putIn, takenOut),
      annualizedPct: toPct(xirr(toFlows(contributions, endMonth, endValue))),
    },
    real: {
      gainPct: realTotals && realEnd !== null ? gainPct(realEnd, realTotals.putIn, realTotals.takenOut) : null,
      annualizedPct: realFlows ? toPct(xirr(realFlows)) : null,
    },
    inflationBreakEven: inflationBreakEven(contributions, endMonth, cpi),
    baselines: baselines.map(compare),
    national: national ? compare(national) : null,
    sp500: sp500 ? compare(sp500) : null,
  };
}
