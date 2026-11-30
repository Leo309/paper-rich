import { describe, expect, it } from "vitest";
import { formatAmountInput, formatPeriod, parseAmount } from "./format";

describe("formatAmountInput", () => {
  it("adds thousands separators while typing on a number pad", () => {
    expect(formatAmountInput("350000")).toBe("350,000");
    expect(formatAmountInput("1234567.5")).toBe("1,234,567.5");
  });

  it("keeps an unfinished decimal so the next digit can follow", () => {
    expect(formatAmountInput("12.")).toBe("12.");
    expect(formatAmountInput("0.5")).toBe("0.5");
  });

  it("re-groups digits after an edit in the middle", () => {
    expect(formatAmountInput("1,2,3456")).toBe("123,456");
  });

  it("leaves keyboard shorthand and empty input alone", () => {
    expect(formatAmountInput("350k")).toBe("350k");
    expect(formatAmountInput("1.2M")).toBe("1.2M");
    expect(formatAmountInput("")).toBe("");
  });
});

describe("parseAmount", () => {
  it("reads plain numbers with thousands separators and a currency sign", () => {
    expect(parseAmount("1,200,000")).toBe(1_200_000);
    expect(parseAmount("$350000")).toBe(350_000);
    expect(parseAmount(" 99.5 ")).toBe(99.5);
  });

  it("understands k and m shorthand", () => {
    expect(parseAmount("400k")).toBe(400_000);
    expect(parseAmount("1.2M")).toBe(1_200_000);
  });

  it("returns null for empty or non-numeric input", () => {
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("12k5")).toBeNull();
  });
});

describe("formatPeriod", () => {
  it("names quarters for quarterly data and months otherwise", () => {
    expect(formatPeriod("2026-07", "quarterly")).toBe("Q3 2026");
    expect(formatPeriod("2026-01", "quarterly")).toBe("Q1 2026");
    expect(formatPeriod("2026-09", "monthly")).toBe("Sep 2026");
  });
});
