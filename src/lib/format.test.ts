import { describe, expect, it } from "vitest";
import { parseAmount } from "./format";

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
