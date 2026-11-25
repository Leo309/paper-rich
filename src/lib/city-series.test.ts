import { describe, expect, it } from "vitest";
import { analyzeInvestment } from "@/lib/engine/analyze";
import { seriesFor } from "./city-series";
import { allSeries } from "./data";

describe("seriesFor", () => {
  it("is the shared series when no city is picked", async () => {
    expect(await seriesFor(undefined)).toBe(allSeries);
  });

  it("adds the city's quarterly house prices", async () => {
    const series = await seriesFor("42644");
    expect(series["us/metro/42644"].frequency).toBe("quarterly");
    expect(series["us/cpi"]).toBe(allSeries["us/cpi"]);
  });

  it("rejects an unknown city", async () => {
    await expect(seriesFor("99999")).rejects.toThrow();
  });

  it("lets the engine compare a home with its city's average", async () => {
    const analysis = analyzeInvestment({
      market: "us",
      asset: "house",
      city: "42644",
      investment: { buyMonth: "2010-01", endMonth: "2025-01", price: 300_000, currentValue: 800_000 },
      series: await seriesFor("42644"),
    });
    expect(analysis.national?.id).toBe("us-metro-42644");
    expect(analysis.national?.endValue).toBeGreaterThan(300_000);
  });
});
