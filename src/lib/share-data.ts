import { markets } from "@/data/markets";
import { seriesFor } from "@/lib/city-series";
import { analyzeInvestment } from "@/lib/engine/analyze";
import { buildShareSummary, type ShareSummary } from "@/lib/share-summary";
import { valuesFromUrl, type InvestmentValues, type UrlState } from "@/lib/url-state";

/**
 * Recompute a result from a share link's query. Returns null for incomplete or broken
 * links so callers can fall back to a generic card instead of erroring.
 */
export async function summaryFromUrl(q: UrlState): Promise<{ values: InvestmentValues; summary: ShareSummary } | null> {
  const values = valuesFromUrl(q);
  if (!values || !/^\d{4}-\d{2}$/.test(values.buyMonth) || !/^\d{4}-\d{2}$/.test(values.endMonth)) return null;
  try {
    const analysis = analyzeInvestment({
      market: values.market,
      asset: values.asset,
      city: values.city,
      investment: {
        buyMonth: values.buyMonth,
        endMonth: values.endMonth,
        price: values.price,
        currentValue: values.currentValue,
        costs: values.costs,
      },
      series: await seriesFor(values.city),
    });
    const summary = buildShareSummary({
      asset: values.asset,
      buyMonth: values.buyMonth,
      currency: markets[values.market].currency,
      analysis,
      showAmounts: q.amt === true,
      city: values.city,
    });
    return { values, summary };
  } catch {
    return null;
  }
}
