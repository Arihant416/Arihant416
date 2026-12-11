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
// The settle: the level follows reading progress while you scroll, and when you stop (which
// is when you read) it eases into the nearest band of the page with no printed text in it,
// and lowers its wave to fit. So the surface never rests across a line you are reading.
// The bands come from avoid.js (measured per layout change, not per frame).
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
const LEVEL_TAU = 220; // ms, how fast the level follows the scroll
const CALM_AFTER_MS = 8000; // no input for this long: the waves settle to a calm swell...
const IDLE_SLEEP_MS = 12000; // ...and here the loop stops until the next input
const AMBIENT_AFTER_MS = 2000; // no input for this long: ~30 fps is plenty for a 9.4 s wave

// --- the settle --------------------------------------------------------------------------
const SETTLE_AFTER_MS = 160; // this long after the last scroll event, the visitor is reading
const SETTLE_TAU = 340; // ms: a slow, deliberate glide into the gap (~1 s to rest)...
const RELEASE_TAU = 160; // ...and a quick hand-back to the progress level once scrolling resumes
const MAX_AMP = WAVE_K * (9 + 3.5); // the front wave's peak, px
const CLEAR = 6; // px of paper kept between the meniscus and the nearest line of text
const MIN_FIT = 0.3; // the wave may calm to 30% (a near-flat line) to fit a narrow gap...
const MIN_BAND = 2 * (MAX_AMP * MIN_FIT + CLEAR); // ...which sets the narrowest usable gap
const MAX_SHIFT = 0.2; // of the viewport (at least MIN_REACH px): further, the level stays put
const MIN_REACH = 150;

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
    this.p = 0; this.pTarget = 0; // smoothed / target page progress
    this.waveT = 0; this.ampK = 1; this.calm = 1; this.vel = 0;
    this.lastScrollY = window.scrollY; this.lastScrollAt = 0; this.velInst = 0;
    this.lastInput = performance.now();
    this.raf = 0; this.last = 0; this.lastTick = 0;
    this.samples = 0; this.slow = 0;
    this.bands = []; this.bandsV = 0; // text bands (document px) and their version
    this.off = 0; this.fit = 1; this.settled = null; // settle offset (px), wave fit, cache

    this.frame = this.frame.bind(this);
  }

  // ---- setup ------------------------------------------------------------------------
  setColors(c) { this.c = c; this.drawNow(); }

  // Printed-text bands in document px, sorted and merged (avoid.js).
  setBands(bands) {
    this.bands = bands;
    this.bandsV += 1;
    this.settled = null;
    this.wake();
  }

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
    this.lastScrollY = window.scrollY;
    this.pTarget = clamp01(window.scrollY / this.scrollMax);
    this.settled = null;
    const mark = document.querySelector('.site-brand-mark');
    if (mark) {
      const r = mark.getBoundingClientRect();
      this.mark = { x: r.left, y: r.top, w: r.width, h: r.height };
    }
    this.drawNow();
  }

  // ---- input --------------------------------------------------------------------------
  onScroll() {
    const now = performance.now(), y = window.scrollY;
    const dt = Math.max(8, now - (this.lastScrollAt || now - 16));
    this.velInst = ((y - this.lastScrollY) / dt) * 1000;
    this.lastScrollY = y; this.lastScrollAt = now;
    this.pTarget = clamp01(y / this.scrollMax);
    this.lastInput = now;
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
    // The drain lands exactly where the live tide will rest, so nothing moves after it.
    this.settled = this.settleFor();
    this.off = this.settled.off; this.fit = this.settled.fit;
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
    // The budget guard samples the display's own cadence (every callback, drawn or skipped).
    // Sampling only drawn frames would count the deliberate 30 fps ambient frames as slow
    // and switch the tide off on every phone a couple of seconds after the last touch.
    const tick = this.lastTick ? now - this.lastTick : 0;
    this.lastTick = now;
    if (this.budget(tick)) return;

    const elapsed = this.last ? now - this.last : 16.7;
    const ambient = this.mode === 'live' && now - this.lastInput > AMBIENT_AFTER_MS;
    if (ambient && elapsed < 30) { // ~30 fps while nothing but the slow wave moves
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    this.last = now;
    const dt = Math.min(elapsed, 64) / 1000;

    if (!this.W) this.measure();
    const keep = this.step(now, dt);
    if (this.W && this.c) this.draw(now);
    if (keep || this.mode !== 'live') this.raf = requestAnimationFrame(this.frame);
  }

  // Advance everything; returns whether another frame is needed.
  step(now, dt) {
    const ms = dt * 1000;
    this.waveT += dt;
    this.vh = ease(this.vh, this.vhTarget, ms, LEVEL_TAU); // phone URL bar: the level glides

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

    this.p = ease(this.p, this.pTarget, ms, LEVEL_TAU);
    if (Math.abs(this.pTarget - this.p) < 1e-4) this.p = this.pTarget;

    // The settle: resting (reading) -> into the nearest text-free band; scrolling -> let go.
    const rest = now - this.lastScrollAt > SETTLE_AFTER_MS;
    if (rest) {
      const s = this.settled;
      if (!s || s.y !== this.lastScrollY || s.v !== this.bandsV || s.vh !== this.vhTarget) this.settled = this.settleFor();
    }
    const offTo = rest ? this.settled.off : 0;
    const fitTo = rest ? this.settled.fit : 1;
    this.off = ease(this.off, offTo, ms, rest ? SETTLE_TAU : RELEASE_TAU);
    if (Math.abs(offTo - this.off) < 0.2) this.off = offTo;
    this.fit = ease(this.fit, fitTo, ms, 300);
    const settling = Math.abs(offTo - this.off) > 0 || Math.abs(fitTo - this.fit) > 0.005;

    if (this.mode === 'drain') {
      const t = (now - this.drain.start) / DRAIN_MS;
      if (t >= 1) this.finishDrain();
      return true;
    }

    // live: a fast scroll lifts the waves a little (at most 1.25×); idle, they settle
    const idle = now - this.lastInput;
    const inst = now - this.lastScrollAt < 90 ? this.velInst : 0;
    this.vel += (inst - this.vel) * 0.2;
    if (Math.abs(this.vel) < 1) this.vel = 0;
    this.ampK = ease(this.ampK, 1 + Math.min(0.25, Math.abs(this.vel) / 8000), ms, 300);
    this.calm = ease(this.calm, idle > CALM_AFTER_MS ? 0.35 : 1, ms, idle > CALM_AFTER_MS ? 1200 : 500);

    return settling || this.p !== this.pTarget || Math.abs(this.ampK - 1) > 0.01
      || Math.abs(this.vh - this.vhTarget) > 0.5 || idle < IDLE_SLEEP_MS;
  }

  // The progress level (px from the top of the viewport): the foot of the first screen at
  // the top of the page, the glass's rim (just under the header) at the end.
  levelY(p, vh) {
    return lerp(vh * 0.94, this.headerH + 10, p);
  }

  // Waterline y for the live tide: the progress level plus the settle offset.
  liveY() {
    const y = this.levelY(this.p, this.vh) + this.off;
    return Math.max(this.headerH + 10, Math.min(this.vh + 30, y));
  }

  // Where the surface rests for the current scroll position: the point of the nearest band
  // free of printed text (wide enough for the meniscus and some air), as an offset from the
  // progress level. A narrow band calms the wave to fit (fit < 1); a tight one costs a
  // little extra distance, so a roomy gap nearby wins over a slot between two lines.
  settleFor() {
    const vh = this.vhTarget, sy = this.lastScrollY;
    const at = { y: sy, v: this.bandsV, vh, off: 0, fit: 1 };
    if (!this.bands.length) return at;
    const Y = sy + this.levelY(this.pTarget, vh);
    const lo = sy + this.headerH + 12, hi = sy + vh * 0.985;
    const reach = Math.max(MIN_REACH, vh * MAX_SHIFT);
    let best = null;
    const consider = (a0, b0) => {
      const a = Math.max(a0, lo), b = Math.min(b0, hi);
      if (b - a < MIN_BAND) return;
      const fit = Math.max(MIN_FIT, Math.min(1, ((b - a) / 2 - CLEAR) / MAX_AMP));
      const need = MAX_AMP * fit + CLEAR;
      const top = a + need, bottom = b - need;
      const y = top > bottom ? (a + b) / 2 : Math.min(bottom, Math.max(top, Y));
      const d = Math.abs(y - Y);
      const cost = d + Math.max(0, 40 - (b - a)) * 2;
      if (d <= reach && (!best || cost < best.cost)) best = { cost, y, fit };
    };
    let end = -Infinity;
    for (const [top, bottom] of this.bands) {
      if (top > Y + reach + 60) break;
      if (top > end) consider(end, top);
      end = Math.max(end, bottom);
    }
    consider(end, Infinity);
    if (best) { at.off = best.y - Y; at.fit = best.fit; }
    return at;
  }

  amp() { return this.ampK * this.calm * this.fit; }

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
  inkBody(f) {
    const { ctx, c } = this;
    this.region(f, 1);
    ctx.fillStyle = c.ink; ctx.fill();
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
      this.inkBody(f);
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
      this.inkBody(f);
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
