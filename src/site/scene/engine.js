// A small line-and-block renderer on a 2D canvas (no dependencies). In the 3D view it sits behind
// the whole page, and the page's scroll drives one story in three acts:
//   1. A mesh of service nodes (an icosphere) lights up link by link as you scroll. A few links
//      fail (they flash), drop out of rotation, and come back after a few checks, while requests
//      keep moving along the healthy links.
//   2. The camera flies through the mesh.
//   3. It lands on a stage: a block figure of Arihant beside a server rack whose lights blink.
// Pure functions of (progress p in 0..1, time t in seconds), so the same p always draws the same
// frame; time only adds idle motion (rotation, requests in flight, blinking lights).

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v) => { const x = clamp(v); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const lerp = (a, b, k) => a + (b - a) * k;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rotY = (v, a) => { const c = Math.cos(a); const s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
const rotX = (v, a) => { const c = Math.cos(a); const s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };

// --- Geometry ---------------------------------------------------------------------------------
function icosphere(radius) {
  const t = (1 + Math.sqrt(5)) / 2;
  let verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const cache = new Map();
  const mid = (a, b) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (!cache.has(key)) { verts.push(norm([(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2, (verts[a][2] + verts[b][2]) / 2])); cache.set(key, verts.length - 1); }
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
  // The order links light in: a sweep around the vertical axis, top to bottom.
  const order = edges.map(([i, j]) => {
    const m = [(verts[i][0] + verts[j][0]) / 2, (verts[i][1] + verts[j][1]) / 2, (verts[i][2] + verts[j][2]) / 2];
    return (Math.atan2(m[2], m[0]) + Math.PI) / (2 * Math.PI) * 0.7 + (1 - (m[1] / radius + 1) / 2) * 0.3;
  });
  const rank = order.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const lightAt = new Array(edges.length);
  rank.forEach(([, i], k) => { lightAt[i] = k / edges.length; });
  const failing = new Set(edges.map((_, i) => i).filter((i) => i % 17 === 5));
  return { verts, edges, lightAt, failing };
}

// A box as 8 corners and 6 quads (outward winding).
function box([cx, cy, cz], [w, h, d], kind = 'body') {
  const x0 = cx - w / 2; const x1 = cx + w / 2; const y0 = cy - h / 2; const y1 = cy + h / 2; const z0 = cz - d / 2; const z1 = cz + d / 2;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]];
  return f.map((q, n) => ({ pts: q.map((i) => v[i]), kind, front: n === 0 }));
}

// The stage, relative to the figure's feet. The figure faces the camera (+z).
const FIGURE = [
  box([-0.17, 0.45, 0], [0.26, 0.9, 0.3]), box([0.17, 0.45, 0], [0.26, 0.9, 0.3]),
  box([0, 1.35, 0], [0.74, 0.92, 0.4], 'torso'),
  box([-0.5, 1.4, 0], [0.22, 0.8, 0.26]), box([0.5, 1.4, 0], [0.22, 0.8, 0.26]),
  box([0, 2.08, 0], [0.48, 0.48, 0.46], 'head'),
];
const RACK = [0, 1, 2, 3, 4].map((n) => box([1.45, 0.25 + n * 0.46, -0.15], [0.86, 0.42, 0.7], 'rack'));
const STAGE_Z = -11;
const FLOOR_Y = -1.6;

export function createScene() {
  return { mesh: icosphere(2) };
}

// --- Camera -----------------------------------------------------------------------------------
function cameraAt(p, wide, look = [0, 0], tall = false) {
  const cam = baseCamera(p, wide, tall);
  cam.pos = [cam.pos[0] + look[0] * 0.45, cam.pos[1] - look[1] * 0.3, cam.pos[2]];
  return cam;
}

function baseCamera(p, wide, tall) {
  const offset = wide ? 2.5 : 0; // on wide screens the mesh sits to the right of the words
  if (p < 0.45) {
    const k = ease(p / 0.45);
    return { pos: [-offset, lerp(0.4, 0.2, k), lerp(7.5, 5.5, k)], target: [-offset, 0, 0] };
  }
  if (p < 0.72) {
    const k = ease((p - 0.45) / 0.27);
    const x = -offset * (1 - k);
    return { pos: [x, lerp(0.2, 0.7, k), lerp(5.5, -4.5, k)], target: [x, lerp(0, -0.4, k), lerp(0, STAGE_Z, k)] };
  }
  const k = ease((p - 0.72) / 0.28);
  const angle = 0.55 * k;
  // On a tall phone screen the camera stays further back, so the figure and the rack both fit.
  const r = lerp(6.5, tall ? 7.6 : 5, k);
  return { pos: [Math.sin(angle) * r, lerp(0.7, tall ? 0.5 : 0.3, k), STAGE_Z + Math.cos(angle) * r], target: [lerp(0, 0.6, k), lerp(-0.4, -0.3, k), STAGE_Z] };
}

function viewOf(cam, W, H) {
  const f = norm(sub(cam.target, cam.pos));
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const focal = (H / 2) / Math.tan((52 * Math.PI) / 360);
  return { pos: cam.pos, f, r, u, focal, W, H };
}

const NEAR = 0.15;
const toCam = (v, w) => { const d = sub(w, v.pos); return [dot(d, v.r), dot(d, v.u), dot(d, v.f)]; };
const toScreen = (v, c) => [v.W / 2 + (c[0] * v.focal) / c[2], v.H / 2 - (c[1] * v.focal) / c[2]];

function segment(v, a, b) {
  let ca = toCam(v, a); let cb = toCam(v, b);
  if (ca[2] < NEAR && cb[2] < NEAR) return null;
  if (ca[2] < NEAR || cb[2] < NEAR) {
    const k = (NEAR - ca[2]) / (cb[2] - ca[2]);
    const m = [lerp(ca[0], cb[0], k), lerp(ca[1], cb[1], k), NEAR];
    if (ca[2] < NEAR) ca = m; else cb = m;
  }
  return { a: toScreen(v, ca), b: toScreen(v, cb), z: (ca[2] + cb[2]) / 2 };
}

const fog = (z) => clamp(1.15 - z / 16, 0, 1);

// --- Frame ------------------------------------------------------------------------------------
export function drawFrame(ctx, scene, { W, H, p, t, colors, still, look }) {
  const wide = W >= 900;
  ctx.clearRect(0, 0, W, H);
  const v = viewOf(cameraAt(p, wide, look, W / H < 0.8), W, H);
  const { mesh } = scene;
  const spin = still ? 0.6 : 0.6 + t * 0.12;
  const meshAt = (w) => rotY(rotX(w, 0.35), spin + p * 1.4);
  // Under the opening words the scene is quieter, so they stay easy to read.
  const hush = wide ? 1 : lerp(0.4, 1, clamp((p - 0.04) / 0.12));

  // 1. The mesh.
  const lit = clamp(0.12 + p / 0.3); // a few links are already up when the page opens
  const meshFade = 1 - clamp((p - 0.62) / 0.08);
  if (meshFade > 0) {
    const pts = mesh.verts.map(meshAt);
    ctx.lineCap = 'round';
    mesh.edges.forEach(([i, j], n) => {
      const s = segment(v, pts[i], pts[j]);
      if (!s) return;
      const on = lit > mesh.lightAt[n];
      let colour = colors.line;
      let alpha = 0.55;
      let width = 1;
      let dash = null;
      if (on) { colour = colors.accent; alpha = 0.95; width = 1.4; }
      if (on && mesh.failing.has(n)) {
        if (p > 0.16 && p < 0.27) { colour = colors.bad; alpha = still ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(t * 9 + n)); width = 1.8; }
        else if (p >= 0.27 && p < 0.36) { colour = colors.muted; alpha = 0.5; dash = [3, 5]; width = 1; }
      }
      ctx.globalAlpha = alpha * fog(s.z) * meshFade * hush;
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.beginPath(); ctx.moveTo(s.a[0], s.a[1]); ctx.lineTo(s.b[0], s.b[1]); ctx.stroke();
    });
    ctx.setLineDash([]);
    // Nodes.
    pts.forEach((w) => {
      const c = toCam(v, w);
      if (c[2] < NEAR) return;
      const [x, y] = toScreen(v, c);
      const size = Math.max(1.5, 22 / c[2]);
      ctx.globalAlpha = fog(c[2]) * meshFade * hush * (lit > 0.05 ? 1 : 0.6);
      ctx.fillStyle = lit > 0.05 ? colors.text : colors.muted;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    });
    // Requests in flight along the healthy, lit links.
    if (lit > 0.1) {
      const E = mesh.edges.length;
      for (let k = 0; k < 28; k += 1) {
        const run = (still ? 0.37 : t * 0.5) + k * 0.61;
        const n = (k * 37 + Math.floor(run) * 11) % E;
        if (!(lit > mesh.lightAt[n])) continue;
        if (mesh.failing.has(n) && p > 0.16 && p < 0.36) continue;
        const [i, j] = mesh.edges[n];
        const fr = run % 1;
        const w = [lerp(pts[i][0], pts[j][0], fr), lerp(pts[i][1], pts[j][1], fr), lerp(pts[i][2], pts[j][2], fr)];
        const c = toCam(v, w);
        if (c[2] < NEAR) continue;
        const [x, y] = toScreen(v, c);
        ctx.globalAlpha = fog(c[2]) * meshFade * hush;
        ctx.fillStyle = colors.accent;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, 26 / c[2]), 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // 2. The stage: a floor grid, then the figure and the rack, far faces first.
  const stage = clamp((p - 0.5) / 0.15);
  if (stage > 0) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = colors.line;
    for (let x = -10; x <= 10; x += 1) {
      const s = segment(v, [x, FLOOR_Y, STAGE_Z - 10], [x, FLOOR_Y, STAGE_Z + 7]);
      if (s) { ctx.globalAlpha = stage * 0.7 * (1 - Math.abs(x) / 11); ctx.beginPath(); ctx.moveTo(s.a[0], s.a[1]); ctx.lineTo(s.b[0], s.b[1]); ctx.stroke(); }
    }
    for (let z = STAGE_Z - 10; z <= STAGE_Z + 7; z += 1) {
      const s = segment(v, [-10, FLOOR_Y, z], [10, FLOOR_Y, z]);
      if (s) { ctx.globalAlpha = stage * 0.7 * fog(s.z); ctx.beginPath(); ctx.moveTo(s.a[0], s.a[1]); ctx.lineTo(s.b[0], s.b[1]); ctx.stroke(); }
    }

    const sway = still ? 0 : Math.sin(t * 0.8) * 0.05;
    const place = (w, turn) => { const r = rotY(w, turn); return [r[0], r[1] + FLOOR_Y, r[2] + STAGE_Z]; };
    const faces = [];
    FIGURE.flat().forEach((q) => faces.push({ ...q, pts: q.pts.map((w) => place(w, -0.25 + sway)) }));
    RACK.flat().forEach((q) => faces.push({ ...q, pts: q.pts.map((w) => place(w, -0.25)) }));
    const drawn = faces.map((q) => {
      const cs = q.pts.map((w) => toCam(v, w));
      if (cs.some((c) => c[2] < NEAR)) return null;
      const ss = cs.map((c) => toScreen(v, c));
      const area = ss.reduce((acc, a, i) => { const b = ss[(i + 1) % ss.length]; return acc + (a[0] * b[1] - b[0] * a[1]); }, 0);
      if (area > 0) return null; // facing away
      return { q, ss, z: cs.reduce((acc, c) => acc + c[2], 0) / cs.length };
    }).filter(Boolean).sort((a, b) => b.z - a.z);
    drawn.forEach(({ q, ss }) => {
      ctx.globalAlpha = stage;
      ctx.fillStyle = q.kind === 'rack' ? colors.surface2 : colors.surface;
      ctx.strokeStyle = q.kind === 'head' || q.kind === 'torso' ? colors.text : colors.muted;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ss.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
    // Rack lights: on each unit's front, blinking out of step.
    RACK.forEach((unit, n) => {
      const frontFace = unit.find((q) => q.front);
      for (let led = 0; led < 3; led += 1) {
        const [a, b, , d] = frontFace.pts;
        const at = [lerp(a[0], b[0], 0.18 + led * 0.12), lerp(a[1], d[1], 0.5), a[2] + 0.01];
        const c = toCam(v, place(at, -0.25));
        if (c[2] < NEAR) continue;
        const [x, y] = toScreen(v, c);
        const on = still || Math.sin(t * (2 + n * 0.7 + led) + n * 1.7 + led) > -0.2;
        ctx.globalAlpha = stage * (on ? 1 : 0.25);
        ctx.fillStyle = led === 0 ? colors.ok : colors.accent;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1.2, 9 / c[2]), 0, Math.PI * 2); ctx.fill();
      }
    });
  }
  ctx.globalAlpha = 1;
}
