// Domino runs: a line on the floor, dominoes along it, and how a fall travels and is undone.
import { N, clamp, qmul, rot, turn, UP } from './cast.js';

export const DOMINO = { hw: 0.36, hh: 0.66, ht: 0.095 }; // half width, height, thickness
const H = DOMINO.hh * 2, T = DOMINO.ht * 2;

// A smooth line through (or near) the given floor points, as N places at equal steps. The last
// place is exactly the last point, so a run can end against something.
export const along = (pts, n = N) => {
  const P = [pts[0], pts[0], ...pts, pts.at(-1), pts.at(-1)], line = [];
  for (let i = 0; i + 3 < P.length; i++) {
    for (let k = 0; k < 40; k++) {
      const t = k / 40, a = (1 - t) ** 3 / 6, b = (3 * t ** 3 - 6 * t * t + 4) / 6, c = (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, d = t ** 3 / 6;
      line.push([0, 1].map((j) => P[i][j] * a + P[i + 1][j] * b + P[i + 2][j] * c + P[i + 3][j] * d));
    }
  }
  line.push(pts.at(-1));
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const step = far.at(-1) / (n - 1), out = [];
  for (let i = 0, k = 0; i < n; i++) {
    const s = Math.min(i * step, far.at(-1));
    while (k < line.length - 2 && far[k + 1] < s) k++;
    const u = (s - far[k]) / (far[k + 1] - far[k] || 1), a = line[k], b = line[k + 1];
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0]);
  }
  for (let i = 0; i < n; i++) { // each faces along the line
    const a = out[Math.max(0, i - 1)], b = out[Math.min(n - 1, i + 1)];
    out[i][2] = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  }
  out.step = step;
  return out;
};

// One domino at place [x, z, facing], tipped by `an` over its front foot.
export const domino = ([x, z, yaw], an, c, g = 0.5) => {
  const { hw, hh, ht } = DOMINO, y = turn(UP, yaw), d = rot(y, [1, 0, 0]);
  const q = qmul(y, turn([0, 0, 1], -an)), foot = an >= 0 ? ht : -ht, m = rot(q, [-foot, hh, 0]);
  return { p: [x + d[0] * foot + m[0], m[1], z + d[2] * foot + m[2]], q, h: [ht, hh, hw], r: 0.045, g, c, v: 0.06 };
};

// How far a domino can tip before the next one (tipped by `next`) stops it.
const room = (next, step) => next + Math.asin(clamp((step * Math.cos(next) - T) / H, -1, 1));

// Where every domino ends up when the run has fallen: the last one leans by `last` on whatever
// stopped it, and each earlier one rests on the next.
export const fallen = (step, last, n = N) => {
  const a = new Float32Array(n);
  a[n - 1] = last;
  for (let i = n - 2; i >= 0; i--) a[i] = room(a[i + 1], step);
  return a;
};

// The fall, `t` seconds after the first one is pushed. It gathers speed over the first few
// dominoes, then runs on at a steady `pace` (dominoes a second).
export const START = 0.42;
export const fallAt = (rest, t, pace, out) => {
  const n = rest.length;
  for (let i = 0; i < n; i++) {
    const hit = i === 0 ? 0 : START + 0.3 * (1 - Math.exp(-i / 5)) + i / pace;
    const x = clamp((t - hit) / (i === 0 ? 0.62 : 0.5));
    const knock = t - hit - (i === 0 ? 0.62 : 0.5);
    out[i] = rest[i] * x ** 2.3 - (knock > 0 && knock < 0.3 ? 0.028 * Math.sin((knock / 0.3) * Math.PI) : 0);
  }
  return out;
};
export const fallEnds = (pace, n = N) => START + 0.3 + n / pace + 0.5;

// Getting back up: the last to fall is the first to stand, a little too far, then straight.
export const riseAt = (rest, t, span, out) => {
  const n = rest.length;
  for (let i = 0; i < n; i++) {
    const x = clamp((t - ((n - 1 - i) / n) * span) / 0.8), u = 1 - x;
    out[i] = rest[i] * u ** 2.6 * (1 + 1.6 * x) - 0.075 * Math.sin(x * Math.PI) * x * x * 1.6;
  }
  return out;
};
// No domino ever passes through the one in front of it.
export const settle = (an, step) => {
  for (let i = an.length - 2; i >= 0; i--) an[i] = Math.min(an[i], room(Math.max(an[i + 1], 0), step));
  return an;
};
