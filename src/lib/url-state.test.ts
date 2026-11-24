import { describe, expect, it } from "vitest";
import { analyzeInvestment } from "@/lib/engine/analyze";
import { allSeries } from "@/lib/data";
import { loadUrlState, shareQuery, valuesFromUrl, type InvestmentValues } from "./url-state";

const values: InvestmentValues = {
  market: "us",
  asset: "house",
  buyMonth: "2010-01",
  endMonth: "2025-12",
  price: 350_000,
  currentValue: 600_000,
  costs: { downPaymentPct: 20, mortgageRatePct: 5, mortgageYears: 30, monthlyRentIncome: 2_000 },
};

const entries = (query: string) => Object.fromEntries(new URLSearchParams(query));

describe("shareQuery", () => {
  it("hides the real amounts by rescaling the price to 100", () => {
    expect(entries(shareQuery(values, false))).toEqual({
      m: "us",
      a: "house",
      b: "2010-01",
      e: "2025-12",
      p: "100",
      v: "171.428571", // 600,000 / 350,000 * 100
      dp: "20",
      r: "5",
      t: "30",
      rent: "0.571429", // 2,000 / 350,000 * 100
    });
  });

  it("keeps the real amounts and flags them when the user chooses to show them", () => {
    const shared = entries(shareQuery(values, true));
    expect(shared.p).toBe("350000");
    expect(shared.v).toBe("600000");
    expect(shared.amt).toBe("true");
  });

  it("produces the same percentages from a rescaled link as from the real amounts", () => {
    const fromLink = valuesFromUrl(loadUrlState(`?${shareQuery(values, false)}`));
    expect(fromLink).not.toBeNull();
    const run = (v: InvestmentValues) =>
      analyzeInvestment({
        market: v.market,
        asset: v.asset,
        investment: { buyMonth: v.buyMonth, endMonth: v.endMonth, price: v.price, currentValue: v.currentValue, costs: v.costs },
        series: allSeries,
      });
    const original = run(values);
    const shared = run(fromLink as InvestmentValues);
    expect(shared.real.gainPct).toBeCloseTo(original.real.gainPct as number, 3);
    expect(shared.baselines.map((b) => b.outcome)).toEqual(original.baselines.map((b) => b.outcome));
  });
});

describe("valuesFromUrl", () => {
  it("returns null until every required field is present", () => {
    expect(valuesFromUrl(loadUrlState("?m=us&a=house&b=2010-01&e=2025-12&p=100"))).toBeNull();
  });

  it("reads a link without costs as a plain purchase", () => {
    const read = valuesFromUrl(loadUrlState("?m=ca&a=stocks&b=2010-01&e=2025-12&p=100&v=250"));
    expect(read).toEqual({
      market: "ca",
      asset: "stocks",
      buyMonth: "2010-01",
      endMonth: "2025-12",
      price: 100,
      currentValue: 250,
      costs: undefined,
    });
  });
});
