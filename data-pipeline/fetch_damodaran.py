"""Aswath Damodaran's annual historical returns (histretSP.xls) - used for cross-checks only.

Damodaran's S&P 500 column is the calendar-year total return (year-end close to
year-end close, dividends reinvested), an independent computation from S&P data.
"""

from __future__ import annotations

import io

import pandas as pd

from common import SourceError, download, is_excel

URL = "https://pages.stern.nyu.edu/~adamodar/pc/datasets/histretSP.xls"
PAGE_URL = "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html"

COLUMNS = {
    "S&P 500 (includes dividends)": "sp500",
    "3-month T.Bill": "tbill",
    "Real Estate": "real_estate",
    "Gold*": "gold",
}


def fetch_damodaran() -> dict[str, dict[int, float]]:
    """Return {"sp500": {year: return as a fraction}, "tbill": ..., ...}."""
    content = download("damodaran_histretSP.xls", URL, validate=is_excel)
    sheet = pd.read_excel(io.BytesIO(content), sheet_name="Returns by year", header=None, engine="calamine")
    header_row = next(i for i in range(40) if str(sheet.iat[i, 0]).strip() == "Year")
    header = [str(h).strip() for h in sheet.iloc[header_row].tolist()]

    result: dict[str, dict[int, float]] = {}
    for title, key in COLUMNS.items():
        if title not in header:
            raise SourceError(f"Damodaran: column {title!r} not found")
        col = header.index(title)  # first occurrence = nominal annual returns block
        values: dict[int, float] = {}
        for row in range(header_row + 1, len(sheet)):
            year = sheet.iat[row, 0]
            if not isinstance(year, (int, float)) or pd.isna(year):
                break
            values[int(year)] = float(sheet.iat[row, col])
        result[key] = values
    if max(result["sp500"]) < 2020:
        raise SourceError("Damodaran: file looks stale")
    return result
