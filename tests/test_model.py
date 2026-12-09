import numpy as np

from pipeline.model import add_features, build_predictions, results_frame


def _season(year: int, n_races: int, rng: np.random.Generator) -> dict:
    codes = [f"D{i:02d}" for i in range(10)]
    races = []
    for r in range(1, n_races + 1):
        grid = rng.permutation(10) + 1
        # finish order tracks driver skill (index) with noise -> learnable
        order = np.argsort(np.arange(10) + rng.normal(0, 1.5, 10)).argsort() + 1
        res = [{"code": c, "team": f"T{i // 2}", "grid": int(grid[i]), "order": int(order[i]),
                "pos": None if i == 9 and r % 4 == 0 else int(order[i])} for i, c in enumerate(codes)]
        races.append({"round": r, "track_id": f"trk{r}", "cancelled": False, "results": res})
    races.append({"round": n_races + 1, "track_id": "x", "cancelled": True, "results": []})
    return {"year": year, "races": races}


def test_features_do_not_leak_current_race():
    seasons = {2025: _season(2025, 4, np.random.default_rng(1))}
    df = add_features(results_frame(seasons))
    first = df[df["race"] == 0]
    # first race: no history -> form3 falls back to grid
    assert (first["form3"] == first["grid"]).all()
    d = df[df["code"] == "D00"].sort_values("race")
    assert d["form3"].iloc[1] == d["order"].iloc[0]


def test_build_predictions_shape_and_beats_baseline():
    rng = np.random.default_rng(0)
    out = build_predictions({2024: _season(2024, 12, rng), 2025: _season(2025, 12, rng)})
    p = out[2025]
    assert set(p) == {"model", "features", "races", "mae", "baseline_mae"}
    race = p["races"]["3"]
    assert sorted(r["pred"] for r in race["rows"]) == list(range(1, 11))
    assert 0 <= race["top3hit"] <= 3
    assert "13" not in p["races"]  # cancelled race skipped
    assert "1" not in out[2024]["races"]  # not enough history
    # grid is random noise here, so a learned model must beat the grid baseline
    assert p["mae"] < p["baseline_mae"]
