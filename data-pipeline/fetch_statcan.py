"""Statistics Canada Web Data Service (WDS), by vector.

Vectors used:
  v41690973  Table 18-10-0004-01, Consumer Price Index, Canada, All-items, 2002=100, NSA
  v122620    Table 10-10-0125-01, S&P/TSX Composite Index, close (month-end), 1956-2023
  v122628    Table 10-10-0125-01, TSX composite dividend yield, closing quotations (terminated 2016)

License: Statistics Canada Open Licence (attribution required).
The WDS sometimes answers HTTP 200 with an HTML "site unavailable" page, hence the
JSON validator and retries in common.download().
"""

from __future__ import annotations

import json

from common import SourceError, download, looks_like

DATA_URL = (
    "https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorByReferencePeriodRange"
    '?vectorIds="{vector}"&startRefPeriod=1900-01-01&endReferencePeriod=2100-12-01'
)
INFO_URL = "https://www150.statcan.gc.ca/t1/wds/rest/getSeriesInfoFromVector"
TABLE_PAGE = "https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid={pid}"

CPI_VECTOR = 41690973
TSX_CLOSE_VECTOR = 122620
TSX_YIELD_VECTOR = 122628


def fetch_vector(vector: int) -> tuple[dict, dict[str, float]]:
    """Return (series info, {"YYYY-MM": value}) for a monthly StatCan vector."""
    info_raw = download(
        f"statcan_v{vector}_info.json",
        INFO_URL,
        method="POST",
        json_body=[{"vectorId": vector}],
        validate=looks_like(b"["),
    )
    info = json.loads(info_raw)[0]
    if info.get("status") != "SUCCESS":
        raise SourceError(f"StatCan v{vector}: info status {info.get('status')}")

    data_raw = download(f"statcan_v{vector}.json", DATA_URL.format(vector=vector), validate=looks_like(b"["))
    data = json.loads(data_raw)[0]
    if data.get("status") != "SUCCESS":
        raise SourceError(f"StatCan v{vector}: data status {data.get('status')}")

    values: dict[str, float] = {}
    for point in data["object"]["vectorDataPoint"]:
        # refPer is the first day of the reference month; null values are suppressed points.
        if point["value"] is None:
            continue
        if point["frequencyCode"] != 6:  # 6 = monthly
            raise SourceError(f"StatCan v{vector}: not a monthly series")
        values[point["refPer"][:7]] = float(point["value"])
    if not values:
        raise SourceError(f"StatCan v{vector}: no data")
    return info["object"], values
