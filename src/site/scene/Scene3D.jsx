import { useEffect, useRef } from 'react';
import { STATION_COUNT, createScene, drawFrame, guideAt } from './engine';

// The 3D view's backdrop: one fixed canvas behind the whole page. Each section has a station
// (engine.js); the reading line's place among the sections sets where the camera is, the guide
// leads it there, the pointer leans it a little, and time adds idle motion. It draws only while
// the tab is visible and re-reads the palette when the theme changes.
const SECTIONS = ['top', 'experience', 'projects', 'skills', 'recommendations', 'contact'];
const TRAVEL = 0.32; // the share of each section, at its end, spent moving to the next station

// Mixes two #rrggbb colours (k of b into a).
const mixHex = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return a;
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
};

// The palette, read from the page. The scene's quiet lines sit between the page and the muted
// text colour, so they hold up on the light page as well as the dark one.
const readColors = () => {
  const cs = getComputedStyle(document.documentElement);
  const get = (name) => cs.getPropertyValue(name).trim();
  const bg = get('--bg');
  const light = document.documentElement.dataset.theme === 'light';
  return {
    text: get('--text'), muted: get('--muted'), accent: get('--accent'),
    line: mixHex(bg, get('--muted'), light ? 0.45 : 0.4),
    bad: get('--bad'), ok: get('--ok'), surface: get('--surface'), surface2: get('--surface2'),
  };
};

export default function Scene3D() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;
    const scene = createScene();
    let colors = readColors();
    let W = 0; let H = 0; let frame = 0; let tops = [];
    const look = [0, 0]; const aim = [0, 0];
    const trail = [];
    const start = performance.now();
    // Reduced motion: the scene follows the scroll but nothing moves on its own.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const measure = () => {
      const y = window.scrollY;
      tops = SECTIONS.map((id) => { const el = document.getElementById(id); return el ? el.getBoundingClientRect().top + y : Infinity; });
      tops.push(document.documentElement.scrollHeight);
    };
    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 1.5 : 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measure();
    };
    // Where the reading line (40% down the screen) sits among the sections, in stations.
    const stationAt = () => {
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      if (atBottom) return STATION_COUNT - 1;
      const y = window.scrollY + window.innerHeight * 0.4;
      for (let i = 0; i < SECTIONS.length; i += 1) {
        if (y < tops[i + 1]) {
          const f = Math.max(0, (y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]));
          return Math.min(STATION_COUNT - 1, i + Math.max(0, (f - (1 - TRAVEL)) / TRAVEL));
        }
      }
      return STATION_COUNT - 1;
    };
    const tick = (now) => {
      const t = still ? 0 : (now - start) / 1000;
      look[0] += (aim[0] - look[0]) * 0.05; look[1] += (aim[1] - look[1]) * 0.05;
      const s = stationAt();
      trail.unshift(guideAt(s, t, still));
      if (trail.length > 16) trail.pop();
      drawFrame(ctx, scene, { W, H, s, t, colors, look, trail, still });
      frame = requestAnimationFrame(tick);
    };
    const run = () => { cancelAnimationFrame(frame); if (!document.hidden) frame = requestAnimationFrame(tick); };
    const onPointer = (e) => { if (e.pointerType === 'mouse') { aim[0] = (e.clientX / W) * 2 - 1; aim[1] = (e.clientY / H) * 2 - 1; } };
    const themeWatch = new MutationObserver(() => { colors = readColors(); });
    const layoutWatch = window.ResizeObserver ? new ResizeObserver(measure) : null;

    resize(); run();
    layoutWatch?.observe(document.body);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', run);
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      cancelAnimationFrame(frame);
      layoutWatch?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', run);
      themeWatch.disconnect();
    };
  }, []);

  return (
    <div className="scene" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
