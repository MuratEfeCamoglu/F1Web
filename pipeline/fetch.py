"""Tek ağ modülü: disk önbellekli, hız sınırlı, yeniden denemeli GET."""
from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from urllib.parse import urlparse

import requests

CACHE = Path(__file__).resolve().parent.parent / ".cache"
GAP = {"api.openf1.org": 2.1, "api.jolpi.ca": 0.5}
_last: dict[str, float] = {}


def get_json(url: str, retries: int = 6) -> dict | list:
    f = CACHE / (hashlib.sha1(url.encode()).hexdigest() + ".json")
    if f.exists():
        return json.loads(f.read_text())
    host = urlparse(url).hostname or ""
    for i in range(retries):
        wait = GAP.get(host, 0.5) - (time.time() - _last.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        try:
            r = requests.get(url, timeout=60)
        except requests.RequestException:
            r = None
        _last[host] = time.time()
        if r is not None and r.status_code == 200:
            CACHE.mkdir(exist_ok=True)
            f.write_text(r.text)
            return r.json()
        if r is not None and r.status_code == 404 and host == "api.openf1.org":
            return []  # OpenF1: veri yok
        if r is not None and r.status_code not in (429, 500, 502, 503, 504):
            r.raise_for_status()
        time.sleep(min(60, 3 * 2**i))
    raise RuntimeError(f"fetch failed: {url}")
