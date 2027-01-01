import { useEffect, useRef, useState } from 'react';
import { useMotion } from '../context/MotionContext';
import { useTheme } from '../context/ThemeContext';
import { SKY } from '../data/figures';
import { densityFor, fits, join } from '../photo/clock';
import { loaded } from '../photo/live';
import { HAZE, NIGHT } from '../tints';
import { night } from './bus';
import { CITY, TALL } from './city';
import * as N from './night';
import { rain } from './rain';
import { WORDS } from './shaders';
import { open } from './stage';

const at = (folder, file) => `${import.meta.env.BASE_URL}${folder}/${file}`;
const narrow = '(max-aspect-ratio: 3/5)';
const LIGHTS = 3.4; // seconds until every lamp in the city is on
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// Where things are on the page, without what site/flow.js moves them by.
const range = document.createRange();
const moved = (el) => { let by = 0; for (let it = el; it && it.id !== 'main'; it = it.parentElement) by += Number(/, ?(-?[\d.]+)px, ?0/.exec(it.style.transform)?.[1] ?? 0); return by - window.scrollY; };
// Where each scene is. What belongs to one says so with data-scene; a scene can have more than one part.
function scenes() {
  const found = {};
  for (const el of document.querySelectorAll('[data-scene]')) {
    const box = el.getBoundingClientRect(), top = box.top - moved(el), was = found[el.dataset.scene];
    found[el.dataset.scene] = [Math.min(top, was?.[0] ?? Infinity), Math.max(top + box.height, was?.[1] ?? 0)];
  }
  return found;
}
// And where words stand on it: it keeps quiet behind them. A block is as wide as its longest line.
const blocks = () => [...document.querySelectorAll('.land > *, .statement h2, .night.pair > *, .night .pair > *, .sunrise > *')].map((el) => {
  range.selectNodeContents(el);
  const lines = [...range.getClientRects()].filter((line) => line.width > 1), part = el.matches('.m') ? el : el.querySelector('.m') ?? el, by = moved(part);
  return { left: Math.min(...lines.map((line) => line.left)), right: Math.max(...lines.map((line) => line.right)), top: Math.min(...lines.map((line) => line.top)) - by, bottom: Math.max(...lines.map((line) => line.bottom)) - by, heed: /^H[12]$/.test(el.tagName) ? 0.55 : 1 };
});
// The two figures that the drops of the first story run down to: their middles, and their tops.
const lanes = () => [...document.querySelectorAll('[data-lane]')].map((el) => { const box = el.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top - moved(el) }; });

// One living picture behind the whole home page. How far the page is scrolled is how late in the night it is.
export default function Sky() {
  const { isDark } = useTheme(), { calm } = useMotion();
  const canvas = useRef(null), photo = useRef(null), now = useRef({});
  const [live, setLive] = useState(''); // '' until it is known whether it runs, then 'yes' or 'no'
  now.current = { ...now.current, isDark, calm };

  useEffect(() => {
    const el = canvas.current, img = photo.current, phone = window.matchMedia(narrow).matches, shape = phone ? TALL : CITY, root = document.documentElement;
    const s = { y: window.scrollY, time: 40, lit: 0, off: now.current.isDark ? 1 : 0, clock: 0, day: 0, px: 0, py: 0, near: 0 };
    const pointer = { x: 0, y: 0, on: false }, shower = rain();
    let stage = null, gone = false, leave = null, size = null, L = null, marks = null, texts = [], ways = [], still = 0, idle = 0;

    const measure = () => {
      if (!el.clientWidth) { size = null; return; } // it is not shown: forced colours, print
      const small = document.getElementById('top')?.clientHeight || window.innerHeight; // with the phone's own bars in place
      size = { W: el.clientWidth, H: small, full: el.clientHeight };
      L = N.layout(size.W, size.H, shape, size.full);
      marks = scenes(); texts = blocks(); ways = lanes();
      shower.size(size.W, size.full, L.big);
      stage?.size(size.W, size.full, densityFor(size.W, size.full));
    };

    // From the page and the clocks to one moment of the night (stage.js).
    const moment = (dt) => {
      const { W, H } = size, quiet = now.current.calm, k = quiet ? 1 : 1 - Math.exp(-dt * 9), r = N.read(s.y, H, marks), test = night.test;
      s.clock = r.ready ? s.clock + dt : 0;
      if (!quiet && r.sun > 0.8) test.step(dt);
      test.reach(quiet ? 1 : r.shown);
      if (r.sun === 0 && !quiet && test.sent) test.again();
      s.day += (((test.rise / N.LIMIT) * 0.24) - s.day) * k;
      s.near += ((pointer.on && !quiet ? 1 : 0) - s.near) * k; s.px += (pointer.x - s.px) * k; s.py += (pointer.y - s.py) * k;
      const line = H * r.line, day = N.mix(s.day, 1, r.tilt), off = s.off * N.mix(0.42, 1, r.tilt), two = N.race(quiet ? 1.1 + N.CHECKS.before : s.clock);

      // Drops go on running for as long as any are left, and the two of the first story run among them.
      if (!quiet && r.rain > 0) shower.step(dt, r.pour * (1 - 0.75 * r.race)); else shower.strokes = [];
      const drops = [...shower.drops], strokes = [...shower.strokes];
      two.forEach(({ head, over }, i) => {
        if (r.race < 0.02 || over > 0.7) return;
        const end = ways[i].y - s.y - 20 * L.big, at = (v) => { const y = N.mix(-H * 0.04, end, v ** 1.18); return [ways[i].x + (Math.sin(y * 0.016 / L.big + i * 2.1) * 7 + Math.sin(y * 0.041 / L.big + i) * 2.6) * L.big, y]; };
        const now = at(head), then = at(s.heads?.[i] ?? 0), big = 18 * L.big * r.race * (1 - N.ease(over / 0.7));
        drops.push({ x: now[0], y: now[1], r: big, s: head < 1 ? 0.35 + 0.9 * Math.min(1, head * 5) : 0.35 * (1 - over), seed: 0.37 + i * 0.31, lean: 0 });
        if (head > (s.heads?.[i] ?? 0) && over === 0) {
          strokes.push([...then, ...now, big * 0.86]);
          if (Math.floor(now[1] / (31 * L.big)) !== Math.floor(then[1] / (31 * L.big))) shower.leave(then[0] + Math.sin(then[1]) * 3 * L.big, then[1] - big * 3, (1.6 + 1.6 * Math.abs(Math.sin(then[1] * 7))) * L.big);
        }
      });
      s.heads = two.map(({ head }) => (head >= 1 ? 0 : head));
      // A finger on the window: the mouse wipes the small drops away.
      if (s.finger && pointer.on && !quiet) strokes.push([...s.finger, pointer.x, pointer.y, 13 * L.big]);
      s.finger = pointer.on ? [pointer.x, pointer.y] : null;

      Object.assign(now.current, { read: r, two, test, tone: (r.tilt > 0.45 && s.off < 0.5) ? 'day' : 'night' });
      const words = texts.map((b) => ({ heed: b.heed, box: [b.left, b.top - s.y, b.right, b.bottom - s.y] })).filter(({ box }) => box[3] > -60 && box[1] < H + 60).slice(0, WORDS);
      while (words.length < WORDS) words.push({ heed: 0, box: [0, 0, 0, 0] });
      return {
        words, time: s.time, W, H: size.full, mark: [s.px, s.py, Math.min(W, H) * 0.17 * s.near, s.near], off: s.off, dusk: N.dusk(s.off), night: r.night, dawn: r.dawn, line, haze: rgb(now.current.isDark ? NIGHT : HAZE),
        city: { ...L.city, y: L.city.y - (quiet ? 0 : r.blur * H * 0.03), lit: s.lit, late: r.night, blur: r.blur ** 1.6 * 58 * L.big, fade: r.city },
        rain: { amount: r.rain, dt, closes: r.race > 0.3 ? 5 : 13, strokes, drops, grain: 1 / L.big },
        sea: { weight: r.sea, clear: r.clear, spot: L.sea(line), line, day, off, paper: r.tilt * N.mix(0.36, 0.5, s.off) },
        sun: { ...L.sun, weight: r.sun, flare: Math.sin(Math.PI * r.tilt) * N.mix(1, 0.3, s.off), glow: Math.max(r.sun, r.tilt) * (0.25 + 0.75 * (test.rise / N.LIMIT)), rise: test.rise, granted: test.granted, sent: test.sent, size: L.sun.r * 0.027 },
      };
    };

    const tell = () => { for (const hear of night.hears) hear(now.current); };
    const frame = (dt) => {
      if (!stage || !size) return;
      const quiet = now.current.calm, to = window.scrollY;
      const far = to - s.y;
      s.y = quiet || Math.abs(far) > size.H * 3 ? to : s.y + far * (1 - Math.exp(-dt * 11));
      if (Math.abs(to - s.y) < 0.3) s.y = to;
      s.off += (Number(now.current.isDark) - s.off) * (quiet ? 1 : Math.min(1, dt * 4));
      if (!quiet) { s.time += dt; s.lit = Math.min(1, s.lit + dt / LIGHTS); } else s.lit = 1;
      // Between movements half the pictures are enough, and after a while without any a quarter.
      still = Math.abs(far) < 0.5 && !pointer.moved ? still + dt : 0; pointer.moved = false; idle += dt;
      const busy = still < 0.6 || now.current.read?.race > 0.35 || now.current.read?.sun > 0.3 || s.lit < 1;
      if (!busy && idle < (still > 20 ? 0.041 : 0.031)) return;
      try { stage.draw(moment(idle)); } catch (error) { giveUp(error); return; }
      idle = 0;
      if ((marks.end?.[0] ?? Infinity) - to > 10) root.dataset.tone = now.current.tone; // from there on site/Bar.jsx says it
      tell();
    };
    const once = () => { idle = 0; frame(0); };
    const covered = () => { const end = marks?.end?.[0]; return Boolean(size) && end !== undefined && window.scrollY > end + size.H * 0.75; };
    const decide = () => {
      const move = stage && !now.current.calm && !covered() && !document.hidden;
      if (move && !leave) leave = join(frame);
      if (!move && leave) { leave(); leave = null; }
      if (stage && !move && !covered()) once();
    };
    now.current.decide = decide;
    const fit = () => { measure(); decide(); };
    // Without it the page has plain colours (site.css), and all its words.
    const giveUp = (error) => {
      if (import.meta.env.DEV && error) console.error(error);
      stage?.close(); stage = null; leave?.(); leave = null;
      if (!gone) { setLive('no'); root.dataset.sky = 'no'; }
    };
    const begin = async () => {
      try {
        await loaded(img);
        const tall = phone, type = /\.avif/.test(img.currentSrc) ? 'avif' : 'webp';
        stage = await open(el, { photo: img, tall, files: {
          lamps: at('photo', tall ? 'city-tall-lamps.webp' : 'city-lamps.webp'), sea: at('photo', `sea.${type}`),
        } });
      } catch (error) { giveUp(error); return; }
      if (gone) { stage?.close(); return; }
      if (!stage) { giveUp(); return; }
      stage.ready.then(() => { if (stage && !leave) once(); }, giveUp);
      setLive('yes'); root.dataset.sky = 'yes';
      fit();
    };
    // A phone may take the picture's memory while the page is out of sight, and give it back.
    let waiting = 0;
    const lost = (event) => { event.preventDefault(); stage = null; leave?.(); leave = null; waiting = window.setTimeout(giveUp, 2500); };
    const back = () => { window.clearTimeout(waiting); begin(); };
    const onScroll = () => { decide(); };
    const onMove = (event) => { if (event.pointerType !== 'mouse') return; Object.assign(pointer, { x: event.clientX, y: event.clientY, on: true, moved: true }); };
    const onOut = () => { pointer.on = false; };
    const shapes = new ResizeObserver(fit);
    shapes.observe(el); shapes.observe(document.getElementById('main'));
    fits.add(fit);
    el.addEventListener('webglcontextlost', lost); el.addEventListener('webglcontextrestored', back);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onOut);
    document.addEventListener('visibilitychange', decide);
    begin();
    return () => {
      gone = true; leave?.(); shapes.disconnect(); fits.delete(fit);
      window.clearTimeout(waiting); el.removeEventListener('webglcontextlost', lost); el.removeEventListener('webglcontextrestored', back);
      window.removeEventListener('scroll', onScroll); window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onOut); document.removeEventListener('visibilitychange', decide);
      delete root.dataset.sky; delete root.dataset.tone;
      stage?.close();
    };
  }, []);

  useEffect(() => { now.current.decide?.(); }, [calm, isDark]);

  return (
    <div className="heaven" data-live={live} role="img" aria-label={SKY}>
      <picture>
        <source media={narrow} type="image/avif" srcSet={`${at('photo', 'city-tall-900.avif')} 900w, ${at('photo', 'city-tall-1800.avif')} 1800w`} sizes="calc(74.2svh * .8334)" />
        <source media={narrow} srcSet={at('photo', 'city-tall-900.webp')} />
        <source type="image/avif" srcSet={`${at('photo', 'city-2950.avif')} 2950w, ${at('photo', 'city-5900.avif')} 5900w`} sizes="calc(88svh * 2.73)" />
        <img ref={photo} src={at('photo', 'city-2950.webp')} alt="" width="2950" height="1080" decoding="async" fetchPriority="high" />
      </picture>
      <canvas ref={canvas} />
    </div>
  );
}
