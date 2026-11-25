# Paper Rich

**Did your investment make you rich, or just paper rich?**

Enter what you paid for a home, stocks or gold and what it's worth now. Paper Rich replays
the same money, on the same dates, into inflation and into what most people would have done
instead (savings, the stock market, gold, the average home), then turns the verdict into a
shareable card.

**Live:** [paperrich.app](https://paperrich.app) · Markets: United States and Canada

## Why

A house that went from $350k to $700k "doubled", but after 16 years of inflation and
next to a plain index fund the story is different. Most people compare against zero.
This compares against the real alternatives, with real historical data.

## How it works

1. **One sentence to fill in**: _In [2010], I bought [a home] in [the US] for [$350k].
   Today it's worth [$700k]._ Mortgage, fees, upkeep and rent are optional.
2. **Guess first**: did you beat inflation and the S&P 500? (Committing to a guess makes
   the reveal land.)
3. **The race**: a year-by-year animated chart of you vs each baseline and the inflation line,
   on paper or after inflation, then the verdict, 3D bars and the counter-intuitive facts.
4. **Share**: a story image and a link preview generated on the fly. Amounts are hidden by
   default; the link rescales them so the price is 100 and every percentage stays the same.

## Architecture

```
data-pipeline/ (Python)  ──►  src/data/series/*.json  ──►  src/lib/engine/ (TypeScript)  ──►  UI + /api/og
 official sources,             index levels per month,      cash flows, baselines,            Next.js App Router
 cross-checks, reports         provenance and caveats       inflation, XIRR, timeline
```

- **Calculation engine** (`src/lib/engine/`): pure, framework-free and test-driven.
  Series are stored as index levels, so any return is `level(end) / level(start)`.
  The user's cash flows (purchase, mortgage payments, fees, rent) are mirrored into each
  baseline on the same months, so with a mortgage the baseline becomes a savings plan and
  the comparison stays fair. Money-weighted returns use XIRR. Cross-currency baselines
  (the S&P 500 for Canadians) convert through monthly FX.
- **Baselines** (`src/data/markets.ts`): one safe option plus the two most popular choices
  in that market (Gallup's "best long-term investment" poll for the US), skipping the
  user's own asset class, which is instead compared with the national average.
- **Data pipeline** (`data-pipeline/`): downloads BLS, Federal Reserve (FRED), Shiller,
  FHFA (national and 100 metro house prices), World Bank, Statistics Canada, Bank of Canada, BIS and
  iShares data, cross-checks every series against an independent source and writes the
  JSON with provenance. See [data-pipeline/README.md](data-pipeline/README.md).
- **State in the URL** (`src/lib/url-state.ts`, nuqs): the inputs are the URL, so links
  reproduce results. URL params are validated against data coverage and bounds.
- **Share images** (`src/app/api/og/route.tsx`): `next/og` renders a 1200×630 preview and a
  1080×1440 story card from the same summary.
- **Privacy**: no accounts, no database, no emails. GA4 receives only categorical events,
  and the query string is stripped from every hit because amounts live in the URL.

## Tech stack

Next.js 16 (App Router, Cache Components) · TypeScript (strict) · Tailwind CSS 4 ·
Motion · nuqs · Vitest · Python (uv, pandas, pytest) for the data pipeline · Cloudflare Workers
(via vinext; see `docs/cloudflare-迁移.md`).

## Development

```bash
npm install
npm run dev          # http://localhost:3000
npx vitest run       # engine, data and URL tests
npm run lint
npm run build
```

Refresh the data (quarterly):

```bash
cd data-pipeline
uv run python build_series.py
uv run pytest
```

## Project structure

```
src/
├── app/                # routes: / (calculator), /r (share landing), /api/og, /privacy, /terms
├── components/         # one component per file (form, race chart, verdict, share panel…)
├── copy/en.ts          # all user-facing English copy
├── data/markets.ts     # baseline definitions per market
├── data/series/        # generated historical series + typed loader
└── lib/
    ├── engine/         # calculation engine (tests next to each file)
    ├── url-state.ts    # URL parsing, validation, privacy-preserving share links
    └── …               # formatting, verdict tiers, analytics, share summary
data-pipeline/          # Python pipeline that builds src/data/series
```

## Credits

Brand icons on the share buttons: [Font Awesome Free](https://fontawesome.com/license/free) (CC BY 4.0).

## Disclaimer

For education and fun. Not financial advice. Past returns don't predict future ones.

## License

MIT
