"""Settlers scenery — the mountain tile's models, made in Blender: ridged peaks with
thick snow, foothills, boulders, scree, and a timbered mine with an ore cart.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/mountains.py

writes web/games/settlers/js/view/models/mountains.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Model, Vector, apply, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402

TAU = math.pi * 2
DEEP, ROCK, LIGHT = rgb('#353c4b'), rgb('#737c8a'), rgb('#d3d2cc')
WARM, MOSS = rgb('#a2968a'), rgb('#6f8f45')
SNOW, SNOW_SHADE = rgb('#ffffff'), rgb('#a9c4e2')
WOOD, WOOD_DARK, WOOD_LIGHT = rgb('#8a6239'), rgb('#4a301b'), rgb('#b98a55')


def fbm(p, k=4):
    return sum(noise.noise(p * 2 ** i) / 2 ** i for i in range(k))


def stone(seed, moss=0.0, light=1.0):
    """Painted rock: dark in the cracks, pale on the edges the sun catches, in soft bands."""
    off = Vector((seed * 3.1, seed * 1.7, 0))

    def paint(p, n, s, i):
        band = noise.noise(Vector((p.x * 3, p.y * 3, p.z * 22)) + off)
        c = mix(DEEP, ROCK, s * 1.25 - 0.15 + band * 0.25)
        c = mix(c, WARM, 0.35 + noise.noise(p * 9 + off) * 0.7)
        c = mix(c, LIGHT, (n.z - 0.4) * 0.9 + (s - 0.8) * 1.4 + band * 0.25)
        c = c * light
        if moss:  # grass creeping up from the foot
            c = mix(c, MOSS, (moss - p.z) / moss * 1.3 + noise.noise(p * 26 + off) * 0.5)
        return c
    return paint


def mountain(name, seed, summits, snow, tris):
    """summits: (x, y, height, radius) of each top; the skin is the highest of them all.
    snow: how far up the tallest one the snow begins (0 to 1)."""
    m = Model(name)
    rnd = random.Random(seed)
    off = Vector((seed * 2.3, seed * 5.1, seed * 0.7))
    shape = [(x, y, h, r, rnd.random() * TAU, rnd.choice((4, 5))) for x, y, h, r in summits]
    high = max(h for _, _, h, _ in summits)

    def height(x, y):
        best = -1.0
        for cx, cy, h, r, turn, ribs in shape:
            dx, dy = x - cx, y - cy
            a, d = math.atan2(dy, dx), math.hypot(dx, dy) / r
            wander = noise.noise(Vector((dx * 9, dy * 9, 3)) + off) * 0.9
            t = abs(((a + turn + wander * d) * ribs / TAU) % 1 - 0.5) * 2     # 1 on a rib, 0 in a gully
            d /= 0.72 + 0.34 * t
            best = max(best, h * (1 - d) * (0.8 + 0.2 * (1 - min(1, d))) if d < 1.3 else -1)
        if best <= 0:
            return best
        rough = fbm(Vector((x * 14, y * 14, 0)) + off) * 0.05 * min(1, best / 0.1)
        z = best + rough * (1 - best / high * 0.5)
        step = 0.052                                                       # broken into ledges
        q = z / step
        ledge = math.floor(q) + min(1.0, (q % 1) * 1.9) ** 1.5
        return z * 0.6 + ledge * step * 0.4

    # the high-detail sculpt, thinned below
    n, size = 150, max(math.hypot(x, y) + r * 1.1 for x, y, _, r in summits)
    grid, verts, faces = {}, [], []
    hs = [[height(-size + 2 * size * i / n, -size + 2 * size * j / n) for j in range(n + 1)] for i in range(n + 1)]

    def at(i, j):
        if (i, j) not in grid:
            grid[i, j] = len(verts)
            verts.append((-size + 2 * size * i / n, -size + 2 * size * j / n, max(-0.012, hs[i][j])))
        return grid[i, j]
    for i in range(n):
        for j in range(n):
            if max(hs[i][j], hs[i + 1][j], hs[i][j + 1], hs[i + 1][j + 1]) > -0.004:
                faces.append((at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)))
    rock = obj('rock', verts, faces)
    apply(rock, 'SMOOTH', factor=0.5, iterations=1)

    # the snow: the same skin above a ragged line, lifted off the rock, its hem tucked in
    line = high * snow
    normal = [v.normal.copy() for v in rock.data.vertices]
    where = [v.co.copy() for v in rock.data.vertices]
    holds = [w.z + noise.noise(w * 20 + off) * 0.075 + (q.z - 0.6) * 0.1 > line for w, q in zip(where, normal)]
    keep = [f for f in faces if all(holds[i] for i in f)]
    # crumbs of snow too small to see just look like dirt
    lead = {}

    def root(i):
        while lead.setdefault(i, i) != i:
            i = lead[i]
        return i
    for f in keep:
        for i in f[1:]:
            lead[root(i)] = root(f[0])
    count = {}
    for f in keep:
        count[root(f[0])] = count.get(root(f[0]), 0) + 1
    keep = [f for f in keep if count[root(f[0])] > 60]
    if keep:
        uses = {}
        for f in keep:
            for a, b in zip(f, f[1:] + f[:1]):
                uses[frozenset((a, b))] = uses.get(frozenset((a, b)), 0) + 1
        hem = {i for e, k in uses.items() if k == 1 for i in e}
        new, sv = {}, []
        for f in keep:
            for i in f:
                if i not in new:
                    new[i] = len(sv)
                    sv.append(where[i] + (normal[i] * -0.006 if i in hem else normal[i] * 0.004 + Vector((0, 0, 0.007))))
        cap = obj('snow', sv, [tuple(new[i] for i in f) for f in keep])
        apply(cap, 'DECIMATE', ratio=min(1, tris * 0.38 / (len(keep) * 2)))
        m.add(cap, lambda p, q, s, i: mix(SNOW_SHADE, SNOW, s * 1.5 - 0.35 + q.z * 0.35))
    apply(rock, 'DECIMATE', ratio=tris * (0.62 if keep else 1) / (len(faces) * 2))
    m.add(rock, stone(seed, 0.06), smooth=28)
    return m


def boulder(name, seed, tris=170, lumps=((0, 0, 0.05, 1),)):
    """Weathered blocks: rough balls with flats knocked off."""
    import bpy
    rnd = random.Random(seed)
    m = Model(name)
    for x, y, r, tall in lumps:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1)
        o = bpy.context.object
        cuts = [(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0.2, 0.8))).normalized(), rnd.uniform(0.62, 0.85)) for _ in range(11)]
        for v in o.data.vertices:
            p = v.co.copy()
            for d, k in cuts:
                over = p.dot(d) - k
                if over > 0:
                    p -= d * over * 0.93
            p *= 1 + 0.05 * noise.noise(p * 2.5 + Vector((seed, 0, 0)))
            v.co = (x + p.x * r, y + p.y * r * 0.85, p.z * r * 0.8 * tall + r * 0.42 * tall)
        apply(o, 'DECIMATE', ratio=tris / len(lumps) / len(o.data.polygons))
        m.add(o, stone(seed, 0.012), smooth=30)
    return m


def slab(rnd, x, y, z, wide, deep, tall, turn, lean=0.0, sides=6):
    """A broken block of stone: an uneven many-sided prism with a chipped top edge."""
    angles = [TAU * (i + rnd.uniform(-0.28, 0.28)) / sides for i in range(sides)]
    reach = [rnd.uniform(0.82, 1.12) for _ in range(sides)]
    tilt, way = rnd.uniform(0.0, 0.22), rnd.random() * TAU
    loops = []
    for k, h in ((1.06, 0.0), (1.0, 0.55), (0.93, 0.86), (0.74, 1.0)):
        loop = []
        for a, r in zip(angles, reach):
            px, py = math.cos(a) * r * k * wide, math.sin(a) * r * k * deep
            top = tall * h * (1 + tilt * math.cos(a - way))
            px += lean * top
            loop.append((x + px * math.cos(turn) - py * math.sin(turn), y + px * math.sin(turn) + py * math.cos(turn), z + top))
        loops.append(loop)
    return rings('slab', loops, cap_end=True)


def outcrop(name, seed, blocks):
    """Jagged blocks thrust up out of the ground, all leaning the same way.
    blocks: (x, y, width, height)"""
    rnd = random.Random(seed)
    m = Model(name)
    for x, y, w, h in blocks:
        m.add(slab(rnd, x, y, -0.012, w, w * rnd.uniform(0.6, 0.8), h + 0.012, 0.5 + rnd.uniform(-0.3, 0.3), 0.28), stone(seed, 0.012), smooth=20)
    return m


def ledges(name, seed, plates):
    """Bare bedrock: broad flat plates, stepped one on another. plates: (x, y, z, width, depth, thickness)"""
    rnd = random.Random(seed)
    m = Model(name)
    for x, y, z, w, d, t in plates:
        m.add(slab(rnd, x, y, z - 0.008, w, d, t + 0.008, rnd.uniform(-0.4, 0.4), sides=7), stone(seed, 0.006, 0.72), smooth=20)
    return m


def beam(a, b, w, seed=0):
    """A squared timber from a to b."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((0, 1, 0))).normalized()
    v = d.cross(u)
    loops = [[p + (u * x + v * y) * w / 2 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in (a, b)]
    return rings('beam', loops, True, True)


def timber(p, n, s, i):
    return mix(WOOD_DARK, mix(WOOD, WOOD_LIGHT, 0.45 + n.z * 0.4 + noise.noise(p * 60) * 0.6), s * 1.2)


IRON, IRON_LIGHT, RUST = rgb('#4a4e56'), rgb('#9aa2ad'), rgb('#8a5236')


def iron(p, n, s, i):
    return mix(IRON * 0.5, mix(IRON, IRON_LIGHT, n.z * 0.8), 0.2 + s)


def mine():
    """A way into the rock, facing -y (the tile's +z): a mound, a timber frame, rails coming
    out over sleepers, and a cart of ore."""
    m = Model('mine')
    off = Vector((4, 2, 8))
    # the mound, with its front cut off flat
    n, loops = 14, []
    for k in range(6):
        t = k / 5
        loop = []
        for i in range(n):
            a = TAU * i / n
            r = 0.135 * math.cos(t * math.pi / 2 * 0.97) ** 0.75 * (1 + 0.3 * noise.noise(Vector((math.cos(a) * 1.6, math.sin(a) * 1.6, t * 3)) + off))
            loop.append((math.cos(a) * r, max(-0.045, math.sin(a) * r * 0.95), 0.145 * t ** 0.8 * (1 + 0.1 * (1 - t) * math.sin(a * 3)) - 0.004))
        loops.append(loop)
    m.add(rings('mound', loops, cap_end=True), stone(5, 0.03), smooth=24)
    # crags breaking through it
    rnd = random.Random(15)
    for x, y, z, w, h, turn in [(-0.075, 0.03, 0, 0.055, 0.15, 0.4), (0.07, 0.045, 0, 0.055, 0.125, -0.5), (0.0, 0.07, 0.02, 0.065, 0.16, 1.2),
                                (-0.092, -0.022, 0, 0.034, 0.08, 0.1), (0.1, -0.012, 0, 0.034, 0.065, 0.2), (0.012, 0.0, 0.08, 0.05, 0.075, 0.3)]:
        m.add(slab(rnd, x, y, z - 0.01, w, w * 0.75, h, turn, 0.12), stone(5, 0.02), smooth=20)
    dark = rgb('#0d0b0c')
    m.add(obj('hole', [(-0.034, -0.049, 0), (0.034, -0.049, 0), (0.03, -0.049, 0.074), (-0.03, -0.049, 0.074)], [(0, 1, 2, 3)]), lambda p, q, s, i: mix(rgb('#33261f'), dark, p.z / 0.03), smooth=False)
    for sx in (-1, 1):
        m.add(beam((sx * 0.04, -0.056, -0.004), (sx * 0.034, -0.056, 0.082), 0.015), timber, smooth=False)
        m.add(beam((sx * 0.036, -0.057, 0.055), (sx * 0.016, -0.057, 0.08), 0.009), timber, smooth=False)
    m.add(beam((-0.055, -0.058, 0.086), (0.055, -0.058, 0.09), 0.017), timber, smooth=False)
    for k in range(5):
        y = -0.068 - k * 0.026
        m.add(beam((-0.03, y, 0.003), (0.03, y + 0.002 * (k % 2), 0.003), 0.008), timber, smooth=False)
    for sx in (-1, 1):
        m.add(beam((sx * 0.018, -0.045, 0.009), (sx * 0.018, -0.185, 0.009), 0.005), iron, smooth=False)
    # the cart
    y0, y1, z0, z1 = -0.158, -0.108, 0.02, 0.05
    box = [[(-0.018, y0 + 0.006, z0), (0.018, y0 + 0.006, z0), (0.018, y1 - 0.006, z0), (-0.018, y1 - 0.006, z0)],
           [(-0.026, y0, z1), (0.026, y0, z1), (0.026, y1, z1), (-0.026, y1, z1)],
           [(-0.022, y0 + 0.004, z1), (0.022, y0 + 0.004, z1), (0.022, y1 - 0.004, z1), (-0.022, y1 - 0.004, z1)],
           [(-0.02, y0 + 0.006, z1 - 0.008), (0.02, y0 + 0.006, z1 - 0.008), (0.02, y1 - 0.006, z1 - 0.008), (-0.02, y1 - 0.006, z1 - 0.008)]]
    m.add(rings('cart', box, True, True), lambda p, q, s, i: mix(RUST * 0.45, mix(RUST, IRON_LIGHT, q.z), 0.3 + s * 0.8), smooth=False)
    for sx in (-1, 1):
        for y in (y0 + 0.013, y1 - 0.013):
            m.add(tube('wheel', [(sx * 0.016, y, 0.018), (sx * 0.022, y, 0.018)], [0.0085, 0.0085], 8), iron, smooth=False)
    rnd = random.Random(8)
    ore = [rgb('#6f7f95'), rgb('#9db0c6'), rgb('#59657a')]
    for k in range(9):
        c = Vector((rnd.uniform(-0.013, 0.013), rnd.uniform(y0 + 0.012, y1 - 0.012), z1 + rnd.uniform(-0.002, 0.006)))
        r = rnd.uniform(0.008, 0.011)
        pts = [c + Vector(d) * r * rnd.uniform(0.8, 1.15) for d in ((1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
        m.add(obj('ore', pts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)]), lambda p, q, s, i, c=ore[k % 3]: c * (0.55 + 0.6 * s), smooth=False)
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/mountains.js')
    pack([
        mountain('peakTall', 3, [(0, 0, 0.56, 0.235), (0.12, 0.03, 0.33, 0.15), (-0.12, -0.02, 0.27, 0.14)], 0.42, 1500),
        mountain('peakTwin', 11, [(-0.06, 0, 0.43, 0.2), (0.09, 0.02, 0.34, 0.17)], 0.47, 1200),
        mountain('foothill', 6, [(0, 0, 0.17, 0.15), (0.08, 0.03, 0.11, 0.1)], 9, 420),
        boulder('boulder', 2, 200, ((0, 0, 0.05, 1.1), (0.055, 0.02, 0.028, 1))),
        boulder('scree', 5, 240, ((0, 0, 0.018, 1), (0.035, 0.012, 0.012, 1), (-0.02, 0.03, 0.014, 0.9), (0.01, -0.035, 0.01, 1), (-0.04, -0.012, 0.009, 1))),
        outcrop('crag', 4, [(0, 0, 0.05, 0.15), (0.055, 0.015, 0.04, 0.1), (-0.05, 0.02, 0.038, 0.085), (0.01, -0.045, 0.034, 0.06), (0.085, -0.02, 0.026, 0.045), (-0.07, -0.025, 0.024, 0.036)]),
        outcrop('cragLow', 9, [(0, 0, 0.046, 0.075), (0.05, -0.01, 0.036, 0.055), (-0.045, 0.012, 0.032, 0.045), (0.02, 0.042, 0.028, 0.034)]),
        ledges('ledge', 7, [(0, 0, 0, 0.12, 0.075, 0.02), (-0.05, 0.022, 0.018, 0.062, 0.05, 0.026), (0.075, -0.035, 0, 0.055, 0.045, 0.034), (-0.075, 0.03, 0.04, 0.032, 0.03, 0.02), (0.03, 0.055, 0, 0.05, 0.04, 0.03)]),
        mine(),
    ], out, '// Settlers — the mountains\' models. Made by tools/settlers/scenery/mountains.py (Blender):\n// change that and run it again rather than editing this.\n')
