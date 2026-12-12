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


def _loc_pts(loc: list[dict], lap: dict) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Tur içi konum örnekleri -> (geçen sn, x, y)."""
    t0 = datetime.fromisoformat(lap["date_start"])
    pts = [(p["date"], p["x"], p["y"]) for p in loc if p.get("x") is not None and (p["x"] or p["y"])]
    el = np.array([(datetime.fromisoformat(d) - t0).total_seconds() for d, _, _ in pts])
    xy = np.array([p[1:] for p in pts], float).reshape(-1, 2)
    if len(pts) > 1 and (np.abs(np.diff(xy, axis=0)).sum(1) == 0).mean() > 0.2:
        return np.array([]), np.array([]), np.array([])  # donuk/bozuk konum akışı
    return el, np.array([p[1] for p in pts], float), np.array([p[2] for p in pts], float)


def _runs(lab: np.ndarray, min_len: int) -> list[list]:
    """Etiket dizisini ardışık bloklara böler; kısa blok öncekine katılır."""
    cut = np.flatnonzero(np.diff(lab.astype(int))) + 1
    runs = [[bool(lab[a]), int(a), int(b)] for a, b in zip(np.r_[0, cut], np.r_[cut, len(lab)])]
    out: list[list] = []
    for r in runs:
        if out and (r[2] - r[1] < min_len or out[-1][0] == r[0]):
            out[-1][2] = r[2]
        else:
            out.append(r)
    if len(out) > 1 and out[0][2] - out[0][1] < min_len:
        out[1][1] = 0
        out.pop(0)
    return out


def _speed(sx: np.ndarray, sy: np.ndarray, el: np.ndarray, lap_s: float, k: int = 5) -> tuple[np.ndarray, np.ndarray]:
    """Nokta i -> i+1 mesafesi ve dairesel yumuşatılmış hız (birim/sn)."""
    d = np.hypot(np.roll(sx, -1) - sx, np.roll(sy, -1) - sy)
    v = d / np.maximum(np.diff(np.r_[el, lap_s]), 1e-3)
    return d, np.convolve(np.r_[v[-k:], v, v[:k]], np.ones(k) / k, "same")[k:-k]


def corner_mask(v: np.ndarray, prom: float = 0.08, depth: float = 0.6, w: int = 5) -> np.ndarray:
    """Viraj = belirgin hız çukuru (apeks) çevresi: çukurdan, iki yandaki tepeye olan farkın
    `depth` oranına kadar uzanan bölge. Tepe-çukur farkı < prom*vmax ise viraj sayılmaz (düzlük kıvrımı)."""
    n = len(v)
    pad = np.r_[v[-w:], v, v[:w]]
    win = np.lib.stride_tricks.sliding_window_view(pad, 2 * w + 1)
    tr = list(np.flatnonzero(v <= win.min(1)))
    while len(tr) > 1:
        seg = lambda a, b: v[np.arange(a, b + (n if b <= a else 0)) % n]
        pk = [seg(tr[i - 1], tr[i]).max() for i in range(len(tr))]  # tr[i] solundaki tepe
        pr = [min(pk[i], pk[(i + 1) % len(tr)]) - v[tr[i]] for i in range(len(tr))]
        j = int(np.argmin(pr))
        if pr[j] >= prom * v.max():
            break
        tr.pop(j)
    m = np.zeros(n, bool)
    if len(tr) < 2:
        return m
    for i, t in enumerate(tr):
        for step, peak in ((-1, pk[i]), (1, pk[(i + 1) % len(tr)])):
            lim, j = v[t] + depth * (peak - v[t]), t
            while v[j % n] < lim and not m[j % n]:
                m[j % n] = True
                j += step
    return m


def track_segments(sx: np.ndarray, sy: np.ndarray, el: np.ndarray, lap_s: float, min_len: int = 3) -> list[list]:
    """Referans turun hız profilinden düzlük (D) / viraj (V) blokları: [tür, i0, i1, uzunluk]."""
    d, v = _speed(sx, sy, el, lap_s)
    return [["V" if c else "D", a, b, float(d[a:b].sum())] for c, a, b in _runs(corner_mask(v), min_len)]


def track_outline(loc: list[dict], lap: dict, n: int = 240) -> dict | None:
    """Tek turun x/y noktalarını 0..1000 kutuya ölçekler; s = sektör sınır indeksleri,
    seg = viraj/düzlük blokları, tf = ölçek (diğer pilotların konumunu aynı düzleme taşımak için)."""
    el, xs, ys = _loc_pts(loc, lap)
    if len(el) < 30:
        return None
    b1, b2 = lap["duration_sector_1"], lap["duration_sector_1"] + lap["duration_sector_2"]
    step = max(1, len(el) // n)
    el, xs, ys = el[::step], xs[::step], ys[::step]
    span = max(np.ptp(xs), np.ptp(ys)) or 1.0
    sx, sy = (xs - xs.min()) / span * 1000, (ys.max() - ys) / span * 1000  # y ekranda aşağı
    return {"w": round(float(sx.max())), "h": round(float(sy.max())),
            "pts": [[round(float(a)), round(float(b))] for a, b in zip(sx, sy)],
            "s": [int(np.searchsorted(el, b1)), int(np.searchsorted(el, b2))],
            "seg": track_segments(sx, sy, el, lap["lap_duration"]),
            "tf": [float(xs.min()), float(ys.max()), float(span)]}


def mini_times(loc: list[dict], lap: dict, outline: dict) -> list[float] | None:
    """Pilotun tek turunu pist çizgisine izdüşürüp her viraj/düzlük bloğunun süresini (sn) verir.
    Blok süreleri toplamı = tur süresi."""
    el, xs, ys = _loc_pts(loc, lap)
    if len(el) < 30:
        return None
    x0, y0, span = outline["tf"]
    q = np.c_[(xs - x0) / span * 1000, (y0 - ys) / span * 1000]
    P = np.array(outline["pts"], float)
    n = len(P)
    seg_a, seg_b = P, np.roll(P, -1, axis=0)
    ab = seg_b - seg_a
    L2 = np.maximum((ab ** 2).sum(1), 1e-9)
    # her örnek için en yakın çizgi parçası ve parça içi kesir
    rel = q[:, None, :] - seg_a[None, :, :]
    f = np.clip((rel * ab[None]).sum(2) / L2[None], 0, 1)
    dist = ((rel - f[..., None] * ab[None]) ** 2).sum(2)
    k = dist.argmin(1)
    pos = k + f[np.arange(len(k)), k]
    dur = lap["lap_duration"]
    pos[(el < 0.15 * dur) & (pos > 0.7 * n)] -= n
    pos[(el > 0.85 * dur) & (pos < 0.3 * n)] += n
    pos = np.maximum.accumulate(np.r_[0.0, pos, float(n)])
    tt = np.r_[0.0, el, dur]
    keep = np.r_[True, np.diff(pos) > 0]
    bounds = [s[1] for s in outline["seg"]] + [n]
    tb = np.interp(bounds, pos[keep], tt[keep])
    tb[0], tb[-1] = 0.0, dur
    return [float(x) for x in np.diff(tb)]


def jolpica_laps(pages: list[dict]) -> dict[str, dict[int, float]]:
    """Jolpica laps sayfaları -> {driverId: {tur: saniye}}."""
    out: dict[str, dict[int, float]] = {}
    for p in pages:
        for rc in p["MRData"]["RaceTable"]["Races"]:
            for lap in rc["Laps"]:
                for t in lap["Timings"]:
                    m, _, sec = t["time"].rpartition(":")
                    out.setdefault(t["driverId"], {})[int(lap["number"])] = int(m or 0) * 60 + float(sec)
    return out


def lap_gaps(rows: list[dict], jresults: list[dict]) -> int:
    """Pilotun tamamladığı turlar içinde süresi olmayan tur sayısı (1. tur hariç)."""
    done = {r["Driver"].get("code"): int(r["laps"]) for r in jresults}
    return sum(1 for row in rows for i in range(1, done.get(row["code"], 0)) if row["laps"][i] is None)


def _red_wait(p: dict, red: list[list[int]]) -> bool:
    """Kırmızı bayrakta pitte bekleme (pit stop değil). Tur geride araçlar bir tur önce girer; normal pit (<60 sn) korunur."""
    lane = p.get("lane_duration")
    return any(a - 1 <= p["lap_number"] <= b for a, b in red) and not (lane and lane < 60)


def race(rd: int, jrace: dict, drivers: list[dict], laps: list[dict], stints: list[dict],
         pits: list[dict], outline: dict | None = None, mini: dict | None = None,
         rc: list[dict] | None = None, jlaps: dict | None = None) -> dict:
    """Tek yarış detayı; satırlar Jolpica sonuç sırasıyla. jlaps: OpenF1 boşluğunda Jolpica tur süresi."""
    results = jrace["Results"]
    n_laps = max(int(r["laps"]) for r in results)
    num = {d["name_acronym"]: d["driver_number"] for d in drivers}
    win_ms = next((int(r["Time"]["millis"]) for r in results if r["position"] == "1" and "Time" in r), None)
    ev = race_events(rc, results, n_laps) if rc is not None else None
    red = ev["red"] if ev else []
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
        for n, t in (jlaps or {}).get(r["Driver"]["driverId"], {}).items():
            if 0 < n <= n_laps and lap_arr[n - 1] is None:
                lap_arr[n - 1] = {"t": t, "c": comp.get(n), "pit": n in pit_laps}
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
                         for p in sorted(pit, key=lambda p: p["lap_number"])
                         if not _red_wait(p, red)],
            "total": total, "gap": gap, "gapTxt": txt})
    bests = [(x["best"], x["code"]) for x in rows if x["best"]]
    fast = min(bests, default=None)
    return {"round": rd, "fastest": {"code": fast[1], "t": fast[0]} if fast else None, "rows": rows,
            "outline": outline, "mini": mini, "ev": ev}


def _dname(d: dict) -> str:
    return f"{d['givenName']} {d['familyName']}"


def _year_runs(ys: list[int]) -> list[tuple[int, int]]:
    """Sıralı yıllardan kesintisiz aralıklar: [2002,2003,2016] → [(2002,2003),(2016,2016)]."""
    runs: list[list[int]] = []
    for y in ys:
        if runs and y == runs[-1][1] + 1:
            runs[-1][1] = y
        else:
            runs.append([y, y])
    return [(a, b) for a, b in runs]


def team_history(parts: list[dict], c_champs: dict[int, str], d_champs: dict[int, dict]) -> dict:
    """Jolpica kayıtlarından takım geçmişi, eski adlar dahil.

    parts: soy ağacı sırasıyla {id, name, lo, hi, seasons, wins, podiums, drivers};
    lo/hi (yıl, opsiyonel) o kaydın takıma ait yıllarını sınırlar. podiums/drivers aralığa göre hazır gelir.
    """
    inr = lambda p, y: (p.get("lo") or 0) <= y <= (p.get("hi") or 9999)
    years: set[int] = set()
    names, titles, dt, wins_n, pod = [], [], [], 0, 0
    win_by: dict[str, dict] = {}
    drv: dict[str, str] = {}
    for p in parts:
        ys = sorted({int(s["season"]) for s in p["seasons"] if inr(p, int(s["season"]))})
        if not ys:
            continue
        years.update(ys)
        for a, b in _year_runs(ys):
            names.append({"name": p["name"], "from": a, "to": b})
        for r in p["wins"]:
            y = int(r["season"])
            if not inr(p, y):
                continue
            d = r["Results"][0]["Driver"]
            w = win_by.setdefault(d["driverId"], {"name": _dname(d), "n": 0, "from": y, "to": y})
            w["n"] += 1
            w["from"], w["to"] = min(w["from"], y), max(w["to"], y)
            wins_n += 1
        pod += p["podiums"]
        for d in p["drivers"]:
            drv.setdefault(d["driverId"], _dname(d))
        titles += [{"y": y, "as": p["name"]} for y, c in c_champs.items() if c == p["id"] and inr(p, y)]
        dt += [{"y": y, "name": _dname(s["Driver"]), "as": p["name"]} for y, s in d_champs.items()
               if inr(p, y) and any(c["constructorId"] == p["id"] for c in s.get("Constructors", []))]
    ys = sorted(years)
    return {"first": ys[0] if ys else None, "seasons": len(ys), "wins": wins_n, "podiums": pod,
            "names": sorted(names, key=lambda n: (n["from"], n["to"])), "titles": sorted(titles, key=lambda t: t["y"]), "dTitles": sorted(dt, key=lambda t: t["y"]),
            "winners": sorted(win_by.values(), key=lambda w: (-w["n"], w["from"])),
            "drivers": list(drv.values())}


_INC = re.compile(r"^(?:TURN (\d+) )?INCIDENT INVOLVING CARS? (.+?) NOTED(?: - (.+))?$")


def race_events(rc: list[dict], results: list[dict], n_laps: int) -> dict:
    """Yarış kontrol mesajlarından tur bazlı olaylar: SC/VSC/kırmızı bayrak aralıkları, sarı bayrak turları, olaylar, DNF'ler."""
    rc = sorted((m for m in rc if m.get("lap_number")), key=lambda m: m["date"])
    spans: dict[str, list[list[int]]] = {"sc": [], "vsc": [], "red": []}
    open_: dict[str, int] = {}

    def start(k: str, lap: int) -> None:
        open_.setdefault(k, lap)

    def end(k: str, lap: int) -> None:
        if k in open_:
            spans[k].append([open_.pop(k), lap])

    yellow: set[int] = set()
    inc = []
    for m in rc:
        msg, lap, flag = m["message"].upper(), m["lap_number"], m.get("flag")
        if m["category"] == "SafetyCar":
            vsc = "VSC" in msg or "VIRTUAL" in msg
            k = "vsc" if vsc else "sc"
            if "DEPLOYED" in msg:
                start(k, lap)
            elif "ENDING" in msg or "IN THIS LAP" in msg:
                end(k, lap)
        elif flag == "RED" or msg.startswith("RED FLAG"):  # 2026: flag boş, yalnız mesaj
            start("red", lap)
        elif "red" in open_ and (flag == "GREEN" or "WILL RESUME" in msg or "RESUMED" in msg):
            end("red", lap)
        elif flag in ("YELLOW", "DOUBLE YELLOW"):
            yellow.add(lap)
        elif (g := _INC.match(msg)) and not msg.startswith("FIA"):
            cars = re.findall(r"\(([A-Z]{3})\)", g.group(2))
            inc.append({"lap": lap, "turn": int(g.group(1)) if g.group(1) else None, "cars": cars,
                        "why": (g.group(3) or "").capitalize() or None})
    for k in list(open_):
        end(k, n_laps)
    dnf = [{"lap": int(r["laps"]) or 1, "code": r["Driver"].get("code"), "why": r["status"]}
           for r in results if is_dnf(r["status"])]
    return {**spans, "yellow": sorted(yellow), "inc": inc, "dnf": dnf}
