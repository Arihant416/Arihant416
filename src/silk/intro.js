// Preloader decision, honest progress and the curtain → banner timeline.
//
// One small store shared by the curtain (SilkCurtain) and the banner (SilkBanner), so the
// curtain never has to know about WebGL and the banner never has to know about loading.
//
// Phases:  'curtain' (covering, progress counting) → 'lift' (anticipation + launch) → 'done'.
// When the preloader is not wanted the store starts at 'done' and nothing below runs.

const STORAGE_KEY = 'aj-preloader-silk-hero';

// Timeline constants (ms). Documented in the PR's handoff table.
export const MIN_ON_SCREEN = 700;  // the curtain never flashes by faster than this
export const LIFT_CAP = 860;       // the lift starts by here even if signals lag…
export const WIND_MS = 280;        // Motion Prompt #121 wind-up (compressed, see PR)
export const LAUNCH_MS = 430;      // Motion Prompt #121 launch: 0.43 s, backOut(1.1)
export const LOADER_FADE_MS = 160; // progress UI leaves during the wind-up
// …so the page is uncovered and interactive by LIFT_CAP + WIND_MS + LAUNCH_MS = 1570 ms.

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|prerender|facebookexternalhit|embedly|quora link|whatsapp|telegram/i;

function decide() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (window.location.hash) return false;
    if (document.prerendering) return false;
    if (BOT.test(navigator.userAgent || '')) return false;
    const nav = performance.getEntriesByType?.('navigation')?.[0];
    if (nav && nav.type === 'back_forward') return false;
    if (window.sessionStorage.getItem(STORAGE_KEY)) return false;
    window.sessionStorage.setItem(STORAGE_KEY, '1');
    return true;
  } catch {
    // Storage blocked: we cannot remember "once per session", so do not show it at all.
    return false;
  }
}

const listeners = new Set();
const state = {
  wanted: null,
  phase: 'done',
  t0: 0,          // first paint of the curtain (performance.now())
  liftAt: 0,      // when the anticipation starts
  mode: null,     // 'gl' (the cloth itself lifts) or 'css' (DOM curtain fallback)
  glReady: false, // the WebGL cloth has drawn the curtain once
  forceCss: false, // WebGL was not ready in time: the DOM curtain shows the name and lifts itself
  progress: 0,    // 0..1, real signals only
  signals: [],
  timer: 0,
};

const emit = () => listeners.forEach((fn) => fn());

export function introWanted() {
  if (state.wanted === null) {
    state.wanted = decide();
    state.phase = state.wanted ? 'curtain' : 'done';
  }
  return state.wanted;
}

export const getPhase = () => {
  introWanted();
  return state.phase;
};

export const intro = state;

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function setPhase(phase) {
  if (state.phase === phase) return;
  state.phase = phase;
  emit();
}

function recompute() {
  const total = state.signals.reduce((sum, s) => sum + s.weight, 0) || 1;
  const done = state.signals.reduce((sum, s) => sum + (s.done ? s.weight : 0), 0);
  state.progress = done / total;
  if (state.phase === 'curtain' && state.progress >= 1) scheduleLift();
}

// Register a real loading signal (fonts, asset decode, window load). Rejections count as
// done: a failed font must not hold the page hostage.
export function track(promise, weight, name) {
  if (state.phase !== 'curtain') return;
  const signal = { weight, done: false, name };
  state.signals.push(signal);
  const finish = () => {
    signal.done = true;
    recompute();
  };
  Promise.resolve(promise).then(finish, finish);
  recompute();
}

function scheduleLift() {
  if (state.phase !== 'curtain') return;
  const now = performance.now();
  const at = Math.max(state.t0 + MIN_ON_SCREEN, now);
  window.clearTimeout(state.timer);
  state.timer = window.setTimeout(startLift, Math.max(0, at - now));
}

function startLift() {
  if (state.phase !== 'curtain') return;
  window.clearTimeout(state.timer);
  state.liftAt = performance.now();
  state.mode = state.glReady && !state.forceCss ? 'gl' : 'css';
  setPhase('lift');
}

// Called by the curtain on its first painted frame.
export function beginCurtain({ fonts, weave }) {
  if (state.phase !== 'curtain' || state.t0) return;
  state.t0 = performance.now();
  track(fonts, 0.35, 'fonts');
  track(weave, 0.25, 'weave');
  track(
    document.readyState === 'complete'
      ? null
      : new Promise((resolve) => window.addEventListener('load', resolve, { once: true })),
    0.4,
    'load',
  );
  // Hard cap: the lift starts by LIFT_CAP whatever the signals say.
  window.setTimeout(startLift, LIFT_CAP);
  // Restored from the back/forward cache mid-curtain: never replay it, just finish.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) finishIntro();
  });
}

export function markGLReady() {
  if (state.forceCss || state.phase !== 'curtain') return false;
  state.glReady = true;
  emit();
  return true;
}

// The curtain gave up waiting for WebGL (or it failed): it shows the DOM label and lifts itself.
export function forceCssCurtain() {
  if (state.glReady || state.phase !== 'curtain') return;
  state.forceCss = true;
  emit();
}

export function finishIntro() {
  window.clearTimeout(state.timer);
  setPhase('done');
}
