"""FRED (Federal Reserve Bank of St. Louis) series via the public CSV endpoint.

The fredgraph.csv endpoint needs no API key. Missing observations are written as "."
or left empty; we drop them (the build step then checks the series has no gaps).
"""

from __future__ import annotations

import csv
import io

from common import SourceError, download, looks_like

CSV_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
SERIES_PAGE = "https://fred.stlouisfed.org/series/{series_id}"


def raw_name(series_id: str) -> str:
    return f"fred_{series_id}.csv"


def fetch_fred(series_id: str) -> dict[str, float]:
    """Return {"YYYY-MM": value} for a monthly or quarterly FRED series.

    FRED dates every observation by the first day of its period, so quarterly data is
    keyed by the first month of the quarter, which is what the engine expects.
    """
    content = download(
        raw_name(series_id),
        CSV_URL.format(series_id=series_id),
        validate=looks_like(b"observation_date"),
    )
    reader = csv.reader(io.StringIO(content.decode("utf-8-sig")))
    header = next(reader)
    if header != ["observation_date", series_id]:
        raise SourceError(f"FRED {series_id}: unexpected header {header}")

    values: dict[str, float] = {}
    for date, raw_value in reader:
        if raw_value in ("", "."):
            continue
        if not date.endswith("-01"):
            raise SourceError(f"FRED {series_id}: expected first-of-period dates, got {date}")
        values[date[:7]] = float(raw_value)
    if not values:
        raise SourceError(f"FRED {series_id}: no observations")
    return values
