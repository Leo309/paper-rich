import { describe, expect, it } from "vitest";
import { FX_SERIES_IDS, markets, type Market } from "@/data/markets";
import { levelAt } from "@/lib/engine/series";
import { allSeries, dataRange } from "./data";

// Every series a market's results can touch.
const seriesFor = (market: Market) => {
  const def = markets[market];
  return [def.cpiSeriesId, def.safe.seriesId, ...def.ranked.map((b) => b.seriesId), ...Object.values(FX_SERIES_IDS)];
};

describe("dataRange", () => {
  it.each(["us", "ca"] as const)("ends on a month every %s series has data for, so 'today' never shows missing data", (market) => {
    const { last } = dataRange(market);
    for (const id of seriesFor(market)) {
      expect(levelAt(allSeries[id], last), `${id} at ${last}`).not.toBeNull();
    }
  });

  it.each(["us", "ca"] as const)("starts where %s inflation data starts, so every purchase month can be deflated", (market) => {
    const { first } = dataRange(market);
    expect(levelAt(allSeries[markets[market].cpiSeriesId], first)).not.toBeNull();
  });
});
