// Parsers come from "nuqs/server" so this file works in client components,
// server pages and the image route alike.
import {
  createLoader,
  createSerializer,
  parseAsBoolean,
  parseAsFloat,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from "nuqs/server";
import type { AssetClass, Market } from "@/data/markets";
import type { HoldingCosts } from "@/lib/engine/cashflows";
import type { MonthKey } from "@/lib/engine/types";

export interface InvestmentValues {
  market: Market;
  asset: AssetClass;
  buyMonth: MonthKey;
  endMonth: MonthKey;
  price: number;
  currentValue: number;
  costs?: HoldingCosts;
}

// Short keys keep shared links readable; the URL *is* the input, so a link reproduces the result.
export const urlParsers = {
  m: parseAsStringLiteral(["us", "ca"] as const),
  a: parseAsStringLiteral(["house", "stocks", "gold", "other"] as const),
  b: parseAsString, // buy month, YYYY-MM
  e: parseAsString, // end month, YYYY-MM
  p: parseAsFloat, // price paid
  v: parseAsFloat, // value now / sale price
  dp: parseAsFloat, // down payment %
  r: parseAsFloat, // mortgage rate %
  t: parseAsFloat, // mortgage term, years
  f: parseAsFloat, // one-time fees %
  h: parseAsFloat, // yearly upkeep %
  rent: parseAsFloat, // monthly rent
  amt: parseAsBoolean, // share link shows real amounts
};

export type UrlState = inferParserType<typeof urlParsers>;

export const loadUrlState = createLoader(urlParsers);
const serialize = createSerializer(urlParsers);

export function valuesFromUrl(q: UrlState): InvestmentValues | null {
  if (!q.m || !q.a || !q.b || !q.e || !q.p || !q.v) return null;
  const costs: HoldingCosts = {};
  if (q.dp !== null) costs.downPaymentPct = q.dp;
  if (q.r !== null) costs.mortgageRatePct = q.r;
  if (q.t !== null) costs.mortgageYears = q.t;
  if (q.f !== null) costs.upfrontFeesPct = q.f;
  if (q.h !== null) costs.annualHoldingCostPct = q.h;
  if (q.rent !== null) costs.monthlyRentIncome = q.rent;
  return {
    market: q.m,
    asset: q.a,
    buyMonth: q.b,
    endMonth: q.e,
    price: q.p,
    currentValue: q.v,
    costs: Object.keys(costs).length > 0 ? costs : undefined,
  };
}

/** URL state for a set of values, with every money amount multiplied by `scale`. */
export function urlStateFor(values: InvestmentValues, scale = 1): Omit<UrlState, "amt"> {
  // 6 decimals keeps rescaled links exact enough that percentages match to 0.001 points.
  const round = (n: number) => Number((n * scale).toFixed(6));
  const c = values.costs ?? {};
  return {
    m: values.market,
    a: values.asset,
    b: values.buyMonth,
    e: values.endMonth,
    p: round(values.price),
    v: round(values.currentValue),
    dp: c.downPaymentPct ?? null,
    r: c.mortgageRatePct ?? null,
    t: c.mortgageYears ?? null,
    f: c.upfrontFeesPct ?? null,
    h: c.annualHoldingCostPct ?? null,
    rent: c.monthlyRentIncome === undefined ? null : round(c.monthlyRentIncome),
  };
}

/**
 * Query string for a share link. By default the amounts are rescaled so the price
 * is 100: every percentage and win/loss stays identical (all flows scale together),
 * but the link no longer reveals how much money the person has.
 */
export function shareQuery(values: InvestmentValues, showAmounts: boolean): string {
  const state = showAmounts
    ? { ...urlStateFor(values), amt: true }
    : { ...urlStateFor(values, 100 / values.price), amt: null };
  return serialize(state).replace(/^\?/, "");
}
