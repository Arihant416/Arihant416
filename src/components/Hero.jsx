import { useLayoutEffect, useRef, useState } from 'react';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { byline, facts, headline, lede, status } from '../data/hero';
import { pourStore, surfacePassesAt, usePour } from '../pour/pourStore';
import { riseProps } from '../pour/rise';

// Only after the Pour Drop preloader do the hero's actions and facts rise,
// each a moment before the draining ink clears it (the ink drains top to bottom). The claim,
// the lede and the byline are painted from the first frame (under the preloader's paper) and
// arrive with the paper's fade. Without the preloader (a second visit, a deep link, reduced
// motion) everything is simply there on the first frame.
const LEAD_MS = 180;
const KEYS = ['ctas', 'facts'];

export default function Hero() {
  const { intro, drain, instant } = usePour();
  const refs = { ctas: useRef(null), facts: useRef(null) };
  const [delays, setDelays] = useState(null);

  // The drain started: measure where each item sits and when the surface will pass it.
  // drain.passAt(y): when the reveal front and the draining surface have both passed y.
  useLayoutEffect(() => {
    if (intro !== 'draining' || !drain || delays) return;
    const next = {};
    for (const key of KEYS) {
      const el = refs[key].current;
      const r = el?.getBoundingClientRect();
      const passed = drain.passAt && r ? drain.passAt(r.top + Math.min(r.height, 120) * 0.5) : surfacePassesAt(el, drain);
      const at = Math.max(0, passed - LEAD_MS);
      next[key] = Math.round(at);
    }
    setDelays(next);
    // refs are stable objects; delays are measured once per drain
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro, drain, delays]);

  const rise = (key) => ({ ref: refs[key], ...riseProps({ planned: pourStore.planned, intro, drain, delays, instant }, key) });
  const r = Object.fromEntries(KEYS.map((key) => [key, rise(key)]));

  return (
    <section id="top" className="hero">
      <div className="page-shell grid12 opening">
        {/* Not blended: the live ink always rests below the hero copy (tideEngine liveY), so
            the one solid action keeps its real cobalt. */}
        {/* One block (the tide keeps the ink below .hero-copy while it is on screen). From
            1000px the facts stand in a ledger to the right of the claim (page.css). The egress
            story is told once, in Selected work. */}
        <div className="hero-copy">
          {/* The hiring signal: a quiet line that points to the contact card. */}
          <a className="hero-status" href="#contact">
            <span className="hero-status-dot" aria-hidden="true" />
            {status}
          </a>

          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">{headline}</h1>

          <p className="hero-lede">{lede}</p>

          {/* The name is in the header (the wordmark), so the byline starts with the role. */}
          <p className="hero-byline">{byline}</p>

          <p ref={r.ctas.ref} className={`hero-actions ${r.ctas.className}`} style={r.ctas.style}>
            <a href="#platform" className="act act--primary">
              See selected work
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="ink-link">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </p>

          <dl ref={r.facts.ref} className={`hero-facts ${r.facts.className}`} style={r.facts.style}>
            {facts.map(({ value, label }) => (
              <div key={label}>
                <dt>{value}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
