import { useLayoutEffect, useRef, useState } from 'react';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import { pourStore, surfacePassesAt, usePour } from '../pour/pourStore';
import RoutingStory from './RoutingStory';

const facts = [
  { value: '99.9%+', label: 'platform availability' },
  { value: '7M+', label: 'daily requests' },
  { value: '−55%', label: 'vendor spend across 12 flagship APIs' },
];

// The lead story: the built item placed in the opening (health-aware routing).
const lead = workExperience
  .flatMap((employer) => employer.roles)
  .flatMap((role) => role.built || [])
  .find((item) => item.placement === 'hero');

// Only after the Pour Drop preloader do the hero's actions, facts and routing story rise,
// each a moment before the draining ink clears it (the ink drains top to bottom). The claim,
// the lede and the byline are painted from the first frame (under the preloader's paper) and
// arrive with the paper's fade. Without the preloader (a second visit, a deep link, reduced
// motion) everything is simply there on the first frame.
const LEAD_MS = 180;
const KEYS = ['ctas', 'facts', 'plate'];

export default function Hero() {
  const { intro, drain } = usePour();
  const refs = { ctas: useRef(null), facts: useRef(null), plate: useRef(null) };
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

  const planned = pourStore.planned;
  const rise = (key) => {
    if (!planned) return { ref: refs[key], className: 'rise is-shown' };
    const shown = intro === 'done' || (intro === 'draining' && delays);
    return {
      ref: refs[key],
      className: `rise ${shown ? 'is-shown' : ''}`,
      // No drain (the intro ended at once, on Escape): no staged delays either.
      style: shown && delays && drain ? { transitionDelay: `${delays[key]}ms` } : undefined,
    };
  };
  const r = Object.fromEntries(KEYS.map((key) => [key, rise(key)]));

  return (
    <section id="top" className="hero">
      <div className="page-shell grid12 opening">
        {/* Not blended: the live ink always rests below the hero copy (tideEngine liveY), so
            the one solid action keeps its real cobalt. */}
        <div className="hero-copy">
          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">I build the platform behind 200+ production APIs.</h1>

          <p className="hero-lede">
            At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
          </p>

          {/* The name is in the header (the wordmark), so the byline starts with the role. */}
          <p className="hero-byline">
            Senior Backend Engineer, New Delhi
          </p>

          <p ref={r.ctas.ref} className={`hero-actions ${r.ctas.className}`} style={r.ctas.style}>
            <a href="#platform" className="act act--primary">
              See the platform map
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

        {lead && (
          <RoutingStory
            item={lead}
            className={`opening-story ${r.plate.className}`}
            style={r.plate.style}
            ref={r.plate.ref}
          />
        )}
      </div>
    </section>
  );
}
