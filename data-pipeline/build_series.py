"""Build every series the engine consumes and write src/data/series/<id>.json.

    uv run python build_series.py            # download fresh data, build, cross-check
    uv run python build_series.py --offline  # rebuild from the cached raw/ files

Each series is cross-checked against an independent source while it is built. If any
check fails, the series files are NOT overwritten (pass --force to override), so a
broken or changed upstream file cannot silently replace good data. The full results
go to reports/build-report.md and reports/crosscheck.json either way.
"""

from __future__ import annotations

import argparse
import json
import math
import re
import statistics
import sys
from dataclasses import dataclass
from pathlib import Path

import common
from common import (
    REPORTS_DIR,
    SeriesOutput,
    SourceError,
    add_months,
    drop_incomplete_months,
    fill_known_gaps,
    month_index,
    now_iso,
    raw_info,
    rate_to_index,
    write_series,
)
from fetch_bis import PAGE_URL as BIS_PAGE
from fetch_bis import URL as BIS_URL
from fetch_bis import fetch_bis_canada
from fetch_boc import GIC_MONTHLY_DISCONTINUED, GIC_WEEKLY, SERIES_PAGE, fetch_observations, last_observation_per_month
from fetch_damodaran import PAGE_URL as DAMODARAN_PAGE
from fetch_damodaran import fetch_damodaran
from fetch_fhfa import MASTER_RAW as FHFA_MASTER_RAW
from fetch_fhfa import METRO_RAW as FHFA_METRO_RAW
from fetch_fhfa import PAGE_URL as FHFA_PAGE
from fetch_fhfa import Master, fetch_master, fetch_metros, short_name
from fetch_fred import SERIES_PAGE as FRED_PAGE
from fetch_fred import fetch_fred
from fetch_fred import raw_name as fred_raw
from fetch_ishares import PRODUCT_PAGE as XIC_PAGE
from fetch_ishares import fetch_xic, month_end_levels
from fetch_shiller import PAGE_URL as SHILLER_PAGE
from fetch_shiller import fetch_shiller
from fetch_statcan import CPI_VECTOR, TABLE_PAGE, TSX_CLOSE_VECTOR, TSX_YIELD_VECTOR, fetch_vector
from fetch_worldbank import PAGE_URL as WB_PAGE
from fetch_worldbank import fetch_gold

# ---------------------------------------------------------------------------
# Cross-check bookkeeping
# ---------------------------------------------------------------------------


@dataclass
class Check:
    series: str
    name: str
    passed: bool
    detail: str


CHECKS: list[Check] = []
TABLES: dict[str, list[dict]] = {}  # extra comparison tables for the report


def check(series: str, name: str, passed: bool, detail: str) -> None:
    CHECKS.append(Check(series, name, bool(passed), detail))


def latest_retrieved(*raw_names: str) -> str:
    return max(raw_info(name)["retrievedAt"] for name in raw_names)


def coverage(values: dict[str, float]) -> tuple[str, str]:
    months = sorted(values)
    return months[0], months[-1]


def annual_return(values: dict[str, float], year: int) -> float | None:
    """December-to-December return, or None if either December is missing."""
    start, end = values.get(f"{year - 1}-12"), values.get(f"{year}-12")
    if start is None or end is None:
        return None
    return end / start - 1


def growth_ratios(values: dict[str, float]) -> dict[str, float]:
    months = sorted(values)
    return {b: values[b] / values[a] for a, b in zip(months, months[1:])}


def pct(x: float | None, digits: int = 2) -> str:
    return "n/a" if x is None else f"{x * 100:.{digits}f}%"


# ---------------------------------------------------------------------------
# United States
# ---------------------------------------------------------------------------


# Months a publisher never released. Filled by geometric interpolation and disclosed in notes.
US_CPI_MISSING = {
    "2025-10": "BLS never published October 2025 CPI: data collection stopped during the "
    "Oct 1 - Nov 12, 2025 federal government shutdown",
}


def build_us_cpi() -> SeriesOutput:
    published = drop_incomplete_months(fetch_fred("CPIAUCNS"))
    values = fill_known_gaps(published, US_CPI_MISSING)
    estimated = sorted(set(values) - set(published))
    for month in estimated:
        check(
            "us/cpi",
            f"{month} interpolated (not published)",
            True,
            f"{US_CPI_MISSING[month]}; estimate {values[month]:.3f} = geometric mean of "
            f"{add_months(month, -1)} and {add_months(month, 1)}",
        )
    start, end = coverage(values)
    estimated_note = "".join(
        f" {m} is NOT an official value: {US_CPI_MISSING[m]}. We fill it with the geometric "
        f"midpoint of {add_months(m, -1)} and {add_months(m, 1)} ({values[m]:.3f}) so the series has "
        "no hole; any calculation starting or ending in that month is approximate."
        for m in estimated
    )
    return SeriesOutput(
        id="us/cpi",
        name="US Consumer Price Index for All Urban Consumers (CPI-U), not seasonally adjusted",
        unit="Index 1982-1984=100",
        frequency="monthly",
        currency=None,
        values=values,
        source="U.S. Bureau of Labor Statistics via FRED (series CPIAUCNS)",
        sourceUrl=FRED_PAGE.format(series_id="CPIAUCNS"),
        retrievedAt=latest_retrieved(fred_raw("CPIAUCNS")),
        notes=(
            "Official CPI-U index levels exactly as published (U.S. city average, all items, NSA). "
            "Not seasonally adjusted, which is the right choice for measuring purchasing power "
            "between two specific months." + estimated_note
        ),
        report={"coverage": (start, end), "estimated": estimated},
    )


def build_us_sp500_tr(damodaran: dict[str, dict[int, float]], fred_cpi: dict[str, float]) -> SeriesOutput:
    shiller = fetch_shiller()
    price = drop_incomplete_months(shiller.price)

    # Shiller marks a partial last month with a footnote like "Nov price is Nov 12th close".
    month_names = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
    for note in shiller.notes_below_table:
        match = re.match(r"\s*([A-Za-z]{3})\w* price is .*close", note)
        if match and match.group(1).lower() in month_names:
            last = max(price)
            if int(last[5:7]) == month_names.index(match.group(1).lower()) + 1:
                del price[last]

    months = sorted(price)
    last_dividend_month = max(shiller.dividend)
    # Shiller's dividends lag prices by a month or two. Carry the last reported (annualised)
    # dividend forward for at most 3 months; it moves ~0.5% a month, so the effect on a
    # monthly total return is < 0.001 percentage points.
    carried = [m for m in months if m > last_dividend_month]
    if len(carried) > 3:
        months = [m for m in months if m <= add_months(last_dividend_month, 3)]
        carried = carried[:3]

    tr = {months[0]: price[months[0]]}
    for previous, month in zip(months, months[1:]):
        if month_index(month) - month_index(previous) != 1:
            raise SourceError(f"Shiller price gap between {previous} and {month}")
        dividend = shiller.dividend.get(month, shiller.dividend[last_dividend_month])
        tr[month] = tr[previous] * (price[month] + dividend / 12) / price[previous]

    # Check 1: our nominal total return, deflated by Shiller's CPI, reproduces Shiller's own
    # published "Real Total Return Price" month by month.
    worst = 0.0
    for previous, month in zip(months, months[1:]):
        if month > last_dividend_month or month not in shiller.real_total_return:
            continue
        ours = tr[month] / tr[previous] * shiller.cpi[previous] / shiller.cpi[month]
        theirs = shiller.real_total_return[month] / shiller.real_total_return[previous]
        worst = max(worst, abs(ours / theirs - 1))
    check(
        "us/sp500-tr",
        "reproduces Shiller's own real total return column",
        worst < 1e-6,
        f"max monthly relative difference {worst:.2e} (tolerance 1e-6)",
    )

    # Check 2: calendar-year returns vs Damodaran (year-end closes). Shiller prices are
    # monthly averages, so single years can differ by several points (e.g. a strong
    # December lifts a year-end close above the December average); long-run averages
    # must agree closely.
    rows, diffs = [], []
    for year, published in sorted(damodaran["sp500"].items()):
        ours = annual_return(tr, year)
        if ours is None:
            continue
        diffs.append(ours - published)
        rows.append({"year": year, "ours": ours, "damodaran": published, "diff": ours - published})
    TABLES["S&P 500 TR: Shiller-based Dec-avg to Dec-avg vs Damodaran year-end (calendar years)"] = rows
    # Tolerances: monthly-average vs year-end endpoints can differ by ~3% at each end, i.e.
    # ~6%/N per year over N years; plus a method term. Before 1957 Shiller uses the Cowles /
    # S&P Composite and reinvests dividends monthly while Damodaran uses annual price change
    # plus dividend yield; with 5-6% yields that adds ~+0.3pp a year in 1928-1956 only.
    windows = ((1928, 2025, 0.0025), (1957, 2025, 0.0015), (1976, 2025, 0.0025), (2016, 2025, 0.006))
    for first, last, tolerance in windows:
        ours = (tr[f"{last}-12"] / tr[f"{first - 1}-12"]) ** (1 / (last - first + 1)) - 1
        theirs = math.prod(1 + damodaran["sp500"][y] for y in range(first, last + 1)) ** (
            1 / (last - first + 1)
        ) - 1
        check(
            "us/sp500-tr",
            f"annualised {first}-{last} vs Damodaran",
            abs(ours - theirs) <= tolerance,
            f"ours {pct(ours)} vs Damodaran {pct(theirs)} (tolerance ±{tolerance * 100:.2f}pp)",
        )
    mean_abs = statistics.mean(abs(d) for d in diffs)
    check(
        "us/sp500-tr",
        "single calendar years vs Damodaran (monthly-average timing noise)",
        mean_abs < 0.03 and max(abs(d) for d in diffs) < 0.12,
        f"{len(diffs)} years, mean abs diff {mean_abs * 100:.2f}pp, max abs diff {max(abs(d) for d in diffs) * 100:.2f}pp "
        "(tolerance: mean < 3pp, max < 12pp)",
    )

    # Informational: Shiller's CPI column vs FRED CPI-U (not used for any value).
    mismatched = [m for m in shiller.cpi if m in fred_cpi and abs(shiller.cpi[m] - fred_cpi[m]) > 0.0015]
    TABLES["Shiller CPI column vs FRED CPIAUCNS (informational)"] = [
        {"month": m, "shiller": shiller.cpi[m], "fred": fred_cpi[m]} for m in sorted(mismatched)
    ]

    start, end = coverage(tr)
    carried_note = (
        f" The last reported dividend ({last_dividend_month}) is carried forward for {', '.join(carried)}."
        if carried
        else ""
    )
    return SeriesOutput(
        id="us/sp500-tr",
        name="S&P 500 (S&P Composite before 1957) total return index, dividends reinvested",
        unit=f"Index, equal to the S&P Composite price in {start}",
        frequency="monthly",
        currency="USD",
        values=tr,
        source="Robert J. Shiller, 'Irrational Exuberance' online data (ie_data.xls, shillerdata.com)",
        sourceUrl=SHILLER_PAGE,
        retrievedAt=latest_retrieved("shiller_ie_data.xls"),
        notes=(
            "Built from Shiller's monthly price P (average of daily closes in the month) and "
            "annualised dividend D: TR[m] = TR[m-1] * (P[m] + D[m]/12) / P[m-1], Shiller's own "
            "total-return method in nominal terms (verified against his real total return column). "
            "Because levels are monthly AVERAGES, a December-to-December change differs from the "
            "official year-end-to-year-end return by up to several points in a single year (e.g. "
            "2024: +30.0% here vs +24.9% official), while multi-year annualised returns agree "
            "within ~0.1-0.6pp (see data-pipeline/reports/build-report.md). Recent dividends are "
            "Shiller's estimates from S&P quarterly data. Before 1957 the series is the S&P "
            "Composite / Cowles index." + carried_note
        ),
        report={"coverage": (start, end), "carried_dividend_months": carried},
    )


def bond_equivalent_yield(discount_pct: float) -> float:
    """3-month T-bill discount-basis yield -> bond-equivalent (investment) yield, in %.

    TB3MS is quoted on a bank-discount basis, which understates what the holder earns
    (e.g. 15.0% discount = 15.8% investment yield in 1981). BEY = 365*d / (360 - 91*d).
    """
    d = discount_pct / 100
    return 100 * 365 * d / (360 - 91 * d)


def build_us_tbill(damodaran: dict[str, dict[int, float]]) -> SeriesOutput:
    rates = drop_incomplete_months(fetch_fred("TB3MS"))
    yields = {m: bond_equivalent_yield(r) for m, r in rates.items()}
    index = rate_to_index(yields, lambda y: 1 + y / 1200)

    rows, diffs = [], []
    for year, published in sorted(damodaran["tbill"].items()):
        ours = annual_return(index, year)
        if ours is None:
            continue
        diffs.append(ours - published)
        rows.append({"year": year, "ours": ours, "damodaran": published, "diff": ours - published})
    TABLES["3-month T-bill: our index (Dec to Dec) vs Damodaran annual T-bill return"] = rows
    mean_abs = statistics.mean(abs(d) for d in diffs)
    check(
        "us/tbill-3m",
        "calendar years vs Damodaran T-bill returns",
        mean_abs < 0.006 and max(abs(d) for d in diffs) < 0.025,
        f"{len(diffs)} years, mean abs diff {mean_abs * 100:.2f}pp, max abs diff {max(abs(d) for d in diffs) * 100:.2f}pp "
        "(tolerance: mean < 0.6pp, max < 2.5pp; we convert discount yields to investment yields and "
        "compound monthly, Damodaran averages the discount rate, so ours runs higher when rates are high)",
    )

    start, end = coverage(index)
    return SeriesOutput(
        id="us/tbill-3m",
        name="US 3-month Treasury bill, cumulative return index",
        unit=f"Index, {start}=1.0",
        frequency="monthly",
        currency="USD",
        values=index,
        source="Board of Governors of the Federal Reserve System (H.15) via FRED (series TB3MS)",
        sourceUrl=FRED_PAGE.format(series_id="TB3MS"),
        retrievedAt=latest_retrieved(fred_raw("TB3MS")),
        notes=(
            "TB3MS is the monthly average of the 3-month bill secondary-market rate on a "
            "discount basis. Each month's rate is converted to a bond-equivalent yield "
            "(365*d/(360-91*d)) and accrued for one month: index[m+1] = index[m] * (1 + y[m]/12). "
            "Starts at 1.0. Models rolling short-term T-bills (a stand-in for savings accounts, "
            "CDs and money-market funds), before tax and fees."
        ),
        report={"coverage": (start, end), "latest_rate_month": max(rates)},
    )


FHFA_NOTICE = "This product uses FHFA data but is neither endorsed nor certified by FHFA."


def build_us_house(master: Master) -> SeriesOutput:
    values = drop_incomplete_months(master.us_monthly)
    fred = fetch_fred("HPIPONM226N")
    overlap = sorted(set(values) & set(fred))
    worst = max(abs(values[m] - fred[m]) for m in overlap)
    check(
        "us/house",
        "FHFA original equals FRED mirror HPIPONM226N",
        worst < 0.001 and len(overlap) >= len(values) - 1,
        f"{len(overlap)} months compared, max abs diff {worst:.4f} index points (tolerance 0.001)",
    )
    start, end = coverage(values)
    return SeriesOutput(
        id="us/house",
        name="FHFA House Price Index, purchase-only, United States, not seasonally adjusted",
        unit="Index Jan 1991=100",
        frequency="monthly",
        currency="USD",
        values=values,
        source="U.S. Federal Housing Finance Agency, House Price Index (purchase-only, monthly)",
        sourceUrl=FHFA_PAGE,
        retrievedAt=latest_retrieved(FHFA_MASTER_RAW),
        notes=(
            "PRICE ONLY: rent (or the rent saved by living in the home), maintenance, property "
            "tax, insurance and transaction costs are all excluded. Repeat sales of the same "
            "single-family homes, from purchases with mortgages that Fannie Mae or Freddie Mac "
            "bought or guaranteed (so very expensive homes above the conforming loan limit are "
            "left out). Public domain. " + FHFA_NOTICE
        ),
        report={"coverage": (start, end)},
    )


def build_us_metros(master: Master) -> list[SeriesOutput]:
    metros = fetch_metros()
    worst, compared, missing = 0.0, 0, []
    for cbsa, metro in metros.items():
        other = master.metro_quarterly.get(cbsa)
        if other is None:
            missing.append(cbsa)
            continue
        for month, value in metro.values.items():
            if month in other:
                worst = max(worst, abs(value - other[month]))
                compared += 1
    check(
        "us/metro/*",
        "metro file equals the metro rows of FHFA's master file",
        worst < 0.001 and not missing,
        f"{len(metros)} metros, {compared} quarters compared, max abs diff {worst:.4f} "
        f"(tolerance 0.001); missing from master: {missing or 'none'}",
    )
    shorts = [short_name(m.name) for m in metros.values()]
    duplicates = sorted({s for s in shorts if shorts.count(s) > 1})
    check("us/metro/*", "short city names are unique", not duplicates, f"duplicates: {duplicates or 'none'}")

    outputs = []
    for cbsa, metro in sorted(metros.items()):
        start, end = coverage(metro.values)
        outputs.append(
            SeriesOutput(
                id=f"us/metro/{cbsa}",
                name=f"FHFA House Price Index, purchase-only, {metro.name}, not seasonally adjusted",
                unit="Index 1991 Q1=100",
                frequency="quarterly",
                currency="USD",
                values=metro.values,
                source="U.S. Federal Housing Finance Agency, House Price Index (purchase-only, 100 largest metros)",
                sourceUrl=FHFA_PAGE,
                retrievedAt=latest_retrieved(FHFA_METRO_RAW),
                notes=(
                    "Quarterly, keyed by the first month of each quarter (Q1 = YYYY-01); the engine "
                    "interpolates geometrically between quarters and never extrapolates past the "
                    f"last one. CBSA {cbsa}. PRICE ONLY, like the national series. Public domain. "
                    + FHFA_NOTICE
                ),
                report={"coverage": (start, end), "metro_name": metro.name, "short_name": short_name(metro.name)},
            )
        )
    return outputs


def build_us_gold(damodaran: dict[str, dict[int, float]]) -> SeriesOutput:
    url, updated, values = fetch_gold()
    values = drop_incomplete_months(values)
    rows = []
    for year, published in sorted(damodaran["gold"].items()):
        ours = annual_return(values, year)
        if ours is not None:
            rows.append({"year": year, "ours": ours, "damodaran": published, "diff": ours - published})
    TABLES["Gold: World Bank monthly average (Dec to Dec) vs Damodaran gold column"] = rows
    recent = [r for r in rows if r["year"] >= 1975]
    mean_abs = statistics.mean(abs(r["diff"]) for r in recent)
    check(
        "us/gold-usd",
        "calendar years 1975+ vs Damodaran gold returns",
        mean_abs < 0.04,
        f"{len(recent)} years, mean abs diff {mean_abs * 100:.2f}pp (tolerance < 4pp: monthly average vs year-end)",
    )

    start, end = coverage(values)
    return SeriesOutput(
        id="us/gold-usd",
        name="Gold price, London afternoon fixing, monthly average",
        unit="US$ per troy ounce",
        frequency="monthly",
        currency="USD",
        values=values,
        source=f"World Bank Commodity Price Data (The Pink Sheet), {updated}".strip(", "),
        sourceUrl=url,
        retrievedAt=latest_retrieved("worldbank_CMO-Historical-Data-Monthly.xlsx"),
        notes=(
            "Gold (UK), 99.5% fine, London afternoon fixing (LBMA PM price), average of daily "
            "rates in nominal US dollars. Spot price only: no storage, insurance or fund fees. "
            "Before 1971 the price was fixed near $35 under Bretton Woods. Licence: CC BY 4.0."
        ),
        report={"coverage": (start, end)},
    )


# ---------------------------------------------------------------------------
# Canada
# ---------------------------------------------------------------------------


def build_ca_cpi() -> SeriesOutput:
    info, values = fetch_vector(CPI_VECTOR)
    values = drop_incomplete_months(values)

    # Cross-check: OECD's copy on FRED (CANCPIALLMINMEI, 2015=100, ends 2025-03) must have
    # the same month-to-month changes; StatCan rounds to 0.1, so allow 0.1 index points.
    oecd = fetch_fred("CANCPIALLMINMEI")
    ours, theirs = growth_ratios(values), growth_ratios(oecd)
    common_months = sorted(set(ours) & set(theirs))
    # Allowed per month: one 0.1 rounding step relative to that month's StatCan level.
    excess = {m: abs(ours[m] - theirs[m]) - 0.1 / values[add_months(m, -1)] for m in common_months}
    worst_month = max(common_months, key=lambda m: abs(ours[m] - theirs[m]))
    check(
        "ca/cpi",
        "monthly changes match OECD copy on FRED (CANCPIALLMINMEI)",
        max(excess.values()) <= 1e-9,
        f"{len(common_months)} months {common_months[0]}..{common_months[-1]}, largest diff "
        f"{abs(ours[worst_month] - theirs[worst_month]) * 100:.4f}pp in {worst_month} "
        "(tolerance: one 0.1-point rounding step of the StatCan level)",
    )

    start, end = coverage(values)
    return SeriesOutput(
        id="ca/cpi",
        name="Canada Consumer Price Index, all-items, not seasonally adjusted",
        unit="Index 2002=100",
        frequency="monthly",
        currency=None,
        values=values,
        source=f"Statistics Canada, Table 18-10-0004-01 (vector v{CPI_VECTOR})",
        sourceUrl=TABLE_PAGE.format(pid="1810000401"),
        retrievedAt=latest_retrieved(f"statcan_v{CPI_VECTOR}.json"),
        notes=(
            f"Official StatCan CPI levels ({info.get('SeriesTitleEn', 'Canada; All-items')}), "
            "published to one decimal. Cross-checked month by month against the OECD copy on FRED "
            "(CANCPIALLMINMEI), which agrees within StatCan's 0.1 rounding. Statistics Canada Open Licence."
        ),
        report={"coverage": (start, end)},
    )


def build_ca_gic() -> SeriesOutput:
    detail, weekly = fetch_observations(GIC_WEEKLY)
    rates = drop_incomplete_months(last_observation_per_month(weekly))

    # The Bank's own discontinued monthly series must equal our "last Wednesday" rule.
    _, old_monthly = fetch_observations(GIC_MONTHLY_DISCONTINUED)
    old = {d[:7]: v for d, v in old_monthly}
    overlap = sorted(set(old) & set(rates))
    mismatches = [m for m in overlap if abs(old[m] - rates[m]) > 1e-9]
    check(
        "ca/gic-1y",
        f"monthly conversion reproduces discontinued BoC monthly series {GIC_MONTHLY_DISCONTINUED}",
        not mismatches,
        f"{len(overlap) - len(mismatches)}/{len(overlap)} months identical ({overlap[0]}..{overlap[-1]})"
        + (f"; mismatches: {mismatches[:10]}" if mismatches else ""),
    )

    # A 1-year GIC pays its posted (annual) rate at maturity, so one month is (1+r)^(1/12).
    index = rate_to_index(rates, lambda r: (1 + r / 100) ** (1 / 12))
    start, end = coverage(index)
    return SeriesOutput(
        id="ca/gic-1y",
        name="Canada 1-year GIC at chartered banks' posted rate, cumulative return index",
        unit=f"Index, {start}=1.0",
        frequency="monthly",
        currency="CAD",
        values=index,
        source=f"Bank of Canada, Valet API series {GIC_WEEKLY} ({detail.get('label', '1-year GIC')})",
        sourceUrl=SERIES_PAGE.format(series=GIC_WEEKLY),
        retrievedAt=latest_retrieved(f"boc_{GIC_WEEKLY}.json"),
        notes=(
            "Weekly (Wednesday) posted rate for 1-year GICs at chartered banks; monthly value = "
            "last Wednesday of the month, the same rule as the Bank's discontinued monthly series "
            f"{GIC_MONTHLY_DISCONTINUED} (reproduced exactly for 1980-11..2019-09). Accrued monthly "
            "as index[m+1] = index[m] * (1 + r[m])^(1/12). Starts at 1.0. Earliest month available: "
            f"{start}; there is no earlier data and no backfill, so purchases before {start} get "
            "'not enough data'. Approximation: a real GIC locks its rate for 12 months; this index "
            "earns each month's posted rate (like a ladder of GICs rolled monthly). Posted rates are "
            "typically below the promotional or online-bank rates savers can actually get."
        ),
        report={"coverage": (start, end), "earliest_rate": weekly[0]},
    )


def build_ca_tsx_tr() -> SeriesOutput:
    xic = fetch_xic()
    month_end = drop_incomplete_months(month_end_levels(xic.index_level))
    first_xic = min(month_end)  # 2001-02 (inception 2001-02-16 = 100)

    _, close = fetch_vector(TSX_CLOSE_VECTOR)
    _, dividend_yield = fetch_vector(TSX_YIELD_VECTOR)

    # Backfill before XIC existed: Shiller-style total return from StatCan month-end closes
    # and the composite dividend yield, TR[m] = TR[m-1] * P[m]/P[m-1] * (1 + y[m]/1200).
    statcan_months = sorted(set(close) & set(dividend_yield))
    backfill = {statcan_months[0]: 1.0}
    for previous, month in zip(statcan_months, statcan_months[1:]):
        if month_index(month) - month_index(previous) != 1:
            raise SourceError(f"StatCan TSX gap between {previous} and {month}")
        backfill[month] = backfill[previous] * close[month] / close[previous] * (1 + dividend_yield[month] / 1200)

    # Validate the backfill method where both exist (2001-2016): calendar-year returns.
    rows = []
    for year in range(int(first_xic[:4]) + 1, 2100):
        a, b = annual_return(backfill, year), annual_return(month_end, year)
        if a is None or b is None:
            continue
        rows.append({"year": year, "statcan_backfill": a, "xic_index": b, "diff": a - b})
    TABLES["TSX: StatCan close+yield method vs S&P/TSX Capped Composite TR (overlap years)"] = rows
    worst = max(abs(r["diff"]) for r in rows)
    check(
        "ca/tsx-tr",
        "StatCan close+yield method matches the official TR index on the overlap",
        worst < 0.0025,
        f"{len(rows)} overlap years {rows[0]['year']}..{rows[-1]['year']}, max abs diff {worst * 100:.2f}pp "
        "(tolerance 0.25pp)",
    )

    # Chain-link: keep the XIC-published levels unchanged from first_xic on, and scale the
    # backfill so it meets them in first_xic.
    scale = month_end[first_xic] / backfill[first_xic]
    values = {m: v * scale for m, v in backfill.items() if m < first_xic}
    values.update(month_end)

    start, end = coverage(values)
    return SeriesOutput(
        id="ca/tsx-tr",
        name="S&P/TSX Composite total return index (Capped Composite from 2001), month-end",
        unit="Index, 100 = 2001-02-16 (iShares XIC inception)",
        frequency="monthly",
        currency="CAD",
        values=values,
        source=(
            f"{first_xic} onward: S&P/TSX Capped Composite Index (total return) levels published in "
            "BlackRock Canada's iShares XIC fund data workbook; before that: reconstructed from "
            f"Statistics Canada Table 10-10-0125-01 (v{TSX_CLOSE_VECTOR} close, v{TSX_YIELD_VECTOR} dividend yield)"
        ),
        sourceUrl=XIC_PAGE,
        retrievedAt=latest_retrieved("ishares_XIC_fund.xml"),
        notes=(
            "No official free monthly S&P/TSX Composite total-return series exists, so this is "
            "assembled from two sources and every value is a MONTH-END level (not a monthly average, "
            "unlike the S&P 500 series). "
            f"(1) {first_xic}..{end}: the benchmark 'Index Level' column of the iShares XIC workbook, "
            "i.e. the S&P/TSX Capped Composite TOTAL RETURN index (10% single-issuer cap; its yearly "
            "returns match published S&P/TSX Composite TR figures, e.g. 2008 -33.0%, 2025 +31.7%), "
            "taken on the last trading day of each month, values unchanged. "
            f"(2) {start}..{add_months(first_xic, -1)}: StatCan month-end Composite closes plus the "
            "TSX composite dividend yield, TR[m] = TR[m-1] * P[m]/P[m-1] * (1 + yield[m]/1200), scaled "
            f"to meet (1) in {first_xic}; this method agrees with the official index within "
            f"{worst * 100:.2f}pp per year over {rows[0]['year']}-{rows[-1]['year']}. "
            "Rejected alternatives: XIC fund NAV (net of fees, only from 2001), Yahoo Finance adjusted "
            "prices (unofficial API, terms forbid redistribution), and taxtips.ca annual returns "
            "interpolated monthly (would invent the path inside each year). "
            "LICENSE: S&P/TSX index values are the property of S&P Dow Jones Indices LLC / TSX Inc. "
            "We use the levels BlackRock publishes for free on its website for a non-commercial "
            "educational comparison; confirm licensing before commercial use or republishing the raw "
            "series. The StatCan part is under the Statistics Canada Open Licence."
        ),
        report={
            "coverage": (start, end),
            "xic_from": first_xic,
            "link_scale": scale,
            "workbook_as_of": xic.as_of,
        },
    )


def build_ca_house() -> SeriesOutput:
    values = drop_incomplete_months(fetch_bis_canada())
    fred = fetch_fred("QCAN628BIS")
    overlap = sorted(set(values) & set(fred))
    worst = max(abs(values[m] - fred[m]) for m in overlap)
    check(
        "ca/house",
        "BIS original equals FRED mirror QCAN628BIS",
        worst < 0.001 and len(overlap) >= len(values) - 2,
        f"{len(overlap)} quarters compared, max abs diff {worst:.4f} index points (tolerance 0.001)",
    )
    start, end = coverage(values)
    return SeriesOutput(
        id="ca/house",
        name="Canada residential property prices, nominal (BIS selected series)",
        unit="Index 2010=100",
        frequency="quarterly",
        currency="CAD",
        values=values,
        source="Bank for International Settlements, Residential property prices (WS_SPP, Q.CA.N.628)",
        sourceUrl=BIS_PAGE + "/BIS%2CWS_SPP%2C1.0/Q.CA.N.628",
        retrievedAt=latest_retrieved("bis_WS_SPP_Q.CA.N.628.csv"),
        notes=(
            "Quarterly, keyed by the first month of each quarter (Q1 = YYYY-01); the engine "
            "interpolates geometrically between quarters and never extrapolates past the last one. "
            "Nominal, price only (no rent, costs or taxes). The BIS compiles its 'selected' series from "
            "national sources and splices older and newer sources into one long history; see the BIS "
            "residential property price documentation for the Canadian components. "
            "FRED's copy is series QCAN628BIS (the ID 'QCANN628BIS' does not exist); identical values. "
            f"Downloaded from the BIS SDMX API: {BIS_URL}"
        ),
        report={"coverage": (start, end)},
    )


def build_fx_cad_per_usd() -> SeriesOutput:
    values = drop_incomplete_months(fetch_fred("EXCAUS"))

    _, boc_monthly = fetch_observations("FXMUSDCAD")
    boc = {d[:7]: v for d, v in boc_monthly}
    overlap = sorted(set(boc) & set(values))
    worst = max(abs(values[m] / boc[m] - 1) for m in overlap)
    check(
        "fx/cad-per-usd",
        "FRED (Fed noon NY rates) vs Bank of Canada monthly average FXMUSDCAD",
        worst < 0.004,
        f"{len(overlap)} months {overlap[0]}..{overlap[-1]}, max relative diff {worst * 100:.3f}% (tolerance 0.4%)",
    )

    _, boc_annual = fetch_observations("FXAUSDCAD")
    rows = []
    for d, v in boc_annual:
        year = int(d[:4])
        months = [values.get(f"{year}-{mm:02d}") for mm in range(1, 13)]
        if None in months:
            continue
        ours = statistics.mean(months)  # type: ignore[arg-type]
        rows.append({"year": year, "ours_mean_of_months": ours, "boc_annual": v, "diff": ours - v})
    TABLES["CAD per USD: mean of FRED monthly averages vs Bank of Canada annual average"] = rows
    worst_annual = max(abs(r["diff"]) for r in rows)
    check(
        "fx/cad-per-usd",
        "annual means vs Bank of Canada annual averages (FXAUSDCAD)",
        worst_annual < 0.002,
        f"{len(rows)} years {rows[0]['year']}..{rows[-1]['year']}, max abs diff {worst_annual:.4f} CAD (tolerance 0.002)",
    )

    start, end = coverage(values)
    return SeriesOutput(
        id="fx/cad-per-usd",
        name="Canadian dollars per 1 US dollar, monthly average",
        unit="CAD per USD",
        frequency="monthly",
        currency="CAD",
        values=values,
        source="Board of Governors of the Federal Reserve System (H.10) via FRED (series EXCAUS)",
        sourceUrl=FRED_PAGE.format(series_id="EXCAUS"),
        retrievedAt=latest_retrieved(fred_raw("EXCAUS")),
        notes=(
            "Monthly average of daily noon buying rates in New York, in Canadian dollars per US "
            "dollar (the engine's 'units of currency per 1 USD' convention). 'currency' is CAD "
            "because each level is the price of one US dollar in CAD. Cross-checked against the "
            "Bank of Canada's own monthly average (FXMUSDCAD)."
        ),
        report={"coverage": (start, end)},
    )


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

METRO_INDEX = common.REPO_DIR / "src" / "data" / "us-metros.ts"


def write_metro_index(metros: list[SeriesOutput]) -> Path:
    """The app's list of US cities and a lazy loader per city.

    Each city's series is its own JSON file, imported on demand, so the 100 cities don't
    add to the page's JavaScript until someone picks one.
    """
    rows = sorted(
        (
            (o.id.rsplit("/", 1)[1], o.report["metro_name"], o.report["short_name"], *o.report["coverage"])
            for o in metros
        ),
        key=lambda row: row[2],
    )
    lines = [
        "// Generated by data-pipeline/build_series.py from FHFA's metro list. Do not edit by hand:",
        "// re-run the pipeline (see data-pipeline/README.md).",
        'import type { SeriesFile } from "./series";',
        "",
        "export interface UsMetro {",
        "  /** Census CBSA code, also the URL value and the series file name. */",
        "  id: string;",
        "  /** FHFA's official name, e.g. \"Seattle-Bellevue-Kent, WA (MSAD)\". */",
        "  name: string;",
        "  /** First city and state, e.g. \"Seattle, WA\". */",
        "  short: string;",
        "  /** First and last month with data (quarterly, so the last is the start of the last quarter). */",
        "  first: string;",
        "  last: string;",
        "}",
        "",
        "/** The 100 largest US metro areas FHFA publishes, sorted by short name. */",
        "export const US_METROS: readonly UsMetro[] = [",
        *(
            f"  {{ id: {json.dumps(i)}, name: {json.dumps(n)}, short: {json.dumps(sh)}, "
            f"first: {json.dumps(a)}, last: {json.dumps(b)} }},"
            for i, n, sh, a, b in rows
        ),
        "];",
        "",
        "export const US_METRO_LOADERS: Record<string, () => Promise<{ default: SeriesFile }>> = {",
        *(f'  {json.dumps(i)}: () => import("./series/us/metro/{i}.json"),' for i, *_ in rows),
        "};",
        "",
    ]
    METRO_INDEX.write_text("\n".join(lines))
    return METRO_INDEX


def write_reports(outputs: list[SeriesOutput], started: str) -> None:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(common.MANIFEST_PATH.read_text())
    payload = {
        "builtAt": started,
        "checks": [c.__dict__ for c in CHECKS],
        "series": {
            o.id: {
                "start": o.report["coverage"][0],
                "end": o.report["coverage"][1],
                "count": len(o.values),
                "source": o.source,
                "retrievedAt": o.retrievedAt,
            }
            for o in outputs
        },
        "rawFiles": manifest,
        "tables": TABLES,
    }
    (REPORTS_DIR / "crosscheck.json").write_text(json.dumps(payload, indent=2, default=str) + "\n")

    lines = [
        "# Data pipeline build report",
        "",
        f"Built {started} by `build_series.py`. Generated file: do not edit by hand.",
        "",
        "## Series",
        "",
        "| id | start | end | points | source |",
        "|---|---|---|---|---|",
    ]
    for o in outputs:
        s, e = o.report["coverage"]
        lines.append(f"| `{o.id}` | {s} | {e} | {len(o.values)} | {o.source} |")
    lines += ["", "## Cross-checks", "", "| series | check | result | detail |", "|---|---|---|---|"]
    for c in CHECKS:
        lines.append(f"| `{c.series}` | {c.name} | {'PASS' if c.passed else '**FAIL**'} | {c.detail} |")
    lines += ["", "## Raw files", "", "| file | retrieved | sha256 | url |", "|---|---|---|---|"]
    for name, info in sorted(manifest.items()):
        lines.append(f"| {name} | {info['retrievedAt']} | `{info['sha256'][:16]}…` | {info['url']} |")
    for title, rows in TABLES.items():
        lines += ["", f"## {title}", ""]
        if not rows:
            lines.append("_No rows (everything matched)._")
            continue
        keys = list(rows[0])
        lines.append("| " + " | ".join(keys) + " |")
        lines.append("|" + "---|" * len(keys))
        for row in rows:
            cells = []
            for k in keys:
                v = row[k]
                if isinstance(v, float) and k not in ("ours_mean_of_months", "boc_annual", "shiller", "fred"):
                    cells.append(f"{v * 100:+.2f}%" if k == "diff" else f"{v * 100:.2f}%")
                else:
                    cells.append(f"{v:.4f}" if isinstance(v, float) else str(v))
            lines.append("| " + " | ".join(cells) + " |")
    (REPORTS_DIR / "build-report.md").write_text("\n".join(lines) + "\n")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--offline", action="store_true", help="rebuild from cached raw/ files")
    parser.add_argument("--force", action="store_true", help="write series even if a cross-check fails")
    args = parser.parse_args()
    common.OFFLINE = args.offline
    started = now_iso()

    damodaran = fetch_damodaran()
    fhfa = fetch_master()
    us_cpi = build_us_cpi()
    outputs = [
        us_cpi,
        build_us_sp500_tr(damodaran, us_cpi.values),
        build_us_tbill(damodaran),
        build_us_house(fhfa),
        build_us_gold(damodaran),
        build_ca_cpi(),
        build_ca_gic(),
        build_ca_tsx_tr(),
        build_ca_house(),
        build_fx_cad_per_usd(),
    ]
    metros = build_us_metros(fhfa)
    outputs += metros
    write_reports(outputs, started)

    failed = [c for c in CHECKS if not c.passed]
    for c in CHECKS:
        print(f"[{'PASS' if c.passed else 'FAIL'}] {c.series}: {c.name} - {c.detail}")
    if failed and not args.force:
        print(f"\n{len(failed)} cross-check(s) failed; series files NOT written. See reports/build-report.md.")
        return 1
    for o in outputs:
        path = write_series(o)
        s, e = o.report["coverage"]
        print(f"wrote {path.relative_to(common.REPO_DIR)}  {s}..{e}  ({len(o.values)} points)")
    print(f"wrote {write_metro_index(metros).relative_to(common.REPO_DIR)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
