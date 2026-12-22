import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment } from '@react-three/drei/core/Environment.js';
import { ContactShadows } from '@react-three/drei/core/ContactShadows.js';
import { MeshReflectorMaterial } from '@react-three/drei/core/MeshReflectorMaterial.js';
import * as THREE from 'three';
import { machine } from './state';

// The Kinetic Machine: a sculpture built from code (no downloaded model). Three aluminium rings
// around a polished core, glass chambers, a double rail that spirals down around it, a lift
// tube that carries the cobalt sphere back up, small gates and floating bearings, all over a
// reflective surface. The entrance takes the parts from disorder to a working system; scrolling
// into Experience folds the rings flat and moves the machine aside. Light mode is a daylight
// studio, dark mode the same sculpture after hours: the light sweeps across and the materials
// change with it.

const { lerp, clamp, damp } = THREE.MathUtils;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

const BASE_Y = -1.62;
const SPHERE_R = 0.18;
const RAIL_R = 2.09; // the sphere's path radius, between the two rails
const TOP_Y = 1.45;
const TURNS = 2; // whole turns, so the spiral ends under where it starts: the lift tube is there
const LIFT_ANGLE = Math.PI * 0.35;

// Two looks: Studio (light) and After Hours (dark). Everything that changes with the theme.
const LOOK = {
  studio: {
    metal: '#b9bec6', metalRough: 0.3, chrome: '#eef0f3', chromeRough: 0.08,
    base: '#ecebe6', glass: '#e4e9ee', sphere: '#244cff', sphereGlow: 0, coreGlow: 0,
    key: 2.6, keyColor: '#fff3e2', fill: 0.55, soft: 2.4, strip: 1.25, rim: 0.5, rimColor: '#cfd8ff', cyc: '#8f8d88',
  },
  night: {
    metal: '#737a85', metalRough: 0.26, chrome: '#c4cad3', chromeRough: 0.1,
    base: '#1b1e24', glass: '#8ea0c8', sphere: '#5e7bff', sphereGlow: 0.45, coreGlow: 1.1,
    key: 0.9, keyColor: '#b9c6ff', fill: 0.18, soft: 0.32, strip: 0.28, rim: 1.8, rimColor: '#4a66ff', cyc: '#1b1e25',
  },
};
const C = Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, x]) => [n, typeof x === 'string' ? new THREE.Color(x) : x]))]));
const mixColor = (out, name, t) => out.copy(C.studio[name]).lerp(C.night[name], t);
const mixNum = (name, t) => lerp(C.studio[name], C.night[name], t);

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

// The spiral the sphere runs down: t 0 at the top, 1 at the bottom, same angle at both ends.
class Spiral extends THREE.Curve {
  constructor(r) { super(); this.r = r; }
  getPoint(t, out = new THREE.Vector3()) {
    const a = LIFT_ANGLE + t * TURNS * Math.PI * 2;
    return out.set(Math.cos(a) * this.r, lerp(TOP_Y, BASE_Y + 0.22, t), Math.sin(a) * this.r);
  }
}
const PATH = new Spiral(RAIL_R);

// Each part's place in the disorder, and how late it joins the assembly.
function scatter(seed, spread = 1) {
  const r = rng(seed);
  return {
    pos: new THREE.Vector3((r() - 0.5) * 5 * spread, (r() - 0.3) * 3.2 * spread, (r() - 0.5) * 3 * spread),
    rot: new THREE.Euler((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3),
    delay: r() * 0.4,
  };
}
const joinOf = (assemble, delay) => ease(clamp((assemble - delay) / (1 - delay * 0.9), 0, 1));

function useMaterials(tier) {
  return useMemo(() => {
    const high = tier === 'high';
    const metal = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.32, color: '#c3c7cd', clearcoat: 0.25, clearcoatRoughness: 0.4 });
    const chrome = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.08, color: '#eef0f3' });
    const glass = high
      ? new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 0.25, roughness: 0.08, ior: 1.45, color: '#e4e9ee', metalness: 0, envMapIntensity: 1.2, transparent: true })
      : new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0, color: '#e4e9ee', envMapIntensity: 1.4, depthWrite: false });
    const sphere = high
      ? new THREE.MeshPhysicalMaterial({ transmission: 0.55, thickness: 0.4, roughness: 0.04, ior: 1.5, color: '#244cff', clearcoat: 1, emissive: '#3046d8', emissiveIntensity: 0 })
      : new THREE.MeshPhysicalMaterial({ roughness: 0.08, metalness: 0.15, color: '#244cff', clearcoat: 1, emissive: '#3046d8', emissiveIntensity: 0 });
    const core = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.06, color: '#f2f3f5', emissive: '#829bff', emissiveIntensity: 0 });
    const glow = new THREE.MeshBasicMaterial({ color: '#829bff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
    const ripple = new THREE.MeshBasicMaterial({ color: '#244cff', transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
    return { metal, chrome, glass, sphere, core, glow, ripple };
  }, [tier]);
}

// The light panels the reflections come from: a soft box overhead, two strips, a rim light.
function Panels({ refs }) {
  return (
    <>
      {/* The studio's walls: soft grey by day, near black after hours. */}
      <mesh ref={refs.cyc} scale={30}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial toneMapped={false} side={THREE.BackSide} />
      </mesh>
      <mesh ref={refs.soft} position={[0, 6, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[9, 5, 1]}>
        <planeGeometry />
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={refs.stripA} position={[-6, 1.5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[1.2, 7, 1]}>
        <planeGeometry />
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={refs.stripB} position={[6, 1.5, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[1.2, 7, 1]}>
        <planeGeometry />
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={refs.rim} position={[0, 2, -7]} scale={[10, 2.4, 1]}>
        <planeGeometry />
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

function Sculpture({ tier, dark }) {
  const high = tier === 'high';
  const seg = high ? 1 : 0.55;
  const m = useMaterials(tier);
  const { camera, size } = useThree();

  const group = useRef(null);
  const spin = useRef(null);
  const rings = [useRef(null), useRef(null), useRef(null)];
  const chambers = [useRef(null), useRef(null), useRef(null)];
  const railGroup = useRef(null);
  const lift = useRef(null);
  const core = useRef(null);
  const glow = useRef(null);
  const sphere = useRef(null);
  const ripple = useRef(null);
  const gates = [useRef(null), useRef(null)];
  const bearings = useRef(null);
  const reflector = useRef(null);
  const key = useRef(null);
  const fill = useRef(null);
  const panels = { cyc: useRef(null), soft: useRef(null), stripA: useRef(null), stripB: useRef(null), rim: useRef(null) };

  const parts = useMemo(() => ({
    rings: [scatter(11), scatter(23), scatter(37)],
    chambers: [scatter(41, 1.2), scatter(53, 1.2), scatter(67, 1.2)],
    rails: scatter(71, 0.8),
    lift: scatter(83, 0.9),
    gates: [scatter(97), scatter(101)],
  }), []);

  const railGeo = useMemo(() => {
    const a = new THREE.TubeGeometry(new Spiral(RAIL_R - 0.075), Math.round(420 * seg), 0.022, Math.round(10 * seg) + 4, false);
    const b = new THREE.TubeGeometry(new Spiral(RAIL_R + 0.075), Math.round(420 * seg), 0.022, Math.round(10 * seg) + 4, false);
    return [a, b];
  }, [seg]);

  // Bearings: small chrome balls on a tilted orbit, pushed aside by the pointer.
  const BEARINGS = 9;
  const bearingData = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: BEARINGS }, (_, i) => ({
      a: (i / BEARINGS) * Math.PI * 2 + r() * 0.3,
      rad: 1.95 + r() * 0.45,
      y: -0.2 + r() * 0.7,
      speed: 0.12 + r() * 0.1,
      push: new THREE.Vector3(),
    }));
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), w: new THREE.Vector3(), c: new THREE.Color(), ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit: new THREE.Vector3(), look: new THREE.Vector3() }), []);
  const live = useRef({ night: dark ? 1 : 0, yaw: 0, yawV: 0, pitch: 0, pitchV: 0, run: 0, rippleT: -1, dropped: false, cam: new THREE.Vector3(0, 1, 12) });

  useEffect(() => { live.current.target = dark ? 1 : 0; }, [dark]);

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = clock.elapsedTime;
    const L = live.current;
    const { appear, drop, assemble, settle } = machine.intro;
    const p = machine.p;
    const fold = ease(smooth(0, 1, p));

    // --- Theme: the light sweeps across and the materials change with it (about 0.9 s).
    L.night = damp(L.night, L.target ?? 0, 4.2, dt);
    const n = L.night;
    machine.night = n;
    mixColor(m.metal.color, 'metal', n); m.metal.roughness = mixNum('metalRough', n);
    mixColor(m.chrome.color, 'chrome', n); m.chrome.roughness = mixNum('chromeRough', n);
    mixColor(m.glass.color, 'glass', n);
    mixColor(m.sphere.color, 'sphere', n); m.sphere.emissiveIntensity = mixNum('sphereGlow', n);
    m.core.emissiveIntensity = mixNum('coreGlow', n) * 0.35;
    m.glow.opacity = mixNum('coreGlow', n) * 0.16 * assemble;
    if (reflector.current) mixColor(reflector.current.color, 'base', n);
    key.current.intensity = mixNum('key', n);
    mixColor(key.current.color, 'keyColor', n);
    const sweep = n * Math.PI;
    key.current.position.set(Math.cos(Math.PI - sweep) * 7, 6.5 - Math.sin(sweep) * 2.2, 5 - n * 6);
    fill.current.intensity = mixNum('fill', n);
    const panel = (ref, name, colorName) => {
      const c = ref.current.material.color;
      if (colorName) mixColor(c, colorName, n); else c.set(n > 0.5 ? '#dfe6ff' : '#fff6ea');
      c.multiplyScalar(mixNum(name, n));
    };
    mixColor(panels.cyc.current.material.color, 'cyc', n);
    panel(panels.soft, 'soft'); panel(panels.stripA, 'strip'); panel(panels.stripB, 'strip'); panel(panels.rim, 'rim', 'rimColor');

    // --- Where the machine sits: right of the words on wide screens, under them on phones,
    // and aside (and smaller) as the page moves into Experience.
    const wide = size.width / size.height > 1.15;
    const baseX = wide ? 3.0 : 0;
    const baseY = wide ? -0.15 : -2.35;
    const baseS = wide ? 0.84 : 0.6;
    group.current.position.set(
      lerp(baseX, wide ? -3.4 : 0, fold),
      lerp(baseY, wide ? 1.9 : 1.2, fold),
      lerp(0, -1.5, fold),
    );
    group.current.scale.setScalar(lerp(baseS, baseS * 0.78, fold) * lerp(0.92, 1, settle));

    // Drag: a limited turn while held, a damped spring back to the composed frame on release.
    if (machine.drag.active) {
      L.yaw = damp(L.yaw, machine.drag.yaw, 14, dt); L.yawV = 0;
      L.pitch = damp(L.pitch, machine.drag.pitch, 14, dt); L.pitchV = 0;
    } else {
      L.yawV += (-L.yaw * 40 - L.yawV * 7) * dt; L.yaw += L.yawV * dt;
      L.pitchV += (-L.pitch * 40 - L.pitchV * 7) * dt; L.pitch += L.pitchV * dt;
    }
    spin.current.rotation.set(0.08 + L.pitch, -0.35 + L.yaw + fold * 1.1 + Math.sin(t * 0.15) * 0.04 * assemble, 0);

    // --- Camera: settles into the hero frame; the pointer moves it a little.
    const px = machine.pointer.over ? machine.pointer.x : 0;
    const py = machine.pointer.over ? machine.pointer.y : 0;
    const dist = (wide ? 12 : 14.5) + (1 - settle) * 2.2;
    L.cam.set(px * 0.55, 0.55 - py * 0.3 + (1 - settle) * 0.8, dist);
    camera.position.lerp(L.cam, 1 - Math.exp(-5 * dt));
    tmp.look.set(wide ? 0.9 : 0, wide ? 0 : -0.6, 0);
    camera.lookAt(tmp.look);

    // --- The rings: scattered → a nested gimbal turning slowly → flat and concentric (scroll).
    const ringAligned = [
      [Math.PI / 2, 0, 0],
      [Math.PI / 2 + 0.55, 0.25, 0],
      [Math.PI / 2 - 0.4, -0.5, 0.2],
    ];
    rings.forEach((ref, i) => {
      const s = parts.rings[i];
      const k = joinOf(assemble, s.delay);
      const o = ref.current;
      o.position.copy(s.pos).multiplyScalar(1 - k);
      const turn = t * (0.18 + i * 0.07) * (i % 2 ? -1 : 1) * k * (1 - fold);
      const [ax, ay, az] = ringAligned[i];
      o.rotation.set(
        lerp(lerp(s.rot.x, ax, k), Math.PI / 2, fold) + (i === 1 ? turn : 0),
        lerp(lerp(s.rot.y, ay, k), 0, fold) + (i === 0 ? turn : 0),
        lerp(lerp(s.rot.z, az, k), 0, fold) + (i === 2 ? turn : 0),
      );
      o.scale.setScalar(lerp(0.6, 1, k));
    });

    // Core and its glow.
    const coreK = smooth(0.1, 0.6, assemble);
    core.current.scale.setScalar(lerp(0.4, 1, ease(coreK)));
    core.current.rotation.y = t * 0.2;
    glow.current.scale.setScalar(1 + Math.sin(t * 1.6) * 0.04);

    // Chambers: three glass cylinders standing round the back of the core.
    chambers.forEach((ref, i) => {
      const s = parts.chambers[i];
      const k = joinOf(assemble, s.delay);
      const a = Math.PI * (1.15 + i * 0.35);
      const r = lerp(1.05, 1.3, fold);
      tmp.v.set(Math.cos(a) * r, BASE_Y + 0.52, Math.sin(a) * r);
      ref.current.position.copy(s.pos).lerp(tmp.v, k);
      ref.current.rotation.set(s.rot.x * (1 - k), s.rot.y * (1 - k), s.rot.z * (1 - k));
    });

    // Rails and lift tube.
    const railK = joinOf(assemble, parts.rails.delay * 0.5);
    railGroup.current.position.copy(parts.rails.pos).multiplyScalar(1 - railK);
    railGroup.current.rotation.set(parts.rails.rot.x * (1 - railK), parts.rails.rot.y * (1 - railK), parts.rails.rot.z * (1 - railK));
    railGroup.current.scale.setScalar(lerp(0.7, 1, railK));
    const liftK = joinOf(assemble, parts.lift.delay);
    lift.current.position.set(Math.cos(LIFT_ANGLE) * RAIL_R, (TOP_Y + BASE_Y) / 2 + 0.1, Math.sin(LIFT_ANGLE) * RAIL_R).lerp(parts.lift.pos, 1 - liftK);
    lift.current.rotation.set(parts.lift.rot.x * (1 - liftK), 0, parts.lift.rot.z * (1 - liftK));

    // --- The cobalt sphere: appears, drops onto the surface (a ripple), then, once the
    // machine stands, runs the circuit: down the spiral through the gates, up the lift tube.
    const sp = sphere.current;
    sp.visible = appear > 0.01;
    sp.scale.setScalar(lerp(0.2, 1, ease(appear)));
    const restY = BASE_Y + SPHERE_R;
    const start = tmp.w.set(0.35, 2.6, 1.6);
    const landed = tmp.v.set(0.35, restY, 1.6);
    if (drop < 1) {
      sp.position.set(start.x, lerp(start.y, landed.y, drop * drop), start.z);
      L.dropped = false;
    } else if (assemble < 1) {
      if (!L.dropped) { L.dropped = true; L.rippleT = t; }
      // Rolls to the foot of the lift tube while the parts gather.
      tmp.hit.set(Math.cos(LIFT_ANGLE) * RAIL_R, restY, Math.sin(LIFT_ANGLE) * RAIL_R);
      sp.position.copy(landed).lerp(tmp.hit, ease(smooth(0.35, 1, assemble)));
    } else {
      if (!L.dropped) { L.dropped = true; }
      // One circuit every 9 s: 6.5 s down the spiral, 2.5 s up the lift.
      L.run = (L.run + dt / 9) % 1;
      const u = L.run;
      if (u < 0.28) {
        const k = ease(u / 0.28);
        sp.position.set(Math.cos(LIFT_ANGLE) * RAIL_R, lerp(restY, TOP_Y + 0.13, k), Math.sin(LIFT_ANGLE) * RAIL_R);
      } else {
        const k = (u - 0.28) / 0.72;
        PATH.getPoint(k * k * 0.35 + k * 0.65, sp.position);
        sp.position.y += 0.13;
      }
    }
    if (L.rippleT >= 0) {
      const k = (t - L.rippleT) / 1.4;
      if (k > 1) L.rippleT = -1;
      ripple.current.position.set(landed.x, BASE_Y + 0.012, landed.z);
      ripple.current.scale.setScalar(0.2 + k * 2.6);
      m.ripple.opacity = (1 - k) * 0.45;
    } else {
      m.ripple.opacity = 0;
    }

    // Gates: little plates on the spiral that swing open as the sphere comes by.
    gates.forEach((ref, i) => {
      const s = parts.gates[i];
      const k = joinOf(assemble, s.delay);
      const gt = 0.33 + i * 0.33;
      PATH.getPoint(gt, tmp.v);
      ref.current.position.copy(s.pos).lerp(tmp.v, k);
      if (k < 1) {
        ref.current.rotation.set(s.rot.x * (1 - k), s.rot.y * (1 - k), s.rot.z * (1 - k));
      } else {
        // Standing across the rail, facing along it.
        PATH.getPoint(gt + 0.01, tmp.w);
        spin.current.localToWorld(tmp.w);
        ref.current.lookAt(tmp.w);
      }
      const u = (L.run - 0.28) / 0.72;
      const near = assemble >= 1 ? Math.exp(-(((u - gt) * 14) ** 2)) : 0;
      ref.current.rotateX(-near * 1.2);
    });

    // Bearings: orbit slowly; the pointer pushes the nearest ones aside.
    let hit = null;
    if (machine.pointer.over) {
      tmp.ray.setFromCamera({ x: machine.pointer.x, y: -machine.pointer.y }, camera);
      if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)) hit = group.current.worldToLocal(tmp.hit.clone());
    }
    bearingData.forEach((b, i) => {
      const k = smooth(0.2 + i * 0.04, 0.9, assemble);
      const a = b.a + t * b.speed * k;
      tmp.v.set(Math.cos(a) * b.rad, b.y + Math.sin(a * 2) * 0.12, Math.sin(a) * b.rad);
      if (hit) {
        tmp.w.copy(tmp.v).sub(hit);
        const d = tmp.w.length();
        const f = Math.max(0, 1 - d / 1.4) * 0.55;
        b.push.lerp(tmp.w.normalize().multiplyScalar(f), 1 - Math.exp(-8 * dt));
      } else {
        b.push.multiplyScalar(Math.exp(-4 * dt));
      }
      dummy.position.copy(tmp.v).add(b.push).lerp(tmp.w.set((i - 4) * 0.7, 2.4, 1.5), 1 - k);
      dummy.scale.setScalar(k);
      dummy.updateMatrix();
      bearings.current.setMatrixAt(i, dummy.matrix);
    });
    bearings.current.instanceMatrix.needsUpdate = true;
  });

  const ringR = [1.05, 1.36, 1.68];
  return (
    <>
      <ambientLight intensity={0.15} />
      <directionalLight ref={key} position={[-7, 6.5, 5]} intensity={2.6} />
      <directionalLight ref={fill} position={[4, 2, 6]} intensity={0.5} />
      <Environment frames={Infinity} resolution={high ? 256 : 96}>
        <Panels refs={panels} />
      </Environment>

      <group ref={group}>
        <group ref={spin}>
          {/* The surface: reflective on wide screens, a polished disc on phones. */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BASE_Y, 0]}>
            <circleGeometry args={[2.75, Math.round(96 * seg)]} />
            {high ? (
              <MeshReflectorMaterial ref={reflector} resolution={512} mirror={0.35} mixBlur={0.9} blur={[300, 100]} mixStrength={1.1} roughness={0.6} metalness={0.25} color="#d9d6cf" depthScale={0} />
            ) : (
              <meshPhysicalMaterial ref={reflector} metalness={0.85} roughness={0.18} color="#d9d6cf" />
            )}
          </mesh>
          <mesh ref={ripple} rotation={[-Math.PI / 2, 0, 0]} material={m.ripple}>
            <ringGeometry args={[0.24, 0.27, 64]} />
          </mesh>

          {/* The core. */}
          <group ref={core}>
            <mesh material={m.core}>
              <sphereGeometry args={[0.42, Math.round(64 * seg), Math.round(48 * seg)]} />
            </mesh>
            <mesh material={m.metal} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.45, 0.02, 12, Math.round(96 * seg)]} />
            </mesh>
            <mesh ref={glow} material={m.glow}>
              <sphereGeometry args={[0.62, 24, 16]} />
            </mesh>
          </group>

          {/* Three concentric rings. */}
          {ringR.map((r, i) => (
            <mesh key={r} ref={rings[i]} material={m.metal}>
              <torusGeometry args={[r, 0.038, Math.round(24 * seg) + 6, Math.round(180 * seg)]} />
            </mesh>
          ))}

          {/* Glass chambers, each holding a floating bead. */}
          {chambers.map((ref, i) => (
            <group key={i} ref={ref}>
              <mesh material={m.glass}>
                <cylinderGeometry args={[0.17, 0.17, 1.0, Math.round(48 * seg), 1, true]} />
              </mesh>
              <mesh material={m.metal} position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.175, 0.018, 8, 48]} />
              </mesh>
              <mesh material={m.metal} position={[0, -0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.175, 0.018, 8, 48]} />
              </mesh>
              <mesh material={m.chrome} position={[0, 0.05 * (i - 1), 0]}>
                <sphereGeometry args={[0.07, 24, 16]} />
              </mesh>
            </group>
          ))}

          {/* The double rail and the lift tube. */}
          <group ref={railGroup}>
            <mesh geometry={railGeo[0]} material={m.chrome} />
            <mesh geometry={railGeo[1]} material={m.chrome} />
          </group>
          <group ref={lift}>
            <mesh material={m.glass}>
              <cylinderGeometry args={[0.2, 0.2, TOP_Y - BASE_Y + 0.25, Math.round(40 * seg), 1, true]} />
            </mesh>
            <mesh material={m.metal} position={[0, (TOP_Y - BASE_Y + 0.25) / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.205, 0.022, 8, 48]} />
            </mesh>
          </group>

          {/* Gates. */}
          {gates.map((ref, i) => (
            <mesh key={i} ref={ref} material={m.metal}>
              <torusGeometry args={[0.2, 0.018, 8, 32, Math.PI]} />
            </mesh>
          ))}

          {/* Bearings. */}
          <instancedMesh ref={bearings} args={[undefined, m.chrome, BEARINGS]} frustumCulled={false}>
            <sphereGeometry args={[0.055, 20, 14]} />
          </instancedMesh>

          {/* The cobalt sphere. */}
          <mesh ref={sphere} material={m.sphere} visible={false}>
            <sphereGeometry args={[SPHERE_R, Math.round(48 * seg), Math.round(32 * seg)]} />
          </mesh>

          {high && <ContactShadows position={[0, BASE_Y + 0.005, 0]} scale={7} blur={2.4} far={3.5} opacity={dark ? 0.55 : 0.32} resolution={512} frames={Infinity} />}
        </group>
      </group>
    </>
  );
}

export default function Machine({ tier, dark, active, onLost }) {
  return (
    <Canvas
      className="mh-gl"
      dpr={tier === 'high' ? [1, 2] : [1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 30, near: 0.1, far: 80, position: [0, 1.7, 14] }}
      frameloop={active ? 'always' : 'never'}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost?.(); }, { once: true });
      }}
      aria-hidden="true"
    >
      <Sculpture tier={tier} dark={dark} />
    </Canvas>
  );
}
