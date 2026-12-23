"""Settlers scenery — the forest tile's models, made in Blender: pines with layered
skirts of needles, round leafy trees, a hollow log, ferns, bushes and mushrooms.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/forest.py

writes web/games/settlers/js/view/models/forest.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Model, Vector, blobs, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402

TAU = math.pi * 2
BARK, BARK_LIGHT, BARK_DARK = rgb('#8c6844'), rgb('#b89468'), rgb('#4a3522')


def bark(p, n, s, i):
    streak = noise.noise(Vector((math.atan2(p.y, p.x) * 3, 0.3, p.z * 9)))
    return mix(BARK_DARK, mix(BARK, BARK_LIGHT, 0.5 + streak), 0.15 + s * 0.95)


def trunk(rnd, height, r, sides=10):
    """A trunk that flares into roots."""
    loops, toes, turn = [], 5, rnd.random() * TAU
    for z, k, root in [(0, 1.5, 0.75), (0.014, 1.2, 0.35), (0.035, 0.95, 0.12), (height, 0.8, 0)]:
        loops.append([(math.cos(a) * r * k * (1 + root * max(0, math.cos(a * toes + turn))),
                       math.sin(a) * r * k * (1 + root * max(0, math.cos(a * toes + turn))), z)
                      for a in (TAU * i / sides for i in range(sides))])
    return rings('trunk', loops)


def pine(name, seed, tiers, height, wide):
    rnd = random.Random(seed)
    m = Model(name)
    m.add(trunk(rnd, 0.12, 0.021), bark)
    low = 0.065
    deep, body, tip = rgb('#24583a'), rgb('#429a5a'), rgb('#a2d67c')
    for k in range(tiers):
        f = k / (tiers - 1)
        r1 = wide * (1 - f) ** 0.85 * 0.8 + wide * 0.3          # how far this skirt reaches
        z0 = low + (height - low) * (f * 0.74)                  # its hem
        z1 = height if k == tiers - 1 else z0 + (height - low) * (0.34 - 0.05 * f)
        top = 0.0 if k == tiers - 1 else r1 * 0.22
        fronds = max(7, round(11 - 4 * f))
        turn = rnd.random() * TAU
        lengths = [rnd.uniform(0.9, 1.1) for _ in range(fronds)]
        drops = [rnd.uniform(-0.006, 0.006) for _ in range(fronds)]
        loops, tones = [], []
        # down the outside from the top to the hem, then back underneath
        for step, (t, under) in enumerate([(0.0, 0), (0.4, 0), (0.75, 0), (1.0, 0), (0.62, 1)]):
            loop, tone = [], []
            for i in range(fronds * 4):
                j, p = divmod(i, 4)
                peak = [1.0, 0.55, 0.0, 0.55][p]                # 1 along a frond, 0 between two
                j = (j + (p >= 2)) % fronds
                a = turn + TAU * i / (fronds * 4)
                hem = r1 * (0.76 + 0.26 * peak * lengths[j])
                r = top + (hem - top) * (t ** 0.85)
                z = z1 + (z0 - z1) * (t ** 1.15)
                if under:
                    z = z0 + 0.024 * (1 - 0.4 * f)
                else:
                    r += 0.0065 * t * (peak - 0.4)               # each frond is rounded
                    z += t * t * (0.016 * (1 - peak) - 0.006 * peak + drops[j]) + 0.004 * t * peak
                loop.append((math.cos(a) * r, math.sin(a) * r, z))
                tone.append((t, peak, under))
            loops.append(loop)
            tones.append(tone)
        tone = [x for ring in reversed(tones) for x in ring]

        def needles(p, n, s, i, tone=tone):
            t, peak, under = tone[i]
            if under:
                return deep * 0.6
            c = mix(deep, body, 0.1 + s * 0.8 + t * 0.2)
            return mix(c, tip, (t ** 2) * (0.3 + 0.6 * peak) * (0.45 + 0.55 * s) + 0.25 * f * (1 - t))

        m.add(rings('skirt', loops[::-1]), needles)
    return m


LEAF_DEEP, LEAF, LEAF_LIGHT = rgb('#2c5e28'), rgb('#549a3c'), rgb('#b9d968')


def leaves(z0, z1):
    def paint(p, n, s, i):
        up = (p.z - z0) / (z1 - z0)
        c = mix(LEAF_DEEP, LEAF, (s - 0.25) * 1.6)
        # sunlit dabs on the tops of the clumps, with a ragged edge as if brushed on
        dab = n.z * 0.8 + up * 0.55 - 0.72 + noise.noise(p * 55) * 0.35
        return mix(c, LEAF_LIGHT, max(0.0, dab) * 1.15 * min(1, s * 1.3)) * (0.78 + 0.3 * up)
    return paint


def crown(rnd, x, y, z, r, clumps, flat=0.92):
    """A ball of leaf clumps, evenly spread with a little disorder."""
    balls = [(x, y, z, r * 0.8)]
    for i in range(clumps):
        h = 1 - 2 * (i + 0.5) / clumps
        a = i * 2.39996 + rnd.uniform(-0.25, 0.25)
        q = math.sqrt(1 - h * h)
        c = r * rnd.uniform(0.3, 0.42)
        d = r - c * rnd.uniform(0.75, 0.95)
        balls.append((x + math.cos(a) * q * d, y + math.sin(a) * q * d, z + h * d * flat, c))
    return balls


def leafy(name, seed, r, z, clumps, extra=()):
    rnd = random.Random(seed)
    m = Model(name)
    m.add(trunk(rnd, z, 0.02), bark)
    balls = crown(rnd, 0, 0, z, r, clumps)
    for (x, y, dz, rr, n) in extra:
        balls += crown(rnd, x, y, z + dz, rr, n)
    m.add(blobs('crown', balls, 0.0055, 1250, smooth=1), leaves(z - r, z + r))
    return m


def bush():
    rnd = random.Random(9)
    m = Model('bush')
    balls = crown(rnd, 0, 0, 0.022, 0.042, 12) + crown(rnd, 0.042, 0.012, 0.016, 0.03, 9) + crown(rnd, -0.03, 0.026, 0.014, 0.027, 8)
    m.add(blobs('bush', balls, 0.0045, 420), leaves(-0.01, 0.065))
    return m


def log():
    """A fallen trunk, hollow at one end, with broken branches."""
    rnd = random.Random(4)
    m = Model('log')
    sides, r, half = 16, 0.034, 0.17
    ridge = [rnd.uniform(-1, 1) for _ in range(sides)]
    jag = [[rnd.uniform(-1, 1) for _ in range(sides)] for _ in range(2)]

    def loop(x, k, end=None):
        out = []
        for i in range(sides):
            a = TAU * i / sides
            rr = r * k * (1 + 0.09 * ridge[i] + 0.05 * math.sin(x * 40 + i))
            xx = x + (0.016 * jag[end][i] if end is not None else 0)
            bend = 0.012 * math.cos(x * 9)
            out.append((xx, math.cos(a) * rr + bend, max(0.001, math.sin(a) * rr + r * 0.86)))
        return out

    loops = [loop(-half + 0.05, 0.5), loop(-half + 0.02, 0.72), loop(-half, 0.8, 0), loop(-half, 1.08, 0)]
    loops += [loop(-half + 2 * half * t, 1.05 - 0.17 * t) for t in (0.15, 0.32, 0.5, 0.68, 0.85)]
    loops += [loop(half, 0.86, 1), loop(half, 0.66, 1), loop(half - 0.02, 0.6), loop(half - 0.05, 0.42)]
    wood, inside, moss = rgb('#8d7040'), rgb('#3a2413'), rgb('#6f9a3a')

    def paint(p, n, s, i):
        if abs(p.y - 0.012 * math.cos(p.x * 9)) < r * 0.75 and abs(p.z - r * 0.86) < r * 0.7 and abs(p.x) > half - 0.055 and n.dot(Vector((0, p.y, p.z - r * 0.86))) < 0:
            return inside * (0.35 + 0.8 * s)
        streak = noise.noise(Vector((p.x * 12, p.y * 90, p.z * 90)))
        c = mix(BARK_DARK, wood, 0.2 + s * 0.75 + streak * 0.55)
        green = noise.noise(p * 22) * 1.8 + n.z - 0.85                # moss along the top
        return mix(c, moss, min(0.85, green * 1.6))

    m.add(rings('log', loops, True, True), paint)
    for x, y, tilt, ln in [(-0.05, 0.6, 0.9, 0.055), (0.06, -0.75, 0.6, 0.045)]:
        d = Vector((0.45, y, tilt)).normalized()
        a = Vector((x, d.y * r * 0.5, r * 0.9 + d.z * r * 0.4))
        m.add(tube('stub', [a, a + d * ln * 0.55, a + d * ln + Vector((0.006, 0, 0.004))], [0.012, 0.008, 0.006], 6), paint)
    return m


def fern():
    """Arching fronds round a middle, each with leaflets down both sides."""
    rnd = random.Random(12)
    m = Model('fern')
    lo, hi = rgb('#2f6a2c'), rgb('#86bf4a')
    n = 7
    for i in range(n):
        a = TAU * i / n + rnd.uniform(-0.25, 0.25)
        ln = rnd.uniform(0.06, 0.082)
        d, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        high = rnd.uniform(0.03, 0.042)
        at = lambda t: d * ln * t + Vector((0, 0, 0.004 + high * math.sin(t * 2.5)))
        verts, faces = [], []
        steps = 6
        for s in range(steps):
            t0, t1 = s / steps, (s + 0.95) / steps
            w = 0.021 * math.sin((s + 1.1) / (steps + 0.6) * math.pi) ** 0.8
            for sg in (-1, 1):
                b = len(verts)
                verts += [at(t0), at(t1), at((s + 1.35) / steps) + side * sg * w - Vector((0, 0, w * 0.25))]
                faces.append((b, b + 1, b + 2) if sg < 0 else (b + 1, b, b + 2))

        def paint(p, n, s, i, ln=ln):
            return mix(lo, hi, math.hypot(p.x, p.y) / ln * 1.05)
        m.add(obj('frond', verts, faces), paint)
    return m


def mushrooms():
    rnd = random.Random(3)
    m = Model('mushrooms')
    red, dark, cream = rgb('#d8432f'), rgb('#8a2318'), rgb('#f3e6cd')
    for x, y, h, r in [(0, 0, 0.034, 0.019), (0.026, 0.01, 0.022, 0.013), (-0.012, 0.024, 0.017, 0.010)]:
        c = Vector((x, y, 0))
        m.add(tube('stem', [c, c + Vector((0, 0, h * 0.5)), c + Vector((0, 0, h))], [r * 0.38, r * 0.3, r * 0.3], 6), lambda p, n, s, i: cream * (0.5 + 0.5 * s))
        loops = []
        for q, z in [(0.3, 0.1), (0.95, -0.05), (1, 0.12), (0.82, 0.5), (0.45, 0.8), (0.02, 0.9)]:
            loops.append([(x + math.cos(TAU * i / 9) * r * q, y + math.sin(TAU * i / 9) * r * q, h + z * r) for i in range(9)])
        m.add(rings('cap', loops), lambda p, n, s, i: cream * 0.7 if n.z < -0.3 else mix(dark, red, 0.3 + s))
        # white spots
        for i in range(4):
            a = TAU * i / 4 + rnd.random()
            q = 0.6 if i else 0.05
            zz = 0.72 if i else 0.93
            n = Vector((math.cos(a) * q, math.sin(a) * q, zz)).normalized()
            u = n.cross(Vector((0.1, 0.3, 0.9))).normalized()
            w = n.cross(u)
            mid = Vector((x + math.cos(a) * r * q, y + math.sin(a) * r * q, h + zz * r)) + n * 0.0008
            m.add(obj('dot', [mid + (u * math.cos(b) + w * math.sin(b)) * r * 0.17 for b in (TAU * j / 5 for j in range(5))], [(0, 1, 2, 3, 4)]), lambda p, n, s, i: cream)
    return m



def cut_face(at, axis, r):
    """Paint for sawn timber: rings on the sawn end, bark round the outside."""
    at, axis = Vector(at), Vector(axis).normalized()
    pale, ring, bark_ = rgb('#e8c68c'), rgb('#b98a4e'), rgb('#7d5a38')

    def paint(p, n, s, i):
        d = p - at
        out = (d - axis * d.dot(axis)).length / r
        if abs(n.dot(axis)) > 0.6:
            return mix(bark_, mix(ring, pale, 0.5 + 0.5 * math.sin(out * 24)), (0.93 - out) * 9) * (0.6 + 0.5 * s)
        streak = noise.noise(Vector((p.x * 60, p.y * 60, p.z * 60)))
        return mix(BARK_DARK, bark_, s + streak * 0.7)
    return paint


def sawn(m, a, b, r, sides=11):
    """A length of trunk from a to b, sawn off square at both ends."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    u = d.cross(Vector((0.3, 0.2, 0.93))).normalized()
    w = d.cross(u)
    ring = lambda c, k: [c + (u * math.cos(TAU * i / sides) + w * math.sin(TAU * i / sides)) * r * k * (1 + (0.05 * math.sin(i * 2.7) if k > 0.9 else 0)) for i in range(sides)]
    m.add(rings('sawn', [ring(a, k) for k in (0.02, 0.35, 0.7, 1)] + [ring(b, k) for k in (1, 0.7, 0.35, 0.02)]), cut_face(a, d, r), smooth=40)


def stump():
    """What a felled tree leaves: roots, a sawn top and a few chips."""
    rnd = random.Random(8)
    m = Model('stump')
    n, r = 20, 0.03
    loops = []
    for z, k, flare in ((-0.006, 1.35, 0.55), (0.006, 1.12, 0.3), (0.018, 1.0, 0.1), (0.034, 0.95, 0.04), (0.0355, 0.78, 0), (0.0355, 0.52, 0), (0.0355, 0.27, 0), (0.0355, 0.02, 0)):
        loops.append([(math.cos(a) * r * k * (1 + flare * max(0, math.cos(a * 5 + 0.6)) ** 2), math.sin(a) * r * k * (1 + flare * max(0, math.cos(a * 5 + 0.6)) ** 2), z) for a in (TAU * i / n for i in range(n))])
    m.add(rings('stump', loops), cut_face((0, 0, 0), (0, 0, 1), r * 0.95), smooth=40)
    for k in range(7):
        a, d = k * 2.4, rnd.uniform(0.045, 0.062)
        c = Vector((math.cos(a) * d, math.sin(a) * d, 0.0025))
        t = rnd.random() * TAU
        u, w = Vector((math.cos(t), math.sin(t), 0.15)) * 0.0065, Vector((-math.sin(t), math.cos(t), 0)) * 0.003
        m.add(obj('chip', [c - u - w, c + u - w, c + u + w, c - u + w, c + Vector((0, 0, 0.003))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), lambda p, q, s, i: rgb('#edcf98') * (0.7 + 0.4 * s), smooth=False)
    return m


def log_pile():
    """Sawn logs stacked between stakes along x, and a chopping block with the axe in it."""
    rnd = random.Random(3)
    m = Model('logPile')
    r = 0.0195
    for row, n in enumerate((4, 3, 2)):
        for k in range(n):
            y, z = (k - (n - 1) / 2) * r * 2.02, r * 0.95 + row * r * 1.75
            half = 0.075 + rnd.uniform(-0.008, 0.008)
            sawn(m, (-half, y, z), (half, y + rnd.uniform(-0.002, 0.002), z), r * rnd.uniform(0.93, 1.03))
    for x in (-0.045, 0.045):
        for sy in (-1, 1):
            m.add(tube('stake', [(x, sy * 0.083, -0.01), (x, sy * 0.081, 0.062)], [0.0045, 0.0038], 6), bark, smooth=40)
    sawn(m, (0.13, 0.02, -0.004), (0.131, 0.02, 0.036), 0.0265, 14)
    a, b = Vector((0.127, 0.018, 0.045)), Vector((0.168, 0.052, 0.082))
    m.add(tube('haft', [a, a + (b - a) * 0.5 + Vector((0, 0, 0.004)), b], [0.003, 0.0027, 0.0034], 6), lambda p, n_, s, i: rgb('#d3a565') * (0.55 + 0.5 * s))
    steel = rgb('#b9c2cc')
    m.add(rings('axe', [[(0.121, 0.013, 0.05), (0.127, 0.0215, 0.053), (0.133, 0.0225, 0.045), (0.126, 0.0125, 0.041)], [(0.1335, 0.0135, 0.0335), (0.1337, 0.0138, 0.0335), (0.1397, 0.0195, 0.035), (0.1395, 0.0192, 0.035)]], True, True), lambda p, n_, s, i: steel * (0.45 + 0.6 * s), smooth=False)
    for x, y, t in ((0.09, 0.075, 0.5), (0.105, 0.09, 2.0)):  # split wood waiting
        d = Vector((math.cos(t), math.sin(t), 0)) * 0.024
        sawn(m, Vector((x, y, 0.008)) - d, Vector((x, y, 0.008)) + d, 0.0088, 7)
    return m


if __name__ == '__main__':
    reset()
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, '../../../web/games/settlers/js/view/models/forest.js')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    pack([
        pine('pineTall', 1, 5, 0.43, 0.105),
        pine('pineWide', 7, 4, 0.35, 0.112),
        leafy('leafyRound', 2, 0.098, 0.2, 22),
        leafy('leafyTwin', 6, 0.085, 0.19, 18, extra=[(0.055, 0.02, 0.045, 0.058, 13)]),
        bush(), log(), fern(), mushrooms(), stump(), log_pile(),
    ], out, '// Settlers — the forest\'s models. Made by tools/settlers/scenery/forest.py (Blender):\n// change that and run it again rather than editing this.\n')
