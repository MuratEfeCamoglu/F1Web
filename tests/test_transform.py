import json
from datetime import date
from pathlib import Path

import numpy as np
import pytest

from pipeline import transform as T

FX = Path(__file__).parent / "fixtures"
JO = json.loads((FX / "jolpica_r1.json").read_text())
OF = json.loads((FX / "openf1_r1.json").read_text())


@pytest.fixture
def season():
    colors = T.team_colors(JO["race"], OF["drivers"])
    return T.season(2026, JO["schedule"], [JO["race"]], colors, {}, date(2026, 3, 20))


@pytest.fixture
def race():
    return T.race(1, JO["race"], OF["drivers"], OF["laps"], OF["stints"], OF["pit"])


def test_season_shape_and_cancelled(season):
    assert [r["round"] for r in season["races"]] == [1, 2]  # R3 gelecekte
    assert season["races"][1]["cancelled"] and season["races"][1]["results"] == []
    assert not season["races"][0]["cancelled"]
    assert season["periods"] == [[1], [], [], []]
    assert {"id", "gp", "circuit", "cc", "laps", "km"} <= season["tracks"][0].keys()
    assert season["tracks"][0]["gp"] == "Avustralya" and season["tracks"][0]["laps"] == 58
    assert season["teams"][0]["color"].startswith("#") and season["teams"][0]["car"] is None


def test_periods_split():
    sched = [{"round": str(i), "date": "2026-01-01", "Circuit": JO["schedule"][0]["Circuit"]} for i in range(1, 12)]
    races = [{**JO["race"], "round": str(i)} for i in range(1, 12)]
    p = T.season(2026, sched, races, {}, {}, date(2026, 12, 1))["periods"]
    assert [len(x) for x in p] == [3, 3, 3, 2] and sum(p, []) == list(range(1, 12))


def test_dnf_and_lapped(season):
    rows = {r["code"]: r for r in season["races"][0]["results"]}
    assert rows["RUS"]["pos"] == 1 and not rows["RUS"]["dnf"] and rows["RUS"]["points"] == 25
    assert not rows["BEA"]["dnf"] and rows["BEA"]["pos"] == rows["BEA"]["order"]
    assert rows["ALO"]["dnf"] and rows["ALO"]["pos"] is None and rows["ALO"]["dnfLap"] == 21
    assert not T.is_dnf("+1 Lap") and not T.is_dnf("+2 Laps") and T.is_dnf("Retired")


def test_race_laps_and_compounds(race):
    row = race["rows"][0]
    assert row["code"] == "RUS" and len(row["laps"]) == 58
    assert row["laps"][1]["t"] == 85.007 and row["laps"][1]["c"] == "M" and row["laps"][1]["pit"] is False
    assert row["laps"][11]["c"] == "H" and row["laps"][11]["pit"] is True  # pit lap_number = 12
    assert row["stints"] == [{"c": "M", "from": 1, "to": 11}, {"c": "H", "from": 12, "to": 58}]
    assert row["pitStops"][0] == {"lap": 12, "still": 2.3, "lane": 17.794}
    assert row["best"] == min(x["t"] for x in row["laps"] if x) and len(row["sectors"]) == 3
    assert race["fastest"]["t"] == min(r["best"] for r in race["rows"] if r["best"])


def test_gap_texts(race):
    txt = {r["code"]: r for r in race["rows"]}
    assert txt["RUS"]["gapTxt"] == "1:23:06.801" and txt["RUS"]["gap"] == 0
    assert txt["ANT"]["gapTxt"].startswith("+") and txt["ANT"]["gapTxt"].endswith("s")
    assert txt["BEA"]["gapTxt"] == "+1 Tur" and txt["BEA"]["gap"] is None
    assert txt["ALO"]["gapTxt"] == "DNF · T21" and txt["ALO"]["total"] is None
    assert [r["code"] for r in race["rows"]] == ["RUS", "ANT", "BEA", "ALO"]


def test_match_session():
    s = T.match_session(OF["sessions"], "2026-03-08")
    assert s and s["session_key"] == 11234
    assert T.match_session(OF["sessions"], "2026-06-01") is None


def test_track_km_from_meta():
    colors = {}
    cid = JO["schedule"][0]["Circuit"]["circuitId"]
    s = T.season(2026, JO["schedule"], [JO["race"]], colors, {"km": {"2026": {cid: 5.278}}}, date(2026, 3, 20))
    t = next(x for x in s["tracks"] if x["id"] == cid)
    assert t["km"] == 5.278
    s25 = T.season(2025, JO["schedule"], [JO["race"]], colors, {"km": {"2026": {cid: 5.278}}}, date(2026, 3, 20))
    assert all(x["km"] is None for x in s25["tracks"])


def _sprint(rd, rows):
    return {"round": str(rd), "SprintResults": [
        {"Driver": {"code": c, "driverId": c.lower()}, "points": p} for c, p in rows]}


def test_sprint_points_added_per_driver():
    res0 = JO["race"]["Results"]
    c0 = res0[0]["Driver"]["code"]
    s = T.season(2026, JO["schedule"], [JO["race"]], {}, {}, date(2026, 3, 20), [_sprint(1, [(c0, "8"), ("ZZZ", "1")])])
    rows = s["races"][0]["results"]
    assert rows[0]["spts"] == 8
    assert all(r["spts"] == 0 for r in rows[1:])


def test_merge_results_sprint_key():
    page = {"MRData": {"RaceTable": {"Races": [_sprint(2, [("AAA", "3")])]}}}
    page2 = {"MRData": {"RaceTable": {"Races": [_sprint(2, [("BBB", "2")])]}}}
    out = T.merge_results([page, page2], "SprintResults")
    assert len(out) == 1 and len(out[0]["SprintResults"]) == 2


def test_media_urls():
    m = T.team_media(2026, "mclaren")
    assert m["logo"].endswith("/2026/mclaren/2026mclarenlogowhite.webp")
    assert T.team_media(2026, None) == {"logo": None, "carImg": None}
    assert T.driver_img(2026, "ferrari", "lewham01").endswith("/ferrari/lewham01/2026ferrarilewham01right.webp")
    assert T.driver_img(2026, "ferrari", None) is None


def test_track_outline_sectors():
    lap = {"date_start": "2026-01-01T00:00:00+00:00", "lap_duration": 90.0,
           "duration_sector_1": 30.0, "duration_sector_2": 30.0, "duration_sector_3": 30.0}
    loc = [{"date": f"2026-01-01T00:00:{i // 10:02d}.{i % 10}00000+00:00" if i < 600 else
            f"2026-01-01T00:01:{(i - 600) // 10:02d}.{i % 10}00000+00:00",
            "x": i, "y": (i * 7) % 50} for i in range(1, 900)]
    o = T.track_outline(loc, lap, n=900)
    assert o["w"] == 1000 and 0 < o["s"][0] < o["s"][1] < len(o["pts"])
    assert abs(o["s"][0] - 300) < 3 and abs(o["s"][1] - 600) < 3
    assert T.track_outline(loc[:10], lap) is None


def test_corner_mask_dips():
    v = np.full(200, 80.0)
    v[40:60] = 80 - 40 * np.sin(np.linspace(0, np.pi, 20))   # gerçek viraj
    v[120:140] = 80 - 30 * np.sin(np.linspace(0, np.pi, 20))
    v[170:176] = 78.0                                         # küçük kıvrım: viraj değil
    m = T.corner_mask(v)
    assert m[50] and m[130] and not m[0] and not m[90] and not m[173]


def _circle_loc(t0, dur, frac_at):
    """Daire üzerinde tur; frac_at(t) = turun tamamlanan oranı."""
    from datetime import datetime, timedelta
    out = []
    for i in range(int(dur * 4) + 1):
        t = i / 4
        a = 2 * np.pi * frac_at(t)
        out.append({"date": (datetime.fromisoformat(t0) + timedelta(seconds=t)).isoformat(),
                    "x": 1000 * np.cos(a), "y": 1000 * np.sin(a)})
    return out


def test_mini_times_split_and_sum():
    t0 = "2026-01-01T00:00:00+00:00"
    ref = {"date_start": t0, "lap_duration": 60.0, "duration_sector_1": 20.0, "duration_sector_2": 20.0}
    o = T.track_outline(_circle_loc(t0, 60, lambda t: t / 60), ref)
    n = len(o["pts"])
    o["seg"] = [["D", 0, n // 2, 1.0], ["V", n // 2, n, 1.0]]
    slow = {"date_start": t0, "lap_duration": 65.0}   # ilk yarı 35 sn, ikinci yarı 30 sn
    m = T.mini_times(_circle_loc(t0, 65, lambda t: t / 70 if t <= 35 else 0.5 + (t - 35) / 60), slow, o)
    assert abs(sum(m) - 65.0) < 1e-6
    assert abs(m[0] - 35) < 0.6 and abs(m[1] - 30) < 0.6


def test_frozen_location_rejected():
    t0 = "2026-01-01T00:00:00+00:00"
    loc = [{"date": f"2026-01-01T00:00:{i // 4:02d}.{(i % 4) * 25:02d}0000+00:00", "x": 5, "y": 5} for i in range(200)]
    assert T.track_outline(loc, {"date_start": t0, "lap_duration": 50.0, "duration_sector_1": 1, "duration_sector_2": 1}) is None


def test_team_history():
    drv = lambda g, f, i: {"givenName": g, "familyName": f, "driverId": i}
    ham, but = drv("Lewis", "Hamilton", "ham"), drv("Jenson", "Button", "but")
    wins = [{"season": "2014", "Results": [{"Driver": ham}]}, {"season": "2015", "Results": [{"Driver": ham}]}]
    honda_w = [{"season": "1965", "Results": [{"Driver": drv("Richie", "Ginther", "gin")}]},
               {"season": "2006", "Results": [{"Driver": but}]}]
    dc = {2014: {"Driver": ham, "Constructors": [{"constructorId": "mercedes"}]},
          2009: {"Driver": but, "Constructors": [{"constructorId": "brawn"}]}}
    parts = [{"id": "honda", "name": "Honda", "lo": 2006, "hi": 2008, "seasons": [{"season": "1965"}, {"season": "2006"}],
              "wins": honda_w, "podiums": 3, "drivers": [but]},
             {"id": "brawn", "name": "Brawn", "seasons": [{"season": "2009"}], "wins": [], "podiums": 15, "drivers": [but]},
             {"id": "mercedes", "name": "Mercedes", "seasons": [{"season": "2014"}, {"season": "2015"}],
              "wins": wins, "podiums": 7, "drivers": [ham]}]
    h = T.team_history(parts, {2009: "brawn", 2014: "mercedes", 2010: "red_bull"}, dc)
    assert h["first"] == 2006 and h["seasons"] == 4 and h["wins"] == 3 and h["podiums"] == 25
    assert h["names"][0] == {"name": "Honda", "from": 2006, "to": 2006}
    assert [t["y"] for t in h["titles"]] == [2009, 2014] and h["titles"][0]["as"] == "Brawn"
    assert h["dTitles"][0] == {"y": 2009, "name": "Jenson Button", "as": "Brawn"}
    assert h["winners"][0] == {"name": "Lewis Hamilton", "n": 2, "from": 2014, "to": 2015}
    assert h["drivers"] == ["Jenson Button", "Lewis Hamilton"]
    assert T._year_runs([1954, 1955, 2010, 2011, 2013]) == [(1954, 1955), (2010, 2011), (2013, 2013)]


def test_race_events():
    m = lambda lap, cat, msg, flag=None, t=0: {"lap_number": lap, "category": cat, "message": msg, "flag": flag, "date": f"2026-01-01T00:{lap:02d}:{t:02d}"}
    rc = [m(3, "SafetyCar", "SAFETY CAR DEPLOYED"), m(6, "SafetyCar", "SAFETY CAR IN THIS LAP"),
          m(10, "SafetyCar", "VSC DEPLOYED"), m(11, "SafetyCar", "VSC ENDING"),
          m(20, "Flag", "RED FLAG", "RED"), m(22, "Flag", "GREEN LIGHT - PIT EXIT OPEN", "GREEN"),
          m(2, "Flag", "YELLOW IN TRACK SECTOR 4", "YELLOW"),
          m(3, "Other", "TURN 4 INCIDENT INVOLVING CARS 1 (VER) AND 4 (NOR) NOTED - CAUSING A COLLISION", t=1),
          m(4, "Other", "FIA STEWARDS: TURN 4 INCIDENT INVOLVING CARS 1 (VER) AND 4 (NOR) UNDER INVESTIGATION"),
          m(30, "SafetyCar", "SAFETY CAR DEPLOYED")]
    res = [{"laps": "2", "status": "Accident", "Driver": {"code": "ALB"}}, {"laps": "40", "status": "Finished", "Driver": {"code": "VER"}}]
    ev = T.race_events(rc, res, 40)
    assert ev["sc"] == [[3, 6], [30, 40]] and ev["vsc"] == [[10, 11]] and ev["red"] == [[20, 22]]
    assert ev["yellow"] == [2]
    assert ev["inc"] == [{"lap": 3, "turn": 4, "cars": ["VER", "NOR"], "why": "Causing a collision"}]
    assert ev["dnf"] == [{"lap": 2, "code": "ALB", "why": "Accident"}]


def test_jolpica_lap_fallback():
    rus = next(r for r in JO["race"]["Results"] if r["Driver"]["code"] == "RUS")
    dn = next(d["driver_number"] for d in OF["drivers"] if d["name_acronym"] == "RUS")
    laps = [l for l in OF["laps"] if not (l["driver_number"] == dn and l["lap_number"] == 5)]
    row = lambda r: next(x for x in r["rows"] if x["code"] == "RUS")
    gap = T.race(1, JO["race"], OF["drivers"], laps, OF["stints"], OF["pit"])
    assert row(gap)["laps"][4] is None and T.lap_gaps(gap["rows"], JO["race"]["Results"]) >= 1
    page = {"MRData": {"RaceTable": {"Races": [{"Laps": [{"number": "5", "Timings": [
        {"driverId": rus["Driver"]["driverId"], "time": "1:25.500"}]}]}]}}}
    jl = T.jolpica_laps([page])
    assert jl[rus["Driver"]["driverId"]][5] == 85.5
    fix = T.race(1, JO["race"], OF["drivers"], laps, OF["stints"], OF["pit"], jlaps=jl)
    assert row(fix)["laps"][4] == {"t": 85.5, "c": "M", "pit": False}


def test_red_flag_text_and_pit_filter():
    rc = [{"date": "2026-01-01T15:00:00", "lap_number": 2, "category": "Other", "flag": None,
           "message": "RED FLAG - RACE SUSPENDED"},
          {"date": "2026-01-01T15:20:00", "lap_number": 3, "category": "Other", "flag": None,
           "message": "RACE WILL RESUME AT 15:33"}]
    assert T.race_events(rc, JO["race"]["Results"], 58)["red"] == [[2, 3]]
    dn = next(d["driver_number"] for d in OF["drivers"] if d["name_acronym"] == "RUS")
    pits = OF["pit"] + [{"driver_number": dn, "lap_number": 2, "stop_duration": None, "lane_duration": 1571.5}]
    r = T.race(1, JO["race"], OF["drivers"], OF["laps"], OF["stints"], pits, rc=rc)
    rus = next(x for x in r["rows"] if x["code"] == "RUS")
    assert [p["lap"] for p in rus["pitStops"]] == [12]
