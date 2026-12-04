import { useLayoutEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import './sunset-sky.css';

const clamp = (value) => Math.max(0, Math.min(1, value));
const SCROLL_RESPONSE_MS = 68;

function ease(start, end, progress) {
  const t = clamp((progress - start) / (end - start));
  return t * t * (3 - 2 * t);
}

export default function SunsetSky() {
  const { isDark } = useTheme();
  const skyRef = useRef(null);
  const bodyRef = useRef(null);
  const starsRef = useRef(null);
  const cloudsRef = useRef(null);

  useLayoutEffect(() => {
    const sky = skyRef.current;
    const body = bodyRef.current;
    const stars = starsRef.current;
    const clouds = cloudsRef.current;
    const page = sky.parentElement;
    const horizon = page.querySelector(isDark ? '#skills' : '#recommendations');
    const night = page.querySelector('#recommendations');
    const header = page.querySelector('.spatial-header');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const forcedColors = window.matchMedia('(forced-colors: active)');
    const touch = window.matchMedia('(pointer: coarse)');
    const connection = navigator.connection;
    const limitedDevice =
      navigator.deviceMemory <= 3 ||
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);

    if (limitedDevice || !window.ResizeObserver) return;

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
    let startY = 0;
    let bodyEnd = 1;
    let skyEnd = 1;

    const goStill = () => {
      active = false;
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      [body, clouds, stars].forEach((element) => element.removeAttribute('style'));
      delete sky.dataset.motion;
    };

    function render(scroll) {
      const distance = clamp(scroll / bodyEnd);
      const narrow = width < 768;
      const drift = distance * (1.38 - 0.38 * distance);
      const descent = distance * (0.24 + 0.76 * distance);
      const startX = narrow ? 0.86 : 0.77;
      const endX = isDark ? 1.05 : 1;
      const path = startX + (endX - startX) * drift;
      const x = width * (isDark ? 1 - path : path);
      const y = startY + (height * 0.76 - startY) * descent;
      body.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      body.style.opacity = (narrow ? 0.78 : 0.94) * (1 - ease(0.29, 0.99, distance));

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

      const delta = target - current;
      current = Math.abs(delta) < 0.75
        ? target
        : current + delta * (1 - Math.exp(-Math.min(elapsed || 16.7, 64) / SCROLL_RESPONSE_MS));
      render(current);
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
      target = Math.min(skyEnd, Math.max(0, window.scrollY));
      if (!frame && current !== target) {
        frame = window.requestAnimationFrame(paint);
      }
    }

    function measure() {
      if (!active) return;

      width = sky.clientWidth;
      height = sky.clientHeight;
      startY = header.offsetHeight + (width < 768 ? body.offsetWidth * 0.3 : Math.min(height * 0.052, 50));
      const scroll = window.scrollY;
      bodyEnd = Math.max(1, scroll + horizon.getBoundingClientRect().top - height * 0.27);
      skyEnd = isDark ? Math.max(bodyEnd, scroll + night.getBoundingClientRect().top - height * 0.3) : bodyEnd;
      current = target = Math.min(skyEnd, Math.max(0, scroll));
      render(current);
    }

    function syncMotion() {
      if (reduceMotion.matches || forcedColors.matches || connection?.saveData || overBudget) {
        goStill();
      } else if (!active) {
        active = true;
        sky.dataset.motion = 'live';
        measure();
        window.addEventListener('scroll', onScroll, { passive: true });
      }
    }

    const resize = new ResizeObserver(measure);
    resize.observe(sky);
    resize.observe(header);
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
    <div ref={skyRef} className="sunset-orbit" aria-hidden="true">
      <div ref={starsRef} className="sunset-orbit__stars" />
      <div className="sunset-orbit__meteors">
        <span />
        <span />
      </div>
      <div ref={cloudsRef} className="sunset-orbit__clouds" />
      <div ref={bodyRef} className="sunset-orbit__body" />
    </div>
  );
}
