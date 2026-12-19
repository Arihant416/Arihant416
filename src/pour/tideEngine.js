// Pour Drop: one canvas that is first the preloader (the letters of the name drop, one by one,
// onto a hairline) and then, without being swapped for anything, the ink behind the page (its level
// follows how far down the page you are). The live ink is full strength: the page's text is
// colour-encoded and blended with mix-blend-mode: difference (pour.css), so it reads normally
// on paper and inverts where the ink is. Plain Canvas 2D, no React inside.
//
// The preloader's name and note are DOM text (PourTide.jsx renders them, blended like page
// text), so they use the real font and can fly into the real header. This engine owns their
// timing: its one frame loop advances the ink AND writes their transforms through the
// `stage` the page hands it (stage.layout() measures, stage.render(state) writes). One
// scheduler, one clock.
//
// Kept deliberately plain: flat ink, a level surface (no pointer or gyro tilt), one wave. The
// level is reading progress and follows the scroll exactly: when you stop scrolling, nothing
// moves but the slow wave. Its curve is eased (progress^2.5), so for most of the page the
// surface stays in the lower part of the screen, where the unread page waits under the ink.
//
// The preloader draws no pool: paper, and a hairline just under the name's baseline that draws
// in from the name's left edge. Each letter lands on it with a small dip and sends a ripple
// along it. In the handoff the hairline stretches to the full width and sinks to the live
// level while the ink rises from below the screen to meet it, so the ink is only ever a band
// at the foot of the screen (at night, where the live ink is light, that matters: no flash).
//
// Pace: the drop plays at 1.15x and the handoff at 1.3x (DROP_PACE, HANDOFF_PACE), about
// 2.0 s in all. Any key, click, wheel or touch still hurries it into the handoff, and
// Escape finishes it at once (hurry(true)).
//
// The name flies in Space Grotesk and lands on the header's wordmark, set in the same face: it stays opaque for
// the whole flight and is swapped for the wordmark in one frame, on landing, once it sits on the
// wordmark's place (land()). "Jain" joins after the swap (nav.css), so the two names never show
// at once in motion.
//
// Motion Prompt #019 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#019
//   Liquid transition: the handoff. A liquid front moves on a quadratic ease-in-out and its edge
//   waves with 13 px and 8 px sines that are strongest midway. Here the front is the hairline
//   sinking from the name to the live level (and the ink rising to it), edge sines at half strength.
// Motion Prompt #165 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#165
//   Animated shape divider: the tide's surface, the pack's front wave (two sines running in
//   opposite directions) at 0.7 of its height. The pack's 0.45 back wave is not used.
// (#089's percentage count, used by Pour v6, is gone: the letters are the progress now, and the
// drain is gated on the real loading signals.)

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const P = (t, a, b) => clamp01((t - a) / (b - a));
const eIOs = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2); // #019: quadratic ease-in-out
const eIOc = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); // cubic in-out: the flight
const eOut = (x) => 1 - Math.pow(1 - x, 3); // cubic out: settles, the note
const ease = (current, target, dtMs, tauMs) => current + (target - current) * (1 - Math.exp(-dtMs / tauMs));
const rgb = (hex) => { const h = hex.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;

// --- #165 surface ---------------------------------------------------------------------
const WAVE_CYCLE = 9.4;
const WAVE_K = 0.7;
const front = (x, a) => WAVE_K * (9 * Math.sin((TAU * x) / 300 - a) + 3.5 * Math.sin((TAU * x) / 110 + 2 * a + 0.5));

// --- Pace ------------------------------------------------------------------------------
// Every duration below is written at full speed and scaled here: the drop at 1.15x, the
// handoff at 1.3x (about 2.0 s end to end). Change these two numbers to retime the whole preloader.
export const DROP_PACE = 1.15;
export const HANDOFF_PACE = 1.3;
const slow = (ms, pace) => Math.round(ms / pace);

// --- The drop (all times in ms from the moment the letters start) -----------------------
export const DROP = {
  first: 0, // the first letter leaves at once (the font gate already waited)
  stagger: slow(85, DROP_PACE), // between letters
  fall: slow(380, DROP_PACE), // gravity: distance grows with t², so the letter arrives at its fastest
  settle: slow(180, DROP_PACE), // a small dip into the hairline and back, ease-out
  dip: 0.03, // of the name size
  noteGap: slow(30, DROP_PACE), // after the last landing
  noteMs: slow(280, DROP_PACE),
  hold: slow(280, DROP_PACE), // a beat to read the note before the handoff may start
};
const FALL_FROM = 0.3; // of the viewport height above the letter's place
const LINE_AT = 0.05; // the hairline: this far (of the name size) below the baseline
const LINE_IN = slow(380, DROP_PACE); // the hairline draws in from the name's left edge
const LINE_ALPHA = 0.42; // of the ink colour: a hairline, not a rule
const LINE_CALM = 0.12; // the hairline's own wave: barely there
const RIPPLE = { amp: 0.05, speed: 0.34 * DROP_PACE, decay: slow(420, DROP_PACE), dimple: slow(110, DROP_PACE), width: 26, wavelength: 9 }; // amp of size; px/ms; ms; ms; px; px

export const dropLength = (letters) => DROP.first + DROP.stagger * Math.max(0, letters - 1) + DROP.fall
  + DROP.noteGap + DROP.noteMs + DROP.hold;

// --- #019 handoff ---------------------------------------------------------------------
export const DRAIN_MS = slow(900, HANDOFF_PACE);
const EDGE_K = 0.5;
const edge019 = (x, u, set) => 13 * Math.sin(x * 0.021 + u * 3 + set) + 8 * Math.sin(x * 0.05 + u * 4.3);
export const FLIGHT_MS = slow(700, HANDOFF_PACE); // the name into the header wordmark, cubic in-out
const NOTE_OUT_MS = slow(160, HANDOFF_PACE);
const INK_RISE = [0.3, 1]; // of the handoff: the ink rises from below the screen to the live level
// The paper above the ink is revealed top-down, a soft front sweeping from the top of the
// screen to its foot over this window, so the header, then the claim, then each item below
// arrive in reading order with the ink, never all at once.
export const REVEAL = [slow(260, HANDOFF_PACE), DRAIN_MS];
const FEATHER = 90; // px: the reveal front's soft edge
const inverseEIOs = (v) => (v < 0.5 ? Math.sqrt(v / 2) : 1 - Math.sqrt(2 * (1 - v)) / 2);

const STEP = 8; // px between surface samples
// The glass fills late: the ink stays a band at the foot of the screen while there is reading to
// do and rises over the last stretch (review item 4, Dec 12). At 2.5 it sat at 60–80% of the
// screen mid-page and flipped paragraphs between paper and ink. By day it fills to the glass's
// rim. By night (the ink is light) it stops at the footer's top, so the page ends on dark paper
// (brief v3, PR 3): see liveY().
const FILL_EXP = 6;
const FOOT = 0.94; // the live level at the top of the page: the foot of the first screen
const LAYOUT_TAU = 220;
const CALM_AFTER_MS = 8000;
const IDLE_SLEEP_MS = 12000;
const AMBIENT_AFTER_MS = 2000;

export default class Tide {
  constructor(canvas, { header, keepClear, endAt, onIntroDone, onDrainStart, onLanded, onOverBudget, touch }) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('2d context unavailable');
    this.header = header;
    this.keepClear = keepClear;
    this.endAt = endAt;
    this.onIntroDone = onIntroDone;
    this.onDrainStart = onDrainStart;
    this.onLanded = onLanded;
    this.onOverBudget = onOverBudget;
    this.touch = touch;

    this.mode = 'live';
    this.W = 0; this.H = 0; this.dpr = 1;
    this.vh = window.innerHeight; this.vhTarget = this.vh;
    this.headerH = 64;
    this.clearY = 0;
    this.endY = 0;
    this.scrollMax = 1;
    this.p = 0; this.pTarget = 0;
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
    this.clearY = this.keepClear?.() || 0; // page y the ink must stay under at the top of the page
    this.endY = this.endAt?.() || 0; // page y of the footer's top: where the night ink stops
    this.drawNow();
  }

  // ---- input --------------------------------------------------------------------------
  onScroll() {
    this.pTarget = clamp01(window.scrollY / this.scrollMax);
    this.p = this.pTarget;
    this.lastInput = performance.now();
    this.wake();
  }

  // ---- preloader ----------------------------------------------------------------------
  // The first frame: plain paper (the hairline starts drawing in on the next). The letters wait
  // for beginDrop() (the page calls it once the display face is ready, or a short gate expires).
  startPreload({ budgetMs, stage }) {
    const now = performance.now();
    this.mode = 'preload';
    this.stage = stage;
    const layout = stage?.layout() || null;
    this.pre = {
      start: now,
      real: 0.15,
      cap: now + budgetMs - DRAIN_MS, // the handoff starts by then, whatever happens
      layout,
      dropAt: null,
      level: layout ? layout.baseline + LINE_AT * layout.size : this.vh * 0.6,
      landed: 0,
      ripples: [],
    };
    this.cv.dataset.mode = 'preload';
    this.drawNow(); // the very first painted frame is already the preloader: no flash of page
    this.wake();
  }

  beginDrop() {
    const pre = this.pre;
    if (!pre || this.mode !== 'preload' || pre.dropAt != null) return;
    // Measure again: the display face may have arrived since the first frame.
    const layout = this.stage?.layout() || pre.layout;
    if (layout) {
      pre.layout = layout;
      pre.level = layout.baseline + LINE_AT * layout.size;
    }
    pre.dropAt = performance.now();
    this.wake();
  }

  signal(weight) {
    if (!this.pre || this.mode !== 'preload') return;
    this.pre.real = Math.min(1, this.pre.real + weight);
    this.wake();
  }

  // Skip ahead (the visitor scrolled, clicked or pressed a key: the handoff starts). With
  // `instant` (Escape, a failsafe, a page restored from the back/forward cache) the intro ends
  // on this call: the name lands, the cover goes, and no handoff is announced to the page.
  hurry(instant) {
    if (this.mode === 'preload') this.beginDrain(performance.now(), instant);
    if (instant && this.mode === 'drain') this.finishDrain(true);
  }

  beginDrain(now, instant = false) {
    const pre = this.pre;
    const fromY = pre ? pre.level : this.vh;
    const L = pre?.layout;
    this.mode = 'drain';
    this.drain = {
      start: now, fromY, x0: L ? L.left : 0, x1: L ? L.right : 0,
      noteFrom: pre?.noteShown ?? 0, flight: this.stage?.flight?.() || null,
    };
    this.cv.dataset.mode = 'drain';
    const toY = this.liveY();
    const H = this.H || this.vh;
    // When a page y (viewport px) is uncovered: the reveal front has passed it (there is no pool
    // to drain any more). The hero uses it to rise each item as it is uncovered.
    const passAt = (y) => REVEAL[0] + inverseEIOs(clamp01((y + FEATHER) / (H + 2 * FEATHER))) * (REVEAL[1] - REVEAL[0]);
    if (!instant) this.onDrainStart?.({ ms: DRAIN_MS, fromY, toY, passAt });
    this.wake();
  }

  // Runs once per intro: the mode leaves 'drain' here, and nothing re-enters it.
  finishDrain(instant = false) {
    if (this.mode !== 'drain') return;
    if (!this.drain.landed) this.land();
    this.mode = 'live';
    this.cv.dataset.mode = 'live';
    this.pre = null; this.drain = null;
    this.onIntroDone?.({ instant });
    this.drawNow();
    this.wake();
  }

  land() {
    this.drain.landed = true;
    this.stage?.render({ done: true });
    this.onLanded?.();
  }

  // ---- loop ---------------------------------------------------------------------------
  // Exactly one frame is ever pending, and this.raf is its handle. frame() clears the handle
  // when it runs and reschedules only if nothing inside it (beginDrain, finishDrain, signal ->
  // wake) already has (tools/checks/tide-frames.mjs).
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

  drawNow() {
    if (this.dead || !this.W || !this.c) return;
    this.draw(performance.now());
  }

  budget(elapsed) {
    // On touch screens, 14 slow frames out of 20 means this device can't afford the layer,
    // and the page falls back to the still version. Slow means under 25 fps: an iPhone in Low
    // Power Mode holds Safari at a steady 30 fps (33 ms frames), which draws the tide smoothly
    // and must not count against it.
    if (!this.touch || document.hidden || elapsed <= 0 || elapsed >= 90 || this.mode !== 'live') return false;
    this.samples += 1;
    if (elapsed > 40) this.slow += 1;
    if (this.samples === 20) {
      if (this.slow >= 14) { this.onOverBudget?.(); return true; }
      this.samples = 0; this.slow = 0;
    }
    return false;
  }

  frame(now) {
    this.raf = 0;
    if (this.dead) return;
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

  schedule() {
    if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.frame);
  }

  // Where each letter is at time t (ms since the drop began): offset (px, negative is up) and
  // opacity; and whether it has landed.
  letterAt(i, t, size) {
    const s0 = DROP.first + DROP.stagger * i;
    const u = (t - s0) / DROP.fall;
    if (u <= 0) return { y: -this.vh * FALL_FROM - size, o: 0, landed: false };
    if (u < 1) return { y: -(this.vh * FALL_FROM + size) * (1 - u * u), o: clamp01(u / 0.3), landed: false };
    const v = clamp01((t - s0 - DROP.fall) / DROP.settle);
    return { y: DROP.dip * size * Math.sin(Math.PI * v) * (1 - eOut(v) * 0.4), o: 1, landed: true };
  }

  // Advance everything; returns whether another frame is needed.
  step(now, dt) {
    const ms = dt * 1000;
    this.waveT += dt;
    this.vh = ease(this.vh, this.vhTarget, ms, LAYOUT_TAU);

    if (this.mode === 'preload') {
      const pre = this.pre;
      const L = pre.layout;
      if (pre.dropAt != null && L) {
        const t = now - pre.dropAt;
        const n = L.letters.length;
        let landed = 0;
        pre.letters = L.letters.map((letter, i) => {
          const s = this.letterAt(i, t, L.size);
          if (s.landed) landed += 1;
          return s;
        });
        // Each landing sends a ripple along the hairline from the letter's centre.
        for (let i = pre.landed; i < landed; i += 1) {
          pre.ripples.push({ x: L.letters[i].x, at: pre.dropAt + DROP.first + DROP.stagger * i + DROP.fall });
        }
        pre.landed = landed;
        const lastLand = DROP.first + DROP.stagger * (n - 1) + DROP.fall;
        pre.noteShown = eOut(P(t, lastLand + DROP.noteGap, lastLand + DROP.noteGap + DROP.noteMs));
        pre.done = t >= dropLength(n);
      }
      pre.ripples = pre.ripples.filter((r) => now - r.at < RIPPLE.decay * 4);
      // Honest: the handoff waits for the real signals (fonts, load) and for the name to be
      // read, but never past the cap.
      if ((pre.real >= 1 && pre.done) || now >= pre.cap) this.beginDrain(now);
      return true;
    }

    this.p = ease(this.p, this.pTarget, ms, LAYOUT_TAU);
    if (Math.abs(this.pTarget - this.p) < 1e-4) this.p = this.pTarget;

    if (this.mode === 'drain') {
      const u = now - this.drain.start;
      if (!this.drain.landed && u >= FLIGHT_MS) this.land();
      if (u >= DRAIN_MS) this.finishDrain();
      return true;
    }

    const idle = now - this.lastInput;
    this.calm = ease(this.calm, idle > CALM_AFTER_MS ? 0.35 : 1, ms, idle > CALM_AFTER_MS ? 1200 : 500);
    return this.p !== this.pTarget || Math.abs(this.vh - this.vhTarget) > 0.5 || idle < IDLE_SLEEP_MS;
  }

  // The level (px from the top of the viewport): the foot of the first screen at the top of
  // the page (but never across the hero copy: below it while it is on screen), and at the end,
  // on the eased curve, the glass's rim (just under the header). At night (--pour-end: foot)
  // the end is the footer's top instead, where it sits at the bottom of the page (page y minus
  // the furthest scroll), never above the rim. Both come from measure(), never from the frame.
  liveY() {
    const clear = this.clearY ? this.clearY - window.scrollY + 16 : 0;
    const foot = Math.min(this.vh + 40, Math.max(this.vh * FOOT, clear));
    const rim = this.headerH + 10;
    const end = this.c?.end === 'foot' && this.endY ? Math.max(rim, this.endY - this.scrollMax) : rim;
    return lerp(foot, end, Math.pow(this.p, FILL_EXP));
  }

  amp() { return this.calm; }

  // Ripples along the hairline (px, positive is down).
  ripple(x, now) {
    const L = this.pre?.layout;
    if (!L || !this.pre.ripples.length) return 0;
    const A = RIPPLE.amp * L.size;
    let y = 0;
    for (const r of this.pre.ripples) {
      const t = now - r.at;
      if (t < 0) continue;
      const d = Math.abs(x - r.x);
      const k = Math.exp(-t / RIPPLE.decay);
      const off = d - RIPPLE.speed * t;
      y += A * k * Math.exp(-((off / RIPPLE.width) ** 2)) * Math.cos(off / RIPPLE.wavelength);
      y += A * 0.8 * Math.exp(-t / RIPPLE.dimple) * Math.exp(-((d / 22) ** 2)); // the dimple where it lands
    }
    return y;
  }

  // ---- drawing ------------------------------------------------------------------------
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

  // The preloader's hairline, from x0 to x1 (px), on the surface f.
  hairline(x0, x1, f, alpha) {
    if (x1 - x0 < 0.5 || alpha <= 0) return;
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x0, f(x0));
    for (let x = x0 + STEP; x < x1; x += STEP) ctx.lineTo(x, f(x));
    ctx.lineTo(x1, f(x1));
    ctx.lineWidth = 1; ctx.strokeStyle = rgba(this.c.ink, alpha); ctx.stroke();
  }

  // The ink itself, used by the handoff and the live mode so the frame after the handoff is the frame before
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
      const pre = this.pre;
      const y = pre.level;
      const L = pre.layout;
      ctx.fillStyle = this.c.paper; ctx.fillRect(0, 0, W, H);
      if (L) {
        const x1 = lerp(L.left, L.right, eOut(P(now - pre.start, 0, LINE_IN)));
        this.hairline(L.left, x1, (x) => y + LINE_CALM * front(x, a) + this.ripple(x, now), LINE_ALPHA);
      }
      this.stage?.render({ letters: pre.dropAt != null ? pre.letters : null, note: pre.noteShown || 0 });
      return;
    }

    if (this.mode === 'drain') {
      const d = this.drain;
      const u = now - d.start;
      const s = eIOs(clamp01(u / DRAIN_MS));
      const live = this.liveY();
      const k = lerp(LINE_CALM, this.amp(), s);
      const e = EDGE_K * Math.sin(Math.PI * clamp01(s * 1.05));
      const wave = (x) => k * front(x, a) + e * edge019(x, u / 1000, 0);
      ctx.clearRect(0, 0, W, H);
      // The paper above the surface is uncovered top-down by a soft front.
      const revealY = lerp(-FEATHER, H + FEATHER, eIOs(P(u, REVEAL[0], REVEAL[1])));
      if (revealY < H + FEATHER) {
        const g = ctx.createLinearGradient(0, revealY, 0, revealY + FEATHER);
        g.addColorStop(0, rgba(this.c.paper, 0));
        g.addColorStop(1, rgba(this.c.paper, 1));
        ctx.beginPath();
        ctx.rect(0, revealY, W, H - revealY);
        ctx.fillStyle = g; ctx.fill();
      }
      // The ink rises from below the screen to the live level...
      const r = eIOs(P(u, INK_RISE[0] * DRAIN_MS, DRAIN_MS));
      if (r > 0) this.inkBody((x) => lerp(H + 40, live, r) + wave(x));
      // ...and the hairline stretches to the full width and sinks to meet it, fading as it lands.
      const yl = lerp(d.fromY, live, s);
      this.hairline(lerp(d.x0, -4, s), lerp(d.x1, W + 4, s), (x) => yl + wave(x), LINE_ALPHA * (1 - P(s, 0.85, 1)));
      if (!d.landed) {
        const fl = clamp01(u / FLIGHT_MS);
        this.stage?.render({
          // One curved path: up (and smaller) on an ease-out, across on an ease-in-out, so the
          // name rises clear of the claim first and arrives in the wordmark in one gesture. The
          // wordmark stays hidden in flight: land() swaps the two in one frame (see the top).
          flight: { up: eOut(fl), across: eIOc(fl) },
          note: d.noteFrom * (1 - P(u, 0, NOTE_OUT_MS)),
        });
      }
      return;
    }

    ctx.clearRect(0, 0, W, H);
    const y0 = this.liveY(), k = this.amp();
    this.inkBody((x) => y0 + k * front(x, a));
  }
}
