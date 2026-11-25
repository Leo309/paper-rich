import { describe, expect, it } from "vitest";
import type { Analysis, BaselineResult } from "@/lib/engine/analyze";
import { commentFor, verdictFor } from "./verdict";

const baseline = (id: string, outcome: BaselineResult["outcome"], difference: number | null): BaselineResult => ({
  id,
  endValue: difference === null ? null : 100 - difference,
  annualizedPct: difference === null ? null : 3,
  difference,
  outcome,
});

const analysis = (nominalGain: number, realGain: number | null, baselines: BaselineResult[]): Analysis => ({
  totalPutIn: 100,
  totalTakenOut: 0,
  nominal: { endValue: 100 + nominalGain, gainPct: nominalGain, annualizedPct: 3 },
  real: { gainPct: realGain, annualizedPct: realGain === null ? null : 1 },
  inflationBreakEven: 150,
  baselines,
  national: null,
  sp500: null,
});

describe("verdictFor", () => {
  it("is actually rich when every baseline with data was beaten", () => {
    const v = verdictFor(
      analysis(100, 30, [baseline("us-tbill", "win", 40), baseline("us-gold", "insufficient", null)]),
    );
    expect(v).toEqual({ tier: "actually-rich", beaten: 2, total: 2, worstBaselineId: null });
  });

  it("is rich-ish when inflation was beaten but a baseline was not, naming the biggest loss", () => {
    const v = verdictFor(
      analysis(100, 29, [
        baseline("us-tbill", "win", 36),
        baseline("us-sp500", "lose", -187),
        baseline("us-gold", "lose", -20),
      ]),
    );
    expect(v).toEqual({ tier: "rich-ish", beaten: 2, total: 4, worstBaselineId: "us-sp500" });
  });

  it("is paper rich when the gain did not survive inflation", () => {
    const v = verdictFor(analysis(20, -5, [baseline("us-tbill", "lose", -10)]));
    expect(v.tier).toBe("paper-rich");
    expect(v.beaten).toBe(0);
  });

  it("is not even paper rich when the paper value went down", () => {
    expect(verdictFor(analysis(-10, -30, [baseline("us-tbill", "lose", -40)])).tier).toBe("not-even-paper");
  });
});

describe("commentFor", () => {
  const base = { index: 3, total: 10, user: 150, inflation: 120, leaderId: "user", prevLeaderId: "user" };

  it("opens and closes the race with fixed lines", () => {
    expect(commentFor({ ...base, index: 0 })).toBe("start");
    expect(commentFor({ ...base, index: 9 })).toBe("end");
  });

  it("calls out the moment a baseline takes the lead", () => {
    expect(commentFor({ ...base, leaderId: "us-sp500", prevLeaderId: "user" })).toBe("overtaken");
  });

  it("warns when the user is under the inflation line", () => {
    expect(commentFor({ ...base, user: 110, leaderId: "us-sp500", prevLeaderId: "us-sp500" })).toBe("belowInflation");
  });

  it("distinguishes leading from chasing", () => {
    expect(commentFor(base)).toBe("leading");
    expect(commentFor({ ...base, leaderId: "us-sp500", prevLeaderId: "us-sp500" })).toBe("chasing");
  });
});
