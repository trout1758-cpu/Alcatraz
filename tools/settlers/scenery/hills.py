"""Settlers scenery — the brick hills' models, made in Blender: rain-worn clay hills in
coloured layers with dry turf on top, and a brickworks: a beehive kiln, a clay pit, a
drying shed and piles of bricks.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/hills.py

writes web/games/settlers/js/view/models/hills.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Model, Vector, apply, blanket, ease, mix, noise, obj, pack, reset, rgb, rings, terrain, tube, weather  # noqa: E402

TAU = math.pi * 2
CLAY_DEEP, GROUND = rgb('#6b2c1c'), rgb('#b4613a')
LAYERS = [rgb(c) for c in ('#a8462a', '#d0743f', '#9c3f28', '#eab07a', '#b8502e', '#d98348', '#f2c692')]
TURF_DEEP, TURF, TURF_LIGHT = rgb('#6b6a2c'), rgb('#9a9444'), rgb('#cdbd68')
WOOD, WOOD_DARK, WOOD_LIGHT = rgb('#8a6239'), rgb('#4a301b'), rgb('#b98a55')
BRICKS = [rgb(c) for c in ('#b5492d', '#c65a38', '#a33f28', '#cf6f49', '#bb5234')]


def clay(seed, thick=0.03, foot=0.0):
    """Bands of red, orange and cream clay, lying a little unevenly; dark in the gullies."""
    off = Vector((seed * 2.1, seed * 0.9, 4))

    def paint(p, n, s, i):
        h = (p.z + 0.012 * noise.noise(p * 7 + off) + p.x * 0.06) / thick + seed
        k, t = int(math.floor(h)), h % 1
        c = mix(LAYERS[k % 7], LAYERS[(k + 1) % 7], (t - 0.8) / 0.2)
        c = mix(CLAY_DEEP, c, s * 1.5 - 0.05 + noise.noise(p * 40 + off) * 0.15)
        c = mix(c, rgb('#f0bd90'), (s - 0.85) * 1.2 + (n.z - 0.75) * 0.5)
        if foot:  # the lowest slopes are the ground's own colour
            c = mix(c, GROUND * (0.75 + 0.25 * s), 1.6 - p.z / foot + noise.noise(p * 28 + off) * 0.45)
        return c
    return paint


def hill(name, seed, tops, turf, tris):
    """tops: (x, y, height, radius). Round-shouldered, with gullies the rain has cut.
    turf: how far up the grass starts (0 to 1)."""
    rnd = random.Random(seed)
    off = Vector((seed * 1.3, seed * 2.9, seed * 0.4))
    shape = [(x, y, h, r, rnd.random() * TAU, rnd.choice((7, 8, 9))) for x, y, h, r in tops]

    def height(x, y):
        total = 0.0
        for cx, cy, h, r, turn, ribs in shape:
            dx, dy = x - cx, y - cy
            a = math.atan2(dy, dx)
            d = math.hypot(dx, dy) / r
            wander = noise.noise(Vector((dx * 7, dy * 7, 1)) + off)
            gully = abs(math.sin((a * ribs + turn) / 2 + wander * 1.6))        # 0 along a gully
            d /= 0.86 + (0.1 + 0.14 * noise.noise(Vector((math.cos(a), math.sin(a), 2)) * 1.5 + off)) * gully ** 0.6
            if d >= 1.95:
                continue
            dome = h * (ease(1 - d ** 1.55, 0.2) - 0.022)                     # the foot runs out into the ground
            total = max(total, dome) + (0.25 * min(total, dome) if dome > 0 and total > 0 else 0)
        if total <= 0:
            return -0.012
        z = total + 0.02 * noise.noise(Vector((x * 15, y * 15, 0)) + off) * min(1, total / 0.05)
        step = 0.034                                                      # the harder layers stand out
        q = (z + x * 0.06) / step
        ledge = (math.floor(q) + min(1.0, (q % 1) * 2.0) ** 1.5) * step - x * 0.06
        return z + (ledge - z) * 0.45 * min(1.0, z / 0.05)

    m = Model(name)
    land, faces = terrain('clay', height, max(math.hypot(x, y) + r * 1.6 for x, y, _, r in tops), 180)
    line = max(h for _, _, h, _ in tops) * turf
    top = blanket('turf', land, faces, lambda w, q: w.z + noise.noise(w * 17 + off) * 0.1 + (q.z - 0.75) * 0.2 > line, tris * 0.38, 0.001)
    if top:
        def grass(p, n, s, i):
            dab = noise.noise(p * 38 + off)
            return mix(mix(TURF_DEEP, TURF, s * 1.4 - 0.3 + dab * 0.3), TURF_LIGHT, (n.z - 0.7) * 1.3 + dab * 0.6)
        m.add(top, grass)
    apply(land, 'DECIMATE', ratio=tris * (0.62 if top else 1) / (len(faces) * 2))
    m.add(land, clay(seed, foot=0.055), smooth=26)
    return m


def block(m, c, size, turn, paint, tilt=(0, 0)):
    """A little box: c its middle, size its width, depth and height."""
    w, d, h = (k / 2 for k in size)
    co, si = math.cos(turn), math.sin(turn)
    loops = []
    for z in (-h, h):
        loops.append([(c[0] + x * co - y * si, c[1] + x * si + y * co, c[2] + z + x * tilt[0] + y * tilt[1]) for x, y in ((-w, -d), (w, -d), (w, d), (-w, d))])
    m.add(rings('block', loops, True, True), paint, smooth=False)


def brick(rnd):
    c = rnd.choice(BRICKS) * rnd.uniform(0.85, 1.12)
    return lambda p, n, s, i: c * (0.45 + 0.62 * s) * (1.12 if n.z > 0.7 else 1)


def timber(p, n, s, i):
    return mix(WOOD_DARK, mix(WOOD, WOOD_LIGHT, 0.45 + n.z * 0.4 + noise.noise(p * 60) * 0.6), s * 1.2)


def kiln():
    """A beehive kiln, laid brick by brick, its fire showing through the arch (facing -y)."""
    rnd = random.Random(2)
    m = Model('kiln')
    r, tall, rows = 0.088, 0.135, 9
    prof = lambda t: r * math.cos(t * math.pi / 2 * 0.86) ** 0.62
    mortar = rgb('#7d4a36')
    m.add(rings('dome', [[(math.cos(a) * (prof(t) - 0.004), math.sin(a) * (prof(t) - 0.004), tall * t - 0.003) for a in (TAU * i / 18 for i in range(18))]
                         for t in (0, 0.2, 0.4, 0.6, 0.8, 1)], cap_end=True), lambda p, n, s, i: mortar * (0.4 + 0.6 * s))
    for k in range(rows):
        z0, z1 = tall * k / rows + 0.001, tall * (k + 1) / rows - 0.001
        r0, r1 = prof(k / rows), prof((k + 1) / rows)
        n = max(7, round(TAU * r0 / 0.034))
        for i in range(n):
            a0, a1 = TAU * (i + 0.05 + 0.5 * (k % 2)) / n, TAU * (i + 0.95 + 0.5 * (k % 2)) / n
            mid = (a0 + a1) / 2
            if abs(math.atan2(math.sin(mid + math.pi / 2), math.cos(mid + math.pi / 2))) * r0 < 0.034 and z1 < 0.072:
                continue  # the arch
            out = rnd.uniform(0.0, 0.003)
            v = [(math.cos(a) * (q + o), math.sin(a) * (q + o), z) for o in (-0.005, 0.002 + out) for a, q, z in ((a0, r0, z0), (a1, r0, z0), (a1, r1, z1), (a0, r1, z1))]
            m.add(obj('brick', v, [(4, 5, 6, 7), (7, 6, 2, 3), (4, 7, 3, 0), (6, 5, 1, 2)]), brick(rnd), smooth=False)
    # the arch: a ring of bricks round a glowing mouth
    y = -r + 0.004
    fire, ember, soot = rgb('#ffd060'), rgb('#ff6a1c'), rgb('#3a1408')
    pts = [(-0.028, y - 0.006, 0)] + [(math.cos(a) * 0.028, y - 0.006 + 0.012 * math.sin(a), 0.036 + math.sin(a) * 0.028) for a in (math.pi * (1 - i / 6) for i in range(7))] + [(0.028, y - 0.006, 0)]
    m.add(obj('mouth', [(0, y - 0.004, 0.02)] + pts, [(0, i + 1, i) for i in range(1, len(pts))][::-1] + [(0, 1, len(pts))]),
          lambda p, n, s, i: mix(mix(fire, ember, abs(p.x) / 0.02 + max(0, p.z - 0.02) * 22), soot, max(0, p.z - 0.05) * 60))
    for i in range(9):
        a = math.pi * i / 8
        c = (math.cos(a) * 0.034, y - 0.008 + 0.014 * math.sin(a), 0.036 + math.sin(a) * 0.034)
        co, si = math.cos(a), math.sin(a)
        v = [(c[0] + co * u - si * w, c[1] + d, c[2] + si * u + co * w) for d in (-0.009, 0.012) for u, w in ((-0.006, -0.0055), (0.007, -0.0065), (0.007, 0.0065), (-0.006, 0.0055))]
        m.add(obj('arch', v, [(0, 1, 2, 3), (1, 5, 6, 2), (0, 4, 5, 1), (2, 6, 7, 3), (4, 0, 3, 7)]), brick(rnd), smooth=False)
    for sx in (-1, 1):
        for k in range(3):
            block(m, (sx * 0.034, y - 0.006, 0.006 + k * 0.012), (0.013, 0.02, 0.011), 0, brick(rnd))
    # the chimney
    for k in range(4):
        for i in range(6):
            a = TAU * (i + 0.5 * (k % 2)) / 6
            block(m, (math.cos(a) * 0.019, math.sin(a) * 0.019, tall + 0.004 + k * 0.0105), (0.011, 0.019, 0.0098), a, brick(rnd))
    m.add(obj('flue', [(math.cos(TAU * i / 8) * 0.016, math.sin(TAU * i / 8) * 0.016, tall + 0.034) for i in range(8)], [tuple(range(8))]), lambda p, n, s, i: rgb('#1c100c'))
    return m


def stack(m, rnd, x, y, z, nx, ny, nz, turn=0.0):
    """Bricks set out in open rows to dry, each layer crossing the last."""
    L, W, H = 0.03, 0.0145, 0.0115
    for k in range(nz):
        across = k % 2
        a, b = (nx, ny * 2) if not across else (nx * 2, ny)
        for i in range(a):
            for j in range(b):
                px = (i - (a - 1) / 2) * (0.033 if not across else 0.0165)
                py = (j - (b - 1) / 2) * (0.0165 if not across else 0.033)
                co, si = math.cos(turn), math.sin(turn)
                block(m, (x + px * co - py * si, y + px * si + py * co, z + (k + 0.5) * H), (L, W, H * 0.93), turn + across * math.pi / 2 + rnd.uniform(-0.05, 0.05), brick(rnd))


def drying_shed():
    """A plank roof on four posts, over bricks laid out to dry."""
    rnd = random.Random(6)
    m = Model('dryingShed')
    for sx in (-1, 1):
        for y, h in ((-0.05, 0.088), (0.05, 0.115)):
            m.add(tube('post', [(sx * 0.082, y, -0.004), (sx * 0.08, y, h)], [0.0065, 0.0055], 6), timber, smooth=False)
        m.add(tube('rafter', [(sx * 0.081, -0.068, 0.083), (sx * 0.081, 0.068, 0.12)], [0.0055, 0.0055], 4), timber, smooth=False)
    slope = (0.12 - 0.083) / 0.136
    for i in range(9):
        x = (i - 4) * 0.0235
        block(m, (x + rnd.uniform(-0.001, 0.001), rnd.uniform(-0.004, 0.004), 0.109 + rnd.uniform(0, 0.003)), (0.0215, 0.155 + rnd.uniform(-0.012, 0.008), 0.0055), rnd.uniform(-0.02, 0.02), timber, (0, slope))
    stack(m, rnd, -0.04, 0, 0, 2, 2, 4)
    stack(m, rnd, 0.038, 0.004, 0, 2, 2, 3, 0.06)
    return m


def brick_pile():
    rnd = random.Random(11)
    m = Model('brickPile')
    stack(m, rnd, 0, 0, 0, 2, 2, 3, 0.1)
    for x, y, t in ((0.05, 0.012, 0.6), (0.042, -0.03, 2.1), (-0.05, -0.018, 1.2)):
        block(m, (x, y, 0.005), (0.03, 0.0145, 0.011), t, brick(rnd))
    return m


def clay_pit():
    """Wet dark clay in a dug hollow with a raised rim, a spade left standing in it, and
    cut blocks waiting on the edge."""
    rnd = random.Random(5)
    m = Model('clayPit')
    off = Vector((3, 1, 7))
    loops, n = [], 30
    for q, z in ((1.3, -0.004), (1.12, 0.003), (1.02, 0.008), (0.93, 0.017), (0.84, 0.026), (0.76, 0.024), (0.7, 0.012), (0.66, 0.011), (0.6, 0.003)):
        loops.append([(math.cos(a) * 0.145 * q * k, math.sin(a) * 0.105 * q * k, z * (1 + 0.5 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, q * 3)) + off)))
                      for a in (TAU * i / n for i in range(n)) for k in (1 + 0.14 * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, 0)) + off),)])
    wet, sheen = rgb('#5a2415'), rgb('#a8573a')
    m.add(rings('rim', loops), clay(3, 0.012), smooth=40)
    floor = [Vector(p) for p in loops[-1]]
    m.add(obj('floor', [(0, 0, 0.003)] + floor, [(0, i + 1, (i + 1) % n + 1) for i in range(n)]), lambda p, q, s, i: mix(wet, sheen, 0.25 + noise.noise(p * 45) * 0.9))
    for x, y, t in ((0.03, 0.02, 0.3), (0.0, 0.03, 1.1), (-0.045, -0.015, 0.7)):
        block(m, (x, y, 0.011), (0.03, 0.022, 0.018), t, lambda p, q, s, i: mix(wet, sheen, 0.3 + s * 0.6))
    # the spade
    a, b = Vector((0.045, -0.02, 0.008)), Vector((0.07, -0.035, 0.1))
    m.add(tube('handle', [a, b], [0.0035, 0.003], 5), timber, smooth=False)
    m.add(tube('grip', [b + Vector((-0.008, -0.012, 0)), b + Vector((0.008, 0.012, 0))], [0.0032, 0.0032], 5), timber, smooth=False)
    iron = lambda p, q, s, i: mix(rgb('#4a4e56'), rgb('#aab2bc'), 0.3 + s * 0.6)
    block(m, a + Vector((0.003, -0.002, 0.012)), (0.024, 0.004, 0.034), 0.55, iron, (0.0, 0.0))
    return m


def clods():
    """Lumps of dry clay."""
    import bpy
    rnd = random.Random(4)
    m = Model('clod')
    for x, y, r in ((0, 0, 0.026), (0.034, 0.012, 0.015), (-0.022, 0.024, 0.012)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(0, 0, 0))
        o = bpy.context.object
        for v in o.data.vertices:
            v.co = Vector((x + v.co.x, y + v.co.y * 0.85, v.co.z * 0.75 + r * 0.45))
        if r > 0.02:
            weather(o, 3, r * 1.8, 150)
        else:
            apply(o, 'DECIMATE', ratio=50 / len(o.data.polygons))
        m.add(o, clay(2, 0.011), smooth=28)
    return m


def dry_bush():
    """A tuft of dry grass blades, bent outward."""
    rnd = random.Random(9)
    m = Model('dryBush')
    for i in range(15):
        a, ln, w = TAU * i / 15 + rnd.uniform(-0.2, 0.2), rnd.uniform(0.03, 0.052), 0.0042
        lean = rnd.uniform(0.25, 0.85)
        d, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        mid = d * ln * lean * 0.4 + Vector((0, 0, ln * 0.6))
        tip = d * ln * lean + Vector((0, 0, ln * (1 - lean * 0.3)))
        root = d * 0.005
        blade = [root - side * w, root + side * w, mid + side * w * 0.8, mid - side * w * 0.8, tip]
        m.add(obj('blade', blade, [(0, 1, 2, 3), (3, 2, 4)]), lambda p, n, s, i: mix(TURF_DEEP, rgb('#d8c868'), p.z / 0.04))
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/hills.js')
    pack([
        hill('hillBig', 4, [(0, 0, 0.26, 0.215), (0.14, 0.03, 0.17, 0.16), (-0.13, -0.02, 0.14, 0.15)], 0.62, 2000),
        hill('hillTwin', 8, [(-0.07, 0, 0.2, 0.185), (0.1, 0.02, 0.15, 0.16)], 0.62, 1600),
        hill('hillMesa', 15, [(-0.05, 0, 0.21, 0.19), (0.05, 0.01, 0.215, 0.19), (0.17, -0.03, 0.11, 0.13), (-0.17, 0.0, 0.12, 0.12)], 0.7, 2000),
        hill('hillLow', 3, [(0, 0, 0.1, 0.145), (0.09, 0.02, 0.065, 0.1)], 0.75, 850),
        kiln(), clay_pit(), drying_shed(), brick_pile(), clods(), dry_bush(),
    ], out, '// Settlers — the brick hills\' models. Made by tools/settlers/scenery/hills.py (Blender):\n// change that and run it again rather than editing this.\n')
