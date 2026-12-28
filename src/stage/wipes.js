// How the next sheet of paper comes in: a clip-path for a page that is `p` (0-1) of the way in.
// `at` is a point of the screen (px) that a round opening grows from.
import { clamp, smooth } from './cast.js';

const pc = (v) => `${(v * 100).toFixed(3)}%`;
// (the shapes run a little past the sheet, whose own edges would otherwise show as a hairline)
const strips = (n, tops) => { // n columns side by side, each open from its own height down
  const pts = ['-1% 101%'];
  for (let k = 0; k < n; k++) pts.push(`${k ? pc(k / n) : '-1%'} ${pc(tops[k])}`, `${k < n - 1 ? pc((k + 1) / n) : '101%'} ${pc(tops[k])}`);
  return `polygon(${pts.join(',')},101% 101%)`;
};
export const WIPES = {
  up: (p) => `inset(${pc(1 - smooth(p))} 0 0 0)`,
  down: (p) => `inset(0 0 ${pc(1 - smooth(p))} 0)`,
  left: (p) => `inset(0 0 0 ${pc(1 - smooth(p))})`,
  // from the middle out, like a curtain
  open: (p) => { const e = (1 - smooth(p)) / 2; return `inset(0 ${pc(e)})`; },
  // from both sides, meeting where the wall will stand
  close: (p) => { const e = smooth(p) * 0.5; return p >= 1 ? 'inset(0)' : `polygon(-1% -1%,${pc(e)} -1%,${pc(e)} 101%,${pc(1 - e)} 101%,${pc(1 - e)} -1%,101% -1%,101% 101%,-1% 101%)`; },
  // a ring that grows from something on the page
  iris: (p, W, H, at) => { const [x, y] = at || [W / 2, H / 2], far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)); return `circle(${(far * p ** 1.7 * 1.01).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`; },
  // a slanted edge, like a page being drawn across
  slant: (p) => { const e = smooth(p) * 1.36; return `polygon(${pc(0.9964 - e)} 101%,${pc(1.3636 - e)} -1%,101% -1%,101% 101%)`; },
  // columns that rise one after another
  bars: (p, W) => { const n = W < 700 ? 7 : 14; return strips(n, Array.from({ length: n }, (_, k) => 1 - smooth(clamp(p * 1.75 - (k / n) * 0.75)))); },
  // steps: the same, from the far side, each a little behind
  steps: (p, W) => { const n = W < 700 ? 5 : 9; return strips(n, Array.from({ length: n }, (_, k) => 1 - smooth(clamp(p * 1.75 - (1 - k / n) * 0.75)))); },
};
// whether a wipe that is `p` of the way in has reached a point of the screen
export const covers = (kind, p, W, H, at, x, y) => {
  if (p <= 0) return false;
  if (p >= 1) return true;
  const e = smooth(p), u = x / W;
  if (kind === 'up') return y > (1 - e) * H;
  if (kind === 'down') return y < e * H;
  if (kind === 'left') return u > 1 - e;
  if (kind === 'open') return Math.abs(u - 0.5) < e / 2;
  if (kind === 'close') return u < e / 2 || u > 1 - e / 2;
  if (kind === 'slant') return u > 1 - e * 1.36 + 0.36 * (1 - y / H);
  if (kind === 'iris') { const [ax, ay] = at || [W / 2, H / 2], far = Math.hypot(Math.max(ax, W - ax), Math.max(ay, H - ay)); return Math.hypot(x - ax, y - ay) < far * p ** 1.7; }
  const back = kind === 'steps', n = back ? (W < 700 ? 5 : 9) : W < 700 ? 7 : 14, k = Math.min(n - 1, Math.floor(u * n)) / n;
  return y > (1 - smooth(clamp(p * 1.75 - (back ? 1 - k : k) * 0.75))) * H;
};
