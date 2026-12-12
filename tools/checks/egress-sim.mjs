// The egress sketch (src/components/egressSim.js): deterministic, bounded, and its two policies
// behave as the page says (health-checked cooldowns land more requests than random selection).
import assert from 'node:assert/strict';
import { ROUTE_COUNT, createSim, dotFrame, laneY, pick, pointOn, routeStates, setMode, step } from '../../src/components/egressSim.js';

const run = (mode, ms, seed = 416) => {
  const sim = createSim(seed);
  let maxDots = 0;
  for (let t = 0; t < ms; t += 16) {
    step(sim, 16, mode);
    maxDots = Math.max(maxDots, sim.dots.length);
    const down = sim.routes.filter((r) => r.down).length;
    assert.ok(down >= 1 && down <= 2, `one or two routes down (${down})`);
  }
  return { sim, rate: sim.ok / sim.sent, maxDots };
};

const random = run('random', 120_000);
const health = run('health', 120_000);
assert.ok(random.sim.sent > 250 && health.sim.sent > 250, 'requests keep flowing');
assert.ok(random.rate > 0.5 && random.rate < 0.8, `random selection fails often (${random.rate.toFixed(2)})`);
assert.ok(health.rate > 0.85, `health-checked cooldowns land most requests (${health.rate.toFixed(2)})`);
assert.ok(health.rate - random.rate > 0.15, 'the policies are visibly different');
assert.ok(Math.max(random.maxDots, health.maxDots) <= 8, 'at most 8 dots on screen (the DOM pool)');

// Deterministic: the same seed replays the same way.
assert.equal(run('health', 20_000).sim.ok, run('health', 20_000).sim.ok, 'same seed, same run');

// The health policy never sends a request to a route on cooldown (unless all are).
const sim = createSim(7);
step(sim, 200, 'health');
sim.routes[0].coolUntil = sim.t + 1000;
for (let k = 0; k < 200; k += 1) assert.notEqual(pick(sim, 'health'), 0, 'cooldown route is skipped');
assert.equal(routeStates(sim, 'health')[0], 'cooldown');
setMode(sim, 'random');
assert.notEqual(routeStates(sim, 'random')[0], 'cooldown', 'random selection keeps no cooldowns');

// A large step (a background tab) doesn't fast-forward or explode.
const big = createSim(1);
step(big, 60_000, 'random');
assert.ok(big.t <= 250, 'one step advances at most 250 ms');

// Geometry: lanes start at the APIs and end on each route's centre; frames stay in the box.
for (let i = 0; i < ROUTE_COUNT; i += 1) {
  assert.deepEqual(pointOn(i, 0), { x: 0, y: 50 });
  const end = pointOn(i, 1);
  assert.ok(Math.abs(end.x - 100) < 1e-9 && Math.abs(end.y - laneY(i)) < 1e-9, `lane ${i} ends on its route`);
}
const live = run('random', 3000).sim;
for (const dot of live.dots) {
  const f = dotFrame(live, dot);
  assert.ok(f.x >= 0 && f.x <= 100 && f.y >= 0 && f.y <= 100 && f.opacity >= 0 && f.opacity <= 1, 'frame in bounds');
}

console.log(`egress sketch: ok (random ${(random.rate * 100).toFixed(0)}%, health-checked ${(health.rate * 100).toFixed(0)}% of requests landed)`);
