import { useSyncExternalStore } from 'react';

// Tiny shared state for the Pour layer: whether the intro (preloader → handoff) is done,
// whether the live tide is running, and whether the phone can be asked for tilt.
// The FILL readout is written straight to the DOM by the tide, never through React.

export const SESSION_KEY = 'aj-preloader-pour-scroll';
const BOT = /bot|crawl|spider|slurp|lighthouse|headless|prerender|preview|facebookexternalhit|embedly|whatsapp|telegram|skype/i;

const media = (query) => typeof window !== 'undefined' && window.matchMedia?.(query).matches;

export const limitedDevice = () =>
  navigator.deviceMemory <= 3 || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);

// The live tide needs motion allowed, a real canvas and a device that isn't struggling.
export function tideAllowed() {
  if (typeof window === 'undefined') return false;
  if (media('(prefers-reduced-motion: reduce)') || media('(forced-colors: active)')) return false;
  if (navigator.connection?.saveData || limitedDevice() || !window.ResizeObserver) return false;
  return typeof CanvasRenderingContext2D !== 'undefined' && 'roundRect' in CanvasRenderingContext2D.prototype;
}

// Decided once, before the first render, so the hero and header know whether to hold.
function decidePreloader() {
  if (!tideAllowed()) return false;
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return false;
  } catch {
    return false; // storage blocked: we couldn't keep it to once per session
  }
  const path = window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';
  if (path !== '/' || window.location.hash) return false;
  if (document.prerendering || BOT.test(navigator.userAgent)) return false;
  if (window.innerHeight < 480) return false; // a landscape phone: too short a glass
  return true;
}

const planned = decidePreloader();
let state = { intro: planned ? 'pending' : 'done', live: false, tilt: 'none' };
const listeners = new Set();

export const pourStore = {
  planned,
  engine: null,
  gauge: null, // { root, value } DOM nodes of the header readout
  get: () => state,
  set(patch) {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn());
  },
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export const usePour = () => useSyncExternalStore(pourStore.subscribe, pourStore.get, pourStore.get);
