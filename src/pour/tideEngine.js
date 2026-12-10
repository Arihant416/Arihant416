// Pour: one canvas that is first the preloader (the screen fills with ink as the page
// really loads) and then, without being swapped for anything, the ink behind the page
// (its level follows how far down the page you are). The live ink is full strength: the
// page's text is colour-encoded and blended with mix-blend-mode: difference (pour.css), so
// it reads normally on paper and inverts where the ink is. Plain Canvas 2D, no React inside.
//
// Motion Prompt #089 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#089
//   Preloader: the count runs 0 → 100 on a cubic ease-out, rounded to whole numbers, under a logo.
// Motion Prompt #019 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#019
//   Liquid transition: the handoff. A liquid front moves top → bottom on a quadratic ease-in-out
//   and its edge waves with 13 px and 8 px sines that are strongest midway. Here the front is the
//   ink's own surface draining from full to the live level; it leaves a wet film behind it.
//   The pack's second layer and drips are not used: with full-strength live ink there is no
//   second colour to pour, and the drips read as pins at this speed.
// Motion Prompt #165 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#165
//   Animated shape divider: the tide's surface. A back wave at 0.45 opacity 10 px above a front
//   wave, each the sum of two sines running in opposite directions.

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const P = (t, a, b) => clamp01((t - a) / (b - a));
const eIOs = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2); // #019: quadratic ease-in-out
const eOut = (x) => 1 - Math.pow(1 - x, 3); // #089: cubic ease-out
const ease = (current, target, dtMs, tauMs) => current + (target - current) * (1 - Math.exp(-dtMs / tauMs));

// --- #165 surface ---------------------------------------------------------------------
// Spec loop is 4.7 s; the house rule for ambient loops is >= 6 s, so it runs at the pack's
// 9.4 s cycle (half speed). Wavelengths, amplitudes, phases and the 0.45 back opacity are as designed.
const WAVE_CYCLE = 9.4;
const BACK_LIFT = 10; // spec: back wave centred at y = 100, front at y = 110
const BACK_ALPHA = 0.45;
const front = (x, a) => 9 * Math.sin((TAU * x) / 300 - a) + 3.5 * Math.sin((TAU * x) / 110 + 2 * a + 0.5);
const back = (x, a) => 8 * Math.sin((TAU * x) / 260 + a + 1) + 4 * Math.sin((TAU * x) / 130 - 2 * a);

// --- #019 handoff ---------------------------------------------------------------------
// Spec: a front travels 1.15 s on a quadratic ease-in-out. Here the drain runs the pack's
// 1.15 s at full length (Arihant asked for a slightly slower, smoother handoff than the
// first version's 575 ms); the edge sines are scaled to 0.65 so the surface stays calm.
export const DRAIN_MS = 1150;
const EDGE_K = 0.65;
const FILM_PX = 120; // the wet film the falling surface leaves on the glass
const edge019 = (x, u, set) => 13 * Math.sin(x * 0.021 + u * 3 + set) + 8 * Math.sin(x * 0.05 + u * 4.3);

// --- #089 count -----------------------------------------------------------------------
// Spec: 0 → 100 over 1.85 s. Here that curve is the fastest the count may run (520 ms); the
// real loading signals decide how far it actually gets.
const MIN_FILL_MS = 720;
const FULL_HOLD_MS = 150; // a breath at 100; the count keeps fading as the drain begins, so
const NUM_FADE_MS = 340;  // something is always moving (no empty full-ink beat)

const STEP = 8; // px between surface samples
const LEVEL_TAU = 220; // ms, how fast the level follows the scroll
const CALM_AFTER_MS = 8000; // no input for this long: the waves settle to a calm swell...
const IDLE_SLEEP_MS = 12000; // ...and here the loop stops until the next input
const AMBIENT_AFTER_MS = 2000; // no input for this long: ~30 fps is plenty for a 9.4 s wave

export default class Tide {
  constructor(canvas, { header, onFill, onIntroDone, onDrainStart, onOverBudget, capable, touch }) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) throw new Error('2d context unavailable');
    this.header = header;
    this.onFill = onFill;
    this.onIntroDone = onIntroDone;
    this.onDrainStart = onDrainStart;
    this.onOverBudget = onOverBudget;
    this.capable = capable; // droplets + bubbles
    this.touch = touch;

    this.mode = 'live';
    this.W = 0; this.H = 0; this.dpr = 1;
    this.vh = window.innerHeight; this.vhTarget = this.vh;
    this.headerH = 64;
    this.scrollMax = 1;
    this.p = 0; this.pTarget = 0; // smoothed / target page progress
    this.waveT = 0; this.ampK = 1; this.calm = 1; this.vel = 0;
    this.lastScrollY = window.scrollY; this.lastScrollAt = 0; this.velInst = 0;
    this.tx = 0; this.tilt = 0; this.gyro = false; this.gamma = null; this.hold = false; this.lastPointer = 0;
    this.drops = []; this.bubbles = []; this.bubbleClock = 0;
    this.lastInput = performance.now();
    this.raf = 0; this.last = 0; this.lastTick = 0;
    this.samples = 0; this.slow = 0; this.degraded = false;
    this.lastFill = -1;
    this.pattern = null; this.patternOffset = 0;

    this.frame = this.frame.bind(this);
  }

  // ---- setup ------------------------------------------------------------------------
  setColors(c) { this.c = c; this.drawNow(); }

  setTexture(img) {
    try { this.pattern = this.ctx.createPattern(img, 'repeat'); } catch { this.pattern = null; }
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
    this.pTarget = clamp01(window.scrollY / this.scrollMax);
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

  onPointer(e) {
    if (this.gyro) return;
    this.tx = Math.max(-1, Math.min(1, (e.clientX / (this.W || window.innerWidth)) * 2 - 1));
    this.hold = e.pointerType !== 'touch';
    this.lastPointer = this.lastInput = performance.now();
    this.wake();
  }

  onPointerLeave() { this.hold = false; }

  onOrientation(e) {
    if (e.gamma == null) return;
    this.gyro = true;
    this.tx = Math.max(-1, Math.min(1, e.gamma / 25));
    // Sensors report ~60 times a second even on a table: only a real tip counts as input,
    // so a phone lying still lets the loop go to sleep.
    if (this.gamma == null || Math.abs(e.gamma - this.gamma) > 0.6) {
      this.gamma = e.gamma;
      this.lastInput = performance.now();
      this.wake();
    }
  }

  // ---- preloader ----------------------------------------------------------------------
  startPreload({ budgetMs, font }) {
    const now = performance.now();
    this.mode = 'preload';
    this.font = font;
    this.pre = { start: now, real: 0.15, shown: 0, fullAt: 0, num: 1, cap: now + budgetMs - DRAIN_MS - FULL_HOLD_MS };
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
    const num = this.pre ? this.pre.num : 0;
    this.mode = 'drain';
    this.drain = { start: now, fromFill: shown, num, fromY: this.fillY(shown) };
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
    // device can't afford the layer. 8 out of 20 first drops the droplets and bubbles.
    if (!this.touch || document.hidden || elapsed <= 0 || elapsed >= 90 || this.mode !== 'live') return false;
    this.samples += 1;
    if (elapsed > 24) this.slow += 1;
    if (this.samples === 20) {
      if (this.slow >= 14) { this.onOverBudget?.(); return true; }
      if (this.slow >= 8) { this.degraded = true; this.drops.length = 0; this.bubbles.length = 0; }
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
    const ambient = this.mode === 'live' && now - this.lastInput > AMBIENT_AFTER_MS && !this.drops.length;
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

    // tilt: pointer on desktop, gyro on phones, else touch x then a very slow idle drift
    if (!this.gyro && !this.hold && now - this.lastPointer > 2500) {
      this.tx = this.touch ? Math.sin(now / 1000 * 0.45) * 0.4 : this.tx * 0.98;
    }
    this.tilt = ease(this.tilt, this.tx, ms, 350);

    if (this.mode === 'preload') {
      const pre = this.pre;
      const ceiling = eOut(clamp01((now - pre.start) / MIN_FILL_MS)); // never faster than #089's curve
      const target = Math.min(pre.real, ceiling);
      pre.shown = ease(pre.shown, target, ms, 60);
      if (target - pre.shown < 0.004) pre.shown = target;
      if (pre.shown === 1 && !pre.fullAt) pre.fullAt = now;
      if (pre.fullAt) pre.num = 1 - P(now - pre.fullAt, 0, NUM_FADE_MS);
      if ((pre.fullAt && now - pre.fullAt >= FULL_HOLD_MS) || now >= pre.cap) this.beginDrain(now);
      this.emitFill(pre.shown);
      return true;
    }

    this.p = ease(this.p, this.pTarget, ms, LEVEL_TAU);
    if (Math.abs(this.pTarget - this.p) < 1e-4) this.p = this.pTarget;

    if (this.mode === 'drain') {
      const t = (now - this.drain.start) / DRAIN_MS;
      this.drain.num = Math.max(0, this.drain.num - ms / NUM_FADE_MS);
      this.emitFill(lerp(this.drain.fromFill, this.fillOf(this.p), eIOs(clamp01(t))));
      if (t >= 1) this.finishDrain();
      return true;
    }

    // live
    const idle = now - this.lastInput;
    const inst = now - this.lastScrollAt < 90 ? this.velInst : 0;
    this.vel += (inst - this.vel) * 0.2;
    if (Math.abs(this.vel) < 1) this.vel = 0;
    this.ampK = ease(this.ampK, 1 + Math.min(1, Math.abs(this.vel) / 2400), ms, 300);
    this.calm = ease(this.calm, idle > CALM_AFTER_MS ? 0.35 : 1, ms, idle > CALM_AFTER_MS ? 1200 : 500);
    this.emitFill(this.fillOf(this.p));
    this.patternOffset += dt * 5; // the caustics drift 5 px/s
    this.particles(now, dt);

    const settling = this.p !== this.pTarget || Math.abs(this.ampK - 1) > 0.01
      || Math.abs(this.vh - this.vhTarget) > 0.5 || this.drops.length > 0;
    return settling || idle < IDLE_SLEEP_MS;
  }

  fillOf(p) { return 0.06 + 0.94 * p; }

  emitFill(f) {
    const pct = Math.round(f * 100);
    if (pct !== this.lastFill) { this.lastFill = pct; this.onFill?.(pct); }
  }

  // Waterline y (px from the top of the visible viewport) for the live tide.
  liveY() {
    const low = this.vh * 0.94; // where the preloader drains to: the foot of the first screen
    const high = this.headerH + 10; // full: just under the header, the glass's rim
    return lerp(low, high, this.p);
  }

  slope() {
    // pointer: up to ~4 deg toward the pointer; gyro: the water stays level as the phone tips
    return Math.tan(this.gyro ? -this.tilt * 0.3 : this.tilt * 0.07);
  }

  amp() { return this.ampK * this.calm; }

  particles(now, dt) {
    const { W } = this;
    const y0 = this.liveY();
    const slope = this.slope();
    const a = (TAU * this.waveT) / WAVE_CYCLE;
    const k = this.amp();
    const surf = (x) => y0 + slope * (x - W / 2) + k * front(x, a);
    const speed = Math.abs(this.vel);

    // Droplets: only a fast flick throws them, only on capable devices, at most ~40 px high.
    if (this.capable && !this.degraded && speed > 1400 && this.drops.length < 36) {
      const n = Math.min(3, Math.ceil(speed / 1400));
      for (let i = 0; i < n; i++) {
        const x = Math.random() * W;
        this.drops.push({ x, y: surf(x) - 2, vx: (Math.random() - 0.5) * 60 - slope * 80, vy: -(140 + Math.random() * Math.min(220, speed * 0.06)), r: 1.5 + Math.random() * 1.7 });
      }
    }
    this.drops = this.drops.filter((d) => {
      d.vy += 1600 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      return !(d.vy > 0 && d.y > surf(d.x) + 2);
    });

    // Bubbles: two depths, slow, sparse; only once there is some water on screen, and none
    // spawn once the page has been left alone for a while.
    if (this.capable && !this.degraded && this.vh - y0 > 90 && now - this.lastInput < CALM_AFTER_MS) {
      this.bubbleClock += dt;
      if (this.bubbleClock > 1.1 && this.bubbles.length < 14) {
        this.bubbleClock = 0;
        const near = Math.random() < 0.4;
        this.bubbles.push({ x: Math.random() * W, y: this.vh + 8, ph: Math.random() * TAU, near, r: near ? 2 + Math.random() * 2 : 1 + Math.random() * 0.6, s: near ? 26 + Math.random() * 16 : 10 + Math.random() * 8 });
      }
    }
    this.bubbles = this.bubbles.filter((b) => {
      b.y -= b.s * dt;
      return b.y > surf(b.x) + (b.near ? 8 : 14);
    });
  }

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

  // Caustic light inside the current path (a faint drift of streaks in the ink).
  texture() {
    if (!this.pattern || !this.c.causticAlpha) return;
    const { ctx } = this;
    this.pattern.setTransform?.(new DOMMatrix([1, 0, 0, 1, (this.patternOffset % 256) + this.tilt * 18, 0]));
    ctx.save();
    ctx.globalAlpha = this.c.causticAlpha;
    ctx.fillStyle = this.pattern;
    ctx.fill();
    ctx.restore();
  }

  // The ink itself, used by every mode so the frame after the handoff is the frame before
  // it: the #165 back wave as a 0.45 band, the front wave solid, caustics, the meniscus.
  inkBody(f, b) {
    const { ctx, c } = this;
    this.region(b, 1);
    ctx.globalAlpha = BACK_ALPHA; ctx.fillStyle = c.ink; ctx.fill(); ctx.globalAlpha = 1;
    this.region(f, 1);
    ctx.fillStyle = c.ink; ctx.fill();
    this.texture();
    this.line((x) => f(x) + 2);
    ctx.lineWidth = 1.25; ctx.strokeStyle = c.meniscus; ctx.stroke();
  }

  draw(now) {
    const { ctx, W, H, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const a = (TAU * this.waveT) / WAVE_CYCLE;
    const slope = this.slope();
    const tiltAt = (x) => slope * (x - W / 2);

    if (this.mode === 'preload') {
      const y = this.fillY(this.pre.shown);
      ctx.fillStyle = this.c.paper; ctx.fillRect(0, 0, W, H);
      const f = (x) => y + tiltAt(x) + 1.4 * front(x, a);
      this.inkBody(f, (x) => y - BACK_LIFT + tiltAt(x) + 1.4 * back(x, a));
      this.drawCount(f, this.pre.num, true);
      return;
    }

    if (this.mode === 'drain') {
      // #019: the surface falls from where the count left it to the live level. Above it the
      // canvas is clear, so the real page is what you see; a wet film trails the surface.
      const d = this.drain;
      const t = clamp01((now - d.start) / DRAIN_MS);
      const s = eIOs(t);
      const y = lerp(d.fromY, this.liveY(), s);
      const k = lerp(1.4, 1, s) * this.amp();
      const e = EDGE_K * Math.sin(Math.PI * clamp01(s * 1.05));
      const u = (now - d.start) / 1000;
      const f = (x) => y + tiltAt(x) + k * front(x, a) + e * edge019(x, u, 0);
      const b = (x) => y - BACK_LIFT + tiltAt(x) + k * back(x, a) + e * edge019(x, u + 1, 1);
      ctx.clearRect(0, 0, W, H);
      const wet = 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.15));
      if (wet > 0.005) {
        const g = ctx.createLinearGradient(0, y - FILM_PX, 0, y + 16);
        g.addColorStop(0, this.c.film0);
        g.addColorStop(1, this.c.film1);
        this.region(f, -1);
        ctx.save(); ctx.clip();
        ctx.globalAlpha = wet / 0.2;
        ctx.fillStyle = g; ctx.fillRect(0, y - FILM_PX - 40, W, FILM_PX + 120);
        ctx.restore();
      }
      this.inkBody(f, b);
      this.drawCount(f, d.num, false);
      return;
    }

    // live: the ink under the page (the canvas sits behind the content now)
    ctx.clearRect(0, 0, W, H);
    const y0 = this.liveY(), k = this.amp();
    const f = (x) => y0 + tiltAt(x) + k * front(x, a);
    this.inkBody(f, (x) => y0 - BACK_LIFT + tiltAt(x) + k * back(x, a));
    this.drawParticles(f);
  }

  drawParticles(f) {
    const { ctx, c } = this;
    if (this.drops.length) {
      ctx.fillStyle = c.drop;
      ctx.beginPath();
      for (const d of this.drops) {
        ctx.moveTo(d.x + d.r, d.y);
        ctx.ellipse(d.x, d.y, d.r, d.r * (1 + Math.min(0.8, Math.abs(d.vy) * 0.002)), 0, 0, TAU);
      }
      ctx.fill();
    }
    if (this.bubbles.length) {
      ctx.lineWidth = 1;
      for (const b of this.bubbles) {
        const x = b.x + Math.sin(b.y * 0.04 + b.ph) * 3 + this.tilt * (b.near ? 12 : 4); // near ones parallax more
        if (b.y < f(x) + (b.near ? 8 : 14)) continue;
        ctx.strokeStyle = b.near ? c.bubbleNear : c.bubbleFar;
        ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, TAU); ctx.stroke();
      }
    }
  }

  // Preloader level → surface y. 1 means the whole screen, waves included.
  fillY(f) { return lerp(this.vh + 24, -28, f); }

  // #089's logo, number and label. Above the ink they read ink-on-paper (outlined); the part
  // of each glyph under the surface is drawn again in the paper colour (the prototype's
  // difference flip, done with a clip so the colours stay exactly the palette's). During the
  // drain only the part still under the ink is drawn: above the surface is the real page.
  drawCount(f, alpha, abovePaper) {
    const { ctx, W, c, vh } = this;
    const size = Math.round(Math.max(72, Math.min(176, W * 0.14)));
    const cx = W / 2, cy = vh * 0.47;
    const fill = this.mode === 'drain' ? this.drain.fromFill : this.pre.shown;
    const num = String(Math.round(fill * 100)).padStart(3, '0');
    const sink = (1 - alpha) * 18; // the number settles into the ink as it fades
    const paint = (under) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      if (alpha > 0.01) {
        ctx.globalAlpha = alpha;
        ctx.font = `700 ${size}px ${this.font}`;
        if (under) { ctx.fillStyle = c.onInk; ctx.fillText(num, cx, cy + size * 0.36 + sink); }
        else { ctx.lineWidth = 1.5; ctx.strokeStyle = c.fg; ctx.strokeText(num, cx, cy + size * 0.36 + sink); }
        ctx.font = `500 13px ${c.mono}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = '2.6px';
        ctx.fillStyle = under ? c.onInkMuted : c.muted;
        ctx.fillText('LOADING', cx, cy + size * 0.36 + 34 + sink);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.globalAlpha = 1;
      }
      const m = this.mark; // drawn exactly over the header's AJ mark: the shared element
      if (m) {
        ctx.beginPath(); ctx.roundRect(m.x, m.y, m.w, m.h, 10);
        ctx.fillStyle = under ? c.markUnderBg : c.fg; ctx.fill();
        ctx.font = `600 13px ${c.mono}`;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = under ? c.markUnderFg : c.paper;
        ctx.fillText('AJ', m.x + m.w / 2, m.y + m.h / 2 + 0.5);
      }
    };
    if (abovePaper) paint(false);
    ctx.save();
    this.region(f, 1); ctx.clip();
    paint(true);
    ctx.restore();
  }
}
