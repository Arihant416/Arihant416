// Runs the silk: the curtain → banner lift, the live banner, input, tilt and the guards.
//
// Motion Prompt #121 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#121
// Anticipation drives the lift: the curtain first backs off 44 px against its direction of
// travel (quadratic ease-in-out), bellying out, then launches into the hero banner in 0.43 s
// with backOut (s = 1.1), gathers into pleats over the first 60 % of the move (half sine), and
// lands with #121's wobble, 0.13 * e^(-7t) * sin(17t), width and height in opposite directions.
// The swing after landing is #122's follow-through (see engine.js).

import { createSilk } from './engine';
import { paintDesign, designMetrics } from './design';
import { clothFonts, loadFonts, loadWeave } from './assets';
import { intro, subscribe, markGLReady, finishIntro, forceCssCurtain, WIND_MS, LAUNCH_MS } from './intro';

// Slot geometry, mirrored in silk.css (.silk-cloth, .silk-rail).
export const SIDE = 22;      // cloth inset from the slot's sides (the rod shows past it)
export const CLOTH_TOP = 6;  // cloth top inside the slot; the rod sits 4 px lower, in the pocket

const BACK_OFF = 44;          // #121 wind-up distance
const BILLOW = 26;            // the curtain bellies toward you while it winds up
const PLEAT = 9;              // pleat depth at the peak of the launch
const CURTAIN_TOP = -12;      // the curtain's rod pocket sits just above the viewport
const IDLE_SLEEP = 16000;     // stop the loop after this long without input, once still
const DESIGN_FADE = 240;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const P = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const eIOs = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2); // #121 wind-up
const backOut = (x, s) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;  // #121 launch
const smooth = (x) => x * x * (3 - 2 * x);

function parseColor(value, fallback) {
  const v = (value || '').trim();
  let m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
  }
  m = v.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [parts[0] / 255, parts[1] / 255, parts[2] / 255, parts.length > 3 ? parts[3] : 1];
  }
  return fallback;
}

// The overlay canvas and the DOM curtain must cover exactly the same box.
const viewW = () => document.documentElement.clientWidth || window.innerWidth;
const viewH = () => window.innerHeight;

const gyroAllowed = () => {
  const policy = document.permissionsPolicy || document.featurePolicy;
  if (!policy || !policy.allowsFeature) return true;
  try {
    return policy.allowsFeature('gyroscope') || policy.allowsFeature('accelerometer');
  } catch {
    return false;
  }
};

export function createController(slot, { onMode, onTiltAsk, intro: useIntro }) {
  const coarse = window.matchMedia('(pointer: coarse)');
  const canvas = document.createElement('canvas');
  canvas.className = 'silk-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');

  const layoutFor = () => {
    const r = slot.getBoundingClientRect();
    const w = Math.max(40, r.width - SIDE * 2);
    const h = Math.max(40, r.height - CLOTH_TOP);
    const portrait = h > w * 0.9;
    return { rect: r, w, h, portrait, cols: portrait ? 16 : 14, rows: portrait ? 20 : 8 };
  };

  let layout = layoutFor();
  const engine = createSilk(canvas, { cols: layout.cols, rows: layout.rows });
  if (!engine) {
    forceCssCurtain();
    onMode('static');
    return { destroy() {}, setTheme() {}, requestTilt() {}, failed: true };
  }

  const dpr = () => Math.min(2, window.devicePixelRatio || 1);
  const design = document.createElement('canvas');
  let group = null;          // the text group's box in design px
  let fontsReady = false;
  let designShownAt = 0;
  let mode = 'idle';         // 'overlay' (curtain + lift) | 'docked'
  let raf = 0;
  let last = 0;
  let destroyed = false;
  let inView = true;
  let landedAt = 0;
  let lastInput = performance.now();
  let samples = 0;
  let slow = 0;
  let margins = { l: 0, r: 0, t: 36, b: 90 };
  let curtainFrom = null;    // the curtain pose frozen at lift time
  const sp = { x: 0, y: 0, tx: 0, ty: 0, gyro: false, b0: null, hold: false, lastIn: 0 };

  // ----- palette, from the CSS custom properties (one source for static and live) ---------
  function readPalette() {
    const cs = getComputedStyle(slot);
    const get = (name) => cs.getPropertyValue(name);
    const p = engine.palette;
    p.dye = parseColor(get('--silk-dye'), [0.5, 0.16, 0.2, 1]).slice(0, 3);
    p.ink = parseColor(get('--silk-ink'), [0.97, 0.93, 0.88, 1]).slice(0, 3);
    p.shadow = parseColor(get('--silk-shadow'), [0.36, 0.19, 0.12, 0.24]);
    p.brass = ['--silk-brass-lo', '--silk-brass-mid', '--silk-brass-hi'].map((name, i) => (
      parseColor(get(name), [[0.42, 0.3, 0.13, 1], [0.78, 0.62, 0.34, 1], [0.96, 0.88, 0.66, 1]][i]).slice(0, 3)
    ));
    p.side = Number(get('--silk-light-side')) || 1;
    p.sheen = Number(get('--silk-sheen')) || 1;
    const l = [0.55 * p.side, -0.45, 0.7];
    const len = Math.hypot(...l);
    p.light = l.map((v) => v / len);
  }

  function paint() {
    const fonts = clothFonts();
    group = paintDesign(design, layout.w, layout.h, dpr(), fonts);
    engine.setDesign(design);
  }

  // ----- poses -----------------------------------------------------------------------------
  // Banner pose in the coordinates of the current mode: viewport while overlaid, slot-local
  // once docked (so scrolling or reflow never touches the simulation).
  function bannerPose(local) {
    const r = local ? { left: 0, top: 0 } : slot.getBoundingClientRect();
    return { x0: r.left + SIDE, top: r.top + CLOTH_TOP, w: layout.w, h: layout.h };
  }

  function curtainPose() {
    return { x0: 0, top: CURTAIN_TOP, w: viewW(), h: viewH() - CURTAIN_TOP };
  }

  // Where the label sits on the curtain: the text group centred, the name's last baseline
  // just under the middle. SilkCurtain places the progress UI from the same numbers.
  function curtainDesignOffset() {
    const vw = viewW();
    const vh = viewH();
    const m = designMetrics(layout.w, layout.h);
    const g = group || { left: m.pad, right: m.pad + layout.w * 0.6, lastBase: m.lastBase };
    const baseY = Math.round(vh * 0.5 + m.nameSize * 0.35);
    return { x: Math.round(vw / 2 - (g.left + g.right) / 2), y: baseY - g.lastBase - CURTAIN_TOP };
  }

  function applyPose(p, offset) {
    Object.assign(engine.pose, { x0: p.x0, top: p.top, w: p.w, h: p.h });
    engine.look.design.x = p.x0 + (offset ? offset.x : 0);
    engine.look.design.y = p.top + (offset ? offset.y : 0);
    engine.look.design.w = layout.w;
    engine.look.design.h = layout.h;
  }

  // ----- canvas placement --------------------------------------------------------------
  function toOverlay() {
    mode = 'overlay';
    canvas.classList.add('silk-canvas--overlay');
    canvas.classList.remove('silk-canvas--docked');
    canvas.style.left = '0px';
    canvas.style.top = '0px';
    sizeOverlay();
    document.body.appendChild(canvas);
    engine.look.weaveOrigin = [0, 0];
  }

  function sizeOverlay() {
    const w = viewW();
    const h = viewH();
    if (canvas.style.width !== `${w}px`) canvas.style.width = `${w}px`;
    if (canvas.style.height !== `${h}px`) canvas.style.height = `${h}px`;
    engine.setView(0, 0, w, h, dpr());
  }

  function measureMargins() {
    const r = slot.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const side = coarse.matches ? 40 : 72;
    margins = {
      l: Math.round(clamp(r.left, 0, side)),
      r: Math.round(clamp(vw - r.right, 0, side)),
      t: 36,
      b: coarse.matches ? 56 : 90,
    };
    return r;
  }

  function toDocked() {
    const fromOverlay = mode === 'overlay';
    const r = measureMargins();
    mode = 'docked';
    const W = r.width + margins.l + margins.r;
    const H = r.height + margins.t + margins.b;
    canvas.classList.remove('silk-canvas--overlay');
    canvas.classList.add('silk-canvas--docked');
    canvas.style.left = `${-margins.l}px`;
    canvas.style.top = `${-margins.t}px`;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    slot.querySelector('.silk-stage').appendChild(canvas);
    // Viewport → slot-local: shift the motion history with it, so nothing is flung.
    if (fromOverlay) engine.shift(-r.left, -r.top);
    engine.setView(-margins.l, -margins.t, W, H, dpr());
    applyPose(bannerPose(true));
  }

  // ----- the frame -------------------------------------------------------------------------
  function spStep() {
    const now = performance.now();
    if (!sp.gyro && !sp.hold && now - sp.lastIn > 2500) {
      const t = now / 1000; // prototype idle drift: 14 s and 19 s cycles, low amplitude
      sp.tx = Math.sin(t * 0.45) * 0.4;
      sp.ty = Math.cos(t * 0.33) * 0.28;
    }
    sp.x += (sp.tx - sp.x) * 0.06;
    sp.y += (sp.ty - sp.y) * 0.06;
  }

  function liveLook(now) {
    const look = engine.look;
    look.fold = 1;
    look.trim = 1;
    look.designAlpha = 1;
    look.rail = true;
    const side = engine.palette.side;
    look.shadow.alpha = 1;
    look.shadow.dx = -14 * side - sp.x * 12;
    look.shadow.dy = 22 - sp.y * 8;
    look.shadow.spread = 0.02;
    look.shadow.feather = 18;
    // Gravity follows the phone: real tilt when granted, else a very slow drift.
    engine.pose.tilt = coarse.matches ? sp.x * (sp.gyro ? 0.3 : 0.1) : 0;
    const since = (now - landedAt) / 1000;
    engine.pose.wobble = landedAt && since < 0.9 ? 0.13 * Math.exp(-7 * since) * Math.sin(17 * since) : 0;
    engine.pose.pleat = 0;
    engine.pose.billow = 0;
  }

  function overlayFrame(now) {
    const look = engine.look;
    if (intro.phase === 'curtain' || !curtainFrom) {
      // Flat, still curtain under the progress UI. The label weaves in once its fonts are in.
      const c = curtainPose();
      sizeOverlay();
      applyPose(c, curtainDesignOffset());
      look.fold = 0;
      look.trim = 0;
      look.rail = false;
      look.shadow.alpha = 0;
      look.designAlpha = designShownAt ? smooth(P(now - designShownAt, 0, DESIGN_FADE)) : 0;
      Object.assign(engine.pose, { tilt: 0, pleat: 0, billow: 0, wobble: 0 });
      return;
    }
    const t = now - intro.liftAt;
    const wind = eIOs(P(t, 0, WIND_MS));
    const p = P(t, WIND_MS, WIND_MS + LAUNCH_MS);
    const go = p > 0 ? backOut(p, 1.1) : 0;
    const b = bannerPose(false);
    const c = curtainFrom.pose;
    const o = curtainFrom.offset;
    // #121's overshoot goes on the travel only: on a phone the cloth shrinks ~6x, and the
    // same 4.5 % overshoot on its size would squash the print by a quarter.
    const size = Math.min(go, 1);
    const pose = {
      x0: lerp(c.x0, b.x0, go) + (lerp(c.w, b.w, go) - lerp(c.w, b.w, size)) / 2,
      top: lerp(c.top + BACK_OFF * wind, b.top, go),
      w: lerp(c.w, b.w, size),
      h: lerp(c.h, b.h, size),
    };
    applyPose(pose, { x: lerp(o.x, 0, go), y: lerp(o.y, 0, go) });
    engine.pose.billow = BILLOW * wind * (1 - smooth(P(p, 0, 0.6)));
    engine.pose.pleat = p > 0 && p < 0.6 ? PLEAT * Math.sin((Math.PI * p) / 0.6) : 0;
    engine.pose.tilt = 0;
    engine.pose.wobble = 0;
    look.designAlpha = 1;
    look.fold = smooth(p);
    look.trim = smooth(p);
    look.rail = true;
    const side = engine.palette.side;
    look.shadow.alpha = smooth(p);
    look.shadow.dx = -14 * side * (2 - p);
    look.shadow.dy = 22 * (2 - p);
    look.shadow.spread = 0.02 + 0.04 * (1 - p);
    look.shadow.feather = 18 + 22 * (1 - p);
    if (t >= WIND_MS + LAUNCH_MS) {
      // Landing: the canvas moves into the hero in the same frame it is drawn.
      toDocked();
      landedAt = now;
      liveLook(now);
      onMode('live');
      finishIntro();
    }
  }

  function frame(time) {
    raf = 0;
    if (destroyed) return;
    const now = performance.now();
    const dt = clamp(last ? (time - last) / 1000 : 1 / 60, 1 / 144, 1 / 30);
    const elapsed = last ? time - last : 0;
    last = time;

    if (mode === 'overlay') overlayFrame(now);
    else {
      spStep();
      liveLook(now);
    }
    const motion = engine.step(dt);
    engine.draw();

    if (mode === 'docked') {
      // Over budget (a phone that cannot keep up): fall back to the pre-rendered still.
      if (!document.hidden && elapsed > 0 && elapsed < 90) {
        samples += 1;
        if (elapsed > 24) slow += 1;
        if (samples === 20) {
          if (slow >= 14) {
            fallBack();
            return;
          }
          samples = 0;
          slow = 0;
        }
      }
      const idle = now - lastInput > IDLE_SLEEP;
      if (!inView || document.hidden || (idle && motion < 0.02 && !landedSettling(now))) {
        last = 0;
        return; // asleep until input, visibility or view brings it back
      }
    }
    raf = requestAnimationFrame(frame);
  }

  const landedSettling = (now) => landedAt && now - landedAt < 1500;

  function wake() {
    lastInput = performance.now();
    if (!raf && !destroyed && (mode === 'overlay' || (inView && !document.hidden))) {
      raf = requestAnimationFrame(frame);
    }
  }

  function fallBack() {
    cancelAnimationFrame(raf);
    raf = 0;
    onMode('static');
    destroy();
  }

  // ----- input (docked) ----------------------------------------------------------------------
  const local = (e) => {
    const r = slot.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  function onPointerDown(e) {
    if (mode !== 'docked') return;
    const [x, y] = local(e);
    const touch = e.pointerType === 'touch';
    const q = engine.pick(x, y, touch ? 90 : 70);
    if (q < 0) return;
    engine.grab.index = q;
    engine.grab.x = x;
    engine.grab.y = y;
    engine.grab.z = 14;
    slot.classList.add('is-grabbing');
    if (!touch) {
      try { slot.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    wake();
  }

  function onPointerMove(e) {
    if (mode !== 'docked') return;
    const [x, y] = local(e);
    const h = engine.hover;
    if (e.pointerType !== 'touch') {
      if (h.in) { h.vx = x - h.x; h.vy = y - h.y; }
      h.x = x;
      h.y = y;
      h.in = true;
    }
    const g = engine.grab;
    if (g.index >= 0) {
      // Pull, but keep the silk inside its own margins: never over the copy, never off-page.
      const [rx, ry] = engine.restOf(g.index);
      const reach = coarse.matches ? 36 : 52;
      g.x = rx + clamp(x - rx, -Math.min(reach, Math.max(16, margins.l - 8)), Math.min(reach, Math.max(16, margins.r - 8)));
      g.y = ry + clamp(y - ry, -reach * 0.6, Math.min(reach, Math.max(24, margins.b - 24)));
    }
    wake();
  }

  function release() {
    engine.grab.index = -1;
    slot.classList.remove('is-grabbing');
  }

  function onPointerLeave() {
    engine.hover.in = false;
    sp.hold = false;
    release();
  }

  // Shadow follows the pointer anywhere on the page while the banner is in view (desktop).
  function onWindowPointer(e) {
    if (mode !== 'docked' || !inView || e.pointerType === 'touch' || sp.gyro) return;
    const r = slot.getBoundingClientRect();
    sp.tx = clamp((e.clientX - (r.left + r.width / 2)) / (viewW() / 2), -1, 1);
    sp.ty = clamp((e.clientY - (r.top + r.height / 2)) / (viewH() / 2), -1, 1);
    sp.hold = true;
    sp.lastIn = performance.now();
    wake();
  }

  function onOrientation(e) {
    if (e.gamma == null || e.beta == null) return;
    sp.gyro = true;
    if (sp.b0 == null) sp.b0 = e.beta;
    else sp.b0 += (e.beta - sp.b0) * 0.004;
    const tx = clamp(e.gamma / 25, -1, 1);
    const ty = clamp((e.beta - sp.b0) / 25, -1, 1);
    if (Math.abs(tx - sp.tx) + Math.abs(ty - sp.ty) > 0.02) wake();
    sp.tx = tx;
    sp.ty = ty;
  }

  let listening = false;
  function listenTilt() {
    if (listening) return;
    listening = true;
    window.addEventListener('deviceorientation', onOrientation);
  }

  // Phones only. iOS needs a tap (the Tilt button); elsewhere it starts by itself; never when
  // the permissions policy blocks the sensors (then: touch drag + the slow drift).
  function setupTilt() {
    if (!coarse.matches || !('DeviceOrientationEvent' in window) || !gyroAllowed()) return;
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') onTiltAsk(true);
    else listenTilt();
  }

  async function requestTilt() {
    onTiltAsk(false);
    try {
      const answer = await window.DeviceOrientationEvent.requestPermission();
      if (answer === 'granted') listenTilt();
    } catch { /* stay on drag + drift */ }
  }

  // ----- lifecycle ----------------------------------------------------------------------------
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) wake();
    }, { rootMargin: '80px' })
    : null;

  const resize = new ResizeObserver(() => {
    const next = layoutFor();
    const changed = Math.abs(next.w - layout.w) > 0.5 || Math.abs(next.h - layout.h) > 0.5;
    layout = next;
    if (!changed) return;
    engine.regrid(layout.cols, layout.rows);
    if (fontsReady) paint();
    if (mode === 'docked') {
      toDocked();
      engine.settle();
      wake();
    }
  });

  function onVisibility() {
    if (!document.hidden) wake();
  }

  function onWindowResize() {
    if (mode === 'overlay') wake();
  }

  function startDocked() {
    toDocked();
    engine.settle();
    last = 0;
    wake();
    // Draw one frame synchronously so the crossfade from the still starts on a drawn canvas.
    liveLook(performance.now());
    engine.step(1 / 60);
    engine.draw();
    onMode('live');
    setupTilt();
  }

  let unsubscribe = () => {};

  // Outside the GL lift, the cloth takes over from the still only once its label is printed.
  function maybeDock() {
    if (destroyed || mode === 'docked' || mode === 'overlay' || !group) return;
    if (useIntro && intro.phase !== 'done') return;
    startDocked();
  }

  async function start() {
    readPalette();
    // The weave is not awaited: until it arrives both the DOM cover and the cloth are flat
    // dye (identical), and when it lands both pick it up. Waiting here could cost the GL
    // curtain its take-over on a slow network.
    loadWeave().then((weave) => {
      if (destroyed || !weave) return;
      engine.setWeave(weave);
      wake();
    });

    const overlay = useIntro && intro.phase === 'curtain' && !intro.forceCss;
    if (overlay) {
      toOverlay();
      unsubscribe = subscribe(() => {
        if (intro.phase === 'lift' && intro.mode === 'gl' && !curtainFrom) {
          if (!group || !fontsReady) paint(); // fonts late: print with what we have
          designShownAt = designShownAt || performance.now() - DESIGN_FADE;
          curtainFrom = { pose: curtainPose(), offset: curtainDesignOffset() };
          wake();
        } else if (intro.phase === 'lift' && intro.mode === 'css') {
          // The DOM curtain lifts itself; the cloth waits in the hero for the end.
          canvas.remove();
          mode = 'idle';
        } else if (intro.phase === 'done') {
          maybeDock();
        }
      });
      engine.settle();
      overlayFrame(performance.now());
      engine.step(1 / 60);
      engine.draw();
      if (markGLReady()) wake();
      else {
        canvas.remove(); // too late: the DOM curtain already took over
        mode = 'idle';
      }
    } else if (useIntro && intro.phase !== 'done') {
      // The curtain is lifting without us (no WebGL in time): join once it is done.
      unsubscribe = subscribe(() => {
        if (intro.phase === 'done') maybeDock();
      });
    }

    let timeout;
    await Promise.race([
      loadFonts(),
      new Promise((resolve) => { timeout = window.setTimeout(resolve, 1500); }),
    ]);
    window.clearTimeout(timeout);
    if (destroyed) return;
    fontsReady = true;
    paint();
    if (mode === 'overlay' && !designShownAt) designShownAt = performance.now();
    maybeDock();
    loadFonts().then(() => {
      // Late webfonts (after the timeout): reprint once they arrive.
      if (!destroyed) { paint(); wake(); }
    });
  }

  slot.addEventListener('pointerdown', onPointerDown);
  slot.addEventListener('pointermove', onPointerMove);
  slot.addEventListener('pointerup', release);
  slot.addEventListener('pointercancel', release);
  slot.addEventListener('pointerleave', onPointerLeave);
  window.addEventListener('pointermove', onWindowPointer, { passive: true });
  window.addEventListener('resize', onWindowResize);
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallBack(); });
  io?.observe(slot);
  resize.observe(slot);
  start();

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(raf);
    unsubscribe();
    io?.disconnect();
    resize.disconnect();
    slot.removeEventListener('pointerdown', onPointerDown);
    slot.removeEventListener('pointermove', onPointerMove);
    slot.removeEventListener('pointerup', release);
    slot.removeEventListener('pointercancel', release);
    slot.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('pointermove', onWindowPointer);
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('deviceorientation', onOrientation);
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.remove();
    engine.destroy();
    // A curtain still waiting on us must not hang: finish it.
    if (intro.phase !== 'done' && intro.mode === 'gl') finishIntro();
  }

  return {
    destroy,
    requestTilt,
    setTheme() {
      readPalette();
      wake();
    },
    failed: false,
  };
}
