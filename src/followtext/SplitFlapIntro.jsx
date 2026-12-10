// Motion Prompt #089 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#089
// Motion Prompt #255 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#255
// Motion Prompt #256 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#256
//
// The preloader: a split-flap board (#255) on a curtain (#089) that settles on
// "Arihant Jain" over "Senior Backend Engineer · Platform". At the handoff the board's
// letters leave their tiles and travel (FLIP, #256) into their own places in the hero
// eyebrow while the tiles shrink away and the curtain lifts; the hero's own staggered
// reveal starts on that same beat.
//
// #255, kept: 90 ms per flip; 3–5 flips per letter through intermediate letters
// (same formula); letters that stay the same do not move; a flip folds the current top
// half down around the hinge (darkening up to 35%) and then unfolds the next bottom
// half; a 45 ms stagger per column from the left; tile 34 × 54 with radius 5 and 4px
// gaps (in em). Adapted: the stagger runs by column position, so the smaller second
// row flips in the same left-to-right wave; the cascade is already 450 ms in when the
// first frame paints (a board you walk up to is already turning), which lets it settle
// inside the 1.6 s budget without changing a single designed duration.
// #089, kept: the curtain moves up and out over 0.55 s, cubic ease-in-out; the page
// starts revealing as it lifts; a number and a 180 × 4 bar. Adapted: the number is
// driven by real loading signals, not a timer.
// #256, kept: movers travel from First to Last over 0.65 s, cubic ease-in-out; the
// items that drop out shrink 1 → 0.75 and fade 1 → 0 over 0.25 s, cubic ease-out.
// Adapted: the movers are the letters, the leavers are the tiles and the meter.
import { useLayoutEffect, useRef } from 'react';
import { NAME, ROLE } from './identity';
import { intro, TIMING, useIntroPhase } from './intro';

const FLIP_MS = 90; // #255
const STAGGER_MS = 45; // #255
const HEAD_START_MS = 450;
const SETTLE_BY_MS = HEAD_START_MS + TIMING.minShow - 80; // cascade clock: settled 80 ms before the handoff
const GLYPHS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789·';
const LEAVE_MS = 250; // #256: leavers shrink and fade
const LIFT_MS = 550; // #089: curtain up and out
const FLY_MS = 650; // #256: movers travel
const SEP_FADE_MS = 200;
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)'; // cubic ease-in-out
const EASE_OUT = 'cubic-bezier(0.33, 1, 0.68, 1)'; // cubic ease-out
const SITE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SHELL = 40; // share of the meter for the app shell itself (HTML, CSS, JS, first render)
const FONTS = 30; // document.fonts.ready
const LOAD = 30; // window load

// Rows → words → tiles. A word keeps its trailing blank tile, so a wrapped row breaks
// between words, like a real board.
function buildRow(text, row) {
  const words = text.split(' ');
  let index = 0;
  return words.map((word, at) => {
    const chars = Array.from(word);
    if (at < words.length - 1) chars.push(' ');
    return chars.map((ch) => ({ ch, row, index: index++ }));
  });
}

const ROWS = [buildRow(NAME, 0), buildRow(ROLE, 1)];

function Tile() {
  return (
    <span className="ft-tile">
      <span className="ft-half ft-half--top"><span className="ft-g" /></span>
      <span className="ft-half ft-half--bot"><span className="ft-g" /></span>
      <span className="ft-flap ft-flap--top"><span className="ft-g" /></span>
      <span className="ft-flap ft-flap--bot"><span className="ft-g" /></span>
    </span>
  );
}

// #255: the flips a letter goes through, from blank to its letter. The count stays in
// #255's 3–5 range; tiles far to the right (which start late) take fewer, so the
// whole board has settled a beat before the handoff.
function flipSequence(tile, start) {
  const designed = 3 + ((tile.index * 5 + tile.row) % 3);
  const flips = Math.max(3, Math.min(designed, Math.floor((SETTLE_BY_MS - start) / FLIP_MS)));
  const sequence = [' '];
  for (let step = 1; step < flips; step += 1) {
    sequence.push(GLYPHS[(GLYPHS.indexOf(' ') + step * 7 + tile.index) % GLYPHS.length]);
  }
  sequence.push(tile.ch);
  return { flips, sequence };
}

function setGlyph(tile, slot, ch) {
  if (tile.shown[slot] === ch) return;
  tile.shown[slot] = ch;
  tile.glyphs[slot].textContent = ch;
}

function setFlap(tile, which, scale) {
  const flap = which === 0 ? tile.flapTop : tile.flapBottom;
  const state = scale == null ? 'off' : scale.toFixed(3);
  if (tile.flapState[which] === state) return;
  tile.flapState[which] = state;
  if (scale == null) {
    flap.style.visibility = '';
    return;
  }
  flap.style.visibility = 'visible';
  flap.style.transform = `scaleY(${state})`;
  flap.style.setProperty('--shade', (0.35 * (1 - scale)).toFixed(3));
}

// One frame of one tile at time u (ms on the cascade's clock).
function paintTile(tile, u) {
  let current = tile.ch;
  let next = tile.ch;
  let fold = 0;
  const t = u - tile.start;
  if (tile.ch !== ' ') {
    if (t < 0) {
      current = next = ' ';
    } else {
      const step = Math.floor(t / FLIP_MS);
      if (step < tile.flips) {
        current = tile.sequence[step];
        next = tile.sequence[step + 1];
        fold = (t - step * FLIP_MS) / FLIP_MS;
      }
    }
  }
  setGlyph(tile, 0, fold > 0 ? next : current); // behind, top: the next letter
  setGlyph(tile, 1, current); // behind, bottom: the current letter
  if (fold <= 0) {
    setFlap(tile, 0, null);
    setFlap(tile, 1, null);
  } else if (fold < 0.5) {
    setGlyph(tile, 2, current); // the current top half folds down
    setFlap(tile, 0, 1 - fold * 2);
    setFlap(tile, 1, null);
  } else {
    setGlyph(tile, 3, next); // the next bottom half unfolds
    setFlap(tile, 0, null);
    setFlap(tile, 1, fold * 2 - 1);
  }
}

export default function SplitFlapIntro() {
  const phase = useIntroPhase();
  const rootRef = useRef(null);
  const curtainRef = useRef(null);
  const boardRef = useRef(null);
  const countRef = useRef(null);
  const barRef = useRef(null);

  useLayoutEffect(() => {
    if (intro.get() !== 'board') {
      // Remounted after the handoff began (e.g. a route change mid-flight): finish.
      intro.set('done');
      return undefined;
    }
    const root = rootRef.current;
    const curtain = curtainRef.current;
    const board = boardRef.current;
    const count = countRef.current;
    const bar = barRef.current;

    // --- Measure once, before the first paint -----------------------------------------
    // The board is laid over the eyebrow it will become: the role row on the eyebrow's
    // role line, starting where "Senior" starts; the name row above it, from the
    // eyebrow's left edge. At the handoff the role letters only tighten along their own
    // line and the name settles down onto the start of it; nothing crosses the headline.
    const nameAnchor = document.querySelector('[data-ft-eyebrow] .ft-eyebrow__name')?.getBoundingClientRect();
    const roleAnchor = document.querySelector('[data-ft-eyebrow] .ft-eyebrow__role')?.getClientRects()[0];
    if (nameAnchor && roleAnchor && nameAnchor.width > 0) {
      const roleRow = board.querySelector('.ft-row--role');
      board.style.position = 'absolute';
      board.style.left = `${nameAnchor.left}px`;
      board.style.maxWidth = `${window.innerWidth - nameAnchor.left - 8}px`;
      roleRow.style.marginLeft = `${Math.max(0, roleAnchor.left - nameAnchor.left)}px`;
      const boardBox = board.getBoundingClientRect();
      const firstRoleTile = roleRow.querySelector('.ft-tile').getBoundingClientRect();
      const top = roleAnchor.top + roleAnchor.height / 2 - (firstRoleTile.top - boardBox.top) - firstRoleTile.height / 2;
      board.style.top = `${Math.max(8, top)}px`;
    }
    const elements = board.querySelectorAll('.ft-tile');
    const nameRow = board.querySelector('.ft-row--name').querySelectorAll('.ft-tile');
    const left0 = nameRow[0].getBoundingClientRect().left;
    const pitch = nameRow[1].getBoundingClientRect().left - left0 || 1;
    const tiles = ROWS.flat(2).map((tile, at) => {
      const element = elements[at];
      const flaps = element.querySelectorAll('.ft-flap');
      // #255's stagger, by column position measured in name-row tiles
      const start = Math.max(0, (element.getBoundingClientRect().left - left0) / pitch) * STAGGER_MS;
      return {
        ...tile,
        ...flipSequence(tile, start),
        element,
        start,
        glyphs: element.querySelectorAll('.ft-g'),
        flapTop: flaps[0],
        flapBottom: flaps[1],
        shown: [null, null, null, null],
        flapState: [null, null],
      };
    });
    tiles.forEach((tile) => paintTile(tile, HEAD_START_MS));

    // --- Honest progress --------------------------------------------------------------
    const signals = { fonts: !document.fonts, load: document.readyState === 'complete' };
    const target = () => SHELL + (signals.fonts ? FONTS : 0) + (signals.load ? LOAD : 0);
    const onLoad = () => { signals.load = true; };
    if (!signals.load) window.addEventListener('load', onLoad, { once: true });

    let frame = 0;
    let t0 = 0;
    let lastNow = 0;
    let shownValue = 0;
    let shownText = '';
    let handedOff = false;
    let finished = false;
    let layer = null;
    let landTimer = 0;
    const animations = [];

    const eyebrowParts = () => {
      const vis = document.querySelector('[data-ft-eyebrow] .ft-eyebrow__vis');
      return {
        vis,
        sep: vis?.querySelector('.ft-eyebrow__sep'),
        name: vis?.querySelector('.ft-eyebrow__name')?.firstChild,
        role: vis?.querySelector('.ft-eyebrow__role')?.firstChild,
      };
    };

    function land() {
      if (finished) return;
      finished = true;
      window.clearTimeout(landTimer);
      window.cancelAnimationFrame(frame);
      // The real eyebrow returns in the same task that removes the clones: no blink.
      const { vis, sep } = eyebrowParts();
      vis?.removeAttribute('data-hidden');
      if (sep) sep.style.visibility = '';
      layer?.remove();
      layer = null;
      intro.set('done');
    }

    function handoff() {
      handedOff = true;
      tiles.forEach((tile) => paintTile(tile, Number.POSITIVE_INFINITY));
      // The meter leaves showing the truth: 100% only if everything really arrived.
      const final = Math.max(Math.round(shownValue), target() >= 100 ? 100 : 0);
      count.textContent = `${String(final).padStart(3, '0')}%`;
      bar.style.transform = `scaleX(${final / 100})`;
      if (typeof board.animate !== 'function') {
        land();
        return;
      }

      // Reads first (First and Last of every letter), then writes.
      const { vis, sep, name, role } = eyebrowParts();
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      const curtainHeight = curtain.offsetHeight;
      const flights = [];
      let fromColor = '';
      let toColor = '';
      let toSize = 13;
      const visRect = vis?.getBoundingClientRect();
      const canFly = !!(name && role && visRect && visRect.width > 0 &&
        visRect.bottom > 0 && visRect.top < window.innerHeight);
      if (canFly) {
        const range = document.createRange();
        const visStyle = window.getComputedStyle(vis);
        toColor = visStyle.color;
        toSize = parseFloat(visStyle.fontSize) || 13;
        fromColor = window.getComputedStyle(board).color;
        const offsets = [0, 0];
        for (const tile of tiles) {
          const at = offsets[tile.row]++;
          if (tile.ch === ' ') continue;
          const node = tile.row === 0 ? name : role;
          range.setStart(node, at);
          range.setEnd(node, at + 1);
          flights.push({
            ch: tile.ch,
            from: tile.element.getBoundingClientRect(),
            to: range.getBoundingClientRect(),
            size: parseFloat(window.getComputedStyle(tile.element).fontSize),
          });
        }
      }

      root.dataset.lifting = ''; // the page is interactive from this frame
      if (canFly) {
        layer = document.createElement('div');
        layer.className = 'ft-flight';
        layer.setAttribute('aria-hidden', 'true');
        for (const flight of flights) {
          const glyph = document.createElement('span');
          glyph.className = 'ft-fly';
          glyph.textContent = flight.ch;
          Object.assign(glyph.style, {
            left: `${flight.from.left + scrollX}px`,
            top: `${flight.from.top + scrollY}px`,
            width: `${flight.from.width}px`,
            height: `${flight.from.height}px`,
            lineHeight: `${flight.from.height}px`,
            fontSize: `${flight.size}px`,
            color: fromColor,
          });
          flight.glyph = glyph;
          layer.append(glyph);
        }
        document.body.append(layer);
        board.dataset.handoff = ''; // the tiles' own glyphs hide in the same frame

        // #256: First → Last. Centres meet, and the size becomes the eyebrow's.
        for (const { glyph, from, to, size } of flights) {
          const dx = to.left + to.width / 2 - (from.left + from.width / 2);
          const dy = to.top + to.height / 2 - (from.top + from.height / 2);
          animations.push(glyph.animate(
            [
              { transform: 'translate(0px, 0px) scale(1)', color: fromColor },
              { transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${(toSize / size).toFixed(4)})`, color: toColor },
            ],
            { duration: FLY_MS, easing: EASE_IN_OUT, fill: 'forwards' },
          ));
        }
        // The one eyebrow glyph no tile carries (the " · " between name and role).
        if (sep && window.getComputedStyle(sep).display !== 'none') {
          sep.style.visibility = 'visible';
          animations.push(sep.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: SEP_FADE_MS, delay: FLY_MS - SEP_FADE_MS, easing: SITE_EASE, fill: 'backwards',
          }));
        }
      }

      // #256 leavers: the tiles and meter shrink away; #089: the curtain lifts.
      board.animate(
        [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.75)', opacity: 0 }],
        { duration: LEAVE_MS, easing: EASE_OUT, fill: 'forwards' },
      );
      curtain.animate(
        [{ transform: 'translateY(0px)' }, { transform: `translateY(${-(curtainHeight + 72)}px)` }],
        { duration: LIFT_MS, easing: EASE_IN_OUT, fill: 'forwards' },
      );
      intro.set('handoff'); // the hero's reveal starts on this beat

      const done = canFly ? FLY_MS : LIFT_MS;
      Promise.all(animations.map((animation) => animation.finished)).then(land, land);
      landTimer = window.setTimeout(land, done + 120); // if a finished promise never settles
    }

    function loop(now) {
      frame = 0;
      if (!t0) {
        t0 = now;
        // Fonts start loading once the first frame has been laid out.
        document.fonts?.ready.then(() => { signals.fonts = true; });
      }
      const elapsed = now - t0;
      tiles.forEach((tile) => paintTile(tile, HEAD_START_MS + elapsed));

      // The number eases toward what has really loaded (#089 counts with an ease-out).
      const dt = lastNow ? Math.min(now - lastNow, 64) : 16.7;
      lastNow = now;
      const goal = target();
      shownValue += (goal - shownValue) * (1 - Math.exp(-dt / 140));
      if (goal - shownValue < 0.5) shownValue = goal;
      const text = `${String(Math.round(shownValue)).padStart(3, '0')}%`;
      if (text !== shownText) {
        shownText = text;
        count.textContent = text;
      }
      bar.style.transform = `scaleX(${(shownValue / 100).toFixed(3)})`;

      if (elapsed >= TIMING.minShow && (goal >= 100 || elapsed >= TIMING.handoffCap)) {
        handoff();
        return;
      }
      frame = window.requestAnimationFrame(loop);
    }
    frame = window.requestAnimationFrame(loop);

    // Safety nets: a bfcache restore or a starved main thread never strands the page
    // behind the curtain.
    const hardStop = window.setTimeout(() => {
      if (!handedOff) handoff();
      land();
    }, TIMING.hardStop);
    const onPageShow = (event) => {
      if (event.persisted) land();
    };
    window.addEventListener('pageshow', onPageShow);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(hardStop);
      window.clearTimeout(landTimer);
      window.removeEventListener('load', onLoad);
      window.removeEventListener('pageshow', onPageShow);
      animations.forEach((animation) => animation.cancel());
      layer?.remove();
      if (handedOff && !finished) {
        // Unmounted mid-flight (the route changed): leave the eyebrow whole.
        const { vis, sep } = eyebrowParts();
        vis?.removeAttribute('data-hidden');
        if (sep) sep.style.visibility = '';
      }
    };
  }, []);

  if (phase !== 'board' && phase !== 'handoff') return null;

  return (
    <div ref={rootRef} className="ft-intro" aria-hidden="true" role="presentation">
      <div ref={curtainRef} className="ft-curtain">
        <div ref={boardRef} className="ft-board">
          {ROWS.map((words, row) => (
            <div key={row} className={`ft-row ${row === 0 ? 'ft-row--name' : 'ft-row--role'}`}>
              {words.map((tiles, at) => (
                <span key={at} className="ft-word">
                  {tiles.map((tile) => <Tile key={tile.index} />)}
                </span>
              ))}
            </div>
          ))}
          <div className="ft-meter">
            <span>Loading</span>
            <i><b ref={barRef} /></i>
            <output ref={countRef}>000%</output>
          </div>
        </div>
      </div>
    </div>
  );
}
