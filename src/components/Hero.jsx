import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import SystemMap from './SystemMap';
import { pieceId } from './pieces';
import { useIntroDone } from '../sunset/intro';

// `ok` marks a healthy figure (teal dot, always with its text label).
const facts = [
  { value: '99.9%+', label: 'platform availability', ok: true },
  { value: '7M+', label: 'daily requests' },
  { value: '−55%', label: 'vendor spend across 12 flagship APIs' },
];

const EASE = [0.22, 1, 0.36, 1];

// Held at its start while the sunrise preloader is up, so the reveal plays in the beat after
// the handoff instead of invisibly underneath it. Three groups, not one per element.
const reveal = (delay, reduceMotion, shown = true) => ({
  initial: reduceMotion ? false : { opacity: 0, y: 16 },
  animate: shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 },
  transition: reduceMotion ? { duration: 0 } : { duration: 0.6, delay, ease: EASE },
});

// The afternoon sky is the picture: the headline has it to itself, and the platform is drawn
// across the foot of the first screen as the page's first horizon (SystemMap). The map is
// also the index: each annotated node links to the story under it.
export default function Hero() {
  const reduceMotion = useReducedMotion();
  const shown = useIntroDone();

  return (
    <section id="top" className="hero">
      <div className="page-shell hero-shell">
        <div className="hero-copy">
          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">I build the platform behind 200+ production APIs.</h1>

          <motion.div className="hero-dek" {...reveal(0.05, reduceMotion, shown)}>
            <p className="hero-lede">
              At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.
            </p>
            {/* The name shows here only where the header shows just "AJ" (under 480px). */}
            <p className="hero-byline">
              <b>Arihant Jain,</b> <span>Senior Backend Engineer</span>
            </p>
          </motion.div>

          <motion.div className="hero-actions" {...reveal(0.14, reduceMotion, shown)}>
            <a href={`#${pieceId('health-aware routing')}`} className="btn btn-primary">
              Read the routing story
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="text-link">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </motion.div>

          <motion.ul className="hero-facts" {...reveal(0.14, reduceMotion, shown)}>
            {facts.map(({ value, label, ok }) => (
              <li key={label}>
                <b>{value}</b>
                <span>{ok && <i className="dot dot--ok" aria-hidden="true" />}{label}</span>
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div className="hero-map" {...reveal(0.22, reduceMotion, shown)}>
          <SystemMap />
        </motion.div>
      </div>
    </section>
  );
}
