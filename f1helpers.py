"""Load, clean and plot race lap data from the free Jolpica (Ergast) API.

F1's live-timing feed now needs an F1 TV subscription, so this uses lap times and
pit stops from Jolpica and tyre compounds entered by hand from cited race reports.
"""
import json
from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd
import requests

API = "https://api.jolpi.ca/ergast/f1"
COMPOUND_COLOURS = {"SOFT": "#da291c", "MEDIUM": "#ffd12e", "HARD": "#9a9a9a"}


def _get_all(path, key, cache_dir="cache"):
    """Fetch every page of a Jolpica endpoint (100 rows a page), cached on disk."""
    cache = Path(cache_dir) / (path.replace("/", "_") + ".json")
    if cache.exists():
        return json.loads(cache.read_text())
    rows, offset = [], 0
    while True:
        r = requests.get(f"{API}/{path}.json", params={"limit": 100, "offset": offset}, timeout=30)
        r.raise_for_status()
        data = r.json()["MRData"]
        races = data["RaceTable"]["Races"]
        rows += [x for race in races for x in race[key]]
        offset += 100
        if offset >= int(data["total"]):
            break
    cache.parent.mkdir(exist_ok=True)
    cache.write_text(json.dumps(rows))
    return rows


def load_laps(season, rnd):
    """One row per driver per lap: Driver, LapNumber, LapSeconds, Position."""
    rows = [{"Driver": t["driverId"], "LapNumber": int(lap["number"]),
             "LapSeconds": _to_seconds(t["time"]), "Position": int(t["position"])}
            for lap in _get_all(f"{season}/{rnd}/laps", "Laps") for t in lap["Timings"]]
    return pd.DataFrame(rows)


def load_pitstops(season, rnd):
    """One row per stop: Driver, Lap (the in-lap), Stop number, PitSeconds (pit-lane time)."""
    rows = [{"Driver": p["driverId"], "Lap": int(p["lap"]), "Stop": int(p["stop"]),
             "PitSeconds": float(p["duration"])} for p in _get_all(f"{season}/{rnd}/pitstops", "PitStops")]
    return pd.DataFrame(rows)


def _to_seconds(t):
    m, s = t.split(":") if ":" in t else ("0", t)
    return int(m) * 60 + float(s)


def add_stints(laps, pitstops, compounds):
    """Add Stint, Compound, TyreLife, PitIn and PitOut.

    compounds: {driver: [compound of stint 1, stint 2, ...]}. Drivers missing from it are dropped.
    Assumes new tyres at every stop and at the start.
    """
    out = []
    for drv, g in laps[laps["Driver"].isin(compounds)].groupby("Driver"):
        g = g.sort_values("LapNumber").copy()
        in_laps = sorted(pitstops.loc[pitstops["Driver"] == drv, "Lap"])
        if len(in_laps) + 1 != len(compounds[drv]):
            raise ValueError(f"{drv}: {len(in_laps)} stops but {len(compounds[drv])} compounds given")
        g["Stint"] = 1 + g["LapNumber"].apply(lambda n: sum(n > p for p in in_laps))
        g["Compound"] = g["Stint"].map(lambda s: compounds[drv][s - 1])
        g["TyreLife"] = g.groupby("Stint").cumcount() + 1
        g["PitIn"] = g["LapNumber"].isin(in_laps)
        g["PitOut"] = g["LapNumber"].isin([p + 1 for p in in_laps])
        out.append(g)
    return pd.concat(out, ignore_index=True)


def clean_laps(laps, slow_factor=1.07):
    """Drop lap 1, pit in/out laps, and laps slower than slow_factor x the driver's median.

    shortcut: the median filter stands in for track status (Jolpica has none), so a long
    safety car would need its laps removed by number instead.
    """
    keep = (laps["LapNumber"] > 1) & ~laps["PitIn"] & ~laps["PitOut"]
    med = laps.groupby("Driver")["LapSeconds"].transform("median")
    return laps[keep & (laps["LapSeconds"] < slow_factor * med)].copy()


def fuel_corrected(laps, seconds_per_lap_of_fuel):
    """Add FuelCorrected: lap time as if every lap ran on lap 1's fuel load."""
    laps = laps.copy()
    laps["FuelCorrected"] = laps["LapSeconds"] + (laps["LapNumber"] - 1) * seconds_per_lap_of_fuel
    return laps


def plot_stints(laps, y="FuelCorrected", ax=None):
    """Lap time against tyre age, one line per driver stint, coloured by compound."""
    ax = ax or plt.subplots(figsize=(10, 5))[1]
    styles = dict(zip(sorted(laps["Driver"].unique()), ["-", "--", ":", "-."]))
    for (drv, stint), g in laps.groupby(["Driver", "Stint"]):
        comp = g["Compound"].iloc[0]
        ax.plot(g["TyreLife"], g[y], ls=styles.get(drv, "-"), marker="o", ms=3,
                color=COMPOUND_COLOURS.get(comp, "black"), label=f"{drv} stint {stint} ({comp})")
    ax.set_xlabel("Tyre age (laps)")
    ax.set_ylabel(f"{y} (s)")
    ax.legend(fontsize=8)
    return ax


if __name__ == "__main__":
    assert _to_seconds("1:21.500") == 81.5 and _to_seconds("59.1") == 59.1
    laps = pd.DataFrame({"Driver": ["a"] * 6, "LapNumber": range(1, 7), "LapSeconds": [90.0] * 6})
    pits = pd.DataFrame({"Driver": ["a"], "Lap": [3]})
    s = add_stints(laps, pits, {"a": ["MEDIUM", "HARD"]})
    assert s["Stint"].tolist() == [1, 1, 1, 2, 2, 2]
    assert s["TyreLife"].tolist() == [1, 2, 3, 1, 2, 3]
    assert s["Compound"].tolist() == ["MEDIUM"] * 3 + ["HARD"] * 3
    assert clean_laps(s)["LapNumber"].tolist() == [2, 5, 6]
    assert fuel_corrected(s, 0.05)["FuelCorrected"].iloc[-1] == 90.25
    print("self-check passed")
