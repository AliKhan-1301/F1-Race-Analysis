// Port of strategy_sim.py (lap_times, enumerate_strategies, rank). A strategy is [[compound, laps], ...].

export function lapTimes(strategy, { base_lap, deg, pit_loss, fuel_effect }) {
  const times = [];
  strategy.forEach(([compound, n], i) => {
    const [offset, slope] = deg[compound];
    for (let age = 1; age <= n; age++) times.push(base_lap + offset + slope * age - fuel_effect * times.length);
    if (i < strategy.length - 1) times[times.length - 1] += pit_loss;
  });
  return times;
}

export const cumulative = (times) => { let t = 0; return times.map((x) => (t += x)); };
export const sum = (a) => a.reduce((x, y) => x + y, 0);

// Every 1- or 2-stop strategy with stints >= minStint that uses two different compounds.
export function enumerateStrategies(totalLaps, compounds, maxStops = 2, minStint = 10) {
  const out = [];
  const combos = (k) => (k === 0 ? [[]] : combos(k - 1).flatMap((c) => compounds.map((x) => [...c, x])));
  const cutSets = (k, from) => (k === 0 ? [[]] :
    Array.from({ length: Math.max(0, totalLaps - from) }, (_, i) => from + i)
      .flatMap((c) => cutSets(k - 1, c + minStint).map((rest) => [c, ...rest])));
  for (let stops = 1; stops <= maxStops; stops++) {
    for (const comps of combos(stops + 1)) {
      if (new Set(comps).size < 2) continue;
      for (const cuts of cutSets(stops, minStint)) {
        const edges = [0, ...cuts, totalLaps];
        const lens = edges.slice(1).map((e, i) => e - edges[i]);
        if (Math.min(...lens) >= minStint) out.push(comps.map((c, i) => [c, lens[i]]));
      }
    }
  }
  return out;
}

export function bestStrategy(totalLaps, model) {
  let best = null;
  for (const s of enumerateStrategies(totalLaps, Object.keys(model.deg))) {
    const t = sum(lapTimes(s, model));
    if (!best || t < best.time) best = { strategy: s, time: t };
  }
  return best;
}

export const label = (s) => s.map(([c, n]) => c[0] + n).join(" / ");
