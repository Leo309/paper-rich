// Numbers behind the "home prices by city" pages: how a typical home bought in each year
// did on paper, after inflation, and next to the obvious alternatives. Pure: give it series.
import type { Market } from "@/data/markets";
import { US_METROS, type UsMetro } from "@/data/us-metros";
import { monthsBetween } from "@/lib/engine/months";
import { latestMonth, levelAt } from "@/lib/engine/series";
import type { MonthKey, Series } from "@/lib/engine/types";

export interface Place {
  /** URL segment under /home-prices/. */
  slug: string;
  kind: "metro" | "national";
  market: Market;
  /** "Seattle, WA" or "the US". */
  label: string;
  /** "Seattle" or "US": reads well in "a typical Seattle home". */
  short: string;
  /** FHFA's official metro name, or the country's name. */
  official: string;
  /** CBSA code, for a US metro. */
  cbsa?: string;
  houseSeriesId: string;
  cpiSeriesId: string;
  /** Baseline ids (as in copy's baselineNames) and how to price them, most important first. */
  comparisons: Comparison[];
}

export interface Comparison {
  /** Baseline id for display names, e.g. "us-sp500" or "us-house". */
  id: string;
  seriesId: string;
  /** Multiply each level by this FX series (units of the place's currency per USD). */
  fxSeriesId?: string;
}

/** "Seattle, WA" -> "seattle-wa". */
export function slugFor(short: string): string {
  return short
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const SP500_US: Comparison = { id: "us-sp500", seriesId: "us/sp500-tr" };

function metroPlace(metro: UsMetro): Place {
  return {
    slug: slugFor(metro.short),
    kind: "metro",
    market: "us",
    label: metro.short,
    short: metro.short.replace(/, [A-Z]{2}$/, ""),
    official: metro.name,
    cbsa: metro.id,
    houseSeriesId: `us/metro/${metro.id}`,
    cpiSeriesId: "us/cpi",
    comparisons: [SP500_US, { id: "us-house", seriesId: "us/house" }],
  };
}

export const NATIONAL_PLACES: readonly Place[] = [
  {
    slug: "united-states",
    kind: "national",
    market: "us",
    label: "the US",
    short: "US",
    official: "United States",
    houseSeriesId: "us/house",
    cpiSeriesId: "us/cpi",
    comparisons: [SP500_US, { id: "us-tbill", seriesId: "us/tbill-3m" }],
  },
  {
    slug: "canada",
    kind: "national",
    market: "ca",
    label: "Canada",
    short: "Canadian",
    official: "Canada",
    houseSeriesId: "ca/house",
    cpiSeriesId: "ca/cpi",
    comparisons: [
      { id: "ca-tsx", seriesId: "ca/tsx-tr" },
      { id: "ca-sp500", seriesId: "us/sp500-tr", fxSeriesId: "fx/cad-per-usd" },
    ],
  },
];

export const METRO_PLACES: readonly Place[] = US_METROS.map(metroPlace);

export const PLACES: readonly Place[] = [...NATIONAL_PLACES, ...METRO_PLACES];

export function placeBySlug(slug: string): Place | undefined {
  return PLACES.find((p) => p.slug === slug);
}

/** Every series a place's numbers read. */
export function seriesIdsFor(place: Place): string[] {
  const ids = [place.houseSeriesId, place.cpiSeriesId];
  for (const c of place.comparisons) {
    ids.push(c.seriesId);
    if (c.fxSeriesId) ids.push(c.fxSeriesId);
  }
  return [...new Set(ids)];
}

export interface Growth {
  /** Percent change in money terms. */
  nominalPct: number;
  /** Percent change in buying power (after inflation). */
  realPct: number;
  /** Real yearly rate, compounded. */
  realAnnualPct: number;
}

/** Level in the place's currency: FX-converted when the comparison is priced in USD elsewhere. */
function levelIn(series: Series, month: MonthKey, fx: Series | undefined): number | null {
  const level = levelAt(series, month);
  if (level === null) return null;
  if (!fx) return level;
  const rate = levelAt(fx, month);
  return rate === null ? null : level * rate;
}

/** Lump sum held from `from` to `to`: how much it grew, before and after inflation. */
export function growthBetween(
  series: Series,
  cpi: Series,
  from: MonthKey,
  to: MonthKey,
  fx?: Series,
): Growth | null {
  const start = levelIn(series, from, fx);
  const end = levelIn(series, to, fx);
  const cpiStart = levelAt(cpi, from);
  const cpiEnd = levelAt(cpi, to);
  if (start === null || end === null || cpiStart === null || cpiEnd === null || start <= 0) return null;
  const nominal = end / start;
  const real = nominal * (cpiStart / cpiEnd);
  const years = monthsBetween(from, to) / 12;
  return {
    nominalPct: (nominal - 1) * 100,
    realPct: (real - 1) * 100,
    realAnnualPct: years > 0 ? (Math.pow(real, 1 / years) - 1) * 100 : 0,
  };
}

export interface YearRow {
  year: number;
  buyMonth: MonthKey;
  home: Growth;
  /** Same order as place.comparisons; null when that series doesn't reach back that far. */
  others: (Growth | null)[];
}

export interface PlaceStats {
  /** Last month every series reaches: "today" for this page. */
  endMonth: MonthKey;
  rows: YearRow[];
  /** Best and worst year to have bought, after inflation, among buyers who held 5+ years. */
  best: YearRow;
  worst: YearRow;
  /** Rows where the home lost buying power. */
  losingYears: number[];
}

const MIN_HOLD_MONTHS = 60;

/** Earliest month a series has data for. */
function firstMonth(series: Series): MonthKey {
  return Object.keys(series.values).sort()[0];
}

/**
 * One row per purchase year (January of each year), from the first year the home series
 * covers up to the last full year before `endMonth`, all held until `endMonth`.
 */
export function placeStats(place: Place, series: Record<string, Series>, firstYear?: number): PlaceStats {
  const get = (id: string) => {
    const s = series[id];
    if (!s) throw new Error(`series ${id} not loaded`);
    return s;
  };
  const house = get(place.houseSeriesId);
  const cpi = get(place.cpiSeriesId);
  const endMonth = seriesIdsFor(place)
    .map((id) => latestMonth(get(id)))
    .reduce((min, m) => (m < min ? m : min));

  const houseStart = Number(firstMonth(house).slice(0, 4));
  const startYear = Math.max(houseStart, firstYear ?? houseStart);
  const lastYear = Number(endMonth.slice(0, 4)) - 1;
  const rows: YearRow[] = [];
  for (let year = startYear; year <= lastYear; year++) {
    const buyMonth = `${year}-01`;
    const home = growthBetween(house, cpi, buyMonth, endMonth);
    if (!home) continue;
    const others = place.comparisons.map((c) =>
      growthBetween(get(c.seriesId), cpi, buyMonth, endMonth, c.fxSeriesId ? get(c.fxSeriesId) : undefined),
    );
    rows.push({ year, buyMonth, home, others });
  }
  if (rows.length === 0) throw new Error(`no years for ${place.slug}`);

  // A buyer from last year says little about timing, so best/worst only look at 5+ year holds.
  const held = rows.filter((r) => monthsBetween(r.buyMonth, endMonth) >= MIN_HOLD_MONTHS);
  const byReal = [...(held.length > 0 ? held : rows)].sort((a, b) => b.home.realPct - a.home.realPct);
  return {
    endMonth,
    rows,
    best: byReal[0],
    worst: byReal[byReal.length - 1],
    losingYears: rows.filter((r) => r.home.realPct < 0).map((r) => r.year),
  };
}

/** The row for a purchase year, if the page has it. */
export function rowFor(stats: PlaceStats, year: number): YearRow | undefined {
  return stats.rows.find((r) => r.year === year);
}

/** [2006, 2007, 2022, 2023, 2024] -> "2006–2007 and 2022–2024". */
export function yearRanges(years: number[]): string {
  const ranges: string[] = [];
  let start: number | null = null;
  let prev: number | null = null;
  const flush = () => {
    if (start !== null && prev !== null) ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
  };
  for (const y of [...years].sort((a, b) => a - b)) {
    if (prev !== null && y === prev + 1) {
      prev = y;
      continue;
    }
    flush();
    start = prev = y;
  }
  flush();
  if (ranges.length <= 1) return ranges.join("");
  return `${ranges.slice(0, -1).join(", ")} and ${ranges.at(-1)}`;
}
