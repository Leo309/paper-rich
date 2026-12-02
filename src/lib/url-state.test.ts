import { describe, expect, it } from "vitest";
import { analyzeInvestment } from "@/lib/engine/analyze";
import { allSeries } from "@/lib/data";
import { loadUrlState, prefillFromUrl, shareQuery, valuesFromUrl, type InvestmentValues } from "./url-state";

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

describe("valuesFromUrl rejects links that are broken or abusive", () => {
  // Every case would otherwise reach the engine; months far outside the data could
  // make one request loop over thousands of years (cheap denial of service).
  const base = "m=us&a=house&b=2010-01&e=2025-12&p=100&v=200";
  const read = (query: string) => valuesFromUrl(loadUrlState(`?${query}`));

  it("accepts a normal link", () => {
    expect(read(base)).not.toBeNull();
  });

  it.each([
    ["months outside the available data", "m=us&a=house&b=0001-01&e=9999-12&p=100&v=200"],
    ["an impossible month", "m=us&a=house&b=2010-13&e=2025-12&p=100&v=200"],
    ["an end that is not after the purchase", "m=us&a=house&b=2020-01&e=2020-01&p=100&v=200"],
    ["a negative price", "m=us&a=house&b=2010-01&e=2025-12&p=-5&v=200"],
    ["an absurdly large value", "m=us&a=house&b=2010-01&e=2025-12&p=100&v=1e20"],
    ["a mortgage term of a million years", `${base}&dp=20&r=5&t=1000000`],
    ["a percentage above 100", `${base}&dp=250`],
    ["negative rent", `${base}&rent=-10`],
  ])("rejects %s", (_label, query) => {
    expect(read(query)).toBeNull();
  });
});

describe("valuesFromUrl", () => {
  it("returns null until every required field is present", () => {
    expect(valuesFromUrl(loadUrlState("?m=us&a=house&b=2010-01&e=2025-12&p=100"))).toBeNull();
  });

  it("ignores cost fields that don't apply to the asset, like a mortgage on stocks", () => {
    const read = valuesFromUrl(loadUrlState("?m=us&a=stocks&b=2010-01&e=2025-12&p=100&v=250&dp=20&r=5&t=30&h=0.2"));
    expect(read?.costs).toEqual({ annualHoldingCostPct: 0.2 });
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

describe("city links", () => {
  const read = (query: string) => valuesFromUrl(loadUrlState(`?${query}`));
  const home = "m=us&a=house&b=2010-01&e=2025-12&p=100&v=200";

  it("reads a US home's city", () => {
    expect(read(`${home}&c=42644`)?.city).toBe("42644");
  });

  it.each([
    ["an unknown city", `${home}&c=99999`],
    ["a city on stocks", "m=us&a=stocks&b=2010-01&e=2025-12&p=100&v=200&c=42644"],
    ["a US city on a Canadian home", "m=ca&a=house&b=2010-01&e=2025-12&p=100&v=200&c=42644"],
    ["an end month past the city's data", "m=us&a=house&b=2010-01&e=2026-09&p=100&v=200&c=42644"],
  ])("rejects %s", (_label, query) => {
    expect(read(query)).toBeNull();
  });

  it("keeps the city in share links", () => {
    expect(entries(shareQuery({ ...values, city: "42644" }, false)).c).toBe("42644");
  });
});


describe("prefillFromUrl", () => {
  const parse = (qs: string) => prefillFromUrl(loadUrlState(new URLSearchParams(qs)));

  it("starts the form from a city page link", () => {
    expect(parse("m=us&a=house&c=42644&b=2010-01")).toEqual({
      market: "us",
      asset: "house",
      city: "42644",
      buyMonth: "2010-01",
    });
  });

  it("drops each value that doesn't hold up on its own", () => {
    expect(parse("m=us&a=stocks&c=42644&b=1800-01")).toEqual({ market: "us", asset: "stocks" });
    expect(parse("m=us&a=house&c=99999&b=2010-13")).toEqual({ market: "us", asset: "house" });
    expect(parse("a=house&b=2010-01")).toEqual({});
  });
});
