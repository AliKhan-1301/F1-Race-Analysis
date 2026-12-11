# F1 race analysis with FastF1

Setup: `pip install -r requirements.txt`, then `jupyter notebook analysis.ipynb`.
The first load of a race downloads data into `cache/` and takes a minute; later runs are instant.

- `f1helpers.py`: loading, cleaning and plotting helpers (`python f1helpers.py` runs a self-check).
- `analysis.ipynb`: the three questions and conclusions.
- `strategy_sim.py`: lap-by-lap race-time model and strategy ranking (`python strategy_sim.py` runs a self-check).
- `strategy.ipynb`: fits the model to the race and asks which strategy should have won.
