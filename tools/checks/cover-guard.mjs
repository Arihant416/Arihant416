// The intro's cover never passes a tap through to the page under it (src/pour/coverGuard.js).
// Plain Node: EventTarget stands in for the window.
import assert from 'node:assert/strict';
import { guardCover } from '../../src/pour/coverGuard.js';

const win = new EventTarget();
let covered = true;
let clicks = 0;
// The guard listens in the capture phase on the window, so it runs before the page's own
// handlers (React's root, a link). Registering it first models that order here.
const dispose = guardCover(win, () => covered);
win.addEventListener('click', (event) => { if (!event.defaultPrevented) clicks += 1; }); // the page's handler

const fire = (type) => {
  const event = new Event(type, { cancelable: true });
  win.dispatchEvent(event);
  return event;
};

// A tap that starts on the cover: no focus under it, and its click never reaches the page,
// even if the cover is gone by the time the finger lifts.
assert.equal(fire('pointerdown').defaultPrevented, true, 'a press on the cover is held');
covered = false;
const swallowed = fire('click');
assert.equal(clicks, 0, 'its click never reaches the page');
assert.equal(swallowed.defaultPrevented, true, 'and the link does not follow');

// Afterwards the page works as normal.
fire('pointerdown');
fire('click');
assert.equal(clicks, 1, 'a tap on the uncovered page goes through');

// A press on the cover that turns into a scroll (cancelled) leaves no stale guard behind.
covered = true;
fire('pointerdown');
fire('pointercancel');
covered = false;
fire('click'); // a keyboard activation later on
assert.equal(clicks, 2, 'a cancelled press does not eat a later click');

dispose();
covered = true;
fire('pointerdown');
fire('click');
assert.equal(clicks, 3, 'removed with the intro');

console.log('cover guard checks: ok');
