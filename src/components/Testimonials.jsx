import { useRef, useState } from 'react';
import { FiArrowLeft, FiArrowRight, FiArrowUpRight } from 'react-icons/fi';
import { testimonials } from '../data/testimonials';

const LINKEDIN_RECOMMENDATIONS = 'https://www.linkedin.com/in/arihant416/details/recommendations/';
const N = testimonials.length;

// A quote's length decides its type scale inside the card (container query units, page.css):
// a long quote never overflows and a short one never floats in a big card.
const lengthClass = (text) => (text.length > 330 ? 'is-long' : text.length < 210 ? 'is-short' : '');

// Swipe: the front card follows the finger 1:1 (direct transform writes, no state per move);
// on release it goes if it travelled a quarter of the card or was flicked, else it springs
// back through the CSS transition (Emil Kowalski, "gestures").
const SWIPE_SHARE = 0.25;
const FLICK = 0.5; // px per ms
const TAP_SLOP = 6;

export default function Testimonials() {
  const [current, setCurrent] = useState(0);
  const [announce, setAnnounce] = useState('');
  const frontRef = useRef(null);
  const drag = useRef(null);

  const go = (step) => {
    const next = (current + step + N) % N;
    setCurrent(next);
    setAnnounce(`Recommendation ${next + 1} of ${N}, ${testimonials[next].name}`);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); go(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
  };

  const onPointerDown = (event) => {
    if (!event.isPrimary || event.button !== 0 || !frontRef.current) return;
    // A drag may start anywhere on the card, links included; a plain tap still reaches a link.
    drag.current = { x: event.clientX, t: performance.now(), dx: 0, id: event.pointerId };
  };

  const onPointerMove = (event) => {
    const d = drag.current;
    const card = frontRef.current;
    if (!d || event.pointerId !== d.id || !card) return;
    d.dx = event.clientX - d.x;
    if (!d.moving && Math.abs(d.dx) > TAP_SLOP) {
      d.moving = true;
      card.dataset.dragging = '';
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    if (d.moving) {
      d.v = d.dx / Math.max(1, performance.now() - d.t);
      card.style.transform = `translateX(${d.dx}px) rotate(${d.dx * 0.012}deg)`;
    }
  };

  const endDrag = (event) => {
    const d = drag.current;
    const card = frontRef.current;
    drag.current = null;
    if (!d || !d.moving || !card) return;
    const width = card.offsetWidth || 1;
    const velocity = d.dx / Math.max(1, performance.now() - d.t);
    delete card.dataset.dragging;
    card.style.transform = ''; // the transition takes it from here, wherever it was
    if (Math.abs(d.dx) > width * SWIPE_SHARE || Math.abs(velocity) > FLICK) go(d.dx < 0 ? 1 : -1);
    // The drag ended on a link: it was a drag, not a click.
    if (event?.target?.closest?.('a')) {
      const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
      window.addEventListener('click', stop, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
    }
  };

  return (
    <div className="section recs">
      <div className="page-shell grid12">
        <header className="ink sec-head">
          <h2 className="sec-title">Recommendations</h2>
          <p className="sec-dek">From people I've built with, in their own words.</p>
        </header>

        <section className="deck" aria-roledescription="carousel" aria-label="Recommendations from colleagues" onKeyDown={onKeyDown}>
          <div
            className="deck-stage"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            {testimonials.map((item, index) => {
              const pos = (index - current + N) % N;
              const front = pos === 0;
              return (
                <figure
                  key={item.name}
                  ref={front ? frontRef : undefined}
                  className={`plate deck-card ${lengthClass(item.quote)}`}
                  data-pos={pos === N - 1 ? 'gone' : Math.min(pos, 3)}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} of ${N}`}
                  aria-hidden={front ? undefined : true}
                  inert={front ? undefined : true}
                >
                  <blockquote cite={item.linkedin} className="deck-quote">
                    <p>“{item.quote}”</p>
                  </blockquote>
                  <figcaption className="deck-who">
                    <a href={item.linkedin} target="_blank" rel="noopener noreferrer" draggable="false">
                      {item.name}
                      <FiArrowUpRight aria-hidden="true" />
                    </a>
                    <span>{item.relation}</span>
                    {item.current && <span>{item.current}</span>}
                  </figcaption>
                </figure>
              );
            })}
          </div>

          <div className="ink deck-controls">
            <button type="button" className="deck-button" onClick={() => go(-1)} aria-label="Previous recommendation">
              <FiArrowLeft aria-hidden="true" />
            </button>
            <p className="deck-position" aria-hidden="true">
              <span className="deck-count">{current + 1} / {N}</span>
              <span className="deck-track"><i style={{ transform: `scaleX(${(current + 1) / N})` }} /></span>
            </p>
            <button type="button" className="deck-button" onClick={() => go(1)} aria-label="Next recommendation">
              <FiArrowRight aria-hidden="true" />
            </button>
            <a className="ink-link deck-all" href={LINKEDIN_RECOMMENDATIONS} target="_blank" rel="noopener noreferrer">
              All on LinkedIn
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <p className="sr-only" aria-live="polite">{announce}</p>
        </section>
      </div>
    </div>
  );
}
