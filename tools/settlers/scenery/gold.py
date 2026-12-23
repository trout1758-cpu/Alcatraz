"""Settlers scenery — the gold tile's models, made in Blender: a bluff shot through with gold,
veined rocks, river gravel, a sluice, a shaft with its windlass, a prospector's tent, and a
pan with pick and shovel. (The creek is shaped and painted in js/view/water.js.)

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/gold.py

writes web/games/settlers/js/view/models/gold.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fields import block, flat, timber  # noqa: E402
from kit import Model, Vector, apply, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402
from mountains import iron, sculpt  # noqa: E402

TAU = math.pi * 2
DEEP, ROCK, WARM, PALE = rgb('#4a3626'), rgb('#96785a'), rgb('#b58a58'), rgb('#e6cfa4')
EARTH = rgb('#9c7a45')
GOLD, GOLD_DEEP, GOLD_LIGHT = rgb('#ffc21f'), rgb('#b06a08'), rgb('#fff0a0')


def golden(p, n, s, i):
    return mix(GOLD_DEEP, mix(GOLD, GOLD_LIGHT, n.z * 0.9 - 0.1), s * 1.3 + 0.05)


def nugget(m, rnd, at, r):
    """A lump of gold: a knobbly little ball."""
    import bpy
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1)
    o = bpy.context.object
    for v in o.data.vertices:
        v.co = Vector(at) + Vector((v.co.x * 1.15, v.co.y, v.co.z * 0.85)) * r * rnd.uniform(0.75, 1.2)
    m.add(o, golden, smooth=False)


def veined(name, seed, summits, tris, k, nuggets):
    """Rock carved like the mountains' crags, warm brown, with seams of gold and lumps in them."""
    rnd = random.Random(seed)
    m = Model(name)
    rock, faces = sculpt(seed, summits)
    apply(rock, 'DECIMATE', ratio=tris / (len(faces) * 2))
    off = Vector((seed * 3.1, seed * 1.7, 0))

    def seam(p):
        return abs(noise.noise(Vector((p.x * 5 + p.z * 2, p.y * 5, p.z * 8)) + off))

    def paint(p, n, s, i):
        q = p / k
        band = noise.noise(Vector((q.x * 3, q.y * 3, q.z * 22)) + off)
        c = mix(DEEP, ROCK, s * 1.25 - 0.15 + band * 0.25)
        c = mix(c, WARM, 0.35 + noise.noise(q * 9 + off) * 0.7)
        c = mix(c, PALE, (n.z - 0.4) * 0.8 + (s - 0.8) * 1.3 + band * 0.25)
        if q.z > 0.05:
            c = mix(c, golden(p, n, s, i), (0.085 - seam(q)) * 22)
        return mix(c, EARTH * (0.75 + 0.25 * s), 1.4 - q.z / 0.03 * 0.9 + noise.noise(q * 30 + off) * 0.35)
    spots = [(v.co * k, v.normal.copy()) for v in rock.data.vertices if v.co.z > 0.07 and seam(v.co) < 0.05 and v.normal.z > -0.1]
    for v in rock.data.vertices:
        v.co = v.co * k
    m.add(rock, paint, smooth=28)
    rnd.shuffle(spots)
    for p, n in spots[:nuggets]:
        nugget(m, rnd, p + n * 0.003, rnd.uniform(0.007, 0.0125))
    return m


def gravel():
    rnd = random.Random(3)
    m = Model('goldGravel')
    tones = [rgb(c) for c in ('#a89274', '#8b7761', '#c4ad86', '#77695c', '#b59a72')]
    import bpy
    for k in range(13):
        a, d = k * 2.4, 0.011 * math.sqrt(k) * rnd.uniform(0.9, 1.2)
        r = rnd.uniform(0.007, 0.0135) * (1.25 - d * 8)
        if k % 5 == 3:
            nugget(m, rnd, (math.cos(a) * d, math.sin(a) * d, 0.003), 0.0048)
            continue
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
        o = bpy.context.object
        turn = rnd.random() * 3
        for v in o.data.vertices:
            p = v.co * (1 + 0.16 * noise.noise(v.co * 1.4 + Vector((k * 3, 0, 0))))
            x, y = p.x * 1.25, p.y * 0.9
            v.co = Vector((math.cos(a) * d + (x * math.cos(turn) - y * math.sin(turn)) * r, math.sin(a) * d + (x * math.sin(turn) + y * math.cos(turn)) * r, p.z * r * 0.6 + r * 0.25))
        m.add(o, lambda p, n, s, i, c=tones[k % 5]: c * (0.5 + 0.6 * s) * (1 + 0.25 * noise.noise(p * 200)))
    return m


def sluice():
    """A long plank trough on trestles, water running down over its riffles, along x."""
    m = Model('sluice')
    high, low, half = 0.082, 0.034, 0.13
    z = lambda x: low + (high - low) * (x + half) / (2 * half)
    slope = (high - low) / (2 * half)
    for y in (-0.014, 0, 0.014):
        block(m, (0, y, z(0)), (half * 2, 0.0132, 0.005), timber, tilt=(slope, 0))
    for sy in (-1, 1):
        block(m, (0, sy * 0.0235, z(0) + 0.011), (half * 2, 0.005, 0.027), timber, tilt=(slope, 0))
    blue, foam = rgb('#4fa9c9'), rgb('#e9fbff')
    n = 26
    grid = [(-half + 2 * half * i / n, y, z(-half + 2 * half * i / n) + 0.011 + (0.0025 if i % 4 == 0 else 0)) for i in range(n + 1) for y in (-0.021, 0, 0.021)]
    m.add(obj('water', grid, [(i * 3 + j, i * 3 + 3 + j, i * 3 + 4 + j, i * 3 + 1 + j) for i in range(n) for j in range(2)]),
          lambda p, q, s, i: mix(blue, foam, (0.75 if (i // 3) % 4 == 0 else 0.1) + noise.noise(p * 120) * 0.4))
    # the water leaving at the low end
    fall = [(-half - 0.004 - 0.016 * t, y, z(-half) + 0.011 - 0.045 * t * t) for t in (0, 0.35, 0.7, 1) for y in (-0.019, 0, 0.019)]
    m.add(obj('fall', fall, [(i * 3 + j, i * 3 + 3 + j, i * 3 + 4 + j, i * 3 + 1 + j)[::-1] for i in range(3) for j in range(2)]), lambda p, q, s, i: mix(blue, foam, 0.25 + (i // 3) * 0.25 + (0.2 if i % 3 == 1 else 0)))
    rnd = random.Random(4)
    for k in range(6):  # riffles across it, with gold caught behind them
        x = -half + 0.03 + k * 0.034
        block(m, (x, 0, z(x) + 0.0095), (0.005, 0.042, 0.011), timber)
        if k % 2 == 0:
            nugget(m, rnd, (x + 0.008, rnd.uniform(-0.014, 0.014), z(x) + 0.0145), 0.0045)
    for x in (-half + 0.022, 0.0, half - 0.022):  # trestles
        for sy in (-1, 1):
            m.add(tube('leg', [(x, sy * 0.042, -0.006), (x, sy * 0.02, z(x) + 0.006)], [0.0045, 0.004], 5), timber, smooth=False)
        block(m, (x, 0, z(x) - 0.007), (0.007, 0.062, 0.007), timber)
    m.add(tube('brace', [(-half + 0.022, -0.036, 0.008), (0.0, -0.03, z(0) - 0.006)], [0.0028, 0.0028], 4), timber, smooth=False)
    m.add(tube('brace', [(0.0, -0.037, 0.008), (half - 0.022, -0.026, z(half) - 0.016)], [0.0028, 0.0028], 4), timber, smooth=False)
    return m


def windlass():
    """A shaft with a log crib round it, and a drum to wind the bucket up."""
    rnd = random.Random(6)
    m = Model('windlass')
    w = 0.048
    for layer in range(3):
        for sx in (-1, 1):
            z = 0.004 + layer * 0.0125
            a, b = ((sx * w, -w - 0.012, z), (sx * w, w + 0.012, z)), ((-w - 0.012, sx * w, z + 0.006), (w + 0.012, sx * w, z + 0.006))
            for p, q in (a, b):
                m.add(tube('log', [p, q], [0.0072, 0.0066], 7), timber, smooth=40)
    m.add(obj('dark', [(-w, -w, 0.012), (w, -w, 0.012), (w, w, 0.012), (-w, w, 0.012)], [(0, 1, 2, 3)]), lambda *a: rgb('#0d0a08'), smooth=False)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(tube('post', [(sx * 0.062, sy * 0.03, -0.006), (sx * 0.06, sy * -0.004, 0.118)], [0.0052, 0.0045], 6), timber, smooth=False)
    m.add(tube('drum', [(-0.074, 0, 0.106), (0.074, 0, 0.106)], [0.0052, 0.0052], 8), timber, smooth=40)
    rope = rgb('#d8bd85')
    n = 60
    m.add(tube('coil', [(-0.018 + 0.036 * i / n, math.cos(i * TAU / 10) * 0.0088, 0.106 + math.sin(i * TAU / 10) * 0.0088) for i in range(n + 1)], [0.0024] * (n + 1), 4), flat(rope))
    m.add(tube('rope', [(0.018, -0.009, 0.106), (0.012, -0.009, 0.062)], [0.0019, 0.0019], 5), flat(rope))
    m.add(tube('crank', [(0.074, 0, 0.106), (0.083, 0, 0.106), (0.083, -0.022, 0.092), (0.098, -0.022, 0.092)], [0.0032, 0.0032, 0.0032, 0.0032], 5), iron, smooth=False)
    # the bucket, full of pay dirt
    c = Vector((0.012, -0.009, 0))
    ring = lambda r, z: [(c.x + math.cos(TAU * i / 12) * r, c.y + math.sin(TAU * i / 12) * r, z) for i in range(12)]
    m.add(rings('bucket', [ring(0.0125, 0.03), ring(0.0165, 0.052), ring(0.014, 0.052), ring(0.0135, 0.047)], True, True), lambda p, n, s, i: iron(p, n, s, i) if 0.035 < p.z < 0.039 else timber(p, n, s, i), smooth=40)
    m.add(tube('bail', [(c.x - 0.015, c.y, 0.052), (c.x - 0.009, c.y, 0.06), (c.x, c.y, 0.063), (c.x + 0.009, c.y, 0.06), (c.x + 0.015, c.y, 0.052)], [0.0014] * 5, 4), iron, smooth=False)
    for k in range(6):
        a = k * 2.4
        nugget(m, rnd, (c.x + math.cos(a) * 0.0075, c.y + math.sin(a) * 0.0075, 0.051), 0.0052)
    # spoil thrown out beside it
    heap, _ = [], None
    for z, r in ((-0.004, 0.044), (0.008, 0.036), (0.018, 0.024), (0.026, 0.01)):
        heap.append([(0.112 + math.cos(TAU * i / 14) * r * (1 + 0.2 * noise.noise(Vector((i * 0.9, z * 40, 1)))), 0.03 + math.sin(TAU * i / 14) * r, z) for i in range(14)])
    m.add(rings('spoil', heap, False, True), lambda p, n, s, i: mix(EARTH * 0.6, WARM, s + noise.noise(p * 90) * 0.6), smooth=30)
    for k in range(5):
        a = k * 2.4
        nugget(m, rnd, (0.112 + math.cos(a) * 0.022, 0.03 + math.sin(a) * 0.022, 0.0175), 0.0048)
    return m


def tent():
    """A prospector's canvas tent, open toward -y, with a bedroll and a crate."""
    m = Model('goldTent')
    canvas, shade, patch = rgb('#f1e3c2'), rgb('#a88f66'), rgb('#c8794a')
    w, d, h = 0.07, 0.075, 0.108
    for sx in (-1, 1):
        verts, faces, nx, ny = [], [], 7, 9
        for i in range(nx):
            for j in range(ny):
                t, u = i / (nx - 1), j / (ny - 1)
                sag = 0.007 * math.sin(math.pi * u) * math.sin(math.pi * min(1, t * 1.05)) + 0.0014 * math.sin(u * 26 + t * 5) * t
                verts.append((sx * (w * t - sag), -d + 2 * d * u, h * (1 - t) - 0.004 * math.sin(math.pi * u) * (1 - t) - sag * 0.6))
        for i in range(nx - 1):
            for j in range(ny - 1):
                f = (i * ny + j, (i + 1) * ny + j, (i + 1) * ny + j + 1, i * ny + j + 1)
                faces.append(f if sx > 0 else f[::-1])
        o = obj('side', verts, faces)
        apply(o, 'SOLIDIFY', thickness=0.0028, offset=-1)
        m.add(o, lambda p, n, s, i, sx=sx: mix(shade, patch if sx > 0 and 0.01 < p.y < 0.038 and 0.04 < p.z < 0.066 else canvas, 0.25 + s * 0.85 + noise.noise(p * 40) * 0.12), smooth=40)
    o = obj('back', [(-w * 0.98, d * 0.96, 0), (w * 0.98, d * 0.96, 0), (0, d * 0.96, h * 0.97)], [(0, 1, 2)])
    apply(o, 'SOLIDIFY', thickness=0.0025, offset=0)
    m.add(o, lambda p, n, s, i: mix(shade, canvas, 0.2 + s * 0.8), smooth=False)
    m.add(obj('floor', [(-w * 0.9, -d * 0.9, 0.002), (w * 0.9, -d * 0.9, 0.002), (w * 0.9, d * 0.9, 0.002), (-w * 0.9, d * 0.9, 0.002)], [(0, 1, 2, 3)]), lambda p, n, s, i: rgb('#6b5130') * (0.4 + 0.5 * s), smooth=False)
    for y in (-d - 0.002, d + 0.002):
        for sx in (-1, 1):
            m.add(tube('pole', [(sx * (w + 0.004), y, -0.006), (-sx * 0.011, y, h + 0.018)], [0.0035, 0.003], 5), timber, smooth=False)
    m.add(tube('ridge', [(0, -d - 0.012, h + 0.002), (0, d + 0.012, h + 0.002)], [0.0034, 0.0034], 6), timber, smooth=False)
    m.add(tube('bedroll', [(-0.03, -0.05, 0.0095), (-0.03, 0.045, 0.0095)], [0.0095, 0.0095], 9), lambda p, n, s, i: (rgb('#b5452f') if int(p.y * 90 + 50) % 3 else rgb('#e9d9b0')) * (0.5 + 0.6 * s), smooth=50)
    for z in (0.006, 0.0165, 0.027):
        block(m, (0.093, -0.052, z), (0.036, 0.03, 0.0095), timber, 0.2)
    m.add(tube('lamp', [(0.092, -0.052, 0.032), (0.092, -0.052, 0.035), (0.092, -0.052, 0.045), (0.092, -0.052, 0.049)], [0.0055, 0.0045, 0.0045, 0.002], 8), lambda p, n, s, i: rgb('#ffd878') if 0.034 < p.z < 0.046 else iron(p, n, s, i), smooth=40)
    return m


def tools():
    """A pan with gold in it, a pick and a shovel left standing in the ground."""
    rnd = random.Random(9)
    m = Model('goldPan')
    n = 18
    ring = lambda r, z: [(math.cos(TAU * i / n) * r, math.sin(TAU * i / n) * r, z) for i in range(n)]
    m.add(rings('pan', [ring(0.021, 0.001), ring(0.036, 0.013), ring(0.0385, 0.0135), ring(0.0375, 0.0155), ring(0.0345, 0.0145), ring(0.022, 0.005)], True, True), iron, smooth=40)
    m.add(obj('wash', ring(0.029, 0.0095), [tuple(range(n))]), lambda p, q, s, i: mix(rgb('#4fa9c9'), rgb('#d9f5fb'), 0.3 + 0.4 * math.sin(i)), smooth=False)
    for k in range(7):
        a, r = k * 2.4, 0.004 + 0.005 * math.sqrt(k)
        nugget(m, rnd, (math.cos(a) * r + 0.004, math.sin(a) * r, 0.0115), rnd.uniform(0.0038, 0.0058))
    m.add(tube('shaft', [(0.052, 0.03, 0.006), (0.066, 0.036, 0.1)], [0.0032, 0.003], 6), timber, smooth=False)      # shovel
    m.add(tube('grip', [(0.056, 0.032, 0.101), (0.077, 0.04, 0.0995)], [0.003, 0.003], 5), timber, smooth=False)
    m.add(tube('blade', [(0.0545, 0.031, 0.022), (0.0525, 0.0302, 0.01), (0.0505, 0.0294, -0.006)], [0.006, 0.0145, 0.0125], 8, squash=lambda k, a: 0.35 + 0.65 * abs(math.cos(a))), iron, smooth=30)
    m.add(tube('haft', [(-0.03, 0.034, 0.002), (-0.075, 0.046, 0.056)], [0.0034, 0.0032], 6), timber, smooth=False)     # pick
    m.add(tube('head', [(-0.082, 0.014, 0.043), (-0.079, 0.028, 0.055), (-0.0755, 0.046, 0.0585), (-0.074, 0.064, 0.053), (-0.074, 0.077, 0.041)], [0.0008, 0.0038, 0.0052, 0.0038, 0.0008], 5), iron, smooth=False)
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/gold.js')
    pack([
        veined('goldBluff', 31, [(0, 0, 0.33, 0.33), (0.23, 0.0, 0.25, 0.25), (-0.23, 0.04, 0.27, 0.26), (0.08, -0.17, 0.15, 0.2), (-0.1, -0.16, 0.17, 0.2)], 1700, 0.53, 20),
        veined('goldRock', 14, [(0, 0, 0.2, 0.19), (0.14, -0.04, 0.14, 0.15), (-0.12, 0.06, 0.12, 0.13)], 560, 0.38, 9),
        gravel(), sluice(), windlass(), tent(), tools(),
    ], out, '// Made by tools/settlers/scenery/gold.py (Blender). Change that and run it again rather than editing this.\n')
