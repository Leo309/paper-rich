import { describe, expect, it } from "vitest";
import { FX_SERIES_IDS, markets } from "@/data/markets";
import { analyzeInvestment } from "@/lib/engine/analyze";
import { allSeries, seriesMeta } from "./index";

const referencedIds = () => {
  const ids = new Set<string>(Object.values(FX_SERIES_IDS));
  for (const market of Object.values(markets)) {
    ids.add(market.cpiSeriesId);
    ids.add(market.safe.seriesId);
    market.ranked.forEach((b) => ids.add(b.seriesId));
  }
  return ids;
};

describe("generated series", () => {
  it("provides every series markets.ts refers to, and nothing else", () => {
    expect(new Set(Object.keys(allSeries))).toEqual(referencedIds());
  });

  it("carries source attribution for every series", () => {
    for (const id of Object.keys(allSeries)) {
      expect(seriesMeta[id].source.length).toBeGreaterThan(0);
      expect(seriesMeta[id].sourceUrl).toMatch(/^https:\/\//);
    }
  });

  it("runs the engine end to end on real data (US house bought 2010, sold 2025)", () => {
    const result = analyzeInvestment({
      market: "us",
      asset: "house",
      investment: { buyMonth: "2010-06", endMonth: "2025-06", price: 300_000, currentValue: 600_000 },
      series: allSeries,
    });
    // Every baseline and the national average are covered by the data for this period.
    expect(result.baselines.map((b) => b.outcome)).not.toContain("insufficient");
    expect(result.national?.outcome).not.toBe("insufficient");
    // CPI-U rose about 45% from mid-2010 to mid-2025, so real gain is far below +100%.
    expect(result.real.gainPct).toBeGreaterThan(30);
    expect(result.real.gainPct).toBeLessThan(45);
  });

  it("converts a US baseline for a Canadian investor through the FX series", () => {
    const result = analyzeInvestment({
      market: "ca",
      asset: "house",
      investment: { buyMonth: "2005-01", endMonth: "2025-01", price: 400_000, currentValue: 900_000 },
      series: allSeries,
    });
    const sp500 = result.baselines.find((b) => b.id === "ca-sp500");
    expect(sp500?.outcome).not.toBe("insufficient");
    // The S&P 500 in CAD returned roughly 10-12%/yr over 2005-2025.
    expect(sp500?.annualizedPct).toBeGreaterThan(8);
    expect(sp500?.annualizedPct).toBeLessThan(14);
  });
});
