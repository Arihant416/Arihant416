import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { keepRanges } from './text';
import { pieceId } from './pieces';

// The first case study: the result and the routing decision that produced it, together.
// Every fact comes from the 'health-aware routing' item in experience.js: its text
// ("Cooldowns across 120+ APIs replace random route selection.") and its stat
// (90–95% first-attempt success, up from 60–70%).

const span = (text) => text?.match(/(\d+)–(\d+)%/)?.slice(1, 3).map(Number);

// One honest 0–100 axis, two ranges: the gap between them is the story. Emphasis colouring
// (de-emphasis gray, then the healthy teal); values are direct labels in text inks.
function RangeChart({ before, after }) {
  const reduceMotion = useReducedMotion();
  const ref = useRef(null);
  const [phase, setPhase] = useState('still');

  // The one authored moment of this chapter: on first view the after-range slides out of
  // the before-range to where it sits now. Once. Only armed by script, and only when the
  // chart starts below the fold, so the default render is always the true positions.
  useEffect(() => {
    const node = ref.current;
    if (reduceMotion || !node || !('IntersectionObserver' in window)) return undefined;
    if (node.getBoundingClientRect().top < window.innerHeight * 0.9) return undefined;
    setPhase('armed');
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setPhase('seen');
      observer.disconnect();
    }, { threshold: 0.6 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduceMotion]);

  const rows = [
    { name: 'Random route selection', range: before, tone: 'before' },
    { name: 'Health-aware routing, with cooldowns', range: after, tone: 'after' },
  ];
  // The after band starts over the before band: its own width is the unit of translateX.
  const travel = ((before[0] - after[0]) / (after[1] - after[0])) * 100;

  return (
    <figure
      ref={ref}
      className="range"
      data-armed={phase !== 'still' ? '' : undefined}
      data-seen={phase === 'seen' ? '' : undefined}
      style={{ '--travel': `${travel}%` }}
    >
      <figcaption className="range-title">First-attempt success</figcaption>
      <div className="range-plot">
        {rows.map(({ name, range: [from, to], tone }) => (
          <div key={tone} className={`range-row range-row--${tone}`}>
            <p className="range-name">{name}</p>
            <div className="range-track">
              {tone === 'after' && (
                <span className="range-gap" aria-hidden="true" style={{ left: `${before[1]}%`, width: `${from - before[1]}%` }} />
              )}
              <span className="range-band" style={{ left: `${from}%`, width: `${to - from}%` }}>
                <span className="range-value">{from}–{'⁠'}{to}%</span>
              </span>
            </div>
          </div>
        ))}
        <div className="range-ticks" aria-hidden="true">
          {[0, 25, 50, 75, 100].map((tick) => (
            <span key={tick} style={{ left: `${tick}%` }}>{tick}%</span>
          ))}
        </div>
      </div>
    </figure>
  );
}

// Illustration only (no data): the same request under the two policies.
function RoutePanel({ title, note, after }) {
  return (
    <figure className={`route ${after ? 'route--after' : 'route--before'}`}>
      <figcaption className="route-title">{title}</figcaption>
      <div className="route-diagram" aria-hidden="true">
        <span className="route-request">Request</span>
        <ol className="route-list">
          <li className="route-option">Route A</li>
          <li className={`route-option ${after ? 'is-cooling' : 'is-failing'}`}>
            Route B <em>{after ? 'cooling down' : 'failing'}</em>
          </li>
          <li className={`route-option ${after ? 'is-picked' : ''}`}>
            Route C {after && <em>healthy</em>}
          </li>
        </ol>
      </div>
      <p className="route-note">{note}</p>
    </figure>
  );
}

export default function RoutingStory({ item }) {
  const after = span(item.stat.value);
  const before = span(item.stat.label);
  if (!after || !before) return null;

  return (
    <article id={pieceId(item.name)} className="story">
      <header className="story-head">
        <h2 className="story-title">
          Health-aware routing raised first-attempt success from {keepRanges(`${before[0]}–${before[1]}%`)} to {keepRanges(item.stat.value)}.
        </h2>
        <p className="story-lede">{item.text}</p>
      </header>

      <RangeChart before={before} after={after} />

      <div className="story-mechanism">
        <p className="story-aside">Illustration: one request, three routes, one of them failing.</p>
        <div className="route-pair">
          <RoutePanel
            title="Random route selection"
            note="The first attempt can land on the failing route."
          />
          <RoutePanel
            after
            title="With cooldowns"
            note="The failing route sits out its cooldown, so the first attempt goes to a healthy one."
          />
        </div>
      </div>
    </article>
  );
}
