// Route focus hand-off (src/routeFocus.js), with a minimal fake document.
import assert from 'node:assert/strict';
import { consumeRouteFocus, requestRouteFocus } from '../../src/routeFocus.js';

const heading = (tagName = 'H1', attrs = {}) => {
  const el = { tagName, focused: 0, focusOptions: null, attrs: { ...attrs } };
  el.hasAttribute = (name) => name in el.attrs;
  el.setAttribute = (name, value) => { el.attrs[name] = String(value); };
  el.matches = (selector) => selector.split(',').map((s) => s.trim().toUpperCase()).includes(el.tagName);
  el.focus = (options) => { el.focused += 1; el.focusOptions = options; globalThis.document.activeElement = el; };
  return el;
};
const body = { tagName: 'BODY', matches: () => false };
globalThis.document = { activeElement: body };

// First load: no request, so no focus.
const home = heading();
consumeRouteFocus(home);
assert.equal(home.focused, 0, 'no focus without a request (first load)');

// A request, then a heading: focus moves, without scrolling, and the heading becomes focusable.
requestRouteFocus();
consumeRouteFocus(home);
assert.equal(home.focused, 1, 'focus after a request');
assert.deepEqual(home.focusOptions, { preventScroll: true }, 'focus does not scroll');
assert.equal(home.attrs.tabindex, '-1', 'a heading without tabindex gets tabindex -1');

// The flag clears after use: a second consume does nothing.
consumeRouteFocus(home);
assert.equal(home.focused, 1, 'the request clears after use');

// An existing tabindex is kept.
document.activeElement = body;
const kept = heading('H1', { tabindex: '0' });
requestRouteFocus();
consumeRouteFocus(kept);
assert.equal(kept.focused, 1);
assert.equal(kept.attrs.tabindex, '0', 'an existing tabindex is left alone');

// A link already moved focus to a heading: leave it there, and still clear the request.
const menuTarget = heading('H2');
document.activeElement = menuTarget;
const other = heading();
requestRouteFocus();
consumeRouteFocus(other);
assert.equal(other.focused, 0, 'no focus when an h1 or h2 is already focused');
consumeRouteFocus(heading());
assert.equal(document.activeElement, menuTarget, 'the request cleared even though nothing moved');

// Lazy load: App's consume finds no heading yet, so the request waits for Beyond work's mount.
document.activeElement = body;
const lazy = heading();
requestRouteFocus();
consumeRouteFocus(null);
consumeRouteFocus(lazy);
assert.equal(lazy.focused, 1, 'a consume with null keeps the request for the later caller');
consumeRouteFocus(lazy);
assert.equal(lazy.focused, 1, 'and only the first call with a heading acts');

console.log('route focus checks: ok');
