// A link into a closed disclosure opens it (src/lib/reveal.js), with a minimal fake DOM.
import assert from 'node:assert/strict';
import { installReveal, reveal } from '../../src/lib/reveal.js';
import { hashTarget } from '../../src/lib/hashTarget.js';

const node = (tagName, attrs = {}, children = []) => {
  const el = { tagName, open: false, parentElement: null, children, scrolled: 0, ...attrs };
  for (const child of children) child.parentElement = el;
  el.closest = (selector) => {
    for (let n = el; n; n = n.parentElement) {
      if (selector === 'details' && n.tagName === 'DETAILS') return n;
      if (selector === 'a[href^="#"]' && n.tagName === 'A' && n.href?.startsWith('#')) return n;
    }
    return null;
  };
  el.getAttribute = (name) => el[name];
  el.scrollIntoView = () => { el.scrolled += 1; };
  return el;
};

// A row (<details id>) inside an outer disclosure, a plain section, and a link.
const para = node('P', { id: 'deep' });
const row = node('DETAILS', { id: 'session-library' }, [node('SUMMARY'), para]);
const fold = node('DETAILS', { id: 'role-more' }, [row]);
const plain = node('SECTION', { id: 'projects' });
const link = node('A', { href: '#session-library' });
const byId = Object.fromEntries([para, row, fold, plain].map((el) => [el.id, el]));

assert.equal(reveal(null), false, 'no target: nothing to do');
assert.equal(reveal(plain), false, 'a target outside any disclosure: nothing opened');
assert.equal(reveal(para), true, 'a target inside closed disclosures opens them');
assert.ok(row.open && fold.open, 'every enclosing disclosure is open');
assert.equal(reveal(para), false, 'already open: nothing changes');
row.open = false; fold.open = false;
assert.equal(reveal(row), true, 'a target that is a disclosure opens itself');
assert.ok(row.open && fold.open);

// Wired to a window: a click on a link opens before the browser scrolls; a hash change opens
// and scrolls once; a malformed hash is ignored.
const listeners = {};
const win = {
  location: { hash: '' },
  document: {
    getElementById: (id) => byId[id] ?? null,
    addEventListener: (type, fn) => { listeners[`doc:${type}`] = fn; },
    removeEventListener: (type) => { delete listeners[`doc:${type}`]; },
  },
  addEventListener: (type, fn) => { listeners[type] = fn; },
  removeEventListener: (type) => { delete listeners[type]; },
};
const cleanup = installReveal(win, hashTarget);
row.open = false; fold.open = false;
listeners['doc:click']({ target: link, defaultPrevented: true });
assert.ok(!row.open, 'a click the cover guard cancelled opens nothing');
listeners['doc:click']({ target: link });
assert.ok(row.open && fold.open, 'clicking a link into a closed row opens it');
assert.equal(row.scrolled, 0, 'the click leaves scrolling to the browser');
row.open = false;
win.location.hash = '#session-library';
listeners.hashchange();
assert.ok(row.open && row.scrolled === 1, 'a hash change opens the row and scrolls to it');
win.location.hash = '#%E0%A4%A';
listeners.hashchange();
cleanup();
assert.equal(Object.keys(listeners).length, 0, 'cleanup removes both listeners');

console.log('reveal: ok');
