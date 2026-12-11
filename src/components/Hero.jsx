import { useLayoutEffect, useRef, useState } from 'react';
import { FiArrowDown, FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import { pourStore, surfacePassesAt, usePour } from '../pour/pourStore';
import RoutingStory from './RoutingStory';
import { pieceId } from './pieces';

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

// Only after the Pour Drop preloader do the hero's items rise, each a moment before the
// draining ink clears it (the ink drains top to bottom). Without the preloader (a second
// visit, a deep link, reduced motion) everything is simply there on the first frame.
const LEAD_MS = 180;
const KEYS = ['lede', 'by', 'ctas', 'facts', 'plate'];

export default function Hero() {
  const { intro, drain } = usePour();
  const refs = { lede: useRef(null), by: useRef(null), ctas: useRef(null), facts: useRef(null), plate: useRef(null) };
  const [delays, setDelays] = useState(null);

  // The drain started: measure where each item sits and when the surface will pass it.
  // Items above the surface arrive with the paper cover's fade (drain.coverAt).
  useLayoutEffect(() => {
    if (intro !== 'draining' || !drain || delays) return;
    const next = {};
    for (const key of KEYS) {
      const at = Math.max(drain.coverAt ?? 0, surfacePassesAt(refs[key].current, drain) - LEAD_MS);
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
      style: shown && delays ? { transitionDelay: `${delays[key]}ms` } : undefined,
    };
  };
  const r = Object.fromEntries(KEYS.map((key) => [key, rise(key)]));

  return (
    <section id="top" className="hero">
      <div className="page-shell grid12 opening">
        <div className="ink hero-copy">
          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">I build the platform behind 200+ production APIs.</h1>

          <p ref={r.lede.ref} className={`hero-lede ${r.lede.className}`} style={r.lede.style}>
            At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
          </p>

          {/* The name is in the header (the wordmark), so the byline starts with the role. */}
          <p ref={r.by.ref} className={`hero-byline ${r.by.className}`} style={r.by.style}>
            Senior Backend Engineer, New Delhi
          </p>

          <p ref={r.ctas.ref} className={`hero-actions ${r.ctas.className}`} style={r.ctas.style}>
            {/* Below 1000px the routing story sits under the copy; from 1000px it sits beside
                it, so the primary action points at the next thing: the platform map. */}
            {lead && (
              <a href={`#${pieceId(lead.name)}`} className="act act--primary act--narrow">
                Read the routing story
                <FiArrowDown aria-hidden="true" />
              </a>
            )}
            <a href="#platform" className={`act act--primary act--wide ${lead ? '' : 'is-always'}`}>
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
