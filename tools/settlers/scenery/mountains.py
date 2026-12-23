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
from kit import Model, Vector, apply, blanket, ease, mix, noise, obj, pack, reset, rgb, rings, terrain, tube, weather  # noqa: E402

TAU = math.pi * 2
DEEP, ROCK, LIGHT = rgb('#353c4b'), rgb('#737c8a'), rgb('#d3d2cc')
WARM, MOSS, GROUND = rgb('#a2968a'), rgb('#6b7f4a'), rgb('#85898a')
SNOW, SNOW_SHADE = rgb('#ffffff'), rgb('#a9c4e2')
WOOD, WOOD_DARK, WOOD_LIGHT = rgb('#8a6239'), rgb('#4a301b'), rgb('#b98a55')


def fbm(p, k=4):
    return sum(noise.noise(p * 2 ** i) / 2 ** i for i in range(k))


def stone(seed, moss=0.0, light=1.0, fine=1.0):
    """Painted rock: dark in the cracks, pale on the edges the sun catches, in soft bands.
    fine: more than 1 packs the same markings onto a smaller rock."""
    off = Vector((seed * 3.1, seed * 1.7, 0))

    def paint(p, n, s, i):
        band = noise.noise(Vector((p.x * 3, p.y * 3, p.z * 22)) * fine + off)
        c = mix(DEEP, ROCK, s * 1.25 - 0.15 + band * 0.25)
        c = mix(c, WARM, 0.35 + noise.noise(p * 9 * fine + off) * 0.7)
        c = mix(c, LIGHT, (n.z - 0.4) * 0.9 + (s - 0.8) * 1.4 + band * 0.25)
        c = c * light
        if moss:  # grass creeping up from the foot
            c = mix(c, MOSS, min(0.75, (moss - p.z) / moss * 0.9 + noise.noise(p * 26 + off) * 0.6))
            c = mix(c, GROUND * (0.75 + 0.25 * s), 1.5 - p.z / moss * 2.0 + noise.noise(p * 30 + off) * 0.35)  # and the foot is the ground's own colour
        return c
    return paint


def sculpt(seed, summits):
    """The peaks' rock, in full detail. summits: (x, y, height, radius) of each top; the skin is the highest of them all."""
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
            best = max(best, h * (ease(1 - d, 0.13) * (0.8 + 0.2 * (1 - min(1, d))) - 0.014) if d < 1.75 else -1)  # the foot runs out into the ground
        if best <= 0:
            return best
        rough = fbm(Vector((x * 14, y * 14, 0)) + off) * 0.05 * min(1, best / 0.1)
        z = best + rough * (1 - best / high * 0.5)
        step = 0.052                                                       # broken into ledges
        q = z / step
        ledge = math.floor(q) + min(1.0, (q % 1) * 1.9) ** 1.5
        return z + (ledge * step - z) * 0.4 * min(1.0, z / 0.09)

    return terrain('rock', height, max(math.hypot(x, y) + r * 1.55 for x, y, _, r in summits), 180)


def mountain(name, seed, summits, snow, tris):
    """snow: how far up the tallest summit the snow begins (0 to 1)."""
    m = Model(name)
    off = Vector((seed * 2.3, seed * 5.1, seed * 0.7))
    rock, faces = sculpt(seed, summits)
    line = max(h for _, _, h, _ in summits) * snow  # a ragged one
    cap = blanket('snow', rock, faces, lambda w, q: w.z + noise.noise(w * 20 + off) * 0.075 + (q.z - 0.6) * 0.1 > line, tris * 0.38)
    if cap:
        m.add(cap, lambda p, q, s, i: mix(SNOW_SHADE, SNOW, s * 1.5 - 0.35 + q.z * 0.35))
    apply(rock, 'DECIMATE', ratio=tris * (0.62 if cap else 1) / (len(faces) * 2))
    m.add(rock, stone(seed, 0.075), smooth=28)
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
        if r > 0.025:
            weather(o, seed + x * 50, r * 1.7, tris / len(lumps))
        else:
            apply(o, 'DECIMATE', ratio=tris / len(lumps) / len(o.data.polygons))
        m.add(o, stone(seed, 0.012, 1.0, 2.6), smooth=28)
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
    return rings('slab', loops, True, True)


def crags(m, seed, summits, tris, k, at=(0, 0, 0), front=None):
    """Outcrops with all the detail of the peaks: carved at the size of one, then shrunk to k.
    front: nothing comes further forward (-y) than this."""
    rock, faces = sculpt(seed, summits)
    apply(rock, 'DECIMATE', ratio=tris / (len(faces) * 2))
    for v in rock.data.vertices:
        v.co = v.co * k + Vector(at)
        if front is not None:
            v.co.y = max(v.co.y, front)
    paint = stone(seed, 0.03)
    m.add(rock, lambda p, n, s, i: paint((p - Vector(at)) / k, n, s, i), smooth=28)
    return m


def ledges(name, seed, plates):
    """Bare bedrock: broad flat plates, stepped one on another. plates: (x, y, z, width, depth, thickness)"""
    rnd = random.Random(seed)
    m = Model(name)
    for x, y, z, w, d, t in plates:
        o = slab(rnd, x, y, z - 0.008, w, d, t + 0.008, rnd.uniform(-0.4, 0.4), sides=7)
        m.add(weather(o, seed + x * 50, w * 0.9, 40 + w * d * 9000, 0.2), stone(seed, 0.006, 0.8, 2.4), smooth=28)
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
            loop.append((math.cos(a) * r, max(-0.042, math.sin(a) * r * 0.95), 0.125 * t ** 0.8 * (1 + 0.1 * (1 - t) * math.sin(a * 3)) - 0.004))
        loops.append(loop)
    m.add(weather(rings('mound', loops, True, True), 5, 0.13, 420), stone(5, 0.03, 1.0, 2.2), smooth=28)
    # crags piled over and behind it
    crags(m, 17, [(0, 0, 0.42, 0.27), (0.2, -0.06, 0.28, 0.18), (-0.2, -0.04, 0.32, 0.2), (0.08, 0.14, 0.26, 0.18), (-0.12, 0.13, 0.25, 0.16)], 1000, 0.38, (0, 0.052, 0), -0.04)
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
        mountain('peakTall', 3, [(0, 0, 0.56, 0.235), (0.12, 0.03, 0.33, 0.15), (-0.12, -0.02, 0.27, 0.14)], 0.42, 2000),
        mountain('peakTwin', 11, [(-0.06, 0, 0.43, 0.2), (0.09, 0.02, 0.34, 0.17)], 0.47, 1600),
        mountain('peakHorn', 19, [(0.02, 0, 0.5, 0.21), (-0.13, 0.02, 0.24, 0.15), (0.13, -0.05, 0.2, 0.13), (0.06, 0.1, 0.27, 0.14)], 0.5, 1900),
        mountain('peakRidge', 27, [(-0.16, 0.0, 0.3, 0.16), (-0.03, 0.02, 0.38, 0.17), (0.1, 0.0, 0.33, 0.16), (0.2, -0.03, 0.22, 0.13)], 0.5, 2000),
        mountain('foothill', 6, [(0, 0, 0.17, 0.15), (0.08, 0.03, 0.11, 0.1)], 9, 640),
        boulder('boulder', 2, 320, ((0, 0, 0.05, 1.1), (0.055, 0.02, 0.028, 1))),
        boulder('scree', 5, 240, ((0, 0, 0.018, 1), (0.035, 0.012, 0.012, 1), (-0.02, 0.03, 0.014, 0.9), (0.01, -0.035, 0.01, 1), (-0.04, -0.012, 0.009, 1))),
        crags(Model('crag'), 21, [(0, 0, 0.35, 0.21), (0.17, 0.05, 0.27, 0.17), (-0.15, 0.06, 0.22, 0.16), (0.03, -0.14, 0.16, 0.14)], 800, 0.36),
        crags(Model('cragLow'), 13, [(0, 0, 0.27, 0.17), (0.15, -0.03, 0.2, 0.14), (-0.14, 0.05, 0.17, 0.13), (0.05, 0.14, 0.13, 0.11)], 500, 0.36),
        ledges('ledge', 7, [(0, 0, 0, 0.12, 0.075, 0.02), (-0.05, 0.022, 0.018, 0.062, 0.05, 0.026), (0.075, -0.035, 0, 0.055, 0.045, 0.034), (-0.075, 0.03, 0.04, 0.032, 0.03, 0.02), (0.03, 0.055, 0, 0.05, 0.04, 0.03)]),
        mine(),
    ], out, '// Settlers — the mountains\' models. Made by tools/settlers/scenery/mountains.py (Blender):\n// change that and run it again rather than editing this.\n')
