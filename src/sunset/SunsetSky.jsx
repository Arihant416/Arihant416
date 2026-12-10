// Scroll-driven sky, in three depths. Far: stars (dark) and the cloud bank. Mid: the sun (light)
// or moon (dark) with its glow. Near: the horizon scene (depth/SunsetHorizon) between Projects and
// Experience. The body's arc now ends behind that scene's ridge: it reaches the ridge while the
// scene is pinned at the bottom of the viewport, so you watch it go down, then it is held just
// under the ridge (hidden) and its glow fades as the land carries it away.
import { useLayoutEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { isLimitedDevice, sunAnchor, useIntroDone } from './intro';
import { CLEAR_RADII, FAR_CREST, HIDE_RADII, RIDGE, measureBand, pinRange, sceneTopOnScreen } from './depth/geometry';
import './sunset-sky.css';

const clamp = (value) => Math.max(0, Math.min(1, value));
const SCROLL_RESPONSE_MS = 68;

function ease(start, end, progress) {
  const t = clamp((progress - start) / (end - start));
  return t * t * (3 - 2 * t);
}

export default function SunsetSky() {
  const { isDark } = useTheme();
  const introDone = useIntroDone();
  const skyRef = useRef(null);
  const bodyRef = useRef(null);
  const emberRef = useRef(null);
  const starsRef = useRef(null);
  const cloudsRef = useRef(null);

  useLayoutEffect(() => {
    const sky = skyRef.current;
    const body = bodyRef.current;
    const ember = emberRef.current;
    const stars = starsRef.current;
    const clouds = cloudsRef.current;
    const page = sky.parentElement;
    const horizon = page.querySelector(isDark ? '#skills' : '#recommendations');
    const night = page.querySelector('#recommendations');
    const header = page.querySelector('.spatial-header');
    const band = page.querySelector('.sunset-horizon');
    const glow = band?.querySelector('.sunset-horizon__glow');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const forcedColors = window.matchMedia('(forced-colors: active)');
    const touch = window.matchMedia('(pointer: coarse)');
    const connection = navigator.connection;

    if (isLimitedDevice() || !window.ResizeObserver) return;

    let frame = 0;
    let active = false;
    let overBudget = false;
    let current = 0;
    let target = 0;
    let lastTime = 0;
    let samples = 0;
    let slowFrames = 0;
    let width = 0;
    let height = 0;
    let radius = 0;
    let startY = 0;
    let arcEndY = 0;
    let endY = 0;
    let bodyEnd = 1;
    let skyEnd = 1;
    let scrollCap = 1;
    let pinStart = 0;
    let pinEnd = 0;
    let setStartY = 0;
    let setSpeed = 0;
    let geo = null;

    const goStill = () => {
      active = false;
      sunAnchor.live = false;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      [body, ember, clouds, stars, glow].forEach((element) => element?.removeAttribute('style'));
      delete sky.dataset.motion;
    };

    function render(scroll, real) {
      const distance = clamp(scroll / bodyEnd);
      const narrow = width < 768;
      const drift = distance * (1.38 - 0.38 * distance);
      const descent = distance * (0.24 + 0.76 * distance);
      const startX = narrow ? 0.86 : 0.77;
      // With a horizon to set behind, the body ends on screen (8% in from the edge) so you see
      // it go down; without one it keeps the original exit past the edge.
      const endX = geo ? 0.92 : isDark ? 1.05 : 1;
      const path = startX + (endX - startX) * drift;
      const x = width * (isDark ? 1 - path : path);
      let y = startY + (arcEndY - startY) * descent;
      if (geo && scroll > pinStart) {
        // The pin: the arc has brought the body just above the far ridge; it now sinks to
        // the hiding line, leaving the arc at the arc's own speed and gathering pace (sun
        // going down), reaching the line as the scene lets go.
        const t = clamp((scroll - pinStart) / (pinEnd - pinStart));
        const travel = endY - setStartY;
        const start = Math.min(setSpeed * (pinEnd - pinStart), travel);
        y = setStartY + start * t + (travel - start) * t * t;
      }
      const base = narrow ? 0.78 : 0.94;
      let opacity;

      if (geo) {
        const sceneTop = sceneTopOnScreen(real, window.innerHeight, geo);
        // Held just under the ridge once the land reaches it, so it rides away hidden.
        const lockY = sceneTop + geo.height * RIDGE + radius * HIDE_RADII;
        const below = Math.max(0, y - lockY);
        y = Math.min(y, lockY);
        // Over the text columns the body dims to a ghost, so muted 13 px labels it passes behind
        // keep 4.5:1 (worst case: #9aa1ae over the moon's core, #5b6578 over the sun's rim). It
        // is back at full strength once it is down in the scene's sky, where there is no text.
        const inSky = clamp((y - sceneTop + height * 0.05) / (height * 0.09));
        const low = isDark ? 0.12 : 0.16;
        const dim = 1 - (1 - low) * ease(0.04, 0.3, distance) * (1 - inSky);
        opacity = base * dim * (1 - ease(0, height * 0.22, below));
        if (!isDark) ember.style.opacity = (0.9 * ease(0.55, 1, distance)).toFixed(3);
        if (glow) glow.style.opacity = (0.35 + 0.65 * ease(0.72, 1, distance)).toFixed(3);
      } else {
        opacity = base * (1 - ease(0.29, 0.99, distance));
      }

      body.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      body.style.opacity = opacity.toFixed(3);
      sunAnchor.x = x;
      sunAnchor.y = y;
      sunAnchor.opacity = opacity;
      sunAnchor.live = true;

      const nightProgress = clamp(scroll / skyEnd);
      if (isDark) {
        stars.style.opacity = 0.76 - 0.3 * ease(0.49, 1, nightProgress);
      }
      clouds.style.opacity = isDark
        ? 0.34 + 0.4 * ease(0.12, 0.87, nightProgress)
        : 0.47 + 0.13 * ease(0, 0.43, nightProgress) - 0.32 * ease(0.48, 1, nightProgress);
      clouds.style.transform = `translate3d(${(width * 0.08 * nightProgress).toFixed(1)}px, ${(height * 0.055 * nightProgress).toFixed(1)}px, 0)`;
    }

    function paint(time) {
      frame = 0;
      const elapsed = lastTime ? time - lastTime : 0;
      if (touch.matches && !document.hidden && elapsed > 0 && elapsed < 90) {
        samples += 1;
        if (elapsed > 24) slowFrames += 1;
        if (samples === 20) {
          if (slowFrames >= 14) {
            overBudget = true;
            goStill();
            return;
          }
          samples = 0;
          slowFrames = 0;
        }
      }

      // The scene moves with native scroll, so near it the body must too: the smoothing eases
      // off over the screen before the pin and is gone by the time the ridge can reach it.
      const response = geo ? SCROLL_RESPONSE_MS * clamp((pinStart - target) / (height * 0.75)) : SCROLL_RESPONSE_MS;
      const delta = target - current;
      current = Math.abs(delta) < 0.75 || response < 1
        ? target
        : current + delta * (1 - Math.exp(-Math.min(elapsed || 16.7, 64) / response));
      render(current, target);
      if (current !== target) {
        lastTime = time;
        frame = window.requestAnimationFrame(paint);
      } else {
        lastTime = 0;
        samples = 0;
        slowFrames = 0;
      }
    }

    function onScroll() {
      target = Math.min(scrollCap, Math.max(0, window.scrollY));
      if (!frame && current !== target) {
        frame = window.requestAnimationFrame(paint);
      }
    }

    function measure() {
      if (!active) return;

      width = sky.clientWidth;
      height = sky.clientHeight;
      radius = body.offsetWidth / 2;
      startY = header.offsetHeight + (width < 768 ? body.offsetWidth * 0.3 : Math.min(height * 0.052, 50));
      const scroll = window.scrollY;
      const horizonEnd = Math.max(1, scroll + horizon.getBoundingClientRect().top - height * 0.27);
      skyEnd = isDark ? Math.max(horizonEnd, scroll + night.getBoundingClientRect().top - height * 0.3) : horizonEnd;
      geo = band?.dataset.mode === 'live' ? measureBand(band) : null;
      if (geo) {
        const viewport = window.innerHeight;
        const [start, end] = pinRange(viewport, geo);
        const pinnedTop = viewport - geo.height;
        pinStart = Math.max(1, start);
        pinEnd = Math.max(pinStart + 1, end);
        // The arc ends as the pin starts, with the body just clear of the far ridge; the pin
        // then takes it down to the hiding line under the near ridge.
        bodyEnd = pinStart;
        setStartY = pinnedTop + geo.height * FAR_CREST - radius * CLEAR_RADII;
        arcEndY = setStartY;
        setSpeed = (setStartY - startY) * 1.76 / pinStart; // d(descent)/d(distance) = 1.76 at 1
        endY = pinnedTop + geo.height * RIDGE + radius * HIDE_RADII;
        scrollCap = Math.max(skyEnd, pinEnd + height * 0.4);
      } else {
        bodyEnd = horizonEnd;
        arcEndY = height * 0.76;
        scrollCap = skyEnd;
      }
      current = target = Math.min(scrollCap, Math.max(0, scroll));
      render(current, target);
    }

    function syncMotion() {
      if (reduceMotion.matches || forcedColors.matches || connection?.saveData || overBudget) {
        goStill();
      } else if (!active) {
        active = true;
        sky.dataset.motion = 'live';
        measure();
        window.addEventListener('scroll', onScroll, { passive: true });
        // Mobile toolbars change the viewport height without resizing any observed element.
        window.addEventListener('resize', measure, { passive: true });
      }
    }

    const resize = new ResizeObserver(measure);
    resize.observe(sky);
    resize.observe(header);
    if (band) resize.observe(band);
    for (const section of page.querySelectorAll('main > section')) resize.observe(section);
    for (const preference of [reduceMotion, forcedColors, connection]) {
      preference?.addEventListener?.('change', syncMotion);
    }
    syncMotion();

    return () => {
      resize.disconnect();
      for (const preference of [reduceMotion, forcedColors, connection]) {
        preference?.removeEventListener?.('change', syncMotion);
      }
      goStill();
    };
  }, [isDark]);

  return (
    <div ref={skyRef} className="sunset-orbit" aria-hidden="true" data-intro={introDone ? undefined : 'hold'}>
      <div ref={starsRef} className="sunset-orbit__stars">
        <i className="sunset-orbit__twinkle" />
        <i className="sunset-orbit__twinkle sunset-orbit__twinkle--b" />
      </div>
      <div className="sunset-orbit__meteors">
        <span />
        <span />
      </div>
      <div ref={cloudsRef} className="sunset-orbit__clouds" />
      <div ref={bodyRef} className="sunset-orbit__body">
        <i ref={emberRef} className="sunset-orbit__ember" />
      </div>
    </div>
  );
}
