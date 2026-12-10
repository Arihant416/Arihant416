import { useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import Tide, { DRAIN_MS } from './tideEngine';
import { SESSION_KEY, limitedDevice, pourStore, tideAllowed } from './pourStore';
import causticsUrl from './tide-caustics.webp';
import './pour.css';

// Owns the one canvas (preloader, then the live tide), its inputs and its lifetime.
// The engine draws; this component only wires it to the page.

// Preloader timing budget (ms). The page must be uncovered and interactive within 1.6 s of
// first paint; the "beat" is the pause between the water settling and the hero's reveal.
const BUDGET_MS = 1600;
const BEAT_MS = 60;
const MIN_FILL_ROOM_MS = 300;
const LATE_MOUNT_MS = 3000; // the visitor already waited on a blank page: don't add a preloader

const SYSTEM_SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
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
    tide: v('--pour-tide'),
    meniscus: v('--pour-meniscus'),
    inkGlint: v('--pour-ink-glint'),
    onInk: v('--pour-on-ink'),
    onInkMuted: v('--pour-on-ink-muted'),
    markUnderBg: v('--pour-mark-under-bg'),
    markUnderFg: v('--pour-mark-under-fg'),
    drop: v('--pour-drop'),
    bubbleNear: v('--pour-bubble-near'),
    bubbleFar: v('--pour-bubble-far'),
    causticAlpha: parseFloat(v('--pour-caustic-alpha')) || 0,
    mono,
  };
}

// The header gauge is written straight to the DOM, never through React (it changes per frame).
function writeGauge(pct) {
  pourStore.fill = pct;
  const g = pourStore.gauge;
  if (!g?.root || !g.value) return;
  g.value.textContent = `${String(pct).padStart(3, '0')}%`;
  g.root.style.setProperty('--pour-fill', (pct / 100).toFixed(2));
}
pourStore.writeGauge = () => writeGauge(pourStore.fill ?? 6);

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
      pourStore.set({ live: false, intro: 'done', tilt: 'none' });
    };
    if (!allowed || !canvas) {
      still();
      return undefined;
    }

    const touch = window.matchMedia('(pointer: coarse)').matches;
    const capable = !limitedDevice() && (navigator.hardwareConcurrency || 4) >= 4;
    const timers = [];
    let introTimer = 0;
    let tide;

    const hurry = () => tide?.hurry(false);
    const hurryEvents = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    const removeHurry = () => hurryEvents.forEach((type) => window.removeEventListener(type, hurry));
    const goStill = () => setAllowed(false); // unmounts the canvas; the cleanup below tears down

    try {
      tide = new Tide(canvas, {
        header: document.querySelector('.spatial-nav'),
        touch,
        capable,
        onFill: writeGauge,
        onOverBudget: goStill,
        onIntroDone: () => {
          removeHurry();
          introTimer = window.setTimeout(() => pourStore.set({ intro: 'done' }), BEAT_MS);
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
    pourStore.set({ live: true });

    // --- preloader: once per session, honest progress, hard 1.6 s budget --------------
    const now = performance.now();
    const firstPaint = performance.getEntriesByType?.('paint').find((e) => e.name === 'first-paint')?.startTime;
    const budget = BUDGET_MS - (firstPaint != null ? Math.max(0, now - firstPaint) : 0);
    const runPreloader = pourStore.planned && pourStore.get().intro === 'pending' && now < LATE_MOUNT_MS
      && document.visibilityState === 'visible' && budget >= DRAIN_MS + BEAT_MS + MIN_FILL_ROOM_MS;

    // The noise texture is the one asset this layer adds; its decode is one of the signals.
    const img = new Image();
    img.decoding = 'async';
    img.src = causticsUrl;
    const textureDone = img.decode().then(() => tide.setTexture(img)).catch(() => {});

    if (runPreloader) {
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* storage blocked */ }
      hurryEvents.forEach((type) => window.addEventListener(type, hurry, { passive: true }));

      monoRef.current = loadedFont('IBM Plex Mono', SYSTEM_MONO);
      tide.setColors(readColors(canvas, monoRef.current));
      tide.startPreload({ budgetMs: budget, font: loadedFont('Bricolage Grotesque', SYSTEM_SANS) });

      // Real signals (the page itself has already mounted under the canvas: 15%).
      document.fonts?.ready.then(() => tide.signal(0.35));
      textureDone.then(() => tide.signal(0.15));
      if (document.readyState === 'complete') tide.signal(0.35);
      else window.addEventListener('load', () => tide.signal(0.35), { once: true });

      // Failsafe: whatever happens (a throttled or hidden tab), the cover is gone by then.
      timers.push(window.setTimeout(() => tide.hurry(true), budget + 250));
    } else if (pourStore.get().intro !== 'done') {
      pourStore.set({ intro: 'done' });
    }

    // --- inputs -----------------------------------------------------------------------
    const onScroll = () => tide.onScroll();
    const onPointer = (e) => tide.onPointer(e);
    const onLeave = () => tide.onPointerLeave();
    const onResize = () => tide.measure();
    const onVisible = () => (document.hidden ? tide.sleep() : tide.wake());
    const onShow = (e) => { if (e.persisted) { tide.hurry(true); tide.measure(); } };
    const onOrientation = (e) => tide.onOrientation(e);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('resize', onResize);
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVisible);

    // Page height changes (an expanded "More from this role", late fonts) move the level.
    const resize = new ResizeObserver(() => tide.measure());
    resize.observe(canvas);
    resize.observe(home);

    // Tilt on phones: listen straight away (most browsers just send the events); only if
    // nothing arrives and the browser has a permission prompt (iOS Safari, and Chromium builds
    // that gate sensors) does the gauge turn into a Tilt button, because only a tap may ask.
    // Never offered where the permissions policy blocks the sensors.
    const policy = document.permissionsPolicy || document.featurePolicy;
    const sensorsAllowed = !policy?.allowsFeature || (policy.allowsFeature('gyroscope') && policy.allowsFeature('accelerometer'));
    const Orientation = window.DeviceOrientationEvent;
    const listening = touch && sensorsAllowed && !!Orientation;
    if (listening) {
      window.addEventListener('deviceorientation', onOrientation);
      if (typeof Orientation.requestPermission === 'function') {
        timers.push(window.setTimeout(() => { if (!tide.gyro) pourStore.set({ tilt: 'ask' }); }, 1000));
        pourStore.requestTilt = () => {
          Orientation.requestPermission()
            .then((answer) => {
              if (answer !== 'granted') { pourStore.set({ tilt: 'none' }); return; }
              pourStore.set({ tilt: 'on' });
              // Granted but silent (Motion & Orientation off in Settings): stop offering it.
              timers.push(window.setTimeout(() => { if (!tide.gyro) pourStore.set({ tilt: 'none' }); }, 1500));
            })
            .catch(() => pourStore.set({ tilt: 'none' }));
        };
      }
    }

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
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVisible);
      if (listening) window.removeEventListener('deviceorientation', onOrientation);
      prefs.forEach((m) => m.removeEventListener?.('change', onPref));
      resize.disconnect();
      tide.destroy();
      if (tideRef.current === tide) tideRef.current = null;
      pourStore.requestTilt = null;
      pourStore.set({ live: false, intro: 'done', tilt: 'none' });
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
