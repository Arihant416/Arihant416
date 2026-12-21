// A small line-and-block renderer on a 2D canvas (no dependencies). In the 3D view it sits behind
// the whole page. Each section of the page has a station in one world, laid out along a path; the
// page's scroll moves the camera from station to station, and a guide (a small spinning probe
// with a trail) leads the way and circles the station you are reading.
//   0 Opening         a mesh of service nodes; links light up, a few fail and recover
//   1 Experience      a worker draining a queue (stale tasks are dropped) and a router whose
//                     failing route is taken out of rotation and brought back
//   2 Projects        three instances spending one quota: the meter fills, the rest are denied
//   3 Stack           tools in orbit around one core
//   4 Recommendations people linked to the work
//   5 Contact         a block figure of Arihant beside a server rack
// Pure drawing: the same (s, t) always draws the same frame. s is the scroll position in
// stations (2.5 = halfway from the third to the fourth); t is seconds, for idle motion.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v) => { const x = clamp(v); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rotY = (v, a) => { const c = Math.cos(a); const s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
const rotX = (v, a) => { const c = Math.cos(a); const s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
const rotZ = (v, a) => { const c = Math.cos(a); const s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
// A repeating 0..1 phase, offset per item so loops don't move in step.
const phase = (t, period, offset = 0) => (((t + offset) % period) + period) % period / period;

// --- World layout -----------------------------------------------------------------------------
const STATIONS = [
  { at: [0, 0, 0], dist: 9.6, yaw: 0, radius: 2.8 },
  { at: [0.3, -0.6, -20], dist: 10.5, yaw: -0.22, radius: 3.4 },
  { at: [-1, 0.2, -40], dist: 9.6, yaw: 0.25, radius: 3 },
  { at: [1, -0.4, -58], dist: 7.2, yaw: -0.2, radius: 2.4 },
  { at: [-0.5, 0.3, -75], dist: 7.6, yaw: 0.22, radius: 2.8 },
  { at: [0, -0.3, -93], dist: 7.4, yaw: -0.18, radius: 2.6 },
];
export const STATION_COUNT = STATIONS.length;
const FLOOR = -2.6;

// --- Geometry ---------------------------------------------------------------------------------
function icosphere(radius) {
  const g = (1 + Math.sqrt(5)) / 2;
  let verts = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(norm);
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const cache = new Map();
  const mid = (a, b) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (!cache.has(key)) { verts.push(norm(mix(verts[a], verts[b], 0.5))); cache.set(key, verts.length - 1); }
    return cache.get(key);
  };
  faces = faces.flatMap(([a, b, c]) => { const ab = mid(a, b); const bc = mid(b, c); const ca = mid(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; });
  verts = verts.map((v) => v.map((x) => x * radius));
  const seen = new Set();
  const edges = [];
  for (const [a, b, c] of faces) for (const [i, j] of [[a, b], [b, c], [c, a]]) {
    const key = i < j ? `${i}-${j}` : `${j}-${i}`;
    if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
  }
  // Links light in a sweep around the vertical axis.
  const order = edges.map(([i, j]) => { const m = mix(verts[i], verts[j], 0.5); return (Math.atan2(m[2], m[0]) + Math.PI) / (2 * Math.PI) * 0.75 + (1 - (m[1] / radius + 1) / 2) * 0.25; });
  const rank = order.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const lightAt = new Array(edges.length);
  rank.forEach(([, i], k) => { lightAt[i] = k / edges.length; });
  const failing = edges.map((_, i) => i).filter((i) => i % 19 === 7);
  return { verts, edges, lightAt, failing: new Set(failing) };
}

// A box as 6 quads (outward winding); `front` marks the face toward +z.
function box([cx, cy, cz], [w, h, d], kind = 'body') {
  const x0 = cx - w / 2; const x1 = cx + w / 2; const y0 = cy - h / 2; const y1 = cy + h / 2; const z0 = cz - d / 2; const z1 = cz + d / 2;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]];
  return f.map((q, n) => ({ pts: q.map((i) => v[i]), kind, front: n === 0 }));
}

const FIGURE = [
  box([-0.17, 0.45, 0], [0.26, 0.9, 0.3]), box([0.17, 0.45, 0], [0.26, 0.9, 0.3]),
  box([0, 1.35, 0], [0.74, 0.92, 0.4], 'torso'),
  box([-0.5, 1.4, 0], [0.22, 0.8, 0.26]), box([0.5, 1.4, 0], [0.22, 0.8, 0.26]),
  box([0, 2.08, 0], [0.48, 0.48, 0.46], 'head'),
].flat();
const RACK = [0, 1, 2, 3, 4].map((n) => box([1.45, 0.25 + n * 0.46, -0.15], [0.86, 0.42, 0.7], 'rack'));

const OCTA = (() => {
  const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const e = [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]];
  return { v, e };
})();

export function createScene() {
  return { mesh: icosphere(2.2) };
}

// --- Camera -----------------------------------------------------------------------------------
function stationCam(i, wide, tall) {
  const st = STATIONS[i];
  const dist = st.dist * (tall ? 1.45 : 1);
  const pos = add(st.at, [Math.sin(st.yaw) * dist, 0.9, Math.cos(st.yaw) * dist]);
  // Wide screens: the opening's mesh sits in the right of its frame; every later station sits
  // low in the left column, under the section's title, beside the cards.
  const right = norm(cross(norm(sub(st.at, pos)), [0, 1, 0]));
  const shift = wide ? (i === 0 ? -3.3 : 3.1) : 0;
  const lift = wide ? (i === 0 ? 0 : 1.1) : tall ? (i === 0 ? -2.6 : -0.6) : 0;
  const target = add(st.at, [right[0] * shift, lift, right[2] * shift]);
  return { pos, target };
}

// Within each section the camera rests at its station, then travels in the section's last part.
function cameraAt(s, wide, tall, look) {
  const i = Math.min(STATIONS.length - 1, Math.floor(s));
  const j = Math.min(STATIONS.length - 1, i + 1);
  const k = ease(s - i);
  const a = stationCam(i, wide, tall);
  const b = stationCam(j, wide, tall);
  const pos = mix(a.pos, b.pos, k);
  pos[1] += Math.sin(Math.PI * k) * 1.4; // an arc between stations
  return { pos: add(pos, [look[0] * 0.5, -look[1] * 0.35, 0]), target: mix(a.target, b.target, k) };
}

function viewOf(cam, W, H) {
  const f = norm(sub(cam.target, cam.pos));
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const focal = (H / 2) / Math.tan((50 * Math.PI) / 360);
  return { pos: cam.pos, f, r, u, focal, W, H };
}

const NEAR = 0.2;
const toCam = (v, w) => { const d = sub(w, v.pos); return [dot(d, v.r), dot(d, v.u), dot(d, v.f)]; };
const toScreen = (v, c) => [v.W / 2 + (c[0] * v.focal) / c[2], v.H / 2 - (c[1] * v.focal) / c[2]];
const fog = (z) => clamp(1.25 - z / 26, 0, 1);

// --- Drawing helpers --------------------------------------------------------------------------
function line(ctx, v, a, b, { colour, alpha = 1, width = 1, dash = null }) {
  let ca = toCam(v, a); let cb = toCam(v, b);
  if (ca[2] < NEAR && cb[2] < NEAR) return;
  if (ca[2] < NEAR || cb[2] < NEAR) {
    const k = (NEAR - ca[2]) / (cb[2] - ca[2]);
    const m = [lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), NEAR];
    if (ca[2] < NEAR) ca = m; else cb = m;
  }
  const sa = toScreen(v, ca); const sb = toScreen(v, cb);
  ctx.globalAlpha = alpha * fog((ca[2] + cb[2]) / 2);
  if (ctx.globalAlpha < 0.01) return;
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash || []);
  ctx.beginPath(); ctx.moveTo(sa[0], sa[1]); ctx.lineTo(sb[0], sb[1]); ctx.stroke();
}

function dotAt(ctx, v, w, { colour, alpha = 1, size = 0.06, glow = false }) {
  const c = toCam(v, w);
  if (c[2] < NEAR) return;
  const [x, y] = toScreen(v, c);
  const r = Math.min(7, Math.max(1.2, (size * v.focal) / c[2]));
  ctx.globalAlpha = alpha * fog(c[2]);
  if (glow) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
    g.addColorStop(0, colour); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g; ctx.globalAlpha *= 0.35;
    ctx.beginPath(); ctx.arc(x, y, r * 5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = alpha * fog(c[2]);
  }
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// Solid blocks, far faces first, back faces dropped.
function blocks(ctx, v, faces, colors, alpha = 1) {
  const drawn = [];
  for (const q of faces) {
    const cs = q.pts.map((w) => toCam(v, w));
    if (cs.some((c) => c[2] < NEAR)) continue;
    const ss = cs.map((c) => toScreen(v, c));
    let area = 0;
    for (let i = 0; i < ss.length; i += 1) { const a = ss[i]; const b = ss[(i + 1) % ss.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area > 0) continue;
    drawn.push({ q, ss, z: cs.reduce((acc, c) => acc + c[2], 0) / cs.length });
  }
  drawn.sort((a, b) => b.z - a.z);
  ctx.setLineDash([]);
  for (const { q, ss, z } of drawn) {
    ctx.globalAlpha = alpha * fog(z);
    ctx.fillStyle = q.fill || (q.kind === 'rack' ? colors.surface2 : colors.surface);
    ctx.strokeStyle = q.stroke || (q.kind === 'head' || q.kind === 'torso' ? colors.text : colors.muted);
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ss.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
}

const placeAll = (faces, fn) => faces.map((q) => ({ ...q, pts: q.pts.map(fn) }));

// --- Stations ---------------------------------------------------------------------------------
function meshStation(ctx, v, scene, t, colors, at, still) {
  const { mesh } = scene;
  const spin = still ? 0.6 : 0.6 + t * 0.1;
  const pts = mesh.verts.map((w) => add(rotY(rotX(w, 0.35), spin), at));
  const lit = still ? 1 : clamp(t / 2.6); // the mesh lights up as the page opens
  const cycle = phase(t, 7.5);
  ctx.lineCap = 'round';
  mesh.edges.forEach(([i, j], n) => {
    const on = lit > mesh.lightAt[n];
    let style = { colour: colors.line, alpha: 0.7, width: 1 };
    if (on) style = { colour: colors.accent, alpha: 0.75, width: 1.2 };
    if (on && mesh.failing.has(n) && !still) {
      if (cycle < 0.16) style = { colour: colors.bad, alpha: 0.5 + 0.5 * Math.abs(Math.sin(t * 10 + n)), width: 1.8 };
      else if (cycle < 0.34) style = { colour: colors.muted, alpha: 0.6, width: 1, dash: [3, 5] };
    }
    line(ctx, v, pts[i], pts[j], style);
  });
  pts.forEach((w) => dotAt(ctx, v, w, { colour: lit > 0.1 ? colors.text : colors.muted, size: 0.03 }));
  if (lit > 0.2) {
    const E = mesh.edges.length;
    for (let k = 0; k < 30; k += 1) {
      const run = (still ? 0.4 : t * 0.45) + k * 0.61;
      const n = (k * 37 + Math.floor(run) * 11) % E;
      if (!(lit > mesh.lightAt[n])) continue;
      if (mesh.failing.has(n) && cycle < 0.34) continue;
      const [i, j] = mesh.edges[n];
      dotAt(ctx, v, mix(pts[i], pts[j], run % 1), { colour: colors.accent, size: 0.045 });
    }
  }
}

// A queue feeding one worker (left); a router with three routes, one of which fails, drops out
// of rotation and comes back (right).
function pipelineStation(ctx, v, t, colors, at, still) {
  const P = (x, y, z) => add(at, [x, y, z]);
  // Queue lane.
  line(ctx, v, P(-4.4, -0.9, 0), P(-0.9, -0.9, 0), { colour: colors.line, alpha: 0.9 });
  line(ctx, v, P(-4.4, -0.1, 0), P(-0.9, -0.1, 0), { colour: colors.line, alpha: 0.9 });
  const worker = box(P(-0.3, -0.5, 0), [1, 1, 1]);
  const pulse = still ? 0 : phase(t, 1.2);
  const faces = [];
  for (let k = 0; k < 6; k += 1) {
    const f = still ? k / 6 : phase(t, 6, k);
    const x = lerp(-4.3, -1.1, f);
    const stale = k === 2 && f > 0.55; // a task that waited too long is dropped, not run
    const y = stale ? -0.5 - (f - 0.55) * 6 : -0.5;
    if (stale && y < -2.4) continue;
    faces.push(...placeAll(box([0, 0, 0], [0.42, 0.42, 0.42]), (w) => add(w, P(x, y, 0))).map((q) => ({ ...q, stroke: stale ? colors.bad : colors.accent, fill: colors.surface })));
  }
  faces.push(...worker.map((q) => ({ ...q, stroke: colors.text, fill: pulse < 0.3 ? colors.surface2 : colors.surface })));
  blocks(ctx, v, faces, colors);

  // Router and routes.
  const router = P(1.5, -0.5, 0);
  dotAt(ctx, v, router, { colour: colors.text, size: 0.12 });
  const ends = [P(4.6, 1.2, -0.8), P(4.9, -0.5, 0.4), P(4.6, -2.1, -0.4)];
  const cycle = still ? 0.9 : phase(t, 6.5);
  ends.forEach((end, r) => {
    const failing = r === 1 && cycle < 0.22;
    const out = r === 1 && cycle >= 0.22 && cycle < 0.5; // out of rotation
    const probe = r === 1 && cycle >= 0.4 && cycle < 0.5; // a limited check brings it back
    line(ctx, v, router, end, failing ? { colour: colors.bad, alpha: 0.5 + 0.5 * Math.abs(Math.sin(t * 10)), width: 1.8 } : out ? { colour: colors.muted, alpha: 0.6, dash: [3, 5] } : { colour: colors.accent, alpha: 0.85, width: 1.2 });
    dotAt(ctx, v, end, { colour: failing ? colors.bad : colors.text, size: 0.1 });
    if (!failing && !out) for (let k = 0; k < 3; k += 1) dotAt(ctx, v, mix(router, end, phase(t, 1.6, k * 0.53 + r * 0.3)), { colour: colors.accent, size: 0.055 });
    if (probe) dotAt(ctx, v, mix(router, end, (cycle - 0.4) * 10), { colour: colors.text, size: 0.07 });
  });
  line(ctx, v, P(-0.3, -0.5, 0), router, { colour: colors.line, alpha: 0.9 });
}

// Three instances spend one quota of ten units; the meter fills, then requests are denied.
function quotaStation(ctx, v, t, colors, at, still) {
  const P = (x, y, z) => add(at, [x, y, z]);
  const store = P(1.2, 0, 0);
  const cyc = still ? 0.7 : phase(t, 9);
  const used = Math.min(10, Math.floor(cyc * 16));
  const faces = [];
  [-1.6, 0, 1.6].forEach((y, n) => {
    const inst = P(-2.6, y, 0);
    faces.push(...box(inst, [0.9, 0.7, 0.7]).map((q) => ({ ...q, stroke: colors.text })));
    line(ctx, v, inst, store, { colour: colors.line, alpha: 0.9 });
    for (let k = 0; k < 2; k += 1) {
      const f = phase(t, 1.4, n * 0.47 + k * 0.7);
      const denied = used >= 10;
      const pos = denied && f > 0.6 ? mix(inst, store, 0.6 - (f - 0.6) * 1.5) : mix(inst, store, f);
      dotAt(ctx, v, pos, { colour: denied && f > 0.6 ? colors.bad : colors.accent, size: 0.06 });
    }
  });
  faces.push(...box(store, [1, 1, 1]).map((q) => ({ ...q, stroke: colors.accent })));
  // The meter: ten cells over the store.
  for (let c = 0; c < 10; c += 1) {
    faces.push(...box(P(0.97 + c * 0.14, 0.95, 0), [0.11, 0.2, 0.11]).map((q) => ({ ...q, stroke: c < used ? colors.accent : colors.line, fill: c < used ? colors.accent : colors.surface })));
  }
  blocks(ctx, v, faces, colors);
}

// Tools in orbit around one core.
function stackStation(ctx, v, t, colors, at, still) {
  const spin = still ? 0 : t * 0.35;
  const faces = [...box(at, [0.9, 0.9, 0.9]).map((q) => ({ ...q, stroke: colors.accent }))];
  const ring = [];
  for (let k = 0; k < 8; k += 1) {
    const a = spin + (k / 8) * Math.PI * 2;
    const p = add(at, rotX([Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6], 0.42));
    ring.push(p);
    const rot = spin * 1.6 + k;
    faces.push(...placeAll(box([0, 0, 0], [0.38, 0.38, 0.38]), (w) => add(rotY(rotZ(w, rot), rot), p)).map((q) => ({ ...q, stroke: colors.text })));
  }
  for (let k = 0; k < 64; k += 1) {
    const a = (k / 64) * Math.PI * 2; const b = ((k + 1) / 64) * Math.PI * 2;
    line(ctx, v, add(at, rotX([Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6], 0.42)), add(at, rotX([Math.cos(b) * 2.6, 0, Math.sin(b) * 2.6], 0.42)), { colour: colors.line, alpha: 0.9 });
  }
  blocks(ctx, v, faces, colors);
}

// People linked to the work: six nodes around one, the links pulse in turn.
function peopleStation(ctx, v, t, colors, at, still) {
  const spin = still ? 0.4 : t * 0.15;
  const nodes = [];
  for (let k = 0; k < 6; k += 1) {
    const a = spin + (k / 6) * Math.PI * 2;
    nodes.push(add(at, [Math.cos(a) * 2.4, Math.sin(k * 1.7) * 0.9, Math.sin(a) * 2.4]));
  }
  nodes.forEach((p, k) => {
    const live = !still && phase(t, 6, k) < 0.2;
    line(ctx, v, at, p, { colour: live ? colors.accent : colors.line, alpha: live ? 0.9 : 0.8, width: live ? 1.4 : 1 });
    line(ctx, v, p, nodes[(k + 1) % 6], { colour: colors.line, alpha: 0.5, dash: [2, 6] });
    if (live) dotAt(ctx, v, mix(p, at, phase(t, 6, k) * 5), { colour: colors.accent, size: 0.06 });
    dotAt(ctx, v, p, { colour: colors.text, size: 0.08 });
  });
  dotAt(ctx, v, at, { colour: colors.accent, size: 0.1, glow: true });
}

// The stage: a block figure of Arihant beside a server rack whose lights blink.
function stageStation(ctx, v, t, colors, at, still) {
  const feet = add(at, [-0.6, -1.6, 0]);
  const sway = still ? 0 : Math.sin(t * 0.8) * 0.05;
  const place = (turn) => (w) => add(rotY(w, turn), feet);
  blocks(ctx, v, [...placeAll(FIGURE, place(-0.25 + sway)), ...placeAll(RACK.flat(), place(-0.25))], colors);
  RACK.forEach((unit, n) => {
    const front = unit.find((q) => q.front);
    for (let led = 0; led < 3; led += 1) {
      const [a, b, , d] = front.pts;
      const p = [lerp(a[0], b[0], 0.18 + led * 0.12), lerp(a[1], d[1], 0.5), a[2] + 0.01];
      const on = still || Math.sin(t * (2 + n * 0.7 + led) + n * 1.7 + led) > -0.2;
      dotAt(ctx, v, place(-0.25)(p), { colour: led === 0 ? colors.ok : colors.text, alpha: on ? 1 : 0.25, size: 0.035 });
    }
  });
}

// --- The guide --------------------------------------------------------------------------------
// It circles the station you are reading and, between sections, leads the camera to the next.
export function guideAt(s, t, still) {
  const i = Math.min(STATIONS.length - 1, Math.floor(s));
  const j = Math.min(STATIONS.length - 1, i + 1);
  const k = ease(Math.min(1, (s - i) * 1.35)); // it arrives before the camera does
  const orbit = (n) => {
    const st = STATIONS[n];
    const a = still ? 0.9 : t * 0.7 + n;
    return add(st.at, [Math.cos(a) * st.radius, 1.1 + Math.sin(t * 1.3) * 0.25, Math.sin(a) * st.radius]);
  };
  const p = mix(orbit(i), orbit(j), k);
  p[1] += Math.sin(Math.PI * k) * 2;
  return p;
}

function drawGuide(ctx, v, p, trail, t, colors, still) {
  for (let n = 1; n < trail.length; n += 1) {
    line(ctx, v, trail[n - 1], trail[n], { colour: colors.accent, alpha: (1 - n / trail.length) * 0.7, width: 2 });
  }
  const spin = still ? 0.5 : t * 1.4;
  const pts = OCTA.v.map((w) => add(rotY(rotX(w.map((x) => x * 0.32), 0.5), spin), p));
  OCTA.e.forEach(([a, b]) => line(ctx, v, pts[a], pts[b], { colour: colors.accent, alpha: 1, width: 1.4 }));
  dotAt(ctx, v, p, { colour: colors.accent, size: 0.09, glow: true });
}

// --- Frame ------------------------------------------------------------------------------------
const DRAW = [
  (ctx, v, scene, t, c, at, still) => meshStation(ctx, v, scene, t, c, at, still),
  (ctx, v, scene, t, c, at, still) => pipelineStation(ctx, v, t, c, at, still),
  (ctx, v, scene, t, c, at, still) => quotaStation(ctx, v, t, c, at, still),
  (ctx, v, scene, t, c, at, still) => stackStation(ctx, v, t, c, at, still),
  (ctx, v, scene, t, c, at, still) => peopleStation(ctx, v, t, c, at, still),
  (ctx, v, scene, t, c, at, still) => stageStation(ctx, v, t, c, at, still),
];

export function drawFrame(ctx, scene, { W, H, s, t, colors, still, look = [0, 0], trail = [] }) {
  const wide = W >= 1000;
  const tall = W / H < 0.8;
  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = 'round';
  const v = viewOf(cameraAt(s, wide, tall, look), W, H);

  // The floor under the whole route.
  const z0 = v.pos[2] + 8; const z1 = v.pos[2] - 34;
  for (let x = -14; x <= 14; x += 2) line(ctx, v, [x, FLOOR, z0], [x, FLOOR, z1], { colour: colors.line, alpha: 0.55 * (1 - Math.abs(x) / 15) });
  for (let z = Math.floor(z1 / 2) * 2; z <= z0; z += 2) line(ctx, v, [-14, FLOOR, z], [14, FLOOR, z], { colour: colors.line, alpha: 0.45 });

  STATIONS.forEach((st, n) => {
    if (Math.abs(st.at[2] - v.pos[2]) > 40) return;
    DRAW[n](ctx, v, scene, t, colors, st.at, still);
  });
  drawGuide(ctx, v, guideAt(s, t, still), trail, t, colors, still);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}
