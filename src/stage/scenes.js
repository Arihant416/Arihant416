// Every page of the site as the same 240 blocks. In the work and project scenes a block stands
// for something you can count, and tools/checks/scenes.mjs counts them.
//
// Units: the floor is y = 0. A scene is
//   make(tall)      the pieces at rest, for a wide or a tall screen
//   act(o, t, x)    optional: the pieces `t` seconds after the page opened (writes into x.d, from
//                   the resting pose x.d0); returns true while something still moves
//   poke(i, x)      optional: somebody tapped piece i
import { N, ST, TAU, UP, away, clamp, cross, dot, hash, lay, light, mix, outBack, qmul, ramp, rnd, rot, smooth, turn, unit } from './cast.js';
import { DOMINO, along, domino, fallAt, fallen, fallEnds, riseAt, settle } from './runs.js';
import { shapes, spots } from './letters.js';
import { BARK, CHALK, CLAY, COCOA, LAVENDER, LILAC, LIME, MOSS, PEBBLE, STONE, VIOLET } from '../tints.js';

export const S = {};

const X = [1, 0, 0], Z = [0, 0, 1];
// the order things happen in: a mixed but repeatable list of 0..n-1
const shuffle = (n, seed) => { const R = rnd(seed); return Array.from({ length: n }, (_, i) => [R(), i]).sort((a, b) => a[0] - b[0]).map((p) => p[1]); };
const ranks = (order) => { const r = []; order.forEach((id, k) => { r[id] = k; }); return r; };
// something dropped from height h at t = 0: where it is, with two small bounces
export const drop = (h, t, g = 34) => {
  const T = Math.sqrt((2 * h) / g);
  if (t < 0) return h;
  if (t < T) return h - (g * t * t) / 2;
  let u = t - T, v = Math.sqrt(2 * g * h) * 0.24;
  for (let k = 0; k < 2; k++) { const D = (2 * v) / g; if (u < D) return v * u - (g * u * u) / 2; u -= D; v *= 0.3; }
  return 0;
};
const hop = (u, high) => (u <= 0 || u >= 1 ? 0 : high * 4 * u * (1 - u));
const turnTo = (d, k, q) => { d[k + 4] = q[0]; d[k + 5] = q[1]; d[k + 6] = q[2]; d[k + 7] = q[3]; };
const tint = (d, k, c, t) => { for (let j = 0; j < 3; j++) d[k + 12 + j] += (c[j] - d[k + 12 + j]) * t; };
const pose = (d, i, b) => { const k = i * ST, q = b.q; d[k] = b.p[0]; d[k + 1] = b.p[1]; d[k + 2] = b.p[2]; turnTo(d, k, q); };

// ---- the name -----------------------------------------------------------------------------------
// The name stands on the floor. A run of dominoes falls all the way round it, and stops there.
const line = (text, x0, z, E) => { // x0: where the first letter's own box begins, as in print
  const at = spots.findIndex((_, i) => spots.slice(i, i + text.length).map((s) => s[0]).join('') === text);
  const own = spots.slice(at, at + text.length), first = own[0][1];
  return own.map(([ch, x]) => ({ ch, x0: x, row: text, x: x0 + (x - first) * E, y: 0, z, E, left: x0 + (x - first + shapes[ch].w[0]) * E, right: x0 + (x - first + shapes[ch].w[1]) * E }));
};
const STEM = 0.084; // the last n's stem stands this far inside its foot (ems)
S.name = {
  cam: { el: 0.4, az: -0.2 }, camTall: { el: 0.6, az: -0.18 }, sun: [-0.75, 1, 0.5], hover: 0, soft: 1.2,
  letters(tall) {
    if (tall) { const E = 3.1; return [...line('Arihant', -4.9, -1.9, E), ...line('Jain', -4.9, 1.9, E)]; }
    const E = 3.6, x0 = (-(spots.at(-1)[1] + shapes.n.w[1] + shapes.A.w[0]) / 2) * E;
    return [...line('Arihant', x0, 0, E), ...line('Jain', x0 + spots[7][1] * E, 0, E)];
  },
  path(tall) {
    const n = this.letters(tall).at(-1), end = n.right - STEM * n.E + DOMINO.ht + 2 * DOMINO.hh * Math.sin(0.3);
    return tall
      ? along([[8, 12.4], [3, 12.7], [-3, 12.2], [-6.6, 11], [-5.6, 9.2], [0, 9.1], [5.4, 9.2], [7.2, 7.7], [5, 6.4], [0, 6.5], [-5, 6.7], [-7.6, 5], [-7.7, 1], [-7.4, -3], [-4.6, -5.2], [1, -5.3], [6, -5], [7.8, -2.6], [7.2, 0.6], [5.6, 1.88], [4, 1.9], [end, 1.9]])
      : along([[14.4, 6.2], [9.6, 7.5], [4, 6.7], [-2, 5.4], [-8, 5.7], [-12.4, 5.2], [-13.4, 1.6], [-12.2, -2.4], [-8, -4.4], [-2, -3.8], [4, -3.5], [9, -4.6], [13, -4.2], [14.2, -1.5], [13, -0.03], [11.4, 0], [end, 0]]);
  },
  color: (i) => (i === N - 1 ? COCOA : i % 12 === 5 ? LIME : CHALK),
  make(tall) {
    this.run = this.path(tall);
    this.rest = fallen(this.run.step, 0.3);
    return this.run.map((p, i) => ({ ...domino(p, this.rest[i], this.color(i)), e: i % 12 === 5 ? 0.5 : i === N - 1 ? 0.12 : 0 }));
  },
  pace: 118, push: 1.85, again: 1.62, // dominoes a second; when the first one is tipped; where a later visit picks it up
  // They come up through the floor while the camera rises; the first is pushed as the last arrives.
  act(o, t, x) {
    const an = (this.buf ||= new Float32Array(N)), end = this.push + fallEnds(this.pace) + 0.4;
    settle(fallAt(this.rest, t - this.push, this.pace, an), this.run.step);
    for (let i = 0; i < N; i++) {
      const b = domino(this.run[i], an[i]), u = clamp((t - 1.0 - i * 0.0036) / 0.5);
      if (u < 1) b.p[1] -= (1 - outBack(u, 1.4)) * 1.6;
      pose(x.d, i, b);
    }
    return t < end;
  },
  // t = 0 is the name as the page prints it: flat, square to the eye. Then the camera goes up.
  film(t) {
    const up = smooth(clamp((t - 0.3) / 1.55));
    return { up, flat: 1 - ramp(t, 0.2, 0.95), floor: ramp(t, 0.5, 1.25), done: t > 1.9, letter: (l, gap) => ({ E: l.E, dz: Math.max(0.004, ramp(t, 0.25, 1.1)), x: l.x, y: l.row === 'Arihant' ? gap * (1 - up) : 0, z: l.z * up }) };
  },
  tags(tall) { const L = this.letters(tall); return { note: { o: [L[0].left, 0, tall ? 3.45 : 1.75], h: tall ? 0.57 : 0.78, ay: 0.5 } }; },
};

// ---- home: a run that gets back up ---------------------------------------------------------------
// 40 of the 240 are lime: the APIs he owns. Tap one and the wave runs both ways, and recovers.
const rows = (count, gap, step) => {
  const R = gap / 2, total = step * (N - 1), len = (total - (count - 1) * Math.PI * R) / count, out = [];
  for (let i = 0; i < N; i++) {
    let s = i * step, k = 0;
    while (s > len + Math.PI * R && k < count - 1) { s -= len + Math.PI * R; k++; }
    const dir = k % 2 ? -1 : 1, z = (k - (count - 1) / 2) * gap;
    if (s <= len) out.push([dir * (s - len / 2), z, dir > 0 ? 0 : Math.PI]);
    else { const a = (s - len) / R; out.push([dir * (len / 2 + Math.sin(a) * R), z + R - Math.cos(a) * R, dir > 0 ? -a : Math.PI + a]); }
  }
  out.step = step;
  return out;
};
const pushable = (color, extra) => ({
  hover: 0, color,
  more() { const [x, z, yaw] = this.run.at(-1); return [[x + Math.cos(yaw) * 1.4, 0, z - Math.sin(yaw) * 1.4]]; },
  make(tall) { this.run = this.path(tall); this.rest = fallen(this.run.step, 1.5); this.pushes = []; return this.run.map((p, i) => ({ ...domino(p, 0, color(i)), e: color(i) === CHALK ? 0 : 0.5 })); },
  poke(i) { this.pushes.push({ i, t: 0 }); if (this.pushes.length > 4) this.pushes.shift(); },
  act(o, t, x) {
    const an = (this.buf ||= new Float32Array(N));
    let busy = this.opening ? this.opening(an, t) : (an.fill(0), false);
    for (const q of this.pushes) {
      q.t += x.dt;
      for (let i = 0; i < N; i++) { const k = i - q.i, u = (Math.abs(k) - q.t * 78) / 8; an[i] += (k < 0 ? -1 : 1) * 0.52 * Math.exp(-u * u) * Math.exp(-q.t * 0.5); }
      busy = true;
    }
    this.pushes = this.pushes.filter((q) => q.t < 4.4);
    for (let i = 0; i < N; i++) pose(x.d, i, domino(this.run[i], an[i]));
    return busy;
  },
  ...extra,
});
S.home = pushable((i) => (Math.floor(i / 5) % 6 === 2 ? LIME : CHALK), {
  cam: { el: 0.62, az: -0.3 }, camTall: { el: 0.74, az: -0.34 }, sun: [-0.62, 1, 0.42],
  path: (tall) => rows(tall ? 8 : 5, tall ? 1.72 : 1.85, 0.385),
  opening(an, t) { riseAt(this.rest, t - 0.15, 1.5, an); settle(an, this.run.step); return t < 2.7; },
});

// ---- experience: one column is one month ---------------------------------------------------------
// Six years as six rows of twelve. A column is one block high for the internship, two for an
// engineer's months, three for a senior's: every step up is a promotion.
const MONTHS = [['itt', 1, '2021-03'], ['itt', 2, '2021-08'], ['per', 2, '2022-10'], ['per', 3, '2024-04']];
const index = (ym) => { const [y, m] = ym.split('-').map(Number); return (y - 2021) * 12 + m - 1; };
export const career = (now = new Date()) => {
  const last = (now.getFullYear() - 2021) * 12 + now.getMonth(), out = [];
  for (let m = index('2021-03'); m <= last; m++) { const [firm, high] = MONTHS.filter((r) => index(r[2]) <= m).at(-1); out.push({ m, firm, high }); }
  return out;
};
S.months = {
  cam: { el: 0.6, az: -0.52 }, camTall: { el: 0.72, az: -0.5 }, sun: [-0.5, 1, 0.55], hover: 0.25,
  px: 0.72, pz: 1.02, side: 0.3,
  spot(m, years) { return [((m % 12) - 5.5) * this.px, ((years - 1) / 2 - Math.floor(m / 12)) * this.pz]; },
  make() {
    const all = career(), years = (this.years = Math.floor(all.at(-1).m / 12) + 1), a = [];
    this.when = [];
    all.forEach(({ m, firm, high }, k) => {
      const [x, z] = this.spot(m, years);
      for (let y = 0; y < high; y++) { a.push({ p: [x, this.side + y * this.side * 2.04, z], h: [this.side, this.side, this.side], r: 0.07, g: 0.5, c: firm === 'itt' ? CHALK : high === 2 ? LAVENDER : COCOA }); this.when.push(k + y * 1.5); }
    });
    while (a.length < N) { const [x, z] = this.spot(a.length % 72, years); a.push(away(x, z, COCOA)); }
    return a.slice(0, N);
  },
  tags() { const o = {}; for (let y = 0; y < this.years; y++) { const [x, z] = this.spot(y * 12, this.years); o[`y${2021 + y}`] = { o: [x - 0.55, 0, z], h: 0.56, ax: 1, ay: 0.52 }; } return o; },
  more() { const [, z0] = this.spot(0, this.years); return [[-6.2, 0, z0 + 0.5], [-6.2, 0, -z0 - 0.5]]; },
  act(o, t, x) {
    const n = this.when.length;
    for (let i = 0; i < n; i++) { const k = i * ST, u = clamp((t - 0.1 - this.when[i] * 0.026) / 0.5), e = u >= 1 ? 1 : outBack(u, 1.8); x.d[k + 1] = x.d0[k + 1] * e - (1 - Math.min(1, e)) * 0.62; }
    return t < 0.1 + this.when[n - 1] * 0.026 + 0.6;
  },
};

// ---- faster checks -------------------------------------------------------------------------------
// One column is 0.05 seconds: 44 for 2.2 s, 29 for 1.45 s, three deep. A wave runs along both
// walls at that very speed, so the race takes as long as the checks did.
S.faster = {
  cam: { el: 0.4, az: -0.6 }, camTall: { el: 0.62, az: -1.16 }, sun: [0.5, 1, 0.62], hover: 0.3, each: 3,
  at: (c) => (c - 21.5) * 0.37, tick: 0.05, wait: 0.7, speed: 1, // this one says it runs in real time, so it does
  make() {
    const a = [];
    for (let c = 0; c < 44; c++) for (let k = 0; k < 3; k++) a.push({ p: [this.at(c), 1.1, -1.35 - k * 0.6], h: [0.138, 1.1, 0.26], r: 0.06, c: CHALK, g: 0.4 });
    for (let c = 0; c < 29; c++) for (let k = 0; k < 3; k++) a.push({ p: [this.at(c), 1.1, 1.85 - k * 0.6], h: [0.138, 1.1, 0.26], r: 0.06, c: COCOA, g: 0.7, e: 0.05 });
    while (a.length < N) a.push(away(this.at(29 + (a.length % 15)), 1.2, COCOA));
    return a;
  },
  // each wall is a bar, and its value is written where it ends
  tags: (tall) => (tall
    ? { after: { o: [-8.7, 0, 0.5], u: [0, 0, 1], v: [-1, 0, 0], h: 1.0, ay: 0 }, before: { o: [-8.7, 0, -2.75], u: [0, 0, 1], v: [-1, 0, 0], h: 1.0, ay: 0 } }
    : { after: { o: [3.3, 0, 2.1], h: 1.12, ay: 0.5 }, before: { o: [8.85, 0, -1.1], h: 1.12, ay: 0.5 } }),
  more: (tall) => (tall ? [[-11.3, 0, -2.6], [-11.3, 0, 2.6]] : [[12.5, 0, -1.1], [-8, 0, 3.1]]),
  act(o, t, x) {
    const s = t - this.wait, hot = light(LIME);
    for (let i = 0; i < 219; i++) {
      const front = i >= 132, c = Math.floor((front ? i - 132 : i) / 3), u = s - c * this.tick, k = i * ST, h = hop(u / 0.42, 0.62);
      x.d[k + 1] = x.d0[k + 1] + h;
      for (let j = 0; j < 3; j++) x.d[k + 12 + j] = x.d0[k + 12 + j];
      if (h) tint(x.d, k, hot, clamp(h * 1.5)); // the check, passing through
      x.d[k + 15] = x.d0[k + 15] + h * 0.9;
    }
    x.say?.('race', clamp(s, 0, 2.2));
    return s < 2.8;
  },
  poke(i, x) { x.replay(this.wait - 0.15); },
};

// ---- steadier routes -----------------------------------------------------------------------------
// Two trays of 100 first attempts, before and after. Standing: it worked. Lying down: it didn't.
// The lighter ones are the measured range (60-70, 90-95).
S.steady = {
  cam: { el: 0.66, az: -0.48 }, camTall: { el: 0.86, az: -0.62 }, sun: [-0.45, 1, 0.6], hover: 0.3,
  trays: [[-4.35, 60, 10], [4.35, 90, 5]],
  make(tall) {
    const a = [], R = rnd(5), ex = [];
    this.go = [];
    this.trays.forEach(([cx0, solid, range], tray) => {
      const cx = tall ? 0 : cx0, cz = tall ? cx0 * 1.3 : 0, rank = ranks(shuffle(100, 5 + tray));
      for (let i = 0; i < 100; i++) {
        const c = i % 10, r = Math.floor(i / 10), px = cx + (c - 4.5) * 0.74, pz = cz + (r - 4.5) * 0.84, k = rank[i], up = k < solid + range, yaw = (R() - 0.5) * (up ? 0.1 : 1.3);
        this.go.push([(c + r) * 0.055 + R() * 0.12, up, yaw]);
        a.push(up
          ? { p: [px, 0.74, pz], q: turn(UP, yaw), h: [0.26, 0.62, 0.11], r: 0.06, g: 0.6, c: k < solid ? VIOLET : LAVENDER, e: k < solid ? 0 : 0.12 }
          : { p: [px, 0.24, pz], q: qmul(turn(UP, yaw), turn(X, Math.PI / 2)), h: [0.26, 0.62, 0.11], r: 0.06, g: 0.35, c: CHALK });
      }
      ex.push({ p: [cx, 0.05, cz], h: [3.86, 0.06, 4.36], r: 0.05, c: STONE, g: 0.3, v: 0 });
    });
    while (a.length < N) a.push(away(((a.length % 20) - 10) * 0.8, 0, VIOLET));
    return a.concat(ex);
  },
  tags(tall) { const at = (k) => { const c = this.trays[k][0]; return tall ? [-3.86, 0, c * 1.3 + 4.55] : [c - 3.86, 0, 4.62]; }; return { before: { o: at(0), h: 0.82, ay: 0 }, after: { o: at(1), h: 0.82, ay: 0 } }; },
  more: (tall) => (tall ? [[0, 0, 11.4]] : [[-8.2, 0, 5.6], [5.9, 0, 5.6]]),
  act(o, t, x) {
    let last = 0;
    for (let i = 0; i < 200; i++) {
      const [w, up, yaw] = this.go[i], k = i * ST, u = clamp((t - 0.25 - w) / 0.62);
      last = Math.max(last, w);
      // lying down, then standing up; the ones that fail get half way
      const a = up ? (Math.PI / 2) * (1 - (u >= 1 ? 1 : outBack(u, 1.6))) : (Math.PI / 2) * (1 - 0.62 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 1.5);
      const q = qmul(turn(UP, yaw), turn(X, a)), h = 0.62 * Math.abs(Math.cos(a)) + 0.11 * Math.abs(Math.sin(a));
      x.d[k + 1] = 0.12 + h; turnTo(x.d, k, q);
    }
    return t < last + 1;
  },
  poke(i, x) { x.replay(0); },
};

// ---- the migration -------------------------------------------------------------------------------
// One block is one API: 240 of them, packed stack by stack into four container crates.
S.moved = {
  cam: { el: 0.6, az: 0.62 }, camTall: { el: 0.7, az: 0.7 }, sun: [0.7, 1, 0.35], hover: 0.45,
  make() {
    const a = [], g = 0.57, ex = [], w = (5 * g) / 2 + 0.09, d = (4 * g) / 2 + 0.09, c = COCOA, h = 0.64;
    const spotsAt = [[-1.98, -1.68], [1.98, -1.68], [-1.98, 1.68], [1.98, 1.68]], R = rnd(3);
    this.go = [];
    spotsAt.forEach(([cx, cz], s) => {
      for (let y = 0; y < 3; y++) for (let z = 0; z < 4; z++) for (let k = 0; k < 5; k++) {
        a.push({ p: [cx + (k - 2) * g, 0.1 + g / 2 + y * g, cz + (z - 1.5) * g], h: [0.25, 0.25, 0.25], r: 0.07, g: 0.4, c: CHALK });
        this.go.push([s * 0.5 + y * 0.17 + R() * 0.16, 4.6 + y * 0.7 + R() * 1.5, (R() - 0.5) * 2.4]);
      }
      ex.push({ p: [cx, 0.05, cz], h: [w, 0.05, d], r: 0.03, c }, { p: [cx, h, cz + d], h: [w + 0.06, h, 0.06], r: 0.04, c }, { p: [cx, h, cz - d], h: [w + 0.06, h, 0.06], r: 0.04, c },
        { p: [cx + w, h, cz], h: [0.06, h, d], r: 0.04, c }, { p: [cx - w, h, cz], h: [0.06, h, d], r: 0.04, c });
    });
    return a.concat(ex);
  },
  tags: () => ({ py0: { o: [-1.98, 0.64, 2.982], u: X, v: [0, -1, 0], h: 0.5, ax: 0.5, ay: 0.5 }, py1: { o: [1.98, 0.64, 2.982], u: X, v: [0, -1, 0], h: 0.5, ax: 0.5, ay: 0.5 } }),
  act(o, t, x) {
    for (let i = 0; i < N; i++) {
      const [w, high, spin] = this.go[i], k = i * ST, u = t - 0.2 - w, y = drop(high, u);
      x.d[k + 1] = x.d0[k + 1] + y;
      turnTo(x.d, k, turn(UP, spin * clamp(y / high)));
    }
    for (let s = 0; s < 4; s++) { // each crate takes the weight
      const u = clamp((t - 0.2 - s * 0.5 - 0.62) / 0.5), sag = -0.07 * Math.sin(u * Math.PI) * (1 - u);
      for (let j = 0; j < 5; j++) { const k = (N + s * 5 + j) * ST; x.d[k + 1] = x.d0[k + 1] + sag; }
    }
    return t < 3.4;
  },
  poke(i, x) { x.replay(0); },
};

// ---- shared libraries ----------------------------------------------------------------------------
// 200 APIs stand in rings round one core of 40: the three tiers of the configuration cache. Now
// and then an API asks for its configuration, and the nearest tier that has it answers.
S.shared = {
  cam: { el: 0.7, az: 0.3 }, camTall: { el: 0.86, az: 0.3 }, sun: [-0.7, 1, 0.3], hover: 0.3, idle: true, lamps: true,
  rings: [[32, 3.4], [36, 4.15], [40, 4.9], [44, 5.65], [48, 6.4]],
  tiers: [[20, 1.92, 0.5, [0.27, 0.5, 0.42], COCOA], [12, 1.24, 0.85, [0.29, 0.85, 0.36], LAVENDER], [8, 0.6, 1.3, [0.22, 1.3, 0.3], CHALK]],
  make() {
    const a = [];
    this.own = [];
    const ring = (n, r, y, h, c, off, id) => { for (let i = 0; i < n; i++) { const t = ((i + off) / n) * TAU; a.push({ p: [Math.sin(t) * r, y, Math.cos(t) * r], q: turn(UP, t), h, r: 0.06, c, g: 0.55 }); this.own.push([id, r, t]); } };
    this.rings.forEach(([n, r], k) => ring(n, r, 0.5 + k * 0.07, [0.2, 0.5 + k * 0.07, 0.09], MOSS, (k % 2) / 2, k));
    this.tiers.forEach(([n, r, y, h, c], k) => ring(n, r, y, h, c, (k % 2) / 2, 5 + k));
    this.asks = [];
    this.next = 0.8;
    return a;
  },
  tags() { const a = 1.9, at = (r, y) => ({ o: [Math.sin(a) * r, y, Math.cos(a) * r] }); return { local: at(2.3, 0.92), redis: at(1.55, 1.62), db: at(0.8, 2.5) }; },
  act(o, t, x) {
    this.next -= x.dt;
    if (this.next < 0) { this.next = 0.55 + hash(t * 9) * 0.5; this.ask(Math.floor(hash(t * 31) * 200), t); }
    const hot = light(LILAC), moonlit = light(LIME), dusk = (1 - (x.sun ?? 1)) * 0.5; // the rings are dark on lime paper, and light on the dark one
    for (let i = 0; i < N; i++) {
      const [id, r, a0] = this.own[i], k = i * ST, v = id < 5 ? (id % 2 ? -1 : 1) * 0.045 * (1 - id * 0.1) : 0, a = a0 + v * t;
      x.d[k] = Math.sin(a) * r; x.d[k + 2] = Math.cos(a) * r; x.d[k + 1] = x.d0[k + 1];
      if (id < 5) turnTo(x.d, k, turn(UP, a));
      x.d[k + 15] = 0; for (let j = 0; j < 3; j++) x.d[k + 12 + j] = x.d0[k + 12 + j];
      if (id < 5 && dusk) tint(x.d, k, moonlit, dusk);
    }
    this.asks = this.asks.filter((q) => (q.t += x.dt) < 1.9);
    for (const q of this.asks) {
      const [, r0] = this.own[q.i], k = q.i * ST, out = 1 - Math.exp(-3 * q.t), up = Math.exp(-((q.t - 0.25) ** 2) * 22) + Math.exp(-((q.t - 1.35) ** 2) * 22);
      x.d[k + 1] += up * 0.42; x.d[k + 15] = up * 0.9; tint(x.d, k, hot, clamp(up * 1.2));
      const a = Math.atan2(x.d[k], x.d[k + 2]), reach = q.t < 0.8 ? mix(r0, q.stop, ramp(q.t, 0.2, 0.75)) : mix(q.stop, r0, ramp(q.t, 0.9, 1.4)), glow = ramp(q.t, 0.15, 0.3) * (1 - ramp(q.t, 1.3, 1.6));
      for (let i = 0; i < N; i++) { // the question runs in along its own spoke, and the answer back
        const m = i * ST, dx = x.d[m] - Math.sin(a) * reach, dz = x.d[m + 2] - Math.cos(a) * reach, w = Math.exp(-(dx * dx + dz * dz) * 3.2) * glow * out;
        if (w > 0.02) { x.d[m + 1] += w * 0.3; x.d[m + 15] = Math.max(x.d[m + 15], w * 0.8); tint(x.d, m, hot, w * 0.9); }
      }
    }
    return true;
  },
  ask(i) { const f = hash(i * 3.7); this.asks.push({ i, t: 0, stop: f < 0.62 ? 1.95 : f < 0.9 ? 1.25 : 0.6 }); },
  poke(i) { if (i < 200) this.ask(i); },
};

// ---- Quota Meter: the recorded test --------------------------------------------------------------
// One block is five requests. All 200 run at the line; the first 100 cross it, the wall (40
// blocks) comes up, and the other 100 stay on this side.
S.exact = {
  cam: { el: 0.5, az: -0.36 }, camTall: { el: 0.66, az: -0.62 }, sun: [-0.55, 1, 0.5], hover: 0.3, wall: 200,
  make(tall) {
    const a = [], R = rnd(9), order = ranks(shuffle(100, 21));
    this.go = []; this.from = [];
    for (let i = 0; i < 100; i++) { // granted: in line on the left
      const col = i % 10, r = Math.floor(i / 10);
      a.push({ p: [-0.85 - (9 - col) * 0.52, 0.44, (r - 4.5) * 0.66], h: [0.22, 0.44, 0.28], r: 0.07, c: LIME, g: 0.7, e: 0.22 });
      this.go.push(0.1 + col * 0.05 + (r % 5) * 0.03 + R() * 0.2);
    }
    for (let i = 0; i < 100; i++) { // denied: wherever the wall caught them
      const col = i % 10, r = Math.floor(i / 10), j = col < 2 ? 0.16 : 0.26;
      a.push({ p: [0.95 + col * 0.6 + (R() - 0.5) * j, 0.44, (r - 4.5) * 0.7 + (R() - 0.5) * j], q: turn(UP, (R() - 0.5) * 1.1), h: [0.22, 0.44, 0.22], r: 0.07, c: VIOLET, g: 0.4 });
      this.go.push(0.55 + col * 0.04 + R() * 0.25);
    }
    for (let i = 0; i < 40; i++) a.push({ p: [0.04, 0.37 + Math.floor(i / 10) * 0.72, ((i % 10) - 4.5) * 0.735], h: [0.13, 0.35, 0.355], r: 0.05, c: CHALK, g: 0.6, e: 0.16 });
    for (let i = 0; i < 200; i++) { const k = order[i % 100] * 2 + (i < 100 ? 0 : 1), col = k % 20, r = Math.floor(k / 20); this.from.push([1.5 + col * 0.5 + (R() - 0.5) * 0.3 + (i < 100 ? 0 : 1.2), (r - 4.5) * 0.74 + (R() - 0.5) * 0.4, (R() - 0.5) * 2]); }
    return a;
  },
  tags: () => ({ granted: { o: [-5.75, 0, 3.72], h: 1.0, ay: 0 }, denied: { o: [0.75, 0, 3.98], h: 1.0, ay: 0 } }),
  more: () => [[-5.75, 0, 4.7], [1, 0, 5]],
  act(o, t, x) {
    for (let i = 0; i < 200; i++) {
      const k = i * ST, w = this.go[i] + 0.35, D = i < 100 ? 1.15 : 0.9, u = clamp((t - w) / D), e = i < 100 ? smooth(u) : 1 - (1 - u) ** 2.4, [fx, fz, yaw] = this.from[i];
      x.d[k] = mix(fx, x.d0[k], e); x.d[k + 2] = mix(fz, x.d0[k + 2], smooth(clamp(u * 1.3)));
      const steps = i < 100 ? 4 : 2; // they hop there
      x.d[k + 1] = x.d0[k + 1] + (u > 0 && u < 1 ? Math.abs(Math.sin(u * Math.PI * steps)) * 0.42 * (1 - u * 0.5) : 0);
      const q = i < 100 ? turn(UP, yaw * (1 - e)) : qmul(turn(UP, yaw * (1 - e)), [x.d0[k + 4], x.d0[k + 5], x.d0[k + 6], x.d0[k + 7]]);
      turnTo(x.d, k, i < 100 ? q : e > 0.999 ? [x.d0[k + 4], x.d0[k + 5], x.d0[k + 6], x.d0[k + 7]] : q);
    }
    for (let i = 200; i < N; i++) { const k = i * ST, u = clamp((t - 1.62 - Math.abs(((i - 200) % 10) - 4.5) * 0.02) / 0.34); x.d[k + 1] = x.d0[k + 1] - (1 - (u >= 1 ? 1 : outBack(u, 1.5))) * 3.05; }
    x.say?.('exact', t);
    return t < 2.8;
  },
  poke(i, x) { x.replay(0); },
};

// ---- InTimeTec: nine front-end modules, three first and then six more ----------------------------
// Each module is a screen of 24 tiles, hung on a gentle curve. The spare parts are their frames.
S.before = {
  cam: { el: 0.12, az: -0.42 }, camTall: { el: 0.12, az: -0.3 }, sun: [0.3, 0.8, 1], hover: 0.28, each: 24, out: 2,
  make() {
    const a = [], ex = [], R = 9;
    this.go = []; this.face = [];
    for (let s = 0; s < 9; s++) {
      const an = ((s % 3) - 1) * 0.345, q = turn(UP, -an), cy = 1.2 + (2 - Math.floor(s / 3)) * 2.16, at = (x, y, z) => { const v = rot(q, [x, 0, z - R]); return [v[0], cy + y, v[2] + R]; };
      for (let t = 0; t < 24; t++) {
        const c = t % 6, r = Math.floor(t / 6), bar = r === 3, first = s < 3;
        a.push({ p: at((c - 2.5) * 0.45, (r - 1.5) * 0.45, 0), q, h: [0.205, 0.205, 0.11], r: 0.05, g: 0.6, c: first ? (bar ? LIME : VIOLET) : bar ? LAVENDER : CHALK, e: first && bar ? 0.2 : 0 });
        this.go.push(first ? -1 : 0.35 + (s - 3) * 0.2 + (c + (3 - r)) * 0.035);
        this.face.push(q);
      }
      ex.push({ p: at(0, 0, -0.13), q, h: [1.42, 0.98, 0.05], r: 0.05, c: BARK, g: 0.6, v: 0 });
    }
    while (a.length < N) a.push(away(((a.length % 12) - 6) * 0.6, 0, CHALK));
    return a.concat(ex);
  },
  act(o, t, x) {
    for (let i = 72; i < 216; i++) { // the six more turn over, tile by tile
      const k = i * ST, u = clamp((t - this.go[i]) / 0.55), e = u >= 1 ? 1 : outBack(u, 1.2);
      turnTo(x.d, k, qmul(this.face[i], turn(X, Math.PI * (1 - e))));
      x.d[k + 2] = x.d0[k + 2] + hop(u, 0.3);
      const dark = light(BARK), m = clamp((u - 0.35) / 0.3);
      for (let j = 0; j < 3; j++) x.d[k + 12 + j] = mix(dark[j], x.d0[k + 12 + j], m);
    }
    return t < 2.6;
  },
  poke(i, x) { x.replay(0); },
};

// ---- the quota gate you can try yourself ---------------------------------------------------------
// The wall from the recorded test, now with a door in it, and three places behind it: the limit.
// The page's own code decides (components/quotaSim.js); the blocks only act out what it decided.
const CUBE = 0.46;
S.gate = {
  cam: { el: 0.6, az: -0.5 }, camTall: { el: 0.72, az: -0.6 }, sun: [-0.55, 1, 0.5], hover: 0.14, cubes: 12,
  pads: [[-2.55, 0], [-2.55, -2.35], [-2.55, 2.35]],
  queue: (n) => (n < 5 ? [1.5 + n * 1.12, 0] : [1.5 + 4 * 1.12 + 0.95 - (n - 5) * 0.06, -0.55 - (n - 5) * 1.02]),
  shut: (n) => [1.4 + (n % 5) * 1.13, 2.3],
  make() {
    const a = [];
    this.pads.forEach(([x, z]) => { for (let i = 0; i < 25; i++) a.push({ p: [x + ((i % 5) - 2) * 0.4, 0.07, z + (Math.floor(i / 5) - 2) * 0.4], h: [0.185, 0.07, 0.185], r: 0.05, c: VIOLET, g: 0.5 }); });
    for (let i = 0; i < 25; i++) a.push({ p: [-1.0, 0.04, (i - 12) * 0.262], h: [0.07, 0.04, 0.115], r: 0.03, c: VIOLET, g: 0.5 });
    for (let i = 0; i < this.cubes; i++) { const [x, z] = this.queue(i); a.push({ p: [x, CUBE, z], h: [CUBE, CUBE, CUBE], r: 0.12, c: LIME, g: 0.75, e: 0.22 }); }
    const R = rnd(17), rest = 100 - this.cubes; // the rest of the crowd, waiting further back
    for (let i = 0; i < rest; i++) a.push({ p: [1.35 + (i % 9) * 0.5 + (R() - 0.5) * 0.24, 0.2, -1.75 - Math.floor(i / 9) * 0.5 - (R() - 0.5) * 0.24], q: turn(UP, (R() - 0.5) * 1.2), h: [0.17, 0.2, 0.17], r: 0.06, c: VIOLET, g: 0.4 });
    for (let i = 0; i < 40; i++) a.push({ p: [Math.floor(i / 20) * 0.27 - 0.1, 0.4 + (Math.floor(i / 10) % 2) * 0.78, ((i % 10) - 4.5) * 0.735], h: [0.125, 0.38, 0.355], r: 0.05, c: CHALK, g: 0.6, e: 0.14 });
    this.reset();
    return a;
  },
  reset() {
    this.order = Array.from({ length: this.cubes }, (_, i) => i); // who stands where in the queue
    this.held = []; this.out = []; this.acts = []; this.door = 0; this.flash = null; this.used = 0;
    this.now = Array.from({ length: this.cubes }, (_, i) => { const [x, z] = this.queue(i); return { x, z, y: 0, lie: 0, hot: 0, bad: 0 }; });
  },
  tags: () => ({ limit: { o: [-3.55, 0, 3.62], h: 0.72, ay: 0 }, no: { o: [0.95, 0, 3.2], h: 0.72, ay: 0 } }),
  more: () => [[-3.5, 0, 4.4], [6.4, 0, 3]],
  // what the console decided: { kind: 'send' | 'retry' | 'reset', cost, allow }
  tell(m) {
    if (m.kind === 'reset') { const was = this.now; this.reset(); this.now = was; this.acts = was.map((_, i) => ({ i, t: 0, D: 0.7, from: { ...was[i] }, to: this.queue(i), way: 'home' })); return; }
    if (m.kind === 'retry') { const last = this.last; if (last) last.ids.forEach((i) => { this.acts.push({ i, t: 0, D: 1.15, from: { ...this.now[i] }, way: 'echo', allow: last.allow }); }); return; }
    const ids = this.order.splice(0, m.cost);
    ids.forEach((i, k) => {
      const lane = m.cost > 1 ? (k ? 0.5 : -0.5) : 0;
      if (m.allow) { const pad = this.pads[this.used++]; this.held.push(i); this.acts.push({ i, t: -k * 0.05, D: 1.25, from: { ...this.now[i] }, to: pad, lane, way: 'in' }); }
      else { const n = this.out.push(i) - 1; this.acts.push({ i, t: -k * 0.05, D: 1.2, from: { ...this.now[i] }, to: this.shut(n), lane, way: 'no' }); }
    });
    if (!m.allow && this.out.length > 5) { const back = this.out.splice(0, m.cost); back.forEach((i) => { this.order.push(i); }); this.out.forEach((i, n) => { if (!ids.includes(i)) this.acts.push({ i, t: -0.2, D: 0.5, from: { ...this.now[i] }, to: this.shut(n), way: 'slide' }); }); }
    this.order.forEach((i, n) => this.acts.push({ i, t: -0.35 - n * 0.03, D: 0.5, from: { ...this.now[i] }, to: this.queue(n), way: 'slide' }));
    this.last = { ids, allow: m.allow };
  },
  act(o, t, x) {
    let open = 0;
    const live = new Set();
    for (const a of this.acts) {
      a.t += x.dt;
      const u = clamp(a.t / a.D), c = this.now[a.i];
      if (a.t < 0) continue;
      live.add(a.i);
      const f = a.from;
      if (a.way === 'in') { // up to the door, through it, onto a free place
        const k = clamp(u / 0.42), j = clamp((u - 0.42) / 0.58);
        c.x = u < 0.42 ? mix(f.x, 0.05, smooth(k)) : mix(0.05, a.to[0], smooth(j));
        c.z = u < 0.42 ? mix(f.z, a.lane, smooth(k)) : mix(a.lane, a.to[1], smooth(j));
        c.y = u < 0.42 ? hop(k, 0.35) : hop(j, 0.9); c.lie = 0; c.bad = 0; c.hot = u; open = Math.max(open, ramp(u, 0.12, 0.32) * (1 - ramp(u, 0.55, 0.8)));
      } else if (a.way === 'no') { // up to the door, and back off it
        const k = clamp(u / 0.4), j = clamp((u - 0.4) / 0.6);
        c.x = u < 0.4 ? mix(f.x, 0.72, smooth(k)) : mix(0.72, a.to[0], smooth(j)); c.z = u < 0.4 ? mix(f.z, a.lane, smooth(k)) : mix(a.lane, a.to[1], smooth(j));
        c.y = u < 0.4 ? hop(k, 0.35) : hop(j, 0.7); c.lie = smooth(j); c.bad = smooth(j); c.hot = 0;
      } else if (a.way === 'echo') { c.y = hop(clamp(u * 1.6), 0.7) + hop(clamp(u * 1.6 - 0.75), 0.25); c.echo = Math.sin(u * Math.PI); }
      else if (a.way === 'home') { const e = smooth(u); c.x = mix(f.x, a.to[0], e); c.z = mix(f.z, a.to[1], e); c.y = hop(u, 0.8); c.lie = f.lie * (1 - e); c.bad = f.bad * (1 - e); c.hot = 0; }
      else { const e = smooth(u); c.x = mix(f.x, a.to[0], e); c.z = mix(f.z, a.to[1], e); c.y = hop(u, 0.22); if (a.to === undefined || this.order.includes(a.i)) { c.lie = f.lie * (1 - e); c.bad = f.bad * (1 - e); } c.hot = 0; }
      if (u >= 1) { a.done = true; c.echo = 0; c.y = 0; }
    }
    this.acts = this.acts.filter((a) => !a.done);
    this.door += (open - this.door) * Math.min(1, x.dt * 14);
    const no = light(VIOLET), ok = light(LIME), same = light(LAVENDER);
    for (let i = 0; i < this.cubes; i++) {
      const k = (100 + i) * ST, c = this.now[i];
      x.d[k] = c.x; x.d[k + 1] = CUBE + c.y; x.d[k + 2] = c.z;
      turnTo(x.d, k, qmul(turn(UP, c.lie * 0.5), turn(Z, c.lie * Math.PI / 2)));
      for (let j = 0; j < 3; j++) x.d[k + 12 + j] = x.d0[k + 12 + j];
      tint(x.d, k, no, c.bad); tint(x.d, k, ok, c.hot * 0.4); tint(x.d, k, same, (c.echo || 0));
      x.d[k + 15] = 0.22 * (1 - c.bad) + c.hot * 0.2 + (c.echo || 0) * 0.8;
    }
    // places taken light up
    this.pads.forEach((_, p) => { const id = this.held[p], on = id === undefined ? 0 : ramp(this.now[id].hot, 0.75, 1); for (let i = 0; i < 25; i++) { const k = (p * 25 + i) * ST; for (let j = 0; j < 3; j++) x.d[k + 12 + j] = x.d0[k + 12 + j]; tint(x.d, k, light(LAVENDER), on); x.d[k + 15] = on * 0.16; } });
    // the door is the middle of the wall: it sinks to let one through
    for (const i of [4, 5, 14, 15, 24, 25, 34, 35]) { const k = (200 + i) * ST; x.d[k + 1] = x.d0[k + 1] - this.door * 1.62; }
    return this.acts.length > 0 || Math.abs(open - this.door) > 0.004 || this.door > 0.004;
  },
  calmly() { // reduced motion: straight to where things end
    for (const a of this.acts) { const c = this.now[a.i]; if (a.to) { [c.x, c.z] = a.to; } c.y = 0; c.echo = 0; c.lie = c.bad = a.way === 'no' ? 1 : a.way === 'slide' && !this.order.includes(a.i) ? c.bad : 0; c.hot = a.way === 'in' ? 1 : 0; }
    this.acts = [];
  },
};

// ---- what he works with: eight big keys on a board of 240 small ones ------------------------------
// The board is 26 by 12 places. Seven keys take six of them and AWS, the space bar, takes thirty:
// 312 - 7 x 6 - 30 = 240.
S.keys = {
  cam: { el: 0.86, az: -0.26 }, camTall: { el: 0.98, az: -0.2 }, sun: [-0.6, 1, 0.35], hover: -0.2, cell: 0.62,
  colors: [VIOLET, LIME, COCOA, MOSS, LAVENDER, CLAY, LILAC, BARK],
  inks: [CHALK, BARK, CHALK, CHALK, BARK, BARK, BARK, CHALK],
  // where each stands: its first column and line, and how many of them it takes (3 by 2 unless said)
  spots: (tall) => (tall ? [[1, 1], [2, 19, 10, 3], [8, 2], [3, 5], [9, 7], [1, 9], [7, 12], [2, 15]] : [[2, 1], [8, 8, 10, 3], [8, 2], [15, 1], [21, 2], [3, 6], [11, 5], [20, 6]]),
  make(tall) {
    const c = this.cell, cols = tall ? 13 : 26, lines = tall ? 24 : 12, a = [], ex = [], taken = new Set(), at = this.spots(tall);
    const place = (x, z) => [(x - (cols - 1) / 2) * c, (z - (lines - 1) / 2) * c];
    for (const [x, z, w = 3, d = 2] of at) for (let i = 0; i < w * d; i++) taken.add(`${x + (i % w)},${z + Math.floor(i / w)}`);
    for (let z = 0; z < lines; z++) for (let x = 0; x < cols; x++) if (!taken.has(`${x},${z}`)) { const [px, pz] = place(x, z); a.push({ p: [px, 0.34, pz], h: [0.27, 0.2, 0.27], r: 0.09, c: CHALK, g: 0.4 }); }
    ex.push({ p: [0, 0.07, 0], h: [(cols * c) / 2 + 0.16, 0.08, (lines * c) / 2 + 0.16], r: 0.08, c: PEBBLE, g: 0.3, v: 0 });
    this.tops = at.map(([x, z, w = 3, d = 2], i) => { const [px, pz] = place(x + (w - 1) / 2, z + (d - 1) / 2); ex.push({ p: [px, 0.46, pz], h: [(w * c) / 2 - 0.045, 0.34, (d * c) / 2 - 0.045], r: 0.13, c: this.colors[i], g: 0.6, v: 0, e: 0.12 }); return [px, 0.8, pz, (w - 3) * c * 0.5, (d - 2) * c * 0.5]; });
    this.down = this.tops.map(() => 9);
    return a.concat(ex);
  },
  // how far a place on the board is from a key (from the middle of a small one, from the inside of the wide one)
  away: ([px, , pz, w, d], x, z) => Math.hypot(Math.max(0, Math.abs(x - px) - w), Math.max(0, Math.abs(z - pz) - d)),
  act(o, t, x) {
    let busy = t < 2.4;
    this.press = this.tops.map((p, i) => {
      this.down[i] += x.dt;
      if (this.down[i] < 0.6) busy = true;
      const first = hop((t - 0.35 - i * 0.16) / 0.34, 0.24), own = hop(this.down[i] / 0.42, 0.3); // somebody types them in turn
      return Math.max(first, own);
    });
    this.tops.forEach((p, i) => { const k = (N + 1 + i) * ST; x.d[k + 1] = x.d0[k + 1] - this.press[i]; x.d[k + 15] = 0.12 + this.press[i] * 2; });
    for (let i = 0; i < N; i++) { // the small keys around feel it
      const k = i * ST; let y = 0;
      this.tops.forEach((p, j) => { if (this.press[j] > 0.002) y += this.press[j] * 0.5 * Math.exp(-((this.away(p, x.d0[k], x.d0[k + 2]) - 1.15) ** 2) * 2.2); });
      x.d[k + 1] = x.d0[k + 1] - y;
    }
    return busy;
  },
  tags() { const o = {}; this.tops.forEach((p, i) => { o[`k${i}`] = { o: p.slice(0, 3), ...(p[3] ? { h: 0.6, fit: 5.9 } : { h: 0.34, fit: 1.3 }), ax: 0.5, ay: 0.5 }; }); return o; },
  live(x, tags) { this.tops.forEach((p, i) => { tags[`k${i}`].o = [p[0], p[1] - (this.press?.[i] || 0), p[2]]; }); return tags; },
  table: 0.75, reach: 2,
  tell(m) { if (m.key !== undefined) this.down[m.key] = 0; },
  poke(i, x, p) { let best = -1, d = 1.1; this.tops.forEach((q, j) => { const e = this.away(q, p[0], p[2]); if (e < d) { d = e; best = j; } }); if (best >= 0) this.down[best] = 0; },
};

// ---- recommendations: an opening quotation mark, 120 blocks a stroke ------------------------------
// points of a grid inside a shape, exactly n of them
const fill = (n, inside, w, h) => {
  let lo = 0.05, hi = 2, best = [];
  for (let k = 0; k < 40; k++) {
    const s = (lo + hi) / 2, pts = [];
    for (let y = -h; y <= h; y += s) for (let x = -w; x <= w; x += s) if (inside(x, y)) pts.push([x, y]);
    if (pts.length >= n) { lo = s; best = [pts, s]; } else hi = s;
  }
  const [pts, s] = best, cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  pts.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
  return [pts.slice(0, n), s];
};
S.people = {
  cam: { el: 0.24, az: 0.44 }, camTall: { el: 0.2, az: 0.4 }, sun: [-0.5, 0.9, 0.9], hover: 0.35, out: 2,
  make() {
    const mark = (x, y) => { // a round body and a tail that curls up and over to the right
      if (Math.hypot(x, y + 1) < 1.08) return true;
      const r = Math.hypot(x - 1.05, y + 0.72), t = Math.atan2(y + 0.72, x - 1.05);
      return r > 1.42 - (3.2 - t) * 0.02 && r < 2.12 - Math.max(0, 2.3 - t) * 0.42 && t > 1.62 && t < 3.25;
    };
    const [pts, s] = fill(120, mark, 2.4, 2.7), h = s * 0.47, a = [];
    for (const ox of [-1.78, 1.38]) for (const [x, y] of pts) a.push({ p: [x + ox, y + 2.1 + h, 0], h: [h, h, 0.46], r: h * 0.45, c: COCOA, g: 0.65, e: 0.09 });
    this.turns = 0; this.since = 9; this.way = 1;
    return a;
  },
  act(o, t, x) { // each new voice turns the marks over, block by block
    this.since += x.dt;
    const one = light(COCOA), other = light(VIOLET), odd = this.turns % 2, was = odd ? one : other, is = odd ? other : one;
    for (let i = 0; i < N; i++) {
      const k = i * ST, w = (this.way > 0 ? x.d0[k] + 4 : 4 - x.d0[k]) * 0.075 + x.d0[k + 1] * 0.03, u = this.turns ? clamp((this.since - w) / 0.5) : 1, e = smooth(u);
      turnTo(x.d, k, turn(UP, this.way * Math.PI * (e - 1)));
      x.d[k + 2] = x.d0[k + 2] + hop(u, 0.55);
      for (let j = 0; j < 3; j++) x.d[k + 12 + j] = this.turns ? mix(was[j], is[j], clamp((u - 0.35) / 0.3)) : x.d0[k + 12 + j];
    }
    return this.since < 1.6;
  },
  tell(m) { if (m.turn) { this.turns++; this.since = 0; this.way = m.turn > 0 ? 1 : -1; } },
  poke() { this.tell({ turn: 1 }); },
};

// ---- off the clock: a volleyball, and it's in ------------------------------------------------------
// 216 panels wrapped round a ball (six faces, three strips each), and 24 pieces of court line.
const FACE = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]], ALONG = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
S.off = {
  cam: { el: 0.2, az: 0.46 }, camTall: { el: 0.22, az: 0.4 }, sun: [-0.7, 1, 0.55], hover: 0, R: 2.45, idle: true, soft: 1.6,
  fitBox: [[-2.6, 0, -2.6], [2.6, 5.3, 2.6]],
  tile(i) { const f = Math.floor(i / 36), t = i % 36, c = t % 6, r = Math.floor(t / 6), w = Math.PI / 12, seam = 0.012; return { f, u: (c - 2.5) * w, v: (r - 2.5) * w + (r % 2 ? -seam : seam) * 0.6, strip: Math.floor(r / 2) }; },
  make() {
    const a = [], R = this.R;
    this.own = [];
    for (let i = 0; i < 216; i++) {
      const { f, u, v, strip } = this.tile(i), n0 = FACE[f], A = ALONG[f % 3], B = cross(n0, A), gu = Math.tan(u), gv = Math.tan(v);
      const n = unit([0, 1, 2].map((j) => n0[j] + A[j] * gu + B[j] * gv)), k = dot(A, n), xx = unit(A.map((q, j) => q - n[j] * k)), q = lay(xx, n), hw = (R * Math.PI) / 24;
      this.own.push([n, q]);
      a.push({ p: [n[0] * R, R + 0.12 + n[1] * R, n[2] * R], q, h: [hw - 0.006, hw - 0.012, 0.11], r: 0.05, g: 0.5, v: 0.03, c: strip === 1 ? CHALK : (strip === 0) === f < 3 ? LAVENDER : COCOA, ball: [f, u, v] });
    }
    for (let i = 0; i < 24; i++) a.push({ p: [(i - 11.5) * 0.78, 0.02, 0.35], h: [0.385, 0.025, 0.17], r: 0.01, g: 0.2, c: CHALK, v: 0 });
    this.y = 7.5; this.vy = 0; this.vr = 1.7; this.ang = 0; this.flat = 0; this.ball = [0, R + 0.12, 0, R]; this.spin = [0, 0, 0, 1];
    return a;
  },
  axis: unit([0.25, 1, 0.35]),
  act(o, t, x) {
    if (t < 0.02) { this.y = 7.5; this.vy = 0; this.vr = 1.7; }
    const G = 24, R = this.R; let dt = x.dt;
    this.vy -= G * dt; this.y += this.vy * dt;
    if (this.y < 0) { this.y = 0; if (this.vy < -1.6) { this.flat = Math.min(0.16, -this.vy * 0.011); this.vy = -this.vy * 0.58; } else this.vy = 0; }
    this.flat *= Math.exp(-dt * 11);
    this.vr += (0.32 - this.vr) * dt * 0.7; this.ang += this.vr * dt;
    const q = turn(this.axis, this.ang), cy = R + 0.12 + this.y - this.flat * R;
    this.ball = [0, cy, 0, R * (1 - this.flat * 0.35)]; this.spin = q;
    for (let i = 0; i < 216; i++) { const k = i * ST, [n, w] = this.own[i], v = rot(q, n); x.d[k] = v[0] * R; x.d[k + 1] = cy + v[1] * R; x.d[k + 2] = v[2] * R; turnTo(x.d, k, qmul(q, w)); }
    return true;
  },
  poke(i) { if (i < 216 && this.y < 2.5) { this.vy = 12.5; this.vr = 7; } },
};

// ---- contact: hello, written with one run of dominoes ----------------------------------------------
const HELLO = [[-13, 0.6], [-11.7, 1.6], [-10, 4], [-8.7, 7], [-8.5, 9.2], [-9.6, 9.6], [-10.4, 7.6], [-10.6, 4], [-10.6, 0], [-10.5, 0.2], [-10.2, 2.4], [-8.9, 4.5], [-7.2, 4.6], [-6.5, 2.9], [-6.5, 0.7], [-5.5, -0.5], [-4, 0.7], [-2.5, 2.2], [-1.2, 3.7], [-1.9, 5], [-3.5, 4.6], [-4, 2.4], [-3.1, 0.1], [-1.4, -0.5], [0.4, 1.1], [1.9, 4.2], [2.9, 7.4], [2.7, 9.5], [1.5, 9.5], [0.9, 7.2], [0.9, 3], [1.4, 0.1], [2.8, -0.5], [4.3, 1.3], [5.7, 4.4], [6.7, 7.4], [6.5, 9.5], [5.3, 9.5], [4.7, 7.2], [4.7, 3], [5.2, 0.1], [6.5, -0.5], [8, 0.6], [8.5, 2.8], [9.7, 4.6], [11.4, 4.3], [12.2, 2], [11.1, -0.3], [9.2, -0.3], [8.4, 1.9], [9.2, 4.2], [11, 5.1], [13, 4.7], [14.6, 5.2]];
S.contact = pushable((i) => (i % 12 === 5 ? LIME : CHALK), {
  cam: { el: 0.98, az: -0.12 }, camTall: { el: 1.02, az: -0.06 }, sun: [-0.7, 1, 0.3],
  path() {
    const p = along(HELLO.map(([x, y]) => [x * 0.86, (4.4 - y) * 0.9]));
    // where the line crosses itself, the later stroke makes room for the earlier one
    this.gap = p.map(([x, z], i) => { for (let j = 0; j < i - 8; j++) if (Math.hypot(p[j][0] - x, p[j][1] - z) < 0.5) return true; return false; });
    return p;
  },
  opening(an, t) { // it says it once: a wave runs along the word
    an.fill(0);
    if (t < 0.4 || t > 5) return t < 5;
    for (let i = 0; i < N; i++) { const u = (i - (t - 0.4) * 104) / 9; an[i] = 0.55 * Math.exp(-u * u); }
    return true;
  },
});
{ const { make, act } = S.contact;
  S.contact.make = function hello(tall) { return make.call(this, tall).map((b, i) => (this.gap[i] ? { ...b, h: [0.001, 0.001, 0.001], r: 0 } : b)); };
  S.contact.act = act; }

// ---- the footer: a clock ----------------------------------------------------------------------------
// 24 by 10 is 240. Four figures, each four blocks wide and seven high, say the time in New Delhi, and
// the bottom row is the minute: a block is 2.5 seconds. Whatever changes turns over, as it does on an
// old station board. By night the figures are the lamps.
const FIGURES = ['6999996', '2622227', '691248f', '6916196', '999f111', 'f8e1196', '698e996', 'f112244', '6996996', '6997196']; // a digit a row, a bit a block
const SHOW = { day: [CHALK, COCOA, LAVENDER], night: [VIOLET, LIME, LILAC], glow: [0, 0.62, 0.22], out: [0, 0.2, 0.08] }; // the wall, the figures, the minute
S.clock = {
  cam: { el: 0.2, az: -0.34 }, camTall: { el: 0.24, az: -0.26 }, sun: [-0.55, 1, 0.8], hover: 0.3, out: 2, lamps: true, cell: 0.5, beat: 2.5,
  now: () => (Date.now() / 1000 + 5.5 * 3600) % 86400, // seconds since midnight, five and a half hours ahead of UTC all year
  face(s) { // what each block is, `s` seconds into the day: 0 the wall, 1 a figure, 2 the minute
    const up = new Uint8Array(N), m = Math.floor(s / 60);
    [[1, m / 600], [6, (m / 60) % 10], [14, (m / 10) % 6], [19, m % 10]].forEach(([x, n]) => [...FIGURES[Math.floor(n)]].forEach((bits, y) => { for (let c = 0; c < 4; c++) up[(y + 1) * 24 + x + c] = (parseInt(bits, 16) >> (3 - c)) & 1; }));
    for (const y of [2, 3, 5, 6]) up[y * 24 + 11] = up[y * 24 + 12] = 2;
    for (let c = 0; c <= (s % 60) / this.beat; c++) up[216 + c] = 2;
    return up;
  },
  make() {
    const c = this.cell;
    this.is = new Uint8Array(N); this.was = new Uint8Array(N); this.since = new Float32Array(N).fill(9); this.rings = [];
    return Array.from({ length: N }, (_, i) => ({ p: [((i % 24) - 11.5) * c, (9.5 - Math.floor(i / 24)) * c, 0], h: [c * 0.46, c * 0.46, 0.17], r: 0.06, c: CHALK, g: 0.5 }));
  },
  act(o, t, x) {
    if (t < 0.02) { this.is.fill(0); this.was.fill(0); this.since.fill(9); }
    const up = t < 0.15 ? this.is : this.face(this.now()), sun = x.sun ?? 1, day = SHOW.day.map(light), night = SHOW.night.map(light);
    let busy = t < 0.2;
    if (x.calm) up.fill(0, 216); else if (x.rest) up.set(this.is.subarray(216), 216); // with nobody there the time goes on and the bottom row waits
    for (const r of this.rings) r.t += x.dt;
    this.rings = this.rings.filter((r) => r.t < 2.4);
    for (let i = 0; i < N; i++) {
      const k = i * ST, col = i % 24, row = Math.floor(i / 24);
      if (up[i] !== this.is[i]) { this.was[i] = this.is[i]; this.is[i] = up[i]; this.since[i] = x.calm ? 9 : -(t < 0.4 ? col * 0.04 + hash(i) * 0.1 : row === 9 ? (up[i] ? 0 : col * 0.02) : row * 0.035); }
      this.since[i] += x.dt;
      const u = clamp(this.since[i] / 0.6), a = this.was[i], b = this.is[i], w = clamp((u - 0.25) / 0.4);
      let spin = Math.PI * (u >= 1 ? 0 : outBack(u, 1.2) - 1), z = mix(SHOW.out[a], SHOW.out[b], smooth(u)) + hop(u, 0.3);
      if (u < 1) busy = true;
      for (const r of this.rings) { const v = clamp((r.t * 17 - Math.hypot(col - r.i % 24, row - Math.floor(r.i / 24))) / 8); if (v < 1) busy = true; spin += TAU * smooth(v); z += hop(v, 0.55); }
      turnTo(x.d, k, turn(X, spin)); x.d[k + 2] = z;
      for (let j = 0; j < 3; j++) x.d[k + 12 + j] = mix(mix(night[a][j], night[b][j], w), mix(day[a][j], day[b][j], w), sun) * (1 + (hash(i + 0.5) - 0.5) * 0.06);
      x.d[k + 15] = mix(SHOW.glow[a], SHOW.glow[b], w) * (1 - sun);
    }
    return busy;
  },
  tags() { return { city: { o: [-6, 0, 0.75], h: 0.78, ay: 0 } }; },
  more: () => [[-6, 0, 1.6], [6, 0, 1.6]],
  poke(i) { this.rings.push({ i, t: 0 }); if (this.rings.length > 3) this.rings.shift(); },
};
