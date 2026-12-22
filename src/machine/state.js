// Shared, frame-read state for the opening's machine. The DOM side (MachineHero.jsx) writes it;
// the WebGL side (Machine.jsx) reads it on every frame, never through React.
export const machine = {
  // The entrance, each 0 → 1: the sphere appears, drops, the parts align, the camera settles.
  intro: { appear: 0, drop: 0, assemble: 0, settle: 0 },
  // How far the page has scrolled through the opening (0 at the top, 1 when Experience is up).
  p: 0,
  // The pointer over the page, -1 … 1 on each axis; `over` while it is on the page.
  pointer: { x: 0, y: 0, over: false },
  // Dragging the sculpture: a limited turn that springs back when released.
  drag: { active: false, yaw: 0, pitch: 0 },
  // The fraction of a second since the theme changed, for the light's sweep.
  night: 0,
};

const media = (query) => typeof window !== 'undefined' && window.matchMedia?.(query).matches;

export const motionAllowed = () => !media('(prefers-reduced-motion: reduce)');

// Which version of the sculpture this device gets:
// - 'high': the full sculpture (glass with real refraction, reflections, soft shadows);
// - 'mid': phones and tablets with a GPU (simpler glass and geometry, lower resolution);
// - 'still': a pre-rendered picture of the sculpture, for reduced motion, forced colours,
//   low-memory devices, Save-Data and browsers without WebGL.
export function machineTier() {
  if (typeof window === 'undefined') return 'still';
  if (!motionAllowed() || media('(forced-colors: active)')) return 'still';
  if (navigator.connection?.saveData || navigator.deviceMemory <= 3) return 'still';
  let gl = false;
  try {
    const canvas = document.createElement('canvas');
    gl = !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch { gl = false; }
  if (!gl) return 'still';
  return media('(min-width: 1024px) and (pointer: fine)') ? 'high' : 'mid';
}
