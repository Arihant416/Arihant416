// Regression check for the tide's frame scheduling (plain Node, no dependencies).
// Drives the real engine through the Pour Drop preloader (hairline -> letters drop -> note) ->
// drain (the name's flight) -> live with a fake frame clock, and asserts that:
// - at most one frame callback is ever pending (one scheduler, also for the DOM name),
// - the letters land in order and each landing sends a ripple along the hairline,
// - the handoff waits for the real loading signals, and never passes the cap,
// - the name lands (onLanded) before the intro is done, and nothing is pending after destroy().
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

const { default: Tide, DRAIN_MS, dropLength } = await import('../../src/pour/tideEngine.js');
const BUDGET = 4800; // PourTide.jsx BUDGET_MS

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

console.log(`tide frame checks: ok (max pending ${worst}, modes ${[...modes].join(' -> ')}, handoff at ${Math.round(drainAt - t0)} ms, capped handoff at ${Math.round(slowDrain - s0)} ms)`);
