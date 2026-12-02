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
import { appliesCity, type AssetClass, type Market } from "@/data/markets";
import { US_METROS } from "@/data/us-metros";
import { pickCosts } from "@/lib/cost-fields";
import { dataRange } from "@/lib/data";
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
  /** US metro (CBSA code), only for a US home. */
  city?: string;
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
  c: parseAsString, // city: US metro CBSA code, only for a US home
};

export type UrlState = inferParserType<typeof urlParsers>;

export const loadUrlState = createLoader(urlParsers);
const serialize = createSerializer(urlParsers);

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_AMOUNT = 1e12;
const within = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;

/**
 * Turn URL state into investment values, or null when anything is missing or out of
 * bounds. The URL is untrusted input (anyone can craft a share link), so months must sit
 * inside the market's data and every number must be finite and sane — this keeps the
 * work per request small and stops broken links from crashing the page.
 */
export function valuesFromUrl(q: UrlState): InvestmentValues | null {
  if (!q.m || !q.a || !q.b || !q.e || q.p === null || q.v === null) return null;
  if (!MONTH.test(q.b) || !MONTH.test(q.e)) return null;
  // A city must be one we have, and only a US home can have one.
  const city = q.c ?? undefined;
  if (city !== undefined && (!appliesCity(q.m, q.a, city) || !US_METROS.some((m) => m.id === city))) return null;
  const range = dataRange(q.m, city);
  if (q.b < range.first || q.e > range.last || q.e <= q.b) return null;
  if (!within(q.p, Number.MIN_VALUE, MAX_AMOUNT) || !within(q.v, 0, MAX_AMOUNT)) return null;

  const costs: HoldingCosts = {};
  const percent = (n: number | null) => n === null || within(n, 0, 100);
  if (!percent(q.dp) || !percent(q.r) || !percent(q.f) || !percent(q.h)) return null;
  if (q.t !== null && !within(q.t, 1, 50)) return null;
  if (q.rent !== null && !within(q.rent, 0, MAX_AMOUNT)) return null;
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
    costs: pickCosts(q.a, costs),
    ...(city ? { city } : {}),
  };
}

/**
 * The form's starting point from an incomplete link, such as "/?m=us&a=house&c=42644&b=2010-01"
 * from a city page: market, asset, city and buy month, each kept only if valid on its own.
 */
export function prefillFromUrl(q: UrlState): Partial<InvestmentValues> {
  if (!q.m) return {};
  const out: Partial<InvestmentValues> = { market: q.m };
  if (q.a) out.asset = q.a;
  const city = q.c ?? undefined;
  if (city && q.a && appliesCity(q.m, q.a, city) && US_METROS.some((m) => m.id === city)) out.city = city;
  const range = dataRange(q.m, out.city);
  if (q.b && MONTH.test(q.b) && q.b >= range.first && q.b < range.last) out.buyMonth = q.b;
  return out;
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
    c: values.city ?? null,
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
