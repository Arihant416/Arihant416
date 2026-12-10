import { motion, useReducedMotion } from 'framer-motion';
import { tools } from '../data/skills';

// Pour concept: the skills are type, not a cloud of brand-coloured logo tiles. Under the
// ink every colour on the page inverts, so brand colours would turn into their opposites;
// a typeset list stays calm and reads the same in the water and out of it. Same 26 tools,
// same data, in the data file's order: the production tools first (larger, bolder), then
// the rest, then the practices.
const primary = tools.filter((tool) => tool.primary);
const others = tools.filter((tool) => !tool.primary && !tool.concept);
const concepts = tools.filter((tool) => tool.concept);

const rise = (reduceMotion, delay) => (reduceMotion
  ? {}
  : {
      initial: { opacity: 0, y: 14 },
      whileInView: { opacity: 1, y: 0 },
      viewport: { once: true, margin: '-10% 0px' },
      transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
    });

export default function Skills() {
  const reduceMotion = useReducedMotion();
  return (
    <div className="section section--tools">
      <div className="page-shell">
        <header className="section-head">
          <p className="kicker">Skills</p>
          <h2 className="section-title">Tools I work with.</h2>
          <p className="section-dek">The larger names are the tools behind the production work above.</p>
        </header>

        <motion.ul className="type-tools type-tools--primary" aria-label="Production tools" {...rise(reduceMotion, 0)}>
          {primary.map(({ name }) => <li key={name}>{name}</li>)}
        </motion.ul>
        <motion.ul className="type-tools" aria-label="Also used" {...rise(reduceMotion, 0.08)}>
          {others.map(({ name }) => <li key={name}>{name}</li>)}
        </motion.ul>
        <motion.p className="type-practices" {...rise(reduceMotion, 0.16)}>
          <span className="kicker">Practices</span>
          {concepts.map(({ name }) => name).join(' · ')}
        </motion.p>
      </div>
    </div>
  );
}
