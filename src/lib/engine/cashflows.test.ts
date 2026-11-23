import { describe, expect, it } from "vitest";
import { buildCashflows, monthlyPayment } from "./cashflows";

describe("monthlyPayment", () => {
  it("matches the standard equal-installment mortgage payment", () => {
    // Widely quoted figure: a 1,000,000 loan at 4.9% over 30 years costs 5,307.27 a month
    expect(monthlyPayment(1_000_000, 4.9, 30)).toBeCloseTo(5307.27, 2);
  });

  it("splits the loan evenly when the rate is zero", () => {
    expect(monthlyPayment(120_000, 0, 10)).toBeCloseTo(1000, 6);
  });
});

describe("buildCashflows", () => {
  it("is a single purchase when no holding costs are given", () => {
    const result = buildCashflows({
      buyMonth: "2005-01",
      endMonth: "2025-01",
      price: 1_000_000,
      currentValue: 2_000_000,
    });
    expect(result.contributions).toEqual([{ month: "2005-01", amount: 1_000_000 }]);
    expect(result.endValue).toBe(2_000_000);
  });

  it("pays the down payment up front, then monthly installments, and nets the remaining loan", () => {
    const result = buildCashflows({
      buyMonth: "2020-01",
      endMonth: "2020-04",
      price: 1_000_000,
      currentValue: 1_000_000,
      costs: { downPaymentPct: 30, mortgageRatePct: 4.9, mortgageYears: 30 },
    });
    // 700,000 loan -> 3,715.09 a month, first payment one month after buying
    expect(result.contributions.map((c) => c.month)).toEqual([
      "2020-01",
      "2020-02",
      "2020-03",
      "2020-04",
    ]);
    expect(result.contributions[0].amount).toBeCloseTo(300_000, 2);
    expect(result.contributions[1].amount).toBeCloseTo(3715.09, 2);
    // Balance after 3 payments, worked by hand: 699,143.24 -> 698,282.99 -> 697,419.22
    expect(result.endValue).toBeCloseTo(1_000_000 - 697_419.22, 0);
  });

  it("stops installments once the loan is paid off", () => {
    const result = buildCashflows({
      buyMonth: "2020-01",
      endMonth: "2022-01",
      price: 120_000,
      currentValue: 150_000,
      costs: { downPaymentPct: 0, mortgageRatePct: 0, mortgageYears: 1 },
    });
    const installments = result.contributions.filter((c) => c.month !== "2020-01");
    expect(installments).toHaveLength(12);
    expect(installments.at(-1)?.month).toBe("2021-01");
    expect(result.endValue).toBeCloseTo(150_000, 6);
  });

  it("adds one-time fees to the purchase month", () => {
    const result = buildCashflows({
      buyMonth: "2020-01",
      endMonth: "2021-01",
      price: 1_000_000,
      currentValue: 1_000_000,
      costs: { upfrontFeesPct: 3 },
    });
    expect(result.contributions[0]).toEqual({ month: "2020-01", amount: 1_030_000 });
  });

  it("spreads the yearly holding cost over the months held", () => {
    const result = buildCashflows({
      buyMonth: "2020-01",
      endMonth: "2020-03",
      price: 1_200_000,
      currentValue: 1_200_000,
      costs: { annualHoldingCostPct: 1 },
    });
    // 1% of 1,200,000 = 12,000 a year = 1,000 a month
    expect(result.contributions).toEqual([
      { month: "2020-01", amount: 1_200_000 },
      { month: "2020-02", amount: 1_000 },
      { month: "2020-03", amount: 1_000 },
    ]);
  });

  it("treats rent received as money taken out", () => {
    const result = buildCashflows({
      buyMonth: "2020-01",
      endMonth: "2020-03",
      price: 1_000_000,
      currentValue: 1_000_000,
      costs: { monthlyRentIncome: 2_500 },
    });
    expect(result.contributions).toEqual([
      { month: "2020-01", amount: 1_000_000 },
      { month: "2020-02", amount: -2_500 },
      { month: "2020-03", amount: -2_500 },
    ]);
  });

  it("rejects an end month before the purchase", () => {
    expect(() =>
      buildCashflows({ buyMonth: "2020-02", endMonth: "2020-01", price: 1, currentValue: 1 }),
    ).toThrow(RangeError);
  });

  it("values the purchase month itself as value minus the full loan", () => {
    // Used as the starting point of the year-by-year chart.
    const result = buildCashflows({
      buyMonth: "2020-01",
      endMonth: "2020-01",
      price: 1_000_000,
      currentValue: 1_000_000,
      costs: { downPaymentPct: 30, mortgageRatePct: 4.9, mortgageYears: 30 },
    });
    expect(result.contributions).toEqual([{ month: "2020-01", amount: 300_000 }]);
    expect(result.endValue).toBeCloseTo(300_000, 6);
  });
});
