import { useRef, useState } from 'react';
import { FiArrowLeft, FiArrowRight } from 'react-icons/fi';
import { testimonials } from '../data/testimonials';
import { Out } from './Page';
import { useStage } from './Stage';

const N = testimonials.length;
// The excerpt is an exact piece of the verbatim quote (tools/checks/content.mjs), with an
// ellipsis wherever it was cut; the whole recommendation opens under it.
const cut = ({ quote, excerpt }) => {
  const at = quote.indexOf(excerpt);
  return `${at > 0 ? '…' : ''}${excerpt}${at + excerpt.length < quote.trimEnd().length ? '…' : ''}`;
};

export default function Voices() {
  const { stage } = useStage();
  const [now, setNow] = useState(0);
  const [way, setWay] = useState(1);
  const [whole, setWhole] = useState(false);
  const drag = useRef(null);
  const turn = (step) => { setWay(step); setWhole(false); setNow((i) => (i + step + N) % N); stage?.tell('people', { turn: step }); };
  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    turn(step);
  };
  const onDown = (event) => { drag.current = event.isPrimary && event.pointerType !== 'mouse' ? { x: event.clientX, y: event.clientY } : null; };
  const onUp = (event) => {
    const from = drag.current;
    drag.current = null;
    if (!from) return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(event.clientY - from.y) * 1.6) turn(dx < 0 ? 1 : -1);
  };
  const item = testimonials[now];

  return (
    <div className="voices" role="group" aria-roledescription="carousel" aria-label="Recommendations from colleagues" data-own-keys onKeyDown={onKeyDown} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { drag.current = null; }}>
      <div className="voice-room">
        {testimonials.map((t, i) => (
          <figure key={t.name} className="voice" data-on={i === now || undefined} style={{ '--way': way }} inert={i === now ? undefined : true} aria-hidden={i === now ? undefined : true}>
            <blockquote cite={t.linkedin}>“{cut(t)}”</blockquote>
            <figcaption>
              <Out href={t.linkedin}>{t.name}</Out>
              <span>{t.relation}{t.current ? `, now ${t.current}` : ''}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <details className="whole" open={whole} onToggle={(event) => setWhole(event.currentTarget.open)}>
        <summary>Read all of it</summary>
        <p>“{item.quote}”</p>
      </details>
      <p className="turns">
        <button type="button" onClick={() => turn(-1)} aria-label="Previous recommendation"><FiArrowLeft aria-hidden="true" /></button>
        <span aria-hidden="true">{now + 1} of {N}</span>
        <button type="button" onClick={() => turn(1)} aria-label="Next recommendation"><FiArrowRight aria-hidden="true" /></button>
      </p>
      <p className="sr-only" aria-live="polite">{`Recommendation ${now + 1} of ${N}, ${item.name}`}</p>
    </div>
  );
}
