// Route focus hand-off (src/routeFocus.js), with a minimal fake document.
import assert from 'node:assert/strict';
import {
  consumeRouteFocus, describeOrigin, findOrigin, rememberRouteOrigin, requestRouteFocus,
  requestRouteFocusFor,
} from '../../src/routeFocus.js';

const heading = (tagName = 'H1', attrs = {}, top = 100) => {
  const el = { tagName, focused: 0, focusOptions: null, scrolled: null, top, attrs: { ...attrs } };
  el.hasAttribute = (name) => name in el.attrs;
  el.getAttribute = (name) => el.attrs[name] ?? null;
  el.getBoundingClientRect = () => ({ top: el.top, bottom: el.top + 40 });
  el.scrollIntoView = (options) => { el.scrolled = options; };
  el.setAttribute = (name, value) => { el.attrs[name] = String(value); };
  el.matches = (selector) => selector.split(',').map((s) => s.trim().toUpperCase()).includes(el.tagName);
  el.focus = (options) => { el.focused += 1; el.focusOptions = options; globalThis.document.activeElement = el; };
  return el;
};
const body = { tagName: 'BODY', matches: () => false };
let links = [];
globalThis.window = { innerHeight: 800 };
globalThis.document = {
  activeElement: body,
  querySelectorAll: (selector) => (selector === 'a[href]' ? links.filter((a) => 'href' in a.attrs) : []),
  getElementById: (id) => links.find((a) => a.id === id) ?? null,
};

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

// Back or Forward to a page left by an in-app link: focus returns to that link, found again
// by href and position after the page remounted, not to the heading.
const link = (href, top) => Object.assign(heading('A', { href }, top), { id: '' });
links = [link('/beyond-work', 20), link('/', 60), link('/beyond-work', 700)];
const footerLink = links[2];
const desc = describeOrigin(footerLink);
assert.deepEqual(desc, { href: '/beyond-work', index: 1 }, 'a link is described by href and position');
assert.equal(describeOrigin(null), null);
assert.equal(describeOrigin(heading('P')), null, 'an element with no href or id has no description');
links = [link('/beyond-work', 20), link('/', 60), link('/beyond-work', 700)]; // the page remounted
assert.equal(findOrigin(desc), links[2], 'the same link is found again after a remount');
assert.equal(findOrigin({ href: '/beyond-work', index: 5 }), null, 'a link that is gone is not found');
assert.equal(findOrigin({ href: 3, index: 0 }), null, 'a malformed description is ignored');
const withId = Object.assign(heading('BUTTON'), { id: 'menu' });
links.push(withId);
assert.deepEqual(describeOrigin(withId), { id: 'menu' });
assert.equal(findOrigin({ id: 'menu' }), withId);

document.activeElement = body;
const backHeading = heading();
requestRouteFocus(desc);
consumeRouteFocus(backHeading);
assert.equal(links[2].focused, 1, 'Back focuses the link that started the navigation');
assert.deepEqual(links[2].focusOptions, { preventScroll: true });
assert.equal(links[2].scrolled, null, 'an origin already on screen does not scroll the page');
assert.equal(backHeading.focused, 0, 'not the heading');
assert.equal(links[2].attrs.tabindex, undefined, 'a link gets no tabindex');

// The origin is honoured even when focus sits on a heading (the earlier route's heading).
document.activeElement = heading('H1');
links[0].focused = 0;
requestRouteFocus({ href: '/beyond-work', index: 0 });
consumeRouteFocus(heading());
assert.equal(links[0].focused, 1, 'a saved origin wins over a focused heading');

// Lazy page: no heading yet, so the saved origin waits with the request.
document.activeElement = body;
links[1].focused = 0;
requestRouteFocus({ href: '/', index: 0 });
consumeRouteFocus(null);
consumeRouteFocus(heading());
assert.equal(links[1].focused, 1, 'the origin survives a consume with null');

// The origin's link is gone: fall back to the heading, scrolled into view if off screen.
const offscreen = heading('H1', {}, -3535);
requestRouteFocus({ href: '/gone', index: 0 });
consumeRouteFocus(offscreen);
assert.equal(offscreen.focused, 1, 'a missing origin falls back to the heading');
assert.deepEqual(offscreen.scrolled, { block: 'center' }, 'an off-screen target is scrolled into view');

// An off-screen origin is scrolled into view too.
links[2].focused = 0; links[2].top = 3706;
requestRouteFocus(desc);
consumeRouteFocus(heading());
assert.equal(links[2].focused, 1);
assert.deepEqual(links[2].scrolled, { block: 'center' }, 'focus never stays off screen');

// The origin is cleared with the request: the next plain request goes to the heading.
const plain = heading();
links[2].focused = 0;
requestRouteFocus();
consumeRouteFocus(plain);
assert.equal(plain.focused, 1, 'a request without an origin focuses the heading');
assert.equal(links[2].focused, 0, 'an old origin is not reused');

// rememberRouteOrigin writes the description onto the current history entry, keeping its state.
const history = {
  state: { keep: 1 },
  calls: [],
  replaceState(state, title) { this.calls.push([state, title]); this.state = state; },
};
rememberRouteOrigin(links[2], { document, history });
assert.deepEqual(history.state, { keep: 1, routeFocusOrigin: { href: '/beyond-work', index: 1 } });
assert.equal(history.calls.length, 1, 'one replaceState, no URL argument');
assert.equal(history.calls[0].length, 2);
history.state = null;
rememberRouteOrigin(links[2], { document, history, scrollY: 1200.4 });
assert.deepEqual(history.state, { routeFocusOrigin: { href: '/beyond-work', index: 1 }, y: 1200 }, 'and how far down the page it was');
history.calls.pop();
rememberRouteOrigin(heading('P'), { document, history });
assert.equal(history.calls.length, 1, 'nothing to remember: history untouched');

// Only a real route change asks: a fragment-only popstate keeps the same path.
const stay = heading();
assert.equal(requestRouteFocusFor('/', '/', { routeFocusOrigin: desc }), false, 'same path: no request');
consumeRouteFocus(stay);
assert.equal(stay.focused, 0, 'a fragment-only popstate moves no focus');
assert.equal(requestRouteFocusFor('/beyond-work', '/', { routeFocusOrigin: { href: '/', index: 0 } }), true);
links[1].focused = 0;
consumeRouteFocus(heading());
assert.equal(links[1].focused, 1, 'a path change passes the entry origin through');
assert.equal(requestRouteFocusFor('/', '/beyond-work', null), true, 'no state: still a request');
const toHeading = heading();
consumeRouteFocus(toHeading);
assert.equal(toHeading.focused, 1);

// Unusable origins (Arihant's review of #88). A tiny DOM tree: the header holds the desktop bar
// link, the menu toggle and the mobile sheet; the footer holds its own link.
const tree = (tagName, attrs = {}, children = []) => {
  const el = heading(tagName, attrs);
  el.id = attrs.id ?? '';
  el.children = children;
  el.parentElement = null;
  el.isConnected = true;
  el.visible = true;
  for (const child of children) child.parentElement = el;
  const matches = (n, sel) => {
    if (sel === 'header') return n.tagName === 'HEADER';
    if (sel === '[inert], [hidden], [aria-hidden="true"]') {
      return 'inert' in n.attrs || 'hidden' in n.attrs || n.attrs['aria-hidden'] === 'true';
    }
    if (sel === '[aria-controls][aria-expanded]') return 'aria-controls' in n.attrs && 'aria-expanded' in n.attrs;
    const m = /^\[aria-controls="(.+)"\]$/.exec(sel);
    return Boolean(m) && n.attrs['aria-controls'] === m[1];
  };
  el.closest = (sel) => {
    for (let n = el; n; n = n.parentElement) if (matches(n, sel)) return n;
    return null;
  };
  el.querySelector = (sel) => {
    const walk = (n) => {
      for (const c of n.children ?? []) {
        if (matches(c, sel)) return c;
        const hit = walk(c);
        if (hit) return hit;
      }
      return null;
    };
    return walk(el);
  };
  el.checkVisibility = () => el.visible;
  return el;
};

const build = () => {
  const barLink = tree('A', { href: '/beyond-work', id: 'nav-beyond-work' });
  const toggle = tree('BUTTON', { 'aria-controls': 'pd-sheet', 'aria-expanded': 'false' });
  const sheetLink = tree('A', { href: '/beyond-work', id: 'nav-sheet-beyond-work' });
  const sheet = tree('DIV', { id: 'pd-sheet', inert: '' }, [sheetLink]);
  const bar = tree('DIV', {}, [barLink, toggle]);
  const header = tree('HEADER', {}, [bar, sheet]);
  const footerLink = tree('A', { href: '/beyond-work', id: 'footer-beyond-work' });
  const root = tree('DIV', {}, [header, tree('FOOTER', {}, [footerLink])]);
  const all = [];
  const collect = (n) => { all.push(n); (n.children ?? []).forEach(collect); };
  collect(root);
  globalThis.document = {
    activeElement: body,
    querySelector: (sel) => root.querySelector(sel),
    querySelectorAll: (sel) => (sel === 'a[href]' ? all.filter((n) => 'href' in n.attrs) : []),
    getElementById: (id) => all.find((n) => n.id === id) ?? null,
  };
  return { barLink, toggle, sheetLink, sheet, header, footerLink };
};

// Mobile: Beyond work opened from the menu, then Back. The page remounts with the menu closed,
// so the saved sheet link is inert: focus goes to the visible menu toggle, never to BODY.
{
  const { sheetLink, toggle } = build();
  const desc = describeOrigin(sheetLink);
  assert.deepEqual(desc, { id: 'nav-sheet-beyond-work' }, 'stable ids describe the menu link');
  const h = heading();
  requestRouteFocus(desc);
  consumeRouteFocus(h);
  assert.equal(sheetLink.focused, 0, 'an inert origin is not focused');
  assert.equal(toggle.focused, 1, 'a closed mobile menu gives focus to its toggle');
  assert.equal(h.focused, 0);
}

// Desktop bar link, then resized to a phone before Back: the bar link is hidden, so focus goes
// to the menu toggle in the same header.
{
  const { barLink, toggle } = build();
  barLink.visible = false;
  const h = heading();
  requestRouteFocus({ id: 'nav-beyond-work' });
  consumeRouteFocus(h);
  assert.equal(barLink.focused, 0, 'a hidden origin is not focused');
  assert.equal(toggle.focused, 1, 'the visible menu toggle takes focus');
}

// Same cases with no visible toggle (desktop width, or a page without one): the heading.
{
  const { sheetLink, toggle } = build();
  toggle.visible = false;
  const h = heading();
  requestRouteFocus(describeOrigin(sheetLink));
  consumeRouteFocus(h);
  assert.equal(toggle.focused, 0);
  assert.equal(h.focused, 1, 'no usable toggle: the heading');
}
{
  const { barLink, toggle } = build();
  barLink.visible = false;
  toggle.attrs.hidden = '';
  const h = heading();
  requestRouteFocus({ id: 'nav-beyond-work' });
  consumeRouteFocus(h);
  assert.equal(h.focused, 1, 'a hidden toggle is skipped too');
}

// Disconnected or aria-hidden origins also fall back; a usable origin still wins.
{
  const { footerLink } = build();
  footerLink.isConnected = false;
  const h = heading();
  requestRouteFocus({ id: 'footer-beyond-work' });
  consumeRouteFocus(h);
  assert.equal(footerLink.focused, 0, 'a disconnected origin is not focused');
  assert.equal(h.focused, 1);
}
{
  const { footerLink } = build();
  footerLink.parentElement.attrs['aria-hidden'] = 'true';
  const h = heading();
  requestRouteFocus({ id: 'footer-beyond-work' });
  consumeRouteFocus(h);
  assert.equal(footerLink.focused, 0, 'an aria-hidden origin is not focused');
  assert.equal(h.focused, 1);
}
{
  const { footerLink, toggle } = build();
  const h = heading();
  requestRouteFocus({ id: 'footer-beyond-work' });
  consumeRouteFocus(h);
  assert.equal(footerLink.focused, 1, 'a usable origin is focused');
  assert.equal(toggle.focused, 0);
  assert.equal(h.focused, 0);
}

console.log('route focus checks: ok');
