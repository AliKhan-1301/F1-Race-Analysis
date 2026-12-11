"""Race strategy simulator. Feeds on the degradation you measure in analysis.ipynb.

A strategy is a list of (compound, laps) stints, e.g. [("MEDIUM", 30), ("HARD", 40)].
"""
from itertools import product

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd


def fit_degradation(laps, y="FuelCorrected"):
    """Per compound: (offset, slope) of lap time vs TyreLife, relative to the fastest compound's offset."""
    # shortcut: straight-line degradation, upgrade to a quadratic fit if your residuals show a cliff
    fits = {c: np.polyfit(g["TyreLife"], g[y], 1) for c, g in laps.groupby("Compound") if len(g) >= 3}
    base = min(b for _, b in fits.values())
    return {c: (b - base, m) for c, (m, b) in fits.items()}, base


def lap_times(strategy, base_lap, deg, pit_loss, fuel_effect, start_tyre_age=0):
    """Lap-by-lap times in seconds. Pit loss is added to the in-lap of every stint but the last."""
    times = []
    for i, (compound, n) in enumerate(strategy):
        offset, slope = deg[compound]
        age0 = start_tyre_age if i == 0 else 0
        for age in range(age0 + 1, age0 + n + 1):
            lap_no = len(times) + 1
            times.append(base_lap + offset + slope * age - fuel_effect * (lap_no - 1))
        if i < len(strategy) - 1:
            times[-1] += pit_loss
    return np.array(times)


def enumerate_strategies(total_laps, compounds, max_stops=2, min_stint=8, step=1):
    """Every strategy up to max_stops that uses at least two different compounds (dry-race rule)."""
    out = []
    for stops in range(1, max_stops + 1):
        for comps in product(compounds, repeat=stops + 1):
            if len(set(comps)) < 2:
                continue
            for cuts in product(range(min_stint, total_laps, step), repeat=stops):
                if list(cuts) != sorted(set(cuts)):
                    continue
                lens = np.diff([0, *cuts, total_laps])
                if lens.min() >= min_stint:
                    out.append(list(zip(comps, lens.tolist())))
    return out


def rank_strategies(strategies, **model):
    """Total race time for each strategy, fastest first."""
    rows = [{"Strategy": " / ".join(f"{c[0]}{n}" for c, n in s), "Stops": len(s) - 1,
             "RaceTime": lap_times(s, **model).sum(), "Stints": s} for s in strategies]
    df = pd.DataFrame(rows).sort_values("RaceTime", ignore_index=True)
    df["GapToBest"] = df["RaceTime"] - df["RaceTime"].iloc[0]
    return df


def plot_gap(strategy_a, strategy_b, labels=("A", "B"), **model):
    """Cumulative gap of B to A per lap. Positive means B is behind."""
    gap = np.cumsum(lap_times(strategy_b, **model)) - np.cumsum(lap_times(strategy_a, **model))
    ax = plt.subplots(figsize=(10, 4))[1]
    ax.plot(np.arange(1, len(gap) + 1), gap)
    ax.axhline(0, lw=0.5, color="grey")
    ax.set_xlabel("Lap")
    ax.set_ylabel(f"{labels[1]} gap to {labels[0]} (s)")
    return ax, gap


if __name__ == "__main__":
    m = dict(base_lap=80.0, deg={"SOFT": (0.0, 0.10), "HARD": (0.6, 0.02)}, pit_loss=20.0, fuel_effect=0.0)
    t = lap_times([("SOFT", 2), ("HARD", 2)], **m)
    assert np.allclose(t, [80.1, 80.2 + 20, 80.62, 80.64]), t
    assert np.isclose(lap_times([("HARD", 3)], **{**m, "fuel_effect": 0.1})[2], 80.66 - 0.2)

    strats = enumerate_strategies(20, ["SOFT", "HARD"], max_stops=2, min_stint=5)
    assert all(sum(n for _, n in s) == 20 and len({c for c, _ in s}) >= 2 for s in strats)
    assert [("SOFT", 5), ("HARD", 15)] in strats and [("SOFT", 20)] not in strats

    ranked = rank_strategies(strats, **m)
    assert ranked["Stops"].iloc[0] == 1  # 20 s pit loss never pays back over 20 laps

    laps = pd.DataFrame({"Compound": ["SOFT"] * 3 + ["HARD"] * 3, "TyreLife": [1, 2, 3] * 2,
                         "FuelCorrected": [80.1, 80.2, 80.3, 80.62, 80.64, 80.66]})
    deg, base = fit_degradation(laps)
    assert np.isclose(base, 80.0) and np.allclose(deg["HARD"], (0.6, 0.02))
    print("self-check passed")
