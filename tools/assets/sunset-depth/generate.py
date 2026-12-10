#!/usr/bin/env python3
"""Generate the "Sunset scroll, with depth" assets (concept/sunset-depth).

Run from the repo root:  python3 tools/assets/sunset-depth/generate.py

Everything is procedural and seeded, so the output is byte-for-byte reproducible.
No photos, no third-party images. Outputs (written to src/sunset/depth/):

  horizon-far.svg           far ridge silhouette    (CSS mask, stretched to its layer box)
  horizon-mid.svg           middle ridge silhouette (CSS mask, stretched)
  horizon-near.svg          near ridge silhouette   (CSS mask, stretched)
  horizon-structures.svg    data-centre roofline + lattice radio mast on a small plinth
                            (CSS mask, fixed aspect 400 x 250)
  horizon-static-light.svg  the whole horizon composed in one file, light palette
  horizon-static-dark.svg   the same, dark palette with the beacon lit
                            (used when motion is off: reduced motion, low-end, Save-Data)
  grain.webp                96 x 96 tileable film grain (alpha), dithers the dark gradients

The silhouettes are pure shape (black on transparent); colour comes from CSS, so one file
serves both themes. Geometry contract shared with src/sunset/depth/geometry.js and
src/sunset/depth/horizon.css (keep in sync):

  * Ridge files are drawn in a 1600 x 330 box that maps to the ridge layer box:
    1.08 x scene width (4% bleed each side, so pointer parallax never shows an edge) and
    1.32 x scene height B (the extra 0.32 B lets the far layers slide up without a gap).
    In viewBox units B = 250, so a crest at y = 0.6 B is y = 150.
  * The near ridge crest is at or above 0.62 B at both ends (u < 0.16 and u > 0.84 of the
    scene width): that is where the sun (light, right) and the moon (dark, left) set.
  * horizon-structures.svg is 400 x 250; its base line is y = 160 (0.64 of the box) and the
    beacon (mast tip) is at (320, 18) = 80% / 7.2% of the drawing. Its box is the right half
    of the scene (right edge 96%, top 8.8%, height 80%), drawn with "contain" anchored right
    and centred vertically, so on desktop the base line sits on 0.088 + 0.64 x 0.8 = 0.6 B.
"""

from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "src" / "sunset" / "depth"

VB_W, VB_H, B = 1600, 330, 250  # ridge viewBox; B = scene height in viewBox units
BLEED = 0.04  # layer box = scene width * (1 + 2 * BLEED)
STEP = 8  # crest sample spacing in viewBox units

# Palette (must match the custom properties in src/sunset/depth/horizon.css).
PALETTE = {
    "light": {
        "far": "#e5d2c9", "mid": "#d8bcb2", "near": "#c8a79e",
        "glow": "#f6c48a", "glow_alpha": 0.55, "sky": None, "beacon": None,
    },
    "dark": {
        "far": "#1b2440", "mid": "#151c33", "near": "#101523",
        "glow": "#2b3a66", "glow_alpha": 0.7, "sky": ("#101523", "#1a2340"), "beacon": "#ff6a55",
    },
}


def band_x(u: float) -> float:
    """Scene-relative x (0..1, may go slightly outside) -> ridge viewBox x."""
    return (u + BLEED) / (1 + 2 * BLEED) * VB_W


def smoothstep(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def interp(keys: list[tuple[float, float]], u: float) -> float:
    """Smoothstep interpolation through (u, height) keys."""
    if u <= keys[0][0]:
        return keys[0][1]
    for (u0, h0), (u1, h1) in zip(keys, keys[1:]):
        if u0 <= u <= u1:
            return h0 + (h1 - h0) * smoothstep((u - u0) / (u1 - u0))
    return keys[-1][1]


def crest(fn) -> list[tuple[float, float]]:
    """Sample a crest function y = fn(u) (in B units) densely across the layer box."""
    pts = []
    for x in range(0, VB_W + STEP, STEP):
        u = x / VB_W * (1 + 2 * BLEED) - BLEED
        pts.append((float(min(x, VB_W)), fn(u) * B))
    return pts


def path_d(points: list[tuple[float, float]], bottom: float) -> str:
    """Closed silhouette: Catmull-Rom through the (monotonic-x) crest points, down to bottom."""
    pts = [points[0]] + points + [points[-1]]
    d = [f"M{points[0][0]:.0f} {bottom:.0f}", f"L{points[0][0]:.0f} {points[0][1]:.1f}"]
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d.append(f"C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.0f} {p2[1]:.1f}")
    d.append(f"L{points[-1][0]:.0f} {bottom:.0f}Z")
    return "".join(d)


def bumps(seed: int, count: int, lo: float, hi: float, width: tuple[float, float],
          height: tuple[float, float]):
    """Seeded gaussian bumps (u0, sigma, h) to roughen a crest without kinks."""
    rnd = random.Random(seed)
    return [(rnd.uniform(lo, hi), rnd.uniform(*width), rnd.uniform(*height)) for _ in range(count)]


def bump_sum(items, u: float) -> float:
    return sum(h * math.exp(-((u - u0) / s) ** 2) for u0, s, h in items)


# --- crests (heights in B units, measured from the top of the scene) ----------------------

FAR_KEYS = [(-0.05, 0.47), (0.06, 0.40), (0.15, 0.31), (0.22, 0.36), (0.31, 0.43), (0.40, 0.37),
            (0.48, 0.29), (0.55, 0.33), (0.63, 0.42), (0.72, 0.38), (0.80, 0.30), (0.88, 0.35),
            (0.96, 0.42), (1.05, 0.45)]
FAR_BUMPS = bumps(16, 26, -0.05, 1.05, (0.008, 0.02), (0.006, 0.018))

MID_KEYS = [(-0.05, 0.55), (0.05, 0.50), (0.14, 0.47), (0.25, 0.53), (0.36, 0.56), (0.46, 0.50),
            (0.57, 0.46), (0.68, 0.52), (0.78, 0.55), (0.88, 0.51), (0.97, 0.48), (1.05, 0.50)]
MID_BUMPS = bumps(73, 18, -0.05, 1.05, (0.01, 0.03), (0.004, 0.012))

# Left hill (the moon sets behind it in dark), a saddle, then a long gentle rise that the
# data-centre plinth sits on (the sun sets behind it in light).
NEAR_KEYS = [(-0.05, 0.58), (0.03, 0.55), (0.11, 0.51), (0.18, 0.52), (0.27, 0.58), (0.37, 0.64),
             (0.47, 0.65), (0.57, 0.62), (0.68, 0.605), (0.80, 0.60), (0.90, 0.605), (0.97, 0.61),
             (1.05, 0.60)]
NEAR_BUMPS = bumps(416, 16, 0.0, 0.42, (0.004, 0.01), (0.003, 0.008))  # low scrub on the hill


def far_crest(u: float) -> float:
    return interp(FAR_KEYS, u) - bump_sum(FAR_BUMPS, u)


def mid_crest(u: float) -> float:
    return interp(MID_KEYS, u) - bump_sum(MID_BUMPS, u)


def near_crest(u: float) -> float:
    return interp(NEAR_KEYS, u) - bump_sum(NEAR_BUMPS, u)


# --- structures ---------------------------------------------------------------------------

def structures_body() -> str:
    """Data-centre hall + lattice mast in a 400 x 250 box, base line y = 160, on a plinth."""
    parts = []
    base = 160
    # Plinth: a low mound under the buildings whose shoulders fall below the box, so it
    # merges into whatever the near ridge is doing under it at any viewport width.
    plinth = [(0, 250), (0, 214)]
    for x in range(10, 400, 10):
        t = x / 400
        lift = smoothstep((t - 0.0) / 0.14) * smoothstep((1 - t) / 0.08)
        plinth.append((x, 214 - (214 - base - 2) * lift))
    plinth += [(400, 214), (400, 250)]
    parts.append('<path d="M' + "L".join(f"{x:.0f} {y:.1f}" for x, y in plinth) + 'Z"/>')
    # Data centre: long low hall, parapet, rooftop chillers, a stair/lift core, an exhaust stack.
    parts.append(f'<rect x="58" y="128" width="214" height="{base - 128 + 4}"/>')
    parts.append('<rect x="54" y="125" width="222" height="5"/>')
    for x in (76, 104, 132, 160):
        parts.append(f'<rect x="{x}" y="117" width="20" height="9" rx="1.5"/>')
    parts.append('<rect x="214" y="108" width="26" height="20"/>')
    parts.append('<rect x="248" y="113" width="3" height="13"/>')
    parts.append(f'<rect x="272" y="140" width="30" height="{base - 140 + 4}"/>')
    # Mast: tapering lattice from y = 160 (half-width 9) to y = 28 (half-width 1.6).
    cx, top, half_base, half_top = 320, 28, 9.0, 1.6

    def half(y: float) -> float:
        t = (base - y) / (base - top)
        return half_base + (half_top - half_base) * t

    legs = (f"M{cx - half_base:.1f} {base + 2}L{cx - half_top:.1f} {top}"
            f"M{cx + half_base:.1f} {base + 2}L{cx + half_top:.1f} {top}")
    braces = []
    ys = [base - i * 16.5 for i in range(9)]
    for y0, y1 in zip(ys, ys[1:]):
        braces.append(f"M{cx - half(y0):.1f} {y0:.1f}L{cx + half(y1):.1f} {y1:.1f}")
        braces.append(f"M{cx + half(y0):.1f} {y0:.1f}L{cx - half(y1):.1f} {y1:.1f}")
        braces.append(f"M{cx - half(y1):.1f} {y1:.1f}L{cx + half(y1):.1f} {y1:.1f}")
    parts.append(f'<path d="{legs}" fill="none" stroke="#000" stroke-width="2.6" stroke-linecap="round"/>')
    parts.append(f'<path d="{"".join(braces)}" fill="none" stroke="#000" stroke-width="1.3"/>')
    parts.append(f'<rect x="{cx - 0.9}" y="14" width="1.8" height="{top - 14 + 1}"/>')  # whip
    parts.append(f'<circle cx="{cx}" cy="18" r="2.4"/>')  # beacon housing
    # Microwave dishes (region-to-region links) and an equipment hut at the foot.
    parts.append(f'<ellipse cx="{cx - 9}" cy="74" rx="4.2" ry="6.4"/>')
    parts.append(f'<ellipse cx="{cx + 8}" cy="96" rx="3.6" ry="5.6"/>')
    parts.append(f'<rect x="{cx + 12}" y="146" width="22" height="{base - 146 + 4}"/>')
    return "".join(parts)


# --- writers ------------------------------------------------------------------------------

def mask_svg(view_w: int, view_h: int, body: str, stretch: bool) -> str:
    par = ' preserveAspectRatio="none"' if stretch else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w} {view_h}"{par}>{body}</svg>\n'


def ridge_path(fn) -> str:
    return path_d(crest(fn), VB_H)


def static_svg(theme: str) -> str:
    """The composed horizon at rest (no parallax offsets), one file per theme.

    No root viewBox: as a CSS background with background-size 100% 100% the percentages
    below resolve against the scene box, so ridges stretch while the structures keep their
    aspect (nested <svg> with its own viewBox and xMaxYMax meet), exactly like the live DOM.
    """
    pal = PALETTE[theme]
    defs = [
        '<radialGradient id="g" cx="0.5" cy="0.5" r="0.5">'
        f'<stop offset="0" stop-color="{pal["glow"]}" stop-opacity="{pal["glow_alpha"]}"/>'
        f'<stop offset="1" stop-color="{pal["glow"]}" stop-opacity="0"/></radialGradient>'
    ]
    body = []
    if pal["sky"]:
        top, bottom = pal["sky"]
        defs.append('<linearGradient id="s" x1="0" y1="0" x2="0" y2="1">'
                    f'<stop offset="0" stop-color="{top}"/><stop offset="0.62" stop-color="{bottom}"/>'
                    f'<stop offset="1" stop-color="{bottom}"/></linearGradient>')
        body.append('<rect width="100%" height="100%" fill="url(#s)"/>')
    # Afterglow where the body set: right for the sun (light), left for the moon (dark).
    gx = "92%" if theme == "light" else "8%"
    body.append(f'<ellipse cx="{gx}" cy="50%" rx="34%" ry="46%" fill="url(#g)"/>')
    box = 'x="-4%" y="0" width="108%" height="132%" viewBox="0 0 1600 330" preserveAspectRatio="none"'
    for name, fn in (("far", far_crest), ("mid", mid_crest), ("near", near_crest)):
        body.append(f'<svg {box}><path fill="{pal[name]}" d="{ridge_path(fn)}"/></svg>')
    # Structures: same box as the live CSS (.sunset-horizon__structures): right edge at 96%,
    # half the scene wide, 80% of its height, top at 8.8% so that when the drawing is
    # height-limited (desktop) its base line (0.64 of the box) lands on 0.6 B. On narrow
    # screens meet shrinks it and YMid keeps it on its plinth, which reaches below the crest.
    body.append('<svg x="46%" y="8.8%" width="50%" height="80%" viewBox="0 0 400 250" '
                f'preserveAspectRatio="xMaxYMid meet" fill="{pal["near"]}" stroke="{pal["near"]}">'
                f'{structures_body().replace(chr(34) + "#000" + chr(34), chr(34) + pal["near"] + chr(34))}')
    if pal["beacon"]:
        body.append(f'<circle cx="320" cy="18" r="9" fill="{pal["beacon"]}" opacity="0.22"/>'
                    f'<circle cx="320" cy="18" r="2.6" fill="{pal["beacon"]}"/>')
    body.append("</svg>")
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" '
            f'preserveAspectRatio="none"><defs>{"".join(defs)}</defs>{"".join(body)}</svg>\n')


def write(name: str, text: str) -> None:
    path = OUT / name
    path.write_text(text)
    print(f"{name:26s} {path.stat().st_size:6d} B")


def grain(size: int = 96, seed: int = 2302) -> None:
    """Half the pixels carry a light or dark speck at 2-9% alpha; the rest are clear."""
    rnd = random.Random(seed)
    img = Image.new("LA", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            if rnd.random() < 0.5:
                px[x, y] = (255 if rnd.random() < 0.5 else 0, rnd.randint(6, 24))
            else:
                px[x, y] = (128, 0)
    path = OUT / "grain.webp"
    img.convert("RGBA").save(path, "WEBP", quality=40, method=6)
    print(f"{'grain.webp':26s} {path.stat().st_size:6d} B")


def check_contract() -> None:
    """The sun/moon hide just under 0.62 B at the scene edges; fail loudly if a crest drifts."""
    for u in [i / 100 for i in range(0, 17)] + [i / 100 for i in range(84, 101)]:
        assert near_crest(u) <= 0.62, f"near crest at u={u:.2f} is {near_crest(u):.3f} B (> 0.62)"
    for fn, name in ((far_crest, "far"), (mid_crest, "mid"), (near_crest, "near")):
        lo = min(fn(u / 200) for u in range(-10, 211))
        assert lo >= 0.25, f"{name} crest rises to {lo:.3f} B; far layers need 0.24 B headroom"


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    check_contract()
    for name, fn in (("far", far_crest), ("mid", mid_crest), ("near", near_crest)):
        write(f"horizon-{name}.svg", mask_svg(VB_W, VB_H, f'<path d="{ridge_path(fn)}"/>', True))
    write("horizon-structures.svg", mask_svg(400, 250, structures_body(), False))
    for theme in ("light", "dark"):
        write(f"horizon-static-{theme}.svg", static_svg(theme))
    grain()


if __name__ == "__main__":
    main()
