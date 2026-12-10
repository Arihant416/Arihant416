import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import SystemMap from './SystemMap';
import { usePour } from '../pour/pourStore';

// `ok` marks a healthy figure (teal dot, always with its text label).
const proof = [
  { value: '99.9%+', label: 'platform availability', ok: true },
  { value: '7M+', label: 'daily requests' },
  { value: '−55%', label: 'vendor spend' },
];

// While the Pour preloader drains (`held`), the staggered items wait in their initial state;
// they start in the beat after the water settles, not under it.
const reveal = (delay, reduceMotion, held) => ({
  initial: reduceMotion ? false : { opacity: 0, y: 16 },
  animate: held ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 },
  transition: reduceMotion ? { duration: 0 } : { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function Hero() {
  const reduceMotion = useReducedMotion();
  const held = usePour().intro !== 'done';
  const revealAt = (delay) => reveal(delay, reduceMotion, held && !reduceMotion);

  return (
    <section id="top" className="hero">
      <div className="page-shell hero-grid">
        <div className="hero-copy">
          <motion.p className="hero-eyebrow" {...revealAt(0.05)}>
            Arihant Jain · Senior Backend Engineer · Platform
          </motion.p>

          {/* No reveal on the headline: it must paint with the first frame (LCP). */}
          <h1 className="hero-title">
            I build the shared infrastructure that <em>200+ production APIs</em> run on.
          </h1>

          <motion.p className="hero-lede" {...revealAt(0.12)}>
            At Perfios, I scale and maintain TotalKYC's core APIs and engineer the shared layer they run on.
          </motion.p>

          <motion.ul className="hero-proof" {...revealAt(0.2)}>
            {proof.map(({ value, label, ok }) => (
              <li key={label}>
                <b>{value}</b>
                <span>{ok && <i className="dot dot--ok" aria-hidden="true" />}{label}</span>
              </li>
            ))}
          </motion.ul>

          <motion.div className="hero-ctas" {...revealAt(0.28)}>
            <a href="#platform" className="btn btn-primary">
              See the platform
              <FiArrowDownRight aria-hidden="true" />
            </a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="btn">
              GitHub
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </motion.div>
        </div>

        <motion.div className="hero-map" {...revealAt(0.2)}>
          <SystemMap />
        </motion.div>
      </div>
    </section>
  );
}
