import { useEffect } from 'react';
import { finishIntro, useIntroDone } from './intro';
export default function AlmanacIntro() {
  const done = useIntroDone();
  useEffect(() => {
    if (done) return;
    const end = window.setTimeout(finishIntro, 850);
    const events = ['pointerdown', 'keydown', 'wheel'];
    events.forEach(event => window.addEventListener(event, finishIntro, { once: true }));
    return () => {
      clearTimeout(end);
      events.forEach(event => window.removeEventListener(event, finishIntro));
    };
  }, [done]);
  return done ? null : <div className="almanac-intro" aria-hidden="true"><i/><span>Arihant Jain</span></div>;
}
