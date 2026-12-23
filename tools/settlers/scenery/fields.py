"""Settlers scenery — the wheat field's models, made in Blender: standing wheat and
stubble by the row, a windmill (its sails apart, so they can turn), sheaves, round bales,
a hay cart and a scarecrow.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/fields.py

writes web/games/settlers/js/view/models/fields.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Model, Vector, blobs, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402

TAU = math.pi * 2
ROOT, STALK, EAR, EAR_LIGHT = rgb('#8a6a26'), rgb('#cfa53c'), rgb('#efbd45'), rgb('#ffe894')
STRAW_DARK, STRAW, STRAW_LIGHT = rgb('#b98532'), rgb('#efc258'), rgb('#ffe79a')
WOOD, WOOD_DARK, WOOD_LIGHT = rgb('#8a6239'), rgb('#4a301b'), rgb('#b98a55')


def timber(p, n, s, i):
    return mix(WOOD_DARK, mix(WOOD, WOOD_LIGHT, 0.45 + n.z * 0.4 + noise.noise(p * 60) * 0.6), s * 1.2)


def straw(p, n, s, i):
    streak = noise.noise(Vector((p.x * 130, p.y * 130, p.z * 25)))
    return mix(STRAW_DARK, mix(STRAW, STRAW_LIGHT, 0.35 + streak * 0.8 + n.z * 0.25), s * 1.2 + 0.1)


def flat(c):
    return lambda p, n, s, i: c * (0.5 + 0.55 * s)


def block(m, c, size, paint, turn=0.0, tilt=(0, 0)):
    """A little box: c its middle, size its width, depth and height."""
    w, d, h = (k / 2 for k in size)
    co, si = math.cos(turn), math.sin(turn)
    m.add(rings('block', [[(c[0] + x * co - y * si, c[1] + x * si + y * co, c[2] + z + x * tilt[0] + y * tilt[1]) for x, y in ((-w, -d), (w, -d), (w, d), (-w, d))]
                          for z in (-h, h)], True, True), paint, smooth=False)


def wheat():
    """A short length of a row (along x): stalks leaning every way, heavy ears on top."""
    rnd = random.Random(3)
    m = Model('wheat')
    verts, faces, tone = [], [], []

    def put(points, face, t):
        b = len(verts)
        verts.extend(points)
        tone.extend(t)
        faces.extend(tuple(b + i for i in f) for f in face)
    count = 17
    for k in range(count):
        x = -0.055 + 0.11 * (k + 0.5) / count + rnd.uniform(-0.004, 0.004)
        y = rnd.uniform(-0.017, 0.017)
        tall = rnd.uniform(0.07, 0.092)
        a = rnd.random() * TAU
        lean = Vector((math.cos(a), math.sin(a), 0)) * rnd.uniform(0.004, 0.014)
        root, neck = Vector((x, y, -0.002)), Vector((x, y, tall)) + lean
        side = Vector((math.cos(a + 1.57), math.sin(a + 1.57), 0)) * 0.0022
        put([root - side, root + side, neck + side * 0.6, neck - side * 0.6], [(0, 1, 2, 3)], [0, 0, 0.6, 0.6])
        # the ear: a plump spindle nodding the way the stalk leans
        long, fat = rnd.uniform(0.026, 0.034), rnd.uniform(0.0052, 0.0066)
        d = (Vector((0, 0, 1)) + lean * 45).normalized()
        u = d.cross(Vector((0.2, 1, 0.1))).normalized()
        w = d.cross(u)
        waist = [neck + d * long * 0.38 + (u * math.cos(b) + w * math.sin(b)) * fat for b in (0, TAU / 3, TAU * 2 / 3)]
        put([neck] + waist + [neck + d * long], [(0, 2, 1), (0, 3, 2), (0, 1, 3), (1, 2, 4), (2, 3, 4), (3, 1, 4)], [0.7, 0.9, 0.9, 0.9, 1.15])
        if k % 3 == 0:  # a dry leaf
            b = a + rnd.uniform(1, 4)
            j = root + (neck - root) * 0.55
            put([j, j + Vector((0, 0, 0.006)), j + Vector((math.cos(b) * 0.022, math.sin(b) * 0.022, 0.012))], [(0, 1, 2)], [0.45, 0.45, 0.7])
    tint = [rnd.uniform(-0.12, 0.12) for _ in verts]

    def paint(p, n, s, i):
        t = tone[i]
        return mix(mix(ROOT, STALK, t * 1.6), mix(EAR, EAR_LIGHT, (t - 0.85) * 2.6 + tint[i]), (t - 0.5) * 3)
    m.add(obj('wheat', verts, faces), paint, up=0.75)
    return m


def stubble():
    """The same length of row after the scythe."""
    rnd = random.Random(8)
    m = Model('stubble')
    verts, faces = [], []
    for k in range(20):
        x, y = -0.055 + 0.11 * (k + 0.5) / 20, rnd.uniform(-0.012, 0.012)
        a, h = rnd.random() * TAU, rnd.uniform(0.012, 0.022)
        b, sx, sy = len(verts), math.cos(a) * 0.0026, math.sin(a) * 0.0026
        ox, oy = rnd.uniform(-0.004, 0.004), rnd.uniform(-0.004, 0.004)
        verts += [(x - sx, y - sy, -0.002), (x + sx, y + sy, -0.002), (x + sx + ox, y + sy + oy, h), (x - sx + ox, y - sy + oy, h)]
        faces.append((b, b + 1, b + 2, b + 3))
    m.add(obj('stubble', verts, faces), lambda p, n, s, i: mix(ROOT, STRAW_LIGHT, 0.25 + p.z / 0.022 * 0.7), up=0.75)
    return m


def sheaf(m, rnd, foot, top, r=0.014):
    """A bundle of cut wheat tied round the middle, ears up."""
    foot, top = Vector(foot), Vector(top)
    d = top - foot
    n = 9
    ragged = [rnd.uniform(-0.05, 0.05) for _ in range(n)]
    loops, axis = [], d.normalized()
    u = axis.cross(Vector((0.3, 0.9, 0.1))).normalized()
    w = axis.cross(u)
    for t, k, rough in ((0, 1.25, 1), (0.3, 0.95, 0), (0.52, 0.62, 0), (0.6, 0.62, 0), (0.78, 1.05, 0), (0.95, 1.35, 1), (1.05, 0.5, 0)):
        loops.append([foot + d * (t + rough * ragged[i]) + (u * math.cos(a) + w * math.sin(a)) * r * k * (1 + 0.12 * (i % 2)) for i, a in enumerate(TAU * j / n for j in range(n))])
    band = rgb('#8a5a2a')
    length = d.length

    def paint(p, q, s, i):
        t = (p - foot).dot(axis) / length
        if 0.515 < t < 0.61:
            return band * (0.5 + 0.6 * s)
        c = straw(p, q, s, i)
        return mix(c, EAR_LIGHT, (t - 0.75) * 1.6)
    m.add(rings('sheaf', loops, True, True), paint, smooth=40)
    # ears sticking out of the top
    for j in range(8):
        a = TAU * j / 8 + rnd.uniform(-0.2, 0.2)
        out = u * math.cos(a) + w * math.sin(a)
        b = foot + d * rnd.uniform(0.86, 0.98) + out * r * 1.0
        tip = b + axis * rnd.uniform(0.014, 0.022) + out * 0.009
        m.add(tube('ear', [b, b + (tip - b) * 0.5, tip], [0.0024, 0.0036, 0.0006], 4, caps=False), flat(EAR_LIGHT))


def stook():
    rnd = random.Random(5)
    m = Model('stook')
    for i in range(5):
        a = TAU * i / 5 + 0.3
        sheaf(m, rnd, (math.cos(a) * 0.034, math.sin(a) * 0.034, -0.002), (math.cos(a) * 0.011, math.sin(a) * 0.011, 0.088 + rnd.uniform(-0.005, 0.005)))
    return m


def bale():
    """A round bale lying on its side, wound tight."""
    m = Model('bale')
    n, r, half = 18, 0.05, 0.043
    loops = []
    for x, k in ((-half, 0.0), (-half - 0.002, 0.45), (-half - 0.001, 0.9), (-half + 0.006, 1.0), (-0.016, 1.03), (-0.013, 1.0), (0.013, 1.0), (0.016, 1.03), (half - 0.006, 1.0), (half + 0.001, 0.9), (half + 0.002, 0.45), (half, 0.0)):
        loops.append([(x, math.cos(a) * max(0.001, r * k) * (1 + 0.012 * math.sin(5 * a + x * 60)), r * 0.96 + math.sin(a) * max(0.001, r * k) * (1 + 0.012 * math.sin(5 * a + x * 60))) for a in (TAU * i / n for i in range(n))])

    def paint(p, q, s, i):
        y, z = p.y, p.z - r * 0.96
        d = math.hypot(y, z) / r
        if abs(q.x) > 0.6:                                   # the wound ends
            spiral = math.sin((d * 5 + math.atan2(z, y) / TAU) * TAU)
            return mix(STRAW, STRAW_LIGHT, 0.5 + 0.5 * spiral) * (0.8 + 0.3 * s) * (0.72 if spiral < -0.6 else 1)
        return straw(Vector((p.x, y * 0.3, z * 0.3)), q, s, i)
    m.add(rings('bale', loops), paint, smooth=50)
    rnd = random.Random(2)
    for k in range(16):  # loose straws
        a, x = rnd.random() * TAU, rnd.uniform(-half, half)
        b = Vector((x, math.cos(a) * r * 0.99, r * 0.96 + math.sin(a) * r * 0.99))
        t = b + Vector((rnd.uniform(-0.014, 0.014), math.cos(a + 0.5) * 0.013, max(-b.z, math.sin(a + 0.5) * 0.013)))
        m.add(tube('wisp', [b, t], [0.0014, 0.0005], 3, caps=False), flat(STRAW_LIGHT))
    return m


def wheel(m, x, y, r, z=None):
    """A spoked cart wheel in the y-z plane."""
    z = r if z is None else z
    n = 14
    loops = [[(x + dx, y + math.cos(a) * q, z + math.sin(a) * q) for a in (TAU * i / n for i in range(n))] for dx, q in ((-0.004, r * 0.8), (-0.004, r), (0.004, r), (0.004, r * 0.8), (-0.004, r * 0.8))]
    m.add(rings('rim', loops), timber, smooth=False)
    for k in range(4):
        a = math.pi * k / 4 + 0.2
        d = Vector((0, math.cos(a), math.sin(a))) * r * 0.85
        c = Vector((x, y, z))
        m.add(tube('spoke', [c - d, c + d], [0.0028, 0.0028], 4), timber, smooth=False)
    m.add(tube('hub', [(x - 0.008, y, z), (x + 0.008, y, z)], [0.007, 0.007], 7), timber, smooth=False)


def cart():
    """A two-wheeled hay cart, heaped high, shafts resting on the ground (toward -y)."""
    rnd = random.Random(7)
    m = Model('hayCart')
    for i in range(5):
        block(m, ((i - 2) * 0.0175, 0, 0.042), (0.0162, 0.125, 0.006), timber)
    for sx in (-1, 1):
        for z in (0.054, 0.068):
            block(m, (sx * 0.044, 0, z), (0.004, 0.125, 0.009), timber)
        for y in (-0.055, 0, 0.055):
            block(m, (sx * 0.0475, y, 0.056), (0.005, 0.006, 0.042), timber)
        m.add(tube('shaft', [(sx * 0.034, 0.05, 0.036), (sx * 0.034, -0.06, 0.036), (sx * 0.026, -0.15, 0.003)], [0.0045, 0.0045, 0.0035], 5), timber, smooth=False)
        wheel(m, sx * 0.058, 0.01, 0.038)
    m.add(tube('axle', [(-0.06, 0.01, 0.038), (0.06, 0.01, 0.038)], [0.0045, 0.0045], 5), timber, smooth=False)
    balls = [(rnd.uniform(-0.024, 0.024), rnd.uniform(-0.042, 0.042), 0.058 + rnd.uniform(0, 0.022), rnd.uniform(0.02, 0.028)) for _ in range(17)] + [(0, 0.005, 0.088, 0.027), (0, -0.025, 0.08, 0.024)]
    hay = blobs('hay', balls, 0.004, 420, smooth=1)
    for v in hay.data.vertices:
        v.co += v.normal * 0.004 * noise.noise(v.co * 70)
    m.add(hay, straw, smooth=40)
    for k in range(26):  # hay hanging out
        a = rnd.random() * TAU
        b = Vector((math.cos(a) * 0.034, math.sin(a) * 0.052, rnd.uniform(0.062, 0.085)))
        m.add(tube('wisp', [b, b + Vector((math.cos(a) * 0.012, math.sin(a) * 0.012, rnd.uniform(-0.014, 0.006)))], [0.0017, 0.0005], 3, caps=False), flat(STRAW_LIGHT))
    # a pitchfork stuck in the top
    a, b = Vector((0.012, 0.02, 0.085)), Vector((0.034, 0.05, 0.165))
    m.add(tube('fork', [a, b], [0.0026, 0.0024], 5), timber, smooth=False)
    return m


def scarecrow():
    m = Model('scarecrow')
    shirt, trousers, sack, hat, band = rgb('#b8402e'), rgb('#4a6488'), rgb('#e0c08a'), rgb('#c99a45'), rgb('#7a2f22')
    m.add(tube('pole', [(0, 0, -0.004), (0, 0, 0.12)], [0.0042, 0.0038], 6), timber, smooth=False)
    m.add(tube('arms', [(-0.058, 0, 0.099), (0.058, 0, 0.102)], [0.0034, 0.0034], 5), timber, smooth=False)

    def patched(c):
        def paint(p, n, s, i):
            check = (int(math.floor(p.x * 130)) + int(math.floor(p.z * 130))) % 2
            return c * (0.45 + 0.6 * s) * (1.0 if check else 0.82)
        return paint
    m.add(tube('body', [(0, 0, 0.054), (0, 0, 0.066), (0, 0, 0.09), (0, 0, 0.108), (0, 0, 0.112)], [0.0205, 0.0175, 0.0165, 0.0135, 0.006], 10), patched(shirt), smooth=45)
    for sx in (-1, 1):
        m.add(tube('sleeve', [(sx * 0.008, 0, 0.101), (sx * 0.03, 0, 0.1), (sx * 0.046, 0, 0.097)], [0.0085, 0.0085, 0.0105], 8), patched(shirt), smooth=45)
        m.add(tube('leg', [(sx * 0.0085, 0, 0.062), (sx * 0.011, 0, 0.035), (sx * 0.012, 0, 0.02)], [0.0095, 0.0085, 0.0098], 7), flat(trousers), smooth=45)
        for k in range(6):  # straw at the cuffs
            a = TAU * k / 6
            m.add(tube('cuff', [(sx * 0.044, math.cos(a) * 0.004, 0.097 + math.sin(a) * 0.004), (sx * 0.06, math.cos(a) * 0.011, 0.095 + math.sin(a) * 0.011)], [0.0017, 0.0005], 3, caps=False), flat(STRAW_LIGHT))
            m.add(tube('hem', [(sx * 0.012 + math.cos(a) * 0.005, math.sin(a) * 0.005, 0.022), (sx * 0.012 + math.cos(a) * 0.01, math.sin(a) * 0.01, 0.008)], [0.0017, 0.0005], 3, caps=False), flat(STRAW_LIGHT))
    m.add(tube('head', [(0, 0, 0.11), (0, 0, 0.117), (0, 0, 0.129), (0, 0, 0.139), (0, 0, 0.143)], [0.006, 0.0125, 0.0145, 0.011, 0.004], 10), flat(sack))
    dark = rgb('#2a1a10')
    for sx in (-1, 1):
        m.add(obj('eye', [(sx * 0.0052 + x, -0.0152, 0.131 + z) for x, z in ((-0.0018, 0), (0, -0.0018), (0.0018, 0), (0, 0.0018))], [(0, 1, 2, 3)]), lambda p, n, s, i: dark, smooth=False)
    m.add(tube('brim', [(0, 0, 0.1385), (0, 0, 0.1392), (0, 0.001, 0.143), (0, 0.002, 0.1445)], [0.013, 0.0275, 0.0265, 0.0135], 12), flat(hat), smooth=45)
    m.add(tube('crown', [(0, 0.002, 0.142), (0, 0.002, 0.148), (0, 0.003, 0.161), (0.001, 0.004, 0.166)], [0.0142, 0.0138, 0.0105, 0.004], 10), lambda p, n, s, i: (band if p.z < 0.1485 else hat) * (0.55 + 0.5 * s), smooth=45)
    # a crow, unimpressed, on one arm
    black, beak = rgb('#22252e'), rgb('#e09a2c')
    m.add(tube('crow', [(0.036, 0.012, 0.118), (0.036, 0.003, 0.116), (0.036, -0.006, 0.121), (0.036, -0.0085, 0.127), (0.036, -0.0125, 0.131), (0.036, -0.016, 0.13)], [0.0015, 0.0058, 0.0068, 0.0046, 0.0052, 0.002], 7), flat(black))
    m.add(tube('tail', [(0.036, 0.008, 0.117), (0.036, 0.021, 0.112)], [0.0035, 0.0028], 4), flat(black))
    m.add(tube('beak', [(0.036, -0.0155, 0.13), (0.036, -0.0225, 0.1285)], [0.0018, 0.0003], 4), flat(beak))
    return m


HUB = (0, -0.062, 0.262)  # where the sails turn (kept in step with fields in island.js)


def windmill():
    """A boarded tower mill on a stone foot, its cap turned to face -y."""
    rnd = random.Random(4)
    m = Model('windmill')
    n = 8
    ring = lambda r, z, turn=TAU / 16: [(math.cos(TAU * i / n + turn) * r, math.sin(TAU * i / n + turn) * r, z) for i in range(n)]
    # the stone foot, block by block
    greys = [rgb(c) for c in ('#9a948a', '#aaa396', '#8b867e', '#b5ad9d')]
    m.add(rings('core', [ring(0.066, -0.01), ring(0.06, 0.052)], False, True), flat(rgb('#6d675e')), smooth=False)
    for k in range(3):
        r, z = 0.068 - k * 0.0022, 0.002 + k * 0.0165
        for i in range(16):
            a0, a1 = TAU * (i + 0.04 + 0.5 * (k % 2)) / 16, TAU * (i + 0.96 + 0.5 * (k % 2)) / 16
            c = greys[rnd.randrange(4)] * rnd.uniform(0.9, 1.08)
            o = r + rnd.uniform(0, 0.003)
            v = [(math.cos(a) * q, math.sin(a) * q, h) for q in (r - 0.008, o) for a, h in ((a0, z - (0.01 if k == 0 else 0)), (a1, z - (0.01 if k == 0 else 0)), (a1, z + 0.0152), (a0, z + 0.0152))]
            m.add(obj('stone', v, [(4, 5, 6, 7), (7, 6, 2, 3), (4, 7, 3, 0), (6, 5, 1, 2)]), lambda p, q, s, i, c=c: c * (0.5 + 0.55 * s), smooth=False)
    # a walkway round the top of the foot
    m.add(rings('deck', [ring(0.062, 0.05), ring(0.084, 0.052), ring(0.084, 0.0575), ring(0.05, 0.0575)]), timber, smooth=False)
    for i in range(n):
        a = TAU * i / n + TAU / 16
        b = TAU * (i + 1) / n + TAU / 16
        p, q = Vector((math.cos(a) * 0.081, math.sin(a) * 0.081, 0.056)), Vector((math.cos(b) * 0.081, math.sin(b) * 0.081, 0.056))
        m.add(tube('post', [p, p + Vector((0, 0, 0.022))], [0.0025, 0.0025], 4), timber, smooth=False)
        m.add(tube('rail', [p + Vector((0, 0, 0.021)), q + Vector((0, 0, 0.021))], [0.002, 0.002], 4), timber, smooth=False)
    # overlapping boards up the tower
    rows = 13
    cream, shade = rgb('#fff6e0'), rgb('#c4a674')
    prof = lambda t: 0.056 - 0.02 * t ** 0.85
    for k in range(rows):
        z0, z1 = 0.0565 + 0.165 * k / rows, 0.0565 + 0.165 * (k + 1) / rows
        tone = rnd.uniform(0.92, 1.04)
        m.add(rings('board', [ring(prof(k / rows) - 0.003, z0), ring(prof(k / rows) + 0.0022, z0), ring(prof((k + 1) / rows) + 0.0004, z1 + 0.001)]),
              lambda p, q, s, i, tone=tone, z0=z0: mix(shade, cream, s * 1.1 + 0.35 + (p.z - z0) * 14) * tone, smooth=False)
    for i in range(n):  # corner boards
        a = TAU * i / n + TAU / 16
        m.add(tube('corner', [(math.cos(a) * (prof(0) + 0.001), math.sin(a) * (prof(0) + 0.001), 0.057), (math.cos(a) * (prof(1) + 0.001), math.sin(a) * (prof(1) + 0.001), 0.2215)], [0.0034, 0.0028], 4), timber, smooth=False)
    # the door and windows
    front = lambda z: -(prof((z - 0.0565) / 0.165) * math.cos(TAU / 16) + 0.0028)
    dark, glow = rgb('#3a2414'), rgb('#ffd98a')
    block(m, (0, front(0.075) - 0.0005, 0.0755), (0.0215, 0.006, 0.037), flat(rgb('#a5452e')))
    m.add(rings('frame', [[(x, front(0.075) - 0.0035 + y, z) for x, z in ((-0.0135, 0.0575), (-0.0135, 0.0965), (0.0135, 0.0965), (0.0135, 0.0575))] for y in (0.004, -0.0012)], False, True), timber, smooth=False)
    m.add(obj('door', [(x, front(0.075) - 0.0055, z) for x, z in ((-0.0105, 0.0578), (0.0105, 0.0578), (0.0105, 0.094), (-0.0105, 0.094))], [(0, 1, 2, 3)]), lambda p, q, s, i: rgb('#a5452e') * (0.7 + 6 * (p.z - 0.057)), smooth=False)
    for z, w in ((0.13, 0.0075), (0.172, 0.0062)):
        block(m, (0, front(z) + 0.0005, z), (w * 2 + 0.005, 0.006, w * 2 + 0.006), timber)
        m.add(obj('pane', [(x, front(z) - 0.003, z + h) for x, h in ((-w, -w), (w, -w), (w, w), (-w, w))], [(0, 1, 2, 3)]), lambda p, q, s, i, z=z: mix(rgb('#e09a3c'), glow, 0.5 + (p.z - z) * 60), smooth=False)
    # the cap: a shingled, boat-shaped roof
    shingle = [rgb(c) for c in ('#8a4a34', '#9c573c', '#7a4030')]
    m.add(rings('curb', [ring(0.041, 0.2205), ring(0.045, 0.2235), ring(0.045, 0.231), ring(0.03, 0.232)]), timber, smooth=False)
    layers = 6
    for k in range(layers):
        t0, t1 = k / layers, (k + 1) / layers
        q = lambda t: math.cos(t * math.pi / 2 * 0.98) ** 0.6
        lp = lambda t, o: [(math.cos(TAU * i / 14 + 0.22 * (k % 2)) * (0.0445 * q(t) + o), math.sin(TAU * i / 14 + 0.22 * (k % 2)) * (0.051 * q(t) + o), 0.23 + 0.062 * t) for i in range(14)]
        c = shingle[k % 3]
        m.add(rings('shingles', [lp(t0, -0.002), lp(t0, 0.0032), lp(t1, 0.0008)], False, k == layers - 1), lambda p, n_, s, i, c=c: c * (0.55 + 0.55 * s) * (0.92 + 0.16 * (int(math.atan2(p.y, p.x) * 4.5 + 20) % 2)), smooth=False)
    m.add(tube('finial', [(0, 0, 0.288), (0, 0, 0.302)], [0.0035, 0.001], 5), timber)
    m.add(tube('shaft', [(0, -0.03, 0.26), (0, -0.061, 0.262)], [0.0075, 0.006], 7), timber, smooth=False)
    # a sack of flour or two by the wall
    for x, y, r in ((0.052, -0.064, 0.0125), (0.069, -0.05, 0.011)):
        m.add(tube('sack', [(x, y, -0.002), (x, y, 0.004), (x, y, 0.016), (x + 0.001, y, 0.0235), (x + 0.001, y, 0.027)], [r * 0.8, r, r * 0.92, r * 0.4, r * 0.62], 9), flat(rgb('#e2cfa2')), smooth=50)
    return m


def sails():
    """Four lattice sails round a hub, in the x-z plane, half covered with cloth."""
    m = Model('sails')
    cloth = rgb('#fffaf0')
    m.add(tube('hub', [(0, 0.006, 0), (0, -0.008, 0), (0, -0.014, 0)], [0.0105, 0.0105, 0.004], 8), timber, smooth=False)
    for k in range(4):
        a = TAU * k / 4
        d, u = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        back = Vector((0, -1, 0))
        at = lambda r, w: d * r + u * w + back * (0.002 + w * 0.22)
        m.add(tube('stock', [at(0.004, 0), at(0.158, 0)], [0.0042, 0.0026], 5), timber, smooth=False)
        m.add(tube('hemlath', [at(0.04, 0.032), at(0.155, 0.032)], [0.0018, 0.0018], 4), timber, smooth=False)
        for j in range(8):
            r = 0.04 + 0.1145 * j / 7
            m.add(tube('bar', [at(r, -0.007), at(r, 0.0335)], [0.0017, 0.0015], 4), timber, smooth=False)
        for lift, turn in ((0.0022, 1), (0.0012, -1)):  # both faces of the cloth
            verts, n = [], 7
            for j in range(n + 1):
                r = 0.041 + 0.112 * j / n
                for w in (0.002, 0.017, 0.031):
                    verts.append(at(r, w) + back * (lift + 0.002 * math.sin(j * 2.4 + w * 80)))
            faces = [(j * 3 + c, j * 3 + c + 1, j * 3 + c + 4, j * 3 + c + 3) for j in range(n) for c in (0, 1)]
            m.add(obj('cloth', verts, [f if turn < 0 else f[::-1] for f in faces]), lambda p, n, s, i: cloth * (0.85 + 0.2 * s))
    return m



def barn():
    """A red boarded barn with a shingled gable roof, its doors open toward -y."""
    rnd = random.Random(12)
    m = Model('barn')
    w, d, wall, peak = 0.066, 0.088, 0.07, 0.122
    reds = [rgb(c) for c in ('#b5432f', '#a53b2a', '#c04c36', '#9b3626')]
    white, dark = rgb('#f7eedb'), rgb('#26160e')
    red = lambda c: lambda p, n, s, i: c * (0.5 + 0.6 * s) * (1 + 0.18 * noise.noise(Vector((p.x * 200, p.y * 200, p.z * 20))))
    # (a dark body inside, boards standing all round it)
    m.add(obj('body', [(x, y, z) for y in (-d + 0.003, d - 0.003) for x, z in ((-w + 0.003, -0.01), (w - 0.003, -0.01), (w - 0.003, wall), (0, peak - 0.003), (-w + 0.003, wall))],
              [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (0, 4, 9, 5)]), flat(dark), smooth=False)
    n = 13
    for sy in (-1, 1):
        for k in range(n):
            x0, x1 = -w + 2 * w * k / n, -w + 2 * w * (k + 1) / n
            top = lambda x: wall + (peak - wall) * (1 - abs(x) / w)
            low = 0.052 if sy < 0 and abs(x0 + x1) / 2 < 0.026 else -0.008     # the doorway
            g = 0.0006
            pts = [(x0 + g, sy * d, low), (x1 - g, sy * d, low), (x1 - g, sy * d, top(x1)), (x0 + g, sy * d, top(x0))]
            m.add(obj('board', pts, [(0, 1, 2, 3)[::-sy]]), red(reds[rnd.randrange(4)]), smooth=False)
    for sx in (-1, 1):
        for k in range(16):
            y0, y1 = -d + 2 * d * k / 16, -d + 2 * d * (k + 1) / 16
            m.add(obj('board', [(sx * w, y0 + 0.0005, -0.008), (sx * w, y1 - 0.0005, -0.008), (sx * w, y1 - 0.0005, wall), (sx * w, y0 + 0.0005, wall)], [(0, 1, 2, 3)[::sx]]), red(reds[rnd.randrange(4)]), smooth=False)
        for sy in (-1, 1):
            block(m, (sx * w, sy * d, 0.03), (0.007, 0.007, 0.082), flat(white))
    y = -d - 0.0015
    for x in (-0.0275, 0.0275):
        block(m, (x, y, 0.025), (0.0045, 0.004, 0.058), flat(white))
    block(m, (0, y, 0.0545), (0.06, 0.004, 0.0045), flat(white))
    for sx in (-1, 1):  # doors folded back against the wall, each with its cross
        c = Vector((sx * 0.0425, -d - 0.005, 0.023))
        block(m, c, (0.0265, 0.003, 0.052), red(reds[0]))
        for a, b in (((-1, -1), (1, 1)), ((-1, 1), (1, -1))):
            m.add(tube('cross', [(c.x + a[0] * 0.012, c.y - 0.002, c.z + a[1] * 0.024), (c.x + b[0] * 0.012, c.y - 0.002, c.z + b[1] * 0.024)], [0.0017, 0.0017], 4), flat(white), smooth=False)
    block(m, (0, y, 0.0875), (0.027, 0.004, 0.026), flat(white))      # the hayloft, hay showing
    block(m, (0, y - 0.001, 0.0875), (0.02, 0.0044, 0.019), flat(dark))
    m.add(blobs('hay', [(rnd.uniform(-0.007, 0.007), y - 0.001, 0.082 + rnd.uniform(-0.002, 0.004), 0.0055) for _ in range(8)], 0.002, 120, smooth=1), straw, smooth=40)
    m.add(blobs('floor', [(rnd.uniform(-0.022, 0.022), -d + rnd.uniform(-0.012, 0.012), 0, rnd.uniform(0.004, 0.008)) for _ in range(16)], 0.003, 160, smooth=1), straw, smooth=40)
    tones = [rgb(c) for c in ('#6d5646', '#7d6452', '#5e4a3d', '#8a705b')]
    slope = math.atan2(peak - wall, w)
    for sx in (-1, 1):  # shingles, course over course
        rows = 7
        for k in range(rows):
            t0, t1 = -0.14 + 1.14 * k / rows, -0.14 + 1.14 * (k + 1.25) / rows
            at = lambda t, up: (sx * w * (1 - t), wall + (peak - wall) * t + up)
            q = -d - 0.012 - (0.006 if k % 2 else 0)
            while q < d + 0.01:
                L = min(rnd.uniform(0.013, 0.021), d + 0.013 - q)
                (xa, za), (xb, zb) = at(t0, 0.006), at(min(1.0, t1), 0.003)
                c = tones[rnd.randrange(4)] * rnd.uniform(0.9, 1.1)
                if L > 0.003:
                    v = [(xa, q, za), (xa, q + L * 0.95, za), (xb, q + L * 0.95, zb), (xb, q, zb), (xa, q, za - 0.0035), (xa, q + L * 0.95, za - 0.0035)]
                    m.add(obj('shingle', v, [(0, 1, 2, 3)[::sx], (4, 5, 1, 0)[::sx]]), lambda p, n_, s, i, c=c: c * (0.55 + 0.6 * s), smooth=False)
                q += L
        for sy in (-1, 1):
            m.add(tube('barge', [(sx * w * 1.13, sy * (d + 0.012), wall - (peak - wall) * 0.13), (0, sy * (d + 0.012), peak + 0.003)], [0.0033, 0.0033], 4), flat(white), smooth=False)
    m.add(tube('ridge', [(0, -d - 0.014, peak + 0.005), (0, d + 0.014, peak + 0.005)], [0.0042, 0.0042], 6), flat(tones[2]), smooth=False)
    # a cupola with a weathervane
    block(m, (0, 0.01, peak + 0.012), (0.022, 0.022, 0.024), flat(white))
    for sy in (-1, 1):
        block(m, (0, 0.01 + sy * 0.0108, peak + 0.014), (0.013, 0.0012, 0.012), flat(dark))
    m.add(rings('cap', [[(sx_ * r, 0.01 + sy_ * r, z) for sx_, sy_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, z in ((0.0165, peak + 0.023), (0.0005, peak + 0.038))], True, True), flat(tones[1]), smooth=False)
    m.add(tube('vane', [(0, 0.01, peak + 0.036), (0, 0.01, peak + 0.053)], [0.0012, 0.001], 4), flat(rgb('#3a3f48')))
    m.add(tube('arrow', [(0, -0.003, peak + 0.049), (0, 0.021, peak + 0.049), (0, 0.023, peak + 0.049), (0, 0.03, peak + 0.049)], [0.0012, 0.0012, 0.0036, 0.0003], 4), flat(rgb('#3a3f48')))
    return m


def haystack():
    """A tall old-fashioned stack built round a pole, a ladder leaning on it."""
    rnd = random.Random(15)
    m = Model('haystack')
    n, loops = 20, []
    for z, r in ((-0.006, 0.054), (0.012, 0.062), (0.035, 0.064), (0.058, 0.056), (0.08, 0.041), (0.098, 0.023), (0.11, 0.009)):
        loops.append([(math.cos(TAU * i / n) * r * (1 + 0.05 * noise.noise(Vector((i * 1.7, z * 60, 3)))), math.sin(TAU * i / n) * r * (1 + 0.05 * noise.noise(Vector((i * 1.7, z * 60, 8)))), z) for i in range(n)])
    m.add(rings('stack', loops, False, True), straw, smooth=60)
    m.add(tube('pole', [(0, 0, 0.1), (0.002, 0, 0.136)], [0.0036, 0.003], 6), timber, smooth=False)
    for k in range(70):  # straws combed down its sides
        a, t = rnd.random() * TAU, rnd.uniform(0.05, 0.95)
        z = 0.1 * (1 - t) + 0.006
        r = 0.064 * math.cos(max(0, (z - 0.035) / 0.078) * math.pi / 2) ** 0.75 + 0.0012 if z > 0.035 else 0.064
        b = Vector((math.cos(a) * r, math.sin(a) * r, z))
        e = Vector((math.cos(a + 0.06) * (r + 0.009), math.sin(a + 0.06) * (r + 0.009), max(0.0, z - rnd.uniform(0.012, 0.022))))
        m.add(tube('wisp', [b, e], [0.0016, 0.0005], 3, caps=False), flat(STRAW_LIGHT if k % 3 else STRAW_DARK))
    a, b = Vector((0.0, -0.092, 0)), Vector((0.0, -0.036, 0.092))
    for sx in (-1, 1):
        m.add(tube('rail', [a + Vector((sx * 0.011, 0, 0)), b + Vector((sx * 0.009, 0, 0))], [0.0024, 0.0022], 5), timber, smooth=False)
    for k in range(6):
        c = a + (b - a) * (0.1 + k * 0.16)
        m.add(tube('rung', [c + Vector((-0.011, 0, 0)), c + Vector((0.011, 0, 0))], [0.0017, 0.0017], 4), timber, smooth=False)
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/fields.js')
    pack([wheat(), stubble(), stook(), bale(), cart(), scarecrow(), windmill(), sails(), barn(), haystack()], out,
         '// Settlers — the wheat field\'s models. Made by tools/settlers/scenery/fields.py (Blender):\n// change that and run it again rather than editing this.\n')
