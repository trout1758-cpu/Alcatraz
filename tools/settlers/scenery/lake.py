"""Settlers scenery — the lake's models, made in Blender: cattails, water lilies, a jetty, a
rowing boat, a duck and the fish that leap. (The water is shaped and painted in
js/view/water.js.)

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/lake.py

writes web/games/settlers/js/view/models/lake.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fields import block, flat, timber  # noqa: E402
from kit import Model, Vector, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402

TAU = math.pi * 2


def cattails():
    """A clump of bulrushes: long blades and brown heads."""
    rnd = random.Random(5)
    m = Model('cattails')
    deep, green, tip = rgb('#3c6a2c'), rgb('#6f9f3e'), rgb('#c3d072')
    verts, faces, tall = [], [], []
    for k in range(20):
        a, r = k * 2.4, 0.0055 * math.sqrt(k)
        h, b = rnd.uniform(0.07, 0.135), k * 2.4 + rnd.uniform(-0.7, 0.7)
        out = Vector((math.cos(b), math.sin(b), 0)) * h * rnd.uniform(0.12, 0.42)
        side = Vector((-math.sin(b), math.cos(b), 0)) * 0.0032
        o, first = Vector((math.cos(a) * r, math.sin(a) * r, -0.006)), len(verts)
        for t, w in ((0, 0.8), (0.35, 1), (0.7, 0.75)):
            c = o + out * t ** 2 + Vector((0, 0, h * t))
            verts += [c - side * w, c + side * w]
            tall += [t, t]
        verts.append(o + out * 1.15 + Vector((0, 0, h * 0.97)))
        tall.append(1)
        faces += [(first, first + 1, first + 3, first + 2), (first + 2, first + 3, first + 5, first + 4), (first + 4, first + 5, first + 6)]
    m.add(obj('blades', verts, faces), lambda p, n, s, i: mix(mix(deep, green, tall[i] * 1.7 + 0.1), tip, (tall[i] - 0.6) * 1.6), up=0.65)
    for k in range(6):
        a, r, h = k * 2.4 + 0.8, 0.006 + 0.0065 * math.sqrt(k), rnd.uniform(0.105, 0.15)
        o = Vector((math.cos(a) * r, math.sin(a) * r, -0.006))
        lean = Vector((math.cos(a) * 0.012, math.sin(a) * 0.012, h))
        m.add(tube('stem', [o, o + lean], [0.0019, 0.0014], 4, caps=False), flat(green), up=0.3)
        at = lambda t: o + lean * t
        m.add(tube('head', [at(0.74), at(0.765), at(0.86), at(0.95), at(0.97)], [0.002, 0.0052, 0.0058, 0.005, 0.0018], 7), lambda p, n, s, i: mix(rgb('#5a3218'), rgb('#a8683a'), s * 0.8 + n.z * 0.4 + noise.noise(p * 300) * 0.3))
        m.add(tube('spike', [at(0.97), at(1.07)], [0.0016, 0.0006], 4), flat(rgb('#d9c07a')))
    return m


def lilies():
    """Floating pads with veins and a notch, and two blossoms, one still closed."""
    rnd = random.Random(12)
    m = Model('lilies')
    deep, green, rim = rgb('#2f6e3a'), rgb('#5da04c'), rgb('#b5cf74')
    pads = [(0, 0, 0.03), (0.047, 0.018, 0.023), (-0.02, 0.048, 0.025), (-0.05, -0.008, 0.02), (0.022, -0.043, 0.022), (0.062, -0.026, 0.014)]
    for k, (x, y, r) in enumerate(pads):
        turn, n = rnd.random() * TAU, 22
        pts, z = [(x, y, 0.001)], 0.0012 + k * 0.0002
        for q, lift in ((0.55, 0.0004), (1.0, 0.0018)):
            for i in range(n):
                a = turn + 0.17 + (TAU - 0.34) * i / (n - 1)
                pts.append((x + math.cos(a) * r * q, y + math.sin(a) * r * q, z + lift * (1 + 0.6 * math.sin(a * 5))))
        faces = [(0, 1 + i, 2 + i) for i in range(n - 1)] + [(1 + i, 1 + n + i, 2 + n + i, 2 + i) for i in range(n - 1)]

        def paint(p, q, s, i, n=n):
            if i == 0:
                return rim
            ring, j = (i - 1) // n, (i - 1) % n
            c = mix(deep, green, 0.55 + (0.35 if j % 3 == 0 else -0.05))
            return mix(c, rim, 0.45) if ring else c
        m.add(obj('pad', pts, faces), paint)
    pink, white, yolk = rgb('#f08fb4'), rgb('#fff4f7'), rgb('#ffc93a')
    for x, y, size, rows in ((0.006, 0.004, 0.019, ((9, 0.32, 1.0), (8, 0.75, 0.86), (6, 1.1, 0.66))), (-0.016, 0.05, 0.012, ((6, 0.95, 1.0), (5, 1.25, 0.8)))):
        for row, (n, rise, k) in enumerate(rows):
            for j in range(n):
                a = TAU * (j + row * 0.5) / n
                out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
                L, c = size * k, Vector((x, y, 0.004 + row * 0.001))
                d = out * math.cos(rise) + Vector((0, 0, math.sin(rise)))
                up = Vector((0, 0, 1))
                pts = [c, c + d * L * 0.5 + side * L * 0.24, c + d * L + up * L * 0.12, c + d * L * 0.5 - side * L * 0.24, c + d * L * 0.5 - up * L * 0.07]
                m.add(obj('petal', pts, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), lambda p, q, s, i: mix(white, pink, (0.1, 0.35, 1.0, 0.35, 0.3)[i]), up=0.6)
        m.add(tube('heart', [(x, y, 0.004), (x, y, 0.0085), (x, y, 0.0105)], [size * 0.2, size * 0.24, size * 0.1], 8), flat(yolk))
    return m


def jetty():
    """A plank jetty running out over the water toward -y, with a mooring post and a creel."""
    rnd = random.Random(8)
    m = Model('jetty')
    y = 0.078
    while y > -0.105:
        block(m, (rnd.uniform(-0.0015, 0.0015), y, 0.0345 + rnd.uniform(-0.0006, 0.0006)), (0.056 + rnd.uniform(-0.003, 0.003), 0.0108, 0.005), timber, rnd.uniform(-0.03, 0.03))
        y -= 0.0125
    for sx in (-1, 1):
        block(m, (sx * 0.02, -0.013, 0.0295), (0.006, 0.18, 0.006), timber)
        for y in (0.06, -0.02, -0.095):
            tall = 0.058 if y < 0 else 0.042
            m.add(tube('pile', [(sx * 0.0305, y, -0.02), (sx * 0.0305, y, tall), (sx * 0.0305, y, tall + 0.003)], [0.0056, 0.0052, 0.003], 7), timber, smooth=30)
    rope = flat(rgb('#e0c794'))
    n = 26
    m.add(tube('coil', [(-0.0305 + math.cos(i * TAU / 9) * 0.0072, -0.095 + math.sin(i * TAU / 9) * 0.0072, 0.041 + 0.0095 * i / n) for i in range(n + 1)], [0.0017] * (n + 1), 4), rope)
    m.add(tube('creel', [(0.013, -0.058, 0.037), (0.013, -0.058, 0.043), (0.013, -0.058, 0.055), (0.013, -0.058, 0.057)], [0.0095, 0.0125, 0.0115, 0.006], 10), lambda p, q, s, i: mix(rgb('#8a5f30'), rgb('#dcb271'), s * 0.8 + 0.3 * math.sin(p.z * 1500)), smooth=50)
    m.add(tube('rod', [(-0.004, -0.03, 0.04), (0.006, -0.1, 0.068), (0.014, -0.158, 0.08)], [0.0021, 0.0015, 0.0008], 5), flat(rgb('#b98a4a')))
    m.add(tube('line', [(0.014, -0.158, 0.08), (0.015, -0.163, 0.004)], [0.0005, 0.0005], 3), flat(rgb('#f4f4ee')))
    m.add(tube('float', [(0.015, -0.163, 0.001), (0.015, -0.163, 0.004), (0.015, -0.163, 0.0085)], [0.0015, 0.0036, 0.001], 7), lambda p, q, s, i: rgb('#e2452f') if p.z > 0.003 else rgb('#ffffff'))
    return m


def boat():
    """A clinker-built rowing boat along x, oars shipped."""
    m = Model('rowboat')
    hull, trim, inside = rgb('#2f7f8f'), rgb('#f4ead0'), rgb('#b07c48')
    L, n = 0.082, 15

    def section(t, k, inner):
        """One rib from gunwale to gunwale: t along the boat (-1..1)."""
        wide = 0.0335 * (1 - max(0.0, t) ** 2.4 * 0.98) * (1 - max(0.0, -t) ** 4 * 0.38)
        sheer = 0.032 + 0.011 * t * t + (0.004 if t > 0 else 0)
        keel = -0.007 + 0.013 * max(0.0, t) ** 3
        out = []
        for j in range(9):
            a = math.pi * j / 8
            y = -math.cos(a) * wide * (1 - inner * 0.1)
            z = sheer - (sheer - keel - inner * 0.004) * math.sin(a) ** 0.6
            out.append((t * L * (1 - inner * 0.03), y, z))
        return out
    ts = [-1 + 2 * i / (n - 1) for i in range(n)]
    for inner in (0, 1):
        verts = [p for t in ts for p in section(t, 1, inner)]
        faces = []
        for i in range(n - 1):
            for j in range(8):
                f = (i * 9 + j, (i + 1) * 9 + j, (i + 1) * 9 + j + 1, i * 9 + j + 1)
                faces.append(f[::-1] if inner else f)
        o = obj('hull', verts, faces)
        if inner:
            m.add(o, lambda p, q, s, i: inside * (0.45 + 0.6 * s) * (0.88 if (i // 9) % 2 else 1.05), smooth=50)
        else:
            m.add(o, lambda p, q, s, i: (trim if i % 9 in (0, 8) else hull * (0.82 if i % 9 in (2, 6) else 1.08)) * (0.5 + 0.55 * s), smooth=50)
    back = section(-1, 1, 0)
    for flip in (1, -1):
        m.add(obj('transom', back, [tuple(range(9))[::flip]]), lambda p, q, s, i: hull * (0.55 + 0.5 * s), smooth=False)
    for sy in (0, 8):
        m.add(tube('rail', [section(t, 1, 0)[sy] for t in ts], [0.0026] * n, 5), flat(trim))
    for x, w in ((-0.05, 0.05), (-0.008, 0.06), (0.036, 0.05)):
        block(m, (x, 0, 0.0225), (0.014, w, 0.003), timber)
    for sy in (-1, 1):
        m.add(tube('oar', [(-0.045, sy * 0.012, 0.0265), (0.03, sy * 0.017, 0.0285), (0.05, sy * 0.018, 0.029)], [0.0019, 0.0019, 0.0019], 5), flat(rgb('#d9ab6a')))
        block(m, (0.063, sy * 0.0187, 0.0295), (0.03, 0.0095, 0.002), flat(trim))
    return m


def duck():
    """A mallard afloat, facing +x."""
    m = Model('duck')
    grey, brown, green, white, bill = rgb('#c9c2b4'), rgb('#7a4a30'), rgb('#1f7a50'), rgb('#ffffff'), rgb('#f2b632')

    def body(p, n, s, i):
        c = mix(grey, brown, (p.x - 0.008) * 90)
        if p.x < -0.024:
            c = rgb('#23262c') if p.x > -0.031 else white
        return c * (0.6 + 0.5 * s)
    m.add(tube('body', [(-0.038, 0, 0.0185), (-0.031, 0, 0.0155), (-0.018, 0, 0.0095), (0, 0, 0.0085), (0.014, 0, 0.0105), (0.021, 0, 0.0135), (0.0235, 0, 0.0155)], [0.0015, 0.0055, 0.0125, 0.0148, 0.0128, 0.0078, 0.002], 12), body)
    for sy in (-1, 1):
        m.add(tube('wing', [(0.01, sy * 0.0118, 0.014), (-0.004, sy * 0.0138, 0.0155), (-0.018, sy * 0.0105, 0.0175), (-0.03, sy * 0.0035, 0.0205)], [0.002, 0.0062, 0.0052, 0.001], 8), lambda p, n, s, i: (rgb('#3f6fd0') if -0.018 < p.x < -0.0125 else rgb('#a39a8a')) * (0.6 + 0.5 * s))
    m.add(tube('neck', [(0.0145, 0, 0.0145), (0.0185, 0, 0.0225), (0.0195, 0, 0.0265)], [0.0062, 0.0052, 0.0054], 9), lambda p, n, s, i: white * (0.75 + 0.3 * s) if p.z < 0.0225 and p.z > 0.018 else (green if p.z > 0.0225 else brown) * (0.6 + 0.5 * s))
    m.add(tube('head', [(0.0135, 0, 0.031), (0.0165, 0, 0.0318), (0.0215, 0, 0.0322), (0.0262, 0, 0.0308), (0.0285, 0, 0.0298)], [0.0022, 0.006, 0.0072, 0.0052, 0.0022], 10), lambda p, n, s, i: mix(green * 0.7, rgb('#58c48a'), n.z * 0.7 + s * 0.3))
    m.add(tube('bill', [(0.0268, 0, 0.0298), (0.033, 0, 0.0286), (0.0385, 0, 0.0283)], [0.0032, 0.0029, 0.0017], 7, squash=lambda k, a: 0.55 + 0.45 * abs(math.cos(a))), flat(bill))
    for sy in (-1, 1):
        m.add(tube('eye', [(0.0238, sy * 0.0052, 0.0338), (0.0243, sy * 0.0066, 0.0341)], [0.0014, 0.0009], 6), lambda *a: rgb('#0c0c0c'))
    return m


def fish():
    """A golden carp, facing +x."""
    m = Model('carp')
    gold, belly, back, fin = rgb('#f28a2c'), rgb('#ffe9c0'), rgb('#b8481c'), rgb('#ffb45c')
    oval = lambda k, a: 1.0 if k in (0, 8) else 0.62 + 0.38 * abs(math.sin(a))
    n = 12
    loops = []
    for x, r, z in ((-0.05, 0.004, 0), (-0.04, 0.008, 0), (-0.02, 0.0165, 0), (0.005, 0.0205, 0), (0.026, 0.018, 0), (0.04, 0.012, -0.001), (0.049, 0.006, -0.002), (0.052, 0.002, -0.002)):
        loops.append([(x, math.cos(TAU * i / n) * r * 0.58, z + math.sin(TAU * i / n) * r) for i in range(n)])

    def paint(p, q, s, i):
        c = mix(gold, belly, -p.z * 85 - 0.1)
        c = mix(c, back, p.z * 70 - 0.35)
        return c * (0.86 + 0.24 * math.sin(p.x * 620 + math.sin(p.z * 500) * 1.5)) if p.x < 0.03 else c
    m.add(rings('body', loops, True, True), paint, smooth=60)

    def fan(points):
        for flip in (1, -1):
            m.add(obj('fin', points, [tuple(range(len(points)))[::flip]]), lambda p, q, s, i: mix(fin, back, 0.5 if i % 2 else 0.05), smooth=False)
    fan([(-0.046, 0, 0.003), (-0.062, 0, 0.016), (-0.076, 0, 0.022), (-0.066, 0, 0.001), (-0.077, 0, -0.019), (-0.062, 0, -0.014), (-0.046, 0, -0.003)])
    fan([(0.018, 0, 0.018), (0.008, 0, 0.031), (-0.012, 0, 0.027), (-0.024, 0, 0.013)])
    for sy in (-1, 1):
        fan([(0.024, sy * 0.009, -0.006), (0.01, sy * 0.022, -0.014), (0.004, sy * 0.019, -0.018), (0.014, sy * 0.0095, -0.011)])
        m.add(tube('eye', [(0.0385, sy * 0.0052, 0.003), (0.039, sy * 0.0084, 0.0032)], [0.0034, 0.0022], 7), lambda p, q, s, i, sy=sy: rgb('#141414') if abs(p.y) > 0.0072 else rgb('#fff6da'))
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/lake.js')
    pack([cattails(), lilies(), jetty(), boat(), duck(), fish()], out,
         '// Made by tools/settlers/scenery/lake.py (Blender). Change that and run it again rather than editing this.\n')
