import { describe, expect, it } from "vitest";
import { analyzeInvestment } from "./analyze";
import type { Currency, Series } from "./types";

const monthly = (id: string, currency: Currency | null, values: Record<string, number>): Series => ({
  id,
  frequency: "monthly",
  currency,
  values,
});

// A Canadian scenario in thousands of CAD: bought for 400 in 2010, worth 800 in 2025.
const series: Record<string, Series> = {
  "ca/cpi": monthly("ca/cpi", null, { "2010-01": 100, "2025-01": 138 }),
  "ca/gic-1y": monthly("ca/gic-1y", "CAD", { "2010-01": 1, "2025-01": 1.35 }),
  "ca/tsx-tr": monthly("ca/tsx-tr", "CAD", { "2010-01": 1000, "2025-01": 2600 }),
  "us/sp500-tr": monthly("us/sp500-tr", "USD", { "2010-01": 100, "2025-01": 500 }),
  "fx/cad-per-usd": monthly("fx/cad-per-usd", "CAD", { "2010-01": 1.05, "2025-01": 1.44 }),
  "ca/house": monthly("ca/house", "CAD", { "2010-01": 100, "2025-01": 230 }),
};

const run = (data: Record<string, Series>) =>
  analyzeInvestment({
    market: "ca",
    asset: "house",
    investment: { buyMonth: "2010-01", endMonth: "2025-01", price: 400, currentValue: 800 },
    series: data,
  });

describe("analyzeInvestment", () => {
  it("reports the paper gain and its annual rate", () => {
    const result = run(series);
    expect(result.nominal.gainPct).toBeCloseTo(100, 6);
    // doubling in 15 years: 2^(1/15) - 1
    expect(result.nominal.annualizedPct).toBeCloseTo(4.7294, 4);
  });

  it("removes inflation from the gain", () => {
    // 800 / 1.38 = 579.71 in 2010 money -> +44.93%
    const result = run(series);
    expect(result.real.gainPct).toBeCloseTo(44.93, 2);
    // what the money needed just to keep its purchasing power: 400 * 1.38
    expect(result.inflationBreakEven).toBeCloseTo(552, 6);
  });

  it("scores each baseline as a win or a loss with the money difference", () => {
    // S&P 500 in CAD: 400 / 1.05 USD * 5 * 1.44 = 2742.86
    const result = run(series);
    expect(result.baselines.map((b) => [b.id, b.outcome, Math.round(b.difference ?? NaN)])).toEqual([
      ["ca-gic-1y", "win", 260],
      ["ca-tsx", "lose", -240],
      ["ca-sp500", "lose", -1943],
    ]);
  });

  it("compares the user with the national average of their own asset class", () => {
    const result = run(series);
    expect(result.national?.id).toBe("ca-house");
    expect(result.national?.outcome).toBe("lose");
    expect(result.national?.difference).toBeCloseTo(-120, 6);
  });

  it("always measures the gap against the S&P 500, even when it is not in the comparison set", () => {
    // 400 CAD = 380.95 USD in 2010 -> x5 = 1904.76 USD -> 2742.86 CAD in 2025.
    const gold = analyzeInvestment({
      market: "ca",
      asset: "gold",
      investment: { buyMonth: "2010-01", endMonth: "2025-01", price: 400, currentValue: 800 },
      series: { ...series, "us/gold-usd": monthly("us/gold-usd", "USD", { "2010-01": 1, "2025-01": 2 }) },
    });
    expect(gold.baselines.map((b) => b.id)).not.toContain("ca-sp500");
    expect(gold.sp500?.id).toBe("ca-sp500");
    expect(gold.sp500?.difference).toBeCloseTo(800 - 2742.857, 2);
    expect(gold.sp500?.outcome).toBe("lose");
  });

  it("counts rent received as part of the return instead of shrinking the money put in", () => {
    const flat = monthly("ca/cpi", null, Object.fromEntries(
      Array.from({ length: 13 }, (_, i) => [`${i === 12 ? "2021-01" : `2020-${String(i + 1).padStart(2, "0")}`}`, 100]),
    ));
    const result = analyzeInvestment({
      market: "ca",
      asset: "house",
      // flat price, 1 a month of rent for 12 months
      investment: { buyMonth: "2020-01", endMonth: "2021-01", price: 100, currentValue: 100, costs: { monthlyRentIncome: 1 } },
      series: { ...series, "ca/cpi": flat },
    });
    expect(result.totalPutIn).toBe(100);
    expect(result.totalTakenOut).toBe(12);
    // (100 left + 12 received) / 100 put in - 1 = 12%, not 100 / 88 - 1
    expect(result.nominal.gainPct).toBeCloseTo(12, 6);
    expect(result.real.gainPct).toBeCloseTo(12, 6);
  });

  it("marks a baseline as not enough data instead of guessing", () => {
    const shortTsx = monthly("ca/tsx-tr", "CAD", { "2012-01": 1200, "2025-01": 2600 });
    const result = run({ ...series, "ca/tsx-tr": shortTsx });
    const tsx = result.baselines.find((b) => b.id === "ca-tsx");
    expect(tsx?.outcome).toBe("insufficient");
    expect(tsx?.endValue).toBeNull();
  });
});
