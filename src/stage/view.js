// The camera for a page: just far enough back for everything to fill the room it is given.
import { rot, STILL } from './cast.js';
import { cap, depth } from './letters.js';

// the eight corners of a piece, for measuring
export const corners = (b, out = []) => {
  for (const X of [-1, 1]) for (const Y of [-1, 1]) for (const Z of [-1, 1]) {
    const v = rot(b.q || STILL, [X * b.h[0], Y * b.h[1], Z * b.h[2]]);
    out.push([b.p[0] + v[0], b.p[1] + v[1], b.p[2] + v[2]]);
  }
  return out;
};

// What has to stay in view on a page: the letters, or two opposite corners the scene names itself
// (`window`, `fitBox`), or else every piece; and any `more` points for things that lean, bounce,
// turn or are written on the floor.
export const boxOf = (f, tall, list = f.make(tall), letters = f.letters?.(tall)) => {
  const box = [], frame = f.window?.(tall) || f.fitBox;
  if (letters) {
    for (const l of letters) for (const X of [l.left, l.right]) for (const Y of [0, cap * l.E]) for (const Z of [-1, 1]) box.push([X, Y, l.z + (Z * depth * l.E) / 2]);
    return box;
  }
  if (frame) { const [a, b] = frame; for (const X of [a[0], b[0]]) for (const Y of [a[1], b[1]]) for (const Z of [a[2], b[2]]) box.push([X, Y, Z]); } else for (const b of list) if (b && b.h[0] > 0.01) corners(b, box);
  if (f.more) box.push(...f.more(tall));
  return box;
};

// `box`: points to keep in view; `room`: left, top, right, bottom as shares of the canvas;
// `as`: the canvas shape. Returns { at, el, az, D, fov, x, y }.
export const fit = (box, cam, room, as) => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of box) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], q[j]); hi[j] = Math.max(hi[j], q[j]); }
  const at = cam.at || lo.map((v, j) => (v + hi[j]) / 2), fov = cam.fov || 0.46, tn = Math.tan(fov / 2);
  const ce = Math.cos(cam.el), se = Math.sin(cam.el), sa = Math.sin(cam.az), ca = Math.cos(cam.az);
  const pts = box.map((q) => {
    const v = [q[0] - at[0], q[1] - at[1], q[2] - at[2]];
    return [v[0] * ca - v[2] * sa, -v[0] * se * sa + v[1] * ce - v[2] * se * ca, v[0] * ce * sa + v[1] * se + v[2] * ce * ca];
  });
  const w = (room[2] - room[0]) * 2, h = (room[3] - room[1]) * 2;
  let near = 2, far = 200, b;
  for (let i = 0; i < 26; i++) {
    const D = (near + far) / 2;
    b = [1e9, 1e9, -1e9, -1e9];
    let bad = false;
    for (const q of pts) {
      const z = (D - q[2]) * tn;
      if (z <= 0.05) { bad = true; break; }
      const X = q[0] / z / as, Y = q[1] / z;
      if (X < b[0]) b[0] = X; if (Y < b[1]) b[1] = Y; if (X > b[2]) b[2] = X; if (Y > b[3]) b[3] = Y;
    }
    if (bad || b[2] - b[0] > w || b[3] - b[1] > h) near = D; else far = D;
  }
  // slack: how far it could still move to either side inside its room (in the units of x)
  return { at, el: cam.el, az: cam.az, D: far, fov, x: room[0] + room[2] - 1 - (b[0] + b[2]) / 2, y: 1 - room[1] - room[3] - (b[1] + b[3]) / 2, slack: Math.max(0, (w - b[2] + b[0]) / 2) };
};
