import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid } from '@react-three/drei/core/Grid.js';
import { useGLTF } from '@react-three/drei/core/Gltf.js';
import { useAnimations } from '@react-three/drei/core/useAnimations.js';
import * as THREE from 'three';
import { motionAllowed, readPalette, track } from './track';

// The WebGL world behind the 3D site (wide screens). A path runs into the distance with one
// station per page of the deck. A guide (RobotExpressive, CC0, public/models) waits at the
// station of the page you are reading; as you near the end of a page it turns toward the next
// station and lights the way there, and when you move on it walks ahead and the camera follows.
// Around each station, requests travel as pulses through a small network; when a node fails
// they reroute around it. Built with three.js, React Three Fiber and drei.

const MODEL = '/models/robot-expressive.glb';
const STATIONS = 6;
const GAP = 15;
const station = (i) => new THREE.Vector3(Math.sin(i * 1.15) * 2.6, 0, -i * GAP);
const CURVE = new THREE.CatmullRomCurve3(
  [new THREE.Vector3(0, 0, GAP), ...Array.from({ length: STATIONS }, (_, i) => station(i)), station(STATIONS)],
  false, 'centripetal',
);
const POINTS = STATIONS + 2; // the curve's points: one before the first station, one after the last
// The curve passes through its points at t = k / (POINTS - 1); station i is point i + 1.
const tAt = (s) => THREE.MathUtils.clamp((s + 1) / (POINTS - 1), 0, 1);
const pathAt = (s, out = new THREE.Vector3()) => CURVE.getPoint(tAt(s), out);

// The guide's model faces -z: the yaw that turns it toward (dx, dz).
const faceYaw = (dx, dz) => Math.atan2(-dx, -dz);

const smooth = (a, b, x) => {
  const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

// Where the guide and camera should be for a reading position: resting at the page's station,
// travelling to the next one over the last part of the page.
const travelOf = (s) => {
  const i = Math.floor(s);
  return Math.min(STATIONS - 1, i + smooth(0.6, 0.97, s - i));
};

function usePalette() {
  const [palette, setPalette] = useState(() => readPalette(document.querySelector('.world')));
  useEffect(() => {
    const read = () => setPalette(readPalette(document.querySelector('.world')));
    // The 3D site's stylesheet can land a moment after the scene mounts: read again until the
    // colours are there.
    let tries = 0;
    let frame = 0;
    const settle = () => {
      if (readPalette(document.querySelector('.world')).bg) { read(); return; }
      if (tries++ < 240) frame = requestAnimationFrame(settle);
    };
    settle();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, []);
  return palette;
}

// --- The camera: follows the guide, framed so the guide stands in the left part of the screen
// and the pages have the right. A little parallax from the pointer.
function Rig({ lead }) {
  const { camera, size } = useThree();
  const at = useRef(new THREE.Vector3());
  const pointer = useRef({ x: 0, y: 0 });
  const s = useRef(travelOf(track.s));
  const look = useMemo(() => new THREE.Vector3(), []);
  const want = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const move = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  useFrame((_, dt) => {
    s.current = THREE.MathUtils.damp(s.current, travelOf(track.s), 2.6, Math.min(dt, 0.05));
    lead.current = s.current;
    pathAt(s.current, at.current);
    // Narrower screens move the guide nearer the middle.
    const side = size.width >= 1400 ? 1 : 0.72;
    want.set(at.current.x + 2.9 * side + pointer.current.x * 0.35, 2.6 - pointer.current.y * 0.25, at.current.z + 10.4);
    camera.position.lerp(want, 1 - Math.exp(-6 * Math.min(dt, 0.05)));
    look.set(at.current.x + 2.5 * side, 1.35, at.current.z - 1.5);
    camera.lookAt(look);
  });
  return null;
}

// --- The guide.
function Guide({ palette, moving }) {
  const group = useRef(null);
  const { scene, animations } = useGLTF(MODEL);
  const { actions } = useAnimations(animations, group);
  const state = useRef({ s: travelOf(track.s), clip: '', yaw: 0, waved: false, cheered: false, gesture: 0 });
  const pos = useMemo(() => new THREE.Vector3(), []);
  const next = useMemo(() => new THREE.Vector3(), []);
  const { camera } = useThree();

  // The guide wears the page's accent.
  useEffect(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const m = o.material;
      if (m?.name === 'Main') m.color.set(palette.robot);
      if (m) { m.metalness = 0.15; m.roughness = 0.55; }
    });
  }, [scene, palette.robot]);

  const play = (name, { fade = 0.35, once = false, speed = 1 } = {}) => {
    const st = state.current;
    const action = actions[name];
    if (!action) return;
    action.timeScale = speed;
    if (st.clip === name) return;
    const prev = actions[st.clip];
    action.reset();
    if (once) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
    }
    action.fadeIn(fade).play();
    prev?.fadeOut(fade);
    st.clip = name;
  };

  useEffect(() => {
    play('Idle', { fade: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions]);

  useFrame((clock, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const st = state.current;
    const target = travelOf(track.s);
    const before = st.s;
    // The guide leads: it gets to the next station before the camera does.
    st.s = THREE.MathUtils.damp(st.s, target, 4.2, dt);
    const speed = (st.s - before) / Math.max(dt, 1e-4); // stations per second
    pathAt(st.s, pos);
    group.current.position.copy(pos);

    const i = Math.round(st.s);
    const frac = track.s - Math.floor(track.s);
    let yaw;
    if (Math.abs(speed) > 0.05) {
      // Walking: face the way it goes.
      pathAt(st.s + Math.sign(speed) * 0.05, next);
      yaw = faceYaw(next.x - pos.x, next.z - pos.z);
      const run = Math.abs(speed) > 0.9;
      play(run ? 'Running' : 'Walking', { fade: 0.25, speed: THREE.MathUtils.clamp(Math.abs(speed) * (run ? 0.9 : 2.2), 0.6, 1.6) });
      st.gesture = 0;
    } else if (frac > 0.42 && i < STATIONS - 1 && Math.abs(target - Math.floor(track.s)) < 0.02) {
      // Near the end of a page: turn toward the next station, nod once, wait.
      pathAt(Math.floor(track.s) + 1, next);
      yaw = faceYaw(next.x - pos.x, next.z - pos.z);
      if (st.gesture !== i + 1) { st.gesture = i + 1; play('Yes', { once: true, fade: 0.3 }); }
      else if (actions.Yes && !actions.Yes.isRunning() && st.clip === 'Yes') play('Idle');
    } else {
      // Reading: face the reader, a little turned toward the words.
      yaw = faceYaw(camera.position.x - pos.x, camera.position.z - pos.z) + 0.35;
      if (!st.waved && clock.clock.elapsedTime > 0.6 && track.s < 0.4 && moving) {
        st.waved = true;
        play('Wave', { once: true, fade: 0.3 });
      } else if (!st.cheered && i === STATIONS - 1 && moving) {
        st.cheered = true;
        play('ThumbsUp', { once: true, fade: 0.3 });
      } else if (['Walking', 'Running'].includes(st.clip)) {
        play('Idle');
      } else if (['Wave', 'ThumbsUp', 'Yes'].includes(st.clip) && !actions[st.clip]?.isRunning()) {
        play('Idle');
      }
    }
    // Turn smoothly, the short way round.
    let d = yaw - st.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    st.yaw += d * (1 - Math.exp(-7 * dt));
    group.current.rotation.y = st.yaw;
  });

  return (
    <group ref={group} dispose={null}>
      <primitive object={scene} scale={0.36} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} renderOrder={-1}>
        <circleGeometry args={[0.9, 32]} />
        <meshBasicMaterial color={palette.bg === '' ? '#000' : '#000'} transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </group>
  );
}

useGLTF.preload(MODEL);

// --- The way to the next station: chevrons on the floor that light up and run toward it once
// you are near the end of a page.
const CHEVRONS = 7;
function Way({ palette }) {
  const ref = useRef(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Vector3(), []);
  const shape = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.32, -0.12); sh.lineTo(0, 0.16); sh.lineTo(0.32, -0.12); sh.lineTo(0.32, 0.02); sh.lineTo(0, 0.3); sh.lineTo(-0.32, 0.02);
    sh.closePath();
    return new THREE.ShapeGeometry(sh);
  }, []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }), []);
  useEffect(() => { material.color.set(palette.accent); }, [material, palette.accent]);

  useFrame(({ clock }) => {
    const i = Math.floor(track.s);
    const frac = track.s - i;
    const on = i < STATIONS - 1 ? smooth(0.35, 0.55, frac) * (1 - smooth(0.9, 1, frac)) : 0;
    material.opacity = on * 0.9;
    ref.current.visible = on > 0.01;
    if (!ref.current.visible) return;
    for (let k = 0; k < CHEVRONS; k += 1) {
      const u = (k + (clock.elapsedTime * 0.9) % 1) / CHEVRONS;
      const s = i + 0.08 + u * 0.84;
      pathAt(s, p);
      pathAt(s + 0.02, q);
      dummy.position.set(p.x, 0.03, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, -Math.atan2(q.x - p.x, -(q.z - p.z)));
      const fade = Math.sin(u * Math.PI);
      dummy.scale.setScalar(0.6 + fade * 0.6);
      dummy.updateMatrix();
      ref.current.setMatrixAt(k, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[shape, material, CHEVRONS]} frustumCulled={false} />;
}

// --- Station pads: a thin ring where the guide stops.
function Pads({ palette }) {
  const geometry = useMemo(() => new THREE.RingGeometry(1.15, 1.2, 64), []);
  return Array.from({ length: STATIONS }, (_, i) => {
    const p = station(i);
    return (
      <mesh key={i} geometry={geometry} position={[p.x, 0.02, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color={palette.accent} transparent opacity={0.55} depthWrite={false} toneMapped={false} />
      </mesh>
    );
  });
}

// --- The networks: one small graph around each station, pulses travelling the shortest way
// round any node that is down.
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

function buildNet() {
  const rand = rng(416);
  const nodes = [];
  const adj = [];
  const edges = [];
  const groups = [];
  for (let st = 0; st < STATIONS; st += 1) {
    const c = station(st);
    const ids = [];
    const count = 13;
    for (let k = 0; k < count; k += 1) {
      // Behind and to the left of the station, clear of the path and of the pages' side.
      const a = Math.PI * (0.55 + rand() * 1.15);
      const r = 3.2 + rand() * 6.5;
      nodes.push({ p: new THREE.Vector3(c.x + Math.cos(a) * r - 1.5, 0.25 + rand() * 3.2, c.z - Math.abs(Math.sin(a)) * r * 0.9 - 1.5), st, down: 0, up: 0 });
      adj.push([]);
      ids.push(nodes.length - 1);
    }
    ids.forEach((i) => {
      const near = ids.filter((j) => j !== i)
        .map((j) => [j, nodes[i].p.distanceTo(nodes[j].p)])
        .sort((x, y) => x[1] - y[1])
        .slice(0, 3);
      near.forEach(([j]) => {
        if (adj[i].includes(j)) return;
        adj[i].push(j);
        adj[j].push(i);
        edges.push([i, j]);
      });
    });
    groups.push(ids);
  }
  return { nodes, adj, edges, groups, rand };
}

function bfs(net, from, to) {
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

const PULSES_PER = 4;
function Networks({ palette, moving }) {
  const net = useMemo(buildNet, []);
  const nodeRef = useRef(null);
  const pulseRef = useRef(null);
  const haloRef = useRef(null);
  const lineRef = useRef(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colors = useMemo(() => ({ node: new THREE.Color(), bad: new THREE.Color(), ok: new THREE.Color(), line: new THREE.Color() }), []);
  const pulses = useRef([]);
  const nextFail = useRef(2);

  useEffect(() => {
    colors.node.set(palette.node);
    colors.bad.set(palette.bad);
    colors.ok.set(palette.ok);
    colors.line.set(palette.line);
  }, [palette, colors]);

  const spawn = (st, t = 0) => {
    const ids = net.groups[st];
    for (let k = 0; k < 10; k += 1) {
      const a = ids[Math.floor(net.rand() * ids.length)];
      const b = ids[Math.floor(net.rand() * ids.length)];
      if (a === b || net.nodes[a].down || net.nodes[b].down) continue;
      const path = bfs(net, a, b);
      if (path && path.length > 2) return { st, path, seg: 0, t };
    }
    return { st, path: [ids[0], ids[1]], seg: 0, t: 1 };
  };

  useEffect(() => {
    pulses.current = net.groups.flatMap((_, st) => Array.from({ length: PULSES_PER }, () => spawn(st, Math.random())));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net]);

  useLayoutEffect(() => {
    const mesh = nodeRef.current;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(net.nodes.length * 3).fill(0.4), 3);
    mesh.material.needsUpdate = true;
  }, [net]);

  const lineGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(net.edges.length * 6);
    net.edges.forEach(([i, j], k) => {
      const a = net.nodes[i].p;
      const b = net.nodes[j].p;
      pos.set([a.x, a.y, a.z, b.x, b.y, b.z], k * 6);
    });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(net.edges.length * 6), 3));
    return g;
  }, [net]);

  useFrame(({ clock }, dtRaw) => {
    const dt = moving ? Math.min(dtRaw, 0.05) : 0;
    const now = clock.elapsedTime;
    if (moving && now > nextFail.current) {
      // One node somewhere goes down for a while.
      const st = Math.min(STATIONS - 1, Math.max(0, Math.round(travelOf(track.s)) + (net.rand() < 0.5 ? 0 : 1)));
      const ids = net.groups[st].filter((i) => !net.nodes[i].down);
      const n = net.nodes[ids[Math.floor(net.rand() * ids.length)]];
      n.down = now;
      nextFail.current = now + 4.5;
    }
    net.nodes.forEach((n) => {
      if (n.down && now - n.down > 3.2) { n.down = 0; n.up = now; }
    });

    // Pulses.
    pulses.current = pulses.current.map((p) => {
      let { seg, t } = p;
      const a = net.nodes[p.path[seg]].p;
      const b = net.nodes[p.path[seg + 1]].p;
      t += (dt * 2.4) / Math.max(0.5, a.distanceTo(b));
      if (t < 1) return { ...p, t };
      seg += 1;
      t = 0;
      if (seg >= p.path.length - 1) return spawn(p.st);
      if (net.nodes[p.path[seg + 1]].down) {
        const detour = bfs(net, p.path[seg], p.path[p.path.length - 1]);
        return detour && detour.length > 1 ? { ...p, path: detour, seg: 0, t: 0 } : spawn(p.st);
      }
      return { ...p, seg, t };
    });

    const v = new THREE.Vector3();
    pulses.current.forEach((p, k) => {
      const a = net.nodes[p.path[p.seg]].p;
      const b = net.nodes[p.path[Math.min(p.seg + 1, p.path.length - 1)]].p;
      v.copy(a).lerp(b, p.t);
      dummy.position.copy(v);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      pulseRef.current.setMatrixAt(k, dummy.matrix);
      dummy.scale.setScalar(2.6);
      dummy.updateMatrix();
      haloRef.current.setMatrixAt(k, dummy.matrix);
    });
    pulseRef.current.instanceMatrix.needsUpdate = true;
    haloRef.current.instanceMatrix.needsUpdate = true;

    // Nodes: down ones red and pulsing, recovered ones flash green.
    const c = new THREE.Color();
    net.nodes.forEach((n, k) => {
      let scale = 1;
      if (n.down) {
        c.copy(colors.bad);
        scale = 1.5 + Math.sin((now - n.down) * 8) * 0.3;
      } else if (n.up && now - n.up < 1) {
        c.copy(colors.ok).lerp(colors.node, now - n.up);
        scale = 1.6 - (now - n.up) * 0.6;
      } else {
        c.copy(colors.node);
      }
      dummy.position.copy(n.p);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      nodeRef.current.setMatrixAt(k, dummy.matrix);
      nodeRef.current.setColorAt(k, c);
    });
    nodeRef.current.instanceMatrix.needsUpdate = true;
    if (nodeRef.current.instanceColor) nodeRef.current.instanceColor.needsUpdate = true;

    // Edges into a node that is down turn red.
    const col = lineGeometry.attributes.color;
    net.edges.forEach(([i, j], k) => {
      const bad = net.nodes[i].down || net.nodes[j].down;
      const cc = bad ? colors.bad : colors.line;
      col.setXYZ(k * 2, cc.r, cc.g, cc.b);
      col.setXYZ(k * 2 + 1, cc.r, cc.g, cc.b);
    });
    col.needsUpdate = true;
  });

  const total = net.groups.length * PULSES_PER;
  return (
    <group>
      <lineSegments ref={lineRef} geometry={lineGeometry}>
        <lineBasicMaterial vertexColors transparent opacity={0.75} depthWrite={false} />
      </lineSegments>
      <instancedMesh ref={nodeRef} args={[undefined, undefined, net.nodes.length]} frustumCulled={false}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={pulseRef} args={[undefined, undefined, total]} frustumCulled={false}>
        <sphereGeometry args={[0.06, 10, 10]} />
        <meshBasicMaterial color={palette.accent} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={haloRef} args={[undefined, undefined, total]} frustumCulled={false}>
        <sphereGeometry args={[0.06, 10, 10]} />
        <meshBasicMaterial color={palette.accent} transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

function World({ palette, moving }) {
  const lead = useRef(0);
  return (
    <>
      <fog attach="fog" args={[palette.bg, 14, 46]} />
      <hemisphereLight args={['#ffffff', palette.bg, 1.35]} />
      <directionalLight position={[6, 10, 8]} intensity={1.7} />
      <Rig lead={lead} />
      <Grid
        position={[0, 0, 0]}
        args={[40, 40]}
        infiniteGrid
        followCamera
        cellSize={1}
        cellThickness={0.6}
        sectionSize={5}
        sectionThickness={1}
        cellColor={palette.line}
        sectionColor={palette.line}
        fadeDistance={42}
        fadeStrength={1.6}
      />
      <Pads palette={palette} />
      <Way palette={palette} />
      <Networks palette={palette} moving={moving} />
      <Guide palette={palette} moving={moving} />
    </>
  );
}

export default function Scene() {
  const palette = usePalette();
  const moving = motionAllowed();
  return (
    <Canvas
      className="w-gl"
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 36, near: 0.1, far: 120, position: [3, 2.7, 9] }}
      frameloop={moving ? 'always' : 'demand'}
      aria-hidden="true"
    >
      <World palette={palette} moving={moving} />
    </Canvas>
  );
}
