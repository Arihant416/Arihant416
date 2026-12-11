import { FiArrowUpRight } from 'react-icons/fi';
import { testimonials } from '../data/testimonials';

const LINKEDIN_RECOMMENDATIONS = 'https://www.linkedin.com/in/arihant416/details/recommendations/';
const SHOWN = 2;

// Two verbatim excerpts at reading size, then a link to all of them on LinkedIn.
// `excerpt` is always an exact substring of the LinkedIn quote (never edited).
export default function Testimonials() {
  const shown = testimonials.filter((t) => t.excerpt && t.quote.includes(t.excerpt)).slice(0, SHOWN);

  return (
    <div className="ink section">
      <div className="page-shell grid12">
        <header className="sec-head tide-rule">
          <h2 className="sec-title">Recommendations</h2>
          <p className="sec-dek">From people I've built with, in their own words.</p>
        </header>

        {shown.map((item, index) => (
          <figure key={item.name} className={`quote ${index === 0 ? 'z-field' : 'z-aside'}`}>
            <blockquote cite={item.linkedin}>“…{item.excerpt}…”</blockquote>
            <figcaption>
              <a className="ink-link" href={item.linkedin} target="_blank" rel="noopener noreferrer">{item.name}</a>
              <span>{item.relation}</span>
            </figcaption>
          </figure>
        ))}

        <p className="quotes-all z-margin">
          <a className="ink-link" href={LINKEDIN_RECOMMENDATIONS} target="_blank" rel="noopener noreferrer">
            All recommendations on LinkedIn
            <FiArrowUpRight aria-hidden="true" />
          </a>
        </p>
      </div>
    </div>
  );
}
