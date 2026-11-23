"""Bank of Canada Valet API.

  V80691339  Chartered banks, posted rate, 1-year guaranteed investment certificate
             (weekly, Wednesdays, from 1980-11-19). Current series.
  V122524    The same rate as a monthly series (last Wednesday of each month),
             discontinued in 2019-09. Used only to verify our monthly conversion.
  FXMUSDCAD  Monthly average USD/CAD (from 2017). Used only to cross-check FRED EXCAUS.
  FXAUSDCAD  Annual average USD/CAD. Used only to cross-check FRED EXCAUS.
"""

from __future__ import annotations

import json

from common import SourceError, download, looks_like

OBS_URL = "https://www.bankofcanada.ca/valet/observations/{series}/json"
SERIES_PAGE = "https://www.bankofcanada.ca/valet/series/{series}"

GIC_WEEKLY = "V80691339"
GIC_MONTHLY_DISCONTINUED = "V122524"


def fetch_observations(series: str) -> tuple[dict, list[tuple[str, float]]]:
    """Return (series detail, [(date "YYYY-MM-DD" or "YYYY-MM", value), ...]) sorted by date."""
    raw = download(f"boc_{series}.json", OBS_URL.format(series=series), validate=looks_like(b"{"))
    payload = json.loads(raw)
    detail = payload["seriesDetail"][series]
    points: list[tuple[str, float]] = []
    for obs in payload["observations"]:
        cell = obs.get(series)
        if not cell or cell.get("v") in (None, ""):
            continue
        points.append((obs["d"], float(cell["v"])))
    if not points:
        raise SourceError(f"BoC {series}: no observations")
    points.sort()
    return detail, points


def last_observation_per_month(points: list[tuple[str, float]]) -> dict[str, float]:
    """Monthly value = the last weekly observation in the month.

    This is the convention the Bank of Canada used for its own monthly series
    (V122524 equals the last Wednesday of each month), so our monthly series continues
    the official one rather than inventing a new definition.
    """
    monthly: dict[str, float] = {}
    for date, value in points:  # sorted, so later dates overwrite earlier ones
        monthly[date[:7]] = value
    return monthly
