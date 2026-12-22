import { useEffect, useRef } from 'react';
import { motionAllowed, readPalette, track } from './track';

// Phones and tablets: the network behind the pages. Requests travel as soft pulses along real
// routes between nodes; now and then a node fails, the pulses heading for it pick another way
// round, and it comes back a few seconds later. Canvas 2D, about 30 frames a second, paused
// when the tab is hidden. With reduced motion it draws one still frame.

const STEP_MS = 33;
const SPEED = 0.09; // px per ms along an edge
const FAIL_EVERY = 6500;
const DOWN_FOR = 3200;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(W, H) {
  const rand = rng(416);
  const gap = W < 600 ? 92 : 118;
  const cols = Math.max(3, Math.round(W / gap));
  const rows = Math.max(5, Math.round((H * 1.6) / gap)); // taller than the screen: it drifts with the scroll
  const nodes = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      nodes.push({
        x: ((c + 0.5) / cols) * W + (rand() - 0.5) * gap * 0.55,
        y: ((r + 0.5) / rows) * H * 1.6 + (rand() - 0.5) * gap * 0.55,
        down: 0,
        up: 0,
      });
    }
  }
  const edges = [];
  const adj = nodes.map(() => []);
  const link = (a, b) => {
    if (adj[a].includes(b)) return;
    adj[a].push(b);
    adj[b].push(a);
    edges.push([a, b]);
  };
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const i = r * cols + c;
      if (c < cols - 1 && rand() < 0.78) link(i, i + 1);
      if (r < rows - 1 && rand() < 0.78) link(i, i + cols);
      if (c < cols - 1 && r < rows - 1 && rand() < 0.22) link(i, i + cols + 1);
    }
  }
  return { nodes, edges, adj, H2: H * 1.6, rand };
}

// Shortest route (fewest hops) that avoids nodes that are down.
function route(net, from, to) {
  const prev = new Map([[from, -1]]);
  const queue = [from];
  while (queue.length) {
    const n = queue.shift();
    if (n === to) break;
    for (const m of net.adj[n]) {
      if (prev.has(m) || net.nodes[m].down) continue;
      prev.set(m, n);
      queue.push(m);
    }
  }
  if (!prev.has(to)) return null;
  const path = [];
  for (let n = to; n !== -1; n = prev.get(n)) path.unshift(n);
  return path;
}

export default function RoutePulse() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;
    const world = canvas.closest('.world');
    const moving = motionAllowed();
    let colors = readPalette(world);
    let W = 0;
    let H = 0;
    let net = null;
    let pulses = [];
    let raf = 0;
    let last = 0;
    let nextFail = performance.now() + 2500;

    const spawn = (now) => {
      const { nodes, rand } = net;
      for (let tries = 0; tries < 8; tries += 1) {
        const a = Math.floor(rand() * nodes.length);
        const b = Math.floor(rand() * nodes.length);
        if (a === b || nodes[a].down || nodes[b].down) continue;
        const dist = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y);
        if (dist < 180 || dist > 520) continue;
        const path = route(net, a, b);
        if (path && path.length > 2) return { path, seg: 0, t: 0, born: now, trail: [] };
      }
      return null;
    };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      net = build(W, H);
      pulses = [];
      const count = W < 600 ? 7 : 11;
      for (let i = 0; i < count; i += 1) {
        const p = spawn(0);
        if (p) { p.t = Math.random(); pulses.push(p); }
      }
      if (!moving) draw(0);
    };

    const step = (dt, now) => {
      const { nodes } = net;
      if (now > nextFail) {
        const up = nodes.filter((n) => !n.down);
        const n = up[Math.floor(net.rand() * up.length)];
        n.down = now;
        nextFail = now + FAIL_EVERY;
      }
      nodes.forEach((n) => {
        if (n.down && now - n.down > DOWN_FOR) { n.down = 0; n.up = now; }
      });
      pulses = pulses.map((p) => {
        let { seg, t } = p;
        const a = nodes[p.path[seg]];
        const b = nodes[p.path[seg + 1]];
        const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        t += (SPEED * dt) / len;
        if (t >= 1) {
          seg += 1;
          t = 0;
          if (seg >= p.path.length - 1) {
            p.arrived = now;
            return spawn(now) || p;
          }
          // The next hop is down: find another way from here.
          if (nodes[p.path[seg + 1]].down) {
            const detour = route(net, p.path[seg], p.path[p.path.length - 1]);
            if (!detour) return spawn(now) || p;
            return { ...p, path: detour, seg: 0, t: 0, rerouted: now };
          }
        }
        return { ...p, seg, t };
      });
    };

    const draw = (now) => {
      const { nodes, edges, H2 } = net;
      // The network drifts up as you go down the page, slower than the words.
      const s = track.s / 5;
      const off = -s * (H2 - H);
      if (!colors.line) colors = readPalette(world); // the stylesheet may land after the first frame
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      ctx.strokeStyle = colors.line;
      ctx.beginPath();
      edges.forEach(([i, j]) => {
        const a = nodes[i];
        const b = nodes[j];
        if (a.down || b.down) return;
        ctx.moveTo(a.x, a.y + off);
        ctx.lineTo(b.x, b.y + off);
      });
      ctx.stroke();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = colors.bad;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      edges.forEach(([i, j]) => {
        const a = nodes[i];
        const b = nodes[j];
        if (!a.down && !b.down) return;
        ctx.moveTo(a.x, a.y + off);
        ctx.lineTo(b.x, b.y + off);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      nodes.forEach((n) => {
        const y = n.y + off;
        if (y < -20 || y > H + 20) return;
        ctx.fillStyle = n.down ? colors.bad : colors.node;
        ctx.beginPath();
        ctx.arc(n.x, y, n.down ? 3 : 1.8, 0, Math.PI * 2);
        ctx.fill();
        if (n.down) {
          const k = ((now - n.down) % 1400) / 1400;
          ctx.strokeStyle = colors.bad;
          ctx.globalAlpha = 0.5 * (1 - k);
          ctx.beginPath();
          ctx.arc(n.x, y, 4 + k * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (n.up && now - n.up < 900) {
          const k = (now - n.up) / 900;
          ctx.strokeStyle = colors.ok;
          ctx.globalAlpha = 0.6 * (1 - k);
          ctx.beginPath();
          ctx.arc(n.x, y, 3 + k * 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      });

      pulses.forEach((p) => {
        const a = nodes[p.path[p.seg]];
        const b = nodes[p.path[p.seg + 1]];
        if (!a || !b) return;
        const x = a.x + (b.x - a.x) * p.t;
        const y = a.y + (b.y - a.y) * p.t + off;
        p.trail.unshift([x, y - off]);
        if (p.trail.length > 9) p.trail.length = 9;
        // The tail: the route the pulse just took, fading out.
        for (let i = 1; i < p.trail.length; i += 1) {
          ctx.strokeStyle = colors.accent;
          ctx.globalAlpha = 0.5 * (1 - i / p.trail.length);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.trail[i - 1][0], p.trail[i - 1][1] + off);
          ctx.lineTo(p.trail[i][0], p.trail[i][1] + off);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1;
        ctx.fillStyle = colors.glow;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = colors.accent;
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) { last = now; return; }
      const dt = now - last;
      if (dt < STEP_MS) return;
      last = now;
      step(Math.min(dt, 80), now);
      draw(now);
    };

    const themeWatch = new MutationObserver(() => { colors = readPalette(world); if (!moving) draw(0); });
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('resize', resize);
    resize();
    const still = () => draw(0);
    if (moving) raf = requestAnimationFrame(frame);
    else window.addEventListener('scroll', still, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      themeWatch.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', still);
    };
  }, []);

  return <canvas ref={canvasRef} className="w-pulses" />;
}
