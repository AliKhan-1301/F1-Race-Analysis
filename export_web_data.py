"""Write docs/model.json for the web simulator: fitted model, real McLaren lap times,
and Python's own lap times for reference strategies so the JS port can be checked against them.

Run: python export_web_data.py  (then: node test_sim.mjs)
"""
import json

import numpy as np

from f1helpers import add_stints, clean_laps, fuel_corrected, load_laps, load_pitstops
from strategy_sim import enumerate_strategies, fit_degradation, lap_times, rank_strategies

SEASON, ROUND, TOTAL_LAPS = 2025, 14, 70
COMPOUNDS = {"norris": ["MEDIUM", "HARD"], "piastri": ["MEDIUM", "HARD", "HARD"]}  # same as strategy.ipynb
FUEL = 0.03 * 110 / 70

laps = add_stints(load_laps(SEASON, ROUND), load_pitstops(SEASON, ROUND), COMPOUNDS)
stops = load_pitstops(SEASON, ROUND)


def pit_loss(drv, in_lap):
    """Same measurement as strategy.ipynb: in-lap + out-lap minus two normal laps."""
    g = laps[laps["Driver"] == drv].set_index("LapNumber")["LapSeconds"]
    ref = float(np.median([g[in_lap - 2], g[in_lap - 1], g[in_lap + 2], g[in_lap + 3]]))
    return g[in_lap] + g[in_lap + 1] - 2 * ref


PIT_LOSS = float(np.mean([pit_loss(d, l) for d, l in stops[stops["Driver"].isin(COMPOUNDS)][["Driver", "Lap"]].values]))
deg, base_lap = fit_degradation(fuel_corrected(clean_laps(laps), FUEL))
model = dict(base_lap=float(base_lap), deg={c: [float(o), float(s)] for c, (o, s) in deg.items()},
             pit_loss=PIT_LOSS, fuel_effect=FUEL)

plans = {"norris": [["MEDIUM", 31], ["HARD", 39]], "piastri": [["MEDIUM", 18], ["HARD", 27], ["HARD", 25]]}
ranked = rank_strategies(enumerate_strategies(TOTAL_LAPS, list(deg), max_stops=2, min_stint=10), **model)
check = {name: {"strategy": s, "lap_times": lap_times(s, **model).tolist()} for name, s in plans.items()}
check["best"] = {"strategy": [[c, n] for c, n in ranked["Stints"].iloc[0]], "race_time": float(ranked["RaceTime"].iloc[0])}

real = laps.pivot(index="LapNumber", columns="Driver", values="LapSeconds")
out = {"total_laps": TOTAL_LAPS, "model": model, "plans": plans,
       "real_laps": {d: real[d].round(3).tolist() for d in plans}, "python_check": check}
with open("docs/model.json", "w") as f:
    json.dump(out, f, indent=1)
print("wrote docs/model.json; best:", ranked["Strategy"].iloc[0], round(ranked["RaceTime"].iloc[0], 3))
