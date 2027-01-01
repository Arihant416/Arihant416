import { useEffect, useRef } from 'react';
import { rich } from '../components/text';
import { STORIES } from '../data/figures';
import { night } from '../sky/bus';
import { CHECKS } from '../sky/night';
import { Section } from './Section';

// Calls `hear` after every moment the picture draws.
export function useNight(hear) {
  const latest = useRef(hear);
  latest.current = hear;
  useEffect(() => {
    const call = (now) => latest.current(now);
    night.hears.add(call);
    return () => { night.hears.delete(call); };
  }, []);
}

// One story: its result as a figure, and beside it how it was done.
export default function Story({ id, item, children }) {
  const { title, figure, sides } = STORIES[id];
  return (
    <Section id={id} className="story pair night">
      <h3 className="m">
        {children ?? (sides
          ? <span className="figure two">{sides.map(([side, label, share]) => <span key={side}><i>{label} </i><b>{share}</b> </span>)}</span>
          : <span className="figure"><b>{figure}</b> </span>)}
        <span className="title">{title}</span>
      </h3>
      <div>
        <p className="lead m">{rich(item.point)}</p>
        <p className="m">{rich(item.detail)}</p>
      </div>
    </Section>
  );
}

// Two clocks that run with two drops on the glass (src/sky): each comes down onto its own figure, and stops it on
// what was measured.
export function Faster({ item }) {
  const id = 'faster-identity-checks', { sides } = STORIES[id], clocks = useRef({});
  useNight(({ read, two, calm }) => {
    if (!read?.race) return;
    sides.forEach(([side, , takes], i) => {
      const el = clocks.current[side], { took, head } = two[i], text = calm || head >= 1 || read.race < 0.35 ? takes : `${took.toFixed(2)}s`;
      if (el && el.textContent !== text) { el.textContent = text; el.parentElement.toggleAttribute('data-done', head >= 1); }
    });
  });
  return (
    <Story id={id} item={item}>
      <span className="figure two" data-scene="race">
        {sides.map(([side, label, takes]) => <span key={side}><i>{label} </i><b data-lane><span className="sr-only">{takes}</span><span aria-hidden="true" ref={(el) => { clocks.current[side] = el; }} data-takes={CHECKS[side]}>{takes}</span></b> </span>)}
      </span>
    </Story>
  );
}
