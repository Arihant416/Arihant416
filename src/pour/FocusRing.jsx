import { useEffect, useRef } from 'react';

// Focus rings for printed text. Everything inside an .ink block is blended with `difference`,
// so an outline drawn there would invert with the text (cobalt turns gold under the day ink).
// While the tide is live, those outlines are switched off (pour.css) and this one ring, drawn
// outside the blend, follows the focused element instead: cobalt with a paper halo, so it is
// the same blue everywhere and visible on the paper and on the ink alike.
export default function FocusRing() {
  const ref = useRef(null);

  useEffect(() => {
    const ring = ref.current;
    const home = document.querySelector('.portfolio-home');
    if (!ring || !home) return undefined;
    let target = null;
    let frame = 0;

    const place = () => {
      frame = 0;
      if (!target) return;
      const r = target.getBoundingClientRect();
      ring.style.transform = `translate3d(${Math.round(r.left - 3)}px, ${Math.round(r.top - 3)}px, 0)`;
      ring.style.width = `${Math.round(r.width + 6)}px`;
      ring.style.height = `${Math.round(r.height + 6)}px`;
    };
    const schedule = () => { if (target && !frame) frame = window.requestAnimationFrame(place); };
    const show = (event) => {
      const el = event.target;
      const blended = home.dataset.pour === 'live' && el instanceof Element && el.closest('.ink');
      let visible = false;
      try { visible = el.matches(':focus-visible'); } catch { /* old engine */ }
      if (!blended || !visible) { hide(); return; }
      target = el;
      place();
      ring.dataset.on = '';
    };
    const hide = () => {
      target = null;
      delete ring.dataset.on;
    };

    document.addEventListener('focusin', show);
    document.addEventListener('focusout', hide);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      document.removeEventListener('focusin', show);
      document.removeEventListener('focusout', hide);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return <span ref={ref} className="focus-ring" aria-hidden="true" />;
}
