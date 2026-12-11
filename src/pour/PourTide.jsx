import { useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import Tide, { DRAIN_MS } from './tideEngine';
import { measureBands } from './avoid';
import { SESSION_KEY, pourStore, tideAllowed } from './pourStore';
import './pour.css';

// Owns the one canvas (preloader, then the live tide), its inputs and its lifetime.
// The engine draws; this component only wires it to the page.

// Preloader timing budget (ms). The page is fully uncovered within 2.6 s of first paint even
// if loading signals lag (cached visits finish in ~2.2 s: 0.72 s fill floor, 0.32 s breath,
// 1.15 s drain). The first version capped this at 1.6 s; Arihant asked for a slightly slower,
// smoother handoff. Any key, click, wheel or touch still hurries it straight into the drain.
const BUDGET_MS = 2600;
const BEAT_MS = 80;
const MIN_FILL_ROOM_MS = 400;
const LATE_MOUNT_MS = 3000; // the visitor already waited on a blank page: don't add a preloader

const SYSTEM_MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

// A web font is used on the canvas only if it is already loaded when the count starts, so
// the number never changes typeface halfway. (fonts.check() is no help here: it also says
// true for a family that has no face loaded yet.)
function loadedFont(family, fallback) {
  try {
    for (const face of document.fonts) {
      if (face.family.replace(/["']/g, '') === family && face.status === 'loaded') return `"${family}", ${fallback}`;
    }
  } catch { /* no FontFaceSet iteration */ }
  return fallback;
}

function readColors(el, mono) {
  const s = getComputedStyle(el);
  const v = (name) => s.getPropertyValue(name).trim();
  return {
    paper: v('--bg'),
    fg: v('--text'),
    muted: v('--muted'),
    ink: v('--pour-ink'),
    meniscus: v('--pour-meniscus'),
    mono,
  };
}

export default function PourTide() {
  const { isDark } = useTheme();
  const canvasRef = useRef(null);
  const tideRef = useRef(null);
  const monoRef = useRef(SYSTEM_MONO);
  const [allowed, setAllowed] = useState(tideAllowed);

  // Engine lifetime: start (with or without the preloader), wire inputs, tear down.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const home = document.querySelector('.portfolio-home');
    const still = () => {
      if (home) home.dataset.pour = 'still';
      pourStore.set({ live: false, intro: 'done' });
    };
    if (!allowed || !canvas) {
      still();
      return undefined;
    }

    const touch = window.matchMedia('(pointer: coarse)').matches;
    const timers = [];
    let introTimer = 0;
    let layoutFrame = 0;
    let tide;

    // Where the printed text is (the bands the tide must not rest on). Layout changes only.
    const roots = () => [document.getElementById('main'), document.querySelector('.site-footer')];
    const measureText = () => tide?.setBands(measureBands(roots()));

    const hurry = () => tide?.hurry(false);
    const hurryEvents = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    const removeHurry = () => hurryEvents.forEach((type) => window.removeEventListener(type, hurry));
    const goStill = () => setAllowed(false); // unmounts the canvas; the cleanup below tears down

    try {
      tide = new Tide(canvas, {
        header: document.querySelector('.spatial-nav'),
        touch,
        onOverBudget: goStill,
        onDrainStart: ({ ms, fromY, toY }) => {
          pourStore.set({ intro: 'draining', drain: { t0: performance.now(), ms, fromY, toY } });
        },
        onIntroDone: () => {
          removeHurry();
          introTimer = window.setTimeout(() => pourStore.set({ intro: 'done' }), BEAT_MS);
          // The opening's items finish rising ~0.7 s later; measure their resting places.
          timers.push(window.setTimeout(measureText, 900));
        },
      });
    } catch {
      // No 2D context (blocked, out of memory): the page simply has no tide.
      setAllowed(false);
      still();
      return undefined;
    }
    tideRef.current = tide;
    home.dataset.pour = 'live';
    tide.setColors(readColors(canvas, monoRef.current));
    tide.measure();
    measureText();
    pourStore.set({ live: true });

    // --- preloader: once per session, honest progress, hard 2.6 s budget --------------
    const now = performance.now();
    const firstPaint = performance.getEntriesByType?.('paint').find((e) => e.name === 'first-paint')?.startTime;
    const budget = BUDGET_MS - (firstPaint != null ? Math.max(0, now - firstPaint) : 0);
    const runPreloader = pourStore.planned && pourStore.get().intro === 'pending' && now < LATE_MOUNT_MS
      && document.visibilityState === 'visible' && budget >= DRAIN_MS + BEAT_MS + MIN_FILL_ROOM_MS;

    if (runPreloader) {
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* storage blocked */ }
      hurryEvents.forEach((type) => window.addEventListener(type, hurry, { passive: true }));

      monoRef.current = loadedFont('IBM Plex Mono', SYSTEM_MONO);
      tide.setColors(readColors(canvas, monoRef.current));
      tide.startPreload({ budgetMs: budget });

      // Real signals (the page itself has already mounted under the canvas: 15%).
      // Fonts move the text, so the bands are measured again before the drain can start.
      document.fonts?.ready.then(() => { measureText(); tide.signal(0.4); });
      if (document.readyState === 'complete') tide.signal(0.45);
      else window.addEventListener('load', () => tide.signal(0.45), { once: true });

      // Failsafe: whatever happens (a throttled or hidden tab), the cover is gone by then.
      timers.push(window.setTimeout(() => tide.hurry(true), budget + 250));
    } else if (pourStore.get().intro !== 'done') {
      pourStore.set({ intro: 'done' });
    }
    if (!runPreloader) document.fonts?.ready.then(measureText);

    // --- inputs -----------------------------------------------------------------------
    const onScroll = () => tide.onScroll();
    const onLayout = () => {
      if (layoutFrame) return;
      layoutFrame = window.requestAnimationFrame(() => {
        layoutFrame = 0;
        tide.measure();
        measureText();
      });
    };
    const onResize = onLayout;
    const onVisible = () => (document.hidden ? tide.sleep() : tide.wake());
    const onShow = (e) => { if (e.persisted) { tide.hurry(true); tide.measure(); } };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVisible);

    // Page height changes (an expanded "More from this role", late fonts) move the level
    // and the text.
    const resize = new ResizeObserver(onLayout);
    resize.observe(canvas);
    resize.observe(home);

    // Motion preferences can change while the page is open.
    const prefs = ['(prefers-reduced-motion: reduce)', '(forced-colors: active)'].map((q) => window.matchMedia(q));
    const onPref = () => { if (prefs.some((m) => m.matches)) goStill(); };
    prefs.forEach((m) => m.addEventListener?.('change', onPref));

    // Note: React StrictMode (dev only) runs this effect twice; the second run finds the intro
    // already marked done by the first cleanup, so `npm run dev` shows no preloader.
    return () => {
      removeHurry();
      timers.forEach(window.clearTimeout);
      window.clearTimeout(introTimer);
      window.cancelAnimationFrame(layoutFrame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVisible);
      prefs.forEach((m) => m.removeEventListener?.('change', onPref));
      resize.disconnect();
      tide.destroy();
      if (tideRef.current === tide) tideRef.current = null;
      pourStore.set({ live: false, intro: 'done' });
    };
  }, [allowed]);

  // Theme switch: same water, new colours. This child effect runs before ThemeProvider's own
  // layout effect sets data-theme, so the read waits a microtask (still before the view
  // transition snapshots the new theme, so the snapshot already has the new tide).
  useLayoutEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled && tideRef.current && canvasRef.current) {
        tideRef.current.setColors(readColors(canvasRef.current, monoRef.current));
      }
    });
    return () => { cancelled = true; };
  }, [isDark]);

  if (!allowed) return null;
  return <canvas ref={canvasRef} className="pour-tide" data-mode="live" aria-hidden="true" role="presentation" />;
}
