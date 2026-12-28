// The cast: 240 blocks and 24 spare parts (trays, crate walls, lids). Every scene is the same
// cast standing in a different way. Plain numbers here: no DOM, no WebGL, no React.
export const N = 240;
export const EX = 24;
export const M = N + EX;
// floats per piece: place 3, corner radius 1 | turn 4 | half size 3, shine 1 | colour 3, glow 1
// | on the ball 1, its face 1, where on that face 2 (see ballTile)
export const ST = 20;

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => x * x * (3 - 2 * x);
export const ramp = (x, a, b) => smooth(clamp((x - a) / (b - a)));
export const outBack = (t, s = 1.3) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
export const rnd = (seed) => { let s = seed * 7919 + 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// --- turns (quaternions, x y z w) ---------------------------------------------------------
export const UP = [0, 1, 0];
export const STILL = [0, 0, 0, 1];
export const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const turn = (ax, an) => { const s = Math.sin(an / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(an / 2)]; };
export const rot = (q, v) => {
  const [x, y, z, w] = q;
  const a = [y * v[2] - z * v[1] + w * v[0], z * v[0] - x * v[2] + w * v[1], x * v[1] - y * v[0] + w * v[2]];
  return [v[0] + 2 * (y * a[2] - z * a[1]), v[1] + 2 * (z * a[0] - x * a[2]), v[2] + 2 * (x * a[1] - y * a[0])];
};
export const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// the turn that lays a piece's width along `x` and points its face along `n`
export const lay = (x, n) => {
  const y = cross(n, x);
  const m = [x[0], y[0], n[0], x[1], y[1], n[1], x[2], y[2], n[2]];
  const T = m[0] + m[4] + m[8];
  if (T > 0) { const t = Math.sqrt(T + 1) * 2; return [(m[7] - m[5]) / t, (m[2] - m[6]) / t, (m[3] - m[1]) / t, t / 4]; }
  if (m[0] > m[4] && m[0] > m[8]) { const t = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [t / 4, (m[1] + m[3]) / t, (m[2] + m[6]) / t, (m[7] - m[5]) / t]; }
  if (m[4] > m[8]) { const t = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / t, t / 4, (m[5] + m[7]) / t, (m[2] - m[6]) / t]; }
  const t = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2;
  return [(m[2] + m[6]) / t, (m[5] + m[7]) / t, t / 4, (m[3] - m[1]) / t];
};

// --- colour: hex to light, and a hair of difference between pieces, so none looks stamped ----
export const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const known = {};
export const light = (hex) => known[hex] || (known[hex] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)));

// one piece into the picture's memory: { p, h, q, r, c, g, e, v, ball }
export const put = (d, i, b) => {
  const k = i * ST, c = light(b.c), q = b.q || STILL, v = 1 + (hash(i + 0.5) - 0.5) * (b.v ?? 0.09);
  d[k] = b.p[0]; d[k + 1] = b.p[1]; d[k + 2] = b.p[2]; d[k + 3] = b.r ?? 0.05;
  d[k + 4] = q[0]; d[k + 5] = q[1]; d[k + 6] = q[2]; d[k + 7] = q[3];
  d[k + 8] = b.h[0]; d[k + 9] = b.h[1]; d[k + 10] = b.h[2]; d[k + 11] = b.g ?? 0.4;
  d[k + 12] = c[0] * v; d[k + 13] = c[1] * v; d[k + 14] = c[2] * v; d[k + 15] = b.e || 0;
  const o = b.ball;
  d[k + 16] = o ? 1 : 0; d[k + 17] = o ? o[0] : 0; d[k + 18] = o ? o[1] : 0; d[k + 19] = o ? o[2] : 0;
};
// a piece that has nothing to do in this scene waits, tiny, under the floor
export const away = (x, z, c) => ({ p: [x, -0.25, z], h: [0.001, 0.001, 0.001], r: 0, c });
