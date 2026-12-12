// The egress sketch's engine: plain JS, no DOM, tested in tools/checks/egress-sim.mjs.
//
// Requests leave the APIs and pick one of five egress routes. Some routes are down at any time
// (one goes down or comes back every FLIP_MS, keeping one or two down). Two policies:
// - 'random': every request picks any route; a request that lands on a down route fails.
// - 'health': a request that fails puts its route on cooldown for COOLDOWN_MS; new requests
//   pick only among routes not on cooldown. When a cooldown ends, a health check decides: a
//   route that is still down stays out for another COOLDOWN_MS, without spending a request.
// A sketch of the policy, not live traffic: the page prints the measured ranges beside it.

export const ROUTE_COUNT = 5;
export const SPAWN_MS = 360;
export const TRAVEL_MS = 1150;
export const FADE_MS = 520;
export const COOLDOWN_MS = 3000;
export const FLIP_MS = 4400;
export const MAX_DOWN = 2;

// Lane geometry, in percent of the lanes box: from the APIs (left, middle) to route i (right).
export const laneY = (i) => (i + 0.5) * (100 / ROUTE_COUNT);

// A cubic curve from (0, 50) to (100, laneY(i)), flat at both ends.
export function pointOn(i, p) {
  const y1 = laneY(i);
  const u = 1 - p;
  const x = 3 * u * u * p * 42 + 3 * u * p * p * 58 + p * p * p * 100;
  const y = u * u * u * 50 + 3 * u * u * p * 50 + 3 * u * p * p * y1 + p * p * p * y1;
  return { x, y };
}

// Small deterministic PRNG (mulberry32), so the sketch and its checks replay the same way.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSim(seed = 416) {
  const routes = Array.from({ length: ROUTE_COUNT }, () => ({ down: false, coolUntil: 0 }));
  routes[1].down = true;
  routes[3].down = true;
  return { t: 0, nextSpawn: 0, nextFlip: FLIP_MS, nextId: 1, routes, dots: [], random: rng(seed), sent: 0, ok: 0 };
}

const onCooldown = (route, t) => route.coolUntil > t;

// Which route a new request takes under the policy.
export function pick(sim, mode) {
  const all = sim.routes.map((_, i) => i);
  const open = mode === 'health' ? all.filter((i) => !onCooldown(sim.routes[i], sim.t)) : all;
  const pool = open.length ? open : all;
  return pool[Math.floor(sim.random() * pool.length)];
}

// One route changes health, by turns: a healthy one goes down (to MAX_DOWN), then a down one
// comes back (to one). One or two routes are down at any time.
function flip(sim) {
  const down = sim.routes.map((r, i) => (r.down ? i : -1)).filter((i) => i >= 0);
  const up = sim.routes.map((r, i) => (r.down ? -1 : i)).filter((i) => i >= 0);
  const takeDown = down.length < MAX_DOWN;
  const from = takeDown ? up : down;
  const i = from[Math.floor(sim.random() * from.length)];
  sim.routes[i].down = takeDown;
  if (!takeDown) sim.routes[i].coolUntil = Math.min(sim.routes[i].coolUntil, sim.t + 600);
}

// Advance the sketch by dt ms under the policy. Returns the requests that landed in this step.
export function step(sim, dt, mode) {
  const landed = [];
  const end = sim.t + Math.max(0, Math.min(dt, 250)); // a background tab doesn't fast-forward
  while (sim.t < end) {
    const next = Math.min(end, sim.nextSpawn, sim.nextFlip, sim.t + 16);
    sim.t = Math.max(sim.t, next);
    if (sim.t >= sim.nextFlip) {
      flip(sim);
      sim.nextFlip += FLIP_MS;
    }
    if (mode === 'health') {
      for (const route of sim.routes) {
        if (route.coolUntil && route.coolUntil <= sim.t) route.coolUntil = route.down ? sim.t + COOLDOWN_MS : 0;
      }
    }
    if (sim.t >= sim.nextSpawn) {
      sim.dots.push({ id: sim.nextId++, route: pick(sim, mode), born: sim.t, result: null });
      sim.nextSpawn += SPAWN_MS;
    }
    for (const dot of sim.dots) {
      if (dot.result || sim.t - dot.born < TRAVEL_MS) continue;
      const route = sim.routes[dot.route];
      dot.result = route.down ? 'fail' : 'ok';
      dot.landedAt = sim.t;
      sim.sent += 1;
      if (dot.result === 'ok') sim.ok += 1;
      if (dot.result === 'fail' && mode === 'health') route.coolUntil = sim.t + COOLDOWN_MS;
      landed.push(dot);
    }
    sim.dots = sim.dots.filter((dot) => !dot.result || sim.t - dot.landedAt < FADE_MS);
  }
  return landed;
}

// Switching policy: random selection keeps no cooldowns.
export function setMode(sim, mode) {
  if (mode === 'random') for (const route of sim.routes) route.coolUntil = 0;
}

// What each route shows: 'up', 'down', or 'cooldown' (health policy only).
export const routeStates = (sim, mode) => sim.routes.map((r) => (
  mode === 'health' && onCooldown(r, sim.t) ? 'cooldown' : r.down ? 'down' : 'up'
));

// Where a dot is drawn: on its lane while travelling, held at the route while it fades.
export function dotFrame(sim, dot) {
  const p = Math.min(1, (sim.t - dot.born) / TRAVEL_MS);
  const eased = p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2;
  const { x, y } = pointOn(dot.route, eased);
  const opacity = dot.result ? Math.max(0, 1 - (sim.t - dot.landedAt) / FADE_MS) : Math.min(1, p * 6);
  return { x, y, opacity, state: dot.result || 'go' };
}

// A fresh run of one policy, stepped until it shows what the policy does: requests in flight,
// and under 'health' a route sitting out a cooldown, under 'random' a request failing on a down
// route. Pressing a row replays its policy from this frame, and a paused or reduced-motion page
// draws it at once, so the picture always matches the caption.
export const WARM_STEP = 120;
const showsPolicy = (sim, mode) => {
  const inFlight = sim.dots.filter((dot) => !dot.result).length;
  if (inFlight < 2) return false;
  if (mode === 'health') return sim.routes.some((r) => onCooldown(r, sim.t));
  return sim.dots.some((dot) => dot.result === 'fail' || (!dot.result && sim.routes[dot.route].down));
};

export function replay(mode, seed = 416) {
  const sim = createSim(seed);
  setMode(sim, mode);
  for (let t = 0; t < 12_000; t += WARM_STEP) {
    step(sim, WARM_STEP, mode);
    if (t >= 960 && showsPolicy(sim, mode)) break;
  }
  return sim;
}
