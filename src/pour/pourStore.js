import { useSyncExternalStore } from 'react';

// Tiny shared state for the Pour layer: whether the intro (preloader → handoff) is done,
// and whether the live tide is running.

export const SESSION_KEY = 'aj-preloader-pour-drop';
const BOT = /bot|crawl|spider|slurp|lighthouse|headless|prerender|preview|facebookexternalhit|embedly|whatsapp|telegram|skype/i;

const media = (query) => typeof window !== 'undefined' && window.matchMedia?.(query).matches;

// deviceMemory is a real signal (Chromium only). Safari coarsens hardwareConcurrency to stop
// fingerprinting (older releases report 2 cores on any iPhone or small Mac), so a low core count
// alone no longer turns the tide off: only a single core does. A device that truly can't keep
// up is caught by the frame budget in tideEngine.js instead.
export const limitedDevice = () =>
  navigator.deviceMemory <= 3 || navigator.hardwareConcurrency === 1;

// Prototype A: the opening's kinetic machine (src/machine) is the page's motion, with its own
// entrance, so the tide and its preloader rest: the page shows its still ink.
export const TIDE_RESTS = true;

// The live tide needs motion allowed, a real canvas and a device that isn't struggling.
export function tideAllowed() {
  if (typeof window === 'undefined' || TIDE_RESTS) return false;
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
// intro: 'pending' (the drop) -> 'draining' (the handoff) -> 'done'. landed: the flying name has
// reached the header wordmark (the wordmark's first word is held hidden until then).
// instant: the intro was ended at once (Escape, a failsafe), so the page skips its staged rise.
let state = { intro: planned ? 'pending' : 'done', live: false, drain: null, landed: !planned, instant: false };

const inverseEIOs = (v) => (v < 0.5 ? Math.sqrt(v / 2) : 1 - Math.sqrt(2 * (1 - v)) / 2);

// When the draining surface passes the middle of an element (ms after the drain started).
// The hero's staggered items use it so each one rises out of the ink as the ink leaves it,
// instead of all waiting for the end. The drain moves on #019's quadratic ease-in-out.
export function surfacePassesAt(el, drain) {
  if (!el || !drain) return 0;
  const r = el.getBoundingClientRect();
  const v = (r.top + r.height * 0.5 - drain.fromY) / (drain.toY - drain.fromY);
  return Math.max(0, Math.min(1, inverseEIOs(Math.max(0, Math.min(1, v))))) * drain.ms;
}
const listeners = new Set();

export const pourStore = {
  planned,
  engine: null,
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
