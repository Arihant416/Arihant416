// Geometry shared by SunsetHorizon (the in-page horizon scene) and SunsetSky (the sun/moon).
// Keep in sync with tools/assets/sunset-depth/generate.py and ./horizon.css.

// The near ridge's crest is at or above this fraction of the scene height (B) at both ends of
// the scene, where the sun (light, right) and the moon (dark, left) go down.
export const RIDGE = 0.62;
// The body is hidden this many radii under that line (a little margin for anti-aliasing).
export const HIDE_RADII = 1.25;
// The far ridge's crest where the bodies go down (u = 0.08 and 0.92 of the scene width) is at
// about this fraction of B. The pin starts with the body just clear of it, so the whole
// sunset happens while the scene is held still.
export const FAR_CREST = 0.38;
export const CLEAR_RADII = 1.4;

/**
 * Where the sticky scene's top edge is on screen, from cached document offsets and the live
 * viewport height (no layout reads). The wrapper is [room P][scene B] and the scene is
 * `position: sticky; bottom: 0`, so its document top is clamp(scrollY + vh - B, top, top + P).
 */
export function sceneTopOnScreen(scrollY, viewportHeight, band) {
  const docTop = Math.min(band.top + band.room, Math.max(band.top, scrollY + viewportHeight - band.height));
  return docTop - scrollY;
}

/** Scroll positions at which the scene pins to the viewport bottom and lets go again. */
export function pinRange(viewportHeight, band) {
  const start = band.top + band.height - viewportHeight;
  return [start, start + band.room];
}

/** Cached geometry of the horizon wrapper, measured on resize only. */
export function measureBand(element) {
  if (!element) return null;
  const scene = element.querySelector('.sunset-horizon__scene');
  const room = element.querySelector('.sunset-horizon__room');
  if (!scene || !room) return null;
  return {
    top: window.scrollY + element.getBoundingClientRect().top,
    height: scene.offsetHeight,
    room: room.offsetHeight,
  };
}
