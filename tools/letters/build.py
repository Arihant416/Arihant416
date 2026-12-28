"""Cuts the name into solid letters for the landing page.

Reads the site's own Fraunces, flattens the outlines, gives each glyph depth and a soft edge,
and writes src/stage/letters.js (positions and normals as packed bytes). Run it again only if
the name or the typeface changes:

    pip install fonttools brotli shapely mapbox_earcut numpy
    python tools/letters/build.py
"""
import base64, json, sys
from pathlib import Path
import mapbox_earcut as earcut
import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from shapely.geometry import LinearRing, MultiPolygon, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

ROOT = Path(__file__).resolve().parents[2]
NAME = 'Arihant Jain'
OPSZ, WGHT = 84, 520      # between the text and the display cut: elegant, but able to stand up
DEPTH, EDGE = 0.17, 0.011  # of an em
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


def polys(g):
    return [orient(p) for p in (g.geoms if isinstance(g, MultiPolygon) else [g]) if p.area > 1]


def rings(p):
    return [np.array(p.exterior.coords[:-1])] + [np.array(r.coords[:-1]) for r in p.interiors]


def cut(p):
    rs = rings(p)
    pts = np.concatenate(rs)
    ends = np.cumsum([len(r) for r in rs]).astype(np.uint32)
    return pts, earcut.triangulate_float64(pts, ends).reshape(-1, 3)


def solid(name):
    s = shape_of(name)
    d, e = DEPTH * UPM / 2, EDGE * UPM
    inner = s.buffer(-e, join_style=2, mitre_limit=2.5)
    P, Nn, I = [], [], []

    def add(pos, nor, tri):
        base = len(P)
        P.extend(pos)
        Nn.extend(nor)
        I.extend((np.asarray(tri) + base).reshape(-1).tolist())

    # the face
    for p in polys(inner):
        pts, tri = cut(p)
        add([(x, y, d) for x, y in pts], [(0, 0, 1)] * len(pts), tri)
    # the soft edge between the face and the side
    edge = s.boundary
    for p in polys(s.difference(inner)):
        pts, tri = cut(p)
        pos, nor = [], []
        for x, y in pts:
            q = Point(x, y)
            if edge.distance(q) < 0.6:  # on the outline
                near = nearest_points(inner, q)[0]
                v = np.array([x - near.x, y - near.y])
                v = v / (np.hypot(*v) or 1)
                pos.append((x, y, d - e))
                nor.append((v[0] * 0.8, v[1] * 0.8, 0.6))
            else:
                near = nearest_points(edge, q)[0]
                v = np.array([near.x - x, near.y - y])
                v = v / (np.hypot(*v) or 1)
                pos.append((x, y, d))
                nor.append((v[0] * 0.3, v[1] * 0.3, 0.95))
        add(pos, nor, tri)
    # the sides
    for p in polys(s):
        for r in rings(p):
            n = len(r)
            seg = np.roll(r, -1, 0) - r
            nrm = np.stack([seg[:, 1], -seg[:, 0]], 1) / np.maximum(np.hypot(seg[:, 0], seg[:, 1]), 1e-9)[:, None]
            for i in range(n):
                j, prev, nxt = (i + 1) % n, nrm[i - 1], nrm[(i + 1) % n]
                a = nrm[i] + prev if nrm[i] @ prev > 0.72 else nrm[i]
                b = nrm[i] + nxt if nrm[i] @ nxt > 0.72 else nrm[i]
                a, b = a / np.hypot(*a), b / np.hypot(*b)
                add([(*r[i], -d), (*r[j], -d), (*r[j], d - e), (*r[i], d - e)], [(*a, 0), (*b, 0), (*b, 0), (*a, 0)], [[0, 1, 2], [0, 2, 3]])
    P, Nn, I = np.array(P) / UPM, np.array(Nn, float), np.array(I).reshape(-1, 3)
    # every triangle faces outwards
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    flip = (f * Nn[I].sum(1)).sum(1) < 0
    I[flip] = I[flip][:, [0, 2, 1]]
    # weld equal vertices
    key = np.concatenate([np.round(P * 16000), np.round(Nn * 60)], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return P[first], Nn[first], back.reshape(-1)[I]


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

blob, shapes, spots, x = bytearray(), {}, [], 0
for i, ch in enumerate(NAME):
    g = cmap[ord(ch)]
    if ch != ' ':
        if ch not in shapes:
            P, Nn, I = solid(g)
            v = np.zeros(len(P), dtype=[('p', '<i2', 4), ('n', 'i1', 4)])
            v['p'][:, :3] = np.round(np.clip(P, -1.99, 1.99) * 16384)
            v['n'][:, :3] = np.round(Nn / np.linalg.norm(Nn, axis=1)[:, None] * 127)
            shapes[ch] = {'at': len(blob), 'v': len(P), 'i': int(I.size), 'w': [round(float(P[:, 0].min()), 4), round(float(P[:, 0].max()), 4)], 'h': [round(float(P[:, 1].min()), 4), round(float(P[:, 1].max()), 4)]}
            blob += v.tobytes() + I.astype('<u2').tobytes()
            blob += b'\0' * (-len(blob) % 4)
        spots.append([ch, round(x / UPM, 4)])
    x += font['hmtx'][g][0] + (kern.get((ch, NAME[i + 1]), 0) if i + 1 < len(NAME) else 0)
print(kern, {k: (s['v'], s['i'] // 3) for k, s in shapes.items()}, len(blob), 'width', x / UPM, file=sys.stderr)
(ROOT / 'src/stage').mkdir(parents=True, exist_ok=True)
(ROOT / 'src/stage/letters.js').write_text(
    '// Made by tools/letters/build.py from Fraunces: do not edit by hand.\n'
    '// Each glyph: `v` vertices of 12 bytes (place in ems as 4 x int16 / 16384, normal as 4 x int8),\n'
    '// then `i` uint16 indices, from byte `at`. `spots` are the letters of the name and their x.\n'
    f'export const cap = {font["OS/2"].sCapHeight / UPM};\nexport const depth = {DEPTH};\n'
    f'export const spots = {json.dumps(spots)};\nexport const shapes = {json.dumps(shapes)};\n'
    f"export const bytes = '{base64.b64encode(bytes(blob)).decode()}';\n")
