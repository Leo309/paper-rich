"""Unit tests for fetch_fhfa's parsers (fixtures inline, no network)."""

from __future__ import annotations

import pytest

from common import SourceError
from fetch_fhfa import parse_master, parse_metro_file, short_name

METRO_TXT = (
    "cbsa\tmetro_name\tyr\tqtr\tindex_nsa\tindex_sa\n"
    '10580\t"Albany-Schenectady-Troy, NY"\t1991\t1\t100.00\t100.00\n'
    '10580\t"Albany-Schenectady-Troy, NY"\t1991\t2\t99.89\t100.41\n'
    '42644\t"Seattle-Bellevue-Kent, WA (MSAD)"\t1991\t1\t100.00\t100.00\n'
    '42644\t"Seattle-Bellevue-Kent, WA (MSAD)"\t1991\t2\t102.50\t101.90\n'
)

MASTER_CSV = (
    "hpi_type,hpi_flavor,frequency,level,place_name,place_id,yr,period,index_nsa,index_sa,rstderr,note\n"
    "traditional,purchase-only,monthly,USA or Census Division,United States,USA,1991,1,100.00,100.00,,\n"
    "traditional,purchase-only,monthly,USA or Census Division,United States,USA,1991,2,100.40,100.20,,\n"
    "traditional,purchase-only,monthly,USA or Census Division,East North Central Division,DV_ENC,1991,1,100.00,100.00,,\n"
    "manufactured,purchase-only,quarterly,USA or Census Division,United States,USA,1991,1,90.00,,,\n"
    'traditional,purchase-only,quarterly,MSA,"Albany-Schenectady-Troy, NY",10580,1991,1,100.00,100.00,,\n'
    'traditional,purchase-only,quarterly,MSA,"Albany-Schenectady-Troy, NY",10580,1991,2,99.89,100.41,,\n'
    'distress-free,purchase-only,quarterly,MSA,"Albany-Schenectady-Troy, NY",10580,1991,1,77.00,,,\n'
)


def test_metro_file_keys_quarters_by_their_first_month_and_uses_nsa():
    metros = parse_metro_file(METRO_TXT.encode())
    assert metros["10580"].name == "Albany-Schenectady-Troy, NY"
    assert metros["10580"].values == {"1991-01": 100.0, "1991-04": 99.89}
    assert metros["42644"].values["1991-04"] == 102.5


def test_metro_file_rejects_an_unexpected_header():
    with pytest.raises(SourceError):
        parse_metro_file(b"cbsa\tname\tyr\tqtr\tindex\n")


def test_master_reads_only_traditional_purchase_only_series():
    master = parse_master(MASTER_CSV.encode())
    assert master.us_monthly == {"1991-01": 100.0, "1991-02": 100.4}
    assert master.metro_quarterly == {"10580": {"1991-01": 100.0, "1991-04": 99.89}}


@pytest.mark.parametrize(
    "official, short",
    [
        ("Albany-Schenectady-Troy, NY", "Albany, NY"),
        ("Seattle-Bellevue-Kent, WA (MSAD)", "Seattle, WA"),
        ("Washington, DC-MD (MSAD)", "Washington, DC"),
        ("Portland-Vancouver-Hillsboro, OR-WA", "Portland, OR"),
        ("Louisville/Jefferson County, KY-IN", "Louisville, KY"),
        ("Nashville-Davidson--Murfreesboro--Franklin, TN", "Nashville, TN"),
        ("St. Louis, MO-IL", "St. Louis, MO"),
        ("Nassau County-Suffolk County, NY (MSAD)", "Nassau County, NY"),
    ],
)
def test_short_name_keeps_the_first_city_and_state(official, short):
    assert short_name(official) == short
