// How a hero item rises out of the intro (Hero.jsx). Plain JS, tested in tools/checks/intro-page.mjs.
// - No intro planned (a second visit, a deep link, reduced motion): there from the first frame.
// - A normal handoff: each item rises as the ink leaves it (its measured delay).
// - Ended at once (Escape, a failsafe): shown on the spot, with no transition at all, so nothing
//   is left part-way through a fade or still waiting on a delay from the cancelled handoff.
export function riseProps({ planned, intro, drain, delays, instant }, key) {
  if (!planned) return { className: 'rise is-shown' };
  if (intro === 'done' && instant) return { className: 'rise is-shown', style: { transition: 'none' } };
  const shown = intro === 'done' || (intro === 'draining' && delays);
  return {
    className: `rise ${shown ? 'is-shown' : ''}`,
    style: shown && delays && drain ? { transitionDelay: `${delays[key]}ms` } : undefined,
  };
}
