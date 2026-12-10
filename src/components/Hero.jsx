import { useState, useSyncExternalStore } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import SilkBanner from '../silk/SilkBanner';
import SystemMap from './SystemMap';
import { getPhase, introWanted, subscribe } from '../silk/intro';

// `ok` marks a healthy figure (teal dot, always with its text label).
const proof = [
  { value: '99.9%+', label: 'platform availability', ok: true },
  { value: '7M+', label: 'daily requests' },
  { value: '−55%', label: 'vendor spend across 12 flagship APIs' },
];

// While the silk curtain is up, the reveal waits (hidden under it) and starts the beat after
// the curtain lands as the banner. Without the curtain it runs on mount, as before.
const reveal = (delay, reduceMotion, shown = true) => ({
  initial: reduceMotion ? false : { opacity: 0, y: 16 },
  animate: shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 },
  transition: reduceMotion ? { duration: 0 } : { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function Hero() {
  const reduceMotion = useReducedMotion();
  const [withCurtain] = useState(introWanted);
  const shown = useSyncExternalStore(subscribe, getPhase, () => 'done') === 'done';

  return (
    <section id="top" className="hero">
      <div className="page-shell hero-grid">
        {/* The banner carries the eyebrow's words (Arihant Jain · Senior Backend Engineer ·
            Platform). It comes first in reading order, as a shallow nameplate above the headline.
            With the curtain it is the landing spot, so it does not run its own reveal. */}
        <motion.div className="hero-silk" {...(withCurtain ? {} : reveal(0.05, reduceMotion))}>
          <SilkBanner />
        </motion.div>

        <div className="hero-copy">
          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">
            I build the platform behind <em>200+ production APIs</em>.
          </h1>

          <motion.p className="hero-lede" {...reveal(0.12, reduceMotion, shown)}>
            At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
          </motion.p>

          <motion.div className="hero-ctas" {...reveal(0.2, reduceMotion, shown)}>
            <a href="#platform" className="btn btn-primary">
              See the platform
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="btn">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </motion.div>

          <motion.ul className="hero-proof" {...reveal(0.28, reduceMotion, shown)}>
            {proof.map(({ value, label, ok }) => (
              <li key={label}>
                <b>{value}</b>
                <span>{ok && <i className="dot dot--ok" aria-hidden="true" />}{label}</span>
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div className="hero-map" {...reveal(0.2, reduceMotion, shown)}>
          <SystemMap />
        </motion.div>
      </div>
    </section>
  );
}
