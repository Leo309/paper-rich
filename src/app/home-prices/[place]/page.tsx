import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ContentPage, { cardClass } from "@/components/ContentPage";
import JsonLd from "@/components/JsonLd";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { seriesFor } from "@/lib/city-series";
import { formatPct } from "@/lib/format";
import { buildHomePricePage, type HomePricePage } from "@/lib/home-price-page";
import { METRO_PLACES, NATIONAL_PLACES, PLACES, placeBySlug, type Place } from "@/lib/home-prices";

const copy = en.homePrices;

type Params = Promise<{ place: string }>;

// Every place is known at build time; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return PLACES.map((p) => ({ place: p.slug }));
}

async function load(slug: string): Promise<HomePricePage | null> {
  const place = placeBySlug(slug);
  if (!place) return null;
  return buildHomePricePage(place, await seriesFor(place.cbsa));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = await load((await params).place);
  if (!page) return {};
  const url = `/home-prices/${page.place.slug}`;
  return {
    title: `${page.metaTitle} — ${siteConfig.name}`,
    description: page.description,
    alternates: { canonical: url },
    openGraph: {
      title: page.title,
      description: page.description,
      url,
      siteName: siteConfig.name,
      images: [{ url: "/api/og", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: ["/api/og"] },
  };
}

function Pct({ value, real }: { value: number | null | undefined; real?: boolean }) {
  if (value === null || value === undefined) return <span className="text-muted">—</span>;
  const tone = !real ? "" : value >= 0 ? "text-win" : "text-lose";
  return <span className={`tabular font-semibold ${tone}`}>{formatPct(value, 0)}</span>;
}

/** Up to six other places: same state first, then the biggest-name national pages. */
function relatedPlaces(place: Place): Place[] {
  const state = place.kind === "metro" ? place.label.slice(-2) : null;
  const sameState = state ? METRO_PLACES.filter((p) => p !== place && p.label.endsWith(`, ${state}`)) : [];
  const nationals = NATIONAL_PLACES.filter((p) => p !== place);
  const popular = ["new-york-ny", "los-angeles-ca", "chicago-il", "dallas-tx", "miami-fl", "seattle-wa", "phoenix-az"]
    .map((s) => placeBySlug(s))
    .filter((p): p is Place => p !== undefined && p !== place && !sameState.includes(p));
  return [...sameState.slice(0, 4), ...nationals, ...popular].slice(0, 7);
}

export default async function HomePricePlacePage({ params }: { params: Params }) {
  const page = await load((await params).place);
  if (!page) notFound();
  const { place, stats } = page;
  const url = `${siteConfig.url}/home-prices/${place.slug}`;
  const rows = [...stats.rows].reverse();

  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: page.metaTitle,
      description: page.description,
      url,
      creator: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
      temporalCoverage: `${page.firstYear}/${stats.endMonth}`,
      spatialCoverage: place.official,
      isBasedOn: page.source,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: siteConfig.name, item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: copy.nav, item: `${siteConfig.url}/home-prices` },
        { "@type": "ListItem", position: 3, name: place.kind === "national" ? place.official : place.label, item: url },
      ],
    },
  ];

  return (
    <ContentPage>
      <JsonLd data={structured} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/home-prices" className="underline underline-offset-4">
          {copy.nav}
        </Link>
        <span aria-hidden> / </span>
        <span>{place.kind === "national" ? place.official : place.label}</span>
      </nav>

      <section className="rounded-3xl border-[3px] border-ink bg-meme p-5 shadow-[6px_6px_0_var(--color-ink)] sm:p-7">
        <p className="font-meme text-sm uppercase tracking-widest text-muted">{page.kicker}</p>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{page.title}</h1>
        <p className="mt-4 text-lg font-semibold leading-snug">{page.answer}</p>
        {page.rivalLine && <p className="mt-2 text-base">{page.rivalLine}</p>}
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-bold">{copy.place.facts}</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5">
          {page.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div className="mt-5 rounded-2xl bg-chip p-4">
          <p className="text-sm">{copy.place.ctaBody}</p>
          <Link
            href={page.calculatorHref}
            className="mt-3 inline-flex min-h-11 items-center rounded-full bg-you px-5 font-bold text-white shadow-[0_4px_0_var(--color-you-side)]"
          >
            {copy.place.cta} →
          </Link>
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-bold">{copy.place.table}</h2>
        <p className="mt-1 text-sm text-muted">{copy.place.tableNote(page.through)}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[22rem] text-right text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-2 text-left font-semibold">
                  {copy.place.bought}
                </th>
                <th scope="col" className="px-2 py-2 font-semibold">
                  {copy.place.onPaper}
                </th>
                <th scope="col" className="px-2 py-2 font-semibold">
                  {copy.place.afterInflation}
                </th>
                {page.comparisonLabels.map((label) => (
                  <th key={label} scope="col" className="py-2 pl-2 font-semibold">
                    {label}, {copy.place.realSuffix}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.year}>
                  <th scope="row" className="tabular py-1.5 pr-2 text-left font-semibold">
                    {r.year}
                  </th>
                  <td className="px-2 py-1.5">
                    <Pct value={r.home.nominalPct} />
                  </td>
                  <td className="px-2 py-1.5">
                    <Pct value={r.home.realPct} real />
                  </td>
                  {r.others.map((g, i) => (
                    <td key={i} className="py-1.5 pl-2">
                      <Pct value={g?.realPct} real />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-bold">{copy.faq.title}</h2>
        <dl className="mt-3 space-y-4">
          {page.faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-base leading-relaxed">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-bold">{copy.place.related}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {relatedPlaces(place).map((p) => (
            <li key={p.slug}>
              <Link
                href={`/home-prices/${p.slug}`}
                className="inline-flex min-h-11 items-center rounded-full bg-chip px-4 text-sm font-semibold"
              >
                {p.kind === "national" ? p.official : p.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/home-prices"
              className="inline-flex min-h-11 items-center rounded-full border-2 border-ink px-4 text-sm font-semibold"
            >
              {copy.place.allCities}
            </Link>
          </li>
        </ul>
        <p className="mt-4 text-xs text-muted">
          {page.source}{" "}
          <Link href="/methodology" className="underline underline-offset-4">
            {copy.place.methodology}
          </Link>
        </p>
      </section>
    </ContentPage>
  );
}
