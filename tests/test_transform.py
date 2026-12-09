import json
from datetime import date
from pathlib import Path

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
