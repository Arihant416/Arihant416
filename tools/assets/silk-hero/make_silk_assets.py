#!/usr/bin/env python3
"""Procedural, reproducible assets for the Silk hero concept.

Run from the repo root:

    python3 tools/assets/silk-hero/make_silk_assets.py

Writes into src/silk/assets/:

  silk-weave.webp            128x128 tileable 8-shaft satin weave (grayscale, 50% grey = neutral).
                             Used by the CSS curtain and by the WebGL shader with the same
                             hard-light blend, so the DOM curtain and the GL curtain match.
  silk-still-portrait.webp   Pre-rendered light map of the banner hanging at rest (desktop,
  silk-still-landscape.webp  phone). 50% grey = neutral, hard-light over the dye colour.
                             Shown for reduced motion, low-end devices, no WebGL and over-budget
                             frames. Lit from the upper right (the sun); the night theme mirrors it,
                             because the moon sits on the left.

The fold model and light constants below must stay in step with FOLD_* / LIGHT_* in
src/silk/engine.js: the still is what the live cloth looks like at rest.

Deterministic: fixed seeds, no time or platform input. Requires Pillow and numpy.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'src' / 'silk' / 'assets'

# --- shared with src/silk/engine.js ---------------------------------------------------
FOLD_AMP = 5.0         # px of depth at the rail
FOLD_COUNT = 3         # folds across the banner
FOLD_PHASE = 0.15
FOLD_SOFTEN = 0.55     # folds soften toward the weighted hem: 1 - 0.55 v
EDGE_ROLL = 3.0        # px the selvedges roll back
EDGE_REACH = 14.0      # px
POCKET = 16.0          # px rod pocket at the top
STITCH_Y = 19.0        # px stitch line under the pocket
KD, KS, SHINE = 1.35, 0.5, 36.0
LIGHT = np.array([0.55, -0.45, 0.70])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def weave_tile(size=128, seed=416):
    """8-shaft satin (counter 3): long warp floats give silk its sheen; sparse binding points."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:size, 0:size].astype(np.float64)
    warp = (x // 2).astype(int)          # 2 px threads, 64 across the tile
    weft = (y // 2).astype(int)
    bind = ((warp * 3) % 8) == (weft % 8)
    # Each warp float is a little cylinder: bright in the middle of the thread, darker at its edges.
    across = (x % 2) / 1.0
    float_shade = 0.02 * np.cos((across - 0.5) * np.pi)
    v = np.where(bind, -0.04, float_shade)
    # Slubs: weft threads vary in thickness. Periodic in y so the tile repeats seamlessly.
    rows = rng.normal(0.0, 1.0, size // 2)
    rows = np.convolve(np.tile(rows, 3), np.ones(3) / 3, mode='same')[size // 2: size]
    v += 0.009 * rows[weft]
    # Very low frequency mottling, built from whole-period sines so it tiles.
    for k, (fx, fy, amp) in enumerate([(1, 2, 0.010), (3, 1, 0.008), (2, 3, 0.006)]):
        ph = rng.uniform(0, 2 * np.pi, 2)
        v += amp * np.sin(2 * np.pi * fx * x / size + ph[0]) * np.sin(2 * np.pi * fy * y / size + ph[1])
    img = np.clip(0.5 + v, 0, 1)
    return Image.fromarray((img * 255).round().astype(np.uint8), 'L')


def fold_depth(u, v, w):
    z = FOLD_AMP * (1 - FOLD_SOFTEN * v) * (
        np.sin(2 * np.pi * (FOLD_COUNT * u + FOLD_PHASE))
        + 0.35 * np.sin(2 * np.pi * (2.1 * FOLD_COUNT * u + 0.3))
    )
    px = u * w
    z -= EDGE_ROLL * (np.exp(-px / EDGE_REACH) + np.exp(-(w - px) / EDGE_REACH))
    return z


def still(css_w, css_h, scale):
    """Light map of the resting drape, sampled at `scale` pixels per CSS px."""
    W, H = int(css_w * scale), int(css_h * scale)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
    u = (xx + 0.5) / W
    v = (yy + 0.5) / H
    z = fold_depth(u, v, css_w)
    # Slopes in CSS px.
    dzdx = np.gradient(z, axis=1) * scale
    dzdy = np.gradient(z, axis=0) * scale
    n = np.stack([-dzdx, -dzdy, np.ones_like(z)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    diff = n @ LIGHT - LIGHT[2]
    half = LIGHT + np.array([0, 0, 1.0])
    half /= np.linalg.norm(half)
    spec = np.clip(n @ half, 0, 1) ** SHINE - half[2] ** SHINE
    s = 0.5 + 0.5 * (KD * diff + KS * spec)
    # Rod pocket: the cloth folds over the rail, a touch darker, with a stitch line under it.
    ypx = v * css_h
    xpx = u * css_w
    s -= 0.06 * (ypx < POCKET)
    stitch = (np.abs(ypx - STITCH_Y) < 0.6) & ((xpx % 8) < 4.8) & (xpx > 6) & (xpx < css_w - 6)
    s += 0.16 * stitch
    # The hem is turned and sewn: a darker band at the bottom.
    s -= 0.05 * (ypx > css_h - 10)
    return Image.fromarray((np.clip(s, 0, 1) * 255).round().astype(np.uint8), 'L')


def save(img, name, **kw):
    path = OUT / name
    img.save(path, 'WEBP', **kw)
    print(f'{name:28s} {img.size[0]}x{img.size[1]}  {path.stat().st_size / 1024:.1f} KB')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    save(weave_tile(), 'silk-weave.webp', lossless=True, method=6)
    # Nominal banner sizes (CSS px) at the two layouts; CSS stretches them to the live slot.
    save(still(400, 500, 1.5), 'silk-still-portrait.webp', quality=82, method=6)
    save(still(360, 132, 2.0), 'silk-still-landscape.webp', quality=82, method=6)


if __name__ == '__main__':
    main()
