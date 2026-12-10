// Motion Prompt #153 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#153
//
// "3D tilt on hover", ported from one card to every letter of the hero headline, plus
// the lamp the letters turn toward and the field of ticks that points at it.
//
// Kept from #153: the tilt limit (0.32 rad, about 18°), the viewer distance
// (perspective 520px), the sign (the side under the lamp tips away, so each letter
// faces it), and the 0.4 s cubic ease-out ramp when steering starts and stops. The
// floor shadow that "shifts up to 10 px against the tilt" becomes each letter's
// crisp text-shadow, scaled down from the 132px card and kept faint (0.05em).
// Adapted: the card centre becomes each letter's centre; the offset is normalised by a
// reach of 4.6em (16px per degree on the 64px headline, the prototype's reading-safe
// response) instead of the card's half size; the demo cursor becomes the real pointer,
// a touch point (3 s), or the gyroscope; with nobody steering, the lamp is the page's
// own sun (or moon) and drifts slowly around it at 40% intensity.
//
// Performance: letter centres, tick positions and the sun are measured once (and on
// resize, font load and theme change) from offset* values, which ignore transforms.
// The loop only writes transforms, text-shadows and canvas pixels; it runs only while
// the hero is on screen and the tab is visible, at 30 fps while idling.

const MAX_DEG = 0.32 * (180 / Math.PI); // #153: 0.32 rad
const PERSPECTIVE = 520; // #153: viewer distance, px
const RAMP_MS = 400; // #153: tilt ramps in/out over 0.4 s (cubic ease-out)
const REACH_EM = 4.6; // offset (in headline em) that saturates the tilt
const SHADOW_EM = 0.05; // #153's floor shadow (10px on a 132px card), kept faint: 3px on the 64px headline
const IDLE = 0.4; // share of full tilt when nobody is steering
const LAMP_TAU = 84; // ms, pointer smoothing (the prototype's 0.18 per 60 fps frame)
const LETTER_TAU = 75; // ms, per-letter smoothing (the prototype's 0.2 per 60 fps frame)
const TOUCH_HOLD = 3000; // ms a touch point keeps steering
const DRIFT_X_MS = 13000; // idle drift cycles: slow, never under 6 s
const DRIFT_Y_MS = 17000;
const TICK_LEN = 11; // px
const WARM_R = 170; // px around the lamp where ticks take its light
const HALO_R = 38; // px kept clear around the lamp itself
const TAU = Math.PI * 2;
const QUIET = '.hero-eyebrow, .hero-lede, .hero-proof, .hero-ctas, .hero-map .map';

const clamp = (value, min = -1, max = 1) => Math.min(max, Math.max(min, value));
const easeOutCubic = (x) => 1 - (1 - x) ** 3;

function gyroPolicyAllows() {
  const policy = document.permissionsPolicy || document.featurePolicy;
  if (!policy || typeof policy.allowsFeature !== 'function') return true;
  return policy.allowsFeature('accelerometer') && policy.allowsFeature('gyroscope');
}

export function createFollow({ hero, title, canvas, onGyroAsk }) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const forcedColors = window.matchMedia('(forced-colors: active)');
  const coarse = window.matchMedia('(pointer: coarse)');
  const connection = navigator.connection;
  const limitedDevice =
    navigator.deviceMemory <= 3 ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);
  const context = canvas.getContext('2d');

  const letters = Array.from(title.querySelectorAll('.ft-l'), (el) => ({
    el, cx: 0, cy: 0, rx: 0, ry: 0, wrx: 0, wry: 0, wsx: 0, wsy: 0,
  }));

  let started = false; // the intro allows motion
  let live = false; // motion allowed by the user's settings and the device
  let overBudget = false;
  let destroyed = false;
  let onScreen = true;
  let frame = 0;
  let lastTime = 0; // last frame that wrote
  let lastFrame = 0; // last frame seen (for the over-budget sampling)
  let startTime = 0;
  let idleSkip = false;
  let samples = 0;
  let slowFrames = 0;
  let measured = false;
  let measureQueued = 0;

  // Geometry (hero-local px)
  let heroDocLeft = 0;
  let heroDocTop = 0;
  let width = 0;
  let height = 0;
  let fieldHeight = 0;
  let reach = 300;
  let shadowMax = 4;
  let titleCy = 0;
  let sun = { x: 0, y: 0 };
  let ticks = new Float32Array(0);
  let dimmed = new Uint8Array(0); // ticks behind the headline: never lit, never stretched
  let dpr = 1;
  let colors = { tick: 'rgba(21,23,28,.12)', warm: '#c47f22' };

  // Input
  const steer = { x: 0, y: 0, rawX: 0, rawY: 0, mouse: false, touchUntil: 0 };
  const gyro = { on: false, x: 0, y: 0, b0: null };
  const ramp = { from: 0, to: 0, start: 0 };
  const lamp = { x: 0, y: 0, init: false };
  const home = { x: 0, y: 0 };

  // --- Measurement (layout reads, never inside the write loop) ------------------------
  function readSun(heroRect) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const orb = document.querySelector('.sunset-orbit__body');
    if (orb && orb.getClientRects().length) {
      const r = orb.getBoundingClientRect();
      if (r.width > 0) return { x: r.left + r.width / 2 - heroRect.left, y: r.top + r.height / 2 - heroRect.top };
    }
    return { x: width * (isDark ? 0.2 : 0.8), y: 110 };
  }

  function measure() {
    measureQueued = 0;
    if (destroyed) return;
    const heroRect = hero.getBoundingClientRect();
    const titleRect = title.getBoundingClientRect();
    heroDocLeft = heroRect.left + window.scrollX;
    heroDocTop = heroRect.top + window.scrollY;
    width = heroRect.width;
    height = heroRect.height;
    const fontSize = parseFloat(window.getComputedStyle(title).fontSize) || 64;
    reach = REACH_EM * fontSize;
    shadowMax = SHADOW_EM * fontSize;
    const titleLeft = titleRect.left - heroRect.left;
    const titleTop = titleRect.top - heroRect.top;
    titleCy = titleTop + titleRect.height / 2;
    for (const letter of letters) {
      letter.cx = titleLeft + letter.el.offsetLeft + letter.el.offsetWidth / 2;
      letter.cy = titleTop + letter.el.offsetTop + letter.el.offsetHeight / 2;
    }
    sun = readSun(heroRect);

    const styles = window.getComputedStyle(hero);
    colors = {
      tick: styles.getPropertyValue('--ft-tick').trim() || colors.tick,
      warm: styles.getPropertyValue('--ft-glow').trim() || colors.warm,
    };

    // The field covers the hero down to a little past the first screen. Ticks keep
    // out of small text (eyebrow, lede, proof, buttons) and from under the map card;
    // behind the headline they stay (like the old dot grid) but never light up or
    // stretch, so the lamp's light never runs through the letters.
    fieldHeight = Math.round(Math.min(height, window.innerHeight * 1.25));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(fieldHeight * dpr);
    canvas.style.height = `${fieldHeight}px`;
    const quiet = Array.from(hero.querySelectorAll(QUIET), (element) => {
      const r = element.getBoundingClientRect();
      return [r.left - heroRect.left - 8, r.top - heroRect.top - 8, r.right - heroRect.left + 8, r.bottom - heroRect.top + 8];
    });
    const gap = width < 640 ? 34 : 40;
    const cols = Math.ceil(width / gap);
    const rows = Math.ceil(fieldHeight / gap);
    const offsetX = (width - (cols - 1) * gap) / 2;
    const headline = [titleLeft - 4, titleTop - 4, titleLeft + titleRect.width + 4, titleTop + titleRect.height + 4];
    const points = [];
    const flags = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = offsetX + col * gap;
        const y = gap / 2 + row * gap;
        if (quiet.some(([l, t, r, b]) => x > l && x < r && y > t && y < b)) continue;
        points.push(x, y);
        flags.push(x > headline[0] && x < headline[2] && y > headline[1] && y < headline[3] ? 1 : 0);
      }
    }
    ticks = Float32Array.from(points);
    dimmed = Uint8Array.from(flags);
    measured = true;
    if (!lamp.init) {
      lamp.x = home.x = sun.x;
      lamp.y = home.y = sun.y;
      lamp.init = true;
    }
    // Resizing the canvas cleared it: repaint now so no frame is ever blank.
    if (live && started) {
      drawField(lamp.x, lamp.y);
      wake();
    } else {
      drawField(sun.x, sun.y);
    }
    canvas.dataset.ready = '';
  }

  function queueMeasure() {
    if (!measureQueued && !destroyed) measureQueued = window.requestAnimationFrame(measure);
  }

  // --- Drawing ----------------------------------------------------------------------
  function drawField(lx, ly) {
    if (!context || !ticks.length) return;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, fieldHeight);
    const base = new Path2D();
    const warm = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < ticks.length; i += 2) {
      const x = ticks[i];
      const y = ticks[i + 1];
      const dx = lx - x;
      const dy = ly - y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < HALO_R) continue;
      const dim = dimmed[i / 2];
      const half = (TICK_LEN * (dim ? 0.75 : clamp(240 / (distance + 60), 0.75, 1.5))) / 2;
      const ux = (dx / distance) * half;
      const uy = (dy / distance) * half;
      const warmth = dim ? 0 : 1 - distance / WARM_R;
      const path = warmth > 0.66 ? warm[2] : warmth > 0.33 ? warm[1] : warmth > 0 ? warm[0] : base;
      path.moveTo(x - ux, y - uy);
      path.lineTo(x + ux, y + uy);
    }
    context.lineCap = 'round';
    context.lineWidth = 1.5;
    context.globalAlpha = 1;
    context.strokeStyle = colors.tick;
    context.stroke(base);
    context.strokeStyle = colors.warm;
    [0.3, 0.5, 0.75].forEach((alpha, index) => {
      context.globalAlpha = alpha;
      context.stroke(warm[index]);
    });
    context.globalAlpha = 1;
  }

  function writeLetters(intensity, dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt / LETTER_TAU);
    let moving = false;
    for (const letter of letters) {
      const nx = clamp((lamp.x - letter.cx) / reach);
      const ny = clamp((lamp.y - letter.cy) / reach);
      const targetY = nx * MAX_DEG * intensity;
      const targetX = -ny * MAX_DEG * intensity;
      letter.ry += (targetY - letter.ry) * k;
      letter.rx += (targetX - letter.rx) * k;
      if (Math.abs(targetY - letter.ry) > 0.05 || Math.abs(targetX - letter.rx) > 0.05) moving = true;
      if (Math.abs(letter.ry - letter.wry) > 0.03 || Math.abs(letter.rx - letter.wrx) > 0.03) {
        letter.wry = letter.ry;
        letter.wrx = letter.rx;
        letter.el.style.transform =
          `perspective(${PERSPECTIVE}px) rotateX(${letter.rx.toFixed(2)}deg) rotateY(${letter.ry.toFixed(2)}deg)`;
      }
      // The shadow falls away from the lamp, in proportion to the tilt (#153).
      const sx = Math.round((-letter.ry / MAX_DEG) * shadowMax * 10) / 10;
      const sy = Math.round((letter.rx / MAX_DEG) * shadowMax * 10) / 10;
      if (sx !== letter.wsx || sy !== letter.wsy) {
        letter.wsx = sx;
        letter.wsy = sy;
        letter.el.style.textShadow = `${sx}px ${sy}px 0 var(--ft-shadow)`;
      }
    }
    return moving;
  }

  function resetLetters() {
    for (const letter of letters) {
      letter.el.style.transform = '';
      letter.el.style.textShadow = '';
      letter.rx = letter.ry = letter.wrx = letter.wry = letter.wsx = letter.wsy = 0;
    }
  }

  // --- Loop -------------------------------------------------------------------------
  function steering(now) {
    return gyro.on || steer.mouse || now < steer.touchUntil;
  }

  function rampValue(now) {
    const progress = clamp((now - ramp.start) / RAMP_MS, 0, 1);
    return ramp.from + (ramp.to - ramp.from) * easeOutCubic(progress);
  }

  function setSteering(on, now) {
    const target = on ? 1 : 0;
    if (ramp.to === target) return;
    ramp.from = rampValue(now);
    ramp.to = target;
    ramp.start = now;
  }

  function tick(now) {
    frame = 0;
    if (!live || !started || !onScreen || document.hidden || destroyed) {
      lastFrame = 0;
      lastTime = 0;
      return;
    }

    // Over-budget guard on touch devices (same thresholds as SunsetSky).
    const elapsed = lastFrame ? now - lastFrame : 0;
    lastFrame = now;
    if (coarse.matches && elapsed > 0 && elapsed < 90) {
      samples += 1;
      if (elapsed > 24) slowFrames += 1;
      if (samples === 20) {
        if (slowFrames >= 14) {
          overBudget = true;
          goStill(false);
          return;
        }
        samples = 0;
        slowFrames = 0;
      }
    }

    setSteering(steering(now), now);
    const q = rampValue(now);
    const resting = q === 0 && ramp.to === 0 && now - startTime > RAMP_MS;

    // Idle at 30 fps: the drift is slow, half the frames are enough.
    if (resting) {
      idleSkip = !idleSkip;
      if (idleSkip) {
        frame = window.requestAnimationFrame(tick);
        return;
      }
    }
    const dt = lastTime ? Math.min(now - lastTime, 64) : 16.7;
    lastTime = now;

    if (gyro.on) {
      steer.rawX = width * (0.5 + 0.5 * gyro.x);
      steer.rawY = titleCy + gyro.y * Math.max(160, height * 0.3);
    }
    const kLamp = 1 - Math.exp(-dt / LAMP_TAU);
    steer.x += (steer.rawX - steer.x) * kLamp;
    steer.y += (steer.rawY - steer.y) * kLamp;

    // With nobody steering the lamp is the sun (the moon in dark theme). A theme switch
    // moves it across the sky, so it glides there instead of jumping.
    const kSun = 1 - Math.exp(-dt / 500);
    home.x += (sun.x - home.x) * kSun;
    home.y += (sun.y - home.y) * kSun;
    const t = now - startTime;
    const idleX = home.x + width * 0.1 * Math.sin((TAU * t) / DRIFT_X_MS);
    const idleY = home.y + Math.min(height, window.innerHeight) * 0.12 * Math.sin((TAU * t) / DRIFT_Y_MS);
    lamp.x = idleX + (steer.x - idleX) * q;
    lamp.y = idleY + (steer.y - idleY) * q;

    // The tilt itself ramps in over #153's 0.4 s when the follow starts.
    const arrive = easeOutCubic(clamp(t / RAMP_MS, 0, 1));
    writeLetters((IDLE + (1 - IDLE) * q) * arrive, dt, false);
    drawField(lamp.x, lamp.y);
    frame = window.requestAnimationFrame(tick);
  }

  function wake() {
    if (!frame && live && started && onScreen && !document.hidden && measured && !destroyed) {
      lastTime = 0;
      lastFrame = 0;
      frame = window.requestAnimationFrame(tick);
    }
  }

  function sleep() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    lastFrame = 0;
  }

  // Still: no loop. With reduced motion / forced colours the headline goes flat (the
  // composed state); when a slow phone runs over budget it freezes where it is.
  function goStill(flatten) {
    live = false;
    sleep();
    hero.classList.remove('ft-live');
    if (flatten) resetLetters();
    if (measured) drawField(sun.x, sun.y);
  }

  function syncMotion() {
    const allowed = !reduceMotion.matches && !forcedColors.matches && !connection?.saveData && !limitedDevice && !overBudget;
    if (!allowed) {
      goStill(reduceMotion.matches || forcedColors.matches);
    } else if (!live) {
      live = true;
      if (started) hero.classList.add('ft-live');
      wake();
    }
  }

  // --- Input ------------------------------------------------------------------------
  function toLocal(event) {
    return {
      x: event.clientX + window.scrollX - heroDocLeft,
      y: event.clientY + window.scrollY - heroDocTop,
    };
  }

  function onPointer(event) {
    if (!live || gyro.on) return;
    const { x, y } = toLocal(event);
    const now = performance.now();
    if (!steering(now)) {
      // Entering: the lamp starts from the pointer, the ramp carries it there.
      steer.x = x;
      steer.y = y;
    }
    steer.rawX = x;
    steer.rawY = y;
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') steer.mouse = true;
    else steer.touchUntil = now + TOUCH_HOLD;
    wake();
  }

  function onLeave(event) {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen') steer.mouse = false;
  }

  function onOrientation(event) {
    if (event.gamma == null || event.beta == null) return;
    if (gyro.b0 == null) gyro.b0 = event.beta;
    else gyro.b0 += (event.beta - gyro.b0) * 0.004; // the "level" follows how the phone is held
    gyro.x = clamp(event.gamma / 25);
    gyro.y = clamp((event.beta - gyro.b0) / 25);
    if (!gyro.on) {
      gyro.on = true;
      wake();
    }
  }

  let gyroListening = false;
  function listenGyro() {
    if (gyroListening) return;
    gyroListening = true;
    window.addEventListener('deviceorientation', onOrientation);
  }

  // Gyro: phones only, only where the permissions policy allows the sensors. iOS needs
  // an explicit tap (requestPermission); elsewhere it starts by itself.
  const Orientation = window.DeviceOrientationEvent;
  const gyroPossible = coarse.matches && !!Orientation && gyroPolicyAllows();
  const gyroNeedsTap = gyroPossible && typeof Orientation.requestPermission === 'function';

  function askGyro() {
    if (!gyroNeedsTap) return Promise.resolve(false);
    return Orientation.requestPermission()
      .then((state) => {
        if (state === 'granted') listenGyro();
        return state === 'granted';
      })
      .catch(() => false);
  }

  // --- Observers --------------------------------------------------------------------
  const resizeObserver = new ResizeObserver(queueMeasure);
  resizeObserver.observe(hero);
  resizeObserver.observe(title);
  const intersection = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) wake();
    else sleep();
  });
  intersection.observe(hero);
  const onVisibility = () => (document.hidden ? sleep() : wake());
  document.addEventListener('visibilitychange', onVisibility);
  document.fonts?.ready.then(queueMeasure);
  for (const preference of [reduceMotion, forcedColors, connection]) {
    preference?.addEventListener?.('change', syncMotion);
  }
  hero.addEventListener('pointermove', onPointer, { passive: true });
  hero.addEventListener('pointerdown', onPointer, { passive: true });
  hero.addEventListener('pointerleave', onLeave, { passive: true });

  syncMotion();
  queueMeasure();

  return {
    // Called once the intro has handed over (or straight away when there is none).
    start() {
      if (started || destroyed) return;
      started = true;
      startTime = performance.now();
      if (live) {
        hero.classList.add('ft-live');
        if (gyroPossible && !gyroNeedsTap) listenGyro();
        if (gyroNeedsTap) onGyroAsk?.(true);
      }
      wake();
    },
    remeasure: queueMeasure,
    askGyro,
    destroy() {
      destroyed = true;
      sleep();
      if (measureQueued) window.cancelAnimationFrame(measureQueued);
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const preference of [reduceMotion, forcedColors, connection]) {
        preference?.removeEventListener?.('change', syncMotion);
      }
      hero.removeEventListener('pointermove', onPointer);
      hero.removeEventListener('pointerdown', onPointer);
      hero.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('deviceorientation', onOrientation);
      hero.classList.remove('ft-live');
      resetLetters();
    },
  };
}
