// The egress sketch (src/components/egressSim.js): deterministic, bounded, and its two policies
// behave as the page says (health-checked cooldowns land more requests than random selection).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROUTE_COUNT, createSim, dotFrame, laneY, pick, pointOn, replay, routeStates, setMode, step } from '../../src/components/egressSim.js';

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

// Switching policy while paused or under reduced motion (Astra, PR 67): the frame a press draws
// must show the chosen policy. replay() gives that frame for each policy, deterministically.
for (const seed of [416, 1, 7, 99, 2026]) {
  const h = replay('health', seed);
  const hs = routeStates(h, 'health');
  assert.ok(hs.includes('cooldown'), `health frame shows a cooldown (seed ${seed})`);
  const r = replay('random', seed);
  const rs = routeStates(r, 'random');
  assert.ok(!rs.includes('cooldown'), `random frame shows no cooldown (seed ${seed})`);
  assert.ok(r.dots.some((d) => d.result === 'fail' || (!d.result && r.routes[d.route].down)), `random frame shows a failing request (seed ${seed})`);
  for (const s of [h, r]) {
    assert.ok(s.dots.filter((d) => !d.result).length >= 2, `requests in flight (seed ${seed})`);
    assert.ok(s.dots.length <= 8, 'frame fits the dot pool');
  }
}
assert.equal(replay('health').t, replay('health').t, 'replay is deterministic');

// The component's press handler replays and draws at once, and leaves the pause state alone;
// its frame loop is scheduled only while on screen and visible.
const story = readFileSync(new URL('../../src/components/EgressStory.jsx', import.meta.url), 'utf8');
const choose = story.slice(story.indexOf('const choose = useCallback'), story.indexOf('}, [draw]);', story.indexOf('const choose = useCallback')));
assert.ok(/replay\(next\)/.test(choose) && /draw\(\)/.test(choose), 'a press replays its policy and draws now');
assert.ok(!/setPlaying/.test(choose), 'a press keeps the pause state');
assert.ok(/onScreen\.current && !document\.hidden/.test(story) && /cancelAnimationFrame/.test(story), 'no frames requested off screen');

console.log(`egress sketch: ok (random ${(random.rate * 100).toFixed(0)}%, health-checked ${(health.rate * 100).toFixed(0)}% of requests landed)`);
