"""Settlers scenery — the desert's models, made in Blender: a red sandstone arch, a butte,
a stacked spire, loose rocks, a cactus, desert grass, a bleached skull and a tumbleweed.
(The dunes are shaped in js/view/dunes.js, so the sand can be painted to match them.)

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/desert.py

writes web/games/settlers/js/view/models/desert.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fields import flat  # noqa: E402
from kit import Model, Vector, blobs, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402

TAU = math.pi * 2
DEEP, LIT, SAND = rgb('#8a3a20'), rgb('#ffc48c'), rgb('#f0b765')
TONES = [rgb(c) for c in ('#de7d4a', '#d26e40', '#e88c56', '#c96239', '#e28252')]


def rock(m, rnd, c, size, turn=0.0, lean=0.0, sides=8):
    """One worn block: a chamfered, lopsided prism. c: its middle; size: width, depth and
    height; turn: about the upright; lean: tipped over in the x-z plane."""
    w, d, h = (k / 2 for k in size)
    spin = rnd.uniform(-0.12, 0.12)
    corner = [(a, rnd.uniform(0.88, 1.08)) for a in (TAU * (i + 0.5) / sides + spin + rnd.uniform(-0.13, 0.13) for i in range(sides))]
    co, si, cl, sl = math.cos(turn), math.sin(turn), math.cos(lean), math.sin(lean)
    bevel = min(0.011, min(w, d) * 0.3) / max(min(w, d), 0.001)
    loops = []
    for t, k in ((-1, 1 - bevel), (-0.62, 1.0), (0.45, 1 - bevel * 0.2), (1, 1 - bevel * 1.25)):
        loop = []
        for a, r in corner:
            sq = 1 / max(abs(math.cos(a)), abs(math.sin(a))) ** 0.65              # squarer than an oval
            x, y, z = math.cos(a) * r * sq * k * w * 0.9, math.sin(a) * r * sq * k * d * 0.9, t * h + rnd.uniform(-0.03, 0.03) * h
            x, y = x * co - y * si, x * si + y * co
            x, z = x * cl + z * sl, -x * sl + z * cl
            loop.append((c[0] + x, c[1] + y, c[2] + z))
        loops.append(loop)
    tone = TONES[rnd.randrange(5)] * rnd.uniform(0.94, 1.06)
    off = Vector((rnd.random() * 9, 0, 0))

    def paint(p, n, s, i):
        band = noise.noise(Vector((p.x * 9, p.y * 9, p.z * 95)) + off)            # thin beds of sand and iron
        base = mix(tone, LIT, max(0.0, n.z - 0.25) * 0.75 + band * 0.22 + noise.noise(p * 30 + off) * 0.12)
        out = mix(DEEP, base, s * 1.45 - 0.12)
        return mix(out, SAND * (0.6 + 0.45 * s), 1.15 - p.z / 0.02 + noise.noise(p * 45) * 0.6)  # sand blown round the foot
    m.add(rings('rock', loops, True, True), paint, smooth=22)


def pile(m, rnd, at, courses, turn=0.0):
    """Courses of blocks one on another: (width, depth, height, how many blocks round it)."""
    x, y, z = at
    for w, d, h, n in courses:
        if n > 1:
            for i in range(n):
                a = turn + TAU * (i + rnd.uniform(-0.12, 0.12)) / n
                bw = max(w, d) * (1.25 if n < 4 else 3.0 / n) * rnd.uniform(0.92, 1.1) * 0.8
                rock(m, rnd, (x + math.cos(a) * w * 0.27, y + math.sin(a) * d * 0.27, z + h / 2 + rnd.uniform(-0.004, 0.004)), (w * 0.56, bw, h * rnd.uniform(0.98, 1.14)), a, sides=7)
        else:
            rock(m, rnd, (x + rnd.uniform(-0.003, 0.003), y + rnd.uniform(-0.003, 0.003), z + h / 2), (w, d, h * 1.05), turn + rnd.uniform(-0.3, 0.3))
        z += h
        turn += rnd.uniform(0.3, 0.9)
    return z


def butte():
    rnd = random.Random(12)
    m = Model('butte')
    pile(m, rnd, (0, 0, -0.025), [(0.2, 0.17, 0.075, 6), (0.175, 0.15, 0.06, 5), (0.155, 0.135, 0.07, 5), (0.135, 0.12, 0.05, 4), (0.125, 0.11, 0.048, 4), (0.112, 0.1, 0.03, 1)], 0.4)
    # shoulders leaning on it
    pile(m, rnd, (0.105, -0.045, -0.02), [(0.085, 0.075, 0.06, 1), (0.07, 0.062, 0.045, 1), (0.05, 0.046, 0.028, 1)])
    pile(m, rnd, (-0.095, -0.05, -0.02), [(0.08, 0.07, 0.05, 1), (0.058, 0.054, 0.036, 1)])
    rock(m, rnd, (0.03, -0.112, 0.006), (0.06, 0.045, 0.036), 0.3)
    return m


def arch():
    """A natural arch spanning x: two stacked legs, a ring of wedged blocks and a flat cap."""
    rnd = random.Random(7)
    m = Model('arch')
    for sx in (-1, 1):
        z, x = -0.025, sx * 0.108
        for w, d, h in ((0.092, 0.09, 0.055), (0.076, 0.076, 0.045), (0.066, 0.068, 0.04)):
            rock(m, rnd, (x, rnd.uniform(-0.004, 0.004), z + h / 2), (w, d, h * 1.08), rnd.uniform(-0.25, 0.25), sx * 0.05)
            z += h
            x -= sx * 0.005
    # wedges round the span
    n = 5
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        rock(m, rnd, (math.cos(a) * 0.086, rnd.uniform(-0.004, 0.004), 0.112 + math.sin(a) * 0.066), (0.052, 0.066, 0.064), 0, math.pi / 2 - a + math.pi / 2, sides=8)
    rock(m, rnd, (0.004, 0, 0.206), (0.17, 0.082, 0.03), 0.05, 0.04)
    rock(m, rnd, (-0.008, 0.002, 0.23), (0.098, 0.06, 0.024), -0.2, 0.02)
    # fallen blocks at the feet
    for x, y, w, h in ((-0.17, -0.03, 0.062, 0.05), (-0.128, -0.075, 0.075, 0.036), (0.165, -0.035, 0.066, 0.056), (0.13, -0.078, 0.044, 0.03), (0.04, -0.07, 0.024, 0.016), (-0.045, 0.06, 0.03, 0.02)):
        rock(m, rnd, (x, y, h * 0.3), (w, w * 0.8, h), rnd.random() * 3, rnd.uniform(-0.12, 0.12), sides=7)
    return m


def spire():
    rnd = random.Random(23)
    m = Model('spire')
    pile(m, rnd, (0, 0, -0.022), [(0.115, 0.105, 0.05, 3), (0.088, 0.08, 0.042, 1), (0.068, 0.064, 0.036, 1), (0.046, 0.044, 0.034, 1), (0.034, 0.034, 0.02, 1), (0.05, 0.047, 0.03, 1)])
    for x, y, w in ((0.066, -0.03, 0.044), (-0.055, -0.048, 0.034), (0.02, -0.075, 0.022)):
        rock(m, rnd, (x, y, w * 0.2), (w, w * 0.85, w * 0.8), rnd.random() * 3, sides=7)
    return m


def rubble():
    rnd = random.Random(4)
    m = Model('redRocks')
    for x, y, w, h in ((0, 0, 0.058, 0.046), (0.042, -0.012, 0.034, 0.026), (-0.034, -0.022, 0.026, 0.02), (0.016, -0.04, 0.019, 0.013), (-0.05, 0.016, 0.014, 0.01)):
        rock(m, rnd, (x, y, h * 0.32), (w, w * 0.85, h), rnd.random() * 3, rnd.uniform(-0.12, 0.12), sides=7)
    return m


def cactus():
    """A saguaro: ribbed, two arms, a pink bloom on top."""
    m = Model('cactus')
    deep, green, tip = rgb('#2f6236'), rgb('#5f9a4c'), rgb('#a9c96c')
    n = 14

    def limb(path, r):
        path = [Vector(p) for p in path]
        loops = []
        prev = None
        for k, p in enumerate(path):
            d = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized()
            u = (prev if prev else Vector((0, 1, 0)))
            u = (u - d * u.dot(d)).normalized()
            prev, w = u, d.cross(u)
            q = r[k]
            loops.append([p + (u * math.cos(TAU * i / n) + w * math.sin(TAU * i / n)) * q * (1.0 if i % 2 else 0.8) for i in range(n)])
        m.add(rings('limb', loops, True, True), lambda p, q, s, i: mix(deep, mix(green, tip, q.z * 0.5 + (0.35 if i % n % 2 else -0.1)), s * 1.5 - 0.15), smooth=50)
    limb([(0, 0, -0.01), (0, 0, 0.03), (0.001, 0, 0.075), (0, 0, 0.108), (0, 0, 0.12), (0, 0, 0.125)], [0.0125, 0.0142, 0.0145, 0.0125, 0.0085, 0.003])
    limb([(0.008, 0, 0.05), (0.026, 0, 0.05), (0.0345, 0, 0.058), (0.036, 0, 0.078), (0.036, 0, 0.09), (0.036, 0, 0.095)], [0.0075, 0.0085, 0.009, 0.0088, 0.0065, 0.002])
    limb([(-0.008, 0, 0.064), (-0.022, 0, 0.065), (-0.0295, 0, 0.073), (-0.031, 0, 0.09), (-0.031, 0, 0.099), (-0.031, 0, 0.103)], [0.0068, 0.0076, 0.008, 0.0078, 0.0056, 0.002])
    return m


def grass():
    rnd = random.Random(6)
    m = Model('desertGrass')
    base, tip = rgb('#6d7a2e'), rgb('#c0bd62')
    verts, faces, tall = [], [], []
    for k in range(15):
        b = k * 2.4 + rnd.uniform(-0.3, 0.3)
        h, reach = rnd.uniform(0.016, 0.034), rnd.uniform(0.012, 0.026)
        out, side = Vector((math.cos(b), math.sin(b), 0)), Vector((-math.sin(b), math.cos(b), 0)) * 0.0022
        o, i = out * 0.003 + Vector((0, 0, -0.003)), len(verts)
        mid = out * reach * 0.45 + Vector((0, 0, h * 0.75))
        verts += [o - side, o + side, mid + side, mid - side, out * reach + Vector((0, 0, h))]
        tall += [0, 0, 0.6, 0.6, 1]
        faces += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    m.add(obj('blades', verts, faces), lambda p, n, s, i: mix(base, tip, tall[i]), up=0.8)
    return m


def skull():
    """An ox skull, half sunk in the sand, facing -y."""
    m = Model('skull')
    bone, stain, hole = rgb('#fff3da'), rgb('#b98f60'), rgb('#4a2f20')
    paint = lambda p, n, s, i: mix(stain, bone, s * 1.4 - 0.1 + n.z * 0.15)
    m.add(tube('head', [(0, 0.022, 0.012), (0, 0.012, 0.0165), (0, -0.004, 0.0165), (0, -0.022, 0.0115), (0, -0.038, 0.0075), (0, -0.045, 0.006)], [0.009, 0.0165, 0.0155, 0.0105, 0.0088, 0.005], 10), paint)
    for sx in (-1, 1):
        m.add(tube('horn', [(sx * 0.012, 0.014, 0.022), (sx * 0.027, 0.016, 0.025), (sx * 0.04, 0.011, 0.033), (sx * 0.046, 0.003, 0.045)], [0.0052, 0.0046, 0.0033, 0.0006], 7), paint)
        m.add(tube('socket', [(sx * 0.0105, -0.002, 0.0235), (sx * 0.0135, -0.004, 0.0275)], [0.0045, 0.0036], 8), lambda p, n, s, i: hole)
        m.add(tube('nose', [(sx * 0.0035, -0.036, 0.0135), (sx * 0.0038, -0.038, 0.0157)], [0.0022, 0.0016], 6), lambda p, n, s, i: hole)
    return m


def tumbleweed():
    """A tangle of dry twigs, about its middle."""
    rnd = random.Random(3)
    m = Model('tumbleweed')
    brown, pale = rgb('#8a6233'), rgb('#dcb878')
    for k in range(20):
        u = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        w = u.cross(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)))).normalized()
        r, a0, sweep = rnd.uniform(0.026, 0.044), rnd.random() * TAU, rnd.uniform(2.2, 4.2)
        c = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * 0.007
        path = [c + (u * math.cos(a0 + sweep * j / 6) + w * math.sin(a0 + sweep * j / 6)) * r * (0.8 + 0.2 * j / 6) for j in range(7)]
        m.add(tube('twig', path, [0.0016] * 6 + [0.0006], 3, caps=False), lambda p, n, s, i: mix(brown, pale, p.length / 0.044 * 1.1 - 0.35))
    return m



def palm():
    """A date palm leaning over the water: ringed trunk, arching fronds, a bunch of dates."""
    rnd = random.Random(17)
    m = Model('palm')
    n, path, radii = 15, [], []
    for k in range(n):
        t = k / (n - 1)
        path.append((0.05 * t * t, 0.006 * math.sin(t * 3), -0.01 + 0.215 * t))
        radii.append((0.0125 - 0.0055 * t) * (1.12 if k % 2 else 0.92) * (1.35 if k == 0 else 1))
    trunk, pale = rgb('#7a5a3a'), rgb('#c09a68')
    m.add(tube('trunk', path, radii, 8), lambda p, q, s, i: mix(trunk * 0.6, pale if (i // 8) % 2 else trunk, s * 1.1), smooth=50)
    top = Vector(path[-1])
    deep, green, tip = rgb('#2f6a34'), rgb('#6da347'), rgb('#c2cf6a')
    for k in range(13):
        a, rise = k * 2.4, (0.75 if k > 8 else 0.42 if k > 4 else 0.08) + rnd.uniform(-0.08, 0.08)
        out, side, L = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)), rnd.uniform(0.1, 0.125)
        rib = [top + out * L * (t * 0.95) + Vector((0, 0, L * (rise * t * 1.6 - 1.05 * t * t))) for t in (i / 7 for i in range(8))]
        verts, faces, tall = [], [], []
        for j, c in enumerate(rib):
            t = j / 7
            w = 0.0215 * math.sin(math.pi * (0.1 + 0.86 * t)) ** 0.8
            saw = 1.0 if j % 2 else 0.62
            verts += [c + Vector((0, 0, 0.002)), c + side * w * saw - Vector((0, 0, w * 0.55)) + out * 0.006, c - side * w * saw - Vector((0, 0, w * 0.55)) + out * 0.006]
            tall += [t, t + 0.25, t + 0.25]
        for j in range(7):
            i = j * 3
            faces += [(i, i + 1, i + 4, i + 3), (i + 3, i + 5, i + 2, i)]
        N = len(verts)
        m.add(obj('frond', verts + [v - Vector((0, 0, 0.0008)) for v in verts], faces + [tuple(i + N for i in f[::-1]) for f in faces]), lambda p, q, s, i, tall=tall, N=N: mix(mix(deep, green, s * 0.9 + 0.15), tip, (tall[i % N] - 0.55) * 1.1), up=0.35)
    for k in range(12):
        a = k * 2.4
        c = top + Vector((math.cos(a) * 0.0085 + 0.005, math.sin(a) * 0.0085, -0.012 - 0.0014 * k))
        m.add(tube('date', [c + Vector((0, 0, 0.004)), c, c - Vector((0, 0, 0.004))], [0.0014, 0.0036, 0.001], 5), flat(rgb('#a4501e')))
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/desert.js')
    pack([arch(), butte(), spire(), rubble(), cactus(), grass(), skull(), tumbleweed(), palm()], out,
         '// Settlers — the desert\'s models. Made by tools/settlers/scenery/desert.py (Blender):\n// change that and run it again rather than editing this.\n')
