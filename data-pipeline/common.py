"""Shared helpers: HTTP download with a raw-file cache, month keys, and series output.

Every fetch_*.py module downloads through `download()`, which stores the raw bytes in
data-pipeline/raw/ (git-ignored) together with the URL, retrieval time and SHA-256.
That gives two things:
  * traceability: the build report lists exactly which file (by hash) produced each series;
  * reproducibility: `build_series.py --offline` rebuilds from the cached files.
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

import requests

PIPELINE_DIR = Path(__file__).resolve().parent
REPO_DIR = PIPELINE_DIR.parent
RAW_DIR = PIPELINE_DIR / "raw"
REPORTS_DIR = PIPELINE_DIR / "reports"
SERIES_DIR = REPO_DIR / "src" / "data" / "series"
MANIFEST_PATH = RAW_DIR / "manifest.json"

# requests' default token plus ours. FRED's bot filter silently stalls some custom
# User-Agents (both "Mozilla/5.0 (compatible; ...)" and a bare "name/0.1" hang for
# minutes) but accepts this one; all other sources accept it too. Generic on purpose.
USER_AGENT = f"{requests.utils.default_user_agent()} real-return-data-pipeline/0.1"

# Set by build_series.py from the --offline flag.
OFFLINE = False


class SourceError(RuntimeError):
    """A source could not be downloaded or did not contain what we expected."""


def _load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text())
    return {}


def _save_manifest(manifest: dict) -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, sort_keys=True))


def download(
    name: str,
    url: str,
    *,
    method: str = "GET",
    json_body: object | None = None,
    headers: dict[str, str] | None = None,
    validate: Callable[[bytes], bool] | None = None,
    attempts: int = 4,
) -> bytes:
    """Download `url` into raw/<name>, or read the cached copy when OFFLINE.

    `validate` guards against "soft failures": several sources answer HTTP 200 with an
    HTML error or bot-check page, which would otherwise be parsed as data.
    """
    path = RAW_DIR / name
    manifest = _load_manifest()

    if OFFLINE:
        if not path.exists():
            raise SourceError(f"--offline but no cached file for {name}; run without --offline first")
        return path.read_bytes()

    last_error: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            response = requests.request(
                method,
                url,
                json=json_body,
                headers={"User-Agent": USER_AGENT, **(headers or {})},
                timeout=60,
            )
            response.raise_for_status()
            content = response.content
            if validate is not None and not validate(content):
                raise SourceError(f"{name}: response from {url} failed validation (error page?)")
            break
        except (requests.RequestException, SourceError) as error:
            last_error = error
            # Back off: StatCan and FRED both throttle bursts of requests.
            time.sleep(3 * attempt)
    else:
        raise SourceError(f"{name}: giving up after {attempts} attempts: {last_error}")

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)
    manifest[name] = {
        "url": url,
        "retrievedAt": now_iso(),
        "sha256": hashlib.sha256(content).hexdigest(),
        "bytes": len(content),
    }
    _save_manifest(manifest)
    return content


def raw_info(name: str) -> dict:
    """Manifest entry (url, retrievedAt, sha256) for a downloaded raw file."""
    info = _load_manifest().get(name)
    if info is None:
        raise SourceError(f"no manifest entry for {name}")
    return info


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def looks_like(prefix: bytes) -> Callable[[bytes], bool]:
    """Validator: content (after an optional BOM / whitespace) starts with `prefix`."""

    def check(content: bytes) -> bool:
        return content.lstrip(b"\xef\xbb\xbf \r\n\t").startswith(prefix)

    return check


def is_excel(content: bytes) -> bool:
    # .xls (OLE2 compound file) or .xlsx (zip) magic numbers.
    return content.startswith(b"\xd0\xcf\x11\xe0") or content.startswith(b"PK\x03\x04")


# ---------------------------------------------------------------------------
# Month keys
# ---------------------------------------------------------------------------

MONTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


def month_key(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def month_index(key: str) -> int:
    """Months since year 0, so consecutive months differ by exactly 1."""
    return int(key[:4]) * 12 + int(key[5:7]) - 1


def add_months(key: str, n: int) -> str:
    i = month_index(key) + n
    return month_key(i // 12, i % 12 + 1)


def current_month() -> str:
    today = datetime.now(timezone.utc)
    return month_key(today.year, today.month)


def drop_incomplete_months(values: dict[str, float]) -> dict[str, float]:
    """Remove the current calendar month and anything later.

    Averages and month-end closes for the month we are in are not final yet.
    """
    cutoff = current_month()
    return {k: v for k, v in values.items() if k < cutoff}


def find_gaps(values: dict[str, float], step: int = 1) -> list[tuple[str, str]]:
    """Pairs of consecutive keys that are not exactly `step` months apart."""
    months = sorted(values)
    return [(a, b) for a, b in zip(months, months[1:]) if month_index(b) - month_index(a) != step]


def fill_known_gaps(values: dict[str, float], known_missing: dict[str, str]) -> dict[str, float]:
    """Fill ONLY the listed missing months, by geometric interpolation between neighbours.

    `known_missing` maps month -> reason, and the reason goes into the series notes.
    Any other gap is left alone, so write_series() still rejects it: an unexpected hole
    in a source must stop the build, not be papered over.
    """
    filled = dict(values)
    for month, _reason in sorted(known_missing.items()):
        if month in filled:
            continue  # the publisher has since filled it in; use the real value
        before = max((m for m in filled if m < month), default=None)
        after = min((m for m in filled if m > month), default=None)
        if before is None or after is None:
            raise SourceError(f"cannot interpolate {month}: no data on both sides")
        span = month_index(after) - month_index(before)
        position = month_index(month) - month_index(before)
        filled[month] = filled[before] * (filled[after] / filled[before]) ** (position / span)
    return filled


# ---------------------------------------------------------------------------
# Rates -> index levels
# ---------------------------------------------------------------------------


def rate_to_index(
    rates_pct: dict[str, float],
    monthly_factor: Callable[[float], float],
) -> dict[str, float]:
    """Turn a monthly series of annual rates (in %) into a cumulative index starting at 1.0.

    The index for month m+1 is the index for month m grown by month m's rate:
    money placed in month m earns the rate quoted in month m for one month.
    The last month's rate therefore only matters once the next month arrives.
    """
    months = sorted(rates_pct)
    index = {months[0]: 1.0}
    for previous, month in zip(months, months[1:]):
        if month_index(month) - month_index(previous) != 1:
            raise SourceError(f"rate series has a gap between {previous} and {month}")
        index[month] = index[previous] * monthly_factor(rates_pct[previous])
    return index


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------


@dataclass
class SeriesOutput:
    id: str
    name: str
    unit: str
    frequency: str  # "monthly" | "quarterly"
    currency: str | None  # "USD" | "CAD" | None
    values: dict[str, float]
    source: str
    sourceUrl: str
    retrievedAt: str
    notes: str
    # Not written to the JSON: extra facts the build report shows (coverage, substitutions...).
    report: dict = field(default_factory=dict)


def _round(value: float) -> float:
    # 10 significant digits: far beyond source precision, but keeps the files readable
    # and diff-friendly (no 17-digit float noise).
    if not math.isfinite(value):
        raise SourceError(f"non-finite value {value}")
    return float(f"{value:.10g}")


def write_series(series: SeriesOutput) -> Path:
    gaps = find_gaps(series.values, 3 if series.frequency == "quarterly" else 1)
    if gaps:
        raise SourceError(f"{series.id}: gaps in series {gaps[:5]}")
    bad = [k for k, v in series.values.items() if not MONTH_RE.match(k) or not v > 0]
    if bad:
        raise SourceError(f"{series.id}: invalid month keys or non-positive levels at {bad[:5]}")
    path = SERIES_DIR / f"{series.id}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "id": series.id,
        "name": series.name,
        "unit": series.unit,
        "frequency": series.frequency,
        "currency": series.currency,
        "values": {k: _round(series.values[k]) for k in sorted(series.values)},
        "source": series.source,
        "sourceUrl": series.sourceUrl,
        "retrievedAt": series.retrievedAt,
        "notes": series.notes,
    }
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")
    return path
