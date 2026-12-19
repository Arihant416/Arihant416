// Regression check for the tide's frame scheduling (plain Node, no dependencies).
// Drives the real engine through the Pour Drop preloader (hairline -> letters drop -> note) ->
// drain (the name's flight) -> live with a fake frame clock, and asserts that:
// - at most one frame callback is ever pending (one scheduler, also for the DOM name),
// - the letters land in order and each landing sends a ripple along the hairline,
// - the handoff waits for the real loading signals, and never passes the cap,
// - the name lands (onLanded) before the intro is done, and nothing is pending after destroy(),
// - the name flies whole and is swapped for the wordmark in one frame, on landing,
// - Escape (hurry(true)) ends the intro at once, before the drop and mid-flight, and the intro
//   completes exactly once however many times it is hurried.
import assert from 'node:assert/strict';

let clock = 0;
let nextId = 1;
const pending = new Map();
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true });
globalThis.requestAnimationFrame = (cb) => { const id = nextId++; pending.set(id, cb); return id; };
globalThis.cancelAnimationFrame = (id) => { pending.delete(id); };
globalThis.window = { innerHeight: 900, innerWidth: 1440, scrollY: 0, devicePixelRatio: 1 };
globalThis.document = {
  hidden: false,
  documentElement: { scrollHeight: 6000 },
  querySelector: () => null,
};

// A 2D context where every method is a no-op that returns something chainable enough.
const noop = () => ({ addColorStop() {}, width: 0 });
const ctx = new Proxy({}, { get: (target, key) => (key in target ? target[key] : noop), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = { getContext: () => ctx, clientWidth: 1440, clientHeight: 900, width: 0, height: 0, dataset: {} };
const colors = new Proxy({}, { get: () => '#000000' });

// A fake stage: seven letters, and a record of what the engine asked it to show.
const renders = [];
const stage = {
  layout: () => ({ size: 120, baseline: 480, left: 80, right: 728, letters: Array.from({ length: 7 }, (_, i) => ({ x: 500 + i * 60 })) }),
  flight: () => ({ dx: -400, dy: -420, s: 0.15 }),
  render: (state) => renders.push({ t: clock, ...state }),
};

const { default: Tide, DRAIN_MS, FLIGHT_MS, dropLength } = await import('../../src/pour/tideEngine.js');
const BUDGET = 3400; // PourTide.jsx BUDGET_MS, counted from mount
// PourTide.jsx runs the intro only if the whole of it fits the budget: the drop, the note, the
// font gate (250 ms), the handoff and the closing beat (80 ms).
assert.ok(BUDGET >= dropLength(7) + 250 + DRAIN_MS + 80, `the intro fits its budget (${dropLength(7) + 250 + DRAIN_MS + 80} of ${BUDGET} ms)`);

function run(tide, frames, onFrame) {
  let worst = 0;
  const modes = new Set();
  for (let i = 0; i < frames; i += 1) {
    clock += 16.7;
    const due = [...pending.entries()];
    pending.clear();
    for (const [, cb] of due) cb(clock);
    modes.add(tide.mode);
    onFrame?.(tide);
    worst = Math.max(worst, pending.size);
    assert.ok(pending.size <= 1, `frame ${i} (${tide.mode}): ${pending.size} callbacks pending`);
  }
  return { worst, modes };
}

// 1. A normal first visit: everything loads early.
let landed = 0;
let done = 0;
let drainAt = 0;
const levels = [];
const tide = new Tide(canvas, {
  header: { offsetHeight: 68 },
  touch: false,
  onDrainStart: () => { drainAt = clock; },
  onLanded: () => { landed += 1; },
  onIntroDone: () => { done += 1; },
});
tide.setColors(colors);
tide.measure();
const t0 = clock;
tide.startPreload({ budgetMs: BUDGET, stage });
tide.signal(0.85); // fonts and load both arrived: real progress is 1
tide.beginDrop();
const { worst, modes } = run(tide, 420, (t) => { if (t.mode === 'preload') levels.push([t.pre.landed, t.pre.ripples.length]); });

assert.ok(modes.has('preload') && modes.has('drain') && modes.has('live'), `went through preload, drain and live (saw ${[...modes]})`);
const landings = [...new Set(levels.map(([n]) => n))];
assert.deepEqual(landings, [0, 1, 2, 3, 4, 5, 6, 7], 'the seven letters land one by one');
for (let n = 1; n <= 7; n += 1) {
  const before = levels.find(([k]) => k === n - 1)[1];
  const after = levels.find(([k]) => k === n)[1];
  assert.ok(after > before, `landing ${n} sends a ripple`);
}
assert.ok(drainAt - t0 >= dropLength(7) - 20, `the handoff waited for the name and note (${Math.round(drainAt - t0)} ms)`);
assert.equal(landed, 1, 'the name landed once');
assert.equal(done, 1, 'the intro finished once');
assert.ok(renders.some((r) => r.flight != null), 'the name flew');
assert.ok(renders.some((r) => r.done), 'the stage was told the name landed');

// One frame swap: in flight only the name's path is written (no crossfade, no early "Jain"),
// the path ends on the wordmark's place, and landing (the swap) comes once the flight is over.
const flights = renders.filter((r) => r.flight != null);
assert.ok(flights.every((r) => Object.keys(r.flight).sort().join() === 'across,up'), 'the flight writes only its path');
const last = flights.at(-1).flight;
assert.ok(last.up > 0.999 && last.across > 0.999, `the name sits on the wordmark before the swap (up ${last.up.toFixed(4)}, across ${last.across.toFixed(4)})`);
const doneAt = renders.findIndex((r) => r.done);
assert.ok(renders.slice(doneAt + 1).every((r) => r.flight == null), 'nothing flies after the swap');
assert.ok(renders[doneAt].t - drainAt >= FLIGHT_MS, 'the swap waits for the end of the flight');

tide.onScroll();
assert.ok(pending.size <= 1, 'one frame pending after a scroll');
tide.destroy();
assert.equal(pending.size, 0, 'nothing pending after destroy()');

// 2. A slow load: the signals never arrive. The handoff still starts by the cap.
pending.clear();
let slowDrain = 0;
const slow = new Tide(canvas, { header: { offsetHeight: 68 }, touch: false, onDrainStart: () => { slowDrain = clock; } });
slow.setColors(colors);
slow.measure();
const s0 = clock;
slow.startPreload({ budgetMs: BUDGET, stage });
slow.beginDrop();
run(slow, 400);
assert.ok(slowDrain > 0, 'the handoff started without the signals');
assert.ok(slowDrain - s0 <= BUDGET - DRAIN_MS + 20, `...and by the cap (${Math.round(slowDrain - s0)} ms)`);
slow.destroy();
assert.equal(pending.size, 0, 'nothing pending after destroy() (slow load)');

// 3 and 4. Escape: before the first letter lands, and mid-flight.
function dismiss(when) {
  pending.clear();
  renders.length = 0;
  const seen = { drainStart: 0, landed: 0, done: 0, instant: null };
  const t = new Tide(canvas, {
    header: { offsetHeight: 68 },
    touch: false,
    onDrainStart: () => { seen.drainStart += 1; },
    onLanded: () => { seen.landed += 1; },
    onIntroDone: ({ instant }) => { seen.done += 1; seen.instant = instant; },
  });
  t.setColors(colors);
  t.measure();
  t.startPreload({ budgetMs: BUDGET, stage });
  t.signal(0.85);
  t.beginDrop();
  run(t, 3);
  if (when === 'mid-flight') {
    t.hurry(false); // a click starts the handoff
    const flightStart = clock;
    run(t, Math.round(FLIGHT_MS / 2 / 16.7));
    assert.equal(t.mode, 'drain', 'mid-flight: still in the handoff');
    assert.ok(clock - flightStart < FLIGHT_MS, 'mid-flight: the name has not landed yet');
    assert.equal(seen.landed, 0, 'mid-flight: not landed yet');
    t.hurry(false); // more clicks change nothing
    assert.equal(seen.drainStart, 1, 'mid-flight: one handoff, however many clicks');
  }
  t.hurry(true); // Escape
  assert.equal(t.mode, 'live', `${when}: Escape ends the intro on the spot`);
  assert.equal(seen.landed, 1, `${when}: the name landed`);
  assert.equal(seen.done, 1, `${when}: the intro finished`);
  assert.equal(seen.instant, true, `${when}: ...and said it ended at once`);
  assert.ok(renders.at(-1).done, `${when}: the last thing the stage was told is the swap`);
  if (when === 'early') assert.equal(seen.drainStart, 0, 'early: no handoff was announced to the page');
  t.hurry(true); // Escape again, a failsafe timer, a page restored from the cache
  t.hurry(false);
  t.finishDrain();
  run(t, 300);
  assert.equal(seen.landed, 1, `${when}: the name landed exactly once`);
  assert.equal(seen.done, 1, `${when}: the intro completed exactly once`);
  t.destroy();
  assert.equal(pending.size, 0, `${when}: nothing pending after destroy()`);
}
dismiss('early');
dismiss('mid-flight');

// 5. Where the live ink ends (brief v3, PR 3). By day (--pour-end: rim) it fills to just under
// the header; by night (--pour-end: foot) it stops at the footer's top as it sits at the bottom
// of the page, never above the rim. The footer is measured in measure(), not in the frame.
function endLevel(end, footerY) {
  pending.clear();
  let asked = 0;
  const t = new Tide(canvas, { header: { offsetHeight: 68 }, touch: false, endAt: () => { asked += 1; return footerY; } });
  t.setColors({ paper: '#131416', ink: '#e8e6e2', meniscus: '#000000', end });
  t.measure();
  const measured = asked;
  window.scrollY = 6000 - 900; // the bottom of the page
  t.onScroll();
  run(t, 60);
  assert.equal(asked, measured, `${end}: the footer is not measured on frames`);
  const y = t.liveY();
  const top = t.p === 1 ? y : NaN;
  t.destroy();
  window.scrollY = 0;
  return top;
}
assert.equal(endLevel('rim', 5600), 68 + 10, 'day: the ink fills to just under the header');
assert.equal(endLevel('foot', 5600), 5600 - (6000 - 900), 'night: the ink stops at the footer top');
assert.equal(endLevel('foot', 5100), 68 + 10, 'night: never above the rim');
assert.equal(endLevel('foot', 0), 68 + 10, 'night with no footer: the rim');
assert.equal(pending.size, 0, 'nothing pending after the end-level runs');

console.log(`tide frame checks: ok (max pending ${worst}, modes ${[...modes].join(' -> ')}, handoff at ${Math.round(drainAt - t0)} ms, capped handoff at ${Math.round(slowDrain - s0)} ms, Escape early and mid-flight, night ends at the footer)`);
