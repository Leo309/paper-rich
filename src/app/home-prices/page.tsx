import type { Metadata } from "next";
import Link from "next/link";
import ContentPage, { cardClass } from "@/components/ContentPage";
import JsonLd from "@/components/JsonLd";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { seriesFor } from "@/lib/city-series";
import { formatPct } from "@/lib/format";
import { buildHomePricePage, realFor } from "@/lib/home-price-page";
import { METRO_PLACES, NATIONAL_PLACES } from "@/lib/home-prices";

const copy = en.homePrices;
const YEARS = [2000, 2010, 2020] as const;
const SORT_YEAR = 2010;

export const metadata: Metadata = {
  title: `${copy.hub.metaTitle} — ${siteConfig.name}`,
  description: copy.hub.description,
  alternates: { canonical: "/home-prices" },
  openGraph: {
    title: copy.hub.title,
    description: copy.hub.description,
    url: "/home-prices",
    siteName: siteConfig.name,
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: copy.hub.title, description: copy.hub.description, images: ["/api/og"] },
};

function Real({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className="text-muted">—</span>;
  return (
    <span className={`tabular font-semibold ${value >= 0 ? "text-win" : "text-lose"}`}>{formatPct(value, 0)}</span>
  );
}

export default async function HomePricesHub() {
  const [nationals, metros] = await Promise.all([
    Promise.all(NATIONAL_PLACES.map(async (p) => buildHomePricePage(p, await seriesFor(p.cbsa)))),
    Promise.all(METRO_PLACES.map(async (p) => buildHomePricePage(p, await seriesFor(p.cbsa)))),
  ]);
  metros.sort((a, b) => (realFor(b.stats, SORT_YEAR)?.realPct ?? -Infinity) - (realFor(a.stats, SORT_YEAR)?.realPct ?? -Infinity));
  const through = metros[0].through;

  const structured = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: copy.hub.metaTitle,
    itemListElement: metros.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: m.place.label,
      url: `${siteConfig.url}/home-prices/${m.place.slug}`,
    })),
  };

  return (
    <ContentPage>
      <JsonLd data={structured} />
      <section className="rounded-3xl border-[3px] border-ink bg-meme p-5 shadow-[6px_6px_0_var(--color-ink)] sm:p-7">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{copy.hub.title}</h1>
        <p className="mt-3 text-base leading-relaxed">{copy.hub.intro(through)}</p>
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-bold">{copy.hub.national}</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {nationals.map((n) => (
            <li key={n.place.slug}>
              <Link href={`/home-prices/${n.place.slug}`} className="block rounded-2xl bg-chip p-4">
                <span className="font-bold underline underline-offset-4">{n.place.official}</span>
                <span className="mt-1 block text-sm">{n.answer}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">{copy.hub.canadaNote}</p>
      </section>

      <section className={cardClass}>
        <h2 className="text-xl font-bold">{copy.hub.cities}</h2>
        <p className="mt-1 text-sm text-muted">{copy.hub.sortNote(SORT_YEAR)}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[20rem] text-right text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-2 text-left font-semibold">
                  {copy.hub.city}
                </th>
                {YEARS.map((y) => (
                  <th key={y} scope="col" className="py-2 pl-2 font-semibold">
                    {copy.hub.since(y)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {metros.map((m) => (
                <tr key={m.place.slug}>
                  <th scope="row" className="py-1.5 pr-2 text-left font-semibold">
                    <Link href={`/home-prices/${m.place.slug}`} className="underline underline-offset-4">
                      {m.place.label}
                    </Link>
                  </th>
                  {YEARS.map((y) => (
                    <td key={y} className="py-1.5 pl-2">
                      <Real value={realFor(m.stats, y)?.realPct} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-muted">
          {metros[0].source}{" "}
          <Link href="/methodology" className="underline underline-offset-4">
            {copy.place.methodology}
          </Link>
        </p>
      </section>
    </ContentPage>
  );
}
