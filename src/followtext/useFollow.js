import { useCallback, useEffect, useRef, useState } from 'react';
import { createFollow } from './followEngine';

// Owns the follow engine for the hero: created once, re-measured on theme change, and
// started only after the intro (or the hero's own reveal) has finished, so the tilt is
// never a second focal motion on top of the handoff.
const START_AFTER_REVEAL_MS = 900; // the hero's reveal: last item at 0.28 s + 0.6 s
const START_AFTER_LANDING_MS = 250; // the letters land at +650 ms; the reveal ends at +880 ms

export function useFollow({ heroRef, titleRef, canvasRef, isDark, phase }) {
  const engine = useRef(null);
  const [gyroAsk, setGyroAsk] = useState(false);

  useEffect(() => {
    if (!heroRef.current || !titleRef.current || !canvasRef.current) return undefined;
    if (!('ResizeObserver' in window) || !('IntersectionObserver' in window)) return undefined;
    const instance = createFollow({
      hero: heroRef.current,
      title: titleRef.current,
      canvas: canvasRef.current,
      onGyroAsk: setGyroAsk,
    });
    engine.current = instance;
    return () => {
      instance.destroy();
      engine.current = null;
    };
  }, [heroRef, titleRef, canvasRef]);

  useEffect(() => {
    engine.current?.remeasure();
  }, [isDark]);

  useEffect(() => {
    if (phase !== 'none' && phase !== 'done') return undefined;
    const id = window.setTimeout(
      () => engine.current?.start(),
      phase === 'none' ? START_AFTER_REVEAL_MS : START_AFTER_LANDING_MS,
    );
    return () => window.clearTimeout(id);
  }, [phase]);

  const askGyro = useCallback(() => {
    const request = engine.current?.askGyro() ?? Promise.resolve(false);
    request.finally(() => setGyroAsk(false));
  }, []);

  return { gyroAsk, askGyro };
}
