import { useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDownRight, FiArrowUpRight, FiSmartphone } from 'react-icons/fi';
import SystemMap from './SystemMap';
import { useTheme } from '../context/ThemeContext';
import FollowHeadline from '../followtext/FollowHeadline';
import { EYEBROW, NAME, ROLE } from '../followtext/identity';
import { eyebrowHidden, heroHeld, intro, INTRO_REVEAL_SHIFT, useIntroPhase } from '../followtext/intro';
import { useFollow } from '../followtext/useFollow';
import '../followtext/followtext.css';

// `ok` marks a healthy figure (teal dot, always with its text label).
const proof = [
  { value: '99.9%+', label: 'platform availability', ok: true },
  { value: '7M+', label: 'daily requests' },
  { value: '−55%', label: 'vendor spend across 12 flagship APIs' },
];

// The site's reveal. After the split-flap intro it is held until the board hands off,
// then runs from that moment with the same spacing (minus the eyebrow's slot, which
// the flight fills).
const shift = intro.preloader ? INTRO_REVEAL_SHIFT : 0;
const reveal = (delay, reduceMotion, held = false) => ({
  initial: reduceMotion ? false : { opacity: 0, y: 16 },
  animate: held ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 },
  transition: reduceMotion ? { duration: 0 } : { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function Hero() {
  const reduceMotion = useReducedMotion();
  const { isDark } = useTheme();
  const phase = useIntroPhase();
  const held = heroHeld(phase);
  const heroRef = useRef(null);
  const titleRef = useRef(null);
  const canvasRef = useRef(null);
  const { gyroAsk, askGyro } = useFollow({ heroRef, titleRef, canvasRef, isDark, phase });

  // With the intro, the eyebrow is built by the board's letters landing in it, so it
  // has no reveal of its own (and must sit still to be landed on).
  const eyebrowMotion = intro.preloader ? { initial: false } : reveal(0.05, reduceMotion);

  return (
    <section id="top" className="hero ft-hero" ref={heroRef}>
      <canvas ref={canvasRef} className="ft-field" aria-hidden="true" />
      <div className="page-shell hero-grid">
        <div className="hero-copy">
          <motion.p className="hero-eyebrow ft-eyebrow" data-ft-eyebrow="" {...eyebrowMotion}>
            <span className="sr-only">{EYEBROW}</span>
            <span className="ft-eyebrow__vis" aria-hidden="true" data-hidden={eyebrowHidden(phase) || undefined}>
              <span className="ft-eyebrow__name">{NAME}</span>
              <span className="ft-eyebrow__sep"> · </span>
              <span className="ft-eyebrow__role">{ROLE}</span>
            </span>
          </motion.p>

          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <FollowHeadline titleRef={titleRef} />

          <motion.p className="hero-lede" {...reveal(0.12 - shift, reduceMotion, held)}>
            At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
          </motion.p>

          <motion.div className="hero-ctas" {...reveal(0.2 - shift, reduceMotion, held)}>
            <a href="#platform" className="btn btn-primary">
              See the platform
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="btn">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
            {gyroAsk && (
              <button type="button" className="btn ft-tilt" onClick={askGyro}>
                <FiSmartphone aria-hidden="true" />
                Tilt
              </button>
            )}
          </motion.div>

          <motion.ul className="hero-proof" {...reveal(0.28 - shift, reduceMotion, held)}>
            {proof.map(({ value, label, ok }) => (
              <li key={label}>
                <b>{value}</b>
                <span>{ok && <i className="dot dot--ok" aria-hidden="true" />}{label}</span>
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div className="hero-map" {...reveal(0.2 - shift, reduceMotion, held)}>
          <SystemMap />
        </motion.div>
      </div>
    </section>
  );
}
