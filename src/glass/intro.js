// Motion Prompt #089 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#089
//
// Whether the liquid-glass preloader plays, and which beat of it we are in. #089 "Preloader"
// counts to 100% and lifts its screen away; here the "screen" is a single glass droplet that
// rises into the header (the timeline itself lives in liquidHeader.js).
//
// Phases: 'off' (no preloader) · 'drop' (counting) · 'rise' (flowing up into the header) ·
// 'settle' (arrived, shape settling; the hero reveal starts on this beat) · 'done'.

import { useSyncExternalStore } from 'react';

export const PRELOADER_KEY = 'aj-preloader-liquid-glass';

const BOT = /bot|crawl|spider|slurp|lighthouse|headless|prerender|preview|facebookexternalhit|embedly|quora|whatsapp|telegram/i;

function shouldPlay() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return false;
    if (window.location.hash) return false;
    if (document.prerendering || document.visibilityState === 'prerender') return false;
    if (BOT.test(navigator.userAgent)) return false;
    const path = window.location.pathname.replace(/\/(index\.html)?$/, '') || '/';
    if (path !== '/') return false;
    const navigation = performance.getEntriesByType?.('navigation')?.[0];
    if (navigation?.type === 'back_forward') return false;
    if (window.sessionStorage.getItem(PRELOADER_KEY)) return false;
    // Marked as seen when it starts, so a reload mid-intro does not replay it.
    window.sessionStorage.setItem(PRELOADER_KEY, '1');
    return true;
  } catch {
    // Storage blocked: we could not remember having shown it, so do not show it at all.
    return false;
  }
}

let phase = shouldPlay() ? 'drop' : 'off';
const listeners = new Set();

export const getIntroPhase = () => phase;

export function setIntroPhase(next) {
  if (next === phase || phase === 'off' || phase === 'done') return;
  phase = next;
  listeners.forEach((listener) => listener());
}

export function subscribeIntro(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

if (typeof window !== 'undefined') {
  // A page restored from the back/forward cache never replays the intro.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && phase !== 'off') setIntroPhase('done');
  });
}

export const useIntroPhase = () => useSyncExternalStore(subscribeIntro, getIntroPhase, getIntroPhase);

// The hero's staggered reveal starts on the 'settle' beat: right after the droplet arrives.
export const revealReady = (current) => current === 'off' || current === 'settle' || current === 'done';
