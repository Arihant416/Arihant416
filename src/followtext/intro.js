import { useSyncExternalStore } from 'react';

// Decides once, before the first render, whether this visit gets the split-flap
// preloader, and broadcasts the intro phase so the hero can hold its reveal until the
// board hands its letters over.
//
// Phases: 'none'     no preloader: the hero reveals at once, as on main
//         'board'    the board is flipping; the hero's reveal is held
//         'handoff'  the board's letters are flying into the eyebrow and the curtain is
//                    lifting; the hero's own staggered reveal runs from this moment
//         'done'     the letters have landed: the eyebrow is the real text again
export const PRELOADER_KEY = 'aj-preloader-follow-text';

// Timeline (ms after the first painted frame). After the handoff the hero's reveal needs
// 830 ms (its last item starts at +230 ms and runs 600 ms) plus a frame or two for
// React/Framer to start it, so handing off by 640 ms keeps the whole hero revealed and
// interactive by about 1.52 s (measured), inside the 1.6 s budget. The board stays on
// screen while it leaves, so it is visible for about 870 ms in all.
export const TIMING = {
  minShow: 620, // the board is never handed off earlier
  handoffCap: 640, // ...and always by now, even if fonts/load are still pending
  hardStop: 1600, // safety net: everything is torn down by now, whatever happened
};

// When the intro runs, the eyebrow is built by the flight, so the hero's stagger loses
// the eyebrow's 50 ms slot: lede, proof/map and buttons keep their spacing (70/80 ms).
export const INTRO_REVEAL_SHIFT = 0.05;

// Crawlers, link unfurlers and audit tools see the composed page directly.
const NOT_A_PERSON = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|prerender|facebookexternalhit|embedly|whatsapp\//i;

function shouldShowPreloader() {
  if (typeof window === 'undefined') return false;
  try {
    const path = window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';
    if (path !== '/') return false;
    if (window.location.hash) return false;
    if (document.prerendering) return false;
    // Opened in a background tab: rAF is paused, so it could only ever be skipped.
    if (document.visibilityState === 'hidden') return false;
    if (navigator.webdriver) return false;
    if (NOT_A_PERSON.test(navigator.userAgent)) return false;
    if (navigator.connection?.saveData) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return false;
    if (window.scrollY > 0) return false;
    if (window.sessionStorage.getItem(PRELOADER_KEY)) return false;
    window.sessionStorage.setItem(PRELOADER_KEY, '1');
    return true;
  } catch {
    // Storage blocked: we cannot promise "once per session", so never show it.
    return false;
  }
}

const show = shouldShowPreloader();
let phase = show ? 'board' : 'none';
const listeners = new Set();

export const intro = {
  preloader: show,
  get: () => phase,
  set(next) {
    if (next === phase) return;
    phase = next;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export const useIntroPhase = () => useSyncExternalStore(intro.subscribe, intro.get, intro.get);

// The hero's staggered reveal is held only while the board is up.
export const heroHeld = (current) => current === 'board';

// The eyebrow is hidden while its letters are on the board or in the air.
export const eyebrowHidden = (current) => current === 'board' || current === 'handoff';
