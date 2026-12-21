import { useEffect, useState } from 'react';

// Normal or 3D, independent of the theme. The choice is remembered. Without one, 3D is the
// default, except where the visitor asks for reduced motion (or forced colours), where it is
// Normal. Switching changes no layout, only depth, so the page keeps its place.
const KEY = 'view';

const prefersCalm = () => typeof window !== 'undefined' && !!window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches;

const initial = () => {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (saved === 'normal' || saved === '3d') return saved;
  return prefersCalm() ? 'normal' : '3d';
};

export function useView() {
  const [view, setView] = useState(initial);
  useEffect(() => {
    try { localStorage.setItem(KEY, view); } catch { /* storage blocked */ }
  }, [view]);
  return { view, setView };
}
