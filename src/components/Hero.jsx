import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { workExperience } from '../data/experience';
import { pourStore, surfacePassesAt, usePour } from '../pour/pourStore';
import { keepRanges } from './text';

const facts = [
  { value: '99.9%+', label: 'platform availability' },
  { value: '7M+', label: 'daily requests' },
  { value: '−55%', label: 'vendor spend across 12 flagship APIs' },
];

// The lead story: the built item placed in the opening (health-aware routing). Its decision
// and its result come from one data entry, so the figure can't drift from the text.
const lead = workExperience
  .flatMap((employer) => employer.roles)
  .flatMap((role) => role.built || [])
  .find((item) => item.placement === 'hero');

const isRange = (r) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite);

// The chart is drawn from `item.range` (numbers), never parsed out of display copy, so a
// rewording can't make it vanish. Without a valid range the plate keeps the decision and
// drops only the chart.
function RoutingPlate({ item }) {
  const before = item.range?.before;
  const after = item.range?.after;
  const hasRange = isRange(before) && isRange(after);
  const rows = hasRange ? [
    { name: 'Random route selection', span: before },
    { name: 'Health-aware routing', span: after, isNew: true },
  ] : [];
  return (
    <>
      <figcaption className="route-head">
        <span className="route-title">Health-aware routing</span>
        <span className="route-text">{item.text}</span>
      </figcaption>
      {hasRange && (
        <>
          <p className="route-measure" id="route-measure">First-attempt success</p>
          <dl className="route-rows" aria-describedby="route-measure">
            {rows.map(({ name, span: [low, high], isNew }) => (
              <div key={name} className={`route-row ${isNew ? 'is-new' : ''}`}>
                <dt>{name}</dt>
                <dd>{keepRanges(`${low}–${high}%`)}</dd>
                <span className="route-bar" aria-hidden="true">
                  <i style={{ '--low': low, '--high': high }} />
                </span>
              </div>
            ))}
          </dl>
          <p className="route-axis" aria-hidden="true"><span>0</span><span>50</span><span>100%</span></p>
        </>
      )}
    </>
  );
}

const EASE = [0.22, 1, 0.36, 1];
const HIDDEN = { opacity: 0, y: 6 };
const SHOWN = { opacity: 1, y: 0 };
// Without the Pour preloader: the site's usual stagger.
const STAGGER = { by: 0.05, lede: 0.12, ctas: 0.2, facts: 0.28, plate: 0.2 };
// With it: each item starts rising a moment before the draining ink clears it.
const LEAD_MS = 180;

export default function Hero() {
  const reduceMotion = useReducedMotion();
  const { intro, drain } = usePour();
  const refs = { by: useRef(null), lede: useRef(null), ctas: useRef(null), facts: useRef(null), plate: useRef(null) };
  const [delays, setDelays] = useState(null);

  // The drain started: measure where each item sits and when the surface will pass it.
  useLayoutEffect(() => {
    if (intro !== 'draining' || !drain || delays) return;
    const next = {};
    for (const [key, ref] of Object.entries(refs)) {
      next[key] = Math.max(0, surfacePassesAt(ref.current, drain) - LEAD_MS) / 1000;
    }
    setDelays(next);
    // refs are stable objects; delays are measured once per drain
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro, drain, delays]);

  const held = !reduceMotion && intro === 'pending';
  const item = (key) => {
    if (reduceMotion) return { initial: false, animate: SHOWN, transition: { duration: 0 } };
    const synced = pourStore.planned && delays;
    return {
      ref: refs[key],
      initial: HIDDEN,
      animate: held || (pourStore.planned && intro === 'draining' && !delays) ? HIDDEN : SHOWN,
      transition: { duration: synced ? 0.6 : 0.5, delay: synced ? delays[key] : STAGGER[key], ease: EASE },
    };
  };

  return (
    <section id="top" className="hero">
      <div className="page-shell grid12 hero-grid">
        <motion.p className="ink hero-by z-margin" {...item('by')}>
          <b className="hero-name">Arihant Jain</b>{' '}
          <span>Senior Backend Engineer</span>
          <span className="hero-city">New Delhi, India</span>
        </motion.p>

        <div className="ink hero-main z-field">
          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">I build the platform behind 200+ production APIs.</h1>

          <motion.p className="hero-lede" {...item('lede')}>
            At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
          </motion.p>

          <motion.p className="hero-actions" {...item('ctas')}>
            <a href="#platform" className="ink-link">
              See the platform
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="ink-link">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </motion.p>
        </div>

        <motion.dl className="ink hero-facts z-margin" {...item('facts')}>
          {facts.map(({ value, label }) => (
            <div key={label}>
              <dt>{value}</dt>
              <dd>{label}</dd>
            </div>
          ))}
        </motion.dl>

        {lead?.stat && (
          <motion.figure className="plate route z-aside" {...item('plate')}>
            <RoutingPlate item={lead} />
          </motion.figure>
        )}
      </div>
    </section>
  );
}
