"""Walk-forward finishing-order prediction (GradientBoostingRegressor) from season.json dicts."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor

FEATURES = ["grid", "form3", "team_form3", "track_hist"]
MIN_TRAIN_RACES = 5


def results_frame(seasons: dict[int, dict]) -> pd.DataFrame:
    """One row per driver per completed race, in chronological order."""
    rows = [
        {"year": y, "round": rc["round"], "track": rc["track_id"], "code": x["code"], "team": x["team"],
         "grid": x["grid"], "order": x["order"], "pos": x["pos"], "n": len(rc["results"])}
        for y in sorted(seasons)
        for rc in seasons[y]["races"] if not rc["cancelled"] and rc["results"]
        for x in rc["results"]
    ]
    df = pd.DataFrame(rows)
    df["race"] = df.groupby(["year", "round"], sort=False).ngroup()
    # pit-lane start (grid 0) = back of the field
    df["grid"] = df["grid"].where(df["grid"] > 0, df["n"])
    return df.sort_values(["race", "order"], ignore_index=True)


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """Pre-race features only: every rolling stat is shifted so the current race never leaks in."""
    df = df.copy()
    df["form3"] = df.groupby("code")["order"].transform(lambda s: s.shift().rolling(3, min_periods=1).mean())
    team_race = df.groupby(["team", "race"], as_index=False)["order"].mean().sort_values("race")
    team_race["team_form3"] = team_race.groupby("team")["order"].transform(lambda s: s.shift().rolling(3, min_periods=1).mean())
    df = df.merge(team_race[["team", "race", "team_form3"]], on=["team", "race"], how="left")
    # same circuit, earlier seasons only
    df["track_hist"] = df.groupby(["code", "track"])["order"].transform(lambda s: s.shift().expanding().mean())
    mid = (df["n"] + 1) / 2
    df["form3"] = df["form3"].fillna(df["grid"])
    df["team_form3"] = df["team_form3"].fillna(mid)
    df["track_hist"] = df["track_hist"].fillna(df["form3"])
    return df


def _race_summary(race: pd.DataFrame, pred_rank: np.ndarray) -> dict:
    fin = race["pos"].notna().to_numpy()
    actual = race["pos"].to_numpy()
    rows = [
        {"code": c, "team": t, "pred": int(p), "actual": None if pd.isna(a) else int(a)}
        for c, t, p, a in zip(race["code"], race["team"], pred_rank, actual)
    ]
    rows.sort(key=lambda r: r["pred"])
    mae = float(np.abs(pred_rank[fin] - actual[fin].astype(float)).mean()) if fin.any() else None
    top3 = sum(1 for r in rows if r["pred"] <= 3 and r["actual"] and r["actual"] <= 3)
    return {"rows": rows, "mae": mae, "top3hit": top3}


def _rank(values: np.ndarray) -> np.ndarray:
    return pd.Series(values).rank(method="first").to_numpy().astype(int)


def build_predictions(seasons: dict[int, dict]) -> dict[int, dict]:
    df = add_features(results_frame(seasons))
    out = {y: {"model": "GradientBoostingRegressor", "features": FEATURES, "races": {}, "_m": [], "_b": []} for y in seasons}
    for race_id in range(MIN_TRAIN_RACES, df["race"].max() + 1):
        train, race = df[df["race"] < race_id], df[df["race"] == race_id]
        train = train[train["pos"].notna()]  # DNFs are noise for the finishing-position target
        model = GradientBoostingRegressor(n_estimators=100, max_depth=2, learning_rate=0.05, subsample=0.8, random_state=0)
        model.fit(train[FEATURES], train["pos"])
        pred = _rank(model.predict(race[FEATURES]))
        y, rnd = int(race["year"].iloc[0]), int(race["round"].iloc[0])
        summary = _race_summary(race, pred)
        base = _race_summary(race, _rank(race["grid"].to_numpy()))
        out[y]["races"][str(rnd)] = summary
        if summary["mae"] is not None:
            out[y]["_m"].append(summary["mae"])
            out[y]["_b"].append(base["mae"])
    for y, o in out.items():
        m, b = o.pop("_m"), o.pop("_b")
        o["mae"] = round(float(np.mean(m)), 3) if m else None
        o["baseline_mae"] = round(float(np.mean(b)), 3) if b else None
    return out
