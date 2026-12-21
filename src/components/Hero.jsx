import { FiArrowDown, FiArrowUpRight } from 'react-icons/fi';
import { byline, headline, lede, status } from '../data/hero';

// The opening: who and what in a mono line, the claim, the lede, the hiring signal and two
// ways in. No figures here (brief v3, Dec 19): they live with the work they prove.
function Opening() {
  return (
    <>
      <p className="eyebrow">{`Arihant Jain · ${byline}`}</p>

      {/* Painted with the first frame (LCP): no reveal on the claim. */}
      <h1 className="hero-title">{headline}</h1>

      <p className="hero-lede">{lede}</p>

      {/* The hiring signal: a quiet line that points to the contact section. */}
      <a className="hero-status" href="#contact">
        <span className="hero-status-dot" aria-hidden="true" />
        {status}
      </a>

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
    </>
  );
}

export default function Hero() {
  return (
    <section id="top" className="hero">
      <div className="shell"><Opening /></div>
      {/* Only in the 3D view, where the scene below the words invites a scroll. */}
      <p className="scroll-hint" aria-hidden="true">Scroll</p>
    </section>
  );
}
