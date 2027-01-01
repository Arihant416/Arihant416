import { useEffect, useRef, useState } from 'react';
import { useMotion } from '../context/MotionContext';
import { useTheme } from '../context/ThemeContext';
import { HAZE, NIGHT } from '../tints';
import { densityFor, fits, join } from './clock';
import { loaded, open, rgb } from './live';

export const at = (file) => `${import.meta.env.BASE_URL}photo/${file}`;

// A photograph and, over it, the same photograph moving. The picture stays where the moving one can't run. The stylesheet places the picture; the canvas follows it to the pixel.
//
// `shader`  the drawing (GLSL)              `maps`  what it needs besides the photograph: { uniform: url }
// `values`  () => the shader's own uniforms
export default function Live({ className, shader, maps, values, children }) {
  const { isDark } = useTheme();
  const { calm } = useMotion();
  const room = useRef(null), canvas = useRef(null);
  const [live, setLive] = useState(''); // '' until it is known whether it runs, then 'yes' or 'no'
  const state = useRef({ time: 40, night: isDark ? 1 : 0 });
  const now = useRef({});
  now.current = { ...now.current, isDark, calm, values };

  useEffect(() => {
    const host = room.current, el = canvas.current, img = host.querySelector('img');
    let engine = null, gone = false, begun = false, seen = false, leave = null, size = [0, 0], spot = [0, 0, 0, 0];

    const paint = () => {
      if (!engine || !size[0]) return;
      const d = el.width / size[0], { night } = state.current, [day, dark] = [rgb(HAZE), rgb(NIGHT)];
      engine.draw({
        view: [el.width, el.height], place: spot.map((v) => v * d), time: state.current.time, night,
        ground: day.map((v, i) => v + (dark[i] - v) * night), ...now.current.values?.(),
      });
    };
    const run = (dt) => {
      const s = state.current, { isDark: dark, calm: still } = now.current;
      if (!still) s.time += dt;
      s.night = still ? Number(dark) : s.night + (Number(dark) - s.night) * Math.min(1, dt * 4);
      paint();
    };
    const decide = () => {
      const move = engine && seen && !now.current.calm;
      if (move && !leave) leave = join(run);
      if (!move && leave) { leave(); leave = null; }
      if (engine && seen && !move) run(0);
    };
    now.current.decide = decide;
    const fit = () => {
      const box = host.getBoundingClientRect();
      size = [box.width, box.height];
      const density = densityFor(box.width, box.height);
      el.width = Math.round(box.width * density); el.height = Math.round(box.height * density);
      spot = [img.offsetLeft, img.offsetTop, img.offsetWidth, img.offsetHeight];
      if (engine) run(0);
    };
    const begin = async () => {
      begun = true;
      try {
        await loaded(img);
        engine = await open(el, shader, { photo: img, ...maps });
      } catch { engine = null; }
      if (gone) { engine?.close(); return; }
      if (!engine) { setLive('no'); return; }
      fit();
      setLive('yes');
      decide();
    };
    const lost = (event) => { event.preventDefault(); engine = null; decide(); setLive('no'); };
    const scrolled = () => { if (engine && seen && now.current.calm) run(0); };
    const near = new IntersectionObserver((entries) => { if (entries.at(-1).isIntersecting && !begun) begin(); }, { rootMargin: '900px' });
    const sight = new IntersectionObserver((entries) => { seen = entries.at(-1).isIntersecting; decide(); }, { rootMargin: '-1px' });
    const shape = new ResizeObserver(fit);
    near.observe(host); sight.observe(host); shape.observe(host); shape.observe(img);
    fits.add(fit);
    el.addEventListener('webglcontextlost', lost);
    window.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      gone = true;
      leave?.(); near.disconnect(); sight.disconnect(); shape.disconnect(); fits.delete(fit);
      el.removeEventListener('webglcontextlost', lost);
      window.removeEventListener('scroll', scrolled);
      engine?.close();
    };
    // The photograph and its shader never change while it is on the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { now.current.decide?.(); }, [calm, isDark]);

  return (
    <div className={`live ${className}`} ref={room} data-live={live} aria-hidden="true">
      {children}
      <canvas ref={canvas} />
    </div>
  );
}
