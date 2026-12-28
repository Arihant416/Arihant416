// Runs the stage: reads the scroll, moves the blocks, the camera, the light, the sheets of paper
// and the words printed on the floor. No React in here; Stage.jsx mounts it and hands it pages.
//
// Every page is a tall section whose paper and notes stay pinned to the screen. The first part of
// a page's scroll brings it in over the page before; the rest holds it still.
import { M, N, ST, away, clamp, lin, mix, put, ramp, rot, smooth, turn, unit } from './cast.js';
import { boxOf, fit } from './view.js';
import { shade } from '../pages.js';
import { blend, plan } from './moves.js';
import { WIPES, covers } from './wipes.js';
import { camera, project, sight } from './painter.js';

const TURN = 0.78; // the share of a page's scroll that brings it in (blocks.css has the same number)
const DAY = [1.02, 0.97, 0.9], NIGHT = [0.47, 0.53, 0.84];
const rgb = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const glide = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const SIZE = 25; // numbers in a view: see `view`
const BASE = 0.3615; // Fraunces: its baseline is this far (ems) under the middle of a line

export function createStage(canvas, painter, scenes, { calm = false, low = false, onPage = () => {}, onInk = () => {}, onReady = () => {}, onFail = null } = {}) {
  const root = document.documentElement, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let pages = [], tall = false, vw = 1, vh = 1, W = 1, H = 1, sharp = 1, glass = !low, lights = 1, lightsTo = 1;
  let y = window.scrollY, raf = 0, last = 0, time = 0;
  let opened = false; // the landing page's opening shot has been seen
  let trip = null, held = null, room = null, wordmark = null, home = null, dead = false, manual = false, quiet0 = false;
  const listeners = {}, clocks = new Map();
  const G = new Float32Array(M * ST), OUT = new Float32Array(M * ST), FROM = new Float32Array(M * ST), lift = new Float32Array(N);
  let V = null, FROMV = null, cam = null, bend = null; // bend: the room changed, and the camera is easing into it

  // ---- scenes, built once for the shape of the screen --------------------------------------------
  let shelf = {}, plans = {};
  const scene = (id) => {
    if (shelf[id]) return shelf[id];
    const f = scenes[id], list = f.make(tall), letters = f.letters?.(tall) || null, box = boxOf(f, tall, list, letters), d0 = new Float32Array(M * ST);
    for (let i = 0; i < M; i++) put(d0, i, list[i] || away(((i % 6) - 2.5) * 1.2, ((Math.floor(i / 6) % 4) - 1.5) * 1.2, '#D42B5B'));
    const mid = new Float32Array(N * 3), g = f.each || 1;
    for (let i = 0; i < N; i += g) { const m = [0, 0, 0], n = Math.min(g, N - i); for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) m[k] += d0[(i + j) * ST + k] / n; for (let j = 0; j < n; j++) mid.set(m, (i + j) * 3); }
    const s = { id, f, d0, live: d0.slice(), box, letters, mid, awake: true, tags: f.tags?.(tall) || {} };
    s.x = { d: s.live, d0, dt: 0.016, calm, tall, say: (name, v) => listeners[name]?.(v), replay: (t = 0) => { clocks.set(id, t); s.awake = true; wake(); } };
    return (shelf[id] = s);
  };
  const planOf = (a, b, way) => { const k = `${a.id}>${b.id}`; return plans[k] || (plans[k] = plan(a.d0, b.d0, way)); };
  // where a scene's blocks are at this moment
  const pose = (s, t, dt) => {
    if (!s.f.act || calm) { if (calm && s.awake) { s.f.calmly?.(); s.f.act?.(null, 99, { ...s.x, dt: 0 }); s.awake = false; } return false; }
    if (!s.awake && !s.f.idle) return false;
    s.x.dt = dt;
    s.awake = s.f.act(null, t, s.x);
    return s.awake;
  };

  // ---- the camera and the light of a page ----------------------------------------------------------
  // 0-2 look at, 3 height, 4 around, 5 distance, 6 lens width, 7-8 shift, 9-11 sun, 12-14 paper,
  // 15-17 sunlight, 18 night, 19 depth of shade, 20 softness, 21-22 lens, 23 lamps, 24 spare
  let views = {};
  const shot = (pg, rm) => {
    const s = scene(pg.scene), key = pg.scene + rm.map((v) => v.toFixed(3));
    return views[key] || (views[key] = fit(s.box, { ...s.f.cam, ...(tall ? s.f.camTall : {}) }, rm, W / H));
  };
  const view = (pg, rm = roomOf(pg)) => {
    const c = shot(pg, rm), f = scene(pg.scene).f, n = 1 - lights, out = new Array(SIZE).fill(0);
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
    if (held) { const i = pages.indexOf(held); return { A: held, B: held, i, j: i, p: 0, rest: 0.5, busy: false }; }
    const to = window.scrollY, gap = to - y;
    let busy = false;
    if (Math.abs(gap) > 0.3) { y += gap * (1 - Math.exp(-dt * (calm ? 60 : 11))); busy = true; } else y = to;
    let i = 0;
    while (i < pages.length - 1 && y >= pages[i + 1].top - 0.5) i++;
    const nx = pages[i + 1], p = nx ? clamp((y - (nx.top - vh * TURN)) / (vh * TURN)) : 0;
    const rest = nx ? clamp((y - pages[i].top) / Math.max(1, vh * (1 - TURN))) : 0.5;
    return { A: pages[i], B: nx || pages[i], i, j: nx ? i + 1 : i, p, rest, busy };
  };
  // each scene plays from the moment its page has all but arrived
  const tick = (g, dt) => {
    pages.forEach((pg, k) => {
      const id = pg.scene, now = clocks.get(id) ?? -1, on = trip ? trip.pg === pg && trip.t > trip.d * 0.8 : (k === g.i && g.p < 0.8) || (k === g.j && g.p > 0.84);
      const gone = trip ? trip.pg !== pg : (k > g.j || (k === g.j && k !== g.i && g.p < 0.3) || k < g.i - 1);
      if (gone && now >= 0) { clocks.set(id, -1); if (shelf[id]) { shelf[id].awake = true; } } else if (on) clocks.set(id, now >= 0 ? now + dt : opened ? shelf[id]?.f.again ?? 0 : 0);
    });
  };

  // ---- one picture -----------------------------------------------------------------------------------
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, on: false };
  const gapTo = (r, P, k, eye) => { const X = P[k] - eye[0], Y = P[k + 1] - eye[1], Z = P[k + 2] - eye[2], d = X * r[0] + Y * r[1] + Z * r[2]; return Math.hypot(X - r[0] * d, Y - r[1] * d, Z - r[2] * d); };
  const asShot = (v) => ({ at: [v[0], v[1], v[2]], el: v[3], az: v[4], D: v[5], fov: v[6], x: v[7], y: v[8] });

  function frame(now) {
    raf = 0;
    if (dead || !pages.length) return;
    const real = clamp((now - last) / 1000, 0, 1), dt = Math.min(real, 0.12); // a slow machine skips frames; it does not play in slow motion
    last = now; time += dt;
    if (trip && !trip.covered && trip.t + dt > trip.d * trip.cover) { trip.covered = true; trip.land?.(); if (!pages.length) return; }
    let busy = false, fade = 1;
    if (Math.abs(lightsTo - lights) > 0.002) { lights += Math.sign(lightsTo - lights) * Math.min(Math.abs(lightsTo - lights), dt / 0.9); busy = true; } else lights = lightsTo;
    const g = where(dt);
    busy = g.busy || busy;
    tick(g, dt);
    const { A, B } = g, a = scene(A.scene), b = scene(B.scene), clock = (s) => Math.max(0, clocks.get(s.id) ?? 0);
    if (pose(a, clock(a), dt)) busy = true;
    if (b !== a && g.p > 0 && pose(b, clock(b), dt)) busy = true;
    const vA = view(A), vB = g.p > 0 ? view(B) : vA;
    let cur;
    if (calm) { // one page or the other, never half way; the blocks fade in where they stand
      const s = g.p < 0.5 ? a : b;
      if (s !== frame.calm) { frame.calm = s; frame.since = 0; }
      frame.since += dt; fade = clamp(frame.since / 0.25); if (fade < 1) busy = true;
      G.set(s.live); cur = g.p < 0.5 ? vA : vB;
    }
    else if (g.p <= 0 || a === b) { G.set(a.live); cur = vA; } else {
      blend(G, a.live, b.live, planOf(a, b, B.way), g.p);
      cur = mixV(vA, vB, smooth(g.p));
      const mid = Math.sin(Math.PI * g.p);
      cur[5] *= 1 + 0.14 * mid; cur[3] += 0.05 * mid;
    }
    if (!calm && !held) { cur[4] += (g.rest - 0.5) * 0.09 * (1 - g.p) - (g.p > 0 ? 0.045 * g.p : 0); cur[5] *= 1 - 0.035 * (g.rest * (1 - g.p)); }
    if (bend) { bend.t += dt; if (bend.t >= bend.d || trip) bend = null; else { cur = mixV(bend.from, cur, inOut(bend.t / bend.d)); busy = true; } }
    let still = calm ? null : g.p < 0.05 ? a : g.p > 0.95 ? b : null;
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
    const amp = !calm && still && ptr.on && !held ? still.f.hover || 0 : 0, r = amp ? sight(cam, ptr.x, ptr.y) : null, q = 1 - Math.exp(-dt * 11), out = still?.f.each === 24 || still?.id === 'people' ? 2 : 1;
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
    if (!quiet0) painter.draw(pic);
    words(g, film);
    if (busy && !manual) tune(real);
    if (busy || trip) wake();
    idle = !raf;
    if (!frame.first) { frame.first = true; onReady(); }
  }
  let idle = false;
  // A second or so of moving pictures at a time: too slow, and first the lens goes, then the picture
  // gets a little smaller. If none of it helped, the screen itself is slow (a phone saving power
  // draws 30 a second) and everything is put back. Where even that is far too slow (no graphics
  // chip), the pages stop moving and fade from one still picture to the next.
  const pace = { spent: -0.5, n: 0, each: 0, first: 0, over: false };
  const tune = (real) => {
    if (quiet0) return;
    pace.spent += real; if (pace.spent > 0) pace.n++;
    if (pace.spent < 1.2 || pace.n < 4) return;
    const each = (pace.each = pace.spent / pace.n), dire = each > 0.075;
    pace.spent = pace.n = 0;
    if (pace.over || each < 0.0225) return;
    pace.first ||= each;
    if (glass || sharp > 0.6) {
      if (!glass || dire) sharp = dire ? 0.59 : sharp * 0.84;
      glass = false; size();
      return;
    }
    pace.over = true;
    if (dire) stopMoving(); else if (each > pace.first * 0.85) { sharp = 1; glass = !low; size(); }
  };
  const stopMoving = () => {
    calm = true; sharp = 0.8; shelf = {}; plans = {}; bend = null; stopGlide();
    if (trip) { const t = trip; trip = null; if (!t.covered) t.land?.(); t.end?.(); sheet?.remove(); sheet = null; }
    root.classList.add('calm');
    for (const pg of pages) pg.paper.style.clipPath = pg.paper.style.opacity = '';
    all(); land(nearest());
  };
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
  const tintOf = (s) => { const pg = pages.find((p) => p.scene === 'name') || { day: ['', '#2443C6'], night: ['', '#8FA6FF'] }, a = rgb(pg.name?.[0] || '#2443C6'), b = rgb(pg.name?.[1] || '#8FA6FF'); return a.map((q, j) => mix(b[j], q, lights)); };

  // ---- papers, type and the words on the floor -------------------------------------------------------------
  const matrix = (el, t) => {
    const k = t.width ? t.width / el.w : Math.min(t.h / el.fs, t.fit ? t.fit / el.w : 9), m = cam.VP, o = t.o, u = t.u || [1, 0, 0], w = t.v || [0, 0, 1], ax = (t.ax || 0) * el.w * k, ay = (t.ay ?? 1) * el.h * k;
    const by = (x, z) => [m[0] * x[0] + m[4] * x[1] + m[8] * x[2] + (z ? m[12] : 0), m[1] * x[0] + m[5] * x[1] + m[9] * x[2] + (z ? m[13] : 0), m[3] * x[0] + m[7] * x[1] + m[11] * x[2] + (z ? m[15] : 0)];
    const c = by([o[0] - u[0] * ax - w[0] * ay, o[1] - u[1] * ax - w[1] * ay, o[2] - u[2] * ax - w[2] * ay], true), p = by(u.map((v) => v * k)), r = by(w.map((v) => v * k)), n = c[2] || 1;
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
        if (calm) pg.paper.style.opacity = inn; else pg.paper.style.clipPath = inn >= 1 ? 'none' : inn <= 0 ? 'inset(0 0 100% 0)' : WIPES[pg.wipe](inn, vw, vh, pg.from?.());
      }
      if (pg.type !== type) { pg.type = type; pg.el.style.setProperty('--in', calm ? 1 : type.toFixed(4)); }
      if (pg.out !== out) { pg.out = out; pg.el.style.setProperty('--out', calm ? 0 : out.toFixed(4)); }
      const on = trip || held ? (mine && trip.t > trip.d * 0.72 && !room ? 'in' : k < (trip?.i ?? g.i) ? 'past' : 'next') : k === g.i ? (g.p < (calm ? 0.5 : 0.16) ? 'in' : 'past') : k === g.j ? (calm ? (g.p >= 0.5 ? 'in' : 'next') : g.p > 0.78 && arrived(pg, g.p) ? 'in' : 'next') : k < g.i ? 'past' : 'next';
      if (pg.on !== on) { pg.on = on; pg.el.dataset.on = on; }
      if ((k === g.i || k === g.j) && inn > 0 && pg.words.length) {
        const s = scene(pg.scene), tags = s.f.live?.(s.x, s.tags) || s.tags;
        const lit = film && k === 0 ? ramp(film.up, 0.45, 0.85) : 1; // floor words wait until the floor can be seen
        if (pg.lit !== lit) { pg.lit = lit; for (const el of pg.words) el.el.style.opacity = lit === 1 ? '' : lit; }
        let above = -1e9; // labels in a stack never cover one another
        for (const el of pg.words) {
          const t = tags[el.key];
          if (!t) { if (el.shown !== 0) { el.el.style.visibility = 'hidden'; el.shown = 0; } continue; }
          if (el.shown !== 1) { el.el.style.visibility = ''; el.shown = 1; }
          if (el.pin) { const [px, py] = project(cam, t.o), ty = Math.max(py * H, above); above = ty + el.h + 3; el.el.style.transform = `translate(${(px * W).toFixed(1)}px,${ty.toFixed(1)}px)`; } else matrix(el, t);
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
    for (const [k, [x, y0]] of Object.entries(PLACES)) {
      const over = !trip && !held && g.p > 0 && (calm ? g.p >= 0.5 : covers(g.B.wipe, g.p, vw, vh, g.B.from?.(), x * vw, y0 || vh / 2));
      now[k] = over ? g.B : under;
    }
    if (wordmark) wordmark.ink = now.mark[n][1];
    const key = `${now.mark.id}${now.bar.id}${now.rail.id}${n}`;
    if (key !== ink.key) { ink.key = key; onInk({ mark: now.mark[n][1], bar: now.bar[n][1], rail: now.rail[n][1] }, now.bar); }
  };

  // ---- going somewhere at once: a sheet of the new colour slides over while the blocks re-form -------------
  let sheet = null;
  const sheetTo = (k) => {
    if (!trip?.sheet || trip.covered) { if (sheet) { sheet.remove(); sheet = null; } return; }
    if (!sheet) { sheet = document.createElement('div'); sheet.className = 'sheet'; sheet.setAttribute('aria-hidden', 'true'); canvas.after(sheet); }
for (const [k, v] of Object.entries(shade(trip.sheet))) sheet.style.setProperty(k, v);
    const p = clamp(k / trip.cover);
    if (calm) sheet.style.opacity = p; else sheet.style.clipPath = WIPES[trip.wipe](p, vw, vh);
  };
  const depart = (pg, o = {}) => { // from whatever is on the screen now
    if (trip && !trip.covered) { const t = trip; trip = null; t.land?.(); }
    FROM.set(OUT); FROMV = (V || view(pg)).slice();
    trip = { pg, i: pages.indexOf(pg), t: 0, d: 1.05, cover: 0.46, was: words.cur ?? 0, plan: plan(FROM, scene(pg.scene).d0, 'swirl'), wipe: 'up', ...o };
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
    if (Math.abs(i - now) === 1 && !trip && !room && !calm) { glideTo(spot(i), 1150, done); return; }
    if (i === now && !trip) { glideTo(spot(i), 500, done); return; }
    depart(pages[i], { sheet: pages[i], wipe: i > now ? 'up' : 'down', land: () => land(i), end: done });
  };

  // ---- a page that is nearly there finishes by itself --------------------------------------------------------
  let gliding = 0, quiet = 0, dir = 1, seen = window.scrollY, touching = false;
  const stopGlide = () => { if (gliding) { cancelAnimationFrame(gliding); gliding = 0; } };
  const glideTo = (to, ms, done) => {
    stopGlide();
    const from = window.scrollY, t0 = performance.now();
    const run = (now) => { const k = clamp((now - t0) / ms); window.scrollTo({ top: mix(from, to, inOut(k)), behavior: 'instant' }); wake(); if (k < 1) gliding = requestAnimationFrame(run); else { gliding = 0; done?.(); } };
    gliding = requestAnimationFrame(run);
  };
  // the scroll position where page i stands still
  const spot = (i) => pages[i].top + (i ? vh * 0.02 : 0);
  const rest = () => {
    if (calm || gliding || touching || held || trip || dead || manual || pages.length < 2) return;
    const s = window.scrollY;
    let i = 0;
    while (i < pages.length - 1 && s >= pages[i + 1].top - 1) i++;
    const nx = pages[i + 1];
    if (!nx) return;
    const p = (s - (nx.top - vh * TURN)) / (vh * TURN), moved = s - spot(i);
    let to = null;
    if (dir > 0) { if (moved > vh * 0.05) to = i + 1; } else if (p > 0.004) to = p > 0.94 ? i + 1 : i; else if (moved > vh * 0.03) to = i;
    if (to !== null && Math.abs(spot(to) - s) > 2) glideTo(spot(to), 460 + (640 * Math.min(1, Math.abs(spot(to) - s) / vh)));
  };
  const onScroll = () => { const s = window.scrollY; if (s !== seen) { if (!gliding) dir = s > seen ? 1 : -1; seen = s; } clearTimeout(quiet); quiet = setTimeout(rest, 170); wake(); };
  const onUser = () => stopGlide();
  const onTouch = (e) => { touching = e.touches.length > 0; if (touching) stopGlide(); else { clearTimeout(quiet); quiet = setTimeout(rest, 170); } };
  const onKeys = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || held || calm) return;
    const el = document.activeElement, busyWith = el && el !== document.body && el.matches('input, textarea, select, button, a, summary, [data-own-keys], [data-own-keys] *');
    const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1, Home: -99, End: 99 }[e.key];
    if (!step || (busyWith && (e.key === ' ' || el.matches('input, textarea, select, [data-own-keys], [data-own-keys] *')))) return;
    const i = Math.abs(step) > 9 ? (step < 0 ? 0 : pages.length - 1) : nearest() + step;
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
  const OWN = 'a, button, input, label, summary, details, [data-own-keys], dialog, .index';
  const aim = (e) => [(e.clientX / vw) * 2 - 1, 1 - (e.clientY / (canvas.clientHeight || vh)) * 2];
  const onMove = (e) => { if (e.pointerType !== 'mouse') return; [ptr.x, ptr.y] = aim(e); ptr.on = !e.target.closest?.(OWN); wake(); };
  const onClick = (e) => {
    if (calm || held || trip || !cam || e.defaultPrevented || e.target.closest?.(OWN) || window.getSelection?.()?.toString()) return;
    const pg = pages[nearest()], s = scene(pg.scene);
    if (!s.f.poke) return;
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
  const measure = () => {
    vw = canvas.clientWidth || window.innerWidth;
    const was = tall;
    tall = window.innerWidth / window.innerHeight < 0.95;
    if (was !== tall) { shelf = {}; plans = {}; clocks.forEach((_, k) => clocks.set(k, 9)); }
    vh = pages[0]?.paper.offsetHeight || window.innerHeight;
    root.classList.toggle('tall', tall);
    for (const pg of pages) {
      pg.top = Math.round(pg.el.offsetTop + (pg === pages[0] ? 0 : vh * TURN));
      const k = vh / (canvas.clientHeight || vh), box = (el) => el.getBoundingClientRect(), base = box(pg.paper).top;
      const head = pg.el.querySelector('[data-head]'), foot = pg.el.querySelector('[data-foot]'), lay = pg.el.dataset.lay;
      // On a very small screen, or with very large text, a note may not reach the heading: it takes
      // the room that is left and scrolls inside it. In any other case it does not scroll, so that a
      // swipe or a wheel that starts on it moves the page (hidden stories and entrances would count).
      if (foot && lay !== 'cover') {
        foot.style.maxHeight = ''; foot.removeAttribute('data-long');
        const under = head && lay !== 'intro' && (tall || lay !== 'voices') ? vh - (head.offsetTop + head.offsetHeight) - (pg.note.offsetHeight - foot.offsetTop - foot.offsetHeight) - 6 : 1e4;
        if (foot.offsetHeight > under) foot.style.maxHeight = `${Math.max(110, Math.floor(under))}px`;
        let end = 0;
        for (const el of foot.children) end = Math.max(end, el.offsetTop + el.offsetHeight);
        const long = end > foot.clientHeight + 2;
        foot.style.overflowY = long ? 'auto' : 'hidden'; foot.toggleAttribute('data-long', long);
      }
      const f0 = foot ? box(foot) : null;
      let q;
      if (tall) {
        const a = head ? (box(head).bottom - base) / vh + 0.012 : 0.1, b = foot ? (f0.top - box(pg.note).top) / vh - 0.018 : 0.94;
        q = [0.05, Math.min(a, b - 0.18), 0.95, b];
      } else { q = [...(pg.wide || [0.36, 0.2, 0.965, 0.95])]; if (pg.clear && foot) { if (pg.clear === 'left') q[0] = Math.max(q[0], f0.right / vw + 0.012); if (pg.clear === 'below') q[3] = Math.min(q[3], (f0.top - box(pg.note).top) / vh - 0.015); } }
      if (tall && pg.tallRoom) q = pg.tallRoom(q);
      pg.room = [q[0], q[1] * k, q[2], q[3] * k];
      pg.words = [...pg.el.querySelectorAll('[data-tag]')].map((el) => ({ el, key: el.dataset.tag, pin: el.hasAttribute('data-pin'), fs: parseFloat(getComputedStyle(el).fontSize), w: el.offsetWidth, h: el.offsetHeight, shown: -1 }));
      pg.inn = pg.type = pg.out = pg.on = undefined;
    }
    views = {};
    const mark = document.querySelector('[data-mark]');
    if (mark) { const r = mark.getBoundingClientRect(), fs = parseFloat(getComputedStyle(mark).fontSize); wordmark = { x: r.left, y: r.top + r.height / 2 + fs * BASE, size: fs, ink: wordmark?.ink || '#2443C6' }; }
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
    pages = defs.map((d) => { const el = document.getElementById(d.id); return { ...d, el, paper: el.querySelector('.paper'), note: el.querySelector('.note') }; });
    pages.forEach((p, i) => { if (p.iris) p.from = () => { const q = p.iris(scene(pages[i - 1].scene), tall); return project(cam, q).slice(0, 2).map((v, j) => v * (j ? H : W)); }; });
    held = null; room = null; words.cur = undefined; ink.key = '';
    const i = Math.max(0, at(start));
    all();
    if (watch) { watch.disconnect(); watch.fresh = true; pages.forEach((p) => { for (const el of p.el.querySelectorAll('[data-foot], [data-head]')) watch.observe(el); }); }
    land(i);
    if (arriving) { trip.pg = pages[i]; trip.i = trip.was = i; trip.guest = false; } else if (i > 0) { flown = 1; clocks.set(pages[0].scene, 99); }
    wake();
  };
  const on = [[window, 'scroll', onScroll, { passive: true }], [window, 'wheel', onUser, { passive: true }], [window, 'touchstart', onTouch, { passive: true }], [window, 'touchend', onTouch, { passive: true }], [window, 'touchcancel', onTouch, { passive: true }], [window, 'keydown', onKeys], [document, 'focusin', onFocus], [window, 'pointermove', onMove, { passive: true }], [document, 'click', onClick], [window, 'resize', onResize], [document, 'visibilitychange', wake]];
  on.forEach(([t, e, f, o]) => t.addEventListener(e, f, o));

  const api = {
    painter, mount, go, wake, measure: all, at,
    get idle() { return idle && !gliding && !trip; }, get page() { return nearest(); }, get pages() { return pages; }, get tall() { return tall; }, get sharp() { return sharp; }, get glass() { return glass; }, get rate() { return pace.each ? Math.round(1 / pace.each) : 0; },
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
      depart(guest, { sheet: def, land: swap, d: calm ? 0.3 : 1.15, cover: 0.42, guest: true });
    },
    learn(more) { Object.assign(scenes, more); },
    get travelling() { return Boolean(trip); },
    clock(id, t) { if (id === 'name' && !t) opened = false; clocks.set(id, t); scene(id).awake = true; wake(); },
    // for tests and films: the clock stops, and `step` moves it on by hand
    mute(on) { quiet0 = on; }, // everything but the drawing itself
    hold() { manual = true; cancelAnimationFrame(raf); raf = 0; },
    step(ms = 16, skip = false) { quiet0 = skip; frame(last + ms); quiet0 = false; },
    destroy() { dead = true; cancelAnimationFrame(raf); stopGlide(); clearTimeout(quiet); clearTimeout(later); on.forEach(([t, e, f, o]) => t.removeEventListener(e, f, o)); sheet?.remove(); watch?.disconnect(); clearTimeout(feet); },
  };
  return api;
}
