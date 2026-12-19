import { useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import Tide, { DRAIN_MS, dropLength } from './tideEngine';
import { SESSION_KEY, pourStore, tideAllowed, usePour } from './pourStore';
import { guardCover } from './coverGuard';
import { inertWhileCovered } from './coverInert';
import './pour.css';

// Owns the one canvas (the Pour Drop preloader, then the live tide), the preloader's name and
// note, their inputs and their lifetime. The engine draws and keeps time; this component wires
// it to the page and hands it a `stage` that measures and moves the DOM name.

// Preloader timing budget (ms). The drop runs at 1.15x and the handoff at 1.3x (tideEngine
// DROP_PACE, HANDOFF_PACE): a cached visit runs ~2.0 s (the drop and the note 1.29 s, the
// handoff 0.69 s), and the page is fully uncovered within 3.4 s of the
// page mounting even if loading signals lag. The budget counts from mount, not first paint: a
// slow phone that mounts React a few hundred ms after its first paint still gets the intro,
// and LATE_MOUNT_MS skips it when the visitor has already waited on a blank page. It runs once
// per session; any click, wheel, touch or key hurries it into the handoff, and Escape ends it.
const BUDGET_MS = 3400;
const BEAT_MS = 80;
const FONT_GATE_MS = 250; // the letters wait this long at most for the preloader's face (Space Grotesk, preloaded)
const LATE_MOUNT_MS = 3000; // the visitor already waited on a blank page: don't add a preloader
const NAME = 'Arihant';
const NOTE = 'Backend and Platform Engineer';
// Where the night ink stops: the top of the footer's columns (Elsewhere, Off the clock), under
// the contact card (the ask and its two actions). The whole .site-footer would put the card in
// the ink too; .foot-legal alone would leave the networks' names, encoded for the ink, on paper.
const FOOTER_TOP = '.site-footer .foot-cols';

function readColors(el) {
  const s = getComputedStyle(el);
  const v = (name) => s.getPropertyValue(name).trim();
  return {
    paper: v('--bg'),
    ink: v('--pour-ink'),
    meniscus: v('--pour-meniscus'),
    end: v('--pour-end'), // 'rim' (day) or 'foot' (night): where the live ink stops
  };
}

// The stage: the DOM half of the preloader. The engine calls layout() before the drop,
// flight() when the handoff starts, and render() on its own frames (one scheduler).
function makeStage(root) {
  const name = root.querySelector('.pour-drop-name');
  const letters = [...root.querySelectorAll('.pour-drop-name > [data-letter]')];
  const base = root.querySelector('.pour-drop-base');
  const note = root.querySelector('.pour-drop-note');
  const block = root.querySelector('.pour-drop-block');
  let size = 0;
  let geo = null;
  let settled = false;

  const wordmark = () => document.querySelector('.pd-brand-first');

  // Each letter is its own box (it falls on its own), which loses the font's kerning between
  // neighbours. Put it back: the pair's advance as one run minus the two letters on their own,
  // measured in the same face, as a margin on the second letter. The landed name then sets
  // exactly like the word would.
  const kern = () => {
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return;
    const cs = getComputedStyle(name);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('fontKerning' in ctx) ctx.fontKerning = 'normal';
    const w = (t) => ctx.measureText(t).width;
    letters.forEach((el, i) => {
      if (!i) return;
      const a = letters[i - 1].textContent, b = el.textContent;
      el.style.marginLeft = `${(w(a + b) - w(a) - w(b)).toFixed(2)}px`;
    });
  };

  return {
    layout() {
      size = parseFloat(getComputedStyle(name).fontSize) || 96;
      kern();
      const span = block.getBoundingClientRect();
      return {
        size,
        baseline: base.getBoundingClientRect().top,
        left: span.left, // the hairline runs under the whole block: the name, the note's end
        right: span.right,
        letters: letters.map((el) => {
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2 };
        }),
      };
    },
    // The shared element: from the name at rest to the header's "Arihant", aligned left edge
    // to left edge (both sit on the page's left edge, so the flight is mostly a rise) and top to
    // top at the target's size (both at line-height 1). Both are Space Grotesk
    // (--font-preloader, --font-wordmark): the name flies at full opacity and the two swap in one frame on landing.
    flight() {
      const target = wordmark();
      if (!target) { geo = null; return null; }
      const from = name.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      // Fix the name's box where it is: its glyphs widen as the optical size falls on the way,
      // and the centred layout must not re-centre it (or move the note) under the transform.
      name.style.width = `${from.width}px`;
      const toSize = parseFloat(getComputedStyle(target).fontSize) || 18;
      geo = { dx: to.left - from.left, dy: to.top - from.top, s: toSize / size };
      return geo;
    },
    render(state) {
      if (state.done) {
        root.style.visibility = 'hidden';
        // The swap: the name has reached the wordmark's place, and the overlay and the
        // wordmark trade places in this one frame. "Jain" then fades in (nav.css).
        const first = wordmark();
        first?.closest('.pd-brand')?.removeAttribute('data-awaiting'); // same frame as the overlay hides
        if (first) { first.style.visibility = ''; first.style.opacity = ''; }
        const rest = document.querySelector('.pd-brand-rest');
        if (rest) rest.style.opacity = '';
        return;
      }
      if (state.letters) {
        state.letters.forEach(({ y, o }, i) => {
          const el = letters[i];
          el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
          el.style.opacity = o.toFixed(3);
        });
      } else if (state.flight != null && !settled) {
        // Hurried before every letter had landed: they are all in place for the handoff.
        letters.forEach((el) => { el.style.transform = 'none'; el.style.opacity = '1'; });
        settled = true;
      }
      if (state.note != null) {
        note.style.opacity = state.note.toFixed(3);
        note.style.transform = `translate3d(0, ${((1 - state.note) * 6).toFixed(2)}px, 0)`;
      }
      if (state.flight != null && geo) {
        const { up, across } = state.flight;
        const s = 1 + (geo.s - 1) * up;
        name.style.transform = `translate3d(${(geo.dx * across).toFixed(2)}px, ${(geo.dy * up).toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
      }
    },
  };
}

export default function PourTide() {
  const { isDark } = useTheme();
  const { intro, landed } = usePour();
  const canvasRef = useRef(null);
  const dropRef = useRef(null);
  const tideRef = useRef(null);
  const [allowed, setAllowed] = useState(tideAllowed);

  // Engine lifetime: start (with or without the preloader), wire inputs, tear down.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const home = document.querySelector('.portfolio-home');
    const still = () => {
      if (home) home.dataset.pour = 'still';
      pourStore.set({ live: false, intro: 'done', landed: true });
    };
    if (!allowed || !canvas) {
      still();
      return undefined;
    }

    const touch = window.matchMedia('(pointer: coarse)').matches;
    const timers = [];
    const disposers = [];
    let releaseInert = () => {};
    let introTimer = 0;
    let layoutFrame = 0;
    let tide;

    // Escape ends the intro at once; anything else starts the handoff.
    const hurry = (event) => tide?.hurry(event.type === 'keydown' && event.key === 'Escape');
    const hurryEvents = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    const removeHurry = () => hurryEvents.forEach((type) => window.removeEventListener(type, hurry));
    const goStill = () => setAllowed(false); // unmounts the canvas; the cleanup below tears down

    // The ink stays below the hero copy while that copy is on the first screen.
    const keepClear = () => {
      const copy = document.querySelector('.hero-copy');
      return copy ? copy.getBoundingClientRect().bottom + window.scrollY : 0;
    };
    // At night the ink stops at the footer's top (brief v3, PR 3): the contact card above it
    // ends on dark paper. Measured with the rest of the layout (measure()), never per frame.
    const endAt = () => {
      const footer = document.querySelector(FOOTER_TOP);
      return footer ? footer.getBoundingClientRect().top + window.scrollY : 0;
    };

    try {
      tide = new Tide(canvas, {
        header: document.querySelector('.pd-nav'),
        keepClear,
        endAt,
        touch,
        onOverBudget: goStill,
        onDrainStart: ({ ms, fromY, toY, passAt }) => {
          pourStore.set({ intro: 'draining', drain: { t0: performance.now(), ms, fromY, toY, passAt } });
        },
        onLanded: () => pourStore.set({ landed: true }),
        onIntroDone: ({ instant } = {}) => {
          removeHurry();
          releaseInert();
          // Ended at once (Escape, a failsafe): the page is simply there, with no staged rise.
          if (instant) pourStore.set({ intro: 'done', landed: true, drain: null, instant: true });
          else introTimer = window.setTimeout(() => pourStore.set({ intro: 'done', landed: true }), BEAT_MS);
        },
      });
    } catch {
      // No 2D context (blocked, out of memory): the page simply has no tide.
      setAllowed(false);
      still();
      return undefined;
    }
    tideRef.current = tide;
    home.dataset.pour = 'live';
    tide.setColors(readColors(canvas));
    tide.measure();
    pourStore.set({ live: true });

    // --- preloader: once per session, honest progress, hard budget from mount ---------
    const now = performance.now();
    const budget = BUDGET_MS;
    const stageRoot = dropRef.current;
    const runPreloader = pourStore.planned && pourStore.get().intro === 'pending' && now < LATE_MOUNT_MS && stageRoot
      && document.visibilityState === 'visible' && budget >= DRAIN_MS + BEAT_MS + FONT_GATE_MS + dropLength(NAME.length);

    if (runPreloader) {
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* storage blocked */ }
      hurryEvents.forEach((type) => window.addEventListener(type, hurry, { passive: true }));
      // A tap that lands on the cover never reaches the page under it (coverGuard.js), and
      // Tab can't reach it either: the page is inert until the intro ends (coverInert.js).
      disposers.push(guardCover(window, () => tide.mode !== 'live'));
      releaseInert = inertWhileCovered(home);
      disposers.push(() => releaseInert());

      tide.startPreload({ budgetMs: budget, stage: makeStage(stageRoot) });

      // The letters wait for the display face (preloaded), so they never change typeface
      // mid-fall; past the gate they fall in the metric-matched fallback.
      const size = parseFloat(getComputedStyle(stageRoot.querySelector('.pour-drop-name')).fontSize) || 96;
      const gate = window.setTimeout(() => tide.beginDrop(), FONT_GATE_MS);
      timers.push(gate);
      document.fonts?.load(`500 ${size}px 'Space Grotesk'`).then(() => {
        window.clearTimeout(gate);
        tide.beginDrop();
      }, () => {});

      // Real signals (the page itself has already mounted under the canvas: 15%).
      document.fonts?.ready.then(() => tide.signal(0.4));
      if (document.readyState === 'complete') tide.signal(0.45);
      else window.addEventListener('load', () => tide.signal(0.45), { once: true });

      // Failsafe: whatever happens (a throttled or hidden tab), the cover is gone by then.
      timers.push(window.setTimeout(() => tide.hurry(true), budget + 250));
    } else if (pourStore.get().intro !== 'done') {
      pourStore.set({ intro: 'done', landed: true });
    }

    // --- inputs -----------------------------------------------------------------------
    const onScroll = () => tide.onScroll();
    const onLayout = () => {
      if (layoutFrame) return;
      layoutFrame = window.requestAnimationFrame(() => {
        layoutFrame = 0;
        tide.measure();
      });
    };
    const onVisible = () => (document.hidden ? tide.sleep() : tide.wake());
    const onShow = (e) => { if (e.persisted) { tide.hurry(true); tide.measure(); } };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onLayout);
    window.addEventListener('pageshow', onShow);
    document.addEventListener('visibilitychange', onVisible);

    // Page height changes (an expanded "More from this role", late fonts) move the level.
    const resize = new ResizeObserver(onLayout);
    resize.observe(canvas);
    resize.observe(home);

    // Motion preferences can change while the page is open.
    const prefs = ['(prefers-reduced-motion: reduce)', '(forced-colors: active)'].map((q) => window.matchMedia(q));
    const onPref = () => { if (prefs.some((m) => m.matches)) goStill(); };
    prefs.forEach((m) => m.addEventListener?.('change', onPref));

    // Note: React StrictMode (dev only) runs this effect twice; the second run finds the intro
    // already marked done by the first cleanup, so `npm run dev` shows no preloader.
    return () => {
      removeHurry();
      disposers.forEach((dispose) => dispose());
      timers.forEach(window.clearTimeout);
      window.clearTimeout(introTimer);
      window.cancelAnimationFrame(layoutFrame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onLayout);
      window.removeEventListener('pageshow', onShow);
      document.removeEventListener('visibilitychange', onVisible);
      prefs.forEach((m) => m.removeEventListener?.('change', onPref));
      resize.disconnect();
      tide.destroy();
      if (tideRef.current === tide) tideRef.current = null;
      pourStore.set({ live: false, intro: 'done', landed: true });
    };
  }, [allowed]);

  // Theme switch: same water, new colours. This child effect runs before ThemeProvider's own
  // layout effect sets data-theme, so the read waits a microtask (still before the view
  // transition snapshots the new theme).
  useLayoutEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled && tideRef.current && canvasRef.current) {
        tideRef.current.setColors(readColors(canvasRef.current));
      }
    });
    return () => { cancelled = true; };
  }, [isDark]);

  // The name and note exist only while the preloader can still need them.
  const showDrop = pourStore.planned && allowed && !(intro === 'done' && landed);

  return (
    <>
      {allowed && <canvas ref={canvasRef} className="pour-tide" data-mode="live" aria-hidden="true" role="presentation" />}
      {showDrop && (
        <div ref={dropRef} className="pour-drop" aria-hidden="true">
          <div className="pour-drop-stage">
            <div className="pour-drop-block">
              <p className="pour-drop-name">
                {[...NAME].map((ch, i) => <span key={i} data-letter="">{ch}</span>)}
                <span className="pour-drop-base" />
              </p>
              <p className="pour-drop-note">{NOTE}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
