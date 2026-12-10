// Motion Prompt #257 · MIT License (c) 2026 Shohei Ohtaki · https://showheyohtaki.github.io/motion-prompt/#257
//
// Displacement maps for the liquid-glass header (#257 "Liquid glass").
//
// #257 bends the backdrop like a lens of water: inside a 58 px rounded bar (R = 29 px) it is
// magnified 1.22x from 13 px in, 1.38x from 7 px in and 1.7x in the outer ring. Those three
// numbers are kept, measured from the bar's core (the centre line of a pill), and stored as
// fractions of R so one map serves every size: the 128 px preloader droplet, the 60 px docked
// bar and the 52 px floating pill. #257 stacks three hard-edged clips; here the zoom is
// interpolated between the same three values so the rings have no visible seams.
//
// A pill is drawn from three images placed by the SVG filter: the left cap, a one-pixel column
// stretched across the straight middle, and the right cap. The straight middle only bends
// vertically, so stretching it is exact and the caps never distort when the pill changes width.
//
// tools/assets/liquid-glass/generate_lens_maps.py implements the same maths and writes the
// committed fallback maps in ./maps (used only if canvas generation fails).

export const LENS = { rim: 1.7, mid: 1.38, inner: 1.22, midDepth: 7 / 29, innerDepth: 13 / 29 };

// The largest inward shift is 0.41 R (at the rim); 0.84 R of range keeps every value inside 2..253.
export const MAP_RANGE = 0.84;

// Per-channel scale for the three displacement passes: a slight chromatic fringe at the rim.
export const FRINGE = [1, 0.96, 0.92];

const zoomAtDepth = (depth) => {
  if (depth >= LENS.innerDepth) return LENS.inner;
  if (depth >= LENS.midDepth) {
    return LENS.mid + ((LENS.inner - LENS.mid) * (depth - LENS.midDepth)) / (LENS.innerDepth - LENS.midDepth);
  }
  return LENS.rim + ((LENS.mid - LENS.rim) * Math.max(0, depth)) / LENS.midDepth;
};

// r: distance from the core in units of R (0 = core, 1 = rim). Returns how far inward (in R)
// the backdrop is sampled, i.e. magnification by zoom about the core.
export const inwardShift = (r) => {
  const rr = Math.min(Math.max(r, 0), 1);
  return rr * (1 - 1 / zoomAtDepth(1 - rr));
};

const encode = (component, shift) => Math.round(255 * (0.5 - (component * shift) / MAP_RANGE));

function circleCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  const data = image.data;
  const radius = size / 2;
  const edge = 1 + 1.5 / radius; // one pixel of rim past the edge keeps anti-aliased pixels bent
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x + 0.5 - radius;
      const dy = y + 0.5 - radius;
      const distance = Math.hypot(dx, dy);
      const r = distance / radius;
      const i = (y * size + x) * 4;
      if (r > edge || distance === 0) {
        data[i] = 128;
        data[i + 1] = 128;
      } else {
        const shift = inwardShift(r);
        data[i] = encode(dx / distance, shift);
        data[i + 1] = encode(dy / distance, shift);
      }
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function columnCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(1, size);
  const radius = size / 2;
  for (let y = 0; y < size; y += 1) {
    const dy = y + 0.5 - radius;
    const i = y * 4;
    image.data[i] = 128;
    image.data[i + 1] = encode(Math.sign(dy), inwardShift(Math.abs(dy) / radius));
    image.data[i + 2] = 128;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

function halfOf(circle, side) {
  const canvas = document.createElement('canvas');
  canvas.width = circle.width / 2;
  canvas.height = circle.height;
  canvas.getContext('2d').drawImage(circle, side === 'left' ? 0 : -circle.width / 2, 0);
  return canvas;
}

const toObjectUrl = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('toBlob failed'))), 'image/png');
});

// Decoding before use means the filter never samples a half-loaded map.
const decoded = (url) => {
  const image = new Image();
  image.src = url;
  return (image.decode ? image.decode() : Promise.resolve()).then(() => url);
};

// size: map height in device pixels (the element's height x devicePixelRatio, capped at 2).
export async function createLensMaps(size) {
  const even = Math.max(16, Math.round(size / 2) * 2);
  const circle = circleCanvas(even);
  const urls = await Promise.all([halfOf(circle, 'left'), columnCanvas(even), halfOf(circle, 'right')].map(toObjectUrl));
  await Promise.all(urls.map(decoded));
  const [left, column, right] = urls;
  return {
    left,
    column,
    right,
    size: even,
    revoke: () => urls.forEach((url) => URL.revokeObjectURL(url)),
  };
}

// Pre-generated 128 px maps (tools/assets/liquid-glass/generate_lens_maps.py).
export function fallbackLensMaps() {
  return {
    left: new URL('./maps/lens-cap-left.webp', import.meta.url).href,
    column: new URL('./maps/lens-column.webp', import.meta.url).href,
    right: new URL('./maps/lens-cap-right.webp', import.meta.url).href,
    size: 128,
    revoke: () => {},
  };
}
