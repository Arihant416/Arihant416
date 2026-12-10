#!/usr/bin/env python3
"""Generate the fallback displacement maps for the liquid-glass header.

The site builds these maps at runtime from a canvas (src/glass/lensMap.js), sized to the
element and the device pixel ratio. These committed copies are used only when canvas
generation fails. The maths here mirrors lensMap.js exactly; change both together.

Lens profile (Motion Prompt #257 "Liquid glass", MIT (c) 2026 Shohei Ohtaki): magnify about
the pill's core 1.22x from 13 px in, 1.38x from 7 px in and 1.7x in the outer ring of #257's
58 px bar (R = 29 px), stored as fractions of R and interpolated between the three values.

Encoding: R = x shift, G = y shift, 128 = no shift; value = 255 * (0.5 - n * shift / 0.84),
where n is the outward normal from the core and shift is the inward sampling distance in R.
The SVG filter sets feDisplacementMap scale = 0.84 * R(px), so the channel maps back to pixels.

Output: lossless WebP (lossy compression would add noise to the displacement):
  src/glass/maps/lens-cap-left.webp   64 x 128
  src/glass/maps/lens-cap-right.webp  64 x 128
  src/glass/maps/lens-column.webp      1 x 128

Usage: python3 tools/assets/liquid-glass/generate_lens_maps.py  (needs Pillow)
"""

import math
from pathlib import Path

from PIL import Image

RIM, MID, INNER = 1.7, 1.38, 1.22
MID_DEPTH, INNER_DEPTH = 7 / 29, 13 / 29
MAP_RANGE = 0.84
SIZE = 128

OUT = Path(__file__).resolve().parents[3] / 'src' / 'glass' / 'maps'


def zoom_at_depth(depth):
    if depth >= INNER_DEPTH:
        return INNER
    if depth >= MID_DEPTH:
        return MID + (INNER - MID) * (depth - MID_DEPTH) / (INNER_DEPTH - MID_DEPTH)
    return RIM + (MID - RIM) * max(0.0, depth) / MID_DEPTH


def inward_shift(r):
    rr = min(max(r, 0.0), 1.0)
    return rr * (1 - 1 / zoom_at_depth(1 - rr))


def js_round(value):
    # Math.round semantics (half up), so both generators agree to the bit.
    return int(math.floor(value + 0.5))


def encode(component, shift):
    return js_round(255 * (0.5 - component * shift / MAP_RANGE))


def circle(size):
    image = Image.new('RGB', (size, size))
    pixels = image.load()
    radius = size / 2
    edge = 1 + 1.5 / radius
    for y in range(size):
        for x in range(size):
            dx = x + 0.5 - radius
            dy = y + 0.5 - radius
            distance = math.hypot(dx, dy)
            r = distance / radius
            if r > edge or distance == 0:
                pixels[x, y] = (128, 128, 128)
            else:
                shift = inward_shift(r)
                pixels[x, y] = (encode(dx / distance, shift), encode(dy / distance, shift), 128)
    return image


def column(size):
    image = Image.new('RGB', (1, size))
    pixels = image.load()
    radius = size / 2
    for y in range(size):
        dy = y + 0.5 - radius
        pixels[0, y] = (128, encode(math.copysign(1, dy), inward_shift(abs(dy) / radius)), 128)
    return image


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    full = circle(SIZE)
    half = SIZE // 2
    outputs = {
        'lens-cap-left.webp': full.crop((0, 0, half, SIZE)),
        'lens-cap-right.webp': full.crop((half, 0, SIZE, SIZE)),
        'lens-column.webp': column(SIZE),
    }
    for name, image in outputs.items():
        path = OUT / name
        image.save(path, 'WEBP', lossless=True, quality=100, method=6)
        print(f'{path.relative_to(OUT.parents[2])}  {image.size[0]}x{image.size[1]}  {path.stat().st_size} bytes')


if __name__ == '__main__':
    main()
