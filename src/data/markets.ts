import type { Currency, FxRates, Series } from "@/lib/engine/types";

export type Market = "us" | "ca";
export type AssetClass = "house" | "stocks" | "gold" | "other";

export interface BaselineDef {
  id: string;
  /** Key of the series file under src/data/series, e.g. "us/sp500-tr". */
  seriesId: string;
  /**
   * What kind of asset this baseline is, so we can skip the user's own kind.
   * "foreign-stocks" is never skipped: a Canadian stock investor still learns
   * something from the S&P 500, which is not their own market.
   */
  assetClass: AssetClass | "cash" | "foreign-stocks";
}

interface MarketDef {
  currency: Currency;
  cpiSeriesId: string;
  /** The "do nothing risky" option most people treat as safe. Always shown. */
  safe: BaselineDef;
  /** Mainstream choices, most popular first. */
  ranked: BaselineDef[];
}

/** Units of each currency per 1 USD, used when a baseline is priced in another currency. */
export const FX_SERIES_IDS: Partial<Record<Currency, string>> = {
  CAD: "fx/cad-per-usd",
};

/** Pick the loaded FX series out of the full series map. */
export function fxRatesFrom(series: Record<string, Series>): FxRates {
  const fx: FxRates = {};
  for (const [currency, seriesId] of Object.entries(FX_SERIES_IDS)) {
    if (series[seriesId]) fx[currency as keyof FxRates] = series[seriesId];
  }
  return fx;
}

export const markets: Record<Market, MarketDef> = {
  us: {
    currency: "USD",
    cpiSeriesId: "us/cpi",
    // 3-month T-bills stand in for savings accounts, CDs and money market funds.
    safe: { id: "us-tbill", seriesId: "us/tbill-3m", assetClass: "cash" },
    // Gallup "best long-term investment", April 2026: real estate 38% > stocks 20% > gold 18%.
    ranked: [
      { id: "us-house", seriesId: "us/house", assetClass: "house" },
      { id: "us-sp500", seriesId: "us/sp500-tr", assetClass: "stocks" },
      { id: "us-gold", seriesId: "us/gold-usd", assetClass: "gold" },
    ],
  },
  ca: {
    currency: "CAD",
    cpiSeriesId: "ca/cpi",
    // 1-year GIC at the big banks' posted rate: the default "safe" choice in Canada.
    safe: { id: "ca-gic-1y", seriesId: "ca/gic-1y", assetClass: "cash" },
    // No Gallup-style "best investment" poll exists for Canada (checked Nov 2026).
    // Product call: housing first (Canada's dominant household asset), then the TSX,
    // then the S&P 500, which Canadians hold widely through US-index ETFs.
    // SIMA Investor Survey 2025 backs GICs, funds and stocks as the most familiar products.
    ranked: [
      { id: "ca-house", seriesId: "ca/house", assetClass: "house" },
      { id: "ca-tsx", seriesId: "ca/tsx-tr", assetClass: "stocks" },
      { id: "ca-sp500", seriesId: "us/sp500-tr", assetClass: "foreign-stocks" },
      { id: "ca-gold", seriesId: "us/gold-usd", assetClass: "gold" },
    ],
  },
};

/** The average home of a US metro area (FHFA, quarterly), keyed by its CBSA code. */
export function cityHouseBaseline(city: string): BaselineDef {
  return { id: `us-metro-${city}`, seriesId: `us/metro/${city}`, assetClass: "house" };
}

/** Only a US home can have a city for now (FHFA metros); anything else ignores it. */
export function appliesCity(market: Market, asset: AssetClass, city: string | undefined): city is string {
  return city !== undefined && market === "us" && asset === "house";
}

/**
 * The comparison set: the safe option plus the two most popular mainstream choices,
 * skipping the user's own asset class (comparing a house with "houses" says nothing).
 * The user's own class is returned separately as the national average to beat, or, for
 * a US home with a city picked, as that city's average home.
 */
export function selectBaselines(market: Market, asset: AssetClass, city?: string) {
  const def = markets[market];
  const others = def.ranked.filter((b) => b.assetClass !== asset);
  const national = appliesCity(market, asset, city)
    ? cityHouseBaseline(city)
    : (def.ranked.find((b) => b.assetClass === asset) ?? null);
  return { baselines: [def.safe, ...others.slice(0, 2)], national };
}

/** The S&P 500 baseline of a market: the yardstick every result is also measured against in dollars. */
export function sp500Baseline(market: Market): BaselineDef | null {
  return markets[market].ranked.find((b) => b.seriesId === "us/sp500-tr") ?? null;
}
