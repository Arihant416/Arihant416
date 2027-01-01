import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { keep, kept } from '../lib/keep';

// Whether the page may move. `calm`: the visitor pressed Pause, or their system asks for less motion.
// The last word counts: a change in the system's settings puts an earlier choice made here aside.
const MotionContext = createContext(null);
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

export function MotionProvider({ children }) {
  const [calm, setCalm] = useState(() => (kept('motion') ? kept('motion') === 'less' : reduce.matches));
  useLayoutEffect(() => { document.documentElement.classList.toggle('calm', calm); }, [calm]);
  useEffect(() => {
    const follow = () => { keep('motion', null); setCalm(reduce.matches); };
    reduce.addEventListener('change', follow);
    return () => reduce.removeEventListener('change', follow);
  }, []);
  const quieten = useCallback((on) => { keep('motion', on === reduce.matches ? null : on ? 'less' : 'full'); setCalm(on); }, []);
  const value = useMemo(() => ({ calm, quieten }), [calm, quieten]);
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export const useMotion = () => useContext(MotionContext);
