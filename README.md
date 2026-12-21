# Hungary 2025: how a one-stop beat a two-stop

Lando Norris won the 2025 Hungarian Grand Prix by 0.698s from his McLaren team-mate Oscar Piastri. Same car, different plans: Norris one-stopped (Medium to Hard, pit lap 31), Piastri two-stopped (Medium, Hard, Hard, pit laps 18 and 45).

**The question:** where did the 0.7s come from, and could a simple strategy model have called the winning strategy before the race?

**[Open Pitwall, the interactive version →](https://alikhan-1301.github.io/F1-Race-Analysis/)** Replay the Norris/Piastri gap lap by lap, test your own pit strategy against the fitted model, or race all 20 cars on a 3D Hungaroring. Runs in the browser, nothing to install.

## Key findings

- **The second stop cost Piastri about 18s, and he won back all but 0.7s on track.** His two stops cost about 40s in the pit lane against 22s for Norris's one. Fresher tyres made him about 26s quicker on track, but he also lost 8.8s while Norris had the newer set.
- **Tyre degradation was low, so a one-stop was viable.** Norris's 39-lap Hard stint lost only about 0.04s per lap once corrected for fuel burn. Fresher tyres were worth only 0.5 to 0.9s per lap, too little to repay a 20s stop.
- **A simple model gets the right answer.** A lap-time model fitted to the McLaren laps predicts Norris ahead by 2.5s (real: 0.7s) and ranks a one-stop as fastest, about 4.3s ahead of the best two-stop.
- **Piastri's plan was right for the expected race, wrong for the actual one.** The model switches to a two-stop once degradation is 1.5 to 2 times higher, which is plausible for Friday's hotter track. Pirelli said cooler race-day temperatures cut thermal degradation.

![Piastri's gap to Norris, lap by lap](docs/gap_breakdown.png)

*Piastri's gap to Norris on total race time. Each stop costs about 20s; the slopes between stops are the on-track pace difference from tyre age.*

![Fuel-corrected lap time against tyre age for each stint](docs/degradation.png)

*Fuel-corrected lap time against tyre age. Most stints rise slowly. Leclerc's final Hard stint (top line) degraded about three times faster than Norris's, which fits the car problem he reported on the radio.*

## Method

1. Pull lap times and pit stops for Norris, Piastri and Leclerc, and check they reproduce the official 0.698s margin.
2. Correct every lap for fuel burn (about 0.047s per lap, from 110kg of fuel over 70 laps at roughly 0.03s per kg), and drop lap 1, pit in/out laps and laps slower than 107% of the driver's median.
3. Fit degradation per stint, then split the gap between the two McLarens into pit-stop time and on-track pace, phase by phase.
4. Fit a lap-time model (base pace + compound offset + degradation × tyre age − fuel effect, plus a 20.7s pit loss measured from McLaren's stops), check it against the real result, and rank every legal Medium/Hard strategy.
5. Test how the best strategy changes as pit loss and degradation vary.

## Files

- [`analysis.ipynb`](analysis.ipynb): tyre degradation and the lap-by-lap gap breakdown.
- [`strategy.ipynb`](strategy.ipynb): the strategy model, its validation, the ranking and the sensitivity table.
- [`f1helpers.py`](f1helpers.py): loads lap times and pit stops, adds stints, tyre age and the fuel correction.
- [`strategy_sim.py`](strategy_sim.py): the race-time model and strategy enumeration.
- [`docs/`](docs/): the Pitwall web app served on GitHub Pages. `index.html` refits the same model in JavaScript from the Jolpica lap times and reproduces the notebook's numbers (fit, 20.7s pit loss, 2.5s model gap, one-stop 4.3s ahead). The Grand Prix and Sprint pages are simulations with fictional incidents and illustrative tyre wear.

Both `.py` files run a self-check with `python <file>`.

## Run it

```
pip install -r requirements.txt
jupyter notebook analysis.ipynb
```

Data is fetched from the API on first run and cached locally. No API key is needed.

## Data sources

- **Lap times and pit stops:** the free [Jolpica F1 API](https://api.jolpi.ca/ergast/) (2025 season, round 14). F1's own live-timing feed now needs an F1 TV subscription, so it isn't used.
- **Tyre compounds:** Jolpica has no tyre data, so compounds are entered by hand from the [McLaren race report](https://www.mclaren.com/racing/formula-1/2025/hungarian-grand-prix/race-report/) (Norris, Piastri) and the [F1.com race report](https://www.formula1.com/en/latest/article/norris-holds-of-piastri-in-thrilling-battle-to-win-hungarian-grand-prix.3nguaFMU2JVNsT9QWopwzK) (Leclerc).
- **Race-day conditions:** [Pirelli race report](https://press.pirelli.com/200-up-for-mclaren-in-budapest/).

## Limitations

- No car telemetry or track-status data, so safety cars and traffic aren't modelled. Both McLarens spent their Medium stints in traffic, which makes the fitted Medium degradation unreliable; the Hard figures come from clearer air.
- Degradation is fitted as a straight line, so the model can't see the late drop-off in Norris's Medium stint. A quadratic fit and a traffic penalty are the obvious next steps.
- The fuel correction is a rule-of-thumb assumption. The conclusions hold if it moves by ±0.02s per lap.
