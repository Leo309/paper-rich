import { describe, expect, it } from "vitest";
import { selectBaselines, type AssetClass, type Market } from "./markets";

const ids = (market: Market, asset: AssetClass) => {
  const { baselines, national } = selectBaselines(market, asset);
  return { baselines: baselines.map((b) => b.id), national: national?.id ?? null };
};

describe("selectBaselines", () => {
  it("US house buyers compare against T-bills, the S&P 500 and gold", () => {
    expect(ids("us", "house")).toEqual({
      baselines: ["us-tbill", "us-sp500", "us-gold"],
      national: "us-house",
    });
  });

  it("skips the user's own asset class and takes the next most popular option", () => {
    expect(ids("us", "stocks")).toEqual({
      baselines: ["us-tbill", "us-house", "us-gold"],
      national: "us-sp500",
    });
  });

  it("has no national average for assets without an index", () => {
    expect(ids("us", "other")).toEqual({
      baselines: ["us-tbill", "us-house", "us-sp500"],
      national: null,
    });
  });

  it("Canadian house buyers compare against GICs, the TSX and the S&P 500", () => {
    expect(ids("ca", "house")).toEqual({
      baselines: ["ca-gic-1y", "ca-tsx", "ca-sp500"],
      national: "ca-house",
    });
  });

  it("keeps the S&P 500 for Canadian stock investors because it is foreign stocks, not their own index", () => {
    expect(ids("ca", "stocks")).toEqual({
      baselines: ["ca-gic-1y", "ca-house", "ca-sp500"],
      national: "ca-tsx",
    });
  });

  it("compares a US home with its own city's average when a city is picked", () => {
    const { baselines, national } = selectBaselines("us", "house", "42644");
    expect(baselines.map((b) => b.id)).toEqual(["us-tbill", "us-sp500", "us-gold"]);
    expect(national).toEqual({ id: "us-metro-42644", seriesId: "us/metro/42644", assetClass: "house" });
  });

  it("ignores a city for anything but a US home", () => {
    expect(selectBaselines("us", "stocks", "42644").national?.id).toBe("us-sp500");
    expect(selectBaselines("ca", "house", "42644").national?.id).toBe("ca-house");
  });
});
