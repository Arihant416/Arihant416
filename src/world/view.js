import { useCallback, useEffect, useState } from 'react';

// Which of the two sites is showing: 'normal' (the live site) or '3d' (src/world). The visitor's
// choice is kept in localStorage; without one the page opens on Normal, the light, fast site.
const KEY = 'view';

const read = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === '3d' || saved === 'normal') return saved;
  } catch { /* storage blocked */ }
  return 'normal';
};

export function useView() {
  const [view, setViewState] = useState(read);

  const setView = useCallback((next) => {
    setViewState(next);
    try { localStorage.setItem(KEY, next); } catch { /* storage blocked */ }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.view = view;
  }, [view]);

  return [view, setView];
}
