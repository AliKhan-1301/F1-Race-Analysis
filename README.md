# Hungary 2025: how a one-stop beat a two-stop

Norris won the 2025 Hungarian Grand Prix on a one-stop by 0.698s from team-mate Piastri on a two-stop. This repo breaks down where that 0.7s came from and tests whether a simple strategy model could have called it.

- [`analysis.ipynb`](analysis.ipynb): tyre degradation per stint, and a lap-by-lap breakdown of the gap between the two McLarens (pit stops vs on-track pace).
- [`strategy.ipynb`](strategy.ipynb): a lap-time model fitted to the McLaren laps, checked against the real result, then used to rank every Medium/Hard strategy and test how sensitive the answer is.
- `f1helpers.py`: loads lap times and pit stops from the free [Jolpica API](https://api.jolpi.ca/ergast/) and adds stints, tyre age and fuel correction.
- `strategy_sim.py`: the race-time model and strategy ranking.

Both `.py` files run a self-check with `python <file>`.

## Data

F1's live-timing feed now needs an F1 TV subscription, so this uses free lap and pit-stop data from Jolpica. Tyre compounds come from the McLaren and F1.com race reports, cited in the notebooks. There's no car telemetry or track-status data.

## Run it

```
pip install -r requirements.txt
jupyter notebook analysis.ipynb
```
