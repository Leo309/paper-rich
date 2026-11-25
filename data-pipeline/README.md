# Data pipeline

Downloads official historical data, turns it into the index-level series the calculation
engine (`src/lib/engine/`) consumes, cross-checks every series against an independent
source, and writes one JSON file per series to `src/data/series/<id>.json`.

Nothing in this folder is hand-typed data. Every value comes from a downloaded file whose
URL, retrieval time and SHA-256 hash are recorded in `reports/build-report.md`.

## Quick start

Requires [uv](https://docs.astral.sh/uv/) (it installs Python and the dependencies).

```bash
cd data-pipeline
uv run python build_series.py   # download everything, build, cross-check, write JSON
uv run pytest                   # validate the generated files
```

`build_series.py --offline` rebuilds from the cached downloads in `raw/` (git-ignored)
without touching the network. If any cross-check fails, the series files are **not**
overwritten (use `--force` only after reading the report), so a broken or changed
upstream file cannot silently replace good data.

Then, from the repository root, confirm the app still works with the new data:

```bash
npx vitest run
npx next typegen && npx tsc --noEmit
```

## Layout

| File | What it does |
|---|---|
| `common.py` | Download with retries and the raw-file cache, month helpers, rate-to-index conversion, JSON writer (rejects gaps and non-positive levels) |
| `fetch_fred.py` | FRED CSV endpoint (no API key needed) |
| `fetch_shiller.py` | Robert Shiller's `ie_data.xls` (S&P price and dividends) |
| `fetch_damodaran.py` | Damodaran's annual returns, used only for cross-checks |
| `fetch_worldbank.py` | World Bank Pink Sheet, monthly gold |
| `fetch_statcan.py` | Statistics Canada Web Data Service (CPI, TSX close and dividend yield) |
| `fetch_boc.py` | Bank of Canada Valet API (GIC rate; FX for cross-checks) |
| `fetch_bis.py` | BIS SDMX API (Canadian residential property prices) |
| `fetch_ishares.py` | BlackRock Canada iShares XIC fund workbook (S&P/TSX Capped Composite TR levels) |
| `build_series.py` | Builds all 10 series, runs the cross-checks, writes the JSON and the reports |
| `tests/test_series.py` | Structure, `markets.ts` consistency and published-figure spot checks |
| `reports/build-report.md` | Human-readable build report (coverage, every check, raw file hashes, comparison tables) |
| `reports/crosscheck.json` | The same in machine-readable form |

## Output format

```json
{
  "id": "us/cpi",
  "name": "...",
  "unit": "Index 1982-1984=100",
  "frequency": "monthly",
  "currency": null,
  "values": { "1913-01": 9.8, "1913-02": 9.8, "1913-03": 9.8 },
  "source": "...",
  "sourceUrl": "https://...",
  "retrievedAt": "2026-11-23T05:33:45Z",
  "notes": "methodology and caveats"
}
```

- `values` are index **levels** keyed `"YYYY-MM"`, never % changes. A return is
  `level(end) / level(start) - 1`.
- Quarterly series are keyed by the first month of the quarter (Q2 = `YYYY-04`).
- Rate series (T-bill, GIC) are cumulative return indexes starting at `1.0`.
- `currency` is the currency the levels are priced in (`null` for CPI). For
  `fx/cad-per-usd` it is `CAD`, because each level is the price of one US dollar in CAD.
- Every series is gap-free between its first and last month (enforced by the writer and the tests).

`src/data/series/index.ts` imports all files and exports `allSeries: Record<string, Series>`
for the engine plus `seriesMeta` (source, units, notes) for attribution in the UI.

## Series

Coverage below is from the build of 2026-11-25. `reports/build-report.md` is always current.

| id | Source | Coverage | Level convention |
|---|---|---|---|
| `us/cpi` | BLS CPI-U, all items, NSA, via FRED `CPIAUCNS` | 1913-01 – 2026-10 | monthly index |
| `us/sp500-tr` | Shiller `ie_data.xls`: S&P Composite price + dividends | 1871-01 – 2026-10 | **monthly average** of daily closes |
| `us/tbill-3m` | Fed H.15 3-month T-bill, FRED `TB3MS` | 1934-01 – 2026-10 | from monthly average rates |
| `us/house` | FHFA House Price Index, purchase-only, U.S., NSA (`hpi_master.csv`) | 1991-01 – 2026-09 | monthly index of purchases |
| `us/metro/<cbsa>` | FHFA purchase-only index, 100 largest metros (`hpi_po_metro.txt`), NSA | 1991-Q1 – 2026-Q3 | quarterly index |
| `us/gold-usd` | World Bank Pink Sheet, gold (LBMA PM fix), US$/oz | 1960-01 – 2026-10 | **monthly average** of daily fixes |
| `ca/cpi` | Statistics Canada Table 18-10-0004-01, all-items, NSA (v41690973) | 1914-01 – 2026-10 | monthly index |
| `ca/gic-1y` | Bank of Canada Valet `V80691339`, chartered banks' posted 1-year GIC rate | 1980-11 – 2026-10 | last Wednesday of each month |
| `ca/tsx-tr` | S&P/TSX Capped Composite TR (iShares XIC workbook), backfilled with StatCan | 1956-01 – 2026-10 | **month-end** close |
| `ca/house` | BIS residential property prices, Canada, nominal (Q.CA.N.628), quarterly | 1970-Q1 – 2026-Q2 | quarterly index |
| `fx/cad-per-usd` | Fed H.10, FRED `EXCAUS`, CAD per USD | 1971-01 – 2026-10 | monthly average |

### Methodology and caveats per series

**`us/cpi`**: official levels, unchanged, with one exception: **BLS never published
October 2025** (data collection stopped during the Oct 1 – Nov 12, 2025 federal government
shutdown). That month is filled with the geometric midpoint of September and November 2025
(324.461) and flagged in `notes`. Any result starting or ending in 2025-10 is approximate.
The fill is limited to that one listed month: any other gap stops the build.

**`us/sp500-tr`**: `TR[m] = TR[m-1] × (P[m] + D[m]/12) / P[m-1]`, Shiller's own
total-return method in nominal terms. Verified to 1e-15 against his published real
total-return column. Important caveat: Shiller's prices are **monthly averages**, so a
December-to-December change is not the official calendar-year return (2024: +30.0% here
vs +25.0% official; mean absolute gap 2.2pp over 98 years). Multi-year returns agree:
1957–2025 annualised 10.60% vs Damodaran 10.59%. Before 1957 the data is the Cowles / S&P
Composite index, and ours runs ~0.3pp/yr above Damodaran in 1928–1956 (monthly vs annual
dividend reinvestment at 5–6% yields). Shiller's dividends lag prices by a month or two,
so the last reported dividend is carried forward for at most 3 months (now: 2026-10 only,
effect < 0.001pp). Shiller's own CPI column is not used (it currently shows BLS's October 2026 value under September). A partial current month (e.g. "Nov price is Nov 12th close") is dropped.
**Source substitution:** the brief's Yale URL (`econ.yale.edu/~shiller/data/ie_data.xls`)
stopped updating in September 2023; the maintained file is linked from shillerdata.com
and its URL changes with every update, so the fetcher scrapes the link.

**`us/tbill-3m`**: TB3MS is a discount-basis rate. Each month it is converted to a
bond-equivalent (investment) yield, `365d / (360 − 91d)`, and accrued for one month:
`index[m+1] = index[m] × (1 + y[m]/12)`. This is what a holder actually earns. It runs
slightly above Damodaran's T-bill column (1935–2025: 3.61% vs 3.46%/yr), which averages
the discount rate, and the gap is largest when rates are high (1981: +2.2pp). Before tax and fees.

**`us/house`**: **price only.** Rent (or rent saved), maintenance, property tax,
insurance and transaction costs are excluded. FHFA's purchase-only index is a repeat-sales
index of single-family homes bought with mortgages that Fannie Mae or Freddie Mac bought or
guaranteed, so homes above the conforming loan limit are left out. Only the `traditional`
rows of the master file are used (it also holds manufactured-housing rows). Cross-checked
against FRED's mirror `HPIPONM226N` (must be identical). Published with a ~2-month lag.
Replaced S&P CoreLogic Case-Shiller (FRED `CSUSHPINSA`) in Nov 2026 because Case-Shiller
needs S&P's written permission for commercial use, while FHFA data is public domain.

**`us/metro/<cbsa>`**: the same index for the 100 largest metro areas (metropolitan
divisions for the biggest ones, e.g. Seattle-Bellevue-Kent), quarterly, keyed by the first
month of each quarter. The engine interpolates between quarters and never extrapolates, so a
city's "today" is its last quarter. Checked against the metro rows of the master file, and
short names ("Seattle, WA") must be unique. `build_series.py` also writes the city list and
lazy loaders to `src/data/us-metros.ts`.

**`us/gold-usd`**: spot price only (no storage or fund fees). Fixed near $35 before
1971. Annual averages match LBMA's published figures (2023 $1,940.54, 2024 $2,386.20)
within 0.15%. The workbook URL changes every year, so the fetcher reads it from the
World Bank's Commodity Markets page.

**`ca/cpi`**: official StatCan levels (published to one decimal). Cross-checked month by
month against the OECD copy on FRED (`CANCPIALLMINMEI`, which ends 2025-03): same changes
within rounding for 1914–2025.

**`ca/gic-1y`**: the weekly (Wednesday) posted 1-year GIC rate at chartered banks.
Monthly value = the **last Wednesday of the month**. That is the rule behind the Bank's own
discontinued monthly series `V122524`, and the pipeline reproduces that series exactly
for 467/467 months (1980-11..2019-09). Index: `index[m+1] = index[m] × (1 + r[m])^(1/12)`,
because a GIC pays its annual rate at maturity. **Earliest month: 1980-11** (first
observation 1980-11-19). There is no earlier data and **no backfill**, so purchases before
November 1980 get "not enough data" for this baseline. Approximations: a real GIC locks its
rate for 12 months, while this index earns each month's rate (like a monthly-rolled ladder).
Posted rates are usually below the promotional and online-bank rates savers actually get.

**`ca/tsx-tr`**: no official free monthly S&P/TSX Composite total-return series exists.
Options evaluated:

| Option | Verdict |
|---|---|
| iShares XIC fund workbook, benchmark "Index Level" column (BlackRock Canada, free download) | **Chosen for 2001-02 onward.** It is the S&P/TSX Capped Composite **total return** index, daily since XIC's inception. Calendar-year returns match published S&P/TSX Composite TR figures (2008 −33.00%, 2023 +11.75%, 2024 +21.65%, 2025 +31.68% vs TaxTips/RBC 31.7%) |
| StatCan Table 10-10-0125-01: month-end Composite close (1956–2023-09) + composite dividend yield (1956–2016-08), Shiller-style `TR[m] = TR[m-1] × P[m]/P[m-1] × (1 + y[m]/1200)` | **Chosen for 1956-01 – 2001-01 (backfill).** Within 0.13pp/yr of the official TR index over 2002–2015 where both exist. Open licence |
| XIC NAV + reinvested distributions | Rejected: net of fund fees, and only from 2001 |
| Yahoo Finance adjusted prices | Rejected: unofficial API, terms forbid redistribution |
| taxtips.ca annual returns interpolated monthly | Rejected: annual only, would invent the path inside each year. Used for cross-checks instead |

The two parts are chain-linked at 2001-02: from then on the values are BlackRock's published
levels unchanged (100 = 2001-02-16), and the backfill is scaled to meet them. Unlike the
S&P 500 series, levels are **month-end** closes, which keeps them traceable to published
index values. For holding periods of a few years the convention difference does not matter;
for very short holds (months) it can shift a comparison by a few percent.
Long-run check vs TaxTips (value of $1,000 at Dec 31, 2025): 20 years 5,057 vs 5,023;
50 years 144,426 vs 148,407 (the backfill runs about 0.1pp/yr low).
**License concern:** S&P/TSX index values belong to S&P Dow Jones Indices LLC / TSX Inc.
We use the levels BlackRock publishes free on its website for a non-commercial educational
comparison. Confirm licensing before any commercial use, and do not republish the raw
series as a dataset. The StatCan part is under the Statistics Canada Open Licence.

**`ca/house`**: **price only**, nominal, quarterly. The engine interpolates geometrically
between quarters and never extrapolates past the last one. **Source substitution:** the
brief's FRED ID `QCANN628BIS` does not exist (FRED returns an error page). The correct
FRED ID is `QCAN628BIS`. The pipeline reads the BIS original through the BIS SDMX API and
confirms it is identical to FRED `QCAN628BIS` for all 226 quarters.

**`fx/cad-per-usd`**: monthly average of the Fed's daily noon buying rates in New York.
Within 0.15% of the Bank of Canada's monthly averages (2017–2026) and within 0.0007 CAD of
its annual averages.

## Level conventions (important for the UI)

The series do not all measure "the price in month M" the same way:

- **Monthly averages:** S&P 500 (Shiller), gold, FX, T-bill rates.
- **Month-end:** TSX total return.
- **Last Wednesday of the month:** GIC rate.
- **Periodic:** US metro housing and Canadian housing (quarterly).

Each series is internally consistent. Comparisons over several years are robust, but a
result over a few months mostly reflects these timing conventions. Showing a "short holding
period" warning for holds under about a year is recommended.

## Validation

`build_series.py` cross-checks while building (results in `reports/build-report.md`):
Shiller's own real TR column, Damodaran (S&P 500, T-bills, gold), FHFA vs its FRED
mirror, FHFA metro file vs master file, OECD/FRED
copy of Canadian CPI, the Bank of Canada's discontinued monthly GIC series, StatCan backfill
vs the official TSX TR index, BIS vs FRED, and FRED FX vs Bank of Canada FX.

`uv run pytest` (no network) checks the committed JSON files:

- shape, `id` = file path, valid month keys, no gaps, no zero/negative/non-finite levels,
  rate indexes start at 1.0, and the latest month is within each source's normal lag of `retrievedAt`;
- every series id in `src/data/markets.ts` has a file and vice versa, currencies match the
  market (`us/…` → USD, `ca/…` → CAD, CPI → null, FX → its currency), and a foreign-currency
  baseline always has an FX series;
- spot checks against published figures, each with its tolerance and the reason for it in
  the test: US CPI (BLS Dec/Dec 2008, 2021–2024; annual averages 2022–2024), Canadian CPI
  (StatCan Dec/Dec 2021–2025), S&P 500 TR (official calendar years ±6pp because of monthly
  averaging; Damodaran long-run averages ±0.25pp), TSX TR (2023–2025 ±0.1pp; TaxTips
  5/10/20/46/50-year values), gold (LBMA annual averages), T-bills, FHFA (Jan 1991 = 100, every
  metro listed in `us-metros.ts`), FX (Bank of
  Canada annual averages) and GIC (posted rates reproduced exactly).

## Refreshing (target: quarterly)

1. `cd data-pipeline && uv run python build_series.py`
2. Read `reports/build-report.md`. All checks must say PASS. Look at the coverage table:
   every series should have moved forward.
3. `uv run pytest`. A failing test means a source changed or a value moved. Investigate
   before committing.
4. From the repo root: `npx vitest run` and `npx next typegen && npx tsc --noEmit`.
5. Review `git diff --stat src/data/series`. Normal updates append months and occasionally
   revise recent ones (FHFA, BIS, Shiller dividends). Large changes to old values
   deserve a look.
6. Commit: `chore(data): refresh series through YYYY-MM`.

Release timing: BLS CPI ~mid-month for the prior month; StatCan CPI ~third week; FRED
TB3MS/EXCAUS first business days; FHFA monthly index last Tuesday (2-month lag), metros quarterly; World Bank Pink
Sheet ~3rd business day; Shiller irregular (roughly monthly); BIS quarterly (~2 quarters
lag); BoC GIC weekly; XIC workbook daily. Damodaran updates once a year (January), so the
long-run S&P checks always end at the last full year in his file.

When a source breaks:

- **URL moved:** Shiller, World Bank and BlackRock links are discovered or hard-coded in
  their `fetch_*.py`. Update the pattern or constant there.
- **Unexpected gap** (like the October 2025 CPI): the writer refuses it. If the publisher
  confirms the month will never exist, add it to the explicit list in `build_series.py`
  (`US_CPI_MISSING`) with the reason, which then appears in the series notes.
- **StatCan WDS returns an HTML "unavailable" page:** retry later. The downloader already
  retries with backoff.

## Licences and attribution

| Source | Terms |
|---|---|
| FRED / BLS / Federal Reserve | Public domain (U.S. government data) |
| FHFA House Price Index | Public domain. Required notice, shown in the site footer: "This product uses FHFA data but is neither endorsed nor certified by FHFA." |
| Robert Shiller data | Published free on shillerdata.com; cite Shiller, *Irrational Exuberance* |
| World Bank Pink Sheet | CC BY 4.0 |
| Statistics Canada | Statistics Canada Open Licence (attribution) |
| Bank of Canada | Bank of Canada terms of use (cite the Bank as the source) |
| BIS | BIS terms of use (cite the BIS as the source) |
| S&P/TSX index via BlackRock | Proprietary (S&P DJI / TSX). See the license concern above |
| Damodaran | Published free on Damodaran Online; used only for cross-checks, not shipped |
