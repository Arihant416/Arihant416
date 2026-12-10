// Motion Prompt #245 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#245
// Motion Prompt #012 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#012
// Motion Prompt #089 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#089
// Motion Prompt #257 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#257
//
// The liquid-glass header. One glass element (.lg-bar) is the whole effect:
//
// - Preloader (#089 + #012): on the first visit of a session the bar starts as a 128 px droplet
//   in the middle of the screen, counts real loading progress and squashes (#012 shape morph,
//   backOut 1.6, swell 0.07), then rises (#089's 0.55 s cubic lift) and spreads into the header
//   pill (#012's 0.58 s morph window). It is the same element as the header glass, so the
//   handoff is continuous by construction; the nav is revealed through the spreading glass
//   (a clip-path that follows the bar), never on bare page.
// - Shrinking header (#245): within the first 70 px of scroll the docked bar (page width) eases
//   into a slim floating pill (content width), the brand name folds away and the shadow deepens.
// - Liquid glass (#257): an SVG displacement filter (lensMap.js) applied with backdrop-filter in
//   Chromium; Safari and Firefox get blur + saturate. The specular rim leans toward the pointer
//   while the pointer is near the header.
//
// rAF runs only while something moves (intro, pointer light settling, scroll in the 0-70 px
// band). Measurements happen on resize / font load / ResizeObserver only; frames only write.

import { createLensMaps, fallbackLensMaps, FRINGE, MAP_RANGE } from './lensMap';
import { getIntroPhase, setIntroPhase } from './intro';

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const lerp = (a, b, t) => a + (b - a) * t;
const P = (t, a, b) => clamp01((t - a) / (b - a));
// Cubic ease-in-out: #245 (shrink) and #089 (lift) both specify it.
const eIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eOut = (x) => 1 - Math.pow(1 - x, 3);
// #012: backOut with s = 1.6 (slight overshoot).
const backOut = (x, s = 1.6) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

// --- #245 Shrinking header ---------------------------------------------------------------
const SHRINK_DISTANCE = 70; // #245: fully shrunk after 70 px of scroll
const TARGET = 44; // every control in the pill keeps a 44 px target
const CONTAINER = 1440; // .page-shell max width (index.css --container)
const DOCK = { wide: { h: 60, top: 8 }, narrow: { h: 52, top: 8 } }; // = the old header rows (68 / 60 px)
const FLOAT = { h: 52, top: 10 }; // #245: top gap 0 → 10
const GAP = { dock: 16, float: 8 }; // #245: nav spacing 56 → 40 (≈0.7×); here 16 → 8 between groups
// #245 shadow: offset 2 → 5, blur 6 → 16, alpha .08 → .30 · #257 droplet: 6 down, blur 18, .35
const SHADOW_DOCK = [2, 6, 0.08];
const SHADOW_FLOAT = [5, 16, 0.3];
const SHADOW_DROP = [6, 18, 0.35];

// #150 Scrollspy: the current item is the last section whose top is above a trigger line 40 px
// below the top of the reading area, which here starts under the floating pill.
export const SPY_LINE = FLOAT.top + FLOAT.h + 40;

// --- #089 Preloader + #012 Shape morph ---------------------------------------------------
const DROP = 128; // #012 base radius 64
const MIN_ON_SCREEN = 700;
const LATEST_HANDOFF = 850; // + 750 ms of handoff = everything settled by 1600 ms
const RISE = 550; // #089: the screen lifts away in 0.55 s, cubic ease-in-out
const MORPH_DELAY = 170;
const MORPH = 580; // #012: morph runs from 0.62 s to 0.04 s before the segment ends (0.58 s)
const SEGMENT = 1175; // #012: 1.175 s per shape
const SWELL = 0.07; // #012: scale swells by 1 + 0.07 sin(pi p) during a morph
const SQUASH = [1.12, 0.89]; // the droplet gathers (squash) before it rises
const STRETCH = 0.12; // and stretches while it travels
const SIGNALS = { mounted: 0.15, maps: 0.2, fonts: 0.3, load: 0.35 };
const SHAPES = [[1, 1], SQUASH];

// Pointer light: eases toward the pointer while it is within this distance of the header.
const LIGHT_REACH = 240;
const LIGHT_REST = { x: -0.35, y: -1 };
const LIGHT_TAU = 110; // ms

export function createLiquidHeader(elements, { reduceMotion = false } = {}) {
  const { header, track, actions, brandName, count, fill, filter, avoid } = elements;
  const root = document.documentElement;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const touch = window.matchMedia('(pointer: coarse)');
  const forcedColors = window.matchMedia('(forced-colors: active)');
  const connection = navigator.connection;
  const limitedDevice =
    navigator.deviceMemory <= 3 || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);
  // Only Chromium renders an SVG filter inside backdrop-filter. userAgentData exists only in
  // Chromium, so this is feature-honest without parsing the UA string.
  const chromium = !!navigator.userAgentData?.brands?.some(({ brand }) => brand === 'Chromium');
  const urlBackdrop = typeof CSS !== 'undefined' && CSS.supports?.('backdrop-filter', 'url(#lg-refract)');

  let destroyed = false;
  let frame = 0;
  let overBudget = false;
  let maps = null;
  let mapToken = 0;
  let mapTimer = 0;

  // Measured on resize / font load / ResizeObserver; frames only read these numbers.
  const m = { vw: 0, vh: 0, wide: false, shell: 0, gutter: 20, w1: 0, brandW: 0, dropY: 0 };

  // Scroll (#245); -1 forces the first write.
  let q = -1;
  let navBottom = FLOAT.top + FLOAT.h;

  // Pointer light, in bar-relative units (-1..1).
  const light = { x: LIGHT_REST.x, y: LIGHT_REST.y, tx: LIGHT_REST.x, ty: LIGHT_REST.y, last: 0 };

  // Intro. A remount mid-handoff (route change) just settles; a remount while still counting
  // (StrictMode in development) starts the droplet again.
  if (getIntroPhase() === 'rise' || getIntroPhase() === 'settle') setIntroPhase('done');
  let intro =
    getIntroPhase() === 'drop'
      ? { t0: 0, handoff: 0, shown: 0, target: 0, done: {}, last: 0, from: [1, 1], cy: 0 }
      : null;

  // Last written values (skip redundant DOM writes).
  const written = {};
  const setVar = (name, value) => {
    if (written[name] === value) return;
    written[name] = value;
    header.style.setProperty(name, value);
  };
  const setAttr = (node, name, value) => {
    const key = `${node.dataset.lgKey}:${name}`;
    if (written[key] === value) return;
    written[key] = value;
    node.setAttribute(name, value);
  };

  // --- measurement ---------------------------------------------------------------------
  const shown = (node) => !!node && node.offsetParent !== null;

  function measure() {
    m.vw = root.clientWidth;
    m.vh = window.innerHeight;
    m.wide = m.vw >= 1000;
    m.shell = Math.min(m.vw, CONTAINER);
    // index.css --gutter: clamp(1.25rem, 5vw, 4.5rem); vw includes the scrollbar.
    m.gutter = Math.min(72, Math.max(20, window.innerWidth * 0.05));
    // The brand name folds away in the floating pill; its width (text + the gap before it,
    // which is its own padding) is what the CSS collapses.
    m.brandW = shown(brandName) ? Math.ceil(brandName.offsetWidth) : 0;
    // Groups are flex: none, so these widths do not depend on the pill's width or on q.
    const groups = [TARGET, shown(track) ? track.scrollWidth : 0, actions.scrollWidth].filter(Boolean);
    const content = groups.reduce((sum, width) => sum + width, 0) + GAP.float * (groups.length - 1);
    m.w1 = Math.min(dockWidth(), content + (FLOAT.h - TARGET));
    setVar('--brand-name-w', `${m.brandW}px`);

    if (intro) {
      // The droplet waits in the middle of the screen, but never on top of the headline.
      const half = DROP / 2 + 16;
      let cy = m.vh / 2;
      const rect = avoid?.getBoundingClientRect();
      if (rect && rect.height && cy + half > rect.top && cy - half < rect.bottom && m.vw / 2 + half > rect.left && m.vw / 2 - half < rect.right) {
        cy = Math.min(m.vh - half, rect.bottom + half);
      }
      m.dropY = cy;
      if (!intro.cy) intro.cy = cy;
    }
  }

  const dock = () => (m.wide ? DOCK.wide : DOCK.narrow);
  // Docked, the glass spans the page column and its controls line up with the page's text.
  const dockWidth = () => m.shell - 2 * m.gutter + (dock().h - TARGET);

  // Pill geometry for a shrink amount (#245): docked page-width bar → floating content pill.
  function pill(amount) {
    const h = lerp(dock().h, FLOAT.h, amount);
    const w = lerp(dockWidth(), m.w1, amount);
    return {
      left: (m.vw - w) / 2,
      top: lerp(dock().top, FLOAT.top, amount),
      w,
      h,
      pad: (h - TARGET) / 2,
      gap: lerp(GAP.dock, GAP.float, amount),
      shadow: SHADOW_DOCK.map((value, i) => lerp(value, SHADOW_FLOAT[i], amount)),
    };
  }

  const shrinkAmount = () => {
    const y = Math.max(0, window.scrollY);
    if (reduceMotion) return y > SHRINK_DISTANCE / 2 ? 1 : 0; // final states only, no in-between
    return eIO(clamp01(y / SHRINK_DISTANCE));
  };

  // --- writes ----------------------------------------------------------------------------
  function writeNav(g, amount) {
    setVar('--nav-left', `${g.left.toFixed(2)}px`);
    setVar('--nav-top', `${g.top.toFixed(2)}px`);
    setVar('--nav-w', `${g.w.toFixed(2)}px`);
    setVar('--nav-h', `${g.h.toFixed(2)}px`);
    setVar('--nav-pad', `${g.pad.toFixed(2)}px`);
    setVar('--nav-gap', `${g.gap.toFixed(2)}px`);
    setVar('--nav-q', amount.toFixed(4));
    navBottom = g.top + g.h;
  }

  function writeBar({ left, top, w, h, sx = 1, sy = 1, shadow }) {
    setVar('--lg-left', `${left.toFixed(2)}px`);
    setVar('--lg-top', `${top.toFixed(2)}px`);
    setVar('--lg-w', `${w.toFixed(2)}px`);
    setVar('--lg-h', `${h.toFixed(2)}px`);
    setVar('--lg-sx', sx.toFixed(4));
    setVar('--lg-sy', sy.toFixed(4));
    setVar('--lg-sh-y', `${shadow[0].toFixed(2)}px`);
    setVar('--lg-sh-blur', `${shadow[1].toFixed(2)}px`);
    setVar('--lg-sh-a', shadow[2].toFixed(3));
    if (!filter) return;
    // The pill is drawn from three map tiles (left cap · stretched column · right cap) in the
    // element's own, untransformed coordinates.
    const half = h / 2;
    const [capL, column, capR] = filter.images;
    const hs = h.toFixed(2);
    setAttr(capL, 'width', half.toFixed(2));
    setAttr(capL, 'height', hs);
    setAttr(column, 'x', (half - 1).toFixed(2));
    setAttr(column, 'width', Math.max(0.01, w - h + 2).toFixed(2));
    setAttr(column, 'height', hs);
    setAttr(capR, 'x', (w - half).toFixed(2));
    setAttr(capR, 'width', half.toFixed(2));
    setAttr(capR, 'height', hs);
    filter.passes.forEach((pass, i) => setAttr(pass, 'scale', (MAP_RANGE * half * FRINGE[i]).toFixed(2)));
  }

  // During the handoff the nav is only visible through the glass: a rounded clip that tracks
  // the bar's on-screen box, in the nav's own coordinates.
  function writeClip(navBox, bl, bt, bw, bh, sx, sy) {
    const w = bw * sx;
    const h = bh * sy;
    const left = bl + (bw - w) / 2 - navBox.left;
    const top = bt + (bh - h) / 2 - navBox.top;
    const right = navBox.w - (left + w);
    const bottom = navBox.h - (top + h);
    const r = Math.min(w, h) / 2;
    setVar('--nav-clip', `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px round ${r.toFixed(1)}px)`);
  }

  function writeLight() {
    setVar('--lg-px', light.x.toFixed(3));
    setVar('--lg-py', light.y.toFixed(3));
  }

  // --- intro (#089 + #012) ---------------------------------------------------------------
  function markSignal(name) {
    if (!intro || intro.done[name]) return;
    intro.done[name] = true;
    intro.target = Object.keys(intro.done).reduce((sum, key) => sum + SIGNALS[key], 0);
  }

  function wobble(t) {
    // #012 timing, phased so the first morph (circle → squash) starts on the first frame.
    const u = t + SEGMENT - 620;
    const index = Math.floor(u / SEGMENT);
    const local = u - index * SEGMENT;
    const pr = P(local, SEGMENT - 620, SEGMENT - 40);
    const p = backOut(pr);
    const a = SHAPES[index % 2];
    const b = SHAPES[(index + 1) % 2];
    const swell = 1 + SWELL * Math.sin(Math.PI * pr);
    return [lerp(a[0], b[0], p) * swell, lerp(a[1], b[1], p) * swell];
  }

  function introFrame(now) {
    if (!intro.t0) intro.t0 = now;
    const t = now - intro.t0;
    const dt = intro.last ? Math.min(64, now - intro.last) : 16.7;
    intro.last = now;

    // Honest progress: approach the share of real signals that have completed.
    const gap = intro.target - intro.shown;
    intro.shown = Math.abs(gap) < 0.004 ? intro.target : intro.shown + gap * (1 - Math.exp(-dt / 120));
    // A late font swap may move the headline; the waiting droplet glides, never jumps.
    intro.cy += (m.dropY - intro.cy) * (1 - Math.exp(-dt / 120));

    const amount = shrinkAmount();
    const goal = pill(amount);
    writeNav(goal, amount);

    if (!intro.handoff) {
      const ready = intro.target >= 1 && intro.shown >= 0.995;
      if ((t >= MIN_ON_SCREEN && ready) || t >= LATEST_HANDOFF) {
        intro.handoff = t;
        intro.from = wobble(t);
        setIntroPhase('rise');
        header.dataset.intro = 'rise';
      }
    }

    const percent = Math.round(intro.shown * 100);
    if (count && count.dataset.value !== String(percent)) {
      count.dataset.value = String(percent);
      count.textContent = `${percent}%`;
    }
    if (fill) fill.style.transform = `translate3d(0, ${((1 - intro.shown) * 100).toFixed(2)}%, 0)`;

    if (!intro.handoff) {
      const [sx, sy] = wobble(t);
      const left = (m.vw - DROP) / 2;
      const top = intro.cy - DROP / 2;
      writeBar({ left, top, w: DROP, h: DROP, sx, sy, shadow: SHADOW_DROP });
      writeClip(goal, left, top, DROP, DROP, sx, sy);
      return true;
    }

    const since = t - intro.handoff;
    const pl = P(since, 0, RISE);
    const pm = P(since, MORPH_DELAY, MORPH_DELAY + MORPH);
    const b = pm > 0 ? backOut(pm) : 0;
    const w = lerp(DROP, goal.w, b);
    const h = lerp(DROP, goal.h, b);
    const relax = eOut(P(since, 0, RISE * 0.35));
    const stretch = 1 + STRETCH * Math.sin(Math.PI * pl) * clamp01(1 - b);
    const swell = 1 + SWELL * Math.sin(Math.PI * pm);
    const sx = lerp(intro.from[0], 1, relax) / stretch;
    const sy = lerp(intro.from[1], 1, relax) * stretch * swell;
    const lift = eIO(pl);
    const cx = lerp(m.vw / 2, goal.left + goal.w / 2, lift);
    const cy = lerp(intro.cy, goal.top + goal.h / 2, lift);
    const shadowMix = clamp01(b);
    writeBar({
      left: cx - w / 2,
      top: cy - h / 2,
      w,
      h,
      sx,
      sy,
      shadow: SHADOW_DROP.map((value, i) => lerp(value, goal.shadow[i], shadowMix)),
    });
    writeClip(goal, cx - w / 2, cy - h / 2, w, h, sx, sy);

    if (since >= RISE && getIntroPhase() === 'rise') {
      setIntroPhase('settle');
      header.dataset.intro = 'settle';
    }
    if (since >= MORPH_DELAY + MORPH) {
      finishIntro();
      return false;
    }
    return true;
  }

  function finishIntro() {
    if (!intro) return;
    intro = null;
    setIntroPhase('done');
    delete header.dataset.intro;
    header.style.removeProperty('--nav-clip');
    delete written['--nav-clip'];
    if (fill) fill.style.removeProperty('transform');
    q = -1; // force a full write
    renderScroll();
    scheduleMaps();
  }

  // --- frame loop --------------------------------------------------------------------------
  let sampling = null;

  function lightFrame(now) {
    const dt = light.last ? Math.min(64, now - light.last) : 16.7;
    light.last = now;
    const dx = light.tx - light.x;
    const dy = light.ty - light.y;
    if (Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002) {
      light.x = light.tx;
      light.y = light.ty;
      light.last = 0;
      writeLight();
      return false;
    }
    const k = 1 - Math.exp(-dt / LIGHT_TAU);
    light.x += dx * k;
    light.y += dy * k;
    writeLight();
    return true;
  }

  function tick(now) {
    frame = 0;
    let again = false;
    if (intro) again = introFrame(now) || again;
    if (light.x !== light.tx || light.y !== light.ty) again = lightFrame(now) || again;
    if (sampling && !sampling.done) again = sampleFrame(now) || again;
    if (again && !destroyed) frame = window.requestAnimationFrame(tick);
  }

  const wake = () => {
    if (!frame && !destroyed) frame = window.requestAnimationFrame(tick);
  };

  function renderScroll() {
    if (intro) return;
    const amount = shrinkAmount();
    if (amount === q) return;
    q = amount;
    const g = pill(q);
    writeNav(g, q);
    writeBar(g);
  }

  // Over-budget guard on touch devices (as SunsetSky): if scrolling under the refracting glass
  // drops frames, fall back to the blur glass for the rest of the visit.
  function sampleFrame(now) {
    const elapsed = sampling.last ? now - sampling.last : 0;
    sampling.last = now;
    if (!document.hidden && elapsed > 0 && elapsed < 90) {
      sampling.samples += 1;
      if (elapsed > 24) sampling.slow += 1;
    }
    if (sampling.samples >= 20) {
      if (sampling.slow >= 14) {
        overBudget = true;
        applyGlassMode();
      }
      sampling = { done: true };
      return false;
    }
    return now - sampling.lastScroll < 200;
  }

  let scrollFrame = 0;
  function onScroll() {
    if (!scrollFrame) {
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        renderScroll();
      });
    }
    if (touch.matches && header.dataset.glass === 'refract' && !overBudget && !sampling?.done) {
      sampling = sampling || { samples: 0, slow: 0, last: 0 };
      sampling.lastScroll = performance.now();
      wake();
    }
  }

  function onPointer(event) {
    if (!finePointer.matches || reduceMotion || event.pointerType === 'touch') return;
    if (event.clientY < navBottom + LIGHT_REACH) {
      // The highlight leans toward the pointer: x across the page, y by distance below the bar.
      light.tx = clamp01(event.clientX / Math.max(1, m.vw)) * 2 - 1;
      light.ty = -1 + clamp01(event.clientY / (navBottom + LIGHT_REACH)) * 0.8;
    } else {
      light.tx = LIGHT_REST.x;
      light.ty = LIGHT_REST.y;
    }
    if (light.tx !== light.x || light.ty !== light.y) wake();
  }

  function onPointerLeave() {
    light.tx = LIGHT_REST.x;
    light.ty = LIGHT_REST.y;
    wake();
  }

  // --- glass mode + maps -------------------------------------------------------------------
  function applyGlassMode() {
    const refract =
      chromium && urlBackdrop && maps && !limitedDevice && !connection?.saveData && !forcedColors.matches && !overBudget;
    header.dataset.glass = refract ? 'refract' : 'frost';
  }

  function setMapHrefs(next) {
    if (!filter) return;
    const [capL, column, capR] = filter.images;
    capL.setAttribute('href', next.left);
    column.setAttribute('href', next.column);
    capR.setAttribute('href', next.right);
  }

  async function buildMaps() {
    const token = ++mapToken;
    const tallest = intro ? DROP : dock().h;
    const size = Math.round(tallest * Math.min(2, window.devicePixelRatio || 1));
    if (maps && Math.abs(maps.size - size) < 2) {
      markSignal('maps');
      return;
    }
    let next;
    try {
      next = await createLensMaps(size);
    } catch {
      next = fallbackLensMaps();
    }
    if (destroyed || token !== mapToken) {
      next.revoke();
      return;
    }
    const previous = maps;
    maps = next;
    setMapHrefs(next);
    // The old maps stay valid until the filter has picked up the new ones.
    if (previous) window.setTimeout(previous.revoke, 1000);
    markSignal('maps');
    applyGlassMode();
  }

  function scheduleMaps() {
    window.clearTimeout(mapTimer);
    mapTimer = window.setTimeout(buildMaps, 150);
  }

  // --- lifecycle ---------------------------------------------------------------------------
  function relayout() {
    if (destroyed) return;
    measure();
    if (intro) {
      wake();
    } else {
      q = -1;
      renderScroll();
    }
  }

  function onResize() {
    relayout();
    scheduleMaps();
  }

  function skipIntro() {
    if (intro) finishIntro();
  }

  measure();
  writeLight();
  header.dataset.glass = 'frost';
  if (intro) {
    header.dataset.intro = 'drop';
    markSignal('mounted');
    const goal = pill(shrinkAmount());
    const left = (m.vw - DROP) / 2;
    const top = intro.cy - DROP / 2;
    writeNav(goal, shrinkAmount());
    writeBar({ left, top, w: DROP, h: DROP, shadow: SHADOW_DROP });
    writeClip(goal, left, top, DROP, DROP, 1, 1);
    if (document.readyState === 'complete') markSignal('load');
    else window.addEventListener('load', () => markSignal('load'), { once: true });
    (document.fonts?.ready ?? Promise.resolve()).then(() => markSignal('fonts'));
    header.addEventListener('focusin', skipIntro);
    wake();
  } else {
    renderScroll();
  }
  buildMaps();

  // Observe the intrinsic pieces only (their size never depends on the pill's width).
  const resizeObserver = window.ResizeObserver ? new ResizeObserver(() => relayout()) : null;
  [track, actions, brandName].forEach((node) => node && resizeObserver?.observe(node));
  document.fonts?.ready?.then(() => relayout());

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave);
  forcedColors.addEventListener?.('change', applyGlassMode);

  return {
    relayout,
    destroy() {
      destroyed = true;
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(scrollFrame);
      window.clearTimeout(mapTimer);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      header.removeEventListener('focusin', skipIntro);
      forcedColors.removeEventListener?.('change', applyGlassMode);
      maps?.revoke();
    },
  };
}
