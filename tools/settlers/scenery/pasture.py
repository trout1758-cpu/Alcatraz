"""Settlers scenery — the sheep pasture's models, made in Blender: a woolly sheep (its head
apart, so it can graze), a dry stone wall by the length, a gate, a field shelter, a water
trough, tufts of grass and daisies.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/pasture.py

writes web/games/settlers/js/view/models/pasture.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fields import block, flat, straw, timber  # noqa: E402
from kit import Model, Vector, blobs, mix, noise, obj, pack, reset, rgb, rings, tube, weather  # noqa: E402

TAU = math.pi * 2
WOOL, WOOL_SHADE = rgb('#fffaf0'), rgb('#c9b79c')
FACE, FACE_LIGHT = rgb('#3a302b'), rgb('#6b5a50')
GRASS_DEEP, GRASS, GRASS_TIP = rgb('#4d7a2a'), rgb('#7fb043'), rgb('#c3de78')


def wool(p, n, s, i):
    return mix(WOOL_SHADE, WOOL, s * 1.25 + n.z * 0.2 + noise.noise(p * 55) * 0.12)


def dark(p, n, s, i):
    return mix(FACE, FACE_LIGHT, s * 0.5 + n.z * 0.35)


NECK = (0, -0.062, 0.088)  # where the head turns (kept in step with pasture in island.js)


def sheep():
    """The body, facing -y: curls of wool all over a barrel, on four thin legs."""
    rnd = random.Random(2)
    m = Model('sheep')
    balls = [(0, y, 0.074, r) for y, r in ((-0.035, 0.034), (-0.01, 0.038), (0.018, 0.039), (0.042, 0.034))]
    n = 62
    for k in range(n):  # curls spread evenly over the barrel
        z = 1 - 2 * (k + 0.5) / n
        a, q = k * 2.39996, math.sqrt(1 - z * z)
        balls.append((math.cos(a) * q * 0.037, 0.003 + math.sin(a) * q * 0.066, 0.075 + z * 0.034, rnd.uniform(0.0125, 0.0155)))
    balls.append((0, 0.075, 0.08, 0.012))
    m.add(blobs('wool', balls, 0.0028, 1000, smooth=1), wool)
    for x, y in ((-0.02, -0.036), (0.02, -0.036), (-0.02, 0.04), (0.02, 0.04)):
        m.add(tube('leg', [(x, y, -0.002), (x, y, 0.006), (x, y, 0.009), (x, y + 0.001, 0.05)], [0.0072, 0.0068, 0.0052, 0.0066], 7), dark)
    return m


def sheep_head():
    """The head about its neck: a long dark face, ears out sideways, a woolly topknot."""
    m = Model('sheepHead')
    m.add(tube('face', [(0, 0.006, -0.002), (0, -0.012, 0.006), (0, -0.026, 0.004), (0, -0.041, -0.007), (0, -0.049, -0.014), (0, -0.052, -0.0175)], [0.012, 0.0168, 0.016, 0.0118, 0.0098, 0.0045], 10), dark)
    for sx in (-1, 1):
        m.add(tube('ear', [(sx * 0.012, -0.012, 0.012), (sx * 0.024, -0.012, 0.012), (sx * 0.034, -0.013, 0.006)], [0.004, 0.0072, 0.0018], 6), dark)
        m.add(tube('eye', [(sx * 0.0125, -0.027, 0.0095), (sx * 0.0163, -0.0285, 0.01)], [0.0032, 0.0022], 6), lambda p, n, s, i: rgb('#fff4d8') if n.z > 0.25 else rgb('#120d0b'))
        m.add(tube('nostril', [(sx * 0.0035, -0.0495, -0.0115), (sx * 0.004, -0.0515, -0.0125)], [0.0018, 0.0012], 4), lambda p, n, s, i: rgb('#c98f86'))
    rnd = random.Random(3)
    balls = [(rnd.uniform(-0.009, 0.009), rnd.uniform(-0.018, 0.002), 0.0185 + rnd.uniform(-0.002, 0.005), rnd.uniform(0.0075, 0.0095)) for _ in range(9)]
    ruff = [(math.cos(TAU * k / 9) * 0.0115, 0.0055, math.sin(TAU * k / 9) * 0.0125, 0.0092) for k in range(9)] + [(0, 0.006, 0, 0.012)]
    m.add(blobs('topknot', balls + ruff, 0.0026, 300, smooth=1), wool)
    return m


def wall():
    """A length of dry stone wall along x: fitted stones with a row of upright copes."""
    rnd = random.Random(11)
    m = Model('stoneWall')
    greys = [rgb(c) for c in ('#a7a294', '#8f8b80', '#bab3a1', '#99907f', '#a3a59a')]
    moss = rgb('#86a04a')
    m.add(rings('core', [[(x, y * k, z) for x, y in ((-0.058, -0.014), (0.058, -0.014), (0.058, 0.014), (-0.058, 0.014))] for z, k in ((-0.02, 1), (0.04, 0.75))], False, True), flat(rgb('#5f5a4f')), smooth=False)

    def stone(c, size, tilt, seed):
        w, d, h = (k / 2 for k in size)
        loops = [[(c[0] + (x * k + z * tilt) * w, c[1] + y * k * d, c[2] + z * h) for x, y in ((-1, -0.7), (-0.7, -1), (0.7, -1), (1, -0.7), (1, 0.7), (0.7, 1), (-0.7, 1), (-1, 0.7))] for z, k in ((-1, 0.9), (0.4, 1), (1, 0.74))]
        o = rings('stone', loops, True, True)
        off = Vector((seed * 3.1, seed * 1.7, 0))
        for v in o.data.vertices:
            v.co += Vector((noise.noise(v.co * 60 + off), noise.noise(v.co * 60 + off + Vector((9, 0, 0))), noise.noise(v.co * 60 + off + Vector((0, 9, 0))))) * 0.0028
        tone = greys[rnd.randrange(5)] * rnd.uniform(0.9, 1.1)

        def paint(p, n, s, i):
            c_ = tone * (0.42 + 0.68 * s)
            return mix(c_, moss * (0.5 + 0.6 * s), (n.z - 0.45) * 0.9 + noise.noise(p * 45) * 0.9 - 0.1)
        m.add(o, paint, smooth=38)
    for row, (z, h, deep) in enumerate(((0.006, 0.029, 0.036), (0.0305, 0.0225, 0.029))):
        x = -0.06 - (0.012 if row % 2 else 0)
        while x < 0.056:
            w = min(rnd.uniform(0.023, 0.038), 0.066 - x)
            if w > 0.012:
                stone((x + w / 2, rnd.uniform(-0.0015, 0.0015), z + rnd.uniform(-0.0008, 0.0008)), (w * 1.02, deep + rnd.uniform(-0.002, 0.003), h * 1.06), 0, rnd.random() * 9)
            x += w
    x = -0.056
    while x < 0.056:  # the copes, leaning on one another
        w = rnd.uniform(0.0125, 0.017)
        stone((x + w / 2, 0, 0.0505), (w * 1.05, 0.026 + rnd.uniform(-0.002, 0.003), 0.0185 + rnd.uniform(-0.002, 0.004)), 0.25, rnd.random() * 9)
        x += w
    return m


def gate():
    """A five-barred field gate between two posts, along x."""
    m = Model('fieldGate')
    for sx in (-1, 1):
        m.add(tube('post', [(sx * 0.066, 0, -0.02), (sx * 0.066, 0, 0.074), (sx * 0.066, 0, 0.079)], [0.0068, 0.0064, 0.003], 7), timber, smooth=30)
        block(m, (sx * 0.054, -0.001, 0.038), (0.0055, 0.0055, 0.054), timber)
    for z in (0.016, 0.026, 0.037, 0.049, 0.062):
        block(m, (0, 0, z), (0.112, 0.0045, 0.0055), timber)
    m.add(tube('brace', [(-0.052, -0.004, 0.015), (0.052, -0.004, 0.061)], [0.003, 0.003], 4), timber, smooth=False)
    return m


def shelter():
    """An open-fronted plank shelter bedded with straw, facing -y."""
    rnd = random.Random(9)
    m = Model('shelter')
    for sx in (-1, 0, 1):
        m.add(tube('front', [(sx * 0.082, -0.045, -0.02), (sx * 0.082, -0.045, 0.106)], [0.005, 0.0045], 6), timber, smooth=False)
        m.add(tube('back', [(sx * 0.082, 0.045, -0.02), (sx * 0.082, 0.045, 0.076)], [0.005, 0.0045], 6), timber, smooth=False)
    for k in range(5):  # planks round three sides
        z = 0.006 + k * 0.0145
        block(m, (rnd.uniform(-0.001, 0.001), 0.049, z), (0.172, 0.0035, 0.0135), timber, tilt=(rnd.uniform(-0.02, 0.02), 0))
        for sx in (-1, 1):
            block(m, (sx * 0.0865, 0.001, z), (0.0035, 0.095, 0.0135), timber, tilt=(0, rnd.uniform(-0.02, 0.02)))
    block(m, (0, -0.045, 0.1075), (0.184, 0.007, 0.008), timber)
    block(m, (0, 0.045, 0.077), (0.184, 0.007, 0.008), timber)
    # turf-green shingles, course over course, falling to the back
    tones = [rgb(c) for c in ('#8d5a3a', '#a0694a', '#7c4e34', '#946548')]
    rows = 7
    for k in range(rows):
        y = 0.062 - 0.128 * (k + 0.5) / rows
        z = 0.077 + 0.03 * (0.045 - y) / 0.09 + 0.0095
        x = -0.1 - (0.008 if k % 2 else 0)
        while x < 0.098:
            w = min(rnd.uniform(0.016, 0.025), 0.102 - x)
            c = tones[rnd.randrange(4)] * rnd.uniform(0.9, 1.1)
            if w > 0.005:
                block(m, (x + w / 2, y, z + rnd.uniform(0, 0.0012)), (w * 0.95, 0.024, 0.0032), lambda p, n, s, i, c=c: c * (0.55 + 0.55 * s), tilt=(0, -0.2))
            x += w
    balls = [(rnd.uniform(-0.068, 0.068), rnd.uniform(-0.03, 0.032), rnd.uniform(-0.004, 0.004), rnd.uniform(0.013, 0.019)) for _ in range(26)]
    m.add(blobs('bedding', balls, 0.005, 260, smooth=1), straw, smooth=40)
    return m


def trough():
    """A hollowed stone trough brim full of water, along x."""
    m = Model('trough')
    box = lambda w, d, z: [(-w, -d * 0.7, z), (-w * 0.93, -d, z), (w * 0.93, -d, z), (w, -d * 0.7, z), (w, d * 0.7, z), (w * 0.93, d, z), (-w * 0.93, d, z), (-w, d * 0.7, z)]
    for x in (-0.034, 0.034):
        block(m, (x, 0, 0.004), (0.014, 0.036, 0.016), flat(rgb('#8f8878')))
    tub = rings('tub', [box(0.05, 0.02, 0.011), box(0.055, 0.0245, 0.017), box(0.057, 0.0255, 0.036), box(0.055, 0.0245, 0.038), box(0.048, 0.0185, 0.038), box(0.046, 0.017, 0.03)], True, False)
    grey, moss = rgb('#aaa391'), rgb('#7f9a48')
    m.add(tub, lambda p, n, s, i: mix(grey * (0.45 + 0.65 * s), moss * (0.5 + 0.5 * s), noise.noise(p * 60) * 1.3 - 0.15 + (0.02 - p.z) * 14), smooth=30)
    deep, sky = rgb('#3f93ad'), rgb('#c4edf2')
    n = 8
    grid = [(-0.047 + 0.094 * i / n, -0.018 + 0.036 * j / 3, 0.0335) for i in range(n + 1) for j in range(4)]
    m.add(obj('water', grid, [(i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j) for i in range(n) for j in range(3)]), lambda p, q, s, i: mix(deep, sky, 0.35 + math.sin(p.x * 210 + p.y * 160) * 0.4))
    return m


def tuft():
    rnd = random.Random(5)
    m = Model('grassTuft')
    verts, faces, tall = [], [], []
    for k in range(13):
        a = k * 2.4
        r = 0.002 + 0.0035 * math.sqrt(k)
        x, y, h = math.cos(a) * r, math.sin(a) * r, rnd.uniform(0.02, 0.036)
        b = a + rnd.uniform(-0.6, 0.6)
        out = Vector((math.cos(b), math.sin(b), 0)) * h * rnd.uniform(0.2, 0.6)
        side = Vector((-math.sin(b), math.cos(b), 0)) * 0.0019
        o, i = Vector((x, y, -0.003)), len(verts)
        verts += [o - side, o + side, o + out * 0.35 + side * 0.8 + Vector((0, 0, h * 0.62)), o + out * 0.35 - side * 0.8 + Vector((0, 0, h * 0.62)), o + out + Vector((0, 0, h))]
        tall += [0, 0, 0.6, 0.6, 1]
        faces += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    m.add(obj('blades', verts, faces), lambda p, n, s, i: mix(mix(GRASS_DEEP, GRASS, tall[i] * 1.6), GRASS_TIP, (tall[i] - 0.5) * 1.4), up=0.8)
    return m


def daisies():
    rnd = random.Random(8)
    m = Model('daisies')
    white, yolk = rgb('#fffdf4'), rgb('#f7c531')
    for k in range(6):
        a, r = k * 2.4, 0.012 + 0.011 * math.sqrt(k)
        x, y, h = math.cos(a) * r, math.sin(a) * r, rnd.uniform(0.009, 0.016)
        lean = Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 1)).normalized()
        c = Vector((x, y, h))
        u = lean.cross(Vector((0.3, 1, 0))).normalized()
        w = lean.cross(u)
        size = rnd.uniform(0.0052, 0.0066)
        pts = [c] + [c + (u * math.cos(TAU * i / 10) + w * math.sin(TAU * i / 10)) * size * (1 if i % 2 else 0.6) for i in range(10)]
        m.add(obj('petals', pts, [(0, i + 1, (i + 1) % 10 + 1) for i in range(10)]), lambda p, n, s, i: white, up=0.7)
        eye = [c + lean * 0.0009 + (u * math.cos(TAU * i / 5) + w * math.sin(TAU * i / 5)) * size * 0.36 for i in range(5)]
        m.add(obj('eye', eye, [(0, 1, 2, 3, 4)]), lambda p, n, s, i: yolk, up=0.7)
        m.add(obj('stem', [(x - 0.001, y, -0.002), (x + 0.001, y, -0.002), (x, y, h)], [(0, 1, 2)]), flat(GRASS), up=0.7)
    return m



def rail_fence():
    """A length of split-rail fence along x: a leaning post and three rough rails."""
    rnd = random.Random(21)
    m = Model('railFence')
    m.add(tube('post', [(-0.058, 0, -0.02), (-0.057, 0.001, 0.058), (-0.057, 0.001, 0.063)], [0.0076, 0.0068, 0.003], 7), timber, smooth=30)
    for k, z in enumerate((0.015, 0.033, 0.0505)):
        a = Vector((-0.066, 0.006 * (1 if k % 2 else -1), z + rnd.uniform(-0.002, 0.002)))
        b = Vector((0.07, -0.002 * (1 if k % 2 else -1), z + rnd.uniform(-0.003, 0.003)))
        m.add(tube('rail', [a, a + (b - a) * 0.35 + Vector((0, 0, rnd.uniform(-0.0015, 0.0015))), a + (b - a) * 0.7, b], [0.0038, 0.0046, 0.0044, 0.0036], 6), timber, smooth=30)
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/pasture.js')
    pack([sheep(), sheep_head(), wall(), gate(), shelter(), trough(), tuft(), daisies(), rail_fence()], out,
         '// Settlers — the sheep pasture\'s models. Made by tools/settlers/scenery/pasture.py (Blender):\n// change that and run it again rather than editing this.\n')
