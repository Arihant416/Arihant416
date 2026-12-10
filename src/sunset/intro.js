import { useSyncExternalStore } from 'react';

// Shared state for the sunrise preloader (SunsetDawn), the sky (SunsetSky) and the hero.
//
// `playIntro()` decides ONCE, synchronously, before the first paint, whether this visit gets
// the sunrise. Hero and Header read `useIntroDone()` so their existing staggered reveal waits
// for the handoff instead of playing invisibly under the preloader.

const STORAGE_KEY = 'aj-preloader-sunset-depth';
// Crawlers, audits and prerender/screenshot services (HeadlessChrome) never wait on a preloader.
const BOT = /bot|crawl|spider|slurp|lighthouse|pagespeed|prerender|headless/i;

let decision;
let done = false;
const listeners = new Set();

export function isLimitedDevice() {
  return (
    navigator.deviceMemory <= 3 ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2)
  );
}

function decide() {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';
  if (path !== '/' || window.location.hash) return false;
  if (document.prerendering || document.visibilityState === 'hidden') return false;
  if (BOT.test(navigator.userAgent)) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return false;
  if (navigator.connection?.saveData || isLimitedDevice() || !window.ResizeObserver) return false;
  const navigation = performance.getEntriesByType?.('navigation')?.[0];
  if (navigation?.type === 'back_forward') return false;
  try {
    if (window.sessionStorage.getItem(STORAGE_KEY)) return false;
    window.sessionStorage.setItem(STORAGE_KEY, '1');
  } catch {
    return false;
  }
  return true;
}

/** True when this page load shows the sunrise preloader. Decided once per page load. */
export function playIntro() {
  if (decision === undefined) {
    decision = decide();
    done = !decision;
  }
  return decision;
}

/** Called by the preloader the moment the hero is handed over (or immediately on bail-out). */
export function finishIntro() {
  if (done) return;
  done = true;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const snapshot = () => {
  playIntro();
  return done;
};

/** Hero/Header: `true` once their reveal may start (immediately when there is no preloader). */
export function useIntroDone() {
  return useSyncExternalStore(subscribe, snapshot, () => true);
}

// Where SunsetSky last drew the sun/moon (viewport px). The preloader flies its disc to exactly
// this point, so the two discs are one object. Written by SunsetSky, read by SunsetDawn; plain
// numbers, no DOM reads in either loop.
export const sunAnchor = { x: 0, y: 0, opacity: 1, live: false };
