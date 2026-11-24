import { describe, expect, it } from "vitest";
import { pickCosts } from "./cost-fields";

const everything = {
  downPaymentPct: 20,
  mortgageRatePct: 5,
  mortgageYears: 25,
  upfrontFeesPct: 2,
  annualHoldingCostPct: 1,
  monthlyRentIncome: 100,
};

describe("pickCosts", () => {
  it("keeps mortgage, fees, upkeep and rent for a home", () => {
    expect(pickCosts("house", everything)).toEqual(everything);
  });

  it("keeps fees and cash dividends for stocks, but never a mortgage", () => {
    expect(pickCosts("stocks", everything)).toEqual({ upfrontFeesPct: 2, annualHoldingCostPct: 1, monthlyRentIncome: 100 });
  });

  it("keeps only the dealer premium and storage for gold", () => {
    expect(pickCosts("gold", everything)).toEqual({ upfrontFeesPct: 2, annualHoldingCostPct: 1 });
  });

  it("returns undefined when nothing relevant is left", () => {
    expect(pickCosts("gold", { monthlyRentIncome: 100 })).toBeUndefined();
    expect(pickCosts("house", undefined)).toBeUndefined();
  });
});
