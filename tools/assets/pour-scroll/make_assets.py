#!/usr/bin/env python3
"""Generate the Pour scroll assets (reproducible: fixed seed, no inputs).

    python3 tools/assets/pour-scroll/make_assets.py

Writes, next to the code that uses it:
  src/pour/tide-still.svg      The static fallback frame: the tide's surface at t = 0 (Motion Prompt
                               #165 front-wave numbers at the live tide's 0.7 height), used as a mask
                               on the footer's top edge when the live tide is off (reduced motion,
                               low-end, Save-Data, over budget).

(The caustics texture this script used to make is gone: the tide is flat ink now.)

Needs Python 3 and Pillow only.
"""
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'src' / 'pour'


# Motion Prompt #165 (Animated shape divider) front wave, frozen at phase a = 0, at the
# 0.7 height the live tide uses (src/pour/tideEngine.js, WAVE_K).
WAVE_K = 0.7


def front(x, a=0.0):
    return WAVE_K * (9 * math.sin(2 * math.pi * x / 300 - a) + 3.5 * math.sin(2 * math.pi * x / 110 + 2 * a + 0.5))


def still_svg():
    width, height = 3300, 40  # 3300 = a whole number of both front wavelengths (300, 110)
    front_base = 24

    def path(fn, base):
        pts = ' L'.join(f'{x} {base + fn(x):.1f}' for x in range(0, width + 1, 10))
        return f'M0 {height} L{pts} L{width} {height} Z'

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">'
        f'<path fill="#000" d="{path(front, front_base)}"/>'
        '</svg>\n'
    )
    p = OUT / 'tide-still.svg'
    p.write_text(svg)
    return p


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for p in (still_svg(),):
        print(f'{p.relative_to(ROOT)}  {p.stat().st_size / 1024:.1f} KB')
