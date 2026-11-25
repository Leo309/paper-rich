"""FHFA House Price Index (purchase-only), straight from fhfa.gov.

FHFA data is U.S. government work in the public domain. FHFA asks every product that uses
it to show: "This product uses FHFA data but is neither endorsed nor certified by FHFA."

Two files:
  * hpi_master.csv: every FHFA index. We read the monthly purchase-only index for the US
    (from Jan 1991) and, for cross-checking, the quarterly purchase-only metro rows.
  * hpi_po_metro.txt: quarterly purchase-only index for the 100 largest metro areas
    (metropolitan statistical areas, or metropolitan divisions "(MSAD)" for the biggest
    ones), from 1991 Q1. This is what the app uses for cities.

All levels are NOT seasonally adjusted, like the other series. Quarterly values are keyed
by the first month of the quarter (Q1 = YYYY-01), as FRED and the engine do.
"""

from __future__ import annotations

import csv
import io
import re
from dataclasses import dataclass

from common import SourceError, download, looks_like, month_key

MASTER_URL = "https://www.fhfa.gov/hpi/download/monthly/hpi_master.csv"
METRO_URL = "https://www.fhfa.gov/hpi/download/quarterly_datasets/hpi_po_metro.txt"
PAGE_URL = "https://www.fhfa.gov/data/hpi/datasets"
MASTER_RAW = "fhfa_hpi_master.csv"
METRO_RAW = "fhfa_hpi_po_metro.txt"

METRO_HEADER = ["cbsa", "metro_name", "yr", "qtr", "index_nsa", "index_sa"]


@dataclass
class Metro:
    cbsa: str
    name: str  # FHFA's official name, e.g. "Seattle-Bellevue-Kent, WA (MSAD)"
    values: dict[str, float]


@dataclass
class Master:
    us_monthly: dict[str, float]
    metro_quarterly: dict[str, dict[str, float]]  # cbsa -> values


def _quarter_key(year: str, quarter: str) -> str:
    q = int(quarter)
    if not 1 <= q <= 4:
        raise SourceError(f"FHFA: bad quarter {quarter}")
    return month_key(int(year), (q - 1) * 3 + 1)


def parse_metro_file(content: bytes) -> dict[str, Metro]:
    reader = csv.reader(io.StringIO(content.decode("utf-8-sig")), delimiter="\t")
    header = next(reader)
    if header != METRO_HEADER:
        raise SourceError(f"FHFA metro file: unexpected header {header}")
    metros: dict[str, Metro] = {}
    for row in reader:
        if not row:
            continue
        cbsa, name, year, quarter, nsa, _sa = row
        metro = metros.setdefault(cbsa, Metro(cbsa, name, {}))
        if metro.name != name:
            raise SourceError(f"FHFA metro {cbsa}: two names, {metro.name!r} and {name!r}")
        if nsa in ("", "."):
            continue
        metro.values[_quarter_key(year, quarter)] = float(nsa)
    return metros


def parse_master(content: bytes) -> Master:
    us: dict[str, float] = {}
    metros: dict[str, dict[str, float]] = {}
    for row in csv.DictReader(io.StringIO(content.decode("utf-8-sig"))):
        if row["hpi_type"] != "traditional" or row["hpi_flavor"] != "purchase-only" or row["index_nsa"] in ("", "."):
            continue
        if row["frequency"] == "monthly" and row["place_id"] == "USA":
            us[month_key(int(row["yr"]), int(row["period"]))] = float(row["index_nsa"])
        elif row["frequency"] == "quarterly" and row["level"] == "MSA":
            metros.setdefault(row["place_id"], {})[_quarter_key(row["yr"], row["period"])] = float(row["index_nsa"])
    return Master(us, metros)


def fetch_master() -> Master:
    master = parse_master(download(MASTER_RAW, MASTER_URL, validate=looks_like(b"hpi_type,")))
    if len(master.us_monthly) < 300:
        raise SourceError(f"FHFA master: only {len(master.us_monthly)} US monthly values")
    return master


def fetch_metros() -> dict[str, Metro]:
    metros = parse_metro_file(download(METRO_RAW, METRO_URL, validate=looks_like(b"cbsa\t")))
    if len(metros) < 90:
        raise SourceError(f"FHFA metro file: only {len(metros)} metros")
    return metros


def short_name(official: str) -> str:
    """"Seattle-Bellevue-Kent, WA (MSAD)" -> "Seattle, WA": the first city and first state.

    FHFA separates the principal cities with "-" (and "--" inside a city's own name, as
    in "Nashville-Davidson--Murfreesboro--Franklin"), so the first city is everything
    before the first hyphen; "Louisville/Jefferson County" keeps the part before "/".
    """
    name = re.sub(r"\s*\(MSAD\)$", "", official)
    cities, _, states = name.rpartition(", ")
    if not cities or not states:
        raise SourceError(f"FHFA: cannot split metro name {official!r}")
    city = cities.split("-")[0].split("/")[0].strip()
    return f"{city}, {states.split('-')[0]}"
