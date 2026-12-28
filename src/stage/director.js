// Runs the stage: reads the scroll, moves the blocks, the camera, the light, the sheets of paper
// and the words printed on the floor. No React in here; Stage.jsx mounts it and hands it pages.
//
// Every page is a tall section whose paper and notes stay pinned to the screen. The first part of
// a page's scroll brings it in over the page before; the rest holds it still.
import { M, N, ST, away, clamp, lin, mix, put, ramp, rot, smooth, turn, unit } from './cast.js';
import { boxOf, corners, fit } from './view.js';
import { shade } from '../pages.js';
import { COCOA, LAVENDER, VIOLET } from '../tints.js';
import { isTall } from '../lib/shape.js';
import { blend, plan } from './moves.js';
import { WIPES, covers } from './wipes.js';
import { camera, project, sight } from './painter.js';

const TURN = 0.78; // the share of a page's scroll that brings it in (blocks.css has the same number)
const DAY = [1.02, 0.97, 0.9], NIGHT = [0.66, 0.61, 0.86];
const rgb = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const glide = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const turnEase = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const PAGE = 1050; // ms for one page to come in over another
const ACT = 1.3; // seconds from a page's first scene to its second, if it has one
const PACE = 1.2; // how fast the blocks play once a page is up (a scene can set its own: `speed`)
const REST = 30000; // ms without a touch, a scroll or a move of the pointer before the endless scenes rest
const RIM = 0.016; // how far the strip of colour runs ahead of a sheet of paper
const SIZE = 25; // numbers in a view: see `view`
const BASE = 0.3615; // Fraunces: its baseline is this far (ems) under the middle of a line
// what a picture is made with, from the best down: the lens, small shadow maps, its size
const STEPS = [[true, false, 1], [false, false, 1], [false, true, 1], [false, true, 0.84], [false, true, 0.7], [false, true, 0.59]], FULL = 2; // (the last at full size)

export function createStage(canvas, painter, scenes, { calm = false, low = false, still: stills = false, onPage = () => {}, onInk = () => {}, onReady = () => {}, onCalm = () => {}, onFail = null } = {}) {
  const root = document.documentElement, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let pages = [], tall = false, vw = 1, vh = 1, W = 1, H = 1, lights = 1, lightsTo = 1;
  let step = painter.thrifty ? FULL : 0, [glass, light, sharp] = STEPS[step]; if (stills) sharp = 0.8;
  root.classList.toggle('calm', calm); onCalm(calm);
  let stuck = stills; // this machine can't do more than still pictures
  let y = window.scrollY, raf = 0, last = 0, time = 0;
  let opened = false; // the landing page's opening shot has been seen
  let trip = null, held = null, room = null, wordmark = null, home = null, dead = false, manual = false, quiet0 = false;
  const listeners = {}, clocks = new Map();
  const G = new Float32Array(M * ST), OUT = new Float32Array(M * ST), MID = new Float32Array(M * ST), FROM = new Float32Array(M * ST), lift = new Float32Array(N);
  let V = null, FROMV = null, cam = null, bend = null; // bend: the room changed, and the camera is easing into it

  // ---- scenes, built once for the shape of the screen --------------------------------------------
  let shelf = {}, plans = {};
  const scene = (id) => {
    if (shelf[id]) return shelf[id];
    const f = scenes[id], list = f.make(tall), letters = f.letters?.(tall) || null, box = boxOf(f, tall, list, letters), d0 = new Float32Array(M * ST);
    for (let i = 0; i < M; i++) put(d0, i, list[i] || away(((i % 6) - 2.5) * 1.2, ((Math.floor(i / 6) % 4) - 1.5) * 1.2, COCOA));
    const mid = new Float32Array(N * 3), g = f.each || 1;
    for (let i = 0; i < N; i += g) { const m = [0, 0, 0], n = Math.min(g, N - i); for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) m[k] += d0[(i + j) * ST + k] / n; for (let j = 0; j < n; j++) mid.set(m, (i + j) * 3); }
    const s = { id, f, d0, live: d0.slice(), box, letters, mid, awake: true, tags: f.tags?.(tall) || {} };
    s.x = { d: s.live, d0, dt: 0.016, calm, tall, say: (name, v) => listeners[name]?.(v), replay: (t = 0) => { clocks.set(id, t); s.awake = true; wake(); } };
    return (shelf[id] = s);
  };
  const planOf = (a, b, way) => { const k = `${a.id}>${b.id}`; return plans[k] || (plans[k] = plan(a.d0, b.d0, way)); };
  // where a scene's blocks are at this moment
  const pose = (s, t, dt) => {
    s.x.sun = lights; s.x.rest = !manual && performance.now() - stirred > REST;
    if (s.f.lamps && s.lit !== lights) { s.lit = lights; s.awake = true; } // its colours follow the lights
    if (!s.f.act || calm) { if (calm && s.awake) { s.f.calmly?.(); s.f.act?.(null, 99, { ...s.x, dt: 0 }); s.awake = false; } return false; }
    if (s.f.idle ? !tempo : !s.awake) return false;
    s.x.dt = dt * (s.f.speed ?? PACE) * (s.f.idle ? tempo : 1);
    s.awake = s.f.act(null, t, s.x);
    return s.awake;
  };

  // ---- the camera and the light of a page ----------------------------------------------------------
  // 0-2 look at, 3 height, 4 around, 5 distance, 6 lens width, 7-8 shift, 9-11 sun, 12-14 paper,
  // 15-17 sunlight, 18 night, 19 depth of shade, 20 softness, 21-22 lens, 23 lamps, 24 spare
  let views = {};
  const shot = (pg, rm, id) => {
    const s = scene(id), key = id + rm.map((v) => v.toFixed(3));
    if (views[key]) return views[key];
    const lens = { ...s.f.cam, ...(tall ? s.f.camTall : {}) }, as = W / H;
    // the words on the floor stay in view too
    const box = s.letters ? s.box : s.box.concat((pg.words || []).flatMap((el) => (el.printed && s.tags[el.key] ? lies(el, s.tags[el.key]).at : [])));
    let c = fit(box, lens, rm, as);
    if (rm === pg.room && pg.figure?.length && !s.letters) c = besideFigure(s, pg.figure, c, (down) => fit(box, lens, [rm[0], rm[1] + down, rm[2], rm[3]], as));
    return (views[key] = c);
  };
  // On a wide screen the blocks keep off the big figure: they move over, and if that isn't enough
  // they come down (and get a little smaller) until it can be read.
  const besideFigure = (s, lines, first, lower) => {
    if (!s.hull) { const all = []; for (let i = 0; i < N; i++) { const k = i * ST, d = s.d0; if (d[k + 8] > 0.01) corners({ p: d.slice(k, k + 3), q: d.slice(k + 4, k + 8), h: d.slice(k + 8, k + 11) }, all); } s.hull = all; }
    const area = lines.reduce((sum, f) => sum + (f[2] - f[0]) * (f[3] - f[1]), 0);
    const hidden = (c) => { // the share of the figure that has a block in front of it
      const cm = camera(c, W / H); let sum = 0;
      for (let i = 0; i < s.hull.length; i += 8) {
        let l = 9, t = 9, r = -9, b = -9;
        for (let j = i; j < i + 8; j++) { const [x, y0] = project(cm, s.hull[j]); if (x < l) l = x; if (x > r) r = x; if (y0 < t) t = y0; if (y0 > b) b = y0; }
        for (const f of lines) sum += Math.max(0, Math.min(r, f[2]) - Math.max(l, f[0])) * Math.max(0, Math.min(b, f[3]) - Math.max(t, f[1]));
      }
      return sum / area;
    };
    let best = first, least = 9;
    for (let k = 0; k < 11; k++) {
      const c = k ? lower(k * 0.025) : first;
      for (const over of [0, 0.5, 1]) {
        const d = { ...c, x: c.x + c.slack * over }, w = hidden(d);
        if (w < 0.004) return d;
        if (w < least) { least = w; best = d; }
        if (c.slack < 0.01) break;
      }
    }
    return best;
  };
  const view = (pg, id = pg.scene) => {
    const c = shot(pg, roomOf(pg), id), f = scene(id).f, n = 1 - lights, out = new Array(SIZE).fill(0);
    const a = rgb(pg.day[0]), b = rgb(pg.night[0]), dark = mix(pg.dark || 0, 1, n);
    out[0] = c.at[0]; out[1] = c.at[1]; out[2] = c.at[2]; out[3] = c.el; out[4] = c.az; out[5] = c.D; out[6] = c.fov; out[7] = c.x; out[8] = c.y;
    const sun = unit(f.sun);
    for (let j = 0; j < 3; j++) { out[9 + j] = sun[j]; out[12 + j] = mix(a[j], b[j], n); out[15 + j] = mix(DAY[j], NIGHT[j], dark); }
    if (n > 0) { out[9] = mix(sun[0], -sun[0] * 0.8, smooth(n)); out[10] = mix(sun[1], sun[1] * 1.1, n); } // the sun goes, the moon comes from the other side
    out[18] = dark; out[19] = mix(pg.deep ?? 0.62, 0.72, dark); out[20] = f.soft ?? 1; out[21] = pg.lens ?? 0; out[22] = 0.016; out[23] = mix(1, 1.25, n);
    return out;
  };
  const mixV = (a, b, t) => { const o = new Array(SIZE); for (let i = 0; i < SIZE; i++) o[i] = i === 5 ? a[i] * (b[i] / a[i]) ** t : a[i] + (b[i] - a[i]) * t; return o; };
  const roomOf = (pg) => ((held === pg || trip?.pg === pg) && room ? room : pg.room);

  // ---- where the visitor is ------------------------------------------------------------------------
  const at = (id) => pages.findIndex((p) => p.id === id || p.also?.includes(id));
  const nearest = () => { let i = 0; while (i < pages.length - 1 && y >= pages[i + 1].top - vh * TURN * 0.5) i++; return i; };
  const where = (dt) => { // A: the page we are on, B: the one coming in, p: how far in it is
    if (held) { const i = pages.indexOf(held); return { A: held, B: held, i, j: i, p: 0, busy: false }; }
    const to = window.scrollY, gap = to - y;
    let busy = false;
    if (Math.abs(gap) > 0.3) { y += gap * (1 - Math.exp(-dt * (calm ? 60 : 11))); busy = true; } else y = to;
    let i = 0;
    while (i < pages.length - 1 && y >= pages[i + 1].top - 0.5) i++;
    const nx = pages[i + 1], p = nx ? clamp((y - (nx.top - vh * TURN)) / (vh * TURN)) : 0;
    return { A: pages[i], B: nx || pages[i], i, j: nx ? i + 1 : i, p, busy };
  };
  // each scene plays from the moment its page has all but arrived
  const tick = (g, dt) => {
    pages.forEach((pg, k) => {
      const id = pg.scene, now = clocks.get(id) ?? -1, on = trip ? trip.pg === pg && trip.t > trip.d * 0.8 : (k === g.i && g.p < 0.8) || (k === g.j && g.p > 0.84);
      const gone = trip ? trip.pg !== pg : (k > g.j || (k === g.j && k !== g.i && g.p < 0.3) || k < g.i - 1);
      if (gone && now >= 0) { clocks.set(id, -1); if (shelf[id]) { shelf[id].awake = true; } } else if (on) clocks.set(id, now >= 0 ? now + dt * (scenes[id].speed ?? PACE) * (scenes[id].idle ? tempo : 1) : opened ? shelf[id]?.f.again ?? 0 : 0);
    });
  };

  // A page can have a second act: once its scene has been seen for `stay` seconds, the same blocks go
  // on to form `then`. `second` says how far they are: 0 the first scene, 1 the other. Once begun it
  // goes on, and it starts over only when the page has been away.
  const acts = (g, dt) => {
    let busy = false;
    for (const pg of pages) {
      if (!pg.then) continue;
      const was = pg.second || 0, up = trip ? trip.pg === pg : g.A === pg || (g.B === pg && g.p > 0.01), t = clocks.get(pg.then) ?? -1;
      const go = up && !trip && g.A === pg && !g.p && (was > 0 || (clocks.get(pg.scene) ?? -1) > pg.stay);
      pg.second = !up ? 0 : calm ? 1 : go ? Math.min(1, was + dt / ACT) : was;
      if (pg.second > 0.86) clocks.set(pg.then, t < 0 ? 0 : t + dt * (scenes[pg.then].speed ?? PACE)); else if (t >= 0) { clocks.set(pg.then, -1); if (shelf[pg.then]) shelf[pg.then].awake = true; }
      busy = busy || pg.second !== was;
    }
    return busy;
  };
  const showing = (pg) => (pg.second > 0.5 ? pg.then : pg.scene);

  // ---- one picture -----------------------------------------------------------------------------------
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, on: false };
  const gapTo = (r, P, k, eye) => { const X = P[k] - eye[0], Y = P[k + 1] - eye[1], Z = P[k + 2] - eye[2], d = X * r[0] + Y * r[1] + Z * r[2]; return Math.hypot(X - r[0] * d, Y - r[1] * d, Z - r[2] * d); };
  const asShot = (v) => ({ at: [v[0], v[1], v[2]], el: v[3], az: v[4], D: v[5], fov: v[6], x: v[7], y: v[8] });

  // Still pictures are drawn once: scrolling within a page doesn't ask for the same one again.
  const drawn = { d: new Float32Array(M * ST), v: [], as: '' };
  const asDrawn = (v, letters) => {
    const as = `${canvas.width}x${canvas.height} ${lights} ${letters}`;
    let same = as === drawn.as && v.every((q, j) => q === drawn.v[j]);
    for (let i = 0; same && i < OUT.length; i++) same = OUT[i] === drawn.d[i];
    if (!same) { drawn.d.set(OUT); drawn.v = v.slice(); drawn.as = as; }
    return same;
  };
  // Some scenes never stop by themselves: the ring asks, the ball turns, the train goes round. They
  // slow down and rest when nobody has touched anything for a while, and on a phone, once they have
  // played, they are drawn at half the rate.
  let stirred = performance.now(), tempo = 1, half = false;
  const stir = () => { stirred = performance.now(); half = false; wake(); };

  function frame(now) {
    raf = 0;
    if (dead || !pages.length) return;
    if (half && !manual && now - last < 30) { wake(); return; }
    const real = clamp((now - last) / 1000, 0, 1), dt = Math.min(real, 0.12); // a slow machine skips frames; it does not play in slow motion
    last = now; time += dt;
    if (trip && !trip.covered && trip.t + dt > trip.d * trip.cover) { trip.covered = true; trip.land?.(); if (!pages.length) return; }
    let busy = false, fade = 1;
    if (Math.abs(lightsTo - lights) > 0.002) { lights += Math.sign(lightsTo - lights) * Math.min(Math.abs(lightsTo - lights), dt / 0.9); busy = true; } else lights = lightsTo;
    const g = where(dt);
    busy = g.busy || busy;
    tick(g, dt);
    // the next page's blocks are made once this one is up, or when they are needed
    const { A, B } = g, clock = (s) => Math.max(0, clocks.get(s.id) ?? 0);
    busy = acts(g, dt) || busy;
    if (g.p > 0 || time > 1.5) scene(B.scene);
    tempo = manual ? 1 : clamp(tempo + (now - stirred < REST ? dt / 0.6 : -dt / 2.4));
    let endless = false;
    const play = (s) => { if (pose(s, clock(s), dt)) { if (s.f.idle && clock(s) > 6) endless = true; else busy = true; } };
    const part = (pg) => { // the blocks and the camera of a page, perhaps between its two acts
      const one = scene(pg.scene), k = pg.second || 0;
      if (k < 1) play(one);
      if (!k) return { s: one, d: one.live, v: view(pg), still: one };
      const two = scene(pg.then);
      play(two);
      if (k === 1) return { s: two, d: two.live, v: view(pg, pg.then), still: two };
      blend(MID, one.live, two.live, planOf(one, two, 'tumble'), k);
      const v = mixV(view(pg), view(pg, pg.then), inOut(k));
      v[5] *= 1 + 0.12 * Math.sin(Math.PI * k);
      return { s: two, d: MID, v, still: null };
    };
    const pA = part(A), pB = g.p > 0 && B !== A ? part(B) : pA, a = pA.s, b = pB.s, vA = pA.v, vB = pB.v;
    let cur;
    if (calm) { // one page or the other, never half way; the blocks fade in where they stand
      const s = g.p < 0.5 ? a : b;
      if (s !== frame.calm) { frame.calm = s; canvas.animate?.([{ opacity: 0, offset: 0 }], 260); } // the browser fades it: one picture is enough
      G.set(s.live); cur = g.p < 0.5 ? vA : vB;
    }
    else if (g.p <= 0 || a === b) { G.set(pA.d); cur = vA; } else {
      blend(G, pA.d, pB.d, planOf(a, b, B.second ? 'tumble' : B.way), g.p);
      cur = mixV(vA, vB, smooth(g.p));
      const mid = Math.sin(Math.PI * g.p);
      cur[5] *= 1 + 0.14 * mid; cur[3] += 0.05 * mid;
    }
    fade *= 1 - mix(Number(A.bare && !held), Number(B.bare && !held), smooth(g.p));
    if (bend) { bend.t += dt; if (bend.t >= bend.d || trip) bend = null; else { cur = mixV(bend.from, cur, inOut(bend.t / bend.d)); busy = true; } }
    let still = calm ? null : g.p < 0.05 ? pA.still : g.p > 0.95 ? pB.still : null;
    if (trip) {
      trip.t += dt;
      const k = clamp(trip.t / trip.d);
      if (calm) { OUT.set(G); V = cur; } else { blend(OUT, FROM, G, trip.plan, k, glide, 0.5); V = mixV(FROMV, cur, glide(clamp(k * 1.1))); }
      still = null; busy = true;
      sheetTo(k);
      if (k >= 1) { const end = trip.end; trip = null; end?.(); }
    } else { OUT.set(G); V = cur; }

    // the name's opening shot: printed flat on the page, then a set you can walk round
    if (opened === false && (g.i > 0 || trip || held)) opened = true; // it is played once, on arrival, and never over a scroll
    const film = !calm && !opened && a.f.film ? a.f.film(clock(a), a.x) : null;
    const v = V.slice();
    if (film) { busy = busy || !film.done; if (film.done) opened = true; else openShot(v, film, 1 - g.p); }
    const ease = 1 - Math.exp(-dt * 6);
    ptr.sx += (ptr.x - ptr.sx) * ease; ptr.sy += (ptr.y - ptr.sy) * ease;
    if (Math.abs(ptr.x - ptr.sx) + Math.abs(ptr.y - ptr.sy) > 0.002) busy = true;
    if (!calm) { v[4] += ptr.sx * 0.055; v[3] = Math.max(0.03, v[3] - ptr.sy * 0.022); v[9] -= ptr.sx * 0.34; v[11] += ptr.sy * 0.12; }
    const pic = { data: OUT, ...asShot(v), sun: [v[9], v[10], v[11]], bg: [v[12], v[13], v[14]], key: [v[15], v[16], v[17]], night: v[18], deep: v[19] * (film && !film.done ? film.floor : 1), soft: v[20], lamps: v[23], ball: scenes.off?.ball, spin: scenes.off?.spin };
    cam = camera(pic, W / H);
    // blocks near the pointer look up
    const amp = !calm && still && ptr.on && !held ? still.f.hover || 0 : 0, r = amp ? sight(cam, ptr.x, ptr.y) : null, q = 1 - Math.exp(-dt * 11), out = still?.f.out ?? 1;
    for (let i = 0; i < N; i++) {
      let w = 0;
      if (r) { const d = gapTo(r, still.mid, i * 3, cam.eye); w = Math.exp((-d * d) / (still.f.each ? 0.75 : 0.42)); }
      const to = w > 0.01 ? w * amp : 0, l = lift[i] + (to - lift[i]) * q;
      if (Math.abs(to - l) > 0.002) busy = true;
      lift[i] = Math.abs(l) < 0.0005 ? 0 : l;
      if (lift[i]) OUT[i * ST + out] += lift[i];
    }
    if (!calm && mouse && (ptr.px !== ptr.sx || g.A !== frame.under)) { ptr.px = ptr.sx; frame.under = g.A; for (const pg of new Set([g.A, g.B])) { pg.paper?.style.setProperty('--px', ptr.sx.toFixed(3)); pg.paper?.style.setProperty('--py', ptr.sy.toFixed(3)); } }
    pic.letters = name(g, v, film, dt);
    const open = v[21] * (pic.letters ? 1 - ramp(flown, 0, 0.12) : 1); // letters in flight are close to the glass: keep them sharp
    if (glass && open > 0.05) pic.lens = { focus: v[5], open, size: v[22] };
    canvas.style.opacity = fade;
    if (!quiet0 && !(calm && asDrawn(v, Boolean(pic.letters)))) painter.draw(pic);
    words(g, film);
    if (busy && !manual) tune(real);
    half = endless && !busy && !trip && low;
    if (busy || trip || endless) wake();
    idle = !raf;
    if (!frame.first) { frame.first = true; onReady(); }
  }
  let idle = false;
  // A second or so of moving pictures at a time: too slow, and the next one costs less (STEPS). The
  // blocks look the same in all but the smaller ones, so those get a second look at the full size: was
  // it needed, or was the page only busy starting, or the screen itself slow (a phone saving power
  // draws 30 a second whatever the picture)? Where even the smallest is far too slow (no graphics
  // chip), the pages stop moving and fade from one still picture to the next.
  const pace = { spent: -0.5, n: 0, each: 0, small: null, looked: false, dire: 0, over: false };
  const to = (k) => { step = k; [glass, light, sharp] = STEPS[k]; painter.lighten(light); size(); };
  const tune = (real) => {
    if (quiet0 || calm || pace.over) return;
    if (real > 0.9 && !document.hasFocus()) { pace.spent = -0.5; pace.n = 0; return; } // a window out of sight gets one picture a second: that is not this machine's speed
    pace.spent += real; if (pace.spent > 0) pace.n++;
    if (pace.spent < 1.2 || pace.n < 4) return;
    const each = (pace.each = pace.spent / pace.n), slow = each > 0.0225, dire = each > 0.075, { small } = pace;
    pace.spent = pace.n = 0;
    if (small) { // the second look: it was needed, or the full size will do
      pace.small = null; pace.looked = true;
      if (slow && each > small.each / 0.85) to(small.step); else pace.over = slow;
    } else if (slow && step < STEPS.length - 1) to(dire ? STEPS.length - 1 : step + 1);
    else if (dire) { if (pace.dire++) { pace.over = stuck = true; stopMoving(0.8); } } // asked twice
    else if (step > FULL && !pace.looked) { pace.small = { step, each }; to(FULL); }
  };
  // Still pictures from here on, or moving again: too slow a machine, or somebody who prefers it.
  const moving = (on, size = sharp) => {
    calm = !on; sharp = size; shelf = {}; plans = {}; bend = null; opened = true; stopGlide();
    if (trip) { const t = trip; trip = null; if (!t.covered) t.land?.(); t.end?.(); sheet?.remove(); sheet = null; }
    root.classList.toggle('calm', calm); onCalm(calm);
    for (const pg of pages) pg.paper.style.clipPath = pg.paper.style.opacity = '';
    if (pages.length) { all(); land(nearest()); wake(); }
  };
  const stopMoving = (size) => moving(false, size);
  const wake = () => { if (!raf && !dead && !manual && !document.hidden && pages.length) { if (performance.now() - last > 120) last = performance.now() - 16; raf = requestAnimationFrame(onFail ? guarded : frame); } };
  const guarded = (now) => { try { frame(now); } catch (error) { dead = true; onFail(error); } };

  // ---- the name: on the floor, or up in the header ------------------------------------------------------
  let flown = 0; // 0 it stands on the landing page, 1 it is the wordmark
  const openShot = (v, film, w) => { // blend towards the flat, head-on shot that matches the printed name
    const u = (1 - film.up) * w, f = home;
    if (!f || u <= 0) return;
    const D = f.D;
    v[0] = mix(v[0], 0, u); v[1] = mix(v[1], f.y, u); v[2] = mix(v[2], 0, u); v[3] = mix(v[3], 0.0001, u); v[4] = mix(v[4], 0, u); v[5] = v[5] * (D / v[5]) ** u; v[7] = mix(v[7], f.sx, u); v[8] = mix(v[8], f.sy, u);
  };
  const name = (g, v, film, dt) => {
    const s = shelf.name;
    const here = !held && pages[0]?.scene === 'name' ? (g.i === 0 ? ramp(g.p, 0.02, 0.62) : 1) : 1;
    if (trip) flown += ((trip.pg.scene === 'name' && !room ? 0 : 1) - flown) * Math.min(1, dt * 5.5); else flown = Math.abs(here - flown) > 0.2 && !calm ? flown + (here - flown) * Math.min(1, dt * 9) : here;
    const up = clamp(flown);
    onInk.mark?.(up > 0.985);
    if (up > 0.985 || !wordmark || !s) return null;
    if (calm) return up > 0.5 ? null : s.letters.map((l) => ({ ch: l.ch, m: new Float32Array([l.E, 0, 0, 0, 0, l.E, 0, 0, 0, 0, l.E, 0, l.x, l.y, l.z, 1]), c: tintOf(s, 0) }));
    const m = cam.V, px = H / (2 * Math.tan(v[6] / 2)), out = [];
    const ahead = 8, unitPx = px / ahead, E1 = wordmark.size / unitPx, bar = rgb(wordmark.ink);
    s.letters.forEach((l, i) => {
      const t = smooth(clamp(up * 1.5 - (i / s.letters.length) * 0.5)), base = film && !film.done ? film.letter(l, home?.line || 0) : l;
      // its place in the header: a point in front of the lens
      const cx = wordmark.x + (l.x0 ?? 0) * wordmark.size, X = ((cx / W) * 2 - 1 - v[7]) * (W / H) * Math.tan(v[6] / 2) * ahead, Y = (1 - (wordmark.y / H) * 2 - v[8]) * Math.tan(v[6] / 2) * ahead;
      const P = [0, 1, 2].map((j) => cam.eye[j] + m[j * 4] * X + m[j * 4 + 1] * Y - m[j * 4 + 2] * ahead);
      const dz = base.dz ?? 1, e = base.E * (E1 / base.E) ** t, bow = Math.sin(Math.PI * t) * 1.2;
      const axes = [0, 1, 2].map((c) => unit([0, 1, 2].map((j) => mix(j === c ? 1 : 0, m[j * 4 + c], t)))); // from standing square to facing the lens
      const pos = [0, 1, 2].map((j) => mix([base.x, base.y, base.z][j], P[j], t) + (j === 1 ? bow : 0));
      const c0 = tintOf(s, i), c = c0.map((q, j) => mix(q, bar[j], ramp(t, 0.45, 0.95)));
      out.push({ ch: l.ch, air: t > 0.03, flat: Math.max(film && !film.done ? film.flat : 0, ramp(t, 0.55, 0.95)), c, m: new Float32Array([axes[0][0] * e, axes[0][1] * e, axes[0][2] * e, 0, axes[1][0] * e, axes[1][1] * e, axes[1][2] * e, 0, axes[2][0] * e * dz, axes[2][1] * e * dz, axes[2][2] * e * dz, 0, pos[0], pos[1], pos[2], 1]) });
    });
    return out;
  };
  const tintOf = (s) => { const pg = pages.find((p) => p.scene === 'name') || {}, a = rgb(pg.name?.[0] || VIOLET), b = rgb(pg.name?.[1] || LAVENDER); return a.map((q, j) => mix(b[j], q, lights)); };

  // ---- papers, type and the words on the floor -------------------------------------------------------------
  // where a printed word lies in the scene: k its size, u and w its two directions, at its four corners
  const lies = (el, t) => {
    const k = t.width ? t.width / el.w : Math.min(t.h / el.fs, t.fit ? t.fit / el.w : 9), u = t.u || [1, 0, 0], w = t.v || [0, 0, 1], ax = (t.ax || 0) * el.w * k, ay = (t.ay ?? 1) * el.h * k;
    const c = t.o.map((v, j) => v - u[j] * ax - w[j] * ay), step = (a, b) => c.map((v, j) => v + u[j] * a * el.w * k + w[j] * b * el.h * k);
    return { k, u, w, at: [c, step(1, 0), step(0, 1), step(1, 1)] };
  };
  const matrix = (el, t) => {
    const { k, u, w, at: [o] } = lies(el, t), m = cam.VP;
    const by = (x, z) => [m[0] * x[0] + m[4] * x[1] + m[8] * x[2] + (z ? m[12] : 0), m[1] * x[0] + m[5] * x[1] + m[9] * x[2] + (z ? m[13] : 0), m[3] * x[0] + m[7] * x[1] + m[11] * x[2] + (z ? m[15] : 0)];
    const c = by(o, true), p = by(u.map((v) => v * k)), r = by(w.map((v) => v * k)), n = c[2] || 1;
    const col = (q) => [(0.5 * W * (q[0] + q[2])) / n, (0.5 * H * (q[2] - q[1])) / n, 0, q[2] / n].map((v) => +v.toFixed(7)).join(',');
    el.el.style.transform = `matrix3d(${col(p)},${col(r)},0,0,1,0,${col(c)})`;
    if (t.face) { // a picture with a back: hidden from behind, nearer ones on top
      const sx = (q, z) => (q[z] * c[2] - c[z] * q[2]), seen = sx(p, 0) * -sx(r, 1) + sx(r, 0) * sx(p, 1) > 0;
      if (el.seen !== seen) { el.seen = seen; el.el.style.visibility = seen ? '' : 'hidden'; }
      const z = Math.round(4000 - c[2] * 60);
      if (el.z !== z) { el.z = z; el.el.style.zIndex = z; }
    }
    if (t.dim !== undefined && el.dim !== t.dim) { el.dim = t.dim; el.el.style.opacity = t.dim >= 1 ? '' : t.dim.toFixed(3); el.el.style.zIndex = t.over ? 2 : ''; }
  };
  // notes wait until their own paper is under them
  const arrived = (pg, p) => calm || p > 0.99 || [[0.05, 0.96], [tall ? 0.95 : 0.4, 0.96], [0.05, 0.62]].every(([x, y1]) => covers(pg.wipe, p, vw, vh, pg.from?.(), x * vw, y1 * vh));
  const words = (g, film) => {
    pages.forEach((pg, k) => {
      const mine = trip?.pg === pg;
      const inn = trip ? (mine ? (trip.covered ? 1 : 0) : trip.covered ? 0 : k <= trip.was ? 1 : 0) : k <= g.i ? 1 : k === g.j ? (calm ? Number(g.p >= 0.5) : g.p) : 0;
      const type = trip ? (mine && trip.covered ? ramp(trip.t / trip.d, trip.cover, 1) : inn) : inn, out = !trip && k === g.i ? g.p : 0;
      if (pg.inn !== inn || pg.sun !== lights) {
        pg.inn = inn; pg.sun = lights;
        const moving = inn > 0 && inn < 1, from = moving ? pg.from?.() : null;
        if (calm) pg.paper.style.opacity = inn; else pg.paper.style.clipPath = moving ? WIPES[pg.wipe](inn, vw, vh, from) : inn ? 'none' : 'inset(0 0 100% 0)';
        pg.edge.style.clipPath = moving && !calm ? WIPES[pg.wipe](clamp(inn + RIM), vw, vh, from) : ''; // a strip of the page's colour goes ahead of it
      }
      if (pg.type !== type) { pg.type = type; pg.el.style.setProperty('--in', calm ? 1 : type.toFixed(4)); }
      if (pg.out !== out) { pg.out = out; pg.el.style.setProperty('--out', calm ? 0 : out.toFixed(4)); }
      const on = trip || held ? (mine && trip.t > trip.d * 0.72 && !room ? 'in' : k < (trip?.i ?? g.i) ? 'past' : 'next') : k === g.i ? (g.p < (calm ? 0.5 : 0.16) ? 'in' : 'past') : k === g.j ? (calm ? (g.p >= 0.5 ? 'in' : 'next') : g.p > 0.78 && arrived(pg, g.p) ? 'in' : 'next') : k < g.i ? 'past' : 'next';
      if (pg.on !== on) { pg.on = on; pg.el.dataset.on = on; }
      if ((k === g.i || k === g.j) && inn > 0 && pg.words.length) {
        const s = scene(showing(pg)), tags = s.f.live?.(s.x, s.tags) || s.tags;
        const lit = film && k === 0 ? ramp(film.up, 0.45, 0.85) : pg.then ? ramp(pg.second, 0.75, 1) : 1; // floor words wait until the floor can be seen
        if (pg.lit !== lit) { pg.lit = lit; for (const el of pg.words) el.el.style.opacity = lit === 1 ? '' : lit; }
        let above = -1e9; // labels in a stack never cover one another
        for (const el of pg.words) {
          const t = tags[el.key];
          if (!t) { if (el.shown !== 0) { el.el.style.visibility = 'hidden'; el.shown = 0; } continue; }
          if (el.shown !== 1) { el.el.style.visibility = ''; el.shown = 1; }
          if (el.pin) { const [px, py] = project(cam, t.o), ty = Math.max(py * H, above); above = ty + el.h + 3; el.el.style.transform = `translate(${Math.min(px * W, vw - el.w - 16).toFixed(1)}px,${ty.toFixed(1)}px)`; } else matrix(el, t);
        }
      }
    });
    ink(g);
    const cur = trip ? trip.i : held ? pages.indexOf(held) : g.p > 0.5 ? g.j : g.i;
    if (cur >= 0 && (cur !== words.cur || trip?.covered !== words.cov)) { words.cur = cur; words.cov = trip?.covered; if (!room) onPage(cur, pages[cur]); }
  };
  // The bar is written in the ink of whatever paper is behind it: the wordmark, the links and the
  // small dominoes at the side can be on different sheets while one slides over another.
  const PLACES = { mark: [0.08, 36], bar: [0.78, 36], rail: [0.985, 0] };
  const ink = (g) => {
    const under = trip ? (trip.covered || room ? trip.pg : pages[clamp(trip.was, 0, pages.length - 1)]) : held || g.A, n = lightsTo > 0.5 ? 'day' : 'night', now = {};
    if (!under) return;
    // what is coming in over it, if anything: the next page, or the sheet of a jump
    const next = trip ? (trip.sheet && !trip.covered ? trip.sheet : null) : held ? null : g.B, p = trip ? clamp(trip.t / trip.d / trip.cover) : g.p, wipe = trip ? trip.wipe : g.B?.wipe;
    for (const [k, [x, y0]] of Object.entries(PLACES)) {
      const over = next && p > 0 && (calm ? p >= 0.5 : covers(wipe, p, vw, vh, trip ? null : next.from?.(), x * vw, y0 || vh / 2));
      now[k] = over ? next : under;
    }
    if (wordmark) wordmark.ink = now.mark[n][1];
    const key = `${now.mark.id}${now.bar.id}${now.rail.id}${n}`;
    if (key !== ink.key) { ink.key = key; onInk({ mark: now.mark[n][1], bar: now.bar[n][1], rail: now.rail[n][1] }, now.bar); }
  };

  // ---- going somewhere at once: a sheet of the new colour slides over while the blocks re-form -------------
  let sheet = null;
  const sheetTo = (k) => {
    if (!trip?.sheet || trip.covered) { if (sheet) { sheet.remove(); sheet = null; } return; }
    if (!sheet) { sheet = document.createElement('div'); sheet.className = 'sheet'; sheet.setAttribute('aria-hidden', 'true'); sheet.append(document.createElement('div')); canvas.after(sheet); }
    for (const [name, v] of Object.entries(shade(trip.sheet))) sheet.style.setProperty(name, v);
    const p = clamp(k / trip.cover);
    if (calm) { sheet.style.opacity = p; return; }
    sheet.style.clipPath = WIPES[trip.wipe](p ? clamp(p + RIM) : 0, vw, vh);
    sheet.firstChild.style.clipPath = WIPES[trip.wipe](p, vw, vh);
  };
  const depart = (pg, o = {}) => { // from whatever is on the screen now
    if (trip && !trip.covered) { const t = trip; trip = null; t.land?.(); }
    FROM.set(OUT); FROMV = (V || view(pg)).slice();
    trip = { pg, i: pages.indexOf(pg), t: 0, d: 1.25, cover: 0.46, was: words.cur ?? 0, plan: plan(FROM, scene(showing(pg)).d0, 'swirl'), wipe: 'up', ...o };
    clocks.set(pg.scene, -1); scene(pg.scene).awake = true;
    wake();
  };
  const land = (i) => { window.scrollTo({ top: spot(i), behavior: 'instant' }); y = seen = window.scrollY; };
  const go = (i, { focus = false, instant = false } = {}) => {
    i = clamp(i, 0, pages.length - 1);
    stopGlide();
    const now = held ? pages.indexOf(held) : nearest(), done = () => { if (focus) { const h = pages[i].el.querySelector('h1, h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } };
    release();
    if (instant || calm || !V) { land(i); clocks.set(pages[i].scene, 9); done(); wake(); return; }
    if (Math.abs(i - now) < 2 && !trip && !room) { settle(i, 0, done); return; }
    depart(pages[i], { sheet: pages[i], wipe: i > now ? 'up' : 'down', land: () => land(i), end: done });
  };

  // ---- turning pages: one push, one page ------------------------------------------------------------------------
  // While the stage is up, a finger or a wheel doesn't scroll the document, it turns a page: the page
  // follows the finger and finishes by itself; a wheel or a touchpad starts the turn. What is left of
  // the push (a touchpad goes on for a second or more) is not a second push. The scroll position goes
  // along, so links, Back, a scroll bar and screen readers keep working.
  let gliding = 0, quiet = 0, seen = window.scrollY, drag = null, bound = null, goal = -1; // on its way to `bound`, which is page `goal`
  const stopGlide = () => { if (gliding) { cancelAnimationFrame(gliding); gliding = 0; bound = null; goal = -1; } };
  // `v0`: the speed it already has (px a ms), when a finger lets go of it
  const glideTo = (to, ms, done, v0 = 0) => {
    stopGlide();
    const from = window.scrollY, way = to - from, t0 = performance.now(), push = clamp((v0 * ms) / (way || 1), 0, 2.4);
    bound = to;
    const run = (now) => {
      const k = clamp((now - t0) / ms), at = push ? push * k * (1 - k) ** 2 + k * k * (3 - 2 * k) : turnEase(k);
      window.scrollTo({ top: from + way * at, behavior: 'instant' }); wake();
      if (k < 1) gliding = requestAnimationFrame(run); else { gliding = 0; bound = null; goal = -1; done?.(); }
    };
    gliding = requestAnimationFrame(run);
  };
  // Page i stands still between two scroll positions: where it is all in, and where the next one starts
  // to come in. `place` is the other way round: 3.4 is page 3 with page 4 coming in.
  const spot = (i) => pages[i].top + (i ? vh * 0.02 : 0);
  const until = (i) => (pages[i + 1] ? pages[i + 1].top - vh * TURN : spot(i));
  const place = () => {
    const s = window.scrollY;
    let i = 0;
    while (i < pages.length - 1 && s >= pages[i + 1].top - 1) i++;
    const nx = pages[i + 1], p = nx ? clamp((s - until(i)) / (vh * TURN)) : 0;
    return i + (p < 0.002 ? 0 : p);
  };
  const free = () => !(calm || held || trip || dead || manual || zoomed || pages.length < 2);
  // somebody has pinched the page larger: until it is back to its size, a finger moves around in it
  let zoomed = false;
  const onZoom = () => { const is = window.visualViewport.scale > 1.05; if (is !== zoomed) { zoomed = is; root.classList.toggle('zoomed', is); if (!is) { clearTimeout(quiet); quiet = setTimeout(rest, 220); } } };
  // a turn that starts from a page at rest starts at once
  const ready = (way) => { const at = place(); if (way > 0 && at === Math.floor(at) && pages[at + 1]) window.scrollTo({ top: until(at), behavior: 'instant' }); };
  const settle = (to, v0 = 0, done = null) => {
    const i = clamp(to, 0, pages.length - 1);
    ready(i - place());
    const there = clamp(window.scrollY, spot(i), Math.max(spot(i), until(i))), way = Math.abs(there - window.scrollY);
    if (way > 1) { glideTo(there, PAGE * (0.45 + 0.55 * Math.min(1, way / (vh * TURN))), done, v0); goal = i; } else done?.();
  };
  // scrolled by other means (a scroll bar, a search in the page): the nearest page settles
  const rest = () => { if (free() && !gliding && !drag) settle(Math.round(place())); };
  const onScroll = () => { seen = window.scrollY; clearTimeout(quiet); quiet = setTimeout(rest, 220); stir(); };
  // a note that is too long scrolls by itself, until it has no more to show in that direction
  const scrolls = (el, d) => { const box = el.closest?.('[data-long]'); return Boolean(box) && (d > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 1); };

  const onTouch = (e) => {
    stir();
    const t = e.touches[0];
    if (e.type === 'touchstart') { drag = e.touches.length === 1 && free() && !e.target.closest?.('input, textarea, select') ? { x: t.clientX, y: t.clientY, el: e.target, began: e.timeStamp, on: false } : null; return; }
    if (!drag) return;
    if (e.type === 'touchmove') {
      if (e.touches.length > 1) { drag = null; return; }
      const dx = drag.x - t.clientX, dy = drag.y - t.clientY;
      if (!drag.on) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) || !free() || scrolls(drag.el, dy)) { drag = null; return; } // a swipe along, or a note
        stopGlide();
        const at = place();
        ready(dy);
        drag = { ...drag, on: true, start: drag.y, y: t.clientY, from: window.scrollY, at, v: dy / Math.max(8, e.timeStamp - drag.began), last: t.clientY, time: e.timeStamp };
      }
      if (e.cancelable) e.preventDefault();
      const gone = Math.max(1, e.timeStamp - drag.time);
      drag.v = mix(drag.v, (drag.last - t.clientY) / gone, Math.min(1, gone / 40)); drag.last = t.clientY; drag.time = e.timeStamp;
      window.scrollTo({ top: clamp(drag.from + drag.y - t.clientY, until(Math.max(0, Math.ceil(drag.at) - 1)), spot(Math.min(pages.length - 1, Math.floor(drag.at) + 1))), behavior: 'instant' });
      return;
    }
    const { on: moved, at: was, start, last: end } = drag, v = e.timeStamp - drag.time > 90 ? 0 : drag.v;
    drag = null;
    if (!moved || !free()) return;
    // let go: on to the next page if it was a flick, or if it was pulled far enough
    const far = (start - end) / (vh * TURN), way = Math.abs(v) > 0.25 ? Math.sign(v) : Math.abs(far) > 0.16 ? Math.sign(far) : 0;
    settle(way > 0 ? Math.floor(was) + 1 : way < 0 ? Math.ceil(was) - 1 : Math.round(was), v);
  };

  // Speeds are in px a millisecond, and of two clocks (when it happened, when we heard of it) the slower
  // one counts: a browser that is late hands over several wheel events as one, and that is no new push.
  const push = { t: -1e4, n: -1e4, speed: 0, a: 0, sum: 0, need: 16, spent: false };
  const onWheel = (e) => {
    if (trip && !held && !calm && !e.ctrlKey) { e.preventDefault(); return; }
    if (e.ctrlKey || !free() || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY || scrolls(e.target, e.deltaY)) return;
    e.preventDefault(); stir();
    const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vh : 1), a = Math.abs(d), way = Math.sign(d), now = performance.now(), gaps = [e.timeStamp - push.t, now - push.n], gap = Math.min(...gaps);
    const tail = push.speed * Math.exp(-Math.max(0, gap) / 220), speed = a / clamp(Math.max(...gaps), 12, 120); // how fast the last push still is, and this one
    const clicks = a >= 50 && a === push.a && gap > 24; // a wheel that clicks: every click counts, once the page is there
    const paused = gap > 160, harder = speed > tail * 1.7 + 0.45, back = way !== Math.sign(push.sum || d);
    if (paused || harder || back) { push.need = harder || back || gap > 600 ? 16 : 44; push.sum = 0; push.spent = false; } // after a short pause it may only be the end of the last one
    push.t = e.timeStamp; push.n = now; push.speed = Math.max(speed, tail); push.a = a; push.sum += d;
    if (gliding) { // on its way: only a push the other way changes that
      if (bound !== null && !push.spent && a > 12 && way !== Math.sign(bound - window.scrollY)) settle(way > 0 ? Math.ceil(place()) : Math.floor(place()));
      push.spent = true;
      return;
    }
    if ((push.spent && !clicks) || Math.abs(push.sum) < push.need) return;
    push.spent = true;
    const at = place();
    settle(way > 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1);
  };
  const onKeys = (e) => {
    stir();
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || held || calm) return;
    const el = document.activeElement, busyWith = el && el !== document.body && el.matches('input, textarea, select, button, a, summary, [data-own-keys], [data-own-keys] *');
    const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1, Home: -99, End: 99 }[e.key];
    if (step && e.repeat && (gliding || trip)) { e.preventDefault(); return; } // held down: a page at a time
    if (!step || (busyWith && (e.key === ' ' || el.matches('input, textarea, select, [data-own-keys], [data-own-keys] *')))) return;
    const i = Math.abs(step) > 9 ? (step < 0 ? 0 : pages.length - 1) : (trip ? trip.i : gliding && goal >= 0 ? goal : nearest()) + step;
    if (i < 0 || i >= pages.length) return;
    e.preventDefault();
    go(i);
  };

  // Tabbing into a page that isn't up brings it up.
  const onFocus = (e) => {
    const el = e.target.closest?.('.pg'), i = el ? pages.findIndex((p) => p.el === el) : -1;
    if (i < 0 || held || trip) return;
    const now = nearest();
    if (i !== now || Math.abs(window.scrollY - spot(i)) > vh * 0.3) { stopGlide(); const s = y; window.scrollTo({ top: s, behavior: 'instant' }); go(i); }
  };

  // ---- the pointer ----------------------------------------------------------------------------------------------
  const OWN = 'a, button, input, label, summary, details, [data-own-keys], dialog';
  const aim = (e) => [(e.clientX / vw) * 2 - 1, 1 - (e.clientY / (canvas.clientHeight || vh)) * 2];
  const onMove = (e) => { if (e.pointerType !== 'mouse') return; [ptr.x, ptr.y] = aim(e); ptr.on = !e.target.closest?.(OWN); stir(); };
  const onClick = (e) => {
    stir();
    if (calm || held || trip || !cam || e.defaultPrevented || e.target.closest?.(OWN) || window.getSelection?.()?.toString()) return;
    const pg = pages[nearest()], s = scene(showing(pg));
    if (!s.f.poke || (pg.second > 0 && pg.second < 1)) return;
    const r = sight(cam, ...aim(e));
    let best = 0, d = 1e9;
    for (let k = 0; k < N; k++) { const q = gapTo(r, OUT, k * ST, cam.eye); if (q < d) { d = q; best = k; } }
    if (d > (s.f.reach ?? 1.1)) return;
    const h = s.f.table ?? 0.6, k = (h - cam.eye[1]) / r[1];
    s.f.poke(best, s.x, [cam.eye[0] + r[0] * k, h, cam.eye[2] + r[2] * k]);
    s.awake = true;
    wake();
  };

  // ---- measuring ---------------------------------------------------------------------------------------------------
  const size = () => {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    const r = Math.min(window.devicePixelRatio || 1, low ? 1.6 : W * H > 1100000 ? 1.5 : 1.75) * sharp;
    canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
    views = {};
    wake();
  };
  // the lines of a page's large type, as shares of the canvas: what the blocks keep clear of
  const linesOf = (head, base) => {
    const out = [], HH = canvas.clientHeight || vh, range = document.createRange();
    for (const el of head.querySelectorAll('.fig, .ask')) {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      range.selectNodeContents(el);
      for (const r of range.getClientRects()) { // letters, or whole lines: gathered line by line
        if (r.width < 2) continue;
        const mid = r.top + r.height / 2, line = out.find((f) => Math.abs(f.mid - mid) < fs * 0.45);
        if (line) { line.l = Math.min(line.l, r.left); line.r = Math.max(line.r, r.right); } else out.push({ mid, fs, l: r.left, r: r.right });
      }
    }
    return out.map((f) => [f.l / vw, (f.mid - base - f.fs * 0.34) / HH, f.r / vw, (f.mid - base + f.fs * 0.37) / HH]);
  };
  const measure = () => {
    vw = canvas.clientWidth || window.innerWidth;
    const was = tall;
    tall = isTall(window.innerWidth, window.innerHeight);
    if (was !== tall) { shelf = {}; plans = {}; clocks.forEach((_, k) => clocks.set(k, 9)); }
    vh = pages[0]?.paper.offsetHeight || window.innerHeight;
    root.classList.toggle('tall', tall);
    // Everything is written first and read after, so the page is laid out once and not once a page.
    const parts = pages.map((pg) => ({ pg, head: pg.el.querySelector('[data-head]'), foot: pg.el.querySelector('[data-foot]'), lay: pg.el.dataset.lay }));
    for (const { pg, foot } of parts) { // as they stand once they are in
      pg.el.style.setProperty('--in', 1); pg.el.style.setProperty('--out', 0); pg.paper.style.setProperty('--px', 0); pg.paper.style.setProperty('--py', 0);
      if (foot) { foot.style.maxHeight = ''; foot.removeAttribute('data-long'); }
    }
    // On a very small screen, or with very large text, a note may not reach the heading: it takes
    // the room that is left and scrolls inside it. In any other case it does not scroll, so that a
    // swipe or a wheel that starts on it moves the page (hidden stories and entrances would count).
    const notes = parts.map(({ pg, head, foot, lay }) => {
      if (!foot || lay === 'cover') return null;
      const under = head && lay !== 'intro' && (tall || lay !== 'voices') ? vh - (head.offsetTop + head.offsetHeight) - (pg.note.offsetHeight - foot.offsetTop - foot.offsetHeight) - 6 : 1e4, most = foot.offsetHeight > under ? Math.max(110, Math.floor(under)) : 0;
      let end = 0;
      for (const el of foot.children) end = Math.max(end, el.offsetTop + el.offsetHeight);
      return { foot, most, long: end > (most || foot.clientHeight) + 2 };
    });
    for (const n of notes) if (n) { if (n.most) n.foot.style.maxHeight = `${n.most}px`; const flow = n.long ? 'auto' : 'hidden'; if (n.foot.style.overflowY !== flow) n.foot.style.overflowY = flow; if (n.long) n.foot.toggleAttribute('data-long', true); }
    for (const { pg, head, foot, lay } of parts) {
      pg.top = Math.round(pg.el.offsetTop + (pg === pages[0] ? 0 : vh * TURN));
      const k = vh / (canvas.clientHeight || vh), box = (el) => el.getBoundingClientRect(), base = box(pg.paper).top, f0 = foot ? box(foot) : null;
      let q;
      pg.bare = false;
      if (tall) {
        const a = head ? (box(head).bottom - base) / vh + 0.012 : 0.1, b = foot ? (f0.top - box(pg.note).top) / vh - 0.018 : 0.94;
        q = [0.05, Math.min(a, b - 0.05), 0.95, b];
        pg.bare = b - a < 0.125 && lay !== 'cover'; // no room left between the words: this page does without its blocks
      } else {
        q = [...(pg.wide || [0.36, 0.2, 0.965, 0.95])];
        // a note can be in two parts: one the blocks stand beside, and a strip under both (measured where
        // they are laid out: until the page is up they are a little lower than that)
        const beside = foot?.querySelector('[data-beside]'), under = foot?.querySelector('[data-under]');
        if (pg.clear === 'left' && foot) q[0] = Math.max(q[0], (beside ? foot.offsetLeft + beside.offsetLeft + beside.offsetWidth : f0.right) / vw + 0.012);
        if (pg.clear === 'below' && foot) q[3] = Math.min(q[3], (f0.top - box(pg.note).top) / vh - 0.015);
        if (under) q[3] = Math.min(q[3], (foot.offsetTop + under.offsetTop) / vh - 0.022);
      }
      if (tall && pg.tallRoom) q = pg.tallRoom(q);
      pg.figure = tall || !head || lay === 'cover' ? null : linesOf(head, base);
      if (pg.air && pg.figure) {
        pg.figure = pg.figure.map(([l, t, r, b]) => [l, t, r + pg.air, b + pg.air]);
        if (pg.figure.every((f) => f[2] < q[0])) q[1] = Math.min(q[1], 0.17); // the figure isn't above them either
      }
      pg.room = [q[0], q[1] * k, q[2], q[3] * k];
      pg.words = [...pg.el.querySelectorAll('[data-tag]')].map((el) => ({ el, key: el.dataset.tag, pin: el.hasAttribute('data-pin'), printed: el.matches('.paper > .ground'), fs: parseFloat(getComputedStyle(el).fontSize), w: el.offsetWidth, h: el.offsetHeight, shown: -1 }));
      pg.inn = pg.type = pg.out = pg.on = undefined;
    }
    for (const pg of pages) pg.el.toggleAttribute('data-bare', pg.bare);
    views = {};
    const mark = document.querySelector('[data-mark]');
    if (mark) { const r = mark.getBoundingClientRect(), fs = parseFloat(getComputedStyle(mark).fontSize); wordmark = { x: r.left, y: r.top + r.height / 2 + fs * BASE, size: fs, ink: wordmark?.ink || VIOLET }; }
    // the flat name of the opening shot stands exactly where the page prints it
    const print = pages[0]?.scene === 'name' ? pages[0].el.querySelector('[data-print]') : null;
    if (print) {
      const r = print.getBoundingClientRect(), fs = parseFloat(getComputedStyle(print).fontSize), s = scene('name'), E = s.letters[0].E, px = fs / E, D = (canvas.clientHeight || vh) / (px * 2 * Math.tan((scenes.name.cam.fov || 0.46) / 2));
      const lh = r.height / (tall ? 2 : 1), baseline = r.bottom - lh / 2 + fs * BASE, HH = canvas.clientHeight || vh;
      home = { D, y: 0, sx: (r.left / vw) * 2 - 1 - (s.letters[0].x * px * 2) / vw, sy: 1 - (baseline / HH) * 2, line: tall ? lh / px : 0 };
    }
  };
  const all = () => { measure(); size(); };
  let later = 0;
  const onResize = () => { clearTimeout(later); later = setTimeout(() => { const i = nearest(), was = pages[i]?.top; all(); if (pages[i] && was !== pages[i].top && !held) land(i); wake(); }, 90); };
  const release = () => { if (held) { held = null; room = null; } };

  // a note opened, or its words reflowed: the blocks make room for it
  let feet = 0;
  const watch = window.ResizeObserver ? new ResizeObserver(() => { if (watch.fresh) { watch.fresh = false; return; } clearTimeout(feet); feet = setTimeout(() => { if (dead || !pages.length) return; const was = V?.slice(); measure(); if (was && !calm) bend = { from: was, t: 0, d: 0.55 }; wake(); }, 24); }) : null;

  // ---- the pages of a route --------------------------------------------------------------------------------------------
  const mount = (defs, { start = '' } = {}) => { // `start`: the id (or an old anchor) to open at
    const arriving = trip?.guest;
    pages = defs.map((d) => { const el = document.getElementById(d.id); return { ...d, el, paper: el.querySelector('.paper'), note: el.querySelector('.note'), edge: el.querySelector('.edge') }; });
    pages.forEach((p, i) => { if (p.iris) p.from = () => { const q = p.iris(scene(pages[i - 1].scene), tall); return project(cam, q).slice(0, 2).map((v, j) => v * (j ? H : W)); }; });
    held = null; room = null; words.cur = undefined; ink.key = '';
    const i = Math.max(0, at(start));
    all();
    if (watch) { watch.disconnect(); watch.fresh = true; pages.forEach((p) => { for (const el of p.el.querySelectorAll('[data-foot], [data-head]')) watch.observe(el); }); }
    land(i);
    if (arriving) { trip.pg = pages[i]; trip.i = trip.was = i; trip.guest = false; } else if (i > 0) { flown = 1; clocks.set(pages[0].scene, 99); }
    wake();
  };
  const on = [[window, 'scroll', onScroll, { passive: true }], [window, 'wheel', onWheel, { passive: false }], [window, 'touchstart', onTouch, { passive: true }], [window, 'touchmove', onTouch, { passive: false }], [window, 'touchend', onTouch, { passive: true }], [window, 'touchcancel', onTouch, { passive: true }], [window, 'keydown', onKeys], [document, 'focusin', onFocus], [window, 'pointermove', onMove, { passive: true }], [document, 'click', onClick], [window, 'resize', onResize], [document, 'visibilitychange', stir]];
  if (window.visualViewport) on.push([window.visualViewport, 'resize', onZoom]);
  on.forEach(([t, e, f, o]) => t.addEventListener(e, f, o));

  // the plain pages (blocks.css, [data-stage='flat']) start from pages nobody has touched
  const leaveNoTrace = () => {
    for (const pg of pages) {
      for (const name of ['--in', '--out']) pg.el.style.removeProperty(name);
      pg.el.removeAttribute('data-bare');
      pg.paper.removeAttribute('style'); pg.edge.removeAttribute('style');
      const foot = pg.el.querySelector('[data-foot]');
      if (foot) { foot.removeAttribute('data-long'); foot.style.maxHeight = foot.style.overflowY = ''; }
      for (const { el } of pg.words || []) el.removeAttribute('style');
    }
  };
  const api = {
    painter, mount, go, wake, measure: all, at,
    get idle() { return idle && !gliding && !trip; }, get page() { return nearest(); }, get pages() { return pages; }, get tall() { return tall; }, get sharp() { return sharp; }, get glass() { return glass; }, get light() { return light; }, get rate() { return pace.each ? Math.round(1 / pace.each) : 0; },
    lamps(onOff, now) { lightsTo = onOff ? 1 : 0; if (now) lights = lightsTo; pages.forEach((p) => { p.sun = undefined; }); ink.key = ''; wake(); },
    tell(id, m) { const s = scene(id); s.f.tell?.(m); s.awake = true; if (calm) { s.f.calmly?.(); s.f.act?.(null, 99, { ...s.x, dt: 0 }); } wake(); },
    replay(id, t = 0) { scene(id).x.replay(t); },
    hear(ev, fn) { listeners[ev] = fn; return () => { if (listeners[ev] === fn) delete listeners[ev]; }; },
    // the overview: stand a page's blocks beside the list
    show(i, rm) { if (held === pages[i] && room) return; held = pages[i]; room = rm; depart(held, { d: 0.8, cover: 0, covered: true }); },
    back() { if (!held) return; const pg = pages[nearest()]; held = null; room = null; depart(pg, { d: 0.8, cover: 0, covered: true }); },
    // to another route: its first sheet slides over, `swap` puts its pages in the document (they
    // call `mount`), and the blocks are already on their way there
    leave(def, swap) {
      stopGlide();
      const guest = { ...def, words: [], room: tall ? [0.05, 0.22, 0.95, 0.62] : def.wide };
      room = null; held = guest;
      depart(guest, { sheet: def, land: swap, d: calm ? 0.3 : 1.35, cover: 0.42, guest: true });
    },
    learn(more) { Object.assign(scenes, more); },
    get travelling() { return Boolean(trip); },
    clock(id, t) { if (id === 'name' && !t) opened = false; clocks.set(id, t); scene(id).awake = true; wake(); },
    still(on) { if (on !== calm && (on || !stuck)) moving(!on); }, // less motion, please, or the full show again
    get stuck() { return stuck; },
    // for tests and films: the clock stops, and `step` moves it on by hand
    mute(on) { quiet0 = on; }, // everything but the drawing itself
    hold() { manual = true; cancelAnimationFrame(raf); raf = 0; },
    step(ms = 16, skip = false) { quiet0 = skip; frame(last + ms); quiet0 = false; },
    destroy() { dead = true; leaveNoTrace(); cancelAnimationFrame(raf); stopGlide(); clearTimeout(quiet); clearTimeout(later); on.forEach(([t, e, f, o]) => t.removeEventListener(e, f, o)); sheet?.remove(); watch?.disconnect(); clearTimeout(feet); },
  };
  return api;
}
