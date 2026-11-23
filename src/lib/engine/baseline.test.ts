import { describe, expect, it } from "vitest";
import { mirrorBaseline } from "./baseline";
import type { Series } from "./types";

const index: Series = {
  id: "index",
  frequency: "monthly",
  currency: "CAD",
  values: { "2005-01": 50, "2020-01": 100, "2020-02": 200, "2020-03": 200, "2025-01": 75 },
};

describe("mirrorBaseline", () => {
  it("grows a lump sum with the index", () => {
    const result = mirrorBaseline({
      contributions: [{ month: "2005-01", amount: 100 }],
      series: index,
      endMonth: "2025-01",
      homeCurrency: "CAD",
    });
    expect(result).toBeCloseTo(150, 6);
  });

  it("buys units at each contribution's own price", () => {
    // 100 buys 1 unit at 100, the next 100 buys 0.5 unit at 200 -> 1.5 units * 200
    const result = mirrorBaseline({
      contributions: [
        { month: "2020-01", amount: 100 },
        { month: "2020-02", amount: 100 },
      ],
      series: index,
      endMonth: "2020-03",
      homeCurrency: "CAD",
    });
    expect(result).toBeCloseTo(300, 6);
  });

  it("sells units for money taken out", () => {
    // buy 1 unit at 100, take 50 out at 100 (0.5 unit) -> 0.5 unit * 200
    const result = mirrorBaseline({
      contributions: [
        { month: "2020-01", amount: 100 },
        { month: "2020-01", amount: -50 },
      ],
      series: index,
      endMonth: "2020-03",
      homeCurrency: "CAD",
    });
    expect(result).toBeCloseTo(100, 6);
  });

  it("returns null when the baseline series is not loaded at all", () => {
    const result = mirrorBaseline({
      contributions: [{ month: "2005-01", amount: 100 }],
      series: undefined,
      endMonth: "2025-01",
      homeCurrency: "CAD",
    });
    expect(result).toBeNull();
  });

  it("returns null when the index has no data for a contribution month", () => {
    const result = mirrorBaseline({
      contributions: [{ month: "2004-01", amount: 100 }],
      series: index,
      endMonth: "2025-01",
      homeCurrency: "CAD",
    });
    expect(result).toBeNull();
  });

  it("converts money into the index currency and back at each month's FX rate", () => {
    const sp500: Series = {
      id: "sp500",
      frequency: "monthly",
      currency: "USD",
      values: { "2010-01": 100, "2020-01": 300 },
    };
    const cadPerUsd: Series = {
      id: "fx/cad-per-usd",
      frequency: "monthly",
      currency: "CAD",
      values: { "2010-01": 1, "2020-01": 1.3 },
    };
    // 1000 CAD -> 1000 USD -> 10 units -> 3000 USD -> 3900 CAD at 1.3 CAD/USD
    const result = mirrorBaseline({
      contributions: [{ month: "2010-01", amount: 1000 }],
      series: sp500,
      endMonth: "2020-01",
      homeCurrency: "CAD",
      fx: { CAD: cadPerUsd },
    });
    expect(result).toBeCloseTo(3900, 6);
  });
});
