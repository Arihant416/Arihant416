// Route focus hand-off (Astra P2-01). After an in-app route change, focus moves to where a
// keyboard or screen reader user should continue: the link that started the navigation when
// Back or Forward returns to its page, otherwise the new page's heading.
//
// React runs a child's effects before its parent's, so a heading that mounts in the same commit
// as the route change would check before App could ask. The request is therefore made before
// the route state changes (App's popstate / app:navigate handler), and consumed from two places:
// App's [pathname] effect (a page already mounted in that commit: home, or a cached Beyond
// work chunk) and Beyond work's mount effect (the first lazy load, after Suspense resolves).
// The first page load never requests, so it never moves focus.

let requested = false;
let origin = null;

// An in-app link describes itself on the history entry it leaves, so Back or Forward to that
// entry can find the same link again after its page remounts (the old node is gone by then).
// A link is found by its href and its position among links with that href (the header and
// footer both link to /beyond-work), or by its id.
const sameHref = (doc, href) => Array.from(doc.querySelectorAll('a[href]'))
  .filter((a) => a.getAttribute('href') === href);

export function describeOrigin(el, doc = document) {
  if (!el) return null;
  if (el.id) return { id: el.id };
  const href = el.getAttribute?.('href');
  if (!href) return null;
  const index = sameHref(doc, href).indexOf(el);
  return index < 0 ? null : { href, index };
}

export function findOrigin(desc, doc = document) {
  if (!desc) return null;
  if (desc.id) return doc.getElementById(desc.id);
  if (typeof desc.href !== 'string' || !Number.isInteger(desc.index)) return null;
  return sameHref(doc, desc.href)[desc.index] ?? null;
}

// Called by an in-app link just before it pushes the next entry. replaceState keeps the URL
// and scroll position of the entry being left; only its state gains the description.
export function rememberRouteOrigin(el, win = window) {
  const desc = describeOrigin(el, win.document);
  if (!desc) return;
  // and which page of the scroll it was on (the bar's own links: the page that was up)
  const page = (el.closest?.('.pg') ?? win.document.querySelector?.('.pg[data-on="in"]'))?.id;
  win.history.replaceState({ ...(win.history.state ?? {}), routeFocusOrigin: desc, ...(page ? { page } : {}) }, '');
}

// `from` is the destination entry's saved origin, if Back or Forward lands on one.
export function requestRouteFocus(from = null) {
  requested = true;
  origin = from;
}

// App's popstate / app:navigate handler: only a real route change asks for focus. A popstate
// that only moves the fragment (Back after an in-page anchor) keeps the same path and asks
// nothing. `state` is the destination history entry's state, carrying its saved origin.
export function requestRouteFocusFor(fromPath, toPath, state) {
  if (fromPath === toPath) return false;
  requestRouteFocus(state?.routeFocusOrigin ?? null);
  return true;
}

// An origin can still exist and be unusable: the closed mobile menu's links are inert, and the
// desktop bar's links are hidden at phone widths (a page left on desktop, then resized).
const usable = (el) => Boolean(el)
  && el.isConnected !== false
  && !el.closest?.('[inert], [hidden], [aria-hidden="true"]')
  && (el.checkVisibility
    ? el.checkVisibility({ visibilityProperty: true })
    : (el.getClientRects?.().length ?? 1) > 0);

// For an unusable origin, the visible control that opens what hides it: the toggle whose
// aria-controls names a container of the origin (the mobile menu), or else the menu toggle in
// the origin's own header (a desktop bar link hidden at phone widths).
function toggleFor(el, doc = document) {
  for (let n = el.parentElement; n; n = n.parentElement) {
    if (!n.id) continue;
    const toggle = doc.querySelector(`[aria-controls="${n.id}"]`);
    if (usable(toggle)) return toggle;
  }
  const toggle = el.closest?.('header')?.querySelector('[aria-controls][aria-expanded]');
  return usable(toggle) ? toggle : null;
}

const inView = (el) => {
  const rect = el.getBoundingClientRect?.();
  if (!rect) return true;
  const height = window.innerHeight || document.documentElement?.clientHeight || 0;
  return rect.bottom > 0 && rect.top < height;
};

// `heading` is the destination page's heading, or null while that page hasn't mounted (the
// lazy case): the request then waits for the later caller. Only the first call with a heading
// acts. An origin that is hidden or inert gives way to the visible toggle that reveals it, and
// then to the heading, so focus never lands on BODY. The page's scroll is left alone unless the focused element would be off screen (the
// browser restores Back and Forward scroll positions before React renders the page).
export function consumeRouteFocus(heading) {
  if (!requested || !heading) return;
  requested = false;
  const found = findOrigin(origin);
  origin = null;
  // A usable origin, else the toggle that reveals it, else (below) the heading.
  const from = found && (usable(found) ? found : toggleFor(found));
  if (!from && document.activeElement?.matches?.('h1, h2')) return; // a link already moved focus to a heading
  const target = from ?? heading;
  if (target === heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  if (!inView(target)) target.scrollIntoView({ block: 'center' });
}
