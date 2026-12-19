// Route focus hand-off (Astra P2-01). After an in-app route change, the new page's heading
// takes focus so keyboard and screen reader users start at the top of what changed.
//
// React runs a child's effects before its parent's, so a heading that mounts in the same commit
// as the route change would check before App could ask. The request is therefore made before
// the route state changes (App's popstate / app:navigate handler), and consumed from two places:
// App's [pathname] effect (a heading already mounted in that commit: home, or a cached Beyond
// work chunk) and Beyond work's mount effect (the first lazy load, after Suspense resolves).
// The first page load never requests, so it never moves focus.

let requested = false;

export function requestRouteFocus() {
  requested = true;
}

// Only the first call with a heading acts; a call with null keeps the request for a later caller.
export function consumeRouteFocus(el) {
  if (!requested || !el) return;
  requested = false;
  if (document.activeElement?.matches?.('h1, h2')) return; // a link already moved focus to a heading
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
