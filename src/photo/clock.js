// One clock for every picture that moves (no React). A picture is on it only while it can be seen, so without one
// the page does nothing at all. `world.density` is how many pixels are drawn for each one of the page's: as
// many as the screen has, up to two, and fewer of them on a very large screen (`densityFor`).
export const world = { density: Math.min(2, window.devicePixelRatio || 1) };
export const densityFor = (w, h) => Math.min(world.density, Math.max(1, Math.sqrt(6.5e6 / (w * h))));
export const fits = new Set(); // called when the density changes
const going = new Set();
let frame = 0, last = 0, slow = 0;

const tick = (now) => {
  const gap = now - last, dt = Math.min(0.05, gap / 1000);
  last = now;
  // A machine that can't keep up draws fewer pixels from then on. Thirty frames a second is no sign of
  // that: phones and laptops that are saving their battery show no more.
  slow = gap > 38 && gap < 400 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 30 && world.density > 1) { world.density = Math.max(1, world.density - 0.5); slow = 0; for (const fit of [...fits]) fit(); }
  for (const run of [...going]) run(dt);
  frame = going.size ? requestAnimationFrame(tick) : 0;
};

export function join(run) {
  going.add(run);
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  return () => { going.delete(run); };
}
