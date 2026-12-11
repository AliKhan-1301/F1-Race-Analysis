"""Data loading and plotting helpers for the FastF1 race analysis.

The analysis itself lives in analysis.ipynb; these only fetch, clean and draw.
"""
from pathlib import Path

import fastf1
import fastf1.plotting
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd


def load_race(year, gp, session="R", cache_dir="cache"):
    """Load a session with laps, telemetry and weather. Cached on disk after the first run."""
    Path(cache_dir).mkdir(exist_ok=True)
    fastf1.Cache.enable_cache(cache_dir)
    s = fastf1.get_session(year, gp, session)
    s.load()
    return s


def clean_laps(session, drivers=None):
    """Green-flag, accurate laps with no pit in/out laps, plus LapSeconds for easy maths."""
    laps = session.laps
    if drivers:
        laps = laps.pick_drivers(drivers)
    laps = laps.pick_track_status("1").pick_wo_box().pick_accurate()
    laps = laps.dropna(subset=["LapTime", "TyreLife", "Compound"]).copy()
    laps["LapSeconds"] = laps["LapTime"].dt.total_seconds()
    return laps


def fuel_corrected(laps, seconds_per_lap_of_fuel):
    """Add FuelCorrected: lap time minus the estimated benefit of the fuel already burned.

    seconds_per_lap_of_fuel has no default on purpose: pick and justify your own figure.
    """
    laps = laps.copy()
    burned = laps["LapNumber"] - 1
    laps["FuelCorrected"] = laps["LapSeconds"] + burned * seconds_per_lap_of_fuel
    return laps


def plot_stints(laps, session, y="LapSeconds", ax=None):
    """Lap time against tyre age, one line per driver stint, coloured by compound."""
    ax = ax or plt.subplots(figsize=(10, 5))[1]
    for (drv, stint), g in laps.groupby(["Driver", "Stint"]):
        comp = g["Compound"].iloc[0]
        ax.plot(g["TyreLife"], g[y], marker="o", ms=3,
                color=fastf1.plotting.get_compound_color(comp, session),
                label=f"{drv} stint {int(stint)} ({comp})")
    ax.set_xlabel("Tyre age (laps)")
    ax.set_ylabel(f"{y} (s)")
    ax.legend(fontsize=8)
    return ax


def fastest_lap_telemetry(session, driver):
    """Car data (Speed, Throttle, Brake, nGear, RPM) for the driver's fastest lap, with Distance."""
    lap = session.laps.pick_drivers(driver).pick_fastest()
    return lap.get_car_data().add_distance()


def time_delta(ref, cmp):
    """Gap of cmp to ref along the lap. Positive means cmp is behind at that distance."""
    t_ref = ref["Time"].dt.total_seconds().to_numpy()
    t_cmp = cmp["Time"].dt.total_seconds().to_numpy()
    d = ref["Distance"].to_numpy()
    t_cmp_on_ref = np.interp(d, cmp["Distance"].to_numpy(), t_cmp)
    return pd.DataFrame({"Distance": d, "Delta": t_cmp_on_ref - t_ref})


def plot_telemetry_comparison(session, driver_a, driver_b):
    """Speed, throttle, brake and running gap of driver_b to driver_a on their fastest laps."""
    a = fastest_lap_telemetry(session, driver_a)
    b = fastest_lap_telemetry(session, driver_b)
    delta = time_delta(a, b)
    fig, axes = plt.subplots(4, 1, figsize=(12, 10), sharex=True,
                             gridspec_kw={"height_ratios": [3, 1, 1, 2]})
    for tel, name in ((a, driver_a), (b, driver_b)):
        axes[0].plot(tel["Distance"], tel["Speed"], label=name)
        axes[1].plot(tel["Distance"], tel["Throttle"], label=name)
        axes[2].plot(tel["Distance"], tel["Brake"].astype(int), label=name)
    axes[3].plot(delta["Distance"], delta["Delta"], color="black")
    axes[3].axhline(0, lw=0.5, color="grey")
    for ax, lab in zip(axes, ["Speed (km/h)", "Throttle (%)", "Brake", f"{driver_b} gap to {driver_a} (s)"]):
        ax.set_ylabel(lab)
    axes[0].legend()
    axes[-1].set_xlabel("Distance (m)")
    return fig, delta


if __name__ == "__main__":
    # Self-check on synthetic laps: b runs 1% slower everywhere, so its gap grows to 1% of lap time.
    dist = np.linspace(0, 5000, 501)
    t = pd.to_timedelta(dist / 60.0, unit="s")
    ref = pd.DataFrame({"Distance": dist, "Time": t})
    cmp = pd.DataFrame({"Distance": dist, "Time": t * 1.01})
    out = time_delta(ref, cmp)
    assert abs(out["Delta"].iloc[-1] - (5000 / 60.0) * 0.01) < 1e-6
    assert out["Delta"].iloc[0] == 0

    laps = pd.DataFrame({"LapNumber": [1, 11], "LapSeconds": [90.0, 90.0]})
    assert fuel_corrected(laps, 0.05)["FuelCorrected"].tolist() == [90.0, 90.5]
    print("self-check passed")
