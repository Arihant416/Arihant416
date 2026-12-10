import { FiArrowUpRight } from 'react-icons/fi';
import { testimonials } from '../data/testimonials';

const LINKEDIN_RECOMMENDATIONS = 'https://www.linkedin.com/in/arihant416/details/recommendations/';
const SHOWN = 2;

const initials = (name) => name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

// Approved redesign: two verbatim excerpts, then a link to all of them on LinkedIn.
// Two equal quotes side by side at reading size: no pull-quote, no decorative mark.
// `excerpt` is always an exact substring of the LinkedIn quote (never edited).
export default function Testimonials() {
  const shown = testimonials.filter((t) => t.excerpt && t.quote.includes(t.excerpt)).slice(0, SHOWN);

  return (
    <div className="section">
      <div className="page-shell">
        <header className="section-head">
          <h2 className="section-title">Recommendations</h2>
          <p className="section-dek">From people I've built with, in their own words.</p>
        </header>

        <div className="quotes">
          {shown.map((item, index) => (
            <figure key={item.name} className="quote">
              <blockquote cite={item.linkedin}>“…{item.excerpt}…”</blockquote>
              <figcaption>
                <span className="quote-initials" aria-hidden="true">{initials(item.name)}</span>
                <span className="quote-who">
                  <a href={item.linkedin} target="_blank" rel="noopener noreferrer">{item.name}</a>
                  <span>{item.relation}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>

        <a className="text-link" href={LINKEDIN_RECOMMENDATIONS} target="_blank" rel="noopener noreferrer">
          Read all recommendations on LinkedIn
          <FiArrowUpRight aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
