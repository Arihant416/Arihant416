import { useEffect, useRef, useState } from 'react';
import { FiArrowLeft, FiArrowRight } from 'react-icons/fi';
import { useMotion } from '../context/MotionContext';
import { testimonials } from '../data/testimonials';
import { Out, Section } from './Section';

const N = testimonials.length, within = (v, a, b) => Math.min(b, Math.max(a, v));
const ENDS = typeof window !== 'undefined' && 'onscrollend' in window; // an older Safari does not say so

// Side by side on one line, and never a list (Arihant, Dec 31). A phone swipes it; a laptop moves it with the
// trackpad, the arrows, the arrow keys or the mouse. Shantanu's comes first. What stands large is an exact
// piece of what each of them wrote (tools/checks/content.mjs); the whole of it opens underneath.
export default function Voices() {
  const { calm } = useMotion();
  const row = useRef(null), aim = useRef(0), held = useRef(null), glide = useRef(null), rest = useRef(0);
  const [now, setNow] = useState(0), [said, setSaid] = useState('');
  const pitch = () => row.current.children[1].offsetLeft - row.current.children[0].offsetLeft;

  // Once the row stands still, the arrows count on from here, it snaps again, and what was opened on the way closes.
  // A pause under the mouse, or before it has come to where it glides to, is not that yet.
  const still = () => {
    const el = row.current;
    if (!el || held.current || (glide.current !== null && Math.abs(el.scrollLeft - glide.current) > 1)) return;
    glide.current = null;
    aim.current = within(Math.round(el.scrollLeft / pitch()), 0, N - 1);
    delete el.dataset.held;
    for (const more of el.querySelectorAll('details[open]')) if (more.closest('.voice') !== el.children[aim.current]) more.open = false;
  };
  const soon = (wait) => { window.clearTimeout(rest.current); if (!ENDS) rest.current = window.setTimeout(still, wait); };
  const go = (to) => {
    aim.current = within(to, 0, N - 1); // from where it is headed, so that two quick presses are two steps
    const left = aim.current * pitch();
    setSaid(`${testimonials[aim.current].name}, ${aim.current + 1} of ${N}`);
    glide.current = left;
    if (Math.abs(row.current.scrollLeft - left) < 1) { still(); return; }
    row.current.scrollTo({ left, behavior: calm ? 'instant' : 'smooth' });
    soon(700);
  };
  const onScroll = () => {
    const at = row.current.scrollLeft / pitch();
    [...row.current.children].forEach((voice, i) => voice.style.setProperty('--off', within(i - at, -1, 1).toFixed(3)));
    setNow(within(Math.round(at), 0, N - 1));
    soon(170);
  };
  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step) { event.preventDefault(); go(aim.current + step); }
  };

  // Touch and trackpads scroll the row by themselves. A mouse turns its wheel with Shift, one notch for one
  // person (React's own onWheel cannot take the browser's part, hence the listener), or takes hold of it.
  const turn = useRef(null);
  turn.current = (event) => {
    if (event.shiftKey) { event.preventDefault(); go(aim.current + Math.sign(event.deltaY || event.deltaX)); } else if (event.deltaX) glide.current = null;
  };
  useEffect(() => {
    const el = row.current, onWheel = (event) => turn.current(event);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  const onPointerDown = (event) => {
    glide.current = null;
    if (event.pointerType === 'mouse' && event.button === 0 && !event.target.closest('details')) held.current = { x: event.clientX, from: row.current.scrollLeft, moved: false };
  };
  const onPointerMove = (event) => {
    if (!event.buttons) held.current = null; // it was let go of outside
    const it = held.current, el = row.current;
    if (!it || (!it.moved && Math.abs(event.clientX - it.x) < 6)) return;
    if (!it.moved) { it.moved = true; el.dataset.held = ''; el.setPointerCapture(event.pointerId); }
    el.scrollLeft = it.from - (event.clientX - it.x);
  };
  const onPointerUp = (event) => {
    const it = held.current, el = row.current;
    held.current = null;
    if (!it?.moved) return;
    const by = it.x - event.clientX, first = Math.round(it.from / pitch());
    go(Math.abs(by) > 50 ? first + Math.sign(by) * Math.max(1, Math.round(Math.abs(by) / pitch())) : first);
    const stop = (click) => { click.preventDefault(); click.stopPropagation(); }; // letting go of it opens no link
    el.addEventListener('click', stop, { capture: true, once: true });
    window.setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 0);
  };

  return (
    <Section id="recommendations" className="said-of">
      <h2 className="m">Recommendations</h2>
      <div className="turns m" onKeyDown={onKeyDown}>
        <Out href="https://www.linkedin.com/in/arihant416/details/recommendations/">All on LinkedIn</Out>
        <button type="button" className="turn" onClick={() => go(aim.current - 1)} aria-disabled={now === 0} aria-label="Previous recommendation"><FiArrowLeft aria-hidden="true" /></button>
        <button type="button" className="turn" onClick={() => go(aim.current + 1)} aria-disabled={now === N - 1} aria-label="Next recommendation"><FiArrowRight aria-hidden="true" /></button>
      </div>
      <div
        className="row m" ref={row} tabIndex={0} role="group" aria-roledescription="carousel" aria-label="Recommendations"
        onScroll={onScroll} onScrollEnd={still} onKeyDown={onKeyDown} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      >
        {testimonials.map((t, i) => (
          <div
            key={t.name} className="voice" data-on={i === now || undefined} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${N}`} style={{ '--off': Math.min(i, 1) }}
            onFocus={(event) => { if (i !== aim.current && event.target.matches(':focus-visible')) go(i); }}
          >
            <blockquote cite={t.linkedin}>“{t.excerpt}”</blockquote>
            <div className="by">
              <Out href={t.linkedin} draggable={false}>{t.name}</Out>
              <span>{t.relation}{t.current ? `, now ${t.current}` : ''}</span>
              <details onToggle={(event) => { if (event.currentTarget.open && i !== aim.current) go(i); }}>
                <summary>Read all of it</summary>
                <p>“{t.quote}”</p>
              </details>
            </div>
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">{said}</p>
    </Section>
  );
}
