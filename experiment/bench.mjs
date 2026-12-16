// Deterministic route-query microbenchmark. No GPU or browser FPS estimate.
import { readFileSync } from 'node:fs';
import { build } from './build.mjs';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
function createQuery(html, extra = '') {
  const source = html.split('<script>')[1].split('/**')[0];
  const Game = runInNewContext(source + extra + ';return ur;})();', { Math });
  const games = Array.from({ length: 12 }, (_, i) => new Game(9000 + i, 2, () => {}, i + 1));
  let tick = 0;
  return () => {
    let result = 0;
    for (let j = 0; j < 32; j++) {
      tick++;
      for (const g of games) {
        g.world = tick;
        g.x = 7 * Math.sin(tick * 0.17);
        g.z = 7 * Math.cos(tick * 0.17);
        const guard = g.foes[tick % g.foes.length],
          p = g.detour(guard);
        result += p.x + p.z;
      }
    }
    return result;
  };
}
const queries = [createQuery(read('../index.html')), createQuery(build(), read('navigation.js'))];
const times = [[], []];
for (let round = 0; round < 9; round++) {
  const checks = [];
  for (const i of round % 2 ? [0, 1] : [1, 0]) {
    const start = performance.now();
    checks.push(queries[i]());
    if (round > 1) times[i].push(performance.now() - start);
  }
  assert.equal(checks[0], checks[1]);
}
const [base, lab] = times.map((t) => t.sort((a, b) => a - b)[3]);
console.log(`Median of 7 batches of 384 route requests across 12 Apex rooms (ms)
Original ${base.toFixed(2)} · Experimental ${lab.toFixed(2)} · ${(base / lab).toFixed(2)}×`);
