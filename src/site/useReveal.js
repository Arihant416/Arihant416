import { useLayoutEffect } from 'react';
import { motionOk } from './motion';

// Sections rise into place as they enter the screen. Hidden only when script runs and motion
// is welcome; anything already on screen (the first paint, a deep link) is shown before paint.
export function useReveal(rootRef, key) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !motionOk()) return undefined;
    const items = [...root.querySelectorAll('.reveal')];
    const show = (el) => el.classList.add('is-in');
    const vh = window.innerHeight;
    items.forEach((el) => { if (el.getBoundingClientRect().top < vh * 0.92) show(el); });
    root.setAttribute('data-reveal', '');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        show(entry.target);
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.filter((el) => !el.classList.contains('is-in')).forEach((el) => observer.observe(el));
    // Keyboard focus never lands on something invisible.
    const onFocus = (event) => { const el = event.target.closest?.('.reveal'); if (el) show(el); };
    root.addEventListener('focusin', onFocus);
    return () => {
      observer.disconnect();
      root.removeEventListener('focusin', onFocus);
      root.removeAttribute('data-reveal');
      items.forEach(show);
    };
  }, [rootRef, key]);
}
