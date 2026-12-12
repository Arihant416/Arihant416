// While the intro covers the page, the page under it is inert: Tab can't reach a link the
// visitor cannot see, and nothing there can be activated or read out. Everything in the page
// but the intro's own layers (the canvas and the name) is marked; Escape still ends the intro
// (a window key listener, PourTide.jsx). Returns release(), safe to call more than once.
// Plain DOM, tested in tools/checks/intro-page.mjs.
const INTRO = '.pour-tide, .pour-drop';

export function inertWhileCovered(root) {
  if (!root) return () => {};
  const marked = [...root.children].filter((el) => !el.matches(INTRO) && !el.inert);
  marked.forEach((el) => { el.inert = true; });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    marked.forEach((el) => { el.inert = false; });
  };
}
