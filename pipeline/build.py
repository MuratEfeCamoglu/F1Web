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


def jolpica_pages(path: str) -> list[dict]:
    pages, off = [], 0
    while True:
        p = get_json(f"{J}/{path}.json?limit=100&offset={off}")
        pages.append(p)
        off += 100
        if off >= int(p["MRData"]["total"]):
            return pages


def jolpica_all(path: str, table: str, key: str) -> tuple[list[dict], int]:
    """Sayfalı Jolpica listesi; (kayıtlar, toplam)."""
    out, off = [], 0
    while True:
        p = get_json(f"{J}/{path}.json?limit=100&offset={off}")["MRData"]
        out += p[table][key]
        off += 100
        if off >= int(p["total"]):
            return out, int(p["total"])


def build_history(team_ids: list[str], last_year: int) -> dict:
    """Takım geçmişi: şampiyonluklar sezon sezon (Jolpica standings sezon ister)."""
    cc, dc = {}, {}
    for y in range(1950, last_year + 1):
        if y >= 1958:
            st = get_json(f"{J}/{y}/constructorstandings/1.json")["MRData"]["StandingsTable"]["StandingsLists"]
            if st:
                cc[y] = st[0]["ConstructorStandings"][0]["Constructor"]["constructorId"]
        st = get_json(f"{J}/{y}/driverstandings/1.json")["MRData"]["StandingsTable"]["StandingsLists"]
        if st:
            dc[y] = st[0]["DriverStandings"][0]
    lineage = json.loads((META.parent / "lineage.json").read_text())
    out = {}
    for tid in team_ids:
        parts = []
        for seg in lineage.get(tid, [[tid]]):
            cid, lo, hi = (seg + [None, None])[:3]
            rng = range(lo, hi + 1) if lo else None
            name = get_json(f"{J}/constructors/{cid}.json")["MRData"]["ConstructorTable"]["Constructors"][0]["name"]
            seasons, _ = jolpica_all(f"constructors/{cid}/seasons", "SeasonTable", "Seasons")
            wins, _ = jolpica_all(f"constructors/{cid}/results/1", "RaceTable", "Races")
            if rng:  # yıl sınırlı kayıt: podyum ve pilotlar yıl yıl
                pod = sum(1 for p in (1, 2, 3) for r in
                          (wins if p == 1 else jolpica_all(f"constructors/{cid}/results/{p}", "RaceTable", "Races")[0])
                          if int(r["season"]) in rng)
                drivers = [d for y in rng for d in
                           get_json(f"{J}/{y}/constructors/{cid}/drivers.json")["MRData"]["DriverTable"]["Drivers"]]
            else:
                pod = len(wins) + sum(int(get_json(f"{J}/constructors/{cid}/results/{p}.json?limit=1")["MRData"]["total"])
                                      for p in (2, 3))
                drivers, _ = jolpica_all(f"constructors/{cid}/drivers", "DriverTable", "Drivers")
            parts.append({"id": cid, "name": name, "lo": lo, "hi": hi, "seasons": seasons, "wins": wins,
                          "podiums": pod, "drivers": drivers})
        out[tid] = T.team_history(parts, cc, dc)
        print(f"history {tid}: {out[tid]['wins']} wins, {len(out[tid]['titles'])} titles", flush=True)
    return out


def lap_loc(k: int, lap: dict) -> list[dict]:
    t1 = datetime.fromisoformat(lap["date_start"]) + timedelta(seconds=lap["lap_duration"])
    return get_json(f"{O}/location?session_key={k}&driver_number={lap['driver_number']}"
                    f"&date>={quote(lap['date_start'])}&date<={quote(t1.isoformat())}")


def quali_key(k: int) -> int | None:
    """Yarış seansıyla aynı haftasonunun sıralama seansı."""
    meet = get_json(f"{O}/sessions?session_key={k}")[0]["meeting_key"]
    return next((s["session_key"] for s in get_json(f"{O}/sessions?meeting_key={meet}")
                 if s["session_name"] == "Qualifying"), None)


def best_outline(k: int, laps: list[dict], drivers: list[dict]) -> dict | None:
    """Yarışın en hızlı turu; konum yok/donuksa diğer pilotların en hızlı turları, sonra sıralama seansı."""
    code = {d["driver_number"]: d["name_acronym"] for d in drivers}
    fls = [T.fastest_lap([l for l in laps if l["driver_number"] == n and not l.get("is_pit_out_lap")])
           for n in {l["driver_number"] for l in laps}]
    fls = sorted((f for f in fls if f), key=lambda f: f["lap_duration"])
    for i, fl in enumerate(fls):
        o = T.track_outline(lap_loc(k, fl), fl)
        if o:
            return o if i == 0 else {**o, "ref": f"{code.get(fl['driver_number'], '')} · T{fl['lap_number']}"}
    q = quali_key(k)
    qlaps = get_json(f"{O}/laps?session_key={q}") if q else []
    fl = T.fastest_lap([l for l in qlaps if not l.get("is_pit_out_lap")])
    o = T.track_outline(lap_loc(q, fl), fl) if fl else None
    return {**o, "ref": "sıralama en hızlı turu"} if o else None


def mini_sectors(k: int, drivers: list[dict], laps: list[dict], outline: dict) -> dict | None:
    """Her pilotun en hızlı turu için viraj/düzlük blok süreleri."""
    t = {}
    for d in drivers:
        mine = [l for l in laps if l["driver_number"] == d["driver_number"] and not l.get("is_pit_out_lap")]
        fl = T.fastest_lap(mine)
        m = T.mini_times(lap_loc(k, fl), fl, outline) if fl else None
        if m:
            t[d["name_acronym"]] = m
    return {"segs": outline["seg"], "t": t} if t else None


def build_year(y: int, meta: dict, mini: bool = False) -> tuple[dict, int]:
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
        rc = get_json(f"{O}/race_control?session_key={k}")
        for c, col in T.team_colors(jr, drivers).items():
            colors.setdefault(c, col)
        if not laps:
            continue
        outline = best_outline(k, laps, drivers)
        ms = mini_sectors(k, drivers, laps, outline) if mini and outline else None
        if mini and outline and len((ms or {}).get("t", {})) < len(drivers) / 2 and (q := quali_key(k)):
            qm = mini_sectors(q, get_json(f"{O}/drivers?session_key={q}"), get_json(f"{O}/laps?session_key={q}"), outline)
            ms = {**qm, "src": "q"} if qm else ms  # yarış konumu bozuk -> sıralama turları
        rr = T.race(rd, jr, drivers, laps, stints, pits, outline, ms, rc)
        if T.lap_gaps(rr["rows"], jr["Results"]):  # OpenF1 tur boşluğu -> Jolpica yedeği
            jl = T.jolpica_laps(jolpica_pages(f"{y}/{rd}/laps"))
            rr = T.race(rd, jr, drivers, laps, stints, pits, outline, ms, rc, jl)
        write(OUT / str(y) / f"race_{rd}.json", rr)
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
        seasons[y], n = build_year(y, meta, mini=y == max(years))
        print(f"{y}: {n} race files", flush=True)
    last = max(years)
    done = seasons[last]["races"] and all(r["results"] or r.get("cancelled") for r in seasons[last]["races"])
    write(OUT / "history.json", build_history([t["id"] for t in seasons[last]["teams"]], last if done else last - 1))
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
