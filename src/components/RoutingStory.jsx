import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { keepRanges } from './text';
import { pieceId } from './pieces';

// The first case study: the routing decision and the result it produced, together. Every
// fact comes from the 'health-aware routing' item in experience.js: its text ("Cooldowns
// across 120+ APIs replace random route selection.") and its stat (90–95% first-attempt
// success, up from 60–70%).

const pct = ([low, high]) => `${low}–${high}%`;
const isRange = (r) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite);

// One 0–100 axis, one bar per policy: solid from 0 to the low end of the measured range, a
// lighter band from there to the high end, the range printed on the row. Emphasis colouring
// (gray, then the healthy teal); text stays in text inks.
function RangeChart({ before, after }) {
  const reduceMotion = useReducedMotion();
  const ref = useRef(null);
  const [phase, setPhase] = useState('still');

  // The chapter's one authored moment: on first view the new bar grows from where the old
  // one ends to where it ends now. Once. Armed only by script and only below the fold, so
  // the default render always shows the true lengths.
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
    { name: 'Health-aware routing', range: after, tone: 'after' },
  ];

  return (
    <figure
      ref={ref}
      className="range"
      data-armed={phase !== 'still' ? '' : undefined}
      data-seen={phase === 'seen' ? '' : undefined}
      style={{ '--from-scale': (before[1] / after[1]).toFixed(4) }}
    >
      <figcaption className="range-title">First-attempt success</figcaption>
      <dl className="range-rows">
        {rows.map(({ name, range: [low, high], tone }) => (
          <div key={tone} className={`range-row range-row--${tone}`}>
            <dt>{name}</dt>
            <dd>{keepRanges(`${low}–${high}%`)}</dd>
            <span className="range-bar" aria-hidden="true">
              <i style={{ '--low': low, '--high': high }} />
            </span>
          </div>
        ))}
      </dl>
      <p className="range-axis" aria-hidden="true"><span>0</span><span>50</span><span>100%</span></p>
    </figure>
  );
}

// The chart is drawn from `item.range` (numbers), never parsed out of display copy, so a
// rewording can't make the story vanish. Without a valid range the story still renders (the
// map links here), just without its chart and result sentence.
export default function RoutingStory({ item }) {
  const before = item.range?.before;
  const after = item.range?.after;
  const hasRange = isRange(before) && isRange(after);
  const title = item.name.charAt(0).toUpperCase() + item.name.slice(1);

  return (
    <article id={pieceId(item.name)} className="story">
      <header className="story-head">
        <h2 className="chapter-title">{title}</h2>
        <p className="story-lede">
          {item.text}
          {hasRange && <> First-attempt success rose from {keepRanges(pct(before))} to {keepRanges(pct(after))}.</>}
        </p>
      </header>

      {hasRange && <RangeChart before={before} after={after} />}
    </article>
  );
}
