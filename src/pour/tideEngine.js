// Pour: one canvas that is first the preloader (the screen fills with ink as the page
// really loads) and then, without being swapped for anything, the ink behind the page
// (its level follows how far down the page you are). The live ink is full strength: the
// page's text is colour-encoded and blended with mix-blend-mode: difference (pour.css), so
// it reads normally on paper and inverts where the ink is. Plain Canvas 2D, no React inside.
//
// Kept deliberately plain: flat ink (no caustic texture), a level surface (no pointer or
// gyro tilt), no droplets or bubbles, one wave (no translucent back band, which left a strip
// of half-inverted text along the waterline). The waterline and its slow wave are the whole
// effect.
//
// The level is reading progress and follows the scroll exactly: when you stop scrolling,
// nothing moves but the slow wave. Its curve is eased (progress^2.5), so for most of the page
// the surface stays in the lower part of the screen, where the unread page waits under the
// ink and rises out of it into the reading area; the glass fills over the last screens and
// the contact ends in the ink.
//
// Dark theme: the live ink is a light paper tone, so text really inverts (light on the night
// page, dark under the ink). The preloader's cover is a dark slate instead, and it turns into
// the live ink only in the last part of the drain, when the ink is a band at the foot of the
// screen: no full-screen bright flash at night.
//
// Motion Prompt #089 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#089
//   Preloader: the count runs 0 → 100 on a cubic ease-out, rounded to whole numbers, under a logo.
//   Here the count is small, set beside the header's mark where the name will appear, and the
//   glass fills to its rim under the header rather than over the whole screen.
// Motion Prompt #019 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#019
//   Liquid transition: the handoff. A liquid front moves top → bottom on a quadratic ease-in-out
//   and its edge waves with 13 px and 8 px sines that are strongest midway. Here the front is the
//   ink's own surface draining from full to the live level, its edge sines at half strength.
//   The pack's second layer and drips are not used: with full-strength live ink there is no
//   second colour to pour, and the drips read as pins at this speed.
// Motion Prompt #165 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#165
//   Animated shape divider: the tide's surface, the pack's front wave (two sines running in
//   opposite directions) at 0.7 of its height. The pack's 0.45 back wave is not used.

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const P = (t, a, b) => clamp01((t - a) / (b - a));
const eIOs = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2); // #019: quadratic ease-in-out
const ease = (current, target, dtMs, tauMs) => current + (target - current) * (1 - Math.exp(-dtMs / tauMs));
const rgb = (hex) => { const h = hex.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const mixHex = (a, b, t) => {
  if (t <= 0 || a === b) return a;
  if (t >= 1) return b;
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
};
// The cover turns into the live ink over this stretch of the drain's (eased) progress: by then
// the ink is a band at the foot of the screen, so a light live ink never fills the screen.
const COVER_TO_INK = [0.62, 1];

// --- #165 surface ---------------------------------------------------------------------
// Spec loop is 4.7 s; the house rule for ambient loops is >= 6 s, so it runs at the pack's
// 9.4 s cycle (half speed). Wavelengths and phases are as designed; height is 0.7 (calmer).
const WAVE_CYCLE = 9.4;
const WAVE_K = 0.7;
const front = (x, a) => WAVE_K * (9 * Math.sin((TAU * x) / 300 - a) + 3.5 * Math.sin((TAU * x) / 110 + 2 * a + 0.5));

// --- #019 handoff ---------------------------------------------------------------------
// Spec: a front travels 1.15 s on a quadratic ease-in-out. Here the drain runs the pack's
// 1.15 s at full length (Arihant asked for a slightly slower, smoother handoff than the
// first version's 575 ms); the edge sines are scaled to 0.5 so the surface stays calm.
export const DRAIN_MS = 1150;
const EDGE_K = 0.5;
const edge019 = (x, u, set) => 13 * Math.sin(x * 0.021 + u * 3 + set) + 8 * Math.sin(x * 0.05 + u * 4.3);

// --- #089 count -----------------------------------------------------------------------
// Spec: 0 → 100 over 1.85 s. Here that curve is the fastest the count may run (720 ms); the
// real loading signals decide how far it actually gets.
const MIN_FILL_MS = 720;
// The glass fills to its rim (just under the header), never over the header: the header strip
// stays paper with the mark and the count, so a full glass is never a blank screen.
// No hold at the top: the fill's ease-in-out arrives at rest and the drain's starts from rest,
// and that turn is already the pause. A hold on top read as a stalled screen.
const FULL_AT = 0.985; // with everything loaded, this close to the rim counts as full
const HEAD_FADE_MS = 320; // the drawn header strip crossfades to the real header as the drain starts

const STEP = 8; // px between surface samples
// The level curve. Linear progress put the waterline mid-screen, across whatever you were
// reading, for most of the page; progress^2.5 keeps it low until the last screens.
const FILL_EXP = 2.5;
const LAYOUT_TAU = 220; // ms: when the page height changes (not a scroll), the level glides
const CALM_AFTER_MS = 8000; // no input for this long: the waves settle to a calm swell...
const IDLE_SLEEP_MS = 12000; // ...and here the loop stops until the next input
const AMBIENT_AFTER_MS = 2000; // no input for this long: ~30 fps is plenty for a 9.4 s wave

export default class Tide {
  constructor(canvas, { header, onIntroDone, onDrainStart, onOverBudget, touch }) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('2d context unavailable');
    this.header = header;
    this.onIntroDone = onIntroDone;
    this.onDrainStart = onDrainStart;
    this.onOverBudget = onOverBudget;
    this.touch = touch;

    this.mode = 'live';
    this.W = 0; this.H = 0; this.dpr = 1;
    this.vh = window.innerHeight; this.vhTarget = this.vh;
    this.headerH = 64;
    this.scrollMax = 1;
    this.p = 0; this.pTarget = 0; // shown / target page progress (equal except after a layout change)
    this.waveT = 0; this.calm = 1;
    this.lastInput = performance.now();
    this.raf = 0; this.last = 0; this.lastTick = 0;
    this.samples = 0; this.slow = 0;

    this.frame = this.frame.bind(this);
  }

  // ---- setup ------------------------------------------------------------------------
  setColors(c) { this.c = c; this.drawNow(); }

  measure() {
    const W = this.cv.clientWidth, H = this.cv.clientHeight;
    const dpr = Math.min(this.touch ? 1.5 : 2, window.devicePixelRatio || 1);
    if (W && H && (W !== this.W || H !== this.H || dpr !== this.dpr)) {
      this.W = W; this.H = H; this.dpr = dpr;
      this.cv.width = Math.round(W * dpr);
      this.cv.height = Math.round(H * dpr);
    }
    this.vhTarget = window.innerHeight;
    if (!this.vh || this.mode !== 'live') this.vh = this.vhTarget; // the intro never eases a resize
    this.headerH = this.header?.offsetHeight || 64;
    this.scrollMax = Math.max(1, document.documentElement.scrollHeight - this.vhTarget);
    this.pTarget = clamp01(window.scrollY / this.scrollMax);
    const mark = document.querySelector('.site-brand-mark');
    if (mark) {
      const r = mark.getBoundingClientRect();
      this.mark = { x: r.left, y: r.top, w: r.width, h: r.height };
    }
    this.drawNow();
  }

  // ---- input --------------------------------------------------------------------------
  // The level follows the scroll exactly: no easing, so nothing is left to catch up when the
  // scrolling stops.
  onScroll() {
    this.pTarget = clamp01(window.scrollY / this.scrollMax);
    this.p = this.pTarget;
    this.lastInput = performance.now();
    this.wake();
  }

  // ---- preloader ----------------------------------------------------------------------
  startPreload({ budgetMs }) {
    const now = performance.now();
    this.mode = 'preload';
    this.pre = { start: now, real: 0.15, shown: 0, cap: now + budgetMs - DRAIN_MS };
    this.cv.dataset.mode = 'preload';
    this.drawNow(); // the very first painted frame is already the preloader: no flash of page
    this.wake();
  }

  signal(weight) {
    if (!this.pre || this.mode !== 'preload') return;
    this.pre.real = Math.min(1, this.pre.real + weight);
    this.wake();
  }

  // Skip ahead (the visitor scrolled, clicked, pressed a key, or a failsafe fired).
  hurry(instant) {
    if (this.mode === 'preload') this.beginDrain(performance.now());
    if (instant && this.mode === 'drain') this.finishDrain();
  }

  beginDrain(now) {
    const shown = this.pre ? this.pre.shown : 1;
    this.mode = 'drain';
    const loaded = this.pre ? this.pre.real >= 1 : true;
    this.drain = { start: now, fromFill: loaded && shown >= FULL_AT ? 1 : shown, fromY: this.fillY(shown) };
    this.cv.dataset.mode = 'drain';
    this.onDrainStart?.({ ms: DRAIN_MS, fromY: this.drain.fromY, toY: this.liveY() });
    this.wake();
  }

  finishDrain() {
    this.mode = 'live';
    this.cv.dataset.mode = 'live';
    this.pre = null; this.drain = null;
    this.onIntroDone?.();
    this.drawNow();
    this.wake();
  }

  // ---- loop ---------------------------------------------------------------------------
  // Exactly one frame is ever pending, and this.raf is its handle. frame() clears the handle
  // when it runs and reschedules only if nothing inside it (beginDrain, finishDrain, signal ->
  // wake) already has. Before this, a transition inside frame() woke a second loop and frame()
  // then scheduled its own: after the intro three loops drew every frame, and destroy() could
  // only cancel the last of them.
  wake() {
    if (!this.raf && !this.dead && !document.hidden) {
      this.last = 0; this.lastTick = 0;
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  sleep() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  destroy() {
    this.dead = true;
    this.sleep();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.cv.width, this.cv.height);
  }

  // Draw the current state outside the loop (first frame, resize, theme switch).
  drawNow() {
    if (this.dead || !this.W || !this.c) return;
    this.draw(performance.now());
  }

  budget(elapsed) {
    // Same guard as SunsetSky on main: on touch screens, 14 slow frames out of 20 means this
    // device can't afford the layer, and the page falls back to the still version.
    if (!this.touch || document.hidden || elapsed <= 0 || elapsed >= 90 || this.mode !== 'live') return false;
    this.samples += 1;
    if (elapsed > 24) this.slow += 1;
    if (this.samples === 20) {
      if (this.slow >= 14) { this.onOverBudget?.(); return true; }
      this.samples = 0; this.slow = 0;
    }
    return false;
  }

  frame(now) {
    this.raf = 0;
    if (this.dead) return;
    // The budget guard samples the display's own cadence (every callback, drawn or skipped).
    // Sampling only drawn frames would count the deliberate 30 fps ambient frames as slow
    // and switch the tide off on every phone a couple of seconds after the last touch.
    const tick = this.lastTick ? now - this.lastTick : 0;
    this.lastTick = now;
    if (this.budget(tick)) return;

    const elapsed = this.last ? now - this.last : 16.7;
    const ambient = this.mode === 'live' && now - this.lastInput > AMBIENT_AFTER_MS;
    if (ambient && elapsed < 30) { // ~30 fps while nothing but the slow wave moves
      this.schedule();
      return;
    }
    this.last = now;
    const dt = Math.min(elapsed, 64) / 1000;

    if (!this.W) this.measure();
    const keep = this.step(now, dt);
    if (this.W && this.c) this.draw(now);
    if (keep || this.mode !== 'live') this.schedule();
  }

  // The loop's own reschedule: a no-op when a frame is already pending.
  schedule() {
    if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.frame);
  }

  // Advance everything; returns whether another frame is needed.
  step(now, dt) {
    const ms = dt * 1000;
    this.waveT += dt;
    this.vh = ease(this.vh, this.vhTarget, ms, LAYOUT_TAU); // phone URL bar: the level glides

    if (this.mode === 'preload') {
      const pre = this.pre;
      // Never faster than this curve. #089's count uses a cubic ease-out, which spends almost half
      // its time on the last tenth: as a fill that is a near-full screen creeping under the rim.
      // A quadratic ease-in-out arrives at the rim with the same total time and no crawl.
      const ceiling = eIOs(clamp01((now - pre.start) / MIN_FILL_MS));
      const target = Math.min(pre.real, ceiling);
      pre.shown = ease(pre.shown, target, ms, 60);
      if (target - pre.shown < 0.004) pre.shown = target;
      if ((pre.real >= 1 && pre.shown >= FULL_AT) || now >= pre.cap) this.beginDrain(now);
      return true;
    }

    // A layout change (an opened <details>, late fonts) moves the target; the level glides
    // there. Scrolling sets p directly (onScroll).
    this.p = ease(this.p, this.pTarget, ms, LAYOUT_TAU);
    if (Math.abs(this.pTarget - this.p) < 1e-4) this.p = this.pTarget;

    if (this.mode === 'drain') {
      const t = (now - this.drain.start) / DRAIN_MS;
      if (t >= 1) this.finishDrain();
      return true;
    }

    // live: idle, the wave settles to a calm swell, then the loop sleeps
    const idle = now - this.lastInput;
    this.calm = ease(this.calm, idle > CALM_AFTER_MS ? 0.35 : 1, ms, idle > CALM_AFTER_MS ? 1200 : 500);
    return this.p !== this.pTarget || Math.abs(this.vh - this.vhTarget) > 0.5 || idle < IDLE_SLEEP_MS;
  }

  // The level (px from the top of the viewport): the foot of the first screen at the top of
  // the page, the glass's rim (just under the header) at the end, on the eased curve.
  liveY() {
    return lerp(this.vh * 0.94, this.headerH + 10, Math.pow(this.p, FILL_EXP));
  }

  amp() { return this.calm; }

  // ---- drawing ------------------------------------------------------------------------
  // Trace the region below (dir 1) or above (dir -1) a curve into the current path. Both
  // sample the same x, so a "below" and an "above" on one curve meet without a seam.
  trace(yAt, dir) {
    const { ctx, W, H } = this;
    const n = Math.ceil((W + 12) / STEP);
    const X = (i) => -4 + i * STEP;
    if (dir > 0) {
      ctx.moveTo(X(0), yAt(X(0)));
      for (let i = 1; i <= n; i++) ctx.lineTo(X(i), yAt(X(i)));
      ctx.lineTo(X(n), H + 60);
      ctx.lineTo(X(0), H + 60);
    } else {
      ctx.moveTo(X(0), -60);
      ctx.lineTo(X(n), -60);
      for (let i = n; i >= 0; i--) ctx.lineTo(X(i), yAt(X(i)));
    }
    ctx.closePath();
  }

  region(yAt, dir) { this.ctx.beginPath(); this.trace(yAt, dir); }

  line(yAt) {
    const { ctx, W } = this;
    const n = Math.ceil((W + 12) / STEP);
    ctx.beginPath();
    ctx.moveTo(-4, yAt(-4));
    for (let i = 1; i <= n; i++) ctx.lineTo(-4 + i * STEP, yAt(-4 + i * STEP));
  }

  // The ink itself, used by every mode so the frame after the handoff is the frame before
  // it: one solid wave and a hairline meniscus.
  inkBody(f, color = this.c.ink) {
    const { ctx, c } = this;
    this.region(f, 1);
    ctx.fillStyle = color; ctx.fill();
    this.line((x) => f(x) + 2);
    ctx.lineWidth = 1.25; ctx.strokeStyle = c.meniscus; ctx.stroke();
  }

  draw(now) {
    const { ctx, W, H, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const a = (TAU * this.waveT) / WAVE_CYCLE;

    if (this.mode === 'preload') {
      const y = this.fillY(this.pre.shown);
      ctx.fillStyle = this.c.paper; ctx.fillRect(0, 0, W, H);
      const f = (x) => y + front(x, a);
      this.inkBody(f, this.c.cover);
      this.drawHead(1, 1, false);
      return;
    }

    if (this.mode === 'drain') {
      // #019: the surface falls from where the count left it to the live level. Above it the
      // canvas is clear, so the real page is what you see.
      const d = this.drain;
      const t = clamp01((now - d.start) / DRAIN_MS);
      const s = eIOs(t);
      const y = lerp(d.fromY, this.liveY(), s);
      const k = this.amp();
      const e = EDGE_K * Math.sin(Math.PI * clamp01(s * 1.05));
      const u = (now - d.start) / 1000;
      const f = (x) => y + k * front(x, a) + e * edge019(x, u, 0);
      ctx.clearRect(0, 0, W, H);
      this.inkBody(f, mixHex(this.c.cover, this.c.ink, P(s, COVER_TO_INK[0], COVER_TO_INK[1])));
      // The count goes first, then the strip, so "100%" and the name never overlap.
      const u0 = now - d.start;
      this.drawHead(1 - P(u0, 100, 100 + HEAD_FADE_MS), 1 - P(u0, 0, 140), true);
      return;
    }

    // live: the ink under the page (the canvas sits behind the content now)
    ctx.clearRect(0, 0, W, H);
    const y0 = this.liveY(), k = this.amp();
    this.inkBody((x) => y0 + k * front(x, a));
  }

  // Preloader level → surface y. 1 means full to the rim: the live tide's highest level.
  fillY(f) { return lerp(this.vh + 24, this.headerH + 10, f); }

  // #089's logo and count, drawn exactly over the header's AJ mark (the shared element) with
  // the count small beside it, where the name appears once the real header shows. The ink
  // never rises into the header strip, so they always sit on paper. During the drain the
  // drawn strip fades out over the real header (strip = true), so the count gives way to the
  // name instead of the whole header popping in.
  drawHead(alpha, countAlpha, strip) {
    if (alpha <= 0.01) return;
    const { ctx, c } = this;
    const m = this.mark || { x: 20, y: 16, w: 36, h: 36 };
    const fill = this.mode === 'drain' ? this.drain.fromFill : this.pre.shown;
    ctx.globalAlpha = alpha;
    if (strip) { ctx.fillStyle = c.paper; ctx.fillRect(0, 0, this.W, this.headerH); }
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `500 14px ${c.mono}`;
    if (countAlpha > 0.01) {
      ctx.globalAlpha = alpha * countAlpha;
      ctx.fillStyle = c.muted;
      ctx.fillText(`${Math.round(fill * 100)}%`, m.x + m.w + 12, m.y + m.h / 2 + 0.5);
      ctx.globalAlpha = alpha;
    }
    if (this.mark) {
      // Always opaque: it sits exactly on the identical real mark, so it never dims mid-fade.
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.roundRect(m.x, m.y, m.w, m.h, 10);
      ctx.fillStyle = c.fg; ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = `600 13px ${c.mono}`;
      ctx.fillStyle = c.paper;
      ctx.fillText('AJ', m.x + m.w / 2, m.y + m.h / 2 + 0.5);
    }
    ctx.globalAlpha = 1;
  }
}
