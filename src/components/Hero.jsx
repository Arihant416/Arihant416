import { FiArrowDown, FiArrowUpRight } from 'react-icons/fi';
import { byline, headline, lede, status } from '../data/hero';
import { workExperience } from '../data/experience';
import { CONTACT_TITLE } from '../data/contact';
import { rich } from './text';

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

// In the 3D view the opening is the first scene of a scroll story (src/site/scene): the words
// give way to the mesh, and three captions follow the acts. The captions repeat lines that are
// read in full further down, so screen readers skip them.
const perfios = workExperience[0].roles[0].built;
const piece = (name) => perfios.find((item) => item.name === name);
const CAPTIONS = [
  { range: '0.15,0.4', label: piece('shared egress framework').how, text: piece('shared egress framework').point },
  { range: '0.47,0.7', label: piece('migration in stages').how, text: piece('migration in stages').point },
  { range: '0.8,0.985', label: status, text: CONTACT_TITLE },
];

export default function Hero({ view }) {
  if (view !== '3d') {
    return (
      <section id="top" className="hero">
        <div className="shell"><Opening /></div>
      </section>
    );
  }
  return (
    <section id="top" className="hero hero--story">
      <div className="story-stage">
        <div className="shell story-opening" data-act="-1,0.1"><Opening /></div>
        <div className="shell story-captions" aria-hidden="true">
          {CAPTIONS.map(({ range, label, text }) => (
            <div key={range} className="story-cap" data-act={range}>
              <p className="eyebrow">{label}</p>
              <p className="story-cap-text">{rich(text)}</p>
            </div>
          ))}
        </div>
        <p className="scroll-hint" aria-hidden="true" data-act="-1,0.04">Scroll</p>
      </div>
    </section>
  );
}
