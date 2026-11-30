// Everything a /home-prices/<place> page says, built from the numbers in one place so the
// visible text and the structured data (FAQ, descriptions) can never disagree.
import { baselineName, en } from "@/copy/en";
import { seriesMeta } from "@/data/series";
import type { Series } from "@/lib/engine/types";
import { formatPct, formatPeriod } from "@/lib/format";
import { placeStats, rowFor, yearRanges, type Place, type PlaceStats, type YearRow } from "@/lib/home-prices";

const copy = en.homePrices;

/** National pages start in 1990 so the table stays readable (Canada's data goes back to 1970). */
const NATIONAL_FIRST_YEAR = 1990;
/** The year every page leads with: long enough ago to mean something, and a common search. */
const FEATURED_YEAR = 2010;
const SECOND_YEAR = 2000;

export interface HomePricePage {
  place: Place;
  stats: PlaceStats;
  /** "Q3 2026": the last period the numbers reach. */
  through: string;
  firstYear: number;
  lastYear: number;
  metaTitle: string;
  title: string;
  kicker: string;
  description: string;
  answer: string;
  rivalLine: string;
  facts: string[];
  faq: { q: string; a: string }[];
  /** Column headers for the comparisons, in place.comparisons order. */
  comparisonLabels: string[];
  source: string;
  /** Calculator link with the place and featured year filled in. */
  calculatorHref: string;
}

const pct = (n: number) => formatPct(n, 0);

export function buildHomePricePage(place: Place, series: Record<string, Series>): HomePricePage {
  const national = place.kind === "national";
  const stats = placeStats(place, series, national ? NATIONAL_FIRST_YEAR : undefined);
  const house = series[place.houseSeriesId];
  const through = formatPeriod(stats.endMonth, house.frequency);
  const firstYear = stats.rows[0].year;
  const lastYear = Number(stats.endMonth.slice(0, 4));
  const featured = rowFor(stats, FEATURED_YEAR) ?? stats.rows[0];
  const second = rowFor(stats, SECOND_YEAR);
  const homePhrase = copy.place.homePhrase(place.short, national);
  const rival = baselineName(place.comparisons[0].id);
  const rivalGrowth = featured.others[0];

  const rivalWins = stats.rows.filter((r) => r.others[0] && r.others[0].realPct > r.home.realPct).length;
  const losing = stats.losingYears.length > 0 ? copy.place.losing(yearRanges(stats.losingYears)) : copy.place.noLosing;
  const best = copy.place.best(stats.best.year, pct(stats.best.home.realPct));
  const worst = copy.place.worst(stats.worst.year, pct(stats.worst.home.realPct));
  const rivalCount = copy.place.rivalCount(capitalize(rival.phrase), rivalWins, stats.rows.length);

  const facts = [best, worst, losing, rivalCount];
  // A city page also says how it did against the national average.
  const nationalIndex = place.comparisons.findIndex((c) => c.id === "us-house");
  const nationalGrowth = nationalIndex >= 0 ? featured.others[nationalIndex] : null;
  if (place.kind === "metro" && nationalGrowth) {
    facts.push(
      copy.place.vsNational(
        place.short,
        featured.year,
        pct(featured.home.realPct),
        pct(nationalGrowth.realPct),
        featured.home.realPct > nationalGrowth.realPct,
      ),
    );
  }

  const sourceName = place.kind === "metro" ? copy.place.metroSource : seriesMeta[place.houseSeriesId].source;
  const rivalLine = rivalGrowth
    ? copy.place.rivalLine(rival.phrase, pct(rivalGrowth.realPct), featured.home.realPct > rivalGrowth.realPct)
    : "";

  const faq = [
    {
      q: copy.faq.beatInflation(place.short === "US" ? "US" : place.short),
      a: copy.faq.beatInflationA(
        homePhrase,
        { year: featured.year, real: pct(featured.home.realPct) },
        second && second.year !== featured.year ? { year: second.year, real: pct(second.home.realPct) } : null,
        losing,
      ),
    },
    {
      q: copy.faq.vsRival(rival.phrase, place.short),
      a: rivalGrowth
        ? copy.faq.vsRivalA(rivalCount, featured.year, rival.phrase, pct(rivalGrowth.realPct), pct(featured.home.realPct))
        : rivalCount,
    },
    { q: copy.faq.worstYear(place.kind === "national" ? place.label : place.short), a: `${worst} ${best}` },
    { q: copy.faq.costs, a: copy.faq.costsA },
    { q: copy.faq.data, a: copy.faq.dataA(sourceName, through) },
  ];

  const params = new URLSearchParams({ m: place.market, a: "house" });
  if (place.cbsa) params.set("c", place.cbsa);
  params.set("b", featured.buyMonth);

  return {
    place,
    stats,
    through,
    firstYear,
    lastYear,
    metaTitle: copy.place.metaTitle(national ? place.official : place.label, firstYear, lastYear),
    title: copy.place.title(place.short, national),
    kicker: copy.place.kicker(national ? place.official : place.label, firstYear, lastYear),
    description: copy.place.description(
      homePhrase,
      featured.year,
      pct(featured.home.nominalPct),
      pct(featured.home.realPct),
      capitalize(rival.phrase),
      rivalGrowth ? pct(rivalGrowth.realPct) : "n/a",
    ),
    answer: copy.place.answer(
      homePhrase,
      featured.year,
      through,
      pct(featured.home.nominalPct),
      pct(featured.home.realPct),
      formatPct(featured.home.realAnnualPct, 1),
    ),
    rivalLine,
    facts,
    faq,
    comparisonLabels: place.comparisons.map((c) => baselineName(c.id).short),
    source: copy.place.source(sourceName, through),
    calculatorHref: `/?${params.toString()}`,
  };
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Real gain for a buyer in `year`, for the hub table. */
export function realFor(stats: PlaceStats, year: number): YearRow["home"] | null {
  return rowFor(stats, year)?.home ?? null;
}
