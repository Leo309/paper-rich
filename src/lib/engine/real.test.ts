import { describe, expect, it } from "vitest";
import { convertCurrency, toBaseMonthMoney } from "./real";
import type { Series } from "./types";

const cpi: Series = {
  id: "cpi",
  frequency: "monthly",
  currency: null,
  values: { "2005-01": 100, "2025-01": 155 },
};

// FX series are quoted as units of that currency per 1 USD (FRED's EXCAUS convention).
const cadPerUsd: Series = {
  id: "fx/cad-per-usd",
  frequency: "monthly",
  currency: "CAD",
  values: { "2010-01": 1.25 },
};
const fx = { CAD: cadPerUsd };

describe("toBaseMonthMoney", () => {
  it("restates a later amount in the purchasing power of the base month", () => {
    // 200 in 2025 money, prices rose 55% -> 200 / 1.55 = 129.03 in 2005 money
    expect(toBaseMonthMoney(200, "2025-01", "2005-01", cpi)).toBeCloseTo(129.03, 2);
  });

  it("returns null when CPI is missing for either month", () => {
    expect(toBaseMonthMoney(200, "2026-01", "2005-01", cpi)).toBeNull();
  });
});

describe("convertCurrency", () => {
  it("converts CAD to USD and back at that month's rate", () => {
    expect(convertCurrency(125, "CAD", "USD", "2010-01", fx)).toBeCloseTo(100, 6);
    expect(convertCurrency(100, "USD", "CAD", "2010-01", fx)).toBeCloseTo(125, 6);
  });

  it("leaves same-currency amounts untouched", () => {
    expect(convertCurrency(123, "CAD", "CAD", "1999-01", fx)).toBe(123);
  });

  it("returns null when the rate for that month is missing", () => {
    expect(convertCurrency(125, "CAD", "USD", "2011-01", fx)).toBeNull();
  });

  it("returns null when no rate series exists for the currency", () => {
    expect(convertCurrency(100, "USD", "CNY", "2010-01", fx)).toBeNull();
  });
});
