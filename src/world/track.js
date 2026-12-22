// Shared, frame-read state for the 3D site. `s` is where the reader is in the deck: the page
// index (0 opening … 5 contact) plus how far the middle of the screen has gone through it.
export const track = { s: 0 };

const media = (query) => typeof window !== 'undefined' && window.matchMedia?.(query).matches;

// Motion is on unless the visitor asked for less, or forced colours are in use.
export const motionAllowed = () => !media('(prefers-reduced-motion: reduce)') && !media('(forced-colors: active)');

// The WebGL world is for wide screens with a real pointer and a GPU context; phones and
// tablets get the lighter pulses (RoutePulse.jsx).
export function sceneAllowed() {
  if (typeof window === 'undefined') return false;
  if (!media('(min-width: 1024px)') || media('(forced-colors: active)')) return false;
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

// The two palettes' scene colours, read from the page so the world follows the theme.
export function readPalette(el) {
  const cs = getComputedStyle(el || document.documentElement);
  const get = (name) => cs.getPropertyValue(name).trim();
  return {
    bg: get('--w-bg'),
    line: get('--w-line'),
    node: get('--w-node'),
    accent: get('--w-accent'),
    glow: get('--w-glow'),
    bad: get('--w-bad'),
    ok: get('--w-ok'),
    robot: get('--w-robot'),
  };
}
