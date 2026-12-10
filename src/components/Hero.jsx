import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import { revealReady, useIntroPhase } from '../glass/intro';
import SystemMap from './SystemMap';

// `ok` marks a healthy figure (teal dot, always with its text label).
const proof = [
  { value: '99.9%+', label: 'platform availability', ok: true },
  { value: '7M+', label: 'daily requests' },
  { value: '−55%', label: 'vendor spend across 12 flagship APIs' },
];

// The staggered reveal waits for the glass droplet to reach the header (intro phase
// 'settle'), so it starts on the beat right after the preloader hands off. Without a
// preloader the phase is 'off' and it plays on mount, as before.
const HIDDEN = { opacity: 0, y: 16 };
const SHOWN = { opacity: 1, y: 0 };

const reveal = (delay, reduceMotion, ready) => ({
  initial: reduceMotion ? false : HIDDEN,
  animate: ready || reduceMotion ? SHOWN : HIDDEN,
  transition: reduceMotion ? { duration: 0 } : { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function Hero() {
  const reduceMotion = useReducedMotion();
  const ready = revealReady(useIntroPhase());

  return (
    <section id="top" className="hero">
      <div className="page-shell hero-grid">
        <div className="hero-copy">
          <motion.p className="hero-eyebrow" {...reveal(0.05, reduceMotion, ready)}>
            Arihant Jain · Senior Backend Engineer · Platform
          </motion.p>

          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">
            I build the platform behind <em>200+ production APIs</em>.
          </h1>

          <motion.p className="hero-lede" {...reveal(0.12, reduceMotion, ready)}>
            At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
          </motion.p>

          <motion.div className="hero-ctas" {...reveal(0.2, reduceMotion, ready)}>
            <a href="#platform" className="btn btn-primary">
              See the platform
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="btn">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </motion.div>

          <motion.ul className="hero-proof" {...reveal(0.28, reduceMotion, ready)}>
            {proof.map(({ value, label, ok }) => (
              <li key={label}>
                <b>{value}</b>
                <span>{ok && <i className="dot dot--ok" aria-hidden="true" />}{label}</span>
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div className="hero-map" {...reveal(0.2, reduceMotion, ready)}>
          <SystemMap />
        </motion.div>
      </div>
    </section>
  );
}
