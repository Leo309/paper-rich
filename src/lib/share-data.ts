import { markets } from "@/data/markets";
import { allSeries } from "@/lib/data";
import { analyzeInvestment } from "@/lib/engine/analyze";
import { buildShareSummary, type ShareSummary } from "@/lib/share-summary";
import { valuesFromUrl, type InvestmentValues, type UrlState } from "@/lib/url-state";

/**
 * Recompute a result from a share link's query. Returns null for incomplete or broken
 * links so callers can fall back to a generic card instead of erroring.
 */
export function summaryFromUrl(q: UrlState): { values: InvestmentValues; summary: ShareSummary } | null {
  const values = valuesFromUrl(q);
  if (!values || !/^\d{4}-\d{2}$/.test(values.buyMonth) || !/^\d{4}-\d{2}$/.test(values.endMonth)) return null;
  try {
    const analysis = analyzeInvestment({
      market: values.market,
      asset: values.asset,
      investment: {
        buyMonth: values.buyMonth,
        endMonth: values.endMonth,
        price: values.price,
        currentValue: values.currentValue,
        costs: values.costs,
      },
      series: allSeries,
    });
    const summary = buildShareSummary({
      asset: values.asset,
      buyMonth: values.buyMonth,
      currency: markets[values.market].currency,
      analysis,
      showAmounts: q.amt === true,
    });
    return { values, summary };
  } catch {
    return null;
  }
}
