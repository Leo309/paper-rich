"""BIS residential property prices (dataflow WS_SPP), via the BIS SDMX REST API.

Key Q.CA.N.628 = quarterly, Canada, nominal, index 2010=100. FRED republishes the same
data as QCAN628BIS (note: not "QCANN628BIS", which does not exist); we read the BIS
original and cross-check it against FRED in build_series.py.
"""

from __future__ import annotations

import csv
import io

from common import SourceError, download, looks_like, month_key

URL = "https://stats.bis.org/api/v2/data/dataflow/BIS/WS_SPP/1.0/Q.CA.N.628?format=csv"
PAGE_URL = "https://data.bis.org/topics/RPP"


def fetch_bis_canada() -> dict[str, float]:
    """Return {"YYYY-MM": index} keyed by the first month of each quarter."""
    content = download(
        "bis_WS_SPP_Q.CA.N.628.csv",
        URL,
        headers={"Accept": "application/vnd.sdmx.data+csv;version=1.0.0"},
        validate=looks_like(b"DATAFLOW"),
    )
    values: dict[str, float] = {}
    for row in csv.DictReader(io.StringIO(content.decode("utf-8-sig"))):
        if (row["FREQ"], row["REF_AREA"], row["VALUE"], row["UNIT_MEASURE"]) != ("Q", "CA", "N", "628"):
            raise SourceError(f"BIS: unexpected series key in row {row}")
        if row["OBS_VALUE"] in ("", "NaN"):
            continue
        year, quarter = row["TIME_PERIOD"].split("-Q")
        values[month_key(int(year), (int(quarter) - 1) * 3 + 1)] = float(row["OBS_VALUE"])
    if len(values) < 100:
        raise SourceError(f"BIS: only {len(values)} observations")
    return values
