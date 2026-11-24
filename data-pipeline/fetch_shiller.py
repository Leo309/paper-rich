"""Robert Shiller's monthly U.S. stock market data (ie_data.xls).

The file used to live at econ.yale.edu/~shiller/data/ie_data.xls, but that copy stopped
being updated in September 2023. The maintained copy is linked from shillerdata.com,
behind a URL that changes with every update, so we scrape the link from that page.

Columns used (sheet "Data"):
  Date  e.g. 2026.01 = January 2026 (note 2026.1 = October: the cell is a number)
  P     S&P Composite price, monthly average of daily closes
  D     dividends per share, annualised (12-month trailing, interpolated from quarterly)
  TR    "Real Total Return Price" - used only to cross-check our nominal total return
  CPI   Shiller's CPI-U column - used only to cross-check the real total return
"""

from __future__ import annotations

import io
import math
import re
from dataclasses import dataclass

import pandas as pd

from common import SourceError, download, is_excel, looks_like, month_key

PAGE_URL = "https://shillerdata.com/"
LINK_RE = re.compile(r'href="(?:https?:)?(//[^"]+/ie_data\.xls[^"]*)"')


@dataclass
class ShillerData:
    url: str
    price: dict[str, float]
    dividend: dict[str, float]  # only months where Shiller reports a dividend
    cpi: dict[str, float]
    real_total_return: dict[str, float]
    notes_below_table: list[str]


def _parse_date(cell: float) -> str:
    year = int(math.floor(cell))
    month = round((cell - year) * 100)
    if not 1 <= month <= 12:
        raise SourceError(f"Shiller: cannot parse date cell {cell!r}")
    return month_key(year, month)


def find_download_url() -> str:
    page = download("shiller_page.html", PAGE_URL, validate=looks_like(b"<")).decode("utf-8", "replace")
    match = LINK_RE.search(page)
    if not match:
        raise SourceError("Shiller: no ie_data.xls link found on shillerdata.com")
    return "https:" + match.group(1).replace("&amp;", "&")


def fetch_shiller() -> ShillerData:
    url = find_download_url()
    content = download("shiller_ie_data.xls", url, validate=is_excel)
    sheet = pd.read_excel(io.BytesIO(content), sheet_name="Data", header=None, engine="calamine")

    # Locate the header row ("Date", "P", "D", ...) instead of trusting a fixed offset.
    header_row = next(
        i for i in range(30) if str(sheet.iat[i, 0]).strip() == "Date" and str(sheet.iat[i, 1]).strip() == "P"
    )
    header = [str(h).strip() for h in sheet.iloc[header_row].tolist()]
    col = {name: header.index(name) for name in ("Date", "P", "D", "CPI")}
    # The real total return column is headed "Price" under "Real Total Return".
    real_tr_col = 9
    if not str(sheet.iat[header_row - 2, real_tr_col]).strip().startswith("Total"):
        raise SourceError("Shiller: real total return column moved; update fetch_shiller.py")

    price: dict[str, float] = {}
    dividend: dict[str, float] = {}
    cpi: dict[str, float] = {}
    real_tr: dict[str, float] = {}
    notes: list[str] = []
    for row in range(header_row + 1, len(sheet)):
        date_cell = sheet.iat[row, col["Date"]]
        if isinstance(date_cell, (int, float)) and not pd.isna(date_cell):
            month = _parse_date(float(date_cell))
            p, d = sheet.iat[row, col["P"]], sheet.iat[row, col["D"]]
            if isinstance(p, (int, float)) and not pd.isna(p):
                price[month] = float(p)
            if isinstance(d, (int, float)) and not pd.isna(d):
                dividend[month] = float(d)
            c = sheet.iat[row, col["CPI"]]
            if isinstance(c, (int, float)) and not pd.isna(c):
                cpi[month] = float(c)
            t = sheet.iat[row, real_tr_col]
            if isinstance(t, (int, float)) and not pd.isna(t):
                real_tr[month] = float(t)
        else:
            # Footnotes such as "Nov price is Nov 12th close" sit right below the table.
            texts = [str(v) for v in sheet.iloc[row].tolist() if isinstance(v, str) and v.strip()]
            if not texts and notes:
                break
            notes.extend(texts)

    if len(price) < 1000:
        raise SourceError(f"Shiller: only {len(price)} months parsed")
    return ShillerData(url, price, dividend, cpi, real_tr, notes)
