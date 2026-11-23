"""World Bank Commodity Price Data ("Pink Sheet"), monthly gold price.

The workbook URL changes with each annual re-publication, so we read the current link
from the Commodity Markets page. Gold is "Gold (UK), 99.5% fine, London afternoon
fixing, average of daily rates" in nominal US$ per troy ounce. License: CC BY 4.0.
"""

from __future__ import annotations

import io
import re

import pandas as pd

from common import SourceError, download, is_excel, looks_like, month_key

PAGE_URL = "https://www.worldbank.org/en/research/commodity-markets"
LINK_RE = re.compile(r'https://thedocs\.worldbank\.org/[^"\s]*CMO-Historical-Data-Monthly\.xlsx')
PERIOD_RE = re.compile(r"^(\d{4})M(\d{2})$")


def find_download_url() -> str:
    page = download("worldbank_commodity_markets.html", PAGE_URL, validate=looks_like(b"<")).decode(
        "utf-8", "replace"
    )
    match = LINK_RE.search(page)
    if not match:
        raise SourceError("World Bank: CMO-Historical-Data-Monthly.xlsx link not found")
    return match.group(0)


def fetch_gold() -> tuple[str, str, dict[str, float]]:
    """Return (download URL, 'Updated on ...' line, {"YYYY-MM": US$/troy oz})."""
    url = find_download_url()
    content = download("worldbank_CMO-Historical-Data-Monthly.xlsx", url, validate=is_excel)
    sheet = pd.read_excel(io.BytesIO(content), sheet_name="Monthly Prices", header=None, engine="calamine")

    updated = next(
        (str(v) for v in sheet.iloc[:6, 0].tolist() if isinstance(v, str) and v.startswith("Updated")), ""
    )
    header_row = next(i for i in range(10) if "Gold" in [str(v).strip() for v in sheet.iloc[i].tolist()])
    col = [str(v).strip() for v in sheet.iloc[header_row].tolist()].index("Gold")
    unit = str(sheet.iat[header_row + 1, col]).strip()
    if unit != "($/troy oz)":
        raise SourceError(f"World Bank: unexpected gold unit {unit!r}")

    values: dict[str, float] = {}
    for row in range(header_row + 2, len(sheet)):
        period = str(sheet.iat[row, 0]).strip()
        match = PERIOD_RE.match(period)
        if not match:
            continue
        value = sheet.iat[row, col]
        # Missing observations are written as "…".
        if isinstance(value, (int, float)) and not pd.isna(value):
            values[month_key(int(match.group(1)), int(match.group(2)))] = float(value)
    if len(values) < 600:
        raise SourceError(f"World Bank: only {len(values)} gold observations")
    return url, updated, values
