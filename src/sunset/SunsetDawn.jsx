// Motion Prompt #089 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#089
// Motion Prompt #017 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#017
//
// Sunrise preloader. The sun (light) or moon (dark) rises behind a horizon line while real load
// signals fill it; then the disc flies to where SunsetSky draws its sun and the page opens in a
// circle growing from that disc. The disc you watched rise IS the sky's sun: same element
// styles, same size and opacity at landing, and the sky's own disc is held hidden until the
// frame it lands. The hero's staggered reveal starts in the beat after (finishIntro).
//
// - #089 Preloader: a screen with a name, a number and a 180 × 4 bar; the count runs with a
//   cubic ease-out and the bar fills at the same rate. Here the bar is the horizon line.
// - #017 Mask transition: the next scene appears inside a circle growing from the sun's
//   centre (radius 0 → 470 on a 539 × 208 card, i.e. 1.07 × the farthest corner), cubic
//   ease-in-out, with a 7 px light outline while it grows.
import { useLayoutEffect, useRef, useState } from 'react';
import cloudBank from './cloud-bank.webp';
import { finishIntro, playIntro, sunAnchor } from './intro';
import './dawn.css';

const MIN_MS = 700; // shortest time on screen
const LATEST_HANDOFF_MS = 850; // signals or not, the handoff starts by now ...
const HANDOFF_MS = 700; // ... and ends by ~1550 ms: the site is revealed and interactive.
const RISE_SCALE = 1.5; // the disc rises a little larger and settles to the sky's size
const RING_PX = 7;

const clamp = (value) => Math.max(0, Math.min(1, value));
const lerp = (a, b, t) => a + (b - a) * t;
// #089 / #017 curves (Motion Prompt kit): cubic ease-out and cubic ease-in-out.
const eOut = (x) => 1 - Math.pow(1 - x, 3);
const eIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// Real signals only: web fonts, the decoded cloud texture the hero sky uses, window load.
function loadSignals() {
  const state = { fonts: false, image: false, load: document.readyState === 'complete' };
  const done = (key) => () => { state[key] = true; };
  (document.fonts?.ready ?? Promise.resolve()).then(done('fonts'), done('fonts'));
  const image = new Image();
  image.src = cloudBank;
  (image.decode ? image.decode() : Promise.resolve()).then(done('image'), done('image'));
  if (!state.load) window.addEventListener('load', done('load'), { once: true });
  return () => 0.4 * state.fonts + 0.3 * state.image + 0.3 * state.load;
}

export default function SunsetDawn() {
  const [playing, setPlaying] = useState(playIntro);
  const rootRef = useRef(null);
  const mountRef = useRef(0);

  useLayoutEffect(() => {
    if (!playing) return undefined;
    const root = rootRef.current;
    const veil = root.querySelector('.sunset-dawn__veil');
    const rise = root.querySelector('.sunset-dawn__rise');
    const disc = root.querySelector('.sunset-dawn__disc');
    const count = root.querySelector('.sunset-dawn__count');
    const fill = root.querySelector('.sunset-dawn__fill');
    const line = root.querySelector('.sunset-dawn__line');
    const progress = loadSignals();
    const mount = (mountRef.current += 1);
    // Geometry is read here and on resize only, never inside the frame loop.
    let width = 0;
    let height = 0;
    let lineY = 0;
    let radius = 0;
    const measure = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      lineY = line.getBoundingClientRect().top;
      radius = disc.offsetWidth / 2;
    };
    measure();
    window.addEventListener('resize', measure, { passive: true });

    let frame = 0;
    let t0 = 0;
    let shown = 0;
    let last = 0;
    let handoff = 0;
    let from = null;
    let finished = false;
    let written = -1;

    const finish = () => {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(frame);
      finishIntro(); // the sky shows its own disc, the hero and header start their reveal
      setPlaying(false);
    };
    // Belt and braces: even if frames stall, the page is revealed 1.6 s after first paint.
    const cap = window.setTimeout(finish, LATEST_HANDOFF_MS + HANDOFF_MS + 50);

    function tick(time) {
      if (!t0) t0 = time;
      const t = time - t0;

      if (!handoff) {
        // Honest count: never ahead of the real signals, never faster than #089's ease-out.
        const goal = Math.min(eOut(clamp(t / MIN_MS)), progress());
        shown += (goal - shown) * (1 - Math.exp(-(time - (last || time)) / 60));
        if (goal - shown < 0.004) shown = goal;
        last = time;
        const percent = Math.round(shown * 100);
        if (percent !== written) {
          written = percent;
          count.textContent = `${percent}%`;
          fill.style.transform = `scaleX(${shown.toFixed(3)})`;
        }
        // The disc rises from just under the line to clear of it as the count runs.
        const r = radius * RISE_SCALE;
        const y = lerp(lineY + r * 1.15, lineY - r * 1.35, shown);
        disc.style.transform = `translate3d(${(width / 2).toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${RISE_SCALE})`;
        from = { x: width / 2, y };
        if ((shown >= 1 && t >= MIN_MS) || t >= LATEST_HANDOFF_MS) {
          handoff = time;
          root.dataset.phase = 'handoff';
        }
      }

      if (handoff) {
        const q = clamp((time - handoff) / HANDOFF_MS);
        const e = eIO(q);
        // Fly to wherever the sky draws its sun right now (it may have scrolled meanwhile).
        const target = sunAnchor.live ? sunAnchor : { x: from.x, y: from.y, opacity: 0 };
        const x = lerp(from.x, target.x, e);
        const y = lerp(from.y, target.y, eOut(q));
        const scale = lerp(RISE_SCALE, 1, e);
        disc.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        disc.style.opacity = lerp(1, target.opacity, e).toFixed(3);
        // The horizon stops hiding the lower glow as the page opens.
        rise.style.clipPath = `inset(0 0 ${((height - lineY) * (1 - e)).toFixed(1)}px 0)`;
        // #017: the page appears in a circle growing from the disc's centre.
        const far = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
        veil.style.setProperty('--x', `${x.toFixed(1)}px`);
        veil.style.setProperty('--y', `${y.toFixed(1)}px`);
        veil.style.setProperty('--r', `${(e * far * 1.07).toFixed(1)}px`);
        veil.style.setProperty('--ring', `${q < 1 ? RING_PX : 0}px`);
        if (q >= 1) {
          finish();
          return;
        }
      }
      frame = window.requestAnimationFrame(tick);
    }

    frame = window.requestAnimationFrame(tick);
    return () => {
      window.clearTimeout(cap);
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
      // Unmounted mid-intro (e.g. a route change): release the hero. StrictMode's dev-only
      // remount happens synchronously, so it is told apart by the mount counter.
      if (!finished) {
        window.setTimeout(() => {
          if (mountRef.current === mount) finishIntro();
        }, 0);
      }
    };
  }, [playing]);

  if (!playing) return null;

  return (
    <div ref={rootRef} className="sunset-dawn" aria-hidden="true" role="presentation">
      <div className="sunset-dawn__veil">
        <div className="sunset-dawn__line">
          <i className="sunset-dawn__track">
            <i className="sunset-dawn__fill" />
          </i>
        </div>
        <p className="sunset-dawn__name">Arihant Jain</p>
        <p className="sunset-dawn__label">
          Loading <span className="sunset-dawn__count">0%</span>
        </p>
      </div>
      <div className="sunset-dawn__rise">
        <div className="sunset-orbit__body sunset-dawn__disc">
          <i className="sunset-orbit__ember" />
        </div>
      </div>
    </div>
  );
}
