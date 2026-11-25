import { describe, expect, it } from "vitest";
import type { Analysis } from "@/lib/engine/analyze";
import { buildShareSummary } from "./share-summary";

const analysis: Analysis = {
  totalPutIn: 100,
  totalTakenOut: 0,
  nominal: { endValue: 200, gainPct: 100, annualizedPct: 3.53 },
  real: { gainPct: 29.03, annualizedPct: 1.28 },
  inflationBreakEven: 155,
  baselines: [
    { id: "us-tbill", endValue: 164, annualizedPct: 2.5, difference: 36, outcome: "win" },
    { id: "us-sp500", endValue: 387, annualizedPct: 7, difference: -187, outcome: "lose" },
    { id: "us-gold", endValue: null, annualizedPct: null, difference: null, outcome: "insufficient" },
  ],
  national: null,
  sp500: null,
};

describe("buildShareSummary", () => {
  it("describes the investment, the verdict and the real gain", () => {
    const s = buildShareSummary({ asset: "house", buyMonth: "2005-01", currency: "USD", analysis, showAmounts: false });
    expect(s.subject).toBe("My 2005 home");
    expect(s.tier).toBe("rich-ish");
    expect(s.title).toBe("Rich-ish.");
    expect(s.realGain).toBe("+29%");
    expect(s.paperGain).toBe("+100%");
  });

  it("lists baselines by their own paper gain on the same money, skipping missing data", () => {
    const s = buildShareSummary({ asset: "house", buyMonth: "2005-01", currency: "USD", analysis, showAmounts: false });
    expect(s.rows).toEqual([
      { name: "Savings", gain: "+64%", won: true },
      // non-breaking space so the name never splits across lines
      { name: "S&P 500", gain: "+287%", won: false },
    ]);
  });

  it("only mentions money when the user chose to show amounts", () => {
    const hidden = buildShareSummary({ asset: "house", buyMonth: "2005-01", currency: "USD", analysis, showAmounts: false });
    const shown = buildShareSummary({ asset: "house", buyMonth: "2005-01", currency: "USD", analysis, showAmounts: true });
    expect(hidden.amounts).toBeNull();
    expect(shown.amounts).toEqual({ putIn: "$100", endValue: "$200" });
  });

  it("names the city in the subject when one was picked", () => {
    const s = buildShareSummary({ asset: "house", buyMonth: "2005-01", currency: "USD", analysis, showAmounts: false, city: "42644" });
    expect(s.subject).toBe("My 2005 Seattle home");
  });
});
