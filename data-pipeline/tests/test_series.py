"""Validation of the generated series in src/data/series/.

These tests read only the committed JSON files (no network), so they are fast and
deterministic. They check structure (shape, gaps, positivity), consistency with the
app's config (src/data/markets.ts), and spot checks against figures published by
independent sources. Each spot check states its tolerance and why it is that wide.
"""

from __future__ import annotations

import json
import math
import re
import statistics
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
SERIES_DIR = REPO / "src" / "data" / "series"
MARKETS_TS = REPO / "src" / "data" / "markets.ts"

EXPECTED_KEYS = {
    "id",
    "name",
    "unit",
    "frequency",
    "currency",
    "values",
    "source",
    "sourceUrl",
    "retrievedAt",
    "notes",
}
MONTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def month_index(key: str) -> int:
    return int(key[:4]) * 12 + int(key[5:7]) - 1


def load_all() -> dict[str, dict]:
    series = {}
    for path in sorted(SERIES_DIR.rglob("*.json")):
        payload = json.loads(path.read_text())
        series[path.relative_to(SERIES_DIR).with_suffix("").as_posix()] = payload
    return series


ALL = load_all()
# Every generated file gets the structural tests; city series are loaded on demand by
# src/data/us-metros.ts instead of being listed in markets.ts.
ALL_IDS = sorted(ALL)
METRO_IDS = [i for i in ALL_IDS if i.startswith("us/metro/")]
IDS = [i for i in ALL_IDS if i not in METRO_IDS]
METROS_TS = REPO / "src" / "data" / "us-metros.ts"


def values(series_id: str) -> dict[str, float]:
    return ALL[series_id]["values"]


def dec_to_dec(series_id: str, year: int) -> float:
    """Calendar-year change from December of year-1 to December of year (as a fraction)."""
    v = values(series_id)
    return v[f"{year}-12"] / v[f"{year - 1}-12"] - 1


def annual_mean(series_id: str, year: int) -> float:
    v = values(series_id)
    return statistics.mean(v[f"{year}-{m:02d}"] for m in range(1, 13))


# ---------------------------------------------------------------------------
# Structure
# ---------------------------------------------------------------------------


def test_all_ten_series_exist():
    assert len(IDS) == 10, IDS


@pytest.mark.parametrize("series_id", ALL_IDS)
def test_shape(series_id):
    payload = ALL[series_id]
    assert set(payload) == EXPECTED_KEYS
    assert payload["id"] == series_id, "id must match the file path"
    assert payload["frequency"] in ("monthly", "quarterly")
    assert payload["currency"] in ("USD", "CAD", None)
    assert payload["sourceUrl"].startswith("https://")
    assert re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$", payload["retrievedAt"])
    for field in ("name", "unit", "source", "notes"):
        assert payload[field].strip(), f"{field} must not be empty"
    assert all(MONTH_RE.match(k) for k in payload["values"])


@pytest.mark.parametrize("series_id", ALL_IDS)
def test_no_gaps(series_id):
    payload = ALL[series_id]
    months = sorted(payload["values"])
    step = 3 if payload["frequency"] == "quarterly" else 1
    if step == 3:
        # Quarterly series are keyed by the first month of each quarter.
        assert {m[5:7] for m in months} <= {"01", "04", "07", "10"}
    gaps = [(a, b) for a, b in zip(months, months[1:]) if month_index(b) - month_index(a) != step]
    assert not gaps, f"gaps: {gaps[:5]}"


@pytest.mark.parametrize("series_id", ALL_IDS)
def test_levels_positive_and_finite(series_id):
    bad = {k: v for k, v in values(series_id).items() if not (isinstance(v, (int, float)) and math.isfinite(v) and v > 0)}
    assert not bad, f"zero, negative or non-finite levels: {list(bad.items())[:5]}"


@pytest.mark.parametrize("series_id", ["us/tbill-3m", "ca/gic-1y"])
def test_rate_indexes_start_at_one(series_id):
    v = values(series_id)
    assert v[min(v)] == 1.0


# Publication lags: how far behind the retrieval month the latest value may be.
MAX_LAG_MONTHS = {
    "us/house": 3,  # FHFA monthly, published ~2 months after the reference month
    "ca/house": 9,  # BIS quarterly, ~1-2 quarters behind
}


@pytest.mark.parametrize("series_id", ALL_IDS)
def test_series_are_current(series_id):
    """Guards against silently stale sources (Yale's copy of Shiller's file froze in 2023)."""
    payload = ALL[series_id]
    latest = max(payload["values"])
    retrieved = payload["retrievedAt"][:7]
    lag = month_index(retrieved) - month_index(latest)
    # FHFA metro quarters are keyed by their first month and published ~2 months after the quarter ends.
    max_lag = 6 if series_id in METRO_IDS else MAX_LAG_MONTHS.get(series_id, 2)
    assert 0 < lag <= max_lag, f"latest {latest}, retrieved {retrieved}"


# ---------------------------------------------------------------------------
# Consistency with src/data/markets.ts
# ---------------------------------------------------------------------------


def parse_markets_ts() -> dict:
    if not MARKETS_TS.exists():
        pytest.fail(f"{MARKETS_TS} not found: this branch must sit on top of the engine branch")
    text = MARKETS_TS.read_text()
    fx_block = re.search(r"FX_SERIES_IDS[^=]*=\s*{(.*?)}", text, re.S)
    assert fx_block, "FX_SERIES_IDS not found in markets.ts"
    fx = dict(re.findall(r'(\w+):\s*"([^"]+)"', fx_block.group(1)))

    markets = {}
    for name, body in re.findall(r"\n  (\w+): {\n(.*?)\n  },", text, re.S):
        currency = re.search(r'currency:\s*"(\w+)"', body)
        if not currency:
            continue
        markets[name] = {
            "currency": currency.group(1),
            "cpi": re.search(r'cpiSeriesId:\s*"([^"]+)"', body).group(1),
            "baselines": re.findall(r'seriesId:\s*"([^"]+)"', body.replace("cpiSeriesId", "")),
        }
    assert set(markets) == {"us", "ca"}, f"parsed markets: {list(markets)}"
    return {"fx": fx, "markets": markets}


def referenced_ids(config: dict) -> set[str]:
    ids = set(config["fx"].values())
    for market in config["markets"].values():
        ids.add(market["cpi"])
        ids.update(market["baselines"])
    return ids


def test_every_series_in_markets_ts_has_a_file_and_vice_versa():
    config = parse_markets_ts()
    assert referenced_ids(config) == set(IDS)


def test_currencies_match_markets_ts():
    config = parse_markets_ts()
    markets, fx = config["markets"], config["fx"]
    for market in markets.values():
        assert ALL[market["cpi"]]["currency"] is None, f"{market['cpi']}: CPI is unitless"
    for currency, series_id in fx.items():
        # "units of <currency> per 1 USD": each level is a price in that currency.
        assert ALL[series_id]["currency"] == currency
    for name, market in markets.items():
        for series_id in market["baselines"]:
            prefix = series_id.split("/")[0]
            # A series belongs to the market its id starts with ("us/..." -> USD).
            assert ALL[series_id]["currency"] == markets[prefix]["currency"], series_id
            # A baseline priced in a foreign currency needs an FX series to convert.
            if ALL[series_id]["currency"] != market["currency"]:
                non_usd = {c for c in (ALL[series_id]["currency"], market["currency"]) if c != "USD"}
                assert non_usd <= set(fx), f"{name}: no FX series to convert {series_id}"


# ---------------------------------------------------------------------------
# Spot checks against independently published figures
# ---------------------------------------------------------------------------

# Rounded published percentages are within ±0.05pp of the true value; 1e-6 absorbs float noise.
ROUNDING_TO_0_1 = 0.0005 + 1e-6


# U.S. CPI-U, December-to-December % change, BLS CPI news releases (each January).
@pytest.mark.parametrize("year, published", [(2008, 0.001), (2021, 0.070), (2022, 0.065), (2023, 0.034), (2024, 0.029)])
def test_us_cpi_december_changes_match_bls(year, published):
    assert dec_to_dec("us/cpi", year) == pytest.approx(published, abs=ROUNDING_TO_0_1)


# BLS annual average CPI-U (1982-84=100), published to 3 decimals.
@pytest.mark.parametrize("year, published", [(2022, 292.655), (2023, 304.702), (2024, 313.689)])
def test_us_cpi_annual_averages_match_bls(year, published):
    assert annual_mean("us/cpi", year) == pytest.approx(published, abs=0.0006)


def test_us_cpi_base_period_averages_100():
    v = values("us/cpi")
    base = statistics.mean(v[f"{y}-{m:02d}"] for y in (1982, 1983, 1984) for m in range(1, 13))
    assert base == pytest.approx(100, abs=0.01)


def test_us_cpi_october_2025_is_disclosed_as_estimated():
    # BLS never published October 2025 (government shutdown); we interpolate and must say so.
    v = values("us/cpi")
    assert v["2025-09"] == 324.8 and v["2025-11"] == 324.122
    assert v["2025-10"] == pytest.approx(math.sqrt(324.8 * 324.122), rel=1e-9)
    assert "2025-10 is NOT an official value" in ALL["us/cpi"]["notes"]


# Statistics Canada, The Daily, December CPI releases: 12-month change in December.
@pytest.mark.parametrize(
    "year, published", [(2021, 0.048), (2022, 0.063), (2023, 0.034), (2024, 0.018), (2025, 0.024)]
)
def test_ca_cpi_december_changes_match_statcan(year, published):
    assert dec_to_dec("ca/cpi", year) == pytest.approx(published, abs=ROUNDING_TO_0_1)


def test_ca_cpi_levels_match_published():
    v = values("ca/cpi")
    assert v["2025-12"] == 165.0  # December 2025 CPI, 2002=100 (StatCan; quoted by TaxTips.ca)
    base = statistics.mean(v[f"2002-{m:02d}"] for m in range(1, 13))
    assert base == pytest.approx(100, abs=0.05)  # 2002=100, levels rounded to 0.1


# S&P 500 total return. Official calendar-year returns (S&P Dow Jones Indices; also
# Damodaran's histretSP.xls) are year-end close to year-end close. Our levels are
# Shiller's MONTHLY AVERAGES, so a single year can differ by several points (2024:
# December-average to December-average +30.0% vs +25.0% year-end). Tolerance ±6pp per
# year: it still catches gross errors such as the old app's 2024 = 10% (-15pp).
@pytest.mark.parametrize(
    "year, published", [(2008, -0.370), (2013, 0.324), (2019, 0.315), (2022, -0.181), (2024, 0.250), (2025, 0.179)]
)
def test_sp500_calendar_years_near_official(year, published):
    assert dec_to_dec("us/sp500-tr", year) == pytest.approx(published, abs=0.06)


# Multi-year annualised returns, where the monthly-average timing washes out.
# Published: Damodaran, histretSP.xls (Jan 2026), geometric averages.
# Tolerance: endpoint timing (~3% at each end, spread over N years) plus, for 1928+,
# pre-1957 index-construction differences (Cowles/S&P Composite vs S&P 90): see README.
@pytest.mark.parametrize(
    "first, last, published, tolerance",
    [(1928, 2025, 0.100177, 0.0025), (1976, 2025, 0.119238, 0.0025), (2016, 2025, 0.146785, 0.006)],
)
def test_sp500_long_run_matches_damodaran(first, last, published, tolerance):
    v = values("us/sp500-tr")
    ours = (v[f"{last}-12"] / v[f"{first - 1}-12"]) ** (1 / (last - first + 1)) - 1
    assert ours == pytest.approx(published, abs=tolerance)


# S&P/TSX Composite total return. Our levels are MONTH-END, so calendar years match
# published figures closely. Sources: TaxTips.ca (to Dec 31, 2025) and RBC Wealth
# Management (Jan 2026): 2023 +11.8%, 2024 +21.6% (others quote 21.7%), 2025 +31.7%.
# Tolerance ±0.1pp: rounding (0.05) plus Capped vs standard Composite (~0.05).
@pytest.mark.parametrize("year, published", [(2023, 0.118), (2024, 0.216), (2025, 0.317)])
def test_tsx_calendar_years_match_published(year, published):
    assert dec_to_dec("ca/tsx-tr", year) == pytest.approx(published, abs=0.001)


# TaxTips.ca: value at Dec 31, 2025 of $1,000 invested at the start of the period.
# 5-20 years: TaxTips takes recent years from the Financial Times, about 0.8% below the
# S&P levels we use over these windows -> ±1.5%. 46 and 50 years: these reach into our
# pre-2001 reconstruction (StatCan close + dividend yield, ~0.1pp/yr below the official
# index where both exist) -> ±4%.
@pytest.mark.parametrize(
    "start_year, published_value, rel_tolerance",
    [(2020, 2091, 0.015), (2015, 3267, 0.015), (2005, 5023, 0.015), (1979, 64309, 0.04), (1975, 148407, 0.04)],
)
def test_tsx_long_run_matches_taxtips(start_year, published_value, rel_tolerance):
    v = values("ca/tsx-tr")
    ours = 1000 * v["2025-12"] / v[f"{start_year}-12"]
    assert ours == pytest.approx(published_value, rel=rel_tolerance)


def test_tsx_index_keeps_ishares_levels_from_inception():
    # The 2001+ part is BlackRock's published index level, unchanged (100 = 2001-02-16).
    v = values("ca/tsx-tr")
    assert 90 < v["2001-02"] < 100


# Gold. World Gold Council / LBMA annual average LBMA Gold Price (PM), US$/oz.
# Ours = mean of the World Bank's monthly averages, which weights months equally rather
# than trading days -> ±0.3%.
@pytest.mark.parametrize("year, published", [(2023, 1940.54), (2024, 2386.20)])
def test_gold_annual_average_matches_lbma(year, published):
    assert annual_mean("us/gold-usd", year) == pytest.approx(published, rel=0.003)


# 3-month T-bills vs Damodaran's annual T-bill returns. We convert the discount rate to an
# investment yield and compound monthly; Damodaran averages the discount rate. In years
# without big rate moves that differs by < 0.25pp.
@pytest.mark.parametrize("year, published", [(2019, 0.0211), (2023, 0.0528), (2024, 0.0518), (2025, 0.0421)])
def test_tbill_calm_years_near_damodaran(year, published):
    assert dec_to_dec("us/tbill-3m", year) == pytest.approx(published, abs=0.0025)


def test_tbill_long_run_slightly_above_discount_rate_average():
    # 1935-2025 compound: Damodaran 3.46%/yr; ours must be higher (investment yield > discount
    # yield) but by less than 0.3pp/yr.
    v = values("us/tbill-3m")
    ours = (v["2025-12"] / v["1934-12"]) ** (1 / 91) - 1
    assert 0 < ours - 0.03463 < 0.003


def test_fhfa_us_base_is_january_1991():
    assert values("us/house")["1991-01"] == 100.0


@pytest.mark.parametrize("series_id", METRO_IDS)
def test_fhfa_metros_start_at_100_in_1991_q1(series_id):
    v = values(series_id)
    assert min(v) == "1991-01" and v["1991-01"] == 100.0


def test_metro_index_lists_exactly_the_metro_files():
    listed = re.findall(r'\{ id: "(\d+)"', METROS_TS.read_text())
    loaders = re.findall(r'"(\d+)": \(\) => import\("\./series/us/metro/(\d+)\.json"\)', METROS_TS.read_text())
    files = sorted(i.rsplit("/", 1)[1] for i in METRO_IDS)
    assert len(files) == 100
    assert sorted(listed) == files
    assert all(a == b for a, b in loaders) and sorted(a for a, _ in loaders) == files


def test_metros_are_usd_quarterly():
    for series_id in METRO_IDS:
        assert ALL[series_id]["currency"] == "USD" and ALL[series_id]["frequency"] == "quarterly", series_id


def test_bis_canada_base_year_averages_100():
    v = values("ca/house")
    assert statistics.mean(v[f"2010-{m}"] for m in ("01", "04", "07", "10")) == pytest.approx(100, abs=0.01)


# Bank of Canada annual average exchange rates (USD/CAD), Valet series FXAUSDCAD.
# Ours = mean of the Fed's monthly averages; the two central banks' daily fixes differ
# slightly -> ±0.002 CAD.
@pytest.mark.parametrize("year, published", [(2022, 1.3013), (2023, 1.3497), (2024, 1.3698), (2025, 1.3978)])
def test_fx_annual_average_matches_bank_of_canada(year, published):
    assert annual_mean("fx/cad-per-usd", year) == pytest.approx(published, abs=0.002)


# 1-year GIC: the index must encode the Bank of Canada's published posted rates exactly
# (values from the discontinued monthly series V122524).
@pytest.mark.parametrize(
    "month, posted_pct", [("1980-11", 12.25), ("1981-08", 19.25), ("2000-01", 4.48), ("2008-12", 1.08), ("2019-09", 1.35)]
)
def test_gic_index_encodes_posted_rates(month, posted_pct):
    v = values("ca/gic-1y")
    months = sorted(v)
    following = months[months.index(month) + 1]
    implied = (v[following] / v[month]) ** 12 - 1
    assert implied * 100 == pytest.approx(posted_pct, abs=1e-6)


def test_gic_coverage_starts_with_first_published_rate():
    assert min(values("ca/gic-1y")) == "1980-11"
