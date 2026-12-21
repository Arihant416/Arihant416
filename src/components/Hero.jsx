import { FiArrowDown, FiArrowUpRight } from 'react-icons/fi';
import { byline, headline, lede, status } from '../data/hero';

// The opening, in a frame: the hiring signal, the claim, the lede, the byline and two ways in
// (the same words, in the same order, as before the redesign). On wide screens a figure takes
// the right of the frame: flat in Normal mode, turning in space in 3D mode. No figures (numbers)
// here (brief v3, Dec 19).
export default function Hero() {
  return (
    <section id="top" className="hero">
      <div className="shell">
        <div className="card hero-frame depth">
          <div className="hero-copy">
            {/* The hiring signal: a quiet line that points to the contact section. */}
            <a className="hero-status" href="#contact">
              <span className="hero-status-dot" aria-hidden="true" />
              {status}
            </a>

            {/* Painted with the first frame (LCP): no reveal on the claim. */}
            <h1 className="hero-title">{headline}</h1>

            <p className="hero-lede">{lede}</p>

            <p className="hero-byline">{byline}</p>

            <p className="hero-actions">
              <a href="#experience" className="act">
                See experience
                <FiArrowDown aria-hidden="true" />
              </a>
              <a href="https://github.com/Arihant416" target="_blank" rel="noopener noreferrer" className="mono-link">
                GitHub
                <FiArrowUpRight aria-hidden="true" />
              </a>
            </p>
          </div>

          <div className="hero-art" aria-hidden="true">
            <span className="gyro-grid" />
            <span className="gyro"><i><span className="node" /></i><i /><i /><b /></span>
          </div>
        </div>
      </div>
    </section>
  );
}
