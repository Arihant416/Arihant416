import { useEffect, useRef } from 'react';
import { createScene, drawFrame } from './engine';

// The 3D view's backdrop: one fixed canvas behind the page. The page's scroll position drives
// the story (engine.js) and the opening's words and captions (Hero.jsx); the pointer leans the camera a little; time adds idle motion. It only
// draws while the tab is visible, and re-reads the palette when the theme changes.
const readColors = () => {
  const cs = getComputedStyle(document.documentElement);
  const get = (name) => cs.getPropertyValue(name).trim();
  return {
    text: get('--text'), muted: get('--muted'), line: get('--line'), accent: get('--accent'),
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
    let W = 0; let H = 0; let frame = 0;
    const look = [0, 0]; const aim = [0, 0];
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 1.5 : 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    // The story runs while its section (#top) scrolls past; after it the stage stays, dimmed,
    // behind the rest of the page.
    const story = document.getElementById('top');
    const acts = story ? [...story.querySelectorAll('[data-act]')].map((el) => ({ el, range: el.dataset.act.split(',').map(Number) })) : [];
    let past = null;
    const progress = () => {
      if (!story) return 1;
      const r = story.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 1;
    };
    // Each act's words fade in and out around its range; hidden ones take no clicks or focus.
    const showActs = (p) => {
      for (const { el, range: [a, b] } of acts) {
        const fade = 0.04;
        const o = Math.min(1, Math.max(0, Math.min((p - a) / fade, (b - p) / fade)));
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translateY(${((1 - o) * (p < a ? 16 : -16)).toFixed(1)}px)`;
        el.style.visibility = o < 0.02 ? 'hidden' : 'visible';
      }
    };
    const tick = (now) => {
      look[0] += (aim[0] - look[0]) * 0.06; look[1] += (aim[1] - look[1]) * 0.06;
      const p = progress();
      showActs(p);
      const done = p >= 1 && story && story.getBoundingClientRect().bottom < window.innerHeight * 0.6;
      if (done !== past) { past = done; canvas.style.opacity = done ? '0.45' : '1'; }
      drawFrame(ctx, scene, { W, H, p, t: (now - start) / 1000, colors, look });
      frame = requestAnimationFrame(tick);
    };
    const run = () => { cancelAnimationFrame(frame); if (!document.hidden) frame = requestAnimationFrame(tick); };
    const onPointer = (e) => { if (e.pointerType === 'mouse') { aim[0] = (e.clientX / W) * 2 - 1; aim[1] = (e.clientY / H) * 2 - 1; } };
    const themeWatch = new MutationObserver(() => { colors = readColors(); });

    resize(); showActs(progress()); run();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', run);
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      cancelAnimationFrame(frame);
      acts.forEach(({ el }) => { el.style.opacity = ''; el.style.transform = ''; el.style.visibility = ''; });
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', run);
      themeWatch.disconnect();
    };
  }, []);

  return (
    <div className="scene" role="img" aria-label="A mesh of service nodes lights up as you scroll: a few links fail, drop out and come back while requests keep moving. The camera then flies through the mesh to a stage where a block figure of Arihant stands beside a server rack.">
      <canvas ref={canvasRef} />
    </div>
  );
}
