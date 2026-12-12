"""Personal data that must never reach the public bundle.

Legal notices (ilan) print Turkish national ID numbers (T.C. kimlik no) next to names. Any
11-digit run that passes the ID checksum is masked; other long numbers are left alone.
"""
from __future__ import annotations

import re

_ELEVEN = re.compile(r"(?<!\d)[1-9]\d{10}(?!\d)")
MASK = "***********"


def is_national_id(s: str) -> bool:
    d = [int(c) for c in s]
    return (sum(d[0:9:2]) * 7 - sum(d[1:8:2])) % 10 == d[9] and sum(d[:10]) % 10 == d[10]


def mask_national_ids(text: str) -> str:
    return _ELEVEN.sub(lambda m: MASK if is_national_id(m.group()) else m.group(), text)
