// Gives a letter (letters.js) its depth: the face, the sides, and a narrow slope between the two that
// catches the light. The painter wants vertices of 12 bytes: the place in ems as 4 x int16 / 16384, and
// the way it faces as 4 x int8.
import { depth, slope, units } from './letters.js';

export const solid = ({ rings, face }) => {
  const n = rings.reduce((sum, r) => sum + r.length / 3, 0), top = depth / 2, low = top - slope;
  const bytes = new ArrayBuffer(n * 7 * 12), place = new Int16Array(bytes), way = new Int8Array(bytes), order = new Uint16Array(face.length + n * 12);
  const put = (v, x, y, z, nx, ny, nz) => {
    const l = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    place[v * 6] = Math.round(x * 16384); place[v * 6 + 1] = Math.round(y * 16384); place[v * 6 + 2] = Math.round(z * 16384);
    way[v * 12 + 8] = Math.round(nx * l); way[v * 12 + 9] = Math.round(ny * l); way[v * 12 + 10] = Math.round(nz * l);
  };
  let o = 0, k = 0;
  const tri = (a, b, c) => { order[o++] = a; order[o++] = b; order[o++] = c; };
  // seen from the front, its corners run against the clock (where a letter is thin a slope may fold over)
  const front = (a, b, c) => { const A = a * 6, B = b * 6, C = c * 6; if ((place[B] - place[A]) * (place[C + 1] - place[A + 1]) < (place[B + 1] - place[A + 1]) * (place[C] - place[A])) tri(a, c, b); else tri(a, b, c); };
  for (const r of rings) {
    const m = r.length / 3, X = [], Y = [], SX = [], SY = []; // the points, and the way each side faces
    for (let i = 0, x = 0, y = 0; i < m; i++) { X.push((x += r[i * 3]) / units); Y.push((y += r[i * 3 + 1]) / units); }
    for (let i = 0; i < m; i++) { const j = (i + 1) % m, dx = X[j] - X[i], dy = Y[j] - Y[i], l = Math.sqrt(dx * dx + dy * dy) || 1; SX.push(dy / l); SY.push(-dx / l); }
    const round = (a, b) => SX[a] * SX[b] + SY[a] * SY[b] > 0.72; // a curve, or a corner
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, p = (i + m - 1) % m, mx = SX[p] + SX[i], my = SY[p] + SY[i], l = Math.sqrt(mx * mx + my * my) || 1, dx = mx / l, dy = my / l;
      const far = r[i * 3 + 2] / units, ix = X[i] - dx * far, iy = Y[i] - dy * far, v = n * 3 + (k + i) * 4;
      put(k + i, ix, iy, top, 0, 0, 1); // the face
      put(n + k + i, ix, iy, top, dx * 0.3, dy * 0.3, 0.95); // the slope, from here
      put(n * 2 + k + i, X[i], Y[i], low, dx * 0.8, dy * 0.8, 0.6); // to here
      const a = round(p, i), b = round(i, j), ax = a ? mx : SX[i], ay = a ? my : SY[i], bx = b ? SX[i] + SX[j] : SX[i], by = b ? SY[i] + SY[j] : SY[i];
      put(v, X[i], Y[i], -top, ax, ay, 0); put(v + 1, X[j], Y[j], -top, bx, by, 0); put(v + 2, X[j], Y[j], low, bx, by, 0); put(v + 3, X[i], Y[i], low, ax, ay, 0); // the side
      tri(v, v + 1, v + 2); tri(v, v + 2, v + 3); // outlines run with the letter on their left, so it shows from outside
    }
    for (let i = 0; i < m; i++) { const a = k + i, b = k + ((i + 1) % m); front(n * 2 + a, n * 2 + b, n + b); front(n * 2 + a, n + b, n + a); }
    k += m;
  }
  for (let i = 0; i < face.length; i += 3) front(face[i], face[i + 1], face[i + 2]);
  return { bytes, order };
};
