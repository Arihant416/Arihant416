import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { pourStore, surfacePassesAt, usePour } from '../pour/pourStore';

// `ok` marks a healthy figure (always with its text label).
const proof = [
  { value: '99.9%+', label: 'platform availability', ok: true },
  { value: '7M+', label: 'platform requests per day' },
  { value: '−55%', label: 'vendor spend across 12 flagship APIs' },
];

const EASE = [0.22, 1, 0.36, 1];
const HIDDEN = { opacity: 0, y: 6 };
const SHOWN = { opacity: 1, y: 0 };
// Without the Pour preloader: the site's usual stagger.
const STAGGER = { eyebrow: 0.05, lede: 0.12, proof: 0.2, ctas: 0.28 };
// With it: each item starts rising a moment before the draining ink clears it.
const LEAD_MS = 180;

export default function Hero() {
  const reduceMotion = useReducedMotion();
  const { intro, drain } = usePour();
  const refs = { eyebrow: useRef(null), lede: useRef(null), proof: useRef(null), ctas: useRef(null) };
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
      <div className="page-shell hero-grid">
        <div className="hero-copy">
          <motion.p className="hero-eyebrow" {...item('eyebrow')}>
            Arihant Jain · Senior Backend Engineer · Platform
          </motion.p>

          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">
            I build the platform behind 200+ production APIs.
          </h1>

          <motion.p className="hero-lede" {...item('lede')}>
            At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
          </motion.p>

          <motion.ul className="hero-proof" {...item('proof')}>
            {proof.map(({ value, label, ok }) => (
              <li key={label}>
                <b>{value}</b>
                <span>{ok && <i className="dot dot--ok" aria-hidden="true" />}{label}</span>
              </li>
            ))}
          </motion.ul>

          <motion.div className="hero-ctas" {...item('ctas')}>
            <a href="#platform" className="hero-link">
              Explore the platform work
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="hero-link">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </motion.div>
        </div>
        <figure className="routing-study">
          <figcaption>First-attempt success</figcaption>
          <p>How TotalKYC chooses a route</p>
          <dl>
            {[
              { label: 'Random selection', low: 60, high: 70 },
              { label: 'Health-aware routing', low: 90, high: 95 },
            ].map(({ label, low, high }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{low}–{high}%</dd>
                <i aria-hidden="true" style={{ '--low': low + '%', '--high': high + '%' }} />
              </div>
            ))}
          </dl>
        </figure>
      </div>
    </section>
  );
}
