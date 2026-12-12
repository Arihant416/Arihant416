import { keepRanges } from './text';
import { pieceId } from './pieces';

// The routing story: the decision and the result it produced, together, on a plate (it keeps
// its real colours while the ink passes behind it). Every fact comes from the 'health-aware
// routing' item in experience.js: its text ("Cooldowns across 120+ APIs replace random route
// selection.") and its range (60-70% -> 90-95% first-attempt success).
//
// The chart is drawn from `item.range` (numbers), never parsed out of display copy, so a
// rewording can't make it vanish. Without a valid range the story keeps its decision and drops
// only the chart. One 0-100 axis, one bar per policy: solid from 0 to the low end of the
// measured range, a lighter band to the high end, the range printed on the row. The after-bar
// is the accent ("this is the result"); the before-bar is a text tone.
const isRange = (r) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite);

export default function RoutingStory({ item, className = '', style, ref }) {
  const before = item.range?.before;
  const after = item.range?.after;
  const hasRange = isRange(before) && isRange(after);
  const title = item.name.charAt(0).toUpperCase() + item.name.slice(1);
  const rows = hasRange ? [
    { name: 'Random route selection', span: before },
    { name: 'Health-aware routing', span: after, isNew: true },
  ] : [];

  return (
    <article ref={ref} id={pieceId(item.name)} className={`plate route ${className}`} style={style} aria-labelledby="route-title">
      <h2 id="route-title" className="route-title">{title}</h2>
      <p className="route-text">{item.text}</p>
      {hasRange && (
        <figure className="route-chart" aria-labelledby="route-measure">
          <figcaption id="route-measure" className="route-measure">First-attempt success</figcaption>
          <dl className="route-rows">
            {rows.map(({ name, span: [low, high], isNew }) => (
              <div key={name} className={`route-row ${isNew ? 'is-new' : ''}`}>
                <dt>{name}</dt>
                <dd>{keepRanges(`${low}–${high}%`)}</dd>
                <span className="route-bar" aria-hidden="true">
                  <i style={{ '--low': low, '--high': high }} />
                </span>
              </div>
            ))}
          </dl>
          <p className="route-axis" aria-hidden="true"><span>0</span><span>50</span><span>100%</span></p>
        </figure>
      )}
    </article>
  );
}
