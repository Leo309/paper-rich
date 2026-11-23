import { describe, expect, it } from "vitest";
import { latestMonth, levelAt } from "./series";
import type { Series } from "./types";

const monthly: Series = {
  id: "test-monthly",
  frequency: "monthly",
  currency: "USD",
  values: { "2020-01": 100, "2020-02": 102, "2020-03": 101 },
};

// Quarterly series are keyed by the first month of each quarter.
const quarterly: Series = {
  id: "test-quarterly",
  frequency: "quarterly",
  currency: "CNY",
  values: { "2005-01": 100, "2005-04": 121, "2005-07": 121 },
};

describe("levelAt", () => {
  it("returns the exact level for a monthly series", () => {
    expect(levelAt(monthly, "2020-02")).toBe(102);
  });

  it("returns null when a monthly value is missing", () => {
    expect(levelAt(monthly, "2019-12")).toBeNull();
    expect(levelAt(monthly, "2020-04")).toBeNull();
  });

  it("returns quarter points exactly", () => {
    expect(levelAt(quarterly, "2005-04")).toBe(121);
  });

  it("interpolates geometrically between quarter points", () => {
    // one third of the way from 100 to 121, compounded: 100 * 1.21^(1/3) = 106.56
    expect(levelAt(quarterly, "2005-02")).toBeCloseTo(106.56, 2);
    // two thirds of the way: 100 * 1.21^(2/3) = 113.55
    expect(levelAt(quarterly, "2005-03")).toBeCloseTo(113.55, 2);
  });

  it("returns null outside the quarterly range", () => {
    expect(levelAt(quarterly, "2004-12")).toBeNull();
    expect(levelAt(quarterly, "2005-08")).toBeNull();
  });
});

describe("latestMonth", () => {
  it("finds the most recent month with data", () => {
    expect(latestMonth(monthly)).toBe("2020-03");
    expect(latestMonth(quarterly)).toBe("2005-07");
  });
});
