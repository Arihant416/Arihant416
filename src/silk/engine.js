// Silk cloth: Verlet simulation + a small WebGL1 renderer. No dependencies.
//
// Motion Prompt #122 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#122
// Follow-through: every vertex is a spring around its resting place with #122's flag spring,
// a'' = -121 a - 5.5 a' (natural frequency 11 rad/s, settles in about 1.1 s), pushed by the
// acceleration of whatever carries it (the rail, the curtain as it shrinks into the banner).
// Lower rows swing more, scaled like #122's tail segments: 0.55 at the rail to 0.55 + 0.16 * 7
// at the hem. Distance constraints keep it behaving like one piece of fabric.
//
// Coordinates are document CSS pixels throughout; the canvas is a window onto the document
// (setView), so docking the canvas into the hero after the curtain lifts moves no state.

const SPRING = 121;   // #122: a'' = -121 a ...
const DAMPING = 5.5;  // ... - 5.5 a'
const TAIL_FROM = 0.55;
const TAIL_TO = 0.55 + 0.16 * 7;
const CARRY = 0.14;   // how strongly the cloth lags what carries it (1 = free inertia)
const ITERATIONS = 4;
const HOVER_RADIUS = 120; // prototype numbers for the pointer brushing the silk
const HOVER_GAIN = 0.32;
const PLEATS = 4;
const BUCKLE = 0.08;  // px of bulge per px of squeeze, per step
const HOVER_MAX = 24; // px per frame: a flick brushes the silk, it does not throw it
const clampV = (v) => Math.max(-HOVER_MAX, Math.min(HOVER_MAX, v));
export const RAIL_EXT = 14;
export const RAIL_DROP = 4; // the rod sits inside the pocket, 4 px below the top edge

// Shared with tools/assets/silk-hero/make_silk_assets.py (the still is this, at rest).
const FOLD = { amp: 5.0, count: 3.0, phase: 0.15, soften: 0.55, roll: 3.0, reach: 14.0 };
const SHADE = { kd: 1.35, ks: 0.5, shine: 36.0, pocket: 16.0, stitch: 19.0 };

const f = (n) => n.toFixed(4);

const CLOTH_VS = `
attribute vec3 a_pos;
attribute vec3 a_nrm;
attribute vec2 a_uv;
uniform vec4 u_view;
varying vec2 v_uv;
varying vec3 v_nrm;
void main() {
  vec2 p = (a_pos.xy - u_view.xy) / u_view.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  v_uv = a_uv;
  v_nrm = a_nrm;
}`;

const CLOTH_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_design;
uniform sampler2D u_weave;
uniform vec4 u_dmap;
uniform vec2 u_size;
uniform vec2 u_weaveOrigin;
uniform vec3 u_dye;
uniform vec3 u_ink;
uniform vec3 u_light;
uniform float u_fold;
uniform float u_trim;
uniform float u_dalpha;
uniform float u_sheen;
varying vec2 v_uv;
varying vec3 v_nrm;
const float TAU = 6.2831853;
float hl(float b, float s) { return s <= 0.5 ? 2.0 * b * s : 1.0 - 2.0 * (1.0 - b) * (1.0 - s); }
vec3 hl3(vec3 b, float s) { return vec3(hl(b.r, s), hl(b.g, s), hl(b.b, s)); }
void main() {
  vec2 px = v_uv * u_size;
  float w = texture2D(u_weave, (px + u_weaveOrigin) / 128.0).r;
  vec3 col = hl3(u_dye, w);

  vec2 d = v_uv * u_dmap.xy + u_dmap.zw;
  float inside = step(0.0, d.x) * step(d.x, 1.0) * step(0.0, d.y) * step(d.y, 1.0);
  float ta = texture2D(u_design, clamp(d, 0.0, 1.0)).a * inside * u_dalpha;
  col = mix(col, u_ink, ta);

  float u = v_uv.x;
  float v = v_uv.y;
  float a1 = TAU * (${f(FOLD.count)} * u + ${f(FOLD.phase)});
  float a2 = TAU * (${f(2.1 * FOLD.count)} * u + 0.3);
  float env = 1.0 - ${f(FOLD.soften)} * v;
  float dzdu = ${f(FOLD.amp)} * env * TAU * (${f(FOLD.count)} * cos(a1) + ${f(0.35 * 2.1 * FOLD.count)} * cos(a2));
  float dzdv = -${f(FOLD.amp * FOLD.soften)} * (sin(a1) + 0.35 * sin(a2));
  float edge = ${f(FOLD.roll / FOLD.reach)} * (exp(-px.x / ${f(FOLD.reach)}) - exp(-(u_size.x - px.x) / ${f(FOLD.reach)}));
  vec2 g = vec2(dzdu / u_size.x + edge, dzdv / u_size.y) * u_fold;
  vec3 n = normalize(normalize(v_nrm) + vec3(-g, 0.0));

  float diff = dot(n, u_light) - u_light.z;
  vec3 h = normalize(u_light + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, h), 0.0), ${f(SHADE.shine)}) - pow(h.z, ${f(SHADE.shine)});
  // Embroidered thread is matte: no sheen on the lettering.
  float s = 0.5 + 0.5 * u_sheen * (${f(SHADE.kd)} * diff + ${f(SHADE.ks)} * spec * (1.0 - ta));
  float pocket = 1.0 - step(${f(SHADE.pocket)}, px.y);
  float stitch = (1.0 - smoothstep(0.35, 1.0, abs(px.y - ${f(SHADE.stitch)})))
    * step(mod(px.x, 8.0), 4.8) * step(6.0, px.x) * step(px.x, u_size.x - 6.0);
  float hem = step(u_size.y - 10.0, px.y);
  s += u_trim * (0.16 * stitch - 0.06 * pocket - 0.05 * hem);
  gl_FragColor = vec4(hl3(col, clamp(s, 0.0, 1.0)), 1.0);
}`;

const SHADOW_VS = `
attribute vec3 a_pos;
attribute vec2 a_uv;
uniform vec4 u_view;
uniform vec2 u_off;
uniform vec3 u_spread;
varying vec2 v_uv;
void main() {
  // The cloth touches the wall at the rail and stands off it toward the hem.
  vec2 q = a_pos.xy + u_off * (0.35 + 0.65 * a_uv.y) + (a_pos.xy - u_spread.xy) * u_spread.z;
  vec2 p = (q - u_view.xy) / u_view.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  v_uv = a_uv;
}`;

const SHADOW_FS = `
precision mediump float;
uniform vec4 u_color;
uniform vec2 u_size;
uniform float u_feather;
varying vec2 v_uv;
void main() {
  vec2 px = v_uv * u_size;
  float e = min(min(px.x, u_size.x - px.x), min(px.y, u_size.y - px.y));
  float a = u_color.a * smoothstep(0.0, u_feather, e);
  gl_FragColor = vec4(u_color.rgb * a, a);
}`;

const RAIL_VS = `
attribute vec2 a_pos;
attribute vec3 a_loc;
uniform vec4 u_view;
varying vec3 v_loc;
void main() {
  vec2 p = (a_pos - u_view.xy) / u_view.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  v_loc = a_loc;
}`;

const RAIL_FS = `
precision mediump float;
uniform vec3 u_lo;
uniform vec3 u_mid;
uniform vec3 u_hi;
uniform vec4 u_shadow;
uniform float u_side;
varying vec3 v_loc;
void main() {
  float kind = v_loc.z;
  if (kind < 0.5) {
    float t = v_loc.y;
    float a = 1.0 - smoothstep(0.7, 1.0, abs(t));
    float k = clamp(0.5 - 0.5 * t, 0.0, 1.0);
    vec3 c = mix(u_lo, u_mid, smoothstep(0.05, 0.55, k));
    c = mix(c, u_hi, smoothstep(0.55, 0.72, k) * (1.0 - smoothstep(0.8, 0.98, k)));
    gl_FragColor = vec4(c * a, a);
  } else if (kind < 1.5) {
    float r = length(v_loc.xy);
    float a = 1.0 - smoothstep(0.8, 1.0, r);
    float glint = 1.0 - smoothstep(0.0, 0.62, length(v_loc.xy - vec2(0.32 * u_side, -0.38)));
    vec3 c = mix(u_mid, u_lo, smoothstep(0.35, 1.0, r));
    c = mix(c, u_hi, glint);
    gl_FragColor = vec4(c * a, a);
  } else {
    float a = u_shadow.a * (1.0 - smoothstep(0.0, 1.0, abs(v_loc.y))) * (1.0 - smoothstep(0.55, 1.0, abs(v_loc.x)));
    gl_FragColor = vec4(u_shadow.rgb * a, a);
  }
}`;

function compile(gl, vs, fs) {
  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(`silk shader: ${gl.getShaderInfoLog(shader)}`);
    }
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`silk program: ${gl.getProgramInfoLog(program)}`);
  }
  const loc = {};
  const attribs = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
  for (let i = 0; i < attribs; i += 1) {
    const { name } = gl.getActiveAttrib(program, i);
    loc[name] = gl.getAttribLocation(program, name);
  }
  const uniforms = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < uniforms; i += 1) {
    const { name } = gl.getActiveUniform(program, i);
    loc[name] = gl.getUniformLocation(program, name);
  }
  return { program, loc };
}

export function createSilk(canvas, { cols, rows }) {
  let gl;
  try {
    gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
  } catch {
    gl = null;
  }
  if (!gl) return null;

  let cloth;
  let shadow;
  let rail;
  try {
    cloth = compile(gl, CLOTH_VS, CLOTH_FS);
    shadow = compile(gl, SHADOW_VS, SHADOW_FS);
    rail = compile(gl, RAIL_VS, RAIL_FS);
  } catch (error) {
    if (import.meta.env.DEV) console.warn(error);
    return null;
  }

  // --- simulation state --------------------------------------------------------------
  let n = 0;
  let restX; let restY; let restZ; // current rest pose
  let rp1X; let rp1Y; let rp1Z;    // rest pose one and two frames ago (carry acceleration)
  let rp2X; let rp2Y; let rp2Z;
  let dx; let dy; let dz;          // displacement from rest
  let pdx; let pdy; let pdz;       // previous displacement
  let px; let py; let pz;          // absolute positions
  let gain;                        // per-row carry (follow-through tail scaling)
  let links;                       // [a, b, horizontal?]
  let vbo; let uvbo; let ibo; let indexCount;
  let verts;                       // interleaved pos + normal for upload
  let fresh = true;

  const railVbo = gl.createBuffer();
  const railData = new Float32Array(4 * 6 * 5);
  const designTex = gl.createTexture();
  const weaveTex = gl.createTexture();

  const initTexture = (tex, repeat) => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 0]));
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  };
  initTexture(designTex, false);
  initTexture(weaveTex, true);

  function grid(c, r) {
    cols = c;
    rows = r;
    n = cols * rows;
    const make = () => new Float32Array(n);
    [restX, restY, restZ, rp1X, rp1Y, rp1Z, rp2X, rp2Y, rp2Z] = Array.from({ length: 9 }, make);
    [dx, dy, dz, pdx, pdy, pdz, px, py, pz] = Array.from({ length: 9 }, make);
    gain = new Float32Array(rows);
    for (let j = 0; j < rows; j += 1) gain[j] = CARRY * (TAIL_FROM + (TAIL_TO - TAIL_FROM) * (j / (rows - 1)));
    links = [];
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const k = j * cols + i;
        if (i < cols - 1) links.push(k, k + 1, 1);
        if (j < rows - 1) links.push(k, k + cols, 0);
      }
    }
    links = Int32Array.from(links);
    verts = new Float32Array(n * 6);
    const uvs = new Float32Array(n * 2);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const k = j * cols + i;
        uvs[k * 2] = i / (cols - 1);
        uvs[k * 2 + 1] = j / (rows - 1);
      }
    }
    const idx = new Uint16Array((cols - 1) * (rows - 1) * 6);
    let o = 0;
    for (let j = 0; j < rows - 1; j += 1) {
      for (let i = 0; i < cols - 1; i += 1) {
        const a = j * cols + i;
        const b = a + 1;
        const c2 = a + cols + 1;
        const d = a + cols;
        idx.set([a, b, c2, a, c2, d], o);
        o += 6;
      }
    }
    indexCount = idx.length;
    if (!vbo) {
      vbo = gl.createBuffer();
      uvbo = gl.createBuffer();
      ibo = gl.createBuffer();
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvbo);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    fresh = true;
  }
  grid(cols, rows);

  // --- public, mutable each frame --------------------------------------------------------
  const pose = { x0: 0, top: 0, w: 1, h: 1, tilt: 0, pleat: 0, billow: 0, wobble: 0 };
  const look = {
    fold: 1,
    trim: 1,
    designAlpha: 1,
    design: { x: 0, y: 0, w: 1, h: 1 },
    weaveOrigin: [0, 0],
    shadow: { alpha: 1, dx: -14, dy: 22, spread: 0.02, feather: 18 },
    rail: true,
  };
  const palette = {
    dye: [0.49, 0.16, 0.2],
    ink: [0.97, 0.93, 0.88],
    light: [0.55, -0.45, 0.7],
    shadow: [0.36, 0.19, 0.12, 0.22],
    brass: [[0.42, 0.3, 0.13], [0.78, 0.62, 0.34], [0.96, 0.88, 0.66]],
    side: 1,
    sheen: 1,
  };
  const hover = { x: 0, y: 0, vx: 0, vy: 0, in: false };
  const grab = { index: -1, x: 0, y: 0, z: 14 };
  const view = { x: 0, y: 0, w: 1, h: 1, dpr: 1 };

  function computeRest() {
    const wob = pose.wobble;
    const W = pose.w * (1 + wob);
    const H = pose.h * (1 - wob);
    const cx = pose.x0 + pose.w / 2;
    const sin = Math.sin(pose.tilt);
    const cos = Math.cos(pose.tilt);
    for (let j = 0; j < rows; j += 1) {
      const t = j / (rows - 1);
      const down = t * H;
      for (let i = 0; i < cols; i += 1) {
        const s = i / (cols - 1);
        const k = j * cols + i;
        restX[k] = cx + (s - 0.5) * W + sin * down;
        restY[k] = pose.top + cos * down;
        restZ[k] = pose.pleat * Math.sin(Math.PI * 2 * PLEATS * s) * (0.35 + 0.65 * t)
          + pose.billow * Math.sin(Math.PI * s) * t * t;
      }
    }
    return { lh: W / (cols - 1), lv: H / (rows - 1) };
  }

  function step(dt) {
    const { lh, lv } = computeRest();
    if (fresh) {
      rp1X.set(restX); rp1Y.set(restY); rp1Z.set(restZ);
      rp2X.set(restX); rp2Y.set(restY); rp2Z.set(restZ);
      dx.fill(0); dy.fill(0); dz.fill(0); pdx.fill(0); pdy.fill(0); pdz.fill(0);
      fresh = false;
    }
    const k = SPRING * dt * dt;
    const keep = Math.max(0, 1 - DAMPING * dt);
    const hv = hover.in && grab.index < 0;
    for (let j = 0; j < rows; j += 1) {
      const g = gain[j];
      for (let i = 0; i < cols; i += 1) {
        const q = j * cols + i;
        if (j === 0) {
          dx[q] = 0; dy[q] = 0; dz[q] = 0; pdx[q] = 0; pdy[q] = 0; pdz[q] = 0;
          continue;
        }
        // Verlet on the displacement: spring + damping + the carrier's acceleration.
        let nx = dx[q] + (dx[q] - pdx[q]) * keep - k * dx[q] - g * (restX[q] - 2 * rp1X[q] + rp2X[q]);
        let ny = dy[q] + (dy[q] - pdy[q]) * keep - k * dy[q] - g * (restY[q] - 2 * rp1Y[q] + rp2Y[q]);
        const nz = dz[q] + (dz[q] - pdz[q]) * keep - k * dz[q] - g * (restZ[q] - 2 * rp1Z[q] + rp2Z[q]);
        if (hv) {
          const ex = restX[q] + dx[q] - hover.x;
          const ey = restY[q] + dy[q] - hover.y;
          const dist = Math.hypot(ex, ey);
          if (dist < HOVER_RADIUS) {
            const fall = 1 - dist / HOVER_RADIUS;
            nx += clampV(hover.vx) * fall * HOVER_GAIN;
            ny += clampV(hover.vy) * fall * HOVER_GAIN;
          }
        }
        pdx[q] = dx[q]; pdy[q] = dy[q]; pdz[q] = dz[q];
        dx[q] = nx; dy[q] = ny; dz[q] = nz;
      }
    }
    hover.vx *= 0.6;
    hover.vy *= 0.6;
    rp2X.set(rp1X); rp2Y.set(rp1Y); rp2Z.set(rp1Z);
    rp1X.set(restX); rp1Y.set(restY); rp1Z.set(restZ);

    for (let q = 0; q < n; q += 1) {
      px[q] = restX[q] + dx[q];
      py[q] = restY[q] + dy[q];
      pz[q] = restZ[q] + dz[q];
    }
    const gi = grab.index;
    if (gi >= 0) {
      // A pinch, not a pin: neighbours within four cells follow part of the pull (Gaussian
      // weights), so the silk bends in a soft curve instead of creasing over itself.
      const gc = gi % cols;
      const gr = (gi - gc) / cols;
      const ox = grab.x - restX[gi];
      const oy = grab.y - restY[gi];
      for (let j = Math.max(1, gr - 4); j <= Math.min(rows - 1, gr + 4); j += 1) {
        for (let i = Math.max(0, gc - 4); i <= Math.min(cols - 1, gc + 4); i += 1) {
          const q = j * cols + i;
          if (q === gi) continue;
          // Wide enough that neighbouring columns never cross (no mirrored print).
          const w = Math.exp(-((i - gc) ** 2 + (j - gr) ** 2) / 8);
          px[q] += (restX[q] + ox * w - px[q]) * 0.5;
          py[q] += (restY[q] + oy * w - py[q]) * 0.5;
          pz[q] += (restZ[q] + grab.z * w - pz[q]) * 0.5;
        }
      }
    }
    for (let it = 0; it < ITERATIONS; it += 1) {
      if (gi >= 0) { px[gi] = grab.x; py[gi] = grab.y; pz[gi] = grab.z; }
      for (let l = 0; l < links.length; l += 3) {
        const a = links[l];
        const b = links[l + 1];
        const len = links[l + 2] ? lh : lv;
        const ex = px[b] - px[a];
        const ey = py[b] - py[a];
        const ez = pz[b] - pz[a];
        const dist = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
        const fa = a < cols || a === gi ? 0 : 1;
        const fb = b < cols || b === gi ? 0 : 1;
        const sum = fa + fb;
        if (!sum) continue;
        // Fabric barely resists a squeeze: between the floor and full length it buckles
        // toward you instead. Below the floor (45 % across, 85 % down) it resists, so
        // columns never cross (no mirrored print) and the hem never rides up into the rod.
        const floor = len * (links[l + 2] ? 0.45 : 0.85);
        let goal = len;
        if (dist < len) {
          if (dist >= floor) {
            if (it === ITERATIONS - 1) {
              const buckle = (len - dist) * BUCKLE;
              if (fa) pz[a] += buckle;
              if (fb) pz[b] += buckle;
            }
            continue;
          }
          goal = floor;
        }
        const diff = (dist - goal) / dist / sum;
        if (fa) { px[a] += ex * diff; py[a] += ey * diff; pz[a] += ez * diff; }
        if (fb) { px[b] -= ex * diff; py[b] -= ey * diff; pz[b] -= ez * diff; }
      }
    }
    if (gi >= 0) { px[gi] = grab.x; py[gi] = grab.y; pz[gi] = grab.z; }
    let motion = 0;
    for (let q = cols; q < n; q += 1) {
      dx[q] = px[q] - restX[q];
      dy[q] = py[q] - restY[q];
      dz[q] = pz[q] - restZ[q];
      motion = Math.max(motion, Math.abs(dx[q] - pdx[q]) + Math.abs(dy[q] - pdy[q]) + Math.abs(dz[q] - pdz[q]),
        (Math.abs(dx[q]) + Math.abs(dy[q]) + Math.abs(dz[q])) * 0.05);
    }
    return motion;
  }

  function upload() {
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const q = j * cols + i;
        const l = j * cols + Math.max(0, i - 1);
        const r = j * cols + Math.min(cols - 1, i + 1);
        const u = Math.max(0, j - 1) * cols + i;
        const d = Math.min(rows - 1, j + 1) * cols + i;
        const ax = px[r] - px[l]; const ay = py[r] - py[l]; const az = pz[r] - pz[l];
        const bx = px[d] - px[u]; const by = py[d] - py[u]; const bz = pz[d] - pz[u];
        let nx = ay * bz - az * by;
        let ny = az * bx - ax * bz;
        let nz = ax * by - ay * bx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const o = q * 6;
        verts[o] = px[q]; verts[o + 1] = py[q]; verts[o + 2] = pz[q];
        verts[o + 3] = nx; verts[o + 4] = ny; verts[o + 5] = nz;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts);
  }

  function quad(o, x0, y0, x1, y1, kind) {
    const v = [
      [x0, y0, -1, -1], [x1, y0, 1, -1], [x1, y1, 1, 1],
      [x0, y0, -1, -1], [x1, y1, 1, 1], [x0, y1, -1, 1],
    ];
    v.forEach(([x, y, lx, ly], i) => railData.set([x, y, lx, ly, kind], o + i * 5));
    return o + 30;
  }

  function drawRail() {
    const y = pose.top + RAIL_DROP;
    const xa = restX[0] - RAIL_EXT;
    const xb = restX[cols - 1] + RAIL_EXT;
    const r = 3;
    const fr = 6.5;
    let o = 0;
    const s = look.shadow;
    o = quad(o, xa + s.dx * 0.25 - 6, y + 2 + s.dy * 0.15 - 6, xb + s.dx * 0.25 + 6, y + 2 + s.dy * 0.15 + 6, 2);
    o = quad(o, xa, y - r, xb, y + r, 0);
    o = quad(o, xa - fr, y - fr, xa + fr, y + fr, 1);
    quad(o, xb - fr, y - fr, xb + fr, y + fr, 1);
    const { program, loc } = rail;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, railVbo);
    gl.bufferData(gl.ARRAY_BUFFER, railData, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc.a_pos);
    gl.vertexAttribPointer(loc.a_pos, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(loc.a_loc);
    gl.vertexAttribPointer(loc.a_loc, 3, gl.FLOAT, false, 20, 8);
    gl.uniform4f(loc.u_view, view.x, view.y, view.w, view.h);
    gl.uniform3fv(loc.u_lo, palette.brass[0]);
    gl.uniform3fv(loc.u_mid, palette.brass[1]);
    gl.uniform3fv(loc.u_hi, palette.brass[2]);
    const sh = palette.shadow;
    gl.uniform4f(loc.u_shadow, sh[0], sh[1], sh[2], sh[3] * look.shadow.alpha * 1.4);
    gl.uniform1f(loc.u_side, palette.side);
    gl.drawArrays(gl.TRIANGLES, 0, 24);
    gl.disableVertexAttribArray(loc.a_pos);
    gl.disableVertexAttribArray(loc.a_loc);
  }

  function draw() {
    upload();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const W = pose.w * (1 + pose.wobble);
    const H = pose.h * (1 - pose.wobble);

    // 1. Soft shadow on the wall.
    if (look.shadow.alpha > 0.001) {
      const { program, loc } = shadow;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.enableVertexAttribArray(loc.a_pos);
      gl.vertexAttribPointer(loc.a_pos, 3, gl.FLOAT, false, 24, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, uvbo);
      gl.enableVertexAttribArray(loc.a_uv);
      gl.vertexAttribPointer(loc.a_uv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.uniform4f(loc.u_view, view.x, view.y, view.w, view.h);
      const s = look.shadow;
      gl.uniform2f(loc.u_off, s.dx, s.dy);
      gl.uniform3f(loc.u_spread, pose.x0 + pose.w / 2, pose.top + pose.h / 2, s.spread);
      const sh = palette.shadow;
      gl.uniform4f(loc.u_color, sh[0], sh[1], sh[2], sh[3] * s.alpha);
      gl.uniform2f(loc.u_size, W * (1 + s.spread), H * (1 + s.spread));
      gl.uniform1f(loc.u_feather, s.feather);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      gl.disableVertexAttribArray(loc.a_pos);
      gl.disableVertexAttribArray(loc.a_uv);
    }

    // 2. The rod, behind the cloth: it shows only past the selvedges, as through a pocket.
    if (look.rail) drawRail();

    // 3. The silk.
    const { program, loc } = cloth;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(loc.a_pos);
    gl.vertexAttribPointer(loc.a_pos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(loc.a_nrm);
    gl.vertexAttribPointer(loc.a_nrm, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvbo);
    gl.enableVertexAttribArray(loc.a_uv);
    gl.vertexAttribPointer(loc.a_uv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.uniform4f(loc.u_view, view.x, view.y, view.w, view.h);
    const dsg = look.design;
    // material uv -> design uv, through the cloth's resting rectangle (the print moves with it)
    gl.uniform4f(loc.u_dmap, W / dsg.w, H / dsg.h, (pose.x0 + pose.w / 2 - W / 2 - dsg.x) / dsg.w, (pose.top - dsg.y) / dsg.h);
    gl.uniform2f(loc.u_size, W, H);
    gl.uniform2f(loc.u_weaveOrigin, look.weaveOrigin[0], look.weaveOrigin[1]);
    gl.uniform3fv(loc.u_dye, palette.dye);
    gl.uniform3fv(loc.u_ink, palette.ink);
    gl.uniform3fv(loc.u_light, palette.light);
    gl.uniform1f(loc.u_fold, look.fold);
    gl.uniform1f(loc.u_trim, look.trim);
    gl.uniform1f(loc.u_dalpha, look.designAlpha);
    gl.uniform1f(loc.u_sheen, palette.sheen);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, designTex);
    gl.uniform1i(loc.u_design, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, weaveTex);
    gl.uniform1i(loc.u_weave, 1);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(loc.a_pos);
    gl.disableVertexAttribArray(loc.a_nrm);
    gl.disableVertexAttribArray(loc.a_uv);
  }

  return {
    pose,
    look,
    palette,
    hover,
    grab,
    get cols() { return cols; },
    get rows() { return rows; },
    regrid(c, r) { if (c !== cols || r !== rows) grid(c, r); },
    // Forget motion history (after a resize or a jump), so nothing is flung.
    settle() { fresh = true; },
    // Move the coordinate origin (viewport → slot-local when docking) without disturbing
    // the motion: the rest history moves with it, so the carry term sees no jump.
    shift(ox, oy) {
      for (let q = 0; q < n; q += 1) {
        rp1X[q] += ox; rp2X[q] += ox;
        rp1Y[q] += oy; rp2Y[q] += oy;
      }
      hover.x += ox;
      hover.y += oy;
    },
    setView(x, y, w, h, dpr) {
      view.x = x; view.y = y; view.w = w; view.h = h; view.dpr = dpr;
      const bw = Math.max(1, Math.round(w * dpr));
      const bh = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
    },
    setDesign(source) {
      gl.bindTexture(gl.TEXTURE_2D, designTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    },
    setWeave(img) {
      gl.bindTexture(gl.TEXTURE_2D, weaveTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    },
    // Nearest free vertex to a document point, or -1.
    pick(x, y, radius) {
      let best = -1;
      let bd = radius;
      for (let q = cols; q < n; q += 1) {
        const d = Math.hypot(px[q] - x, py[q] - y);
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    },
    restOf(q) { return [restX[q], restY[q]]; },
    contains(x, y) {
      // Cheap hit test against the deformed outline's bounding box.
      let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
      for (let q = 0; q < n; q += 1) {
        if (px[q] < x0) x0 = px[q];
        if (px[q] > x1) x1 = px[q];
        if (py[q] < y0) y0 = py[q];
        if (py[q] > y1) y1 = py[q];
      }
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    },
    step,
    draw,
    lost: () => gl.isContextLost(),
    destroy() {
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    },
  };
}
