import type { Metadata } from "next";
import { Suspense } from "react";
import LandingCta from "@/components/LandingCta";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { en } from "@/copy/en";
import { summaryFromUrl } from "@/lib/share-data";
import { loadUrlState } from "@/lib/url-state";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Rebuild the exact query string so the preview image matches the shared result.
function toQuery(params: Record<string, string | string[] | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") query.set(key, value);
  }
  return query.toString();
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const result = await summaryFromUrl(loadUrlState(params));
  const image = `/api/og?${toQuery(params)}`;
  const title = result ? `${result.summary.subject}: ${result.summary.title} ${result.summary.line}` : en.hero.title;
  return {
    title,
    description: en.share.cta,
    // Each shared result is its own thin URL: keep them out of search results, but let crawlers
    // follow the links back to the calculator. Social preview bots ignore this tag.
    robots: { index: false, follow: true },
    openGraph: { title, description: en.share.cta, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

async function SharedResult({ searchParams }: { searchParams: SearchParams }) {
  const result = await summaryFromUrl(loadUrlState(await searchParams));
  if (!result) {
    return (
      <section className="space-y-4 rounded-3xl bg-card p-6 shadow-[0_8px_0_var(--color-line)]">
        <h1 className="text-3xl font-extrabold leading-tight">{en.hero.title}</h1>
        <LandingCta tier="unknown" />
      </section>
    );
  }
  const { summary } = result;
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border-[3px] border-ink bg-meme p-5 shadow-[6px_6px_0_var(--color-ink)] sm:p-6">
        <p className="font-meme text-sm uppercase tracking-widest text-muted">{en.share.landingKicker}</p>
        <p className="tabular mt-3 text-lg font-bold">{summary.subject}</p>
        <h1 className="font-meme text-5xl uppercase leading-none sm:text-6xl">{summary.title}</h1>
        <p className="mt-3 text-lg font-semibold">{summary.line}</p>
        <div className="mt-5 rounded-2xl border-2 border-ink bg-white p-4">
          <p className="tabular text-5xl font-bold leading-none">{summary.realGain}</p>
          <p className="mt-1 text-sm text-muted">
            {en.share.realGain} · {summary.paperGain} {en.share.onPaper}
          </p>
          <ul className="mt-4 divide-y divide-line">
            {summary.rows.map((row) => (
              <li key={row.name} className="flex items-center justify-between py-2">
                <span className="font-semibold">{row.name}</span>
                <span className="flex items-center gap-3">
                  <span className="tabular text-muted">{row.gain}</span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-sm font-bold ${row.won ? "bg-win-bg text-win" : "bg-lose-bg text-lose"}`}
                  >
                    {row.won ? en.share.won : en.share.lost}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="space-y-3 text-center">
        <h2 className="text-2xl font-extrabold">{en.share.cta}</h2>
        <LandingCta tier={summary.tier} />
        <p className="text-xs text-muted">{en.share.landingNote}</p>
      </section>
    </div>
  );
}

export default function SharePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-col gap-6 px-4 pb-16 pt-5 sm:pt-10">
      <SiteHeader />
      {/* Reading the shared query is request-time work, so it streams inside Suspense. */}
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-card/60" />}>
        <SharedResult searchParams={searchParams} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
