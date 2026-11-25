import { toSeries } from "@/data/series";
import { US_METRO_LOADERS } from "@/data/us-metros";
import type { Series } from "@/lib/engine/types";
import { allSeries } from "./data";

const cache = new Map<string, Promise<Record<string, Series>>>();

/**
 * The series a result needs: the shared ones, plus the picked city's house prices.
 * Each city is its own small file loaded on demand (100 cities would otherwise ship with
 * every page). Rejects for a city we don't have, so callers treat the link as broken.
 */
export function seriesFor(city: string | undefined): Promise<Record<string, Series>> {
  if (!city) return Promise.resolve(allSeries);
  let pending = cache.get(city);
  if (!pending) {
    const load = Object.hasOwn(US_METRO_LOADERS, city) ? US_METRO_LOADERS[city] : undefined;
    if (!load) return Promise.reject(new Error(`unknown city ${city}`));
    pending = load().then((file) => {
      const series = toSeries(file.default);
      return { ...allSeries, [series.id]: series };
    });
    // A failed download (flaky network) should be retried next time, not remembered.
    pending.catch(() => cache.delete(city));
    cache.set(city, pending);
  }
  return pending;
}
