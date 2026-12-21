import { useEffect } from 'react';

// 3D mode's pointer depth: the card under a fine pointer leans toward it (a few degrees), and
// the background stage drifts a little the other way. Only runs in 3D mode, only with a mouse
// or trackpad, never under reduced motion; writes CSS variables once per frame at most.
const MAX_TILT = 3.5; // degrees

export function useDepth(rootRef, enabled) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return undefined;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (calm || !fine) return undefined;

    let frame = 0;
    let last = null;
    let card = null;
    const apply = () => {
      frame = 0;
      if (!last) return;
      const { x, y, target } = last;
      root.style.setProperty('--px', ((x / window.innerWidth) * 2 - 1).toFixed(3));
      root.style.setProperty('--py', ((y / window.innerHeight) * 2 - 1).toFixed(3));
      const next = target.closest?.('.depth') || null;
      if (card && card !== next) {
        card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); delete card.dataset.tilting;
      }
      card = next;
      if (!card) return;
      const r = card.getBoundingClientRect();
      const dx = ((x - r.left) / r.width) * 2 - 1;
      const dy = ((y - r.top) / r.height) * 2 - 1;
      // Tall cards lean less, so their far edge never swings far.
      const k = Math.min(1, 600 / Math.max(r.height, 1));
      card.dataset.tilting = '';
      card.style.setProperty('--ry', `${(dx * MAX_TILT * k).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(-dy * MAX_TILT * k).toFixed(2)}deg`);
    };
    const onMove = (e) => { last = { x: e.clientX, y: e.clientY, target: e.target }; if (!frame) frame = requestAnimationFrame(apply); };
    const onLeave = () => {
      if (card) { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); delete card.dataset.tilting; card = null; }
    };
    root.addEventListener('pointermove', onMove, { passive: true });
    root.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      onLeave();
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      root.style.removeProperty('--px'); root.style.removeProperty('--py');
    };
  }, [rootRef, enabled]);
}
