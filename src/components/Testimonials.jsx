import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FiArrowLeft, FiArrowRight, FiArrowUpRight } from 'react-icons/fi';
import { testimonials } from '../data/testimonials';

const LINKEDIN_RECOMMENDATIONS = 'https://www.linkedin.com/in/arihant416/details/recommendations/';
const N = testimonials.length;

// One excerpt at a time (an exact substring of the verbatim quote, checked in content.mjs), with
// an ellipsis wherever it was cut; the whole recommendation is one tap away on the same card.
const cut = ({ quote, excerpt }) => {
  if (!excerpt) return quote;
  const at = quote.indexOf(excerpt);
  return `${at > 0 ? '…' : ''}${excerpt}${at + excerpt.length < quote.trimEnd().length ? '…' : ''}`;
};

// Two close type steps, chosen by how much of the card a quote fills at the base size, not by
// its character count: a quote much taller than the others (over 1.35 x the median) is set one
// step down, so it doesn't make every card tall. The rest share the base size, and the slack
// in a card is split above and below the quote (page.css), so no card looks half empty. Sizes
// follow the card's width (container query units). Measured on layout and on resize only, so
// browsing never changes the deck's height.
const DENSE_AT = 1.35;

// Swipe: the front card follows the finger 1:1 (direct transform writes, no state per move);
// on release it goes if it travelled a quarter of the card or was flicked, else it springs
// back through the CSS transition (Emil Kowalski, "gestures").
const SWIPE_SHARE = 0.25;
const FLICK = 0.5; // px per ms
const TAP_SLOP = 6;

export default function Testimonials() {
  const [current, setCurrent] = useState(0);
  const [announce, setAnnounce] = useState('');
  const [dense, setDense] = useState(() => new Set());
  const [full, setFull] = useState(-1); // the card whose whole recommendation is open
  const frontRef = useRef(null);
  const stageRef = useRef(null);
  const drag = useRef(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    let width = 0;
    const measure = () => {
      if (stage.offsetWidth === width) return;
      width = stage.offsetWidth;
      stage.dataset.measuring = '';
      const heights = [...stage.querySelectorAll('.deck-quote p')].map((p) => p.offsetHeight);
      delete stage.dataset.measuring;
      const median = [...heights].sort((a, b) => a - b)[Math.floor(heights.length / 2)] || 1;
      const next = new Set(heights.flatMap((h, i) => (h > median * DENSE_AT ? [i] : [])));
      setDense((previous) => (previous.size === next.size && [...next].every((i) => previous.has(i)) ? previous : next));
    };
    measure();
    const observer = window.ResizeObserver ? new ResizeObserver(measure) : null;
    observer?.observe(stage);
    return () => observer?.disconnect();
  }, []);

  const go = (step) => {
    const next = (current + step + N) % N;
    setCurrent(next);
    setFull(-1); // a new card starts as its excerpt, so the deck keeps its height
    setAnnounce(`Recommendation ${next + 1} of ${N}, ${testimonials[next].name}`);
  };

  // The outgoing card turns inert, so focus inside it would fall to the page. When the arrow
  // keys move the deck from inside the card, focus follows to the incoming card (Astra P2-05).
  const followFocus = useRef(false);
  useEffect(() => {
    if (!followFocus.current) return;
    followFocus.current = false;
    frontRef.current?.focus({ preventScroll: true });
  }, [current]);

  const onKeyDown = (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    // Arrow keys belong to a text field or an open summary's own use; leave those alone.
    if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    followFocus.current = Boolean(frontRef.current?.contains(document.activeElement));
    go(event.key === 'ArrowRight' ? 1 : -1);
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
          <p className="sec-dek">
            From people I've built with, in their own words.{' '}
            <a className="ink-link sec-link" href={LINKEDIN_RECOMMENDATIONS} target="_blank" rel="noopener noreferrer">
              All on LinkedIn
              <FiArrowUpRight aria-hidden="true" />
            </a>
          </p>
        </header>

        <section className="deck" aria-roledescription="carousel" aria-label="Recommendations from colleagues" onKeyDown={onKeyDown}>
          <div
            ref={stageRef}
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
                  tabIndex={front ? -1 : undefined}
                  className={`plate deck-card ${dense.has(index) ? 'is-dense' : ''}`}
                  data-pos={pos === N - 1 ? 'gone' : Math.min(pos, 3)}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} of ${N}`}
                  aria-hidden={front ? undefined : true}
                  inert={front ? undefined : true}
                >
                  <blockquote cite={item.linkedin} className="deck-quote">
                    <p>“{cut(item)}”</p>
                  </blockquote>
                  {item.excerpt && (
                    <details
                      className="deck-full"
                      open={full === index}
                      onToggle={(event) => {
                        const { open } = event.currentTarget;
                        setFull((was) => (open ? index : was === index ? -1 : was));
                      }}
                    >
                      <summary>Read all of it</summary>
                      <p>“{item.quote}”</p>
                    </details>
                  )}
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

          {/* The controls sit on a plate: nothing there blends, so they keep the real cobalt. */}
          <div className="plate deck-controls">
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
          </div>
          <p className="sr-only" aria-live="polite">{announce}</p>
        </section>
      </div>
    </div>
  );
}
