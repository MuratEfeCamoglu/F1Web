"""Saf fonksiyonlar: ham API JSON -> web/data sözleşmesi."""
from __future__ import annotations

import re
from datetime import date, datetime, timedelta

import numpy as np

DEFAULT_COLOR = "#878f9a"
CC_NAT = {
    "British": "GBR", "Dutch": "NLD", "Monegasque": "MCO", "Spanish": "ESP", "Australian": "AUS",
    "Thai": "THA", "Mexican": "MEX", "French": "FRA", "German": "DEU", "Canadian": "CAN",
    "Japanese": "JPN", "Chinese": "CHN", "Finnish": "FIN", "Danish": "DNK", "Italian": "ITA",
    "American": "USA", "New Zealander": "NZL", "Brazilian": "BRA", "Argentine": "ARG",
    "Argentinian": "ARG", "Swiss": "CHE", "Russian": "RUS", "Polish": "POL", "Belgian": "BEL",
    "Swedish": "SWE", "Austrian": "AUT", "Indonesian": "IDN", "Venezuelan": "VEN", "Colombian": "COL",
    "Indian": "IND", "Hungarian": "HUN", "Portuguese": "PRT", "Czech": "CZE", "Irish": "IRL",
    "South African": "ZAF", "Malaysian": "MYS", "Estonian": "EST",
}
CC_COUNTRY = {
    "Australia": "AUS", "China": "CHN", "Japan": "JPN", "Bahrain": "BHR", "Saudi Arabia": "SAU",
    "USA": "USA", "United States": "USA", "Italy": "ITA", "Monaco": "MCO", "Spain": "ESP",
    "Canada": "CAN", "Austria": "AUT", "UK": "GBR", "United Kingdom": "GBR", "Belgium": "BEL",
    "Hungary": "HUN", "Netherlands": "NLD", "Azerbaijan": "AZE", "Singapore": "SGP", "Mexico": "MEX",
    "Brazil": "BRA", "Qatar": "QAT", "UAE": "ARE", "United Arab Emirates": "ARE", "Portugal": "PRT",
    "Turkey": "TUR", "France": "FRA", "Germany": "DEU", "Russia": "RUS", "Malaysia": "MYS",
}
GP_TR = {
    "Australia": "Avustralya", "China": "Çin", "Japan": "Japonya", "Bahrain": "Bahreyn",
    "Saudi Arabia": "Suudi Arabistan", "USA": "ABD", "United States": "ABD", "Italy": "İtalya",
    "Monaco": "Monako", "Spain": "İspanya", "Canada": "Kanada", "Austria": "Avusturya",
    "UK": "Britanya", "United Kingdom": "Britanya", "Belgium": "Belçika", "Hungary": "Macaristan",
    "Netherlands": "Hollanda", "Azerbaijan": "Azerbaycan", "Singapore": "Singapur", "Mexico": "Meksika",
    "Brazil": "Brezilya", "Qatar": "Katar", "UAE": "Abu Dhabi", "United Arab Emirates": "Abu Dhabi",
    "Portugal": "Portekiz", "Turkey": "Türkiye", "France": "Fransa", "Germany": "Almanya",
}
COMPOUND = {"SOFT": "S", "MEDIUM": "M", "HARD": "H", "INTERMEDIATE": "I", "WET": "W"}


def merge_results(pages: list[dict], key: str = "Results") -> list[dict]:
    """Sayfalanmış /results.json (veya sprint.json: key=SprintResults) yanıtlarını tur başına birleştirir."""
    races: dict[int, dict] = {}
    for p in pages:
        for r in p["MRData"]["RaceTable"]["Races"]:
            rd = int(r["round"])
            if rd in races:
                races[rd][key] += r[key]
            else:
                races[rd] = r
    return [races[k] for k in sorted(races)]


def is_dnf(status: str) -> bool:
    return not (status in ("Finished", "Lapped") or re.fullmatch(r"\+\d+ Laps?", status))


def _result_row(r: dict) -> dict:
    dnf = is_dnf(r["status"])
    return {
        "code": r["Driver"].get("code") or r["Driver"]["driverId"][:3].upper(),
        "team": r["Constructor"]["constructorId"],
        "grid": int(r["grid"]),
        "pos": None if dnf else int(r["position"]),
        "order": int(r["position"]),
        "dnf": dnf,
        "dnfLap": int(r["laps"]) if dnf else None,
        "points": _pts(r["points"]),
        "status": r["status"],
    }


def team_colors(race: dict, of1_drivers: list[dict]) -> dict[str, str]:
    """constructorId -> '#rrggbb' (OpenF1 sürücü kısaltmasıyla eşleştirilir)."""
    by_code = {d["name_acronym"]: d.get("team_colour") for d in of1_drivers}
    out: dict[str, str] = {}
    for r in race["Results"]:
        col = by_code.get(r["Driver"].get("code"))
        if col:
            out.setdefault(r["Constructor"]["constructorId"], "#" + col.lstrip("#").lower())
    return out


def _pts(v: str) -> float | int:
    return float(v) if "." in v else int(v)


def sprint_points(sprint_races: list[dict]) -> dict[int, dict[str, float | int]]:
    """round -> {sürücü kodu: sprint puanı}."""
    return {int(r["round"]): {(x["Driver"].get("code") or x["Driver"]["driverId"][:3].upper()): _pts(x["points"])
                              for x in r["SprintResults"]} for r in sprint_races}


F1M = "https://media.formula1.com/image/upload"


def team_media(year: int, slug: str | None) -> dict:
    if not slug:
        return {"logo": None, "carImg": None}
    base = f"v1740000001/common/f1/{year}/{slug}/{year}{slug}"
    return {"logo": f"{F1M}/c_lfill,w_96/q_auto/{base}logowhite.webp",
            "carImg": f"{F1M}/c_lfill,h_224/q_auto/{base}carright.webp"}


def driver_img(year: int, slug: str | None, did: str | None) -> str | None:
    if not (slug and did):
        return None
    return f"{F1M}/c_lfill,w_320/q_auto/v1740000001/common/f1/{year}/{slug}/{did}/{year}{slug}{did}right.webp"


def season(year: int, schedule: list[dict], result_races: list[dict], colors: dict[str, str],
           meta: dict, today: date, sprint_races: list[dict] | None = None) -> dict:
    res = {int(r["round"]): r for r in result_races}
    spr = sprint_points(sprint_races or [])
    media = meta.get("media", {})
    ym = media.get(str(year), {})
    tslug, dids = ym.get("teams", {}), ym.get("drivers", {})
    teams: dict[str, dict] = {}
    drivers: dict[str, dict] = {}
    tracks: dict[str, dict] = {}
    races = []
    for s in schedule:
        rd, d = int(s["round"]), date.fromisoformat(s["date"])
        if d > today:
            continue
        circ, loc = s["Circuit"], s["Circuit"]["Location"]
        r = res.get(rd)
        results = [_result_row(x) for x in r["Results"]] if r else []
        sp = spr.get(rd, {})
        for x in results:
            x["spts"] = sp.get(x["code"], 0)
        tracks.setdefault(circ["circuitId"], {
            "id": circ["circuitId"], "gp": GP_TR.get(loc["country"], loc["country"]),
            "circuit": circ["circuitName"], "cc": CC_COUNTRY.get(loc["country"]),
            "laps": max((int(x["laps"]) for x in r["Results"]), default=None) if r else None,
            "km": meta.get("km", {}).get(str(year), {}).get(circ["circuitId"])})
        if r:
            for x in r["Results"]:
                c, dr = x["Constructor"], x["Driver"]
                teams.setdefault(c["constructorId"], {
                    "id": c["constructorId"], "name": c["name"],
                    "color": colors.get(c["constructorId"], DEFAULT_COLOR),
                    **{k: None for k in ("car", "principal", "tech")},
                    **team_media(year, tslug.get(c["constructorId"])),
                    **meta.get(f"{year}:{c['constructorId']}", {})})
                code = dr.get("code") or dr["driverId"][:3].upper()
                drivers[code] = {"num": int(dr.get("permanentNumber") or x["number"]), "code": code,
                                 "name": f"{dr['givenName']} {dr['familyName']}",
                                 "cc": CC_NAT.get(dr["nationality"]), "team": c["constructorId"],
                                 "img": driver_img(year, tslug.get(c["constructorId"]), dids.get(code))}
        races.append({"round": rd, "track_id": circ["circuitId"], "date": s["date"],
                      "cancelled": not results, "results": results})
    done = [x["round"] for x in races if not x["cancelled"]]
    return {"year": year, "f1logo": media.get("f1_logo"), "teams": list(teams.values()), "drivers": list(drivers.values()),
            "tracks": list(tracks.values()), "races": races,
            "periods": [a.tolist() for a in np.array_split(np.array(done, dtype=int), 4)]}


def match_session(sessions: list[dict], race_date: str) -> dict | None:
    """OpenF1 yarış oturumunu Jolpica tarihine (±1 gün) göre bulur."""
    d = date.fromisoformat(race_date)
    for s in sessions:
        if s.get("session_name") != "Race" or s.get("is_cancelled"):
            continue
        sd = datetime.fromisoformat(s["date_start"]).date()
        if abs(sd - d) <= timedelta(days=1):
            return s
    return None


def _fmt_total(sec: float) -> str:
    ms = round(sec * 1000)
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    return f"{h}:{m:02d}:{ms // 1000:02d}.{ms % 1000:03d}"


def fastest_lap(laps: list[dict]) -> dict | None:
    ok = [l for l in laps if l.get("lap_duration") and l.get("date_start")
          and all(l.get(f"duration_sector_{i}") for i in (1, 2, 3))]
    return min(ok, key=lambda l: l["lap_duration"], default=None)


def track_outline(loc: list[dict], lap: dict, n: int = 240) -> dict | None:
    """Tek turun x/y noktalarını 0..1000 kutuya ölçekler; s = sektör sınır indeksleri."""
    from datetime import datetime
    pts = [(datetime.fromisoformat(p["date"]), p["x"], p["y"]) for p in loc if p.get("x") is not None]
    pts = [p for p in pts if p[1] or p[2]]
    if len(pts) < 30:
        return None
    t0 = datetime.fromisoformat(lap["date_start"])
    b1, b2 = lap["duration_sector_1"], lap["duration_sector_1"] + lap["duration_sector_2"]
    step = max(1, len(pts) // n)
    pts = pts[::step]
    xs, ys = np.array([p[1] for p in pts], float), np.array([p[2] for p in pts], float)
    span = max(np.ptp(xs), np.ptp(ys)) or 1.0
    sx, sy = (xs - xs.min()) / span * 1000, (ys.max() - ys) / span * 1000  # y ekranda aşağı
    el = np.array([(p[0] - t0).total_seconds() for p in pts])
    return {"w": round(float(sx.max())), "h": round(float(sy.max())),
            "pts": [[round(float(a)), round(float(b))] for a, b in zip(sx, sy)],
            "s": [int(np.searchsorted(el, b1)), int(np.searchsorted(el, b2))]}


def race(rd: int, jrace: dict, drivers: list[dict], laps: list[dict], stints: list[dict],
         pits: list[dict], outline: dict | None = None) -> dict:
    """Tek yarış detayı; satırlar Jolpica sonuç sırasıyla."""
    results = jrace["Results"]
    n_laps = max(int(r["laps"]) for r in results)
    num = {d["name_acronym"]: d["driver_number"] for d in drivers}
    win_ms = next((int(r["Time"]["millis"]) for r in results if r["position"] == "1" and "Time" in r), None)
    rows = []
    for r in results:
        code = r["Driver"].get("code")
        dn = num.get(code)
        row_laps = [x for x in laps if x["driver_number"] == dn]
        st = sorted((x for x in stints if x["driver_number"] == dn), key=lambda x: x["stint_number"])
        comp = {}
        for s in st:
            for i in range(s["lap_start"], (s["lap_end"] or n_laps) + 1):
                comp[i] = COMPOUND.get((s["compound"] or "").upper())
        pit = [p for p in pits if p["driver_number"] == dn]
        pit_laps = {p["lap_number"] for p in pit}
        lap_arr: list = [None] * n_laps
        for l in row_laps:
            i = l["lap_number"] - 1
            if 0 <= i < n_laps and l.get("lap_duration"):
                lap_arr[i] = {"t": l["lap_duration"], "c": comp.get(l["lap_number"]),
                              "pit": l["lap_number"] in pit_laps}
        timed = [l for l in row_laps if l.get("lap_duration")]
        best = min(timed, key=lambda l: l["lap_duration"], default=None)
        speeds = [l["st_speed"] for l in row_laps if l.get("st_speed")]
        dnf = is_dnf(r["status"])
        lapped = not dnf and int(r["laps"]) < n_laps
        total = int(r["Time"]["millis"]) / 1000 if not dnf and not lapped and "Time" in r else None
        gap = round(total - win_ms / 1000, 3) if total is not None and win_ms else None
        if dnf:
            txt = f"DNF · T{r['laps']}"
        elif r["position"] == "1":
            txt = _fmt_total(total) if total else "—"
        elif gap is not None:
            txt = f"+{gap:.3f}s"
        else:
            m = re.match(r"\+(\d+)", r["status"])
            txt = f"+{m.group(1) if m else n_laps - int(r['laps'])} Tur"
        rows.append({
            "code": code, "laps": lap_arr,
            "stints": [{"c": COMPOUND.get((s["compound"] or "").upper()), "from": s["lap_start"],
                        "to": s["lap_end"] or n_laps} for s in st],
            "best": best["lap_duration"] if best else None,
            "sectors": [best.get(f"duration_sector_{i}") for i in (1, 2, 3)] if best else None,
            "bestSec": [min((l[f"duration_sector_{i}"] for l in row_laps if l.get(f"duration_sector_{i}")
                             and not l.get("is_pit_out_lap")), default=None) for i in (1, 2, 3)],
            "traps": [max((l[k] for l in row_laps if l.get(k)), default=None) for k in ("i1_speed", "i2_speed", "st_speed")],
            "speed": float(max(speeds)) if speeds else None,
            "pitStops": [{"lap": p["lap_number"], "still": p.get("stop_duration"), "lane": p.get("lane_duration")}
                         for p in sorted(pit, key=lambda p: p["lap_number"])],
            "total": total, "gap": gap, "gapTxt": txt})
    bests = [(x["best"], x["code"]) for x in rows if x["best"]]
    fast = min(bests, default=None)
    return {"round": rd, "fastest": {"code": fast[1], "t": fast[0]} if fast else None, "rows": rows,
            "outline": outline}
