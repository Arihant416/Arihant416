#!/usr/bin/env python3
"""Generate the Pour scroll assets (reproducible: fixed seed, no inputs).

    python3 tools/assets/pour-scroll/make_assets.py

Writes, next to the code that uses them:
  src/pour/tide-caustics.webp  256x256 tileable caustic web, white with alpha. The tide canvas
                               lays it over the liquid as a repeating pattern (lighter streaks only,
                               so it can never lower text contrast in light mode; in dark mode its
                               strength is capped by --pour-caustic-alpha in src/pour/pour.css).
  src/pour/tide-still.svg      The static fallback frame: the tide's surface at t = 0 (Motion Prompt
                               #165 wave numbers), used as a mask on the footer's top edge when the
                               live tide is off (reduced motion, low-end, Save-Data, over budget).

Needs Python 3 and Pillow only.
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'src' / 'pour'
SIZE = 256


def worley_edges(cells, seed):
    """Periodic cellular noise: distance between the two nearest feature points (F2 - F1).
    Small values sit on cell borders, which is where caustic light gathers."""
    rnd = random.Random(seed)
    step = SIZE / cells
    pts = [[(i * step + rnd.random() * step, j * step + rnd.random() * step) for j in range(cells)] for i in range(cells)]
    out = [0.0] * (SIZE * SIZE)
    k = 2 * math.pi / SIZE
    for y0 in range(SIZE):
        for x0 in range(SIZE):
            # Periodic domain warp (whole cycles per tile) bends the cell walls into the
            # curved, uneven lines of real caustics instead of a straight crackle.
            x = x0 + 9 * math.sin(k * 2 * y0 + seed) + 4 * math.sin(k * 5 * (x0 + y0))
            y = y0 + 9 * math.sin(k * 3 * x0 + seed * 0.5) + 4 * math.sin(k * 4 * (x0 - y0))
            ci = math.floor(x / step)
            cj = math.floor(y / step)
            f1 = f2 = 1e9
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    i, j = ci + di, cj + dj
                    px, py = pts[i % cells][j % cells]
                    # unwrap the neighbour across the tile edge so the result tiles seamlessly
                    px += (i - i % cells) * step
                    py += (j - j % cells) * step
                    d = math.hypot(px - x, py - y)
                    if d < f1:
                        f1, f2 = d, f1
                    elif d < f2:
                        f2 = d
            out[y0 * SIZE + x0] = (f2 - f1) / step
    return out


def caustics():
    coarse = worley_edges(6, 416)
    fine = worley_edges(11, 2302)
    vals = []
    for c, f in zip(coarse, fine):
        v = math.exp(-c / 0.07) * 0.85 + math.exp(-f / 0.05) * 0.22
        vals.append(min(1.0, v))
    alpha = Image.new('L', (SIZE, SIZE))
    alpha.putdata([round(v * 140) for v in vals])  # peak alpha 0.55
    # Blur on a 3x3 tiling, then crop the centre, so the softening stays seamless.
    big = Image.new('L', (SIZE * 3, SIZE * 3))
    for i in range(3):
        for j in range(3):
            big.paste(alpha, (i * SIZE, j * SIZE))
    big = big.filter(ImageFilter.GaussianBlur(1.6))
    alpha = big.crop((SIZE, SIZE, SIZE * 2, SIZE * 2))
    img = Image.new('RGBA', (SIZE, SIZE), (255, 255, 255, 0))
    img.putalpha(alpha)
    path = OUT / 'tide-caustics.webp'
    img.save(path, 'WEBP', quality=72, alpha_quality=60, method=6)
    return path


# Motion Prompt #165 (Animated shape divider) wave numbers, frozen at phase a = 0.
def front(x, a=0.0):
    return 9 * math.sin(2 * math.pi * x / 300 - a) + 3.5 * math.sin(2 * math.pi * x / 110 + 2 * a + 0.5)


def back(x, a=0.0):
    return 8 * math.sin(2 * math.pi * x / 260 + a + 1) + 4 * math.sin(2 * math.pi * x / 130 - 2 * a)


def still_svg():
    width, height = 3300, 40  # 3300 = a whole number of both front wavelengths (300, 110)
    front_base, back_base = 26, 16

    def path(fn, base):
        pts = ' L'.join(f'{x} {base + fn(x):.1f}' for x in range(0, width + 1, 10))
        return f'M0 {height} L{pts} L{width} {height} Z'

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">'
        f'<path fill="#000" fill-opacity=".45" d="{path(back, back_base)}"/>'
        f'<path fill="#000" d="{path(front, front_base)}"/>'
        '</svg>\n'
    )
    p = OUT / 'tide-still.svg'
    p.write_text(svg)
    return p


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for p in (caustics(), still_svg()):
        print(f'{p.relative_to(ROOT)}  {p.stat().st_size / 1024:.1f} KB')
