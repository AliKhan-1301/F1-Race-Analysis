// Checks the web simulator (docs/sim.js) reproduces strategy_sim.py. Run: node test_sim.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { lapTimes, sum, enumerateStrategies, bestStrategy } from "./docs/sim.js";

const data = JSON.parse(readFileSync(new URL("./docs/model.json", import.meta.url)));
const close = (a, b) => Math.abs(a - b) < 1e-9;

for (const name of ["norris", "piastri"]) {
  const { strategy, lap_times } = data.python_check[name];
  const js = lapTimes(strategy, data.model);
  assert.equal(js.length, lap_times.length);
  js.forEach((t, i) => assert.ok(close(t, lap_times[i]), `${name} lap ${i + 1}: js ${t} vs py ${lap_times[i]}`));
}

const best = bestStrategy(data.total_laps, data.model);
assert.ok(close(best.time, data.python_check.best.race_time), `best time js ${best.time} vs py ${data.python_check.best.race_time}`);

// Same toy cases as strategy_sim.py's self-check.
const m = { base_lap: 80, deg: { SOFT: [0, 0.1], HARD: [0.6, 0.02] }, pit_loss: 20, fuel_effect: 0 };
lapTimes([["SOFT", 2], ["HARD", 2]], m).forEach((t, i) => assert.ok(close(t, [80.1, 100.2, 80.62, 80.64][i])));
const s = enumerateStrategies(20, ["SOFT", "HARD"], 2, 5);
assert.ok(s.every((x) => sum(x.map(([, n]) => n)) === 20 && new Set(x.map(([c]) => c)).size >= 2));
assert.ok(s.some((x) => JSON.stringify(x) === JSON.stringify([["SOFT", 5], ["HARD", 15]])));
console.log("JS matches Python: Norris, Piastri lap times and best strategy", best.strategy, best.time.toFixed(3));
