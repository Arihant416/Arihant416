// Regression check for the tide's frame scheduling (plain Node, no dependencies).
// Drives the real engine through preload -> drain -> live with a fake frame clock and
// asserts that at most one frame callback is ever pending, and none after destroy().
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

const { default: Tide } = await import('../../src/pour/tideEngine.js');
const tide = new Tide(canvas, { header: { offsetHeight: 64 }, touch: false });
tide.setColors(colors);
tide.measure();
tide.startPreload({ budgetMs: 2600 });
tide.signal(0.85); // fonts, decode and load all arrived: real progress is 1

const modes = new Set();
let worst = 0;
for (let i = 0; i < 400; i += 1) {
  clock += 16.7;
  const due = [...pending.entries()];
  pending.clear();
  for (const [, cb] of due) cb(clock);
  modes.add(tide.mode);
  worst = Math.max(worst, pending.size);
  assert.ok(pending.size <= 1, `frame ${i} (${tide.mode}): ${pending.size} callbacks pending`);
}
assert.ok(modes.has('drain') && modes.has('live'), `went through drain and live (saw ${[...modes]})`);

// Wake it again from live (a scroll), then tear down: nothing may be left pending.
tide.onScroll();
assert.ok(pending.size <= 1, 'one frame pending after a scroll');
tide.destroy();
assert.equal(pending.size, 0, 'nothing pending after destroy()');

console.log(`tide frame checks: ok (max pending ${worst}, modes ${[...modes].join(' -> ')})`);
