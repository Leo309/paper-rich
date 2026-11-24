"""BlackRock Canada iShares XIC fund data workbook.

XIC (iShares Core S&P/TSX Capped Composite Index ETF) publishes a fund data workbook
whose "Historical" sheet lists, for every trading day since inception (2001-02-16):
  Index Level    the fund's benchmark, the S&P/TSX Capped Composite *Total Return*
                 index, rebased to 100 at inception
  NAV per Share  the fund's net asset value (price only; distributions are paid out)

The workbook is "SpreadsheetML 2003" XML, not a binary Excel file, and contains raw "&"
characters, so we parse it ourselves instead of with pandas.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime

# defusedxml: the workbook is downloaded from the web, so refuse entity expansion / XXE.
from defusedxml import ElementTree as ET

from common import SourceError, download, looks_like

PRODUCT_PAGE = (
    "https://www.blackrock.com/ca/investors/en/products/239837/ishares-sptsx-capped-composite-index-etf"
)
WORKBOOK_URL = (
    PRODUCT_PAGE
    + "/1515395013957.ajax?fileType=xls&fileName=iShares-Core-SPTSX-Capped-Composite-Index-ETF_fund&dataType=fund"
)
NS = {"ss": "urn:schemas-microsoft-com:office:spreadsheet"}
NAME_ATTR = "{urn:schemas-microsoft-com:office:spreadsheet}Name"


@dataclass
class XicHistory:
    as_of: str
    index_level: dict[date, float]  # daily benchmark total-return level
    nav: dict[date, float]


def _parse_number(text: str | None) -> float | None:
    if text is None or text.strip() in ("", "--"):
        return None
    return float(text.replace(",", ""))


def _sheets(content: bytes) -> dict[str, list[list[str | None]]]:
    text = content.decode("utf-8-sig").lstrip("﻿")
    # Escape bare ampersands (e.g. "S&P") so the XML parser accepts the file.
    text = re.sub(r"&(?!amp;|lt;|gt;|quot;|apos;|#)", "&amp;", text)
    root = ET.fromstring(text)
    sheets: dict[str, list[list[str | None]]] = {}
    for worksheet in root.findall("ss:Worksheet", NS):
        rows = []
        for row in worksheet.findall(".//ss:Row", NS):
            cells = []
            for cell in row.findall("ss:Cell", NS):
                data = cell.find("ss:Data", NS)
                cells.append(data.text if data is not None else None)
            rows.append(cells)
        sheets[worksheet.get(NAME_ATTR)] = rows
    return sheets


def fetch_xic() -> XicHistory:
    content = download("ishares_XIC_fund.xml", WORKBOOK_URL, validate=looks_like(b"<?xml"))
    sheets = _sheets(content)
    if "Historical" not in sheets:
        raise SourceError(f"iShares XIC: no Historical sheet (found {list(sheets)})")

    rows = sheets["Historical"]
    if rows[0][:3] != ["As Of", "Index Level", "NAV per Share"]:
        raise SourceError(f"iShares XIC: unexpected Historical header {rows[0]}")

    index_level: dict[date, float] = {}
    nav: dict[date, float] = {}
    for row in rows[1:]:
        day = datetime.strptime(row[0], "%b %d, %Y").date()
        level, nav_value = _parse_number(row[1]), _parse_number(row[2])
        if level is not None:
            index_level[day] = level
        if nav_value is not None:
            nav[day] = nav_value
    if len(index_level) < 5000:
        raise SourceError(f"iShares XIC: only {len(index_level)} daily index levels")
    as_of = sheets.get("Holdings", [[""]])[0][0] or ""
    return XicHistory(as_of, index_level, nav)


def month_end_levels(daily: dict[date, float]) -> dict[str, float]:
    """Level on the last trading day of each month, keyed "YYYY-MM"."""
    month_end: dict[str, float] = {}
    for day in sorted(daily):
        month_end[day.strftime("%Y-%m")] = daily[day]
    return month_end
