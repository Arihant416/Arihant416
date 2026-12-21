import { useEffect, useState } from 'react';
import { motionOk } from './motion';

// Normal or 3D. 3D is the default wherever motion is welcome; the choice is remembered. Under
// reduced motion, forced colours, Save-Data or a low-end device the page stays normal and the
// switch is not offered.
const KEY = 'view';

export const can3d = () => motionOk() && typeof document !== 'undefined' && !!document.createElement('canvas').getContext;

const initial = () => {
  if (!can3d()) return 'normal';
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return saved === 'normal' || saved === '3d' ? saved : '3d';
};

export function useView() {
  const [view, setView] = useState(initial);
  useEffect(() => {
    try { localStorage.setItem(KEY, view); } catch { /* storage blocked */ }
  }, [view]);
  return { view, setView, offered: can3d() };
}
