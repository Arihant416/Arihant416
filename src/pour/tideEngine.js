// Pour Drop: one canvas that is first the preloader (the letters of the name drop into a pool
// of ink) and then, without being swapped for anything, the ink behind the page (its level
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
// Night: the live ink is a light paper tone, so text really inverts. The preloader's pool is a
// dark espresso instead (--pour-cover), and it turns into the live ink only in the last part
// of the drain, when the ink is a band at the foot of the screen.
//
// Motion Prompt #019 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#019
//   Liquid transition: the handoff. A liquid front moves on a quadratic ease-in-out and its edge
//   waves with 13 px and 8 px sines that are strongest midway. Here the front is the ink's own
//   surface draining from where the drop left it to the live level, edge sines at half strength.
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
const WAVE_CYCLE = 9.4;
const WAVE_K = 0.7;
const front = (x, a) => WAVE_K * (9 * Math.sin((TAU * x) / 300 - a) + 3.5 * Math.sin((TAU * x) / 110 + 2 * a + 0.5));

// --- The drop (all times in ms from the moment the letters start) -----------------------
export const DROP = {
  first: 0, // the first letter leaves at once (the font gate already waited)
  stagger: 85, // between letters
  fall: 380, // gravity: distance grows with t², so the letter arrives at its fastest
  settle: 180, // a small dip into the ink and back, ease-out
  dip: 0.03, // of the name size
  rise: 0.048, // the level rises this much (of the name size) with each landing
  noteGap: 30, // after the last landing
  noteMs: 280,
  hold: 120, // a beat to read the note before the handoff may start
};
const FALL_FROM = 0.3; // of the viewport height above the letter's place
const POOL_AT = 0.06; // the pool's surface at the start: this far (of the name size) below the baseline
const POOL_CALM = 0.35; // the pool's own wave, smaller than the live tide's
const RIPPLE = { amp: 0.034, speed: 0.34, decay: 420, width: 26, wavelength: 9 }; // amp of size; px/ms; ms; px; px

export const dropLength = (letters) => DROP.first + DROP.stagger * Math.max(0, letters - 1) + DROP.fall
  + DROP.noteGap + DROP.noteMs + DROP.hold;

// --- #019 handoff ---------------------------------------------------------------------
export const DRAIN_MS = 900;
const EDGE_K = 0.5;
const edge019 = (x, u, set) => 13 * Math.sin(x * 0.021 + u * 3 + set) + 8 * Math.sin(x * 0.05 + u * 4.3);
const FLIGHT_MS = 700; // the name into the header wordmark, cubic in-out
const NOTE_OUT_MS = 160;
// The paper above the ink is revealed top-down, a soft front sweeping from the top of the
// screen to its foot over this window, so the header, then the claim, then each item below
// arrive in reading order with the ink, never all at once.
export const REVEAL = [260, DRAIN_MS];
const FEATHER = 90; // px: the reveal front's soft edge
const inverseEIOs = (v) => (v < 0.5 ? Math.sqrt(v / 2) : 1 - Math.sqrt(2 * (1 - v)) / 2);

const STEP = 8; // px between surface samples
const FILL_EXP = 2.5;
const FOOT = 0.94; // the live level at the top of the page: the foot of the first screen
const LAYOUT_TAU = 220;
const CALM_AFTER_MS = 8000;
const IDLE_SLEEP_MS = 12000;
const AMBIENT_AFTER_MS = 2000;

export default class Tide {
  constructor(canvas, { header, keepClear, onIntroDone, onDrainStart, onLanded, onOverBudget, touch }) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('2d context unavailable');
    this.header = header;
    this.keepClear = keepClear;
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
  // The first frame: paper and a calm pool where the name will stand. The letters wait for
  // beginDrop() (the page calls it once the display face is ready, or a short gate expires).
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
      level: layout ? layout.baseline + POOL_AT * layout.size : this.vh * 0.6,
      landed: 0,
      ripples: [],
    };
    this.pre.levelTarget = this.pre.level;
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
      pre.level = pre.levelTarget = layout.baseline + POOL_AT * layout.size;
    }
    pre.dropAt = performance.now();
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
    const pre = this.pre;
    const fromY = pre ? pre.level : this.vh;
    this.mode = 'drain';
    this.drain = { start: now, fromY, noteFrom: pre?.noteShown ?? 0, flight: this.stage?.flight?.() || null };
    this.cv.dataset.mode = 'drain';
    const toY = this.liveY();
    const H = this.H || this.vh;
    // When a page y (viewport px) is uncovered: the reveal front has passed it and so has the
    // draining surface. The hero uses it to rise each item as it is uncovered.
    const passAt = (y) => {
      const byFront = REVEAL[0] + inverseEIOs(clamp01((y + FEATHER) / (H + 2 * FEATHER))) * (REVEAL[1] - REVEAL[0]);
      const bySurface = y <= fromY ? 0 : inverseEIOs(clamp01((y - fromY) / Math.max(1, toY - fromY))) * DRAIN_MS;
      return Math.max(byFront, bySurface);
    };
    this.onDrainStart?.({ ms: DRAIN_MS, fromY, toY, passAt });
    this.wake();
  }

  finishDrain() {
    if (this.drain && !this.drain.landed) this.land();
    this.mode = 'live';
    this.cv.dataset.mode = 'live';
    this.pre = null; this.drain = null;
    this.onIntroDone?.();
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
    // and the page falls back to the still version.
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
        // Each landing: a ripple from the letter's centre, and the level rises a little.
        for (let i = pre.landed; i < landed; i += 1) {
          pre.ripples.push({ x: L.letters[i].x, at: pre.dropAt + DROP.first + DROP.stagger * i + DROP.fall });
          pre.levelTarget -= DROP.rise * L.size;
        }
        pre.landed = landed;
        const lastLand = DROP.first + DROP.stagger * (n - 1) + DROP.fall;
        pre.noteShown = eOut(P(t, lastLand + DROP.noteGap, lastLand + DROP.noteGap + DROP.noteMs));
        pre.done = t >= dropLength(n);
      }
      pre.level = ease(pre.level, pre.levelTarget, ms, 110);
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
  // the page (but never across the hero copy: below it while it is on screen), the glass's rim
  // (just under the header) at the end, on the eased curve.
  liveY() {
    const clear = this.clearY ? this.clearY - window.scrollY + 16 : 0;
    const foot = Math.min(this.vh + 40, Math.max(this.vh * FOOT, clear));
    return lerp(foot, this.headerH + 10, Math.pow(this.p, FILL_EXP));
  }

  amp() { return this.calm; }

  // Ripples on the pool's surface (px, positive is down).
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
      y += A * 0.8 * Math.exp(-t / 110) * Math.exp(-((d / 22) ** 2)); // the dimple where it lands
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
      const pre = this.pre;
      const y = pre.level;
      ctx.fillStyle = this.c.paper; ctx.fillRect(0, 0, W, H);
      this.inkBody((x) => y + POOL_CALM * front(x, a) + this.ripple(x, now), this.c.cover);
      this.stage?.render({ letters: pre.dropAt != null ? pre.letters : null, note: pre.noteShown || 0 });
      return;
    }

    if (this.mode === 'drain') {
      const d = this.drain;
      const u = now - d.start;
      const s = eIOs(clamp01(u / DRAIN_MS));
      const y = lerp(d.fromY, this.liveY(), s);
      const k = lerp(POOL_CALM, this.amp(), s);
      const e = EDGE_K * Math.sin(Math.PI * clamp01(s * 1.05));
      const f = (x) => y + k * front(x, a) + e * edge019(x, u / 1000, 0);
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
      this.inkBody(f, mixHex(this.c.cover, this.c.ink, P(s, COVER_TO_INK[0], COVER_TO_INK[1])));
      if (!d.landed) {
        const fl = clamp01(u / FLIGHT_MS);
        this.stage?.render({
          // One curved path: up (and smaller) on an ease-out, across on an ease-in-out, so the
          // name rises clear of the claim first and arrives in the wordmark in one gesture.
          // "Jain" fades in over the last 30%, so the wordmark completes on the landing frame.
          flight: { up: eOut(fl), across: eIOc(fl), rest: P(fl, 0.7, 1) },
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
