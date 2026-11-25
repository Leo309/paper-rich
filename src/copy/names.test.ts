import { describe, expect, it } from "vitest";
import { baselineName, cityName } from "./en";

describe("baselineName", () => {
  it("names the fixed baselines", () => {
    expect(baselineName("us-house").short).toBe("Avg US home");
  });

  it("names a city's average home after the city", () => {
    expect(baselineName("us-metro-42644")).toEqual({
      full: "Average Seattle, WA home (FHFA)",
      short: "Avg Seattle home",
      phrase: "the average Seattle home",
    });
  });

  it("falls back to the id for anything unknown", () => {
    expect(baselineName("nope").short).toBe("nope");
  });
});

describe("cityName", () => {
  it("drops the state for running text", () => {
    expect(cityName("42644")).toBe("Seattle");
    expect(cityName("99999")).toBeNull();
  });
});
