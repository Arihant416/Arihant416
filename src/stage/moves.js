// How the cast gets from one page to the next. Each way of travelling is a small rule on top of
// the same idea: every block has a place to leave, a place to arrive at, and a moment to go.
import { M, N, ST, TAU, clamp, hash, mix, qmul, ramp, smooth, turn, unit } from './cast.js';

const read = (P) => { // twelve slices from left to right, each from the front to the back
  const ix = Array.from({ length: N }, (_, i) => i).sort((a, b) => P[a * ST] - P[b * ST]), o = [];
  for (let c = 0; c < 12; c++) o.push(...ix.slice(c * 20, c * 20 + 20).sort((a, b) => P[a * ST + 2] - P[a * ST + 1] * 0.7 - (P[b * ST + 2] - P[b * ST + 1] * 0.7)));
  return o;
};
const WAYS = {
  run: { same: true, wait: 'index', back: false },
  unroll: { same: true, wait: 'index' },
  hop: { wait: 'x' }, tumble: { wait: 'x' }, swirl: { wait: 'mix' }, sink: { wait: 'x' }, lift: { wait: 'mix' }, slide: { same: true, wait: 'mix' }, burst: { wait: 'mix' },
};

// Who goes where, and when: worked out once for each pair of pages.
export const plan = (A, B, way = 'hop') => {
  const { same, wait: by } = WAYS[way], to = new Int32Array(M), wait = new Float32Array(M);
  const a = same ? null : read(A), b = same ? null : read(B);
  for (let i = 0; i < N; i++) {
    const me = same ? i : a[i], golden = (i * 0.6180339) % 1;
    to[me] = same ? i : b[i];
    wait[me] = by === 'index' ? (i / N) * 0.92 + golden * 0.08 : by === 'x' ? (i / N) * 0.78 + golden * 0.22 : golden;
  }
  for (let i = N; i < M; i++) { to[i] = i; wait[i] = 0.35 + 0.3 * hash(i); }
  return { to, wait, way };
};

const axis = Array.from({ length: M }, (_, i) => unit([hash(i) - 0.5, (hash(i + 9) - 0.5) * 0.4, hash(i + 31) - 0.5]));

// one block, `t` of the way (0-1) from A (at float a) to B (at float b), written to o at float k
const travel = (o, k, A, a, B, b, t, i, way) => {
  const u = 1 - t, far = Math.hypot(A[a] - B[b], A[a + 1] - B[b + 1], A[a + 2] - B[b + 2]), big = i < N;
  let c = 0;
  for (let j = 4; j < 8; j++) c += A[a + j] * B[b + j];
  const s = c < 0 ? -1 : 1;
  if (way === 'sink' && big) { // down through the paper here, up through it there
    const first = t < 0.5, P = first ? A : B, q = first ? a : b, d = first ? t * 2 : 2 - t * 2;
    for (let j = 0; j < ST; j++) o[k + j] = P[q + j];
    o[k + 1] -= d * d * (2.2 + P[q + 1]);
    return;
  }
  if (!big) { // spare parts (walls, frames, trays) grow and fold away where they stand
    const from = A[a + 8] > 0.01, into = B[b + 8] > 0.01;
    if (!from || !into) {
      const P = into ? B : A, q = into ? b : a, w = into ? ramp(t, 0.45, 1) : 1 - ramp(t, 0, 0.4);
      for (let j = 0; j < ST; j++) o[k + j] = P[q + j];
      o[k] = P[q]; o[k + 1] = P[q + 1] * w; o[k + 9] = P[q + 9] * w;
      if (w < 0.02) { o[k + 8] = 0.001; o[k + 9] = 0.001; o[k + 10] = 0.001; o[k + 1] = -0.3; }
      return;
    }
  }
  for (let j = 0; j < 4; j++) o[k + j] = A[a + j] * u + B[b + j] * t;
  let l = 0;
  for (let j = 4; j < 8; j++) { o[k + j] = A[a + j] * u + B[b + j] * t * s; l += o[k + j] ** 2; }
  l = Math.sqrt(l) || 1;
  for (let j = 4; j < 8; j++) o[k + j] /= l;
  // sizes: the long way round would look like stretching, so each side changes at the right end
  for (let j = 8; j < 11; j++) { const thin = B[b + j] < A[a + j], w = thin ? 1 - u * u * u : t * t * t; o[k + j] = A[a + j] + (B[b + j] - A[a + j]) * w; }
  const e = A[a + 8] < 0.01 ? 1 : B[b + 8] < 0.01 ? 0 : ramp(t, 0.2, 0.8);
  for (let j = 11; j < 16; j++) o[k + j] = mix(A[a + j], B[b + j], e);
  // round the ball, or off it
  const ba = A[a + 16], bb = B[b + 16];
  if (bb) { o[k + 16] = bb * ramp(t, 0.7, 1); for (let j = 17; j < 20; j++) o[k + j] = B[b + j]; } else { o[k + 16] = ba * (1 - ramp(t, 0, 0.3)); for (let j = 17; j < 20; j++) o[k + j] = A[a + j]; }
  if (!big) return;
  const arch = 4 * t * u;
  if (way === 'run') { o[k + 1] += arch * (0.3 + far * 0.05); return; }
  if (way === 'slide') { o[k + 1] += arch * 0.25; return; }
  if (way === 'swirl') { // once round the middle, on the way
    const an = Math.sin(Math.PI * t) * (0.7 + 0.7 * hash(i + 3)), x = o[k], z = o[k + 2];
    o[k] = x * Math.cos(an) + z * Math.sin(an); o[k + 2] = -x * Math.sin(an) + z * Math.cos(an); o[k + 1] += arch * (0.8 + far * 0.12 + hash(i) * 0.9);
  } else if (way === 'burst') { const r = Math.hypot(o[k], o[k + 2]) + 0.6, g = (arch * (1.4 + hash(i) * 1.6)) / r; o[k] += o[k] * g; o[k + 2] += o[k + 2] * g; o[k + 1] += arch * (0.8 + hash(i + 5) * 1.6); }
  else if (way === 'lift') o[k + 1] += arch * (0.5 + hash(i) * 0.8);
  else o[k + 1] += arch * (0.25 + far * 0.13);
  if (way === 'tumble' || way === 'burst' || way === 'unroll') { const q = qmul(turn(axis[i], TAU * smooth(t)), [o[k + 4], o[k + 5], o[k + 6], o[k + 7]]); for (let j = 0; j < 4; j++) o[k + 4 + j] = q[j]; }
};

// the whole cast, `p` of the way. `spread`: how far apart the first and the last set off.
export const blend = (o, A, B, { to, wait, way }, p, ease = smooth, spread = 0.7) => {
  for (let i = 0; i < M; i++) travel(o, i * ST, A, i * ST, B, to[i] * ST, ease(clamp(p * (1 + spread) - wait[i] * spread)), i, way);
};
