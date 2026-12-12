// While the intro covers the page, a tap must not reach what is under it. The cover takes the
// pointer (pour.css), but a touch tap's click is aimed where the finger lifts, and by then the
// first touch has already started the handoff. So a press that began on the cover has its
// click dropped, wherever and whenever that click arrives. Plain DOM, no React (tested in
// tools/checks/cover-guard.mjs).
export function guardCover(target, covered) {
  let armed = false;
  const onDown = (event) => {
    armed = covered();
    if (armed) event.preventDefault(); // no focus, no text selection under the cover
  };
  const onClick = (event) => {
    if (!armed) return;
    armed = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const disarm = () => { armed = false; }; // a cancelled press, or a key press, sends no tap's click
  const listeners = [['pointerdown', onDown], ['click', onClick], ['pointercancel', disarm], ['keydown', disarm]];
  listeners.forEach(([type, fn]) => target.addEventListener(type, fn, { capture: true }));
  return () => listeners.forEach(([type, fn]) => target.removeEventListener(type, fn, { capture: true }));
}
