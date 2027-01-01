// Rain on a window, as plain numbers: drops land, hang there, grow heavy, run down and take others with them.
// In px of the page, y down. Nothing here draws (stage.js does).
const MOST = 340, RATE = 26; // drops at once; new ones a second on a million px
export function rain() {
  let seed = 20261231, W = 1, H = 1, big = 1, owed = 0;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, cube = (v) => v * v * v;
  const drop = (x, y, r, v = 0) => ({ x, y, r, v, s: 0.1 * next(), lean: next() - 0.5, seed: next(), holds: (9.5 + 6 * next()) * big, bead: (6 + 20 * next()) * big });
  // `strokes` are the ways that were wiped since the last step: from, to, and how wide
  const it = { drops: [], strokes: [] };
  const run = (d, dt) => {
    const pull = d.r / d.holds, pace = (40 + 300 * (pull - 0.7)) * big * (0.25 + 1.5 * next()), from = [d.x, d.y];
    d.v += (pace - d.v) * (1 - Math.exp(-dt * 4));
    d.y += d.v * dt; d.x += Math.sin(d.y * 0.045 / big + d.seed * 40) * d.v * 0.10 * dt;
    d.s += (Math.min(1.5, d.v / (150 * big)) - d.s) * (1 - Math.exp(-dt * 6));
    it.strokes.push([...from, d.x, d.y, d.r * 0.82]);
    d.bead -= d.v * dt;
    if (d.bead < 0) { // it leaves a little of itself behind
      const r = d.r * (0.16 + 0.2 * next()); d.bead = (7 + 34 * next()) * big;
      if (it.drops.length < MOST) it.drops.push(drop(d.x + (next() - 0.5) * d.r * 0.5, d.y - d.r * (1.2 + d.s), r));
      d.r = Math.cbrt(Math.max(0, cube(d.r) - cube(r) * 1.2));
    }
    if (pull < 0.72) { d.v = 0; d.holds = d.r * (1.2 + 0.5 * next()); }
  };
  // a small one that stays where another ran
  it.leave = (x, y, r) => { if (it.drops.length < MOST) it.drops.push(drop(x, y, r)); };
  // It has rained for a while when the window is first seen, and a window that changes its size keeps its drops.
  it.size = (w, h, k) => {
    for (const d of it.drops) { d.x *= w / W; d.y *= h / H; }
    const first = !it.drops.length;
    W = w; H = h; big = k;
    if (first) for (let t = 0; t < 34; t += 0.08) it.step(0.08, 1);
  };
  it.step = (dt, pour) => {
    const { drops } = it;
    it.strokes = [];
    owed += dt * pour * RATE * (W * H / 1e6) / (big * big);
    for (; owed >= 1; owed -= 1) if (drops.length < MOST) drops.push(drop(next() * W, next() * H, (2 + 11 * next() ** 2.8) * big));
    for (const d of [...drops]) { if (d.v > 0 || d.r > d.holds) run(d, dt); else { d.r -= dt * 0.035 * big; d.s += (0.12 - d.s) * Math.min(1, dt * 2); } }
    // whoever runs takes along what is in its way
    for (const a of drops) if (a.v > 0 && a.r > 0) for (const b of drops) {
      if (b === a || b.r <= 0 || b.r > a.r) continue;
      const dx = a.x - b.x, dy = a.y - b.y, reach = (a.r + b.r) * 0.86;
      if (dy > -reach && dy < reach + a.r * 0.4 && dx * dx + dy * dy < reach * reach) { a.r = Math.min(Math.cbrt(cube(a.r) + cube(b.r)), 21 * big); a.x += (b.x - a.x) * 0.12; b.r = 0; }
    }
    it.drops = drops.filter((d) => d.r > 0.9 * big && d.y < H + d.r * 4);
  };
  return it;
}
