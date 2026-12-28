"""Draws the name for the landing page.

Reads the site's own Fraunces, flattens the outlines, cuts each letter's face into triangles, works out
how far its soft edge reaches in, and writes src/stage/letters.js. src/stage/solid.js makes solids of
that in the browser: it is a tenth of their size. Run it again only if the name or the typeface changes:

    pip install fonttools brotli shapely mapbox_earcut numpy
    python tools/letters/build.py
"""
import json, sys
from pathlib import Path
import mapbox_earcut as earcut
import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from shapely.geometry import LinearRing, MultiPolygon, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[2]
NAME = 'Arihant Jain'
OPSZ, WGHT = 84, 520      # between the text and the display cut: elegant, but able to stand up
DEPTH, SLOPE = 0.17, 0.011 # of an em: how deep a letter is, how wide its soft edge
STEPS = 9                 # straight pieces per curve

font = instantiateVariableFont(TTFont(ROOT / 'public/fonts/fraunces-latin-opsz-wght.woff2'), {'opsz': OPSZ, 'wght': WGHT})
UPM, cmap, glyphs = font['head'].unitsPerEm, font.getBestCmap(), font.getGlyphSet()


def contours(name):
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    out, cur = [], []
    for op, pts in pen.value:
        if op == 'moveTo':
            cur = [pts[0]]
        elif op == 'lineTo':
            cur.append(pts[0])
        elif op == 'qCurveTo':
            pts = list(pts)
            if pts[-1] is None:  # a contour with no on-curve point
                pts = pts[:-1]
                start = tuple((a + b) / 2 for a, b in zip(pts[-1], pts[0]))
                cur, pts = [start], pts + [start]
            p0 = cur[-1]
            for i, c in enumerate(pts[:-1]):
                end = pts[-1] if i == len(pts) - 2 else tuple((a + b) / 2 for a, b in zip(c, pts[i + 1]))
                for k in range(1, STEPS + 1):
                    t = k / STEPS
                    cur.append(tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * d for a, b, d in zip(p0, c, end)))
                p0 = end
        elif op in ('closePath', 'endPath'):
            out.append(cur)
    return out


def shape_of(name):
    solid, holes = [], []
    for c in contours(name):
        ring = LinearRing(c)
        (holes if ring.is_ccw else solid).append(Polygon(c).buffer(0))
    s = unary_union(solid)
    if holes:
        s = s.difference(unary_union(holes))
    return s.simplify(1.2)


def reach(rs):
    """For every point: how far in, square to the outline, the soft edge ends. Less where the letter is thin."""
    a = np.concatenate(rs).astype(float)
    b = np.concatenate([np.roll(r, -1, 0) for r in rs]).astype(float)
    side = np.stack([b[:, 1] - a[:, 1], a[:, 0] - b[:, 0]], 1)
    side /= np.hypot(*side.T)[:, None]
    out, at = [], 0
    for r in rs:
        for i in range(len(r)):
            here, before = side[at + i], side[at + (i - 1) % len(r)]
            m = here + before
            size = np.hypot(*m)
            d, e, v = -m / size, b - a, a - a[at + i]
            k = d[0] * e[:, 1] - d[1] * e[:, 0]
            with np.errstate(divide='ignore', invalid='ignore'):
                t, w = (v[:, 0] * e[:, 1] - v[:, 1] * e[:, 0]) / k, (v[:, 0] * d[1] - v[:, 1] * d[0]) / k
            met = t[(np.abs(k) > 1e-9) & (t > 1e-3) & (w >= 0) & (w <= 1)]
            out.append(int(round(min(SLOPE * UPM * size / max(1 + here @ before, 0.32), 0.42 * met.min() if len(met) else 9e9))))
        at += len(r)
    return out


def drawn(name):
    """The outlines in whole units, three numbers a point (the step from the last one, and `reach`), and the face's triangles."""
    g, rings, faces, base, every = shape_of(name), [], [], 0, []
    for p in (g.geoms if isinstance(g, MultiPolygon) else [g]):
        if p.area <= 1:
            continue
        p = orient(p)
        rs = [np.round(np.array(r.coords[:-1])).astype(int) for r in (p.exterior, *p.interiors)]
        pts = np.concatenate(rs)
        faces += (earcut.triangulate_float64(pts.astype(float), np.cumsum([len(r) for r in rs]).astype(np.uint32)) + base).tolist()
        base += len(pts)
        every.append(pts)
        far = np.split(np.array(reach(rs)), np.cumsum([len(r) for r in rs])[:-1])
        rings += [np.column_stack([np.concatenate([r[:1], np.diff(r, axis=0)]), f]).reshape(-1).tolist() for r, f in zip(rs, far)]
    return rings, faces, np.concatenate(every)


kern = {}
gpos = font.get('GPOS')
if gpos:
    from fontTools.otlLib.optimize.gpos import compact  # noqa: F401  (only to be sure GPOS parses)
    for lk in gpos.table.LookupList.Lookup:
        for st in lk.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            if st.LookupType != 2:
                continue
            for a, b in zip(NAME, NAME[1:]):
                ga, gb = cmap[ord(a)], cmap[ord(b)]
                if (a, b) in kern or ga not in st.Coverage.glyphs:
                    continue
                if st.Format == 1:
                    ps = st.PairSet[st.Coverage.glyphs.index(ga)]
                    for r in ps.PairValueRecord:
                        if r.SecondGlyph == gb and r.Value1:
                            kern[a, b] = getattr(r.Value1, 'XAdvance', 0) or 0
                else:
                    r = st.Class1Record[st.ClassDef1.classDefs.get(ga, 0)].Class2Record[st.ClassDef2.classDefs.get(gb, 0)]
                    v = getattr(r.Value1, 'XAdvance', 0) if r.Value1 else 0
                    if v:
                        kern[a, b] = v

shapes, spots, x = {}, [], 0
for i, ch in enumerate(NAME):
    g = cmap[ord(ch)]
    if ch != ' ':
        if ch not in shapes:
            rings, face, pts = drawn(g)
            lo, hi = pts.min(0) / UPM, pts.max(0) / UPM
            shapes[ch] = {'w': [round(float(lo[0]), 4), round(float(hi[0]), 4)], 'h': [round(float(lo[1]), 4), round(float(hi[1]), 4)], 'rings': rings, 'face': face}
        spots.append([ch, round(x / UPM, 4)])
    x += font['hmtx'][g][0] + (kern.get((ch, NAME[i + 1]), 0) if i + 1 < len(NAME) else 0)
print(kern, {k: (sum(len(r) for r in s['rings']) // 3, len(s['face']) // 3) for k, s in shapes.items()}, 'width', x / UPM, file=sys.stderr)
(ROOT / 'src/stage').mkdir(parents=True, exist_ok=True)
(ROOT / 'src/stage/letters.js').write_text(
    '// Made by tools/letters/build.py from Fraunces: do not edit by hand.\n'
    '// Each letter: `rings`, its outlines, three numbers a point in units of the font (the step from the last\n'
    '// point, and how far in its soft edge ends), and `face`, the triangles between those points. `spots` are\n'
    '// the letters of the name and their x, in ems.\n'
    f'export const cap = {font["OS/2"].sCapHeight / UPM};\nexport const depth = {DEPTH};\nexport const slope = {SLOPE};\nexport const units = {UPM};\n'
    f'export const spots = {json.dumps(spots, separators=(",", ":"))};\nexport const shapes = {json.dumps(shapes, separators=(",", ":"))};\n')
