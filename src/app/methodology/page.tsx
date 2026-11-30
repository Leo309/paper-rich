import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { seriesMeta } from "@/data/series";

const copy = en.homePrices.methodology;

export const metadata: Metadata = {
  title: `${copy.metaTitle} — ${siteConfig.name}`,
  description: copy.description,
  alternates: { canonical: "/methodology" },
};

// Plain-language methodology: the page AI answer engines and careful readers cite.
export default function MethodologyPage() {
  const sources = Object.values(seriesMeta);
  return (
    <LegalPage title={copy.title} updated="November 30, 2026">
      <p>
        {siteConfig.name} answers one question: did an investment make you richer in real terms, or did it just go up
        on paper? Everything runs on public historical data. Nothing you type is stored.
      </p>

      <h2>Paper gain vs real gain</h2>
      <ul>
        <li>
          <strong>Paper gain</strong> is the change in dollars: what it&apos;s worth now divided by what you paid,
          minus one.
        </li>
        <li>
          <strong>Real gain</strong> removes inflation: the paper multiple divided by how much consumer prices rose over
          the same months (official CPI), minus one. A home that doubled while prices rose 60% gained 25% in real
          buying power.
        </li>
        <li>
          <strong>Real yearly rate</strong> spreads the real gain over the years held, compounded.
        </li>
      </ul>

      <h2>The comparisons</h2>
      <ul>
        <li>
          Your money is compared with the safe choice most people use (US 3-month T-bills, or a 1-year GIC in Canada)
          and the two most popular mainstream investments that aren&apos;t your own kind of asset: homes, the S&amp;P
          500 (or the TSX in Canada) and gold.
        </li>
        <li>
          Each comparison replays your exact cash flows: the same dates and the same amounts going in, including the
          down payment and mortgage payments for a home, so the race is fair.
        </li>
        <li>Stock indexes include reinvested dividends. Prices in another currency are converted month by month.</li>
        <li>
          Your own asset class is compared with its national average, or with your city&apos;s average home for the
          100 largest US metro areas.
        </li>
      </ul>

      <h2>Home prices by city</h2>
      <p>
        The <Link href="/home-prices">home prices by city</Link> pages show a typical home bought in January of each
        year and held until the latest data. They use repeat-sales price indexes (the same homes sold more than once), so
        they measure price changes, not the mix of homes sold. Quarterly data is filled in between quarters
        geometrically and never extended past the last published quarter.
      </p>

      <h2>What&apos;s not included</h2>
      <ul>
        <li>Taxes on gains, which depend on your situation.</li>
        <li>
          For index pages: mortgage, rent, upkeep, fees and insurance. The calculator lets you add your own.
        </li>
        <li>Fund fees for the stock indexes, and storage or dealer spreads for gold.</li>
      </ul>

      <h2>Data sources</h2>
      <ul>
        {sources.map((s) => (
          <li key={s.id}>
            <strong>{s.name}</strong>: {s.source}.{" "}
            <a href={s.sourceUrl} rel="noopener">
              Source
            </a>
          </li>
        ))}
        <li>
          <strong>US metro home prices (100 largest metros)</strong>: {en.homePrices.place.metroSource}.
        </li>
      </ul>
      <p>{en.footer.fhfa}</p>
      <p>{en.footer.disclaimer}</p>
    </LegalPage>
  );
}
