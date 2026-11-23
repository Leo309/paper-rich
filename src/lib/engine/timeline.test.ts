import { describe, expect, it } from "vitest";
import { buildTimeline } from "./timeline";
import type { Series } from "./types";

const monthly = (id: string, currency: "USD" | null, values: Record<string, number>): Series => ({
  id,
  frequency: "monthly",
  currency,
  values,
});

const series: Record<string, Series> = {
  "us/cpi": monthly("us/cpi", null, { "2010-01": 100, "2011-01": 105, "2011-07": 108, "2012-01": 110 }),
  "us/sp500-tr": monthly("us/sp500-tr", "USD", { "2010-01": 100, "2011-01": 110, "2011-07": 130, "2012-01": 150 }),
  // gold only starts in 2011, so its 2010 point must be empty
  "us/gold-usd": monthly("us/gold-usd", "USD", { "2011-01": 50, "2012-01": 60 }),
};

describe("buildTimeline", () => {
  it("has one point per year from the purchase to the end", () => {
    const { points } = buildTimeline({
      market: "us",
      asset: "house",
      investment: { buyMonth: "2010-01", endMonth: "2012-01", price: 100, currentValue: 121 },
      series,
    });
    expect(points.map((p) => p.month)).toEqual(["2010-01", "2011-01", "2012-01"]);
  });

  it("ends on the end month even when it is not a full year later", () => {
    const { points } = buildTimeline({
      market: "us",
      asset: "house",
      investment: { buyMonth: "2010-01", endMonth: "2011-07", price: 100, currentValue: 121 },
      series,
    });
    expect(points.map((p) => p.month)).toEqual(["2010-01", "2011-01", "2011-07"]);
  });

  it("smooths the user's value at a constant growth rate between the two known points", () => {
    const { points } = buildTimeline({
      market: "us",
      asset: "house",
      investment: { buyMonth: "2010-01", endMonth: "2012-01", price: 100, currentValue: 121 },
      series,
    });
    // 100 -> 121 over 2 years is 10% a year
    expect(points.map((p) => p.user)).toEqual([100, expect.closeTo(110, 6), expect.closeTo(121, 6)]);
  });

  it("tracks each baseline and the inflation break-even line year by year", () => {
    const { points } = buildTimeline({
      market: "us",
      asset: "house",
      investment: { buyMonth: "2010-01", endMonth: "2012-01", price: 100, currentValue: 121 },
      series,
    });
    expect(points.map((p) => p.baselines["us-sp500"])).toEqual([100, 110, 150]);
    expect(points.map((p) => p.inflation)).toEqual([100, 105, 110]);
  });

  it("leaves a baseline empty for years its data does not cover", () => {
    const { points } = buildTimeline({
      market: "us",
      asset: "house",
      investment: { buyMonth: "2010-01", endMonth: "2012-01", price: 100, currentValue: 121 },
      series,
    });
    expect(points.map((p) => p.baselines["us-gold"])).toEqual([null, null, null]);
  });

  it("shows equity (value minus loan) and replays mortgage payments into baselines", () => {
    const flat = monthly("us/sp500-tr", "USD", { "2020-01": 1, "2020-02": 1, "2020-03": 1, "2020-04": 1 });
    const cpi = monthly("us/cpi", null, { "2020-01": 100, "2020-02": 100, "2020-03": 100, "2020-04": 100 });
    const { points } = buildTimeline({
      market: "us",
      asset: "house",
      investment: {
        buyMonth: "2020-01",
        endMonth: "2020-04",
        price: 1_000_000,
        currentValue: 1_000_000,
        costs: { downPaymentPct: 30, mortgageRatePct: 4.9, mortgageYears: 30 },
      },
      series: { "us/sp500-tr": flat, "us/cpi": cpi },
    });
    expect(points.map((p) => p.month)).toEqual(["2020-01", "2020-04"]);
    expect(points[0].user).toBeCloseTo(300_000, 2);
    // equity at the end: 1,000,000 - 697,419.22 still owed
    expect(points[1].user).toBeCloseTo(302_580.78, 0);
    // flat index: the down payment plus three 3,715.09 payments, untouched
    expect(points[1].baselines["us-sp500"]).toBeCloseTo(311_145.27, 1);
  });
});
