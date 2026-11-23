import { describe, expect, it } from "vitest";
import { xirr } from "./xirr";

// Sign convention: negative = money paid in, positive = money received.
describe("xirr", () => {
  it("equals the compound annual growth rate for a single buy and sell", () => {
    // doubling in 20 years: 2^(1/20) - 1
    const rate = xirr([
      { month: "2005-01", amount: -100 },
      { month: "2025-01", amount: 200 },
    ]);
    expect(rate).toBeCloseTo(0.0352649, 6);
  });

  it("handles losses", () => {
    // 100 -> 81 over 2 years is -10% a year
    const rate = xirr([
      { month: "2020-01", amount: -100 },
      { month: "2022-01", amount: 81 },
    ]);
    expect(rate).toBeCloseTo(-0.1, 6);
  });

  it("weights each payment by how long it was invested", () => {
    // 100(1+r)^2 + 100(1+r) = 231  ->  1+r = 1.1
    const rate = xirr([
      { month: "2020-01", amount: -100 },
      { month: "2021-01", amount: -100 },
      { month: "2022-01", amount: 231 },
    ]);
    expect(rate).toBeCloseTo(0.1, 6);
  });

  it("returns null when money only flows one way", () => {
    expect(
      xirr([
        { month: "2020-01", amount: -100 },
        { month: "2021-01", amount: -100 },
      ]),
    ).toBeNull();
  });
});
