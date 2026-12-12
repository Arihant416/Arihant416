// The page under the intro: Escape leaves the hero fully shown at once (rise.js), and the
// page behind the cover can't take focus until the intro ends (coverInert.js).
import assert from 'node:assert/strict';
import { riseProps } from '../../src/pour/rise.js';
import { inertWhileCovered } from '../../src/pour/coverInert.js';

// --- riseProps ---------------------------------------------------------------------
const delays = { actions: 120, facts: 240 };
const drain = { t0: 0, ms: 900 };

// Escape (instant done): shown now, no transition, no delay, nothing left mid-rise.
for (const mid of [{ intro: 'pending', drain: null, delays: null }, { intro: 'draining', drain, delays }]) {
  const props = riseProps({ planned: true, ...mid, intro: 'done', drain: null, delays: mid.delays, instant: true }, 'facts');
  assert.equal(props.className, 'rise is-shown', 'Escape shows the item at once');
  assert.deepEqual(props.style, { transition: 'none' }, 'Escape leaves no opacity or transform transition');
}

// A normal handoff still rises in step with the ink.
const draining = riseProps({ planned: true, intro: 'draining', drain, delays, instant: false }, 'facts');
assert.equal(draining.className, 'rise is-shown');
assert.deepEqual(draining.style, { transitionDelay: '240ms' });
const pending = riseProps({ planned: true, intro: 'pending', drain: null, delays: null, instant: false }, 'facts');
assert.equal(pending.className.trim(), 'rise', 'hidden while the intro runs');
const done = riseProps({ planned: true, intro: 'done', drain: null, delays, instant: false }, 'facts');
assert.equal(done.className, 'rise is-shown');
assert.equal(done.style, undefined);
// No intro planned: the hero is simply there.
assert.equal(riseProps({ planned: false, intro: 'done' }, 'facts').className, 'rise is-shown');

// --- inertWhileCovered -------------------------------------------------------------
const el = (name, inert = false) => ({ name, inert, matches: (sel) => sel.split(',').map((s) => s.trim().slice(1)).includes(name) });
const nav = el('pd-nav');
const main = el('hero');
const tide = el('pour-tide');
const drop = el('pour-drop');
const already = el('modal', true);
const root = { children: [nav, main, tide, drop, already] };

const release = inertWhileCovered(root);
assert.equal(nav.inert, true, 'header links are out of Tab order while covered');
assert.equal(main.inert, true, 'hero links are out of Tab order while covered');
assert.equal(tide.inert, false, 'the intro canvas is left alone');
assert.equal(drop.inert, false, 'the intro name is left alone');
release();
assert.equal(nav.inert, false);
assert.equal(main.inert, false);
assert.equal(already.inert, true, 'an element inert before the intro stays inert');
nav.inert = true; // something else marks it later
release();
assert.equal(nav.inert, true, 'release runs once');
assert.equal(typeof inertWhileCovered(null), 'function');

console.log('intro page checks ok');
