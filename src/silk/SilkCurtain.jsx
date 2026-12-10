// The preloader: a silk curtain over the page while it really loads, then it lifts and
// becomes the hero banner (the WebGL cloth itself flies into the slot; see controller.js).
//
// Motion Prompt #089 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#089
// Kept from #089: a full-screen cover with the mark, a whole-number percentage (28 px) over a
// 180 x 4 bar filling at the same rate with a cubic-ease-out feel, then the cover lifts up and
// away. Adapted: the count is driven by real signals (fonts, the weave texture, window load),
// not a clock; the cover is the site's silk; it lifts with #121 anticipation and lands as the
// banner instead of leaving the screen; the hero's reveal follows the landing.
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  beginCurtain, finishIntro, forceCssCurtain, getPhase, intro, introWanted, subscribe,
  LAUNCH_MS, LOADER_FADE_MS, WIND_MS,
} from './intro';
import { loadFonts, loadWeave } from './assets';
import { designMetrics } from './design';
import { CLOTH_TOP, SIDE } from './controller';

const GIVE_UP_ON_GL = 350; // ms: no WebGL curtain by then → the DOM curtain shows the label
const CSS_FADE = 200;

const eIOs = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const backOut = (x, s) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
const lerp = (a, b, x) => a + (b - a) * x;

function Curtain() {
  const coverRef = useRef(null);
  const loaderRef = useRef(null);
  const numberRef = useRef(null);
  const fillRef = useRef(null);
  const labelRef = useRef(null);

  useLayoutEffect(() => {
    const cover = coverRef.current;
    const loader = loaderRef.current;
    beginCurtain({ fonts: loadFonts(), weave: loadWeave() });

    // Place the label (fallback) and the progress under where the cloth prints the name.
    const slot = document.querySelector('.silk');
    const vh = window.innerHeight;
    if (slot) {
      const r = slot.getBoundingClientRect();
      const m = designMetrics(Math.max(40, r.width - SIDE * 2), Math.max(40, r.height - CLOTH_TOP));
      const baseY = Math.round(vh * 0.5 + m.nameSize * 0.35);
      loader.style.top = `${baseY + m.descent + 36}px`;
      labelRef.current.style.setProperty('--curtain-name', `${m.nameSize}px`);
      labelRef.current.style.bottom = `${vh - baseY - Math.round(m.nameSize * 0.2)}px`;
      cover.classList.toggle('is-portrait', m.portrait);
    }

    // Progress: eases toward the real value, never past it (whole numbers, as in #089).
    let shown = 0;
    let raf = 0;
    let last = performance.now();
    const tick = (time) => {
      const dt = Math.max(0, time - last);
      last = time;
      shown += (intro.progress - shown) * (1 - Math.exp(-dt / 110));
      if (intro.progress - shown < 0.004) shown = intro.progress;
      numberRef.current.textContent = `${Math.round(shown * 100)}%`;
      fillRef.current.style.transform = `scaleX(${shown.toFixed(4)})`;
      raf = intro.phase === 'curtain' ? requestAnimationFrame(tick) : 0;
    };
    raf = requestAnimationFrame(tick);

    const giveUp = window.setTimeout(forceCssCurtain, GIVE_UP_ON_GL);
    let lifted = false;
    let safety = 0;
    const animations = [];

    function liftCss() {
      const target = slot?.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const total = WIND_MS + LAUNCH_MS;
      const X = target ? target.left + SIDE : vw * 0.5;
      const Y = target ? target.top + CLOTH_TOP : 0;
      const sx = target ? (target.width - SIDE * 2) / vw : 0.3;
      const sy = target ? (target.height - CLOTH_TOP) / vh : 0.3;
      const frames = [];
      for (let i = 0; i <= 28; i += 1) {
        const t = (i / 28) * total;
        let transform;
        if (t <= WIND_MS) transform = `translate(0px, ${(44 * eIOs(t / WIND_MS)).toFixed(2)}px)`;
        else {
          const g = backOut((t - WIND_MS) / LAUNCH_MS, 1.1);
          transform = `translate(${lerp(0, X, g).toFixed(2)}px, ${lerp(44, Y, g).toFixed(2)}px) scale(${lerp(1, sx, g).toFixed(4)}, ${lerp(1, sy, g).toFixed(4)})`;
        }
        frames.push({ transform, offset: t / total });
      }
      const fly = cover.animate(frames, { duration: total, easing: 'linear', fill: 'forwards' });
      animations.push(fly);
      fly.finished.then(() => {
        const fade = cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CSS_FADE, easing: 'ease-out', fill: 'forwards' });
        animations.push(fade);
        return fade.finished;
      }).then(finishIntro, finishIntro);
    }

    const sync = () => {
      if (intro.glReady) {
        window.clearTimeout(giveUp);
        cover.classList.add('is-handed');
      }
      if (intro.forceCss) cover.classList.add('is-dom');
      if (intro.phase === 'lift' && !lifted) {
        lifted = true;
        cover.classList.add('is-lifting');
        loader.classList.add('is-lifting');
        if (intro.mode === 'css') liftCss();
        // The cloth lands by itself; this only guarantees the page can never stay covered.
        safety = window.setTimeout(finishIntro, WIND_MS + LAUNCH_MS + CSS_FADE + 400);
      }
    };
    const unsubscribe = subscribe(sync);
    sync();

    // While it covers the page, the curtain does not let the page scroll underneath.
    const block = (event) => event.preventDefault();
    cover.addEventListener('wheel', block, { passive: false });
    cover.addEventListener('touchmove', block, { passive: false });

    return () => {
      unsubscribe();
      cancelAnimationFrame(raf);
      window.clearTimeout(giveUp);
      window.clearTimeout(safety);
      animations.forEach((animation) => animation.cancel());
      cover.removeEventListener('wheel', block);
      cover.removeEventListener('touchmove', block);
    };
  }, []);

  return (
    <>
      <div ref={coverRef} className="silk-curtain" aria-hidden="true" role="presentation">
        <p ref={labelRef} className="silk-curtain__label">
          <span className="silk-curtain__title">Senior Backend Engineer · Platform</span>
          <span className="silk-curtain__name">Arihant Jain</span>
        </p>
      </div>
      <div
        ref={loaderRef}
        className="silk-loader"
        aria-hidden="true"
        role="presentation"
        style={{ '--loader-fade': `${LOADER_FADE_MS}ms` }}
      >
        <span ref={numberRef} className="silk-loader__number">0%</span>
        <span className="silk-loader__bar"><span ref={fillRef} className="silk-loader__fill" /></span>
      </div>
    </>
  );
}

export default function SilkCurtain() {
  const phase = useSyncExternalStore(subscribe, getPhase, () => 'done');
  if (!introWanted() || phase === 'done') return null;
  return createPortal(<Curtain />, document.body);
}
