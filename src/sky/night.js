// One night, from dusk over the city to morning by the sea, as plain numbers: where the pictures stand on a
// screen of a given size, which moment of the night a place on the page is, and what happens in it.
// Nothing here draws (stage.js does) or touches the page (Sky.jsx does).
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); };
const ramp = (v, from, to) => ease((v - from) / (to - from));

// The sky over the city, from the top of the screen down: with the lights on, and off.
const DUSK = [['#0A2138', '#12395C', '#255A83', '#5E8BAB'], ['#050D18', '#081C30', '#0F314E', '#1F4C6C']].map((four) => four.map(rgb));
export const dusk = (off) => DUSK[0].map((four, i) => four.map((v, k) => mix(v, DUSK[1][i][k], off)));

// --- where things are -----------------------------------------------------------------------------------------
const CITY = { shore: 0.9585 };
const SEA = { ratio: 2560 / 1709, line: 0.4185 };
// How high on the screen the horizon is, at the most and at the least, as shares of it.
export const LINE = { low: 0.84, high: 0.11 };
// `H` is what a phone shows with its bars in place, `full` what it shows without them.
export function layout(W, H, city, full = H) {
  const tall = city.ratio < 1; // the tall piece of the photograph, for a phone
  // The city: its tower to the right, so that a name can stand beside it, and its water at the foot of the screen.
  // On a phone the name stands in one line over the mast: its tip stays clear of it (as --air in site.css).
  const air = tall ? Math.max(H * 0.2, 72 + H * 0.025 + W * 0.152) : Math.min(72, H * 0.13), h = Math.max((H * (tall ? 0.89 : 0.885) - air) / CITY.shore, W / city.ratio), w = h * city.ratio;
  const foot = Math.max(Math.min((tall ? 0.74 : 0.665) * W, w * city.axis), W - w * (1 - city.axis));
  const sh = Math.max(W / SEA.ratio, (H * 0.6) / SEA.line, (full - H * LINE.high) / (1 - SEA.line)), sw = sh * SEA.ratio;
  return {
    W, H, tall, air, big: clamp(Math.sqrt(W * H) / 1138, 0.62, 1.5),
    city: { x: foot - w * city.axis, y: air, w, h, foot },
    sea: (at) => [clamp(W * (tall ? 0.5 : 0.64) - sw * 0.66, W - sw, 0), at - sh * SEA.line, sw, sh],
    sun: { x: W * 0.5, r: tall ? Math.min(W * 0.37, H * 0.19) : Math.min(H * 0.30, W * 0.22) }, // as --sun in site.css
  };
}

// --- what happens at the window -------------------------------------------------------------------------------------
// Two drops, one identity check each, let go together and in real time. Each runs down onto its own figure.
export const CHECKS = { before: 2.2, after: 1.45, rest: 3.2 };
export function race(clock) {
  const t = clock % (CHECKS.before + CHECKS.rest);
  return [CHECKS.before, CHECKS.after].map((takes) => ({ head: clamp(t / takes), took: Math.min(t, takes), over: Math.max(0, t - takes) }));
}
// The recorded quota test: 1,000 requests against a limit of 500. A sun of 1,000 dots comes up, and each
// request that is granted brings one more of them over the horizon. At the limit it stops, exactly half risen.
export const REQUESTS = 1000, LIMIT = 500, TAKES = 4;
export function sunDots() {
  const golden = Math.PI * (3 - Math.sqrt(5)), dots = Array.from({ length: REQUESTS }, (_, i) => { const r = Math.sqrt((i + 0.5) / REQUESTS), a = i * golden; return [r * Math.cos(a), r * Math.sin(a)]; });
  dots.sort((a, b) => a[1] - b[1]);
  return { dots, data: new Float32Array(dots.flatMap(([x, y], i) => [x, y, i])) };
}
export function quota() {
  const it = { sent: 0, granted: 0, clock: 0, get denied() { return it.sent - it.granted; }, get rise() { return Math.min(LIMIT, (it.clock / TAKES) * REQUESTS); } };
  it.again = () => { it.sent = 0; it.granted = 0; it.clock = 0; };
  it.send = () => { it.sent += 1; if (it.granted < LIMIT) it.granted += 1; };
  it.step = (dt) => { it.clock = Math.min(TAKES, it.clock + dt); const due = Math.floor((it.clock / TAKES) * REQUESTS); while (it.sent < due) it.send(); };
  it.reach = (share) => { if (share * TAKES > it.clock) it.step(share * TAKES - it.clock); }; // (or as fast as the page is scrolled)
  it.finish = () => { it.reach(1); };
  return it;
}
// Where the middle of the disc stands, in its own radius under the horizon (1 is all below, 0 half risen), so
// that exactly `granted` dots are over the line. In between it moves on smoothly.
const edge = (dots, n) => (n < 1 ? 0.02 - dots[0][1] : -(dots[n - 1][1] + dots[n][1]) / 2);
export const under = (dots, granted) => { const n = Math.floor(granted); return mix(edge(dots, n), edge(dots, n + 1), granted - n); };

// --- which moment a place on the page is ------------------------------------------------------------------------------
// `y` is how far the page is scrolled and `at` where its scenes are, in px: { name: [top, bottom] }.
export function read(y, H, at) {
  const c = y + H / 2, climb = clamp(y / (H * 0.85)), [first, last] = at.dawn;
  const seat = (at.race[0] - y) / H;                     // where the two figures are, in screens from the top
  const line = ((at.sun[0] + at.sun[1]) / 2 - y) / H;    // and the horizon, which comes up the page with its section
  const risen = ramp(climb, 0.12, 0.8);
  return {
    climb,
    blur: ramp(climb, 0.04, 0.80), // the city goes out of focus
    night: ramp(climb, 0.20, 0.95),
    pour: risen * (1 - ramp(c, first - H * 0.1, first + H * 0.3)), // how hard it rains,
    // and how much hangs on the glass: the last of it stays there in the first light, until the sea is in sight
    rain: risen * (1 - 0.5 * ramp(c, first, last)) * (1 - ramp(-line, -1.18, -0.80)),
    city: 1 - ramp(c, first, last - H * 0.1), // its lights go out as the day breaks
    dawn: ramp(c, first - H * 0.05, last + H * 0.1),
    race: ramp(-seat, -0.94, -0.82) * (1 - ramp(-seat, -0.16, -0.06)),
    ready: seat < 0.76 && seat > 0.12,           // (the clocks wait for their figures, so that nobody misses the start)
    line: clamp(line, LINE.high, LINE.low),
    sea: ramp(-line, -1.20, -0.82),
    clear: ramp(-line, -1.04, -0.62), // and into focus again
    sun: ramp(-line, -0.98, -0.74) * (1 - ramp(-line, -0.36, -0.17)),
    shown: clamp((0.80 - line) / 0.34),          // how far the test has to be by now
    said: ramp(-line, -0.90, -0.70) * (1 - ramp(-line, -0.40, -0.28)), // the counts beside it
    tilt: ramp(-line, -0.42, -0.17), // the light swells, and it is day
  };
}
