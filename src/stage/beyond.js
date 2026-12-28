// The sets for Beyond work: the same cast, off duty. Loaded with that route only.
// (How a scene is written: see scenes.js.)
import { M, N, ST, TAU, UP, away, clamp, hash, light, mix, qmul, ramp, rnd, rot, smooth, turn } from './cast.js';

const PINK = '#FFB0C4', COBALT = '#2443C6', AMBER = '#FFC04A', CREAM = '#FFF9EC', RED = '#C42745';
const X = [1, 0, 0], Z = [0, 0, 1];
const spin = (d, k, q) => { d[k + 4] = q[0]; d[k + 5] = q[1]; d[k + 6] = q[2]; d[k + 7] = q[3]; };
const paint = (d, k, c, e) => { d[k + 12] = c[0]; d[k + 13] = c[1]; d[k + 14] = c[2]; d[k + 15] = e; };

export const scenes = {
  // ---- the cinema ----------------------------------------------------------------------------------
  // Sixty seats of four blocks each. One is taken.
  cinema: {
    cam: { el: 0.24, az: 0.2, fov: 0.6 }, camTall: { el: 0.26, az: 0.12, fov: 0.6 }, sun: [0.15, 0.95, -1], hover: 0, idle: true,
    plan: (tall) => (tall ? { rows: 6, seats: 10, w: 8.6, h: 4.84, up: 1.3 } : { rows: 6, seats: 10, w: 9.6, h: 5.4, up: 1.55 }),
    make(tall) {
      const { rows, seats } = this.plan(tall), a = [], ex = [], px = 0.94, pz = 1.12, rise = 0.27;
      for (let r = 0; r < rows; r++) {
        const z = r * pz, y = r * rise;
        for (let s = 0; s < seats; s++) {
          const x = (s - (seats - 1) / 2) * px, lean = turn(X, 0.16);
          a.push({ p: [x, y + 0.72, z + 0.3], q: lean, h: [0.36, 0.42, 0.08], r: 0.08, c: RED, g: 0.35 }, { p: [x, y + 0.36, z - 0.02], h: [0.34, 0.09, 0.3], r: 0.06, c: RED, g: 0.35 },
            { p: [x - 0.42, y + 0.42, z], h: [0.045, 0.2, 0.28], r: 0.03, c: '#3A1430', g: 0.5 }, { p: [x + 0.42, y + 0.42, z], h: [0.045, 0.2, 0.28], r: 0.03, c: '#3A1430', g: 0.5 });
        }
        ex.push({ p: [0, y - 0.02 - rise / 2, z + 0.06], h: [(seats * px) / 2 + 0.25, rise / 2 + 0.05, pz / 2], r: 0.03, c: '#2A1238', g: 0.2, v: 0 });
      }
      const r = 3, x = 4 - (seats - 1) / 2;
      this.me = ex.length;
      ex.push({ p: [x * px, r * rise + 1.16, r * pz + 0.02], h: [0.21, 0.32, 0.18], r: 0.12, c: PINK, g: 0.5, e: 0.3 });
      return a.concat(ex);
    },
    tags(tall) { const { w, h, up } = this.plan(tall); return { screen: { o: [-w / 2, up + h, -3.4], u: X, v: [0, -1, 0], width: w, ay: 0 } }; },
    more(tall) { const { w, h, up } = this.plan(tall); return [[-w / 2, up + h, -3.4], [w / 2, up + h, -3.4]]; },
    act(o, t, x) { // the one in the good seat laughs now and then
      const k = (N + this.me) * ST, u = (t % 5.2) / 5.2, j = u < 0.16 ? Math.abs(Math.sin((u / 0.16) * Math.PI * 3)) * 0.07 : 0;
      x.d[k + 1] = x.d0[k + 1] + j;
      spin(x.d, k, turn(Z, Math.sin(t * 0.7) * 0.05));
      return true;
    },
  },

  // ---- still in rotation: four posters on a turntable ------------------------------------------------
  // The table is a record, 240 blocks in eight grooves.
  table: {
    cam: { el: 0.3, az: 0 }, camTall: { el: 0.32, az: 0 }, sun: [-0.6, 1, 0.75], hover: 0, idle: true, R: 2.75, H: 3.5,
    make() {
      const a = [], ex = [], n = [10, 16, 21, 27, 33, 39, 44, 50];
      this.own = [];
      n.forEach((k, g) => { const r = 0.72 + g * 0.5; for (let i = 0; i < k; i++) { const t = ((i + (g % 2) / 2) / k) * TAU, w = (Math.PI * r) / k - 0.02; this.own.push([r, t]); a.push({ p: [Math.sin(t) * r, 0.17, Math.cos(t) * r], q: turn(UP, t), h: [w, g === 0 ? 0.24 : 0.15, 0.225], r: 0.06, g: 0.8, c: g === 0 ? AMBER : g % 3 === 1 ? '#3A1464' : g % 3 === 2 ? '#4B1C7E' : '#2C0F4F' }); } });
      this.to ??= 0; this.at = this.to;
      for (let i = 0; i < 4; i++) ex.push({ p: [0, 2, 0], h: [this.H * 0.356 + 0.07, this.H / 2 + 0.07, 0.045], r: 0.04, c: CREAM, g: 0.4, v: 0 });
      return a.concat(ex);
    },
    more: () => [[-4.6, 0, 0], [4.6, 0, 0], [0, 4.1, 2.8], [0, 0, 4.7]],
    place(i) { // where a poster stands: middle, across, out
      const b = this.at + (i * TAU) / 4, a = b - 0.62 * Math.sin(b), s = Math.sin(a), c = Math.cos(a); // the ones at the side turn a little towards you
      return { a, p: [Math.sin(b) * this.R, this.H / 2 + 0.4, Math.cos(b) * this.R], u: [c, 0, -s], n: [s, 0, c] };
    },
    act(o, t, x) {
      const near = this.to + TAU * Math.round((this.at - this.to) / TAU);
      this.at += (near - this.at) * (1 - Math.exp(-x.dt * 3.4));
      const sway = x.calm ? 0 : Math.sin(t * 0.5) * 0.1;
      this.now = this.at + sway;
      this.own.forEach(([r, a], i) => { const k = i * ST, b = a + this.now; x.d[k] = Math.sin(b) * r; x.d[k + 2] = Math.cos(b) * r; spin(x.d, k, turn(UP, b)); });
      const was = this.at;
      this.at = this.now;
      for (let i = 0; i < 4; i++) { const k = (N + i) * ST, w = this.place(i); x.d[k] = w.p[0]; x.d[k + 1] = w.p[1]; x.d[k + 2] = w.p[2]; spin(x.d, k, turn(UP, w.a)); }
      this.tagsNow = this.tags();
      this.at = was;
      return true;
    },
    tags() {
      const o = {}, w = this.H * 0.7115;
      for (let i = 0; i < 4; i++) { const { p, u, n } = this.place(i); o[`p${i}`] = { o: [p[0] - (u[0] * w) / 2 + n[0] * 0.05, p[1] + this.H / 2, p[2] - (u[2] * w) / 2 + n[2] * 0.05], u, v: [0, -1, 0], width: w, ay: 0, face: true }; }
      return o;
    },
    live(x, tags) { return this.tagsNow || tags; },
    tell(m) { if (m.show !== undefined) { const d = (((-m.show * TAU) / 4 - this.to) % TAU + TAU * 1.5) % TAU - Math.PI; this.to += d; } },
  },

  // ---- the wider shelf: one board a title, on shelves of small blocks -------------------------------------
  shelf: {
    cam: { el: 0.07, az: -0.2 }, camTall: { el: 0.05, az: -0.12 }, sun: [-0.45, 0.9, 1], hover: 0, titles: 33,
    grid: () => ({ cols: 11, rows: 3, each: 69 }),
    window: (tall) => (tall ? [[-2.05, 0.05, 0], [2.05, 5.75, 0.4]] : null), // what a tall screen sees at once
    make(tall) {
      const { cols, rows, each } = this.grid(), a = [], W = 0.5, H = 0.703, px = 1.16, py = 1.86, wide = cols * px + 0.2;
      this.tall = tall; this.reach = tall ? wide / 2 - 2.2 : 0; this.pan = this.seen = -this.reach; this.home = []; this.pop = new Float32Array(this.titles).fill(0); this.want = new Float32Array(this.titles).fill(0);
      for (let i = 0; i < this.titles; i++) {
        const c = i % cols, r = Math.floor(i / cols), n = Math.min(cols, this.titles - r * cols), p = [(c - (n - 1) / 2) * px, (rows - 1 - r) * py + 0.16 + H + 0.1, 0.02];
        this.home.push(p);
        a.push({ p, h: [W, H, 0.05], r: 0.03, c: CREAM, g: 0.4, v: 0.02 });
      }
      for (let r = 0; r < rows; r++) for (let i = 0; i < each; i++) a.push({ p: [(i - (each - 1) / 2) * (wide / each), r * py + 0.1, 0], h: [wide / each / 2 - 0.006, 0.075, 0.26], r: 0.03, g: 0.4, c: i % 9 === 4 ? PINK : i % 2 ? '#7A4FC4' : '#8B62D2' });
      while (a.length < N) a.push(away(0, 0, '#7A4FC4'));
      return a;
    },
    act(o, t, x) { // a search brings the titles it finds to the front
      let busy = Math.abs(this.pan - this.seen) > 0.002;
      this.seen += (this.pan - this.seen) * (x.calm ? 1 : 1 - Math.exp(-x.dt * 14));
      if (this.reach) for (let i = 0; i < N; i++) x.d[i * ST] = x.d0[i * ST] - this.seen;
      for (let i = 0; i < this.titles; i++) {
        const d = this.want[i] - this.pop[i], k = i * ST;
        if (Math.abs(d) > 0.002) { busy = true; this.pop[i] += d * (x.calm ? 1 : 1 - Math.exp(-x.dt * 8)); }
        const v = this.pop[i], out = v > 0 ? v * 0.75 : v * 0.5;
        x.d[k + 2] = x.d0[k + 2] + out;
        spin(x.d, k, turn(X, v < 0 ? v * -0.34 : 0));
        const s = v < 0 ? 1 + v * 0.12 : 1 + v * 0.1;
        x.d[k + 8] = x.d0[k + 8] * s; x.d[k + 9] = x.d0[k + 9] * s;
      }
      return busy;
    },
    tags() { return this.live({}, {}); },
    live(x, tags) {
      for (let i = 0; i < this.titles; i++) {
        const v = this.pop[i], [px, py, pz] = this.home[i], s = v < 0 ? 1 + v * 0.12 : 1 + v * 0.1, an = v < 0 ? v * -0.34 : 0, W = 0.474 * s, H = 0.667 * s, up = [0, Math.cos(an), Math.sin(an)], n = [0, -Math.sin(an), Math.cos(an)], z = pz + (v > 0 ? v * 0.75 : v * 0.5);
        tags[`t${i}`] = { o: [px - W - this.seen, py + up[1] * H + n[1] * 0.056, z + up[2] * H + n[2] * 0.056], u: X, v: [0, -up[1], -up[2]], width: W * 2, ay: 0, dim: v < 0 ? 1 + v * 0.72 : 1, over: v > 0.02 };
      }
      return tags;
    },
    tell(m) { if (m.found) m.found.forEach((v, i) => { this.want[i] = v; }); if (m.pan !== undefined) this.pan = (m.pan * 2 - 1) * this.reach; },
  },

  // ---- films: a strip of forty frames, running ----------------------------------------------------------------
  reel: {
    cam: { el: 0.3, az: -0.42 }, camTall: { el: 0.34, az: -0.5 }, sun: [-0.5, 1, 0.7], hover: 0, idle: true, frames: 40,
    window: (tall) => (tall ? [[-3.1, 0, -1.9], [3.1, 3.1, 1.9]] : [[-7.4, 0, -1.9], [7.4, 3.1, 1.9]]), // it runs off both edges
    line(tall) { // a ribbon standing on its edge, as 600 even steps
      const from = tall ? -7 : -11.5, to = tall ? 10 : 19, swing = tall ? 1.9 : 1.75, wave = tall ? 0.98 : 0.74, raw = [], far = [0];
      for (let i = 0; i <= 2400; i++) { const x = mix(from, to, i / 2400); raw.push([x, Math.sin(x * wave + 0.6) * swing]); if (i) far.push(far[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); }
      const out = [];
      for (let i = 0, k = 0; i <= 600; i++) { const s = (i / 600) * far[2400]; while (k < 2399 && far[k + 1] < s) k++; const [x, z] = raw[k]; out.push([x, z, Math.atan2(-Math.cos(x * wave + 0.6) * swing * wave, 1)]); }
      out.length2 = far[2400];
      return out;
    },
    path(u) { const f = clamp(u) * 600, i = Math.min(599, Math.floor(f)), a = this.way[i], b = this.way[i + 1], t = f - i; return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; },
    make(tall) {
      this.way = this.line(tall);
      const g = this.way.length2 / this.frames / 2 + 0.004, m = g * 0.8; // half a frame, half a picture
      const tones = ['#2443C6', '#F6F7FF', '#E6334F', '#FFC04A', '#F6F7FF', '#2E9E63'], a = [];
      this.g = g;
      const lay = (f, dx, y, h, c, e, r, g) => { const [x, z, yaw] = this.path((f + 0.5) / this.frames), q = turn(UP, yaw), v = rot(q, [dx, 0, 0]); a.push({ p: [x + v[0], y, z + v[2]], q, h, r, c, g, e, v: 0.03 }); };
      for (let f = 0; f < this.frames; f++) {
        lay(f, 0, 1.5, [g, 1.42, 0.03], '#2A0B1E', 0, 0.02, 0.7);
        lay(f, 0, 1.5, [m, 0.8, 0.055], tones[f % 6], 0.1, 0.05, 0.6);
        for (const y of [0.34, 2.66]) for (const s of [-1, 1]) lay(f, s * g * 0.47, y, [g * 0.22, 0.095, 0.05], '#FFF3EA', 0.18, 0.03, 0.3);
      }
      return a;
    },
    act(o, t, x) {
      const run = (t * 0.55) % 1;
      for (let i = 0; i < N; i++) {
        const f = Math.floor(i / 6), j = i % 6, u = (f + 0.5 + run) / this.frames, [px, pz, yaw] = this.path(u), q = turn(UP, yaw), k = i * ST, dx = (j < 2 ? 0 : j % 2 ? 0.47 : -0.47) * this.g, v = rot(q, [dx, 0, 0]);
        const edge = Math.min(ramp(u, 0, 0.045), 1 - ramp(u, 0.955, 1)); // in at one end, out at the other
        x.d[k] = px + v[0]; x.d[k + 2] = pz + v[2]; x.d[k + 1] = x.d0[k + 1] * edge - (1 - edge) * 0.3; x.d[k + 9] = Math.max(0.001, x.d0[k + 9] * edge);
        spin(x.d, k, q);
      }
      // the pictures travel with the strip: each time it moves one frame on, so do the colours
      const shift = Math.floor(t * 0.55) % 6;
      for (let f = 0; f < this.frames; f++) { const k = (f * 6 + 1) * ST, s = (((f - shift) % 6) + 6) % 6, m = (s * 6 + 1) * ST; for (let j = 12; j < 15; j++) x.d[k + j] = x.d0[m + j]; }
      return true;
    },
  },

  // ---- away from the screen: a train set on the floor ------------------------------------------------------------
  train: {
    cam: { el: 0.56, az: -0.5 }, camTall: { el: 0.7, az: -0.5 }, sun: [-0.6, 1, 0.45], hover: 0, idle: true, reach: 2.2,
    loop: { a: 3.6, r: 2.7 }, // two straights of 2a, two half turns of radius r
    at(s) {
      const { a, r } = this.loop, S = 2 * a, C = Math.PI * r, L = 2 * (S + C);
      s = ((s % L) + L) % L;
      if (s < S) return [s - a, r, 0];
      s -= S;
      if (s < C) { const t = s / r; return [a + Math.sin(t) * r, Math.cos(t) * r, t]; }
      s -= C;
      if (s < S) return [a - s, -r, Math.PI];
      const t = (s - S) / r;
      return [-a - Math.sin(t) * r, -Math.cos(t) * r, Math.PI + t];
    },
    make() {
      const { a, r } = this.loop, L = 2 * (2 * a + Math.PI * r), out = [], ex = [];
      this.cars = [];
      for (let i = 0; i < 48; i++) { const [x, z, yaw] = this.at((i / 48) * L); out.push({ p: [x, 0.04, z], q: turn(UP, yaw), h: [0.1, 0.045, 0.52], r: 0.03, c: '#C98B5B', g: 0.2 }); }
      const part = (back, dx, y, dz, h, c, rr = 0.06, e = 0, q = null) => { this.cars.push([back, dx, y, dz, q]); out.push({ p: [0, y, 0], h, r: rr, c, g: 0.65, e }); };
      const wheels = (b, xs) => { for (const x of xs) for (const z of [-0.4, 0.4]) part(b, x, 0.24, z, [0.17, 0.17, 0.05], '#2B2050', 0.16); };
      // the engine
      part(0, 0, 0.42, 0, [0.95, 0.1, 0.36], '#2B2050'); part(0, 0.28, 0.82, 0, [0.6, 0.31, 0.31], RED, 0.16); part(0, -0.6, 1.02, 0, [0.32, 0.52, 0.38], COBALT, 0.08); part(0, -0.6, 1.6, 0, [0.42, 0.07, 0.46], AMBER, 0.05);
      part(0, 0.62, 1.28, 0, [0.12, 0.22, 0.12], '#2B2050', 0.08); part(0, 0.9, 0.82, 0, [0.05, 0.13, 0.13], AMBER, 0.1, 0.6); part(0, 0.18, 1.2, 0, [0.12, 0.12, 0.12], AMBER, 0.1); wheels(0, [-0.6, 0, 0.6]);
      this.funnel = [0.62, 1.55];
      // four wagons, each with its load
      const loads = ['#FFB0C4', '#FFC04A', '#7FD1B9', '#8FAEFF'];
      for (let w = 0; w < 4; w++) {
        const b = 2.15 + w * 1.95;
        part(b, 0, 0.44, 0, [0.82, 0.1, 0.38], '#2B2050'); part(b, 0, 0.72, 0.39, [0.82, 0.18, 0.04], loads[w], 0.03); part(b, 0, 0.72, -0.39, [0.82, 0.18, 0.04], loads[w], 0.03); wheels(b, [-0.5, 0.5]);
        for (let i = 0; i < 12; i++) part(b, (i % 4) * 0.38 - 0.57, 0.71 + Math.floor(i / 8) * 0.33, (Math.floor(i / 4) % 2) * 0.36 - 0.18, [0.16, 0.16, 0.16], i % 3 === 0 ? CREAM : loads[(w + 1 + (i % 2)) % 4], 0.05);
      }
      this.first = 48; this.smoke = out.length;
      for (let i = 0; i < 14; i++) out.push({ p: [0, 2, 0], h: [0.12, 0.12, 0.12], r: 0.1, c: '#FFFFFF', g: 0.1 });
      // a town of toy blocks inside the loop
      const R = rnd(31), tones = [COBALT, PINK, AMBER, '#7FD1B9', CREAM, RED, '#8FAEFF'], plots = [[-3.1, 0.3], [-1.7, -0.7], [-0.3, 0.5], [1.2, -0.5], [2.6, 0.4], [3.9, -0.4], [-4.3, -0.6], [0.5, -1.3], [-2.4, 1.1], [2, 1.2]];
      let n = 0;
      while (out.length < N) { const [x, z] = plots[n % plots.length], y = Math.floor(n / plots.length), s = 0.34; if (y < 2 + (n % plots.length) % 5) out.push({ p: [x, s + y * s * 2.02, z], q: turn(UP, (R() - 0.5) * 0.5), h: [s, s, s], r: 0.07, c: tones[Math.floor(R() * 7)], g: 0.5 }); n++; if (n > 80) break; }
      // twelve trees behind the line, and one block somebody left on the floor
      for (let i = 0; i < 12 && out.length + 4 <= N; i++) {
        const x = (i - 5.5) * 1.12 + (R() - 0.5) * 0.5, z = -4.15 - R() * 1.1 - (i % 2) * 0.55, big = 0.85 + R() * 0.45;
        [[0.16, 0.1, 0.16, '#B87A4B'], [0.44, 0.36, 0.2, '#2E9E63'], [0.76, 0.28, 0.17, '#39B274'], [1.03, 0.18, 0.14, '#57C98C']].forEach(([y, w, h, c]) => out.push({ p: [x, y * big, z], q: turn(UP, R() * 1.5), h: [w * big, h * big, w * big], r: 0.06, c, g: 0.35 }));
      }
      while (out.length < N) out.push({ p: [-2.4, 0.3, 4.1], q: turn(UP, 0.6), h: [0.3, 0.3, 0.3], r: 0.07, c: AMBER, g: 0.5 });
      this.s = 0; this.v = 1.5;
      return out.slice(0, N).concat(ex);
    },
    act(o, t, x) {
      this.v += (1.5 - this.v) * x.dt * 0.6; this.s += this.v * x.dt;
      const put = (back, dx, y, dz, k, q0) => { const [px, pz, yaw] = this.at(this.s - back), q = turn(UP, yaw), v = rot(q, [dx, 0, dz]); x.d[k] = px + v[0]; x.d[k + 1] = y; x.d[k + 2] = pz + v[2]; spin(x.d, k, q0 ? qmul(q, q0) : q); };
      this.cars.forEach(([b, dx, y, dz, q], i) => put(b, dx, y + Math.sin(t * 13 + b * 3) * 0.008, dz, (this.first + i) * ST, q));
      for (let i = 0; i < 14; i++) { // puffs: left behind, growing, gone
        const k = (this.smoke + i) * ST, life = 2.6, a = (t * (this.v / 1.5) + (i / 14) * life) % life, u = a / life, [px, pz, yaw] = this.at(this.s - a * this.v * 0.9), v = rot(turn(UP, yaw), [this.funnel[0], 0, 0]), s = 0.08 + 0.26 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5) * (1 - ramp(u, 0.7, 1));
        x.d[k] = px + v[0] + Math.sin(i * 4 + t) * 0.12 * u; x.d[k + 1] = this.funnel[1] + u * 2.3; x.d[k + 2] = pz + v[2] + Math.cos(i * 7 + t) * 0.12 * u; x.d[k + 8] = x.d[k + 9] = x.d[k + 10] = Math.max(0.001, s); x.d[k + 3] = s * 0.8;
        spin(x.d, k, turn(UP, a * 0.8 + i));
      }
      return true;
    },
    poke() { this.v = 5.2; },
  },

  // ---- music: twenty-four bars of ten -------------------------------------------------------------------------------
  band: {
    cam: { el: 0.2, az: -0.3 }, camTall: { el: 0.24, az: -0.3 }, sun: [-0.4, 0.9, 0.9], hover: 0, idle: true, reach: 2,
    bars: 24,
    make(tall) {
      const a = [], R = tall ? 9 : 13, px = tall ? 0.4 : 0.62, w = tall ? 0.165 : 0.26;
      this.ups = new Float32Array(this.bars).fill(0.4); this.hit = 0;
      for (let b = 0; b < this.bars; b++) {
        const x = (b - (this.bars - 1) / 2) * px, an = x / R, q = turn(UP, -an);
        for (let i = 0; i < 10; i++) a.push({ p: [Math.sin(an) * R, 0.24 + i * 0.47, R - Math.cos(an) * R], q, h: [w, 0.2, 0.3], r: 0.07, c: '#2D2460', g: 0.6 });
      }
      const mixC = (p, q, t) => light(p).map((v, j) => mix(v, light(q)[j], t));
      this.on = Array.from({ length: 10 }, (_, i) => (i < 5 ? mixC('#3E63FF', '#C04DFF', i / 5) : mixC('#FF4F8B', '#FFC04A', (i - 5) / 4)));
      this.off = light('#2D2460');
      return a;
    },
    level(b, t) { // a slow rock beat: kick on the left, guitars in the middle, cymbals on the right
      const beat = t * 1.9, kick = Math.exp(-((beat % 1) * 5)) * (b < 7 ? 1 : 0.25), snare = Math.exp(-(((beat + 1) % 2) * 4)) * (b > 5 && b < 16 ? 0.85 : 0.2), hat = Math.exp(-(((beat * 2) % 1) * 6)) * (b > 15 ? 0.6 : 0.05);
      const riff = 0.34 + 0.2 * Math.sin(t * 2.1 + b * 0.55) + 0.16 * Math.sin(t * 3.7 - b * 0.9) + 0.1 * Math.sin(t * 7.3 + b * 2.1);
      return clamp(riff + kick * 0.5 + snare * 0.4 + hat * 0.42, 0.08, 1);
    },
    act(o, t, x) {
      this.hit *= Math.exp(-x.dt * 2.6);
      for (let b = 0; b < this.bars; b++) {
        const to = Math.min(1, this.level(b, x.calm ? 2.4 : t) + this.hit * (0.5 + 0.5 * hash(b))), u = this.ups[b];
        this.ups[b] = x.calm ? to : u + (to - u) * (1 - Math.exp(-x.dt * (to > u ? 22 : 6)));
        for (let i = 0; i < 10; i++) { const k = (b * 10 + i) * ST, lit = clamp(this.ups[b] * 10 - i), c = this.on[i]; paint(x.d, k, this.off.map((v, j) => mix(v, c[j], lit)), lit * 0.55); x.d[k + 10] = 0.3 + lit * 0.09; }
      }
      return true;
    },
    poke() { this.hit = 0.9; },
  },

  // ---- right now: a book of 240 pages --------------------------------------------------------------------------------------
  book: {
    cam: { el: 0.62, az: -0.3 }, camTall: { el: 0.8, az: -0.2 }, sun: [-0.7, 1, 0.35], hover: 0, idle: true, w: 2.6, d: 1.85,
fitBox: [[-5.4, 0, -1.9], [5.4, 0.1, 2.9]],
    more: () => [-1.9, 1.9].flatMap((z) => [0.2, 0.35, 0.5, 0.65, 0.8].map((u) => [5.3 * Math.cos(Math.PI * u), 0.1 + 5.3 * Math.sin(Math.PI * u), z])), // the arc a turning page sweeps
    lie(i, turned) { // a page's own angle: 0 is flat to the right, a half turn is flat to the left
      const right = 0.06 + (i / N) * 0.1, left = Math.PI - 0.06 - ((N - i) / N) * 0.1;
      return mix(right, left, turned);
    },
    make() {
      const a = [], tone = ['#FFFDF6', '#FBF7EA'];
      for (let i = 0; i < N; i++) a.push({ p: [0, 0.2, 0], h: [this.w, 0.006, this.d], r: 0.004, c: tone[i % 2], g: 0.08, v: 0.03 });
      const ex = [{ p: [this.w + 0.1, 0.07, 0], h: [this.w + 0.12, 0.05, this.d + 0.13], r: 0.05, c: COBALT, g: 0.6, v: 0 }, { p: [-this.w - 0.1, 0.07, 0], h: [this.w + 0.12, 0.05, this.d + 0.13], r: 0.05, c: COBALT, g: 0.6, v: 0 }, { p: [0, 0.05, 0], h: [0.3, 0.045, this.d + 0.13], r: 0.04, c: '#1B349C', g: 0.6, v: 0 }, { p: [0.9, 0.3, this.d + 0.55], h: [0.1, 0.012, 0.5], r: 0.01, c: PINK, g: 0.3, v: 0 }];
      this.from = 0.3; this.p = 0.3;
      this.set((k, q) => { const b = a[k]; b.p = q.p; b.q = q.q; }, 0.42);
      return a.concat(ex);
    },
    set(write, read) { // `read`: how far through the book we are
      for (let i = 0; i < N; i++) {
        const u = clamp((read * (1 + 0.1) - (i / N)) / 0.1), e = smooth(u), an = this.lie(i, e), pile = i / N; // pages turned so far lie on the left
        const y = 0.13 + (1 - e) * (1 - pile) * 0.62 + e * pile * 0.62, q = turn(Z, an), v = rot(q, [this.w, 0, 0]);
        write(i, { p: [v[0] + (1 - 2 * e) * 0.1, y * 0.55 + v[1] + 0.04, 0], q });
      }
    },
    act(o, t, x) {
      const loop = x.calm ? 0.42 : 0.5 - 0.42 * Math.cos((t + 1.1) * 0.42);
      this.set((i, b) => { const k = i * ST; x.d[k] = b.p[0]; x.d[k + 1] = b.p[1]; x.d[k + 2] = b.p[2]; spin(x.d, k, b.q); }, loop);
      return true;
    },
  },
};
export const COUNT = M;
