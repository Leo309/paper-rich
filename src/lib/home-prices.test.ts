import { describe, expect, it } from "vitest";
import { allSeries } from "@/lib/data";
import { seriesFor } from "@/lib/city-series";
import type { Series } from "@/lib/engine/types";
import { growthBetween, METRO_PLACES, PLACES, placeBySlug, placeStats, rowFor, slugFor, yearRanges } from "./home-prices";

const monthly = (id: string, values: Record<string, number>, currency: Series["currency"] = "USD"): Series => ({
  id,
  frequency: "monthly",
  currency,
  values,
});

describe("slugFor", () => {
  it("makes lowercase hyphenated slugs", () => {
    expect(slugFor("Seattle, WA")).toBe("seattle-wa");
    expect(slugFor("Boise City, ID")).toBe("boise-city-id");
    expect(slugFor("St. Louis, MO")).toBe("st-louis-mo");
  });

  it("gives every place a unique slug", () => {
    const slugs = PLACES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(METRO_PLACES).toHaveLength(100);
  });
});

describe("growthBetween", () => {
  const cpi = monthly("cpi", { "2000-01": 100, "2010-01": 150 });

  it("separates the paper gain from the real gain", () => {
    const home = monthly("home", { "2000-01": 200, "2010-01": 400 });
    const g = growthBetween(home, cpi, "2000-01", "2010-01")!;
    expect(g.nominalPct).toBeCloseTo(100);
    // Doubled in money, prices up 50%: buying power up a third.
    expect(g.realPct).toBeCloseTo(33.333, 2);
    expect(g.realAnnualPct).toBeCloseTo((Math.pow(4 / 3, 1 / 10) - 1) * 100, 6);
  });

  it("converts a USD series into the local currency", () => {
    const sp = monthly("sp", { "2000-01": 100, "2010-01": 100 });
    const fx = monthly("fx", { "2000-01": 1.5, "2010-01": 1.0 }, null);
    // Flat in USD, but the US dollar lost a third against the local currency.
    expect(growthBetween(sp, cpi, "2000-01", "2010-01", fx)!.nominalPct).toBeCloseTo(-33.333, 2);
  });

  it("returns null outside the data", () => {
    const home = monthly("home", { "2010-01": 1 });
    expect(growthBetween(home, cpi, "2000-01", "2010-01")).toBeNull();
  });
});

describe("placeStats with real data", () => {
  it("covers the US national average from 1991 to the last shared month", () => {
    const place = placeBySlug("united-states")!;
    const stats = placeStats(place, allSeries);
    expect(stats.rows[0].year).toBe(1991);
    expect(stats.endMonth <= "2026-09").toBe(true);
    expect(stats.rows.at(-1)!.year).toBe(Number(stats.endMonth.slice(0, 4)) - 1);
    // A home bought in 2010 has gained in money and kept ahead of inflation.
    const r2010 = rowFor(stats, 2010)!;
    expect(r2010.home.nominalPct).toBeGreaterThan(r2010.home.realPct);
    expect(r2010.home.realPct).toBeGreaterThan(0);
    expect(r2010.others).toHaveLength(2);
    expect(stats.best.home.realPct).toBeGreaterThanOrEqual(stats.worst.home.realPct);
  });

  it("prices the S&P 500 in CAD for Canada", () => {
    const place = placeBySlug("canada")!;
    const stats = placeStats(place, allSeries, 1990);
    expect(stats.rows[0].year).toBe(1990);
    const row = rowFor(stats, 2000)!;
    const inUsd = growthBetween(allSeries["us/sp500-tr"], allSeries["ca/cpi"], "2000-01", stats.endMonth)!;
    expect(row.others[1]!.nominalPct).not.toBeCloseTo(inUsd.nominalPct, 0);
  });

  it("works for a city, ending at the city's last quarter", async () => {
    const place = placeBySlug("seattle-wa")!;
    const series = await seriesFor(place.cbsa);
    const stats = placeStats(place, series);
    expect(stats.endMonth).toBe("2026-07");
    expect(rowFor(stats, 2010)!.others[1]).not.toBeNull();
  });
});

describe("best and worst year", () => {
  it("only counts buyers who held at least five years", () => {
    const place = placeBySlug("united-states")!;
    const stats = placeStats(place, allSeries);
    const lastYear = Number(stats.endMonth.slice(0, 4));
    expect(stats.worst.year).toBeLessThanOrEqual(lastYear - 5);
    expect(stats.best.year).toBeLessThanOrEqual(lastYear - 5);
  });
});

describe("yearRanges", () => {
  it("joins runs of years", () => {
    expect(yearRanges([])).toBe("");
    expect(yearRanges([2025])).toBe("2025");
    expect(yearRanges([2023, 2022, 2024])).toBe("2022–2024");
    expect(yearRanges([2006, 2007, 2010, 2022, 2023])).toBe("2006–2007, 2010 and 2022–2023");
  });
});
