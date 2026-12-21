import { useEffect, useRef, useState } from 'react';
import { motionOk } from './motion';

// A strip of figures: bold number, quiet label. On first sight the numbers count up from zero
// (once, about a second); screen readers and reduced motion get the final figures only.
const DURATION = 1100;
const parts = (value) => value.split(/(\d[\d,]*)/);
const format = (n, like) => (like.includes(',') ? Math.round(n).toLocaleString('en-US') : String(Math.round(n)));
const at = (value, t) => parts(value).map((part, i) => (i % 2 ? format(Number(part.replace(/,/g, '')) * t, part) : part)).join('');

export default function Figures({ items, label }) {
  const ref = useRef(null);
  const [t, setT] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el || !motionOk()) return undefined;
    let frame = 0;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return undefined; // already on screen: leave it
    setT(0);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - start) / DURATION);
        setT(1 - (1 - p) ** 3);
        if (p < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { rootMargin: '0px 0px -10% 0px' });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); setT(1); };
  }, []);

  return (
    <ul ref={ref} className="figures" aria-label={label}>
      {items.map(({ value, label: what }) => (
        <li key={what}>
          <b>
            <span aria-hidden="true">{t === 1 ? value : at(value, t)}</span>
            <span className="sr-only">{value}</span>
          </b>
          <span>{what}</span>
        </li>
      ))}
    </ul>
  );
}
