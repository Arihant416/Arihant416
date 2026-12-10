import { useEffect, useRef, useState } from 'react';
import { FiSmartphone } from 'react-icons/fi';
import { useTheme } from '../context/ThemeContext';
import { createController } from './controller';
import { forceCssCurtain, intro, introWanted, subscribe } from './intro';
import './silk.css';

// Can this device run the cloth? Same guards as src/sunset/SunsetSky.jsx: reduced motion,
// forced colours, data saver and limited devices all get the pre-rendered still.
function canAnimate() {
  if (typeof window === 'undefined' || !window.ResizeObserver) return false;
  const query = (q) => window.matchMedia(q).matches;
  if (query('(prefers-reduced-motion: reduce)') || query('(forced-colors: active)')) return false;
  if (navigator.connection?.saveData) return false;
  if (navigator.deviceMemory <= 3) return false;
  if (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2) return false;
  return true;
}

// The hero's silk banner. Its words are the hero eyebrow's, unchanged, as real DOM text:
// visible on the still (static mode), and kept for screen readers (in reading order, before
// the h1) while the WebGL cloth prints the same words (live mode).
//
// Modes: 'static' (still + DOM label), 'pending' (empty: the curtain is about to land here),
// 'live' (the cloth canvas is docked in .silk-stage).
//
// Variants (an audit found the full banner pushed the platform diagram to y = 931 on a
// 430 x 932 phone): 'plate', a shallow landscape nameplate, is the homepage's; 'full', the
// tall draggable banner, lives on /beyond-work, where visitors have chosen to explore. Only
// the homepage plate takes part in the curtain intro (`withIntro`).
export default function SilkBanner({ variant = 'plate', withIntro = true }) {
  const slotRef = useRef(null);
  const controllerRef = useRef(null);
  const { isDark } = useTheme();
  const [withCurtain] = useState(() => withIntro && introWanted());
  const [mode, setMode] = useState(() => (withCurtain && canAnimate() ? 'pending' : 'static'));
  const [tiltAsk, setTiltAsk] = useState(false);

  useEffect(() => {
    const slot = slotRef.current;
    let controller = null;
    const stop = () => {
      controller?.destroy();
      controller = null;
      controllerRef.current = null;
      setTiltAsk(false);
      setMode('static');
    };

    if (canAnimate()) {
      controller = createController(slot, { onMode: setMode, onTiltAsk: setTiltAsk, intro: withCurtain });
      controllerRef.current = controller;
    } else {
      if (withCurtain) forceCssCurtain();
      setMode('static');
    }

    // The DOM curtain is lifting on its own: it lands on the still.
    const unsubscribe = subscribe(() => {
      if (intro.phase === 'lift' && intro.mode === 'css') {
        setMode((current) => (current === 'pending' ? 'static' : current));
      }
    });

    // Turning on reduced motion or forced colours mid-visit freezes the banner.
    const queries = ['(prefers-reduced-motion: reduce)', '(forced-colors: active)'].map((q) => window.matchMedia(q));
    const onChange = () => { if (queries.some((q) => q.matches)) stop(); };
    queries.forEach((q) => q.addEventListener?.('change', onChange));

    return () => {
      unsubscribe();
      queries.forEach((q) => q.removeEventListener?.('change', onChange));
      controller?.destroy();
      controllerRef.current = null;
    };
  }, [withCurtain]);

  useEffect(() => {
    controllerRef.current?.setTheme();
  }, [isDark]);

  return (
    <div ref={slotRef} className={`silk silk--${mode}${variant === 'full' ? ' silk--full' : ''}`}>
      <div className="silk-rail" aria-hidden="true" />
      <div className="silk-cloth" aria-hidden="true" />
      <div className="silk-stage" />
      <p className="silk-label">
        <span className="silk-label__name">Arihant Jain</span>
        <span className="silk-label__sep"> · </span>
        <span className="silk-label__title">Senior Backend Engineer · Platform</span>
      </p>
      {tiltAsk && mode === 'live' && (
        <button type="button" className="silk-tilt" onClick={() => controllerRef.current?.requestTilt()}>
          <span>
            <FiSmartphone aria-hidden="true" />
            Tilt
          </span>
        </button>
      )}
    </div>
  );
}
