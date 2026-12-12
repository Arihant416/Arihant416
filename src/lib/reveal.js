// A link into a closed disclosure opens it. Experience keeps some of each role behind "More
// from this role" (a <details>); a link from Skills, a deep link or a hash change must land on
// it open. Plain JS (no React), tested in tools/checks/reveal.mjs.

// Open the element (when it is a <details>) and every <details> around it. Returns true when
// something was opened, so a caller knows the layout moved.
export function reveal(el) {
  if (!el) return false;
  let opened = false;
  const open = (details) => {
    if (!details.open) {
      details.open = true;
      opened = true;
    }
  };
  if (el.tagName === 'DETAILS') open(el);
  for (let d = el.parentElement?.closest('details'); d; d = d.parentElement?.closest('details')) open(d);
  return opened;
}

// Wire it up for a document: a click on an in-page link opens its target before the browser
// scrolls to it (the scroll is the click's default action, after every listener; a click the
// intro's cover guard cancelled opens nothing), and a hash change (typed, back, forward) does the same and
// scrolls once the target is open. Returns the cleanup.
export function installReveal(win, idFromHash) {
  const doc = win.document;
  const target = (hash) => {
    const id = idFromHash(hash);
    return id ? doc.getElementById(id) : null;
  };
  const onClick = (event) => {
    if (event.defaultPrevented) return;
    const link = event.target?.closest?.('a[href^="#"]');
    if (link) reveal(target(link.getAttribute('href')));
  };
  const onHash = () => {
    const el = target(win.location.hash);
    if (reveal(el)) el.scrollIntoView({ block: 'start' });
  };
  doc.addEventListener('click', onClick);
  win.addEventListener('hashchange', onHash);
  return () => {
    doc.removeEventListener('click', onClick);
    win.removeEventListener('hashchange', onHash);
  };
}
