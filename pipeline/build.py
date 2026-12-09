"""python -m pipeline.build [--years 2026 2025 2024] -> web/data/"""
from __future__ import annotations

import argparse
import json
from datetime import date, datetime, timedelta, timezone
from urllib.parse import quote
from pathlib import Path

from pipeline import transform as T
from pipeline.fetch import get_json

J = "https://api.jolpi.ca/ergast/f1"
O = "https://api.openf1.org/v1"
OUT = Path(__file__).resolve().parent.parent / "web" / "data"
META = Path(__file__).resolve().parent / "static" / "teams_meta.json"
KM = META.with_name("circuits_km.json")
MEDIA = META.with_name("media.json")


def _round(o):
    if isinstance(o, float):
        return round(o, 3)
    if isinstance(o, list):
        return [_round(x) for x in o]
    if isinstance(o, dict):
        return {k: _round(v) for k, v in o.items()}
    return o


def write(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(_round(obj), separators=(",", ":"), ensure_ascii=False))


def jolpica_results(y: int, kind: str = "results", key: str = "Results") -> list[dict]:
    pages, off = [], 0
    while True:
        p = get_json(f"{J}/{y}/{kind}.json?limit=100&offset={off}")
        pages.append(p)
        off += 100
        if off >= int(p["MRData"]["total"]):
            return T.merge_results(pages, key)


def build_year(y: int, meta: dict) -> tuple[dict, int]:
    schedule = get_json(f"{J}/{y}.json")["MRData"]["RaceTable"]["Races"]
    res = jolpica_results(y)
    sessions = get_json(f"{O}/sessions?year={y}&session_name=Race")
    by_round = {int(r["round"]): r for r in res}
    colors: dict[str, str] = {}
    details = 0
    for s in schedule:
        rd, jr = int(s["round"]), by_round.get(int(s["round"]))
        sess = T.match_session(sessions, s["date"]) if jr else None
        if not sess:
            continue
        k = sess["session_key"]
        drivers = get_json(f"{O}/drivers?session_key={k}")
        laps = get_json(f"{O}/laps?session_key={k}")
        stints = get_json(f"{O}/stints?session_key={k}")
        pits = get_json(f"{O}/pit?session_key={k}")
        for c, col in T.team_colors(jr, drivers).items():
            colors.setdefault(c, col)
        if not laps:
            continue
        fl = T.fastest_lap(laps)
        outline = None
        if fl:
            t1 = datetime.fromisoformat(fl["date_start"]) + timedelta(seconds=fl["lap_duration"])
            loc = get_json(f"{O}/location?session_key={k}&driver_number={fl['driver_number']}"
                           f"&date>={quote(fl['date_start'])}&date<={quote(t1.isoformat())}")
            outline = T.track_outline(loc, fl)
        write(OUT / str(y) / f"race_{rd}.json", T.race(rd, jr, drivers, laps, stints, pits, outline))
        details += 1
        print(f"{y} R{rd} ok", flush=True)
    sprints = jolpica_results(y, "sprint", "SprintResults")
    data = T.season(y, schedule, res, colors, meta, date.today(), sprints)
    write(OUT / str(y) / "season.json", data)
    return data, details


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--years", type=int, nargs="+", default=[2026, 2025, 2024])
    years = ap.parse_args().years
    meta = {**json.loads(META.read_text()), "km": json.loads(KM.read_text()),
            "media": json.loads(MEDIA.read_text())}
    seasons = {}
    for y in years:
        seasons[y], n = build_year(y, meta)
        print(f"{y}: {n} race files", flush=True)
    write(OUT / "index.json", {"generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                               "years": years, "sources": ["Jolpica-F1", "OpenF1"], "sample": False})
    try:
        from pipeline.model import build_predictions
    except ImportError:
        print("WARNING: pipeline.model yok, predictions.json atlandı")
        return
    for y, pred in build_predictions(seasons).items():
        write(OUT / str(y) / "predictions.json", pred)


if __name__ == "__main__":
    main()
