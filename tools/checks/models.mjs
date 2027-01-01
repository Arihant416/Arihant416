// The picture does what the words beside it say: the same numbers the page runs on (src/sky/night.js and
// rain.js), without the page.
import assert from 'node:assert/strict';
import { CITY, TALL } from '../../src/sky/city.js';
import * as N from '../../src/sky/night.js';
import { rain } from '../../src/sky/rain.js';

const STEP = 1 / 60;
// A phone held upright gets the tall piece of the city, as in src/lib/narrow.js.
const shapeFor = (W, H) => (W / H <= 0.6 || (W <= 480 && W <= H) ? TALL : CITY);

// Faster: two drops are let go together. One is down after 2.2 s and the other after 1.45 s, not before.
const { before, after, rest } = N.CHECKS;
assert.deepEqual([before, after], [2.2, 1.45]);
for (const [i, takes] of [before, after].entries()) {
  assert.equal(N.race(takes)[i].head, 1, `down after ${takes} s`);
  assert.ok(N.race(takes - 0.02)[i].head < 1, 'and not any sooner');
  assert.equal(N.race(takes + 1)[i].took, takes, 'its clock stops there');
}
for (let t = 0; t < after; t += STEP) assert.ok(N.race(t)[1].head >= N.race(t)[0].head, 'the new way is ahead');
assert.deepEqual(N.race(before + rest).map(({ head }) => head), [0, 0], 'and they are let go together again');

// The rain: a minute of it on every kind of screen, and never too many drops, none that is lost or too large.
const screens = [[1440, 900], [1920, 1080], [2560, 1440], [1280, 720], [1024, 768], [820, 1180], [768, 1024], [430, 932], [390, 844], [360, 640], [844, 390]];
let most = 0, ran = 0;
for (const [W, H] of screens) {
  const { big } = N.layout(W, H, shapeFor(W, H)), shower = rain();
  shower.size(W, H, big);
  assert.ok(shower.drops.length > 60, `${W}×${H}: it has rained already`);
  for (let t = 0; t < 60; t += 0.04) {
    shower.step(0.04, 1); most = Math.max(most, shower.drops.length); ran += shower.strokes.length;
    for (const d of shower.drops) assert.ok(Number.isFinite(d.x + d.y + d.r + d.s) && d.r > 0 && d.r < 24 * big && d.x > -40 && d.x < W + 40 && d.y < H + 100, `a drop of ${d.r} px at ${d.x}, ${d.y}`);
  }
  const kept = shower.drops.length; shower.size(W / 2, H, big);
  assert.equal(shower.drops.length, kept, 'a window that gets smaller keeps its drops');
  assert.ok(shower.drops.every(({ x }) => x < W / 2 + 40), 'where they can be seen');
  const strokes = shower.strokes; shower.step(0.04, 0);
  assert.notEqual(shower.strokes, strokes, 'and what was wiped is told once');
}
assert.ok(ran > 0, 'some of them run');

// The quota test: 1,000 requests, and never more than 500 granted. As many dots stand over the horizon as
// were granted: none, then one after the other, and exactly half of them at the end.
assert.deepEqual([N.REQUESTS, N.LIMIT], [1000, 500]);
const { dots, data } = N.sunDots(), over = (granted) => { const by = N.under(dots, granted); return dots.filter(([, y]) => y + by < 0).length; };
assert.equal(dots.length, 1000); assert.equal(data.length, 3000);
for (let granted = 0; granted <= 500; granted += 1) assert.equal(over(granted), granted, `${granted} granted, ${over(granted)} dots over the line`);
for (const still of [false, true]) {
  const test = N.quota();
  if (still) test.finish(); else for (let t = 0; t < N.TAKES + 1; t += STEP) { test.step(STEP); assert.ok(test.granted <= N.LIMIT && test.granted + test.denied === test.sent); }
  assert.deepEqual([test.sent, test.granted, test.denied, test.rise], [1000, 500, 500, 500]);
  test.again();
  assert.deepEqual([test.sent, test.granted, test.denied, test.rise], [0, 0, 0, 0]);
}

// The pictures cover the screen, whatever its shape, with a phone's bars in place and without them.
for (const [W, H] of [...screens, [3440, 1440], [320, 568], [375, 553], [375, 629], [393, 659], [360, 480], [600, 900], [1100, 1100], [932, 430]]) for (const full of [H, H * 1.13]) {
  const L = N.layout(W, H, shapeFor(W, H), full), { city } = L, what = `${W}×${Math.round(full)}`;
  assert.ok(city.x <= 0.5 && city.x + city.w >= W - 0.5, `${what}: the city reaches from side to side`);
  // On a phone his name is one line, 15.2vw high, and stands over the mast; the tip is never in it (Arihant, Dec 31).
  if (L.tall) { const foot = 68 + H * 0.025 + Math.min(73.6, W * 0.152) * 0.88, tip = city.y + city.h * TALL.tip; assert.ok(tip >= foot + 10, `${what}: the mast stands clear of the name (${Math.round(tip - foot)} px)`); }
  for (const line of [N.LINE.low, 0.6, N.LINE.high].map((v) => v * H)) { const [sx, sy, sw, sh] = L.sea(line); assert.ok(sx <= 0.5 && sx + sw >= W - 0.5 && sy <= (line > 0.6 * H ? 0.24 * H : 0.5) && sy + sh >= full - 0.5, `${what}: the sea covers the screen`); }
  assert.ok(L.sun.x - L.sun.r > 0 && L.sun.r < H * 0.31, `${what}: the sun fits on it`);
}

// Down the page every scene has its moment, one after the other, and nothing leaves the range from 0 to 1. Where
// they are is as on a laptop, in px of the page.
{
  const H = 900, at = { race: [1810, 1900], dawn: [3250, 4010], sun: [4010, 4840] }, peak = {};
  for (let v = 0; v < 5600; v += 10) {
    const now = N.read(v, H, at);
    for (const [name, value] of Object.entries(now)) { assert.ok(value >= 0 && value <= 1, `${name} is ${value} at ${v}`); peak[name] = Math.max(peak[name] ?? 0, Number(value)); }
    assert.ok(now.race < 0.01 || now.sun < 0.01, `one scene at a time, at ${v}`);
    if (now.race > 0.3) assert.ok(now.rain > 0.99 && now.pour > 0.99 && now.blur > 0.99, `it rains while the two drops run, at ${v}`);
    if (now.ready) assert.ok(now.race > 0.3, `the clocks run while the drops can be seen, at ${v}`);
    if (now.pour > 0.01 && v > at.dawn[0]) assert.ok(now.rain > 0.5, `it stops before the glass dries, at ${v}`);
    if (now.sun > 0.1) assert.ok(now.rain < 0.2 && now.city < 0.01, `and the glass is dry before the sun comes up, at ${v}`);
    if (now.tilt > 0.02) assert.equal(now.shown, 1, `the test is over before it is day, at ${v}`);
  }
  for (const name of ['race', 'sun', 'rain', 'blur', 'clear', 'said']) assert.ok(peak[name] > 0.99, `${name} has its moment`);
  const first = N.read(0, H, at), last = N.read(5600, H, at);
  assert.deepEqual([first.climb, first.rain, first.blur, first.city], [0, 0, 0, 1], 'the first screen is dry and sharp'); assert.ok(last.tilt > 0.99 && last.sea > 0.99, 'and it ends in the morning');
  assert.ok(N.read(H * 0.85, H, at).night > 0.99, 'the night is there before one screen has gone by');
}

console.log(`model checks: ok (at most ${most} drops, ${ran} steps of running; ${N.REQUESTS} dots, ${over(500)} over the line)`);
