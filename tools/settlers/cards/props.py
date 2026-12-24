"""Settlers cards: the wooden figures and the props the scenes share."""
import math
import random

from stage import *

SKIN = ['#f0c39a', '#c98a5a', '#8f5a38', '#e3ad80']
RED, BLUE, GREEN, CREAM, PURPLE = '#c23a2c', '#2b62c4', '#3f8a45', '#f3e8cc', '#5b3b8c'
OAK, DARKOAK, PINE = '#9a6334', '#5f3a1e', '#d39a5a'
IRON = '#59616c'


# ---- figures: turned from wood, like the pieces on the board -------------------------------
def figure(robe, at=(0, 0, 0), turn=0.0, scale=1.0, skin=SKIN[0], eyes=True, hands=((-0.52, -0.3, 1.05), (0.52, -0.3, 1.05)), belt=OAK, sleeves=True, into=None, beard=None, hair=None, smile=True, look=0.0):
    """A person about 2.3 high, facing the camera at turn 0. hands: where they are held.
    Returns (body, head): put hats on the head, which has its middle at its own origin."""
    g = group(at, turn, scale, into=into)
    lathe(curve([(0.62, 0), (0.6, 0.12), (0.45, 0.65), (0.42, 1.0), (0.44, 1.25), (0.34, 1.48), (0.16, 1.58)], 6), wood(robe), into=g, smooth=70)
    if belt:
        lathe(curve([(0.43, 0.84), (0.475, 0.88), (0.475, 0.94), (0.43, 0.98)], 4), wood(belt), into=g, smooth=70)
    head = group((0, 0, 1.92), look, into=g)
    face = plain(skin, 0.45, vary=0.05)
    ball(0.42, face, (0, 0, 0), into=head)
    if eyes:
        for x in (-0.15, 0.15):
            ball(0.048, plain('#1a1410', 0.2, vary=0), (x, -0.385, 0.05), (0.85, 0.6, 1.25), into=head)
        ball(0.06, plain(skin, 0.4, vary=0.02), (0, -0.42, -0.05), into=head)
        if smile and not beard:
            tube([(0.13 * t, -0.385 + 0.02 * t * t, -0.17 + 0.05 * t * t) for t in (-1, -.5, 0, .5, 1)], 0.014, plain('#7a3a28', 0.6), into=head, sides=6)
    if hair:
        m = plain(hair, 0.7, 0.4)
        ball(0.445, m, (0, 0.06, 0.07), (1, 0.98, 1), into=head)
    if beard:
        m = plain(beard, 0.85, 0.5)
        for x, z, r in ((0, -0.32, 0.23), (-0.18, -0.22, 0.17), (0.18, -0.22, 0.17), (0, -0.5, 0.15)):
            ball(r, m, (x, -0.24, z), (1, 0.75, 1), into=head)
        for x in (-0.09, 0.09):
            ball(0.09, m, (x, -0.41, -0.13), (1.3, 0.6, 0.6), into=head)
    for i, h in enumerate(hands or ()):
        if h is None:
            continue
        s = -1 if i == 0 else 1
        a, b = V((s * 0.36, 0, 1.33)), V(h)
        mid = (a + b) / 2 + V((s * 0.16, 0.05, -0.1))
        if sleeves:
            tube(curve([a, mid, b], 6), [0.17 - 0.004 * k for k in range(13)], wood(robe), into=g)
        ball(0.135, face, b + (b - mid).normalized() * 0.08, into=g)
    return g, head


def helmet(head, color='#dfe6ec', plume=RED, trim=True):
    m = metal(color, 0.28)
    lathe(curve([(0.47, -0.42), (0.47, 0), (0.45, 0.25), (0.3, 0.47), (0.02, 0.55)], 6), m, into=head, smooth=60)
    lathe([(0.49, -0.44), (0.51, -0.42), (0.51, -0.36), (0.49, -0.34)], gold() if trim else metal(IRON), into=head)
    box(0.66, 0.2, 0.09, plain('#0c0d11', 0.9, vary=0), (0, -0.4, 0.0), 0.01, into=head)
    box(0.09, 0.09, 0.72, gold() if trim else m, (0, -0.475, -0.4), 0.02, into=head)
    box(0.8, 0.08, 0.08, gold() if trim else m, (0, -0.45, 0.1), 0.02, into=head)
    for x in (-0.28, -0.18, 0.18, 0.28):
        for z in (-0.16, -0.27):
            ball(0.025, plain('#0c0d11', 0.9, vary=0), (x, -0.40 - 0.05 * (0.3 - abs(x)) * 4, z), into=head)
    if plume:
        c = plain(plume, 0.8, 0.5, 14, 0.25)
        for i in range(9):
            t = i / 8
            ball(0.17 - 0.06 * abs(t - 0.35), c, (0, -0.28 + 0.75 * t, 0.5 + 0.28 * math.sin(math.pi * min(1, t * 1.05)) - 0.35 * t * t), (0.55, 1, 1), into=head)


def sword(at=(0, 0, 0), turn=0, scale=1.0, tilt=(0, 0), into=None, blade='#eef3f7', hot=None):
    """Point up; its guard is at the at point."""
    g = group(at, turn, scale, tilt, into)
    m = hot or metal(blade, 0.18)
    v = [(0, -0.035, 0), (0.1, 0, 0), (0, 0.035, 0), (-0.1, 0, 0), (0, -0.03, 1.75), (0.085, 0, 1.75), (0, 0.03, 1.75), (-0.085, 0, 1.75), (0, 0, 2.0)]
    mesh(v, [(0, 1, 2, 3), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)], m, smooth=0, into=g)
    tube(curve([(-0.36, 0, 0.05), (-0.2, 0, -0.02), (0.2, 0, -0.02), (0.36, 0, 0.05)], 5), 0.055, gold(), into=g)
    cyl(0.055, 0.4, plain('#5a3018', 0.7, 0.4), (0, 0, -0.44), into=g)
    ball(0.095, gold(), (0, 0, -0.5), into=g)
    return g


def shield_outline(w=0.62, h=1.5):
    right = curve([(w, 0.0, 0), (w, -h * 0.35, 0), (w * 0.72, -h * 0.68, 0), (0, -h, 0)], 8)
    return [(x, z) for x, z, _ in right] + [(-x, z) for x, z, _ in reversed(right[:-1])]


def shield(color=RED, at=(0, 0, 0), turn=0, scale=1.0, tilt=(0, 0), into=None, badge=True):
    """Hangs from its at point, the middle of its top edge."""
    g = group(at, turn, scale, tilt, into)
    slab(shield_outline(), 0.1, gold(0.35), into=g, bevel=0.03)
    slab([(x * 0.86, z * 0.88 - 0.08) for x, z in shield_outline()], 0.16, wood(color), into=g, bevel=0.03)
    if badge:
        hexa(0.34, gold(), (0, -0.09, -0.62), into=g)
        hexa(0.23, wood(GREEN), (0, -0.13, -0.62), into=g)
    return g


def hexa(r, mat, at, depth=0.06, into=None, tilt=(0, 0), turn=0):
    return slab([(r * math.cos(a), r * math.sin(a)) for a in (math.radians(30 + 60 * i) for i in range(6))], depth, mat, at, 0.015, into=into, tilt=tilt, turn=turn)


def knight(color=BLUE, at=(0, 0, 0), turn=0, scale=1.0, plume=RED, arm=True, up=True, steel='#dfe6ec', into=None, shield_color=None, spear=False):
    hands = ((-0.62, -0.42, 1.0), (0.68, -0.35, 1.25 if up else 1.0))
    g, head = figure(color, at, turn, scale, hands=hands, into=into, eyes=False, skin='#5a6470')
    helmet(head, steel, plume)
    for x in (-0.42, 0.42):
        ball(0.21, metal(steel, 0.3), (x, 0, 1.36), (1, 1, 0.85), into=g)
    if arm:
        if spear:
            cyl(0.045, 3.3, wood(OAK), (0.7, -0.48, 0.0), into=g)
            lathe([(0.02, 0), (0.13, 0.12), (0.001, 0.55)], metal(), (0.7, -0.48, 3.25), 4, smooth=0, into=g)
        elif up:
            sword((0.72, -0.48, 1.42), 0, 0.9, (8, 9), g)
        else:
            sword((0.7, -0.5, 1.12), 0, 0.62, (180, 0), g)
        shield(shield_color or color, (-0.6, -0.58, 1.42), 14, 0.72, into=g)
    return g, head


def crown(at=(0, 0, 0), scale=1.0, turn=0, tilt=(0, 0), into=None):
    """A gold crown with stones, 1 across the middle; sits on its at point."""
    g = group(at, turn, scale, tilt, into)
    n, pts, k = 5, [], 80
    for i in range(k):
        t = (i / k * n) % 1
        tooth = 1 - abs(2 * t - 1)
        a = 2 * math.pi * i / k - math.pi / 2 - math.pi / n
        pts.append((a, 0.42 + 0.62 * tooth ** 1.25))
    v, f = [], []
    for r, top in ((0.0, 1), (-0.07, 1)):
        for a, h in pts:
            v.append(((0.86 + r) * math.cos(a), (0.86 + r) * math.sin(a), 0))
        for a, h in pts:
            s = 0.86 + r + 0.2 * (h - 0.2)
            v.append((s * math.cos(a), s * math.sin(a), h))
    for i in range(k):
        j = (i + 1) % k
        f += [(i, j, k + j, k + i), (2 * k + i, 2 * k + j, 3 * k + j, 3 * k + i), (k + i, k + j, 3 * k + j, 3 * k + i), (i, j, 2 * k + j, 2 * k + i)]
    mesh(v, f, gold(0.2), smooth=50, into=g)
    for z in (0.03, 0.34):
        tube([(0.89 * math.cos(a), 0.89 * math.sin(a), z) for a in (2 * math.pi * i / 48 for i in range(49))], 0.055, gold(0.2), into=g)
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2
        s = 0.86 + 0.2 * 0.86
        ball(0.11, plain('#fff6df', 0.15, vary=0.02, coat=1), (s * math.cos(a), s * math.sin(a), 1.12), into=g)
    for i in range(n * 2):
        a = math.pi * i / n - math.pi / 2
        ball(0.095 if i % 2 else 0.12, plain('#c4162a' if i % 2 == 0 else '#1f6fd0', 0.08, vary=0.05, coat=1), (0.9 * math.cos(a), 0.9 * math.sin(a), 0.185), into=g)
    lathe(curve([(0.78, 0.1), (0.8, 0.4), (0.62, 0.72), (0.3, 0.85), (0.01, 0.86)], 5), plain('#8c1f34', 0.95, 0.3, 9), into=g, smooth=80)
    return g


# ---- goods -----------------------------------------------------------------------------------
def coin(at=(0, 0, 0), r=0.26, turn=0, tilt=(0, 0), into=None):
    g = group(at, turn, r / 0.26, tilt, into)
    cyl(0.26, 0.055, gold(), bevel=0.012, into=g)
    tube([(0.205 * math.cos(a), 0.205 * math.sin(a), 0.055) for a in (2 * math.pi * i / 30 for i in range(31))], 0.014, gold(), into=g, sides=6)
    mesh([(0.12 * math.cos(a), 0.12 * math.sin(a), z) for z in (0.05, 0.07) for a in (math.pi / 3 * i for i in range(6))], [tuple(range(6)), tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], gold(), into=g, smooth=0)
    return g


def coins(at, n=6, r=0.26, seed=0, into=None):
    rnd = random.Random(seed)
    for i in range(n):
        coin((at[0] + rnd.uniform(-.03, .03), at[1] + rnd.uniform(-.03, .03), at[2] + i * 0.062 * r / 0.26), r, rnd.uniform(0, 360), into=into)


def heap(at, w=1.0, h=0.5, n=90, seed=0, r=0.2):
    """A pile of gold."""
    rnd = random.Random(seed)
    lathe(curve([(w, 0), (w * 0.7, h * 0.4), (w * 0.35, h * 0.82), (0.01, h)], 5), gold(0.4), at, smooth=80)
    for _ in range(n):
        q = math.sqrt(rnd.random())
        a = rnd.uniform(0, 2 * math.pi)
        z = h * (1 - q) ** 0.85
        coin((at[0] + q * w * math.cos(a), at[1] + q * w * math.sin(a), at[2] + z), r, rnd.uniform(0, 360), (rnd.uniform(-35, 35), rnd.uniform(-35, 35)))


def sack(at=(0, 0, 0), scale=1.0, turn=0, color='#c9a066', open_=False, tie=OAK, mark=True, into=None):
    g = group(at, turn, scale, into=into)
    m = plain(color, 0.95, 0.5, 9, 0.18)
    r = 0.62
    prof = curve([(0.35, 0), (0.58, 0.08), (r, 0.4), (0.55, 0.8), (0.32, 1.08), (0.2, 1.2)] + ([(0.42, 1.3)] if open_ else [(0.3, 1.36), (0.36, 1.45)]), 7)
    k = 40

    def fn(u, v):
        i = v * (len(prof) - 1)
        a, b = prof[int(i)], prof[min(len(prof) - 1, int(i) + 1)]
        rr, z = a[0] + (b[0] - a[0]) * (i % 1), a[1] + (b[1] - a[1]) * (i % 1)
        t = 2 * math.pi * u
        rr *= 1 + (0.03 + 0.13 * max(0, v - 0.55)) * math.sin(t * 9) + 0.05 * noise.noise((math.cos(t) * 1.6 + turn, math.sin(t) * 1.6, z * 1.8))
        return (rr * math.cos(t), rr * math.sin(t), z)
    sheet(fn, m, 72, 44, into=g)
    lathe(prof[:4] + [(0.01, 0.02)], m, into=g)
    tube([(0.24 * math.cos(a), 0.24 * math.sin(a), 1.19 + 0.015 * math.sin(a * 3)) for a in (2 * math.pi * i / 24 for i in range(25))], 0.045, plain('#7a4a22', 0.9), into=g)
    if mark:
        ink = plain('#7a4a1c', 0.9)
        for z, w in ((0.36, 0.17), (0.5, 0.17), (0.64, 0.14)):
            for s in (-1, 1):
                ball(0.075, ink, (s * w * 0.5, -0.6 + 0.02 * abs(z - .4), z), (0.55, 0.25, 1.1), tilt=(0, s * 38), into=g)
        tube([(0, -0.625, 0.22), (0, -0.63, 0.45), (0, -0.59, 0.7)], 0.018, ink, into=g, sides=6)
        ball(0.07, ink, (0, -0.575, 0.76), (0.55, 0.3, 1.2), into=g)
    return g


def log(at, length=2.0, r=0.2, turn=0, tilt=(0, 0), into=None):
    g = group(at, turn, 1, tilt, into)
    k = group((0, 0, 0), 0, 1, (0, 90), g)
    rnd = random.Random(int(at[0] * 97 + at[2] * 31))
    cyl(r, length, plain('#6b4526', 0.95, 0.9, 7, 0.35), (0, 0, -length / 2), into=k, sides=18, bevel=0.0)
    for s in (-1, 1):
        cyl(r * 0.88, 0.02, wood('#e0b07a'), (0, 0, s * length / 2 - 0.01), into=k, bevel=0)
        for q in (0.3, 0.55, 0.75):
            tube([(r * q * math.cos(a), r * q * math.sin(a), s * (length / 2 + 0.012)) for a in (2 * math.pi * i / 20 for i in range(21))], 0.008, plain('#a8743c'), into=k, sides=5)
    return g


def beam(at, length=2.4, w=0.34, turn=0, tilt=(0, 0), color=PINE, into=None):
    g = group(at, turn, 1, tilt, into)
    box(length, w, w, wood(color, 'x', 0.7), into=g, bevel=0.03)
    return g


def brick(at, turn=0, tilt=(0, 0), s=1.0, seed=0, into=None):
    c = ['#b8492a', '#c65a35', '#a83f24', '#d06a40'][seed % 4]
    return box(0.62 * s, 0.3 * s, 0.22 * s, plain(c, 0.9, 0.6, 8, 0.2), at, 0.03, turn=turn, tilt=tilt, into=into)


def brickstack(at, nx=3, nz=4, turn=0, s=1.0, seed=0, into=None):
    g = group(at, turn, into=into)
    rnd = random.Random(seed)
    for z in range(nz):
        for i in range(nx - (z == nz - 1 and nx > 1)):
            for y in range(2):
                off = 0.16 * s if z % 2 else 0
                brick(((i - (nx - 1) / 2) * 0.65 * s + off, (y - 0.5) * 0.33 * s, z * 0.23 * s), rnd.uniform(-5, 5), s=s, seed=rnd.randrange(9), into=g)
    return g


def rock(at, s=1.0, seed=0, color='#8f99a6', into=None, squash=(1, 1, 0.8)):
    """A chunky stone with flat facets."""
    import bmesh
    rnd = random.Random(seed)
    bm = bmesh.new()
    for _ in range(26):
        bm.verts.new(V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.uniform(0.86, 1.08))
    bmesh.ops.convex_hull(bm, input=bm.verts)
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=0.3, verts=bm.verts, edges=bm.edges)
    me = bpy.data.meshes.new('rock')
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new('rock', me), at, rnd.uniform(0, 360), [s * q for q in squash])
    me.materials.append(plain(color, 0.8, 0.5, 3, 0.22))
    m = o.modifiers.new('b', 'BEVEL')
    m.width, m.segments = 0.05, 2
    if into:
        o.parent = into
    return o


def nugget(at, s=0.2, seed=0, into=None):
    o = rock(at, s, seed, into=into)
    o.data.materials[0] = gold(0.3)
    return o


def crate(at, w=1.0, d=0.8, h=0.7, turn=0, color='#b07a42', into=None, lid=True, open_=False):
    g = group(at, turn, into=into)
    m, dark = wood(color, 'x', 0.75), wood('#7d4f28', 'z', 0.75)
    n = 3
    for i in range(n):
        z, hh = h / n * i, h / n - 0.025
        for y in (-d / 2, d / 2):
            box(w, 0.06, hh, m, (0, y, z), 0.012, into=g)
        for x in (-w / 2, w / 2):
            box(0.06, d, hh, wood(color, 'y', 0.75), (x, 0, z), 0.012, into=g)
    for x in (-w / 2 + 0.06, w / 2 - 0.06):
        box(0.12, 0.04, h + 0.02, dark, (x, -d / 2 - 0.045, 0), 0.012, into=g)
        for z in (0.12, h - 0.12):
            ball(0.022, metal(IRON), (x, -d / 2 - 0.07, z), into=g)
    if lid and not open_:
        box(w + 0.05, d + 0.05, 0.05, m, (0, 0, h), 0.012, into=g)
    elif open_:
        box(w - 0.05, d - 0.05, 0.03, dark, (0, 0, h * 0.55), 0, into=g)
    return g


def barrel(at, h=1.4, r=0.5, turn=0, tilt=(0, 0), color='#94602f', into=None):
    g = group(at, turn, 1, tilt, into)
    prof = curve([(r * 0.8, 0), (r * 0.96, h * 0.25), (r, h * 0.5), (r * 0.96, h * 0.75), (r * 0.8, h)], 6)
    k = 18

    def fn(u, v):
        i = v * (len(prof) - 1)
        a, b = prof[int(i)], prof[min(len(prof) - 1, int(i) + 1)]
        rr, z = a[0] + (b[0] - a[0]) * (i % 1), a[1] + (b[1] - a[1]) * (i % 1)
        t = 2 * math.pi * u
        if abs((u * k + 0.5) % 1 - 0.5) < 0.09:
            rr *= 0.965
        return (rr * math.cos(t), rr * math.sin(t), z)
    sheet(fn, wood(color, 'z', 0.65), 180, 24, into=g)
    cyl(r * 0.78, 0.05, wood(color, 'x', 0.65), (0, 0, h - 0.09), into=g)
    cyl(r * 0.78, 0.05, wood(color, 'x', 0.65), (0, 0, 0.04), into=g)
    for z, q in ((0.1, 0.9), (0.3, 0.985), (0.7, 0.985), (0.9, 0.9)):
        tube([(r * q * math.cos(a), r * q * math.sin(a), z * h) for a in (2 * math.pi * i / 40 for i in range(41))], 0.035, metal(IRON, 0.45), into=g, sides=8)
    return g


def bolt(at, color='#b52f52', length=1.3, r=0.24, turn=0, into=None, loose=True):
    """A roll of cloth with its end hanging free."""
    g = group(at, turn, into=into)
    m = plain(color, 0.9, 0.35, 22, 0.1)
    k = group((0, 0, r), 0, 1, (0, 90), g)

    def fn(u, v):
        t = u * 2 * math.pi * 3
        rr = r * (0.45 + 0.55 * u)
        return (rr * math.cos(t), rr * math.sin(t), (v - 0.5) * length)
    sheet(fn, m, 150, 6, into=k, thick=0.014)
    cyl(0.07, length + 0.24, wood(PINE), (0, 0, -length / 2 - 0.12), into=k)
    if loose:
        sheet(lambda u, v: ((u - 0.5) * length, -r * 0.98 - 0.03 - 0.1 * math.sin(v * 3) * (0.6 + 0.4 * math.sin(u * 9)), r * (1 - v * 0.98)), m, 30, 12, into=g, thick=0.014)
        sheet(lambda u, v: ((u - 0.5) * length, -r * 0.98 - 0.09 - v * 0.28 - 0.02 * math.sin(u * 9), 0.015 + 0.015 * math.sin(v * 5 + u * 4)), m, 30, 8, into=g, thick=0.014)
    for x in (-0.36, 0.36):
        tube([(x * length, (r + 0.012) * math.cos(a), r + (r + 0.012) * math.sin(a)) for a in (2 * math.pi * i / 30 for i in range(31))], 0.02, gold(), into=g, sides=6)
    return g


def scroll(at, w=1.0, r=0.13, turn=0, tilt=(0, 0), ribbon=RED, into=None):
    g = group(at, turn, 1, tilt, into)
    k = group((0, 0, r), 0, 1, (0, 90), g)
    m = plain('#f1e2bb', 0.85, 0.15, 5, 0.08)
    sheet(lambda u, v: ((r * (0.35 + 0.65 * u)) * math.cos(u * 25), (r * (0.35 + 0.65 * u)) * math.sin(u * 25), (v - 0.5) * w), m, 160, 4, into=k, thick=0.008)
    if ribbon:
        lathe([(r + 0.012, -0.06), (r + 0.016, 0.06)], plain(ribbon, 0.5), into=k)
        for s in (-1, 1):
            ball(0.07, plain(ribbon, 0.5), (s * 0.09, -r - 0.02, r + 0.03), (1.2, 0.5, 0.7), into=g)
    return g


def paper(at, w=1.0, h=1.3, turn=0, tilt=(0, 0), lines=6, into=None, bend=0.06, title=True, color='#f6ead0', width=0.018):
    """A sheet standing up, facing the camera; tilt it back to lay it down."""
    g = group(at, turn, 1, tilt, into)
    y = lambda u, v: -bend * math.sin(math.pi * u) - bend * 0.6 * math.sin(math.pi * v)
    sheet(lambda u, v: ((u - 0.5) * w, y(u, v), v * h), plain(color, 0.9, 0.12, 4, 0.06), 20, 20, into=g, thick=0.01)
    ink = plain('#5a452c', 0.9)
    rnd = random.Random(int(w * 100 + lines))
    for i in range(lines):
        v = 0.8 - 0.62 * i / max(1, lines - 1) - (0.06 if title else 0)
        end = 0.88 if i < lines - 1 else 0.55
        tube([((u - 0.5) * w, y(u, v) - 0.012, v * h + rnd.uniform(-.006, .006)) for u in (0.12 + (end - 0.12) * q / 9 for q in range(10))], width, ink, into=g, sides=5)
    if title:
        tube([((u - 0.5) * w, y(u, 0.88) - 0.012, 0.88 * h) for u in (0.3 + 0.4 * q / 6 for q in range(7))], width * 1.9, plain('#8c2f22', 0.9), into=g, sides=6)
    return g


def seal(at, r=0.16, color='#b3202a', turn=0, tilt=(0, 0), into=None, ribbon=True):
    g = group(at, turn, 1, tilt, into)
    m = plain(color, 0.25, 0.2, 5, 0.1, coat=0.6)
    pts = [(r * (1 + 0.07 * math.sin(5 * a) + 0.04 * math.sin(9 * a)) * math.cos(a), r * (1 + 0.07 * math.sin(5 * a)) * math.sin(a)) for a in (2 * math.pi * i / 48 for i in range(48))]
    slab(pts, 0.08, m, bevel=0.025, into=g)
    tube([(r * 0.68 * math.cos(a), -0.045, r * 0.68 * math.sin(a)) for a in (2 * math.pi * i / 30 for i in range(31))], r * 0.07, m, into=g, sides=6)
    hexa(r * 0.42, m, (0, -0.045, 0), 0.04, into=g)
    if ribbon:
        for s in (-1, 1):
            slab([(s * r * 0.1, 0), (s * r * 1.05, -r * 2.6), (s * r * 0.75, -r * 2.35), (s * r * 0.4, -r * 2.75), (s * -r * 0.4, 0)], 0.015, plain('#8c1820', 0.6), (0, 0.045, 0), 0, into=g)
    return g


def flag(at, color=BLUE, w=1.6, h=0.9, pole=3.4, turn=0, into=None, badge=True, r=0.05, wave=0.14):
    g = group(at, turn, into=into)
    cyl(r, pole, wood(OAK), into=g)
    ball(r * 2.1, gold(), (0, 0, pole + r), into=g)
    top = pole - 0.12
    y = lambda u: wave * math.sin(u * 6.5) * (0.25 + u)
    sheet(lambda u, v: (r + u * w, y(u) - 0.03 * v, top - v * h - 0.07 * u * u - (0.22 * h * (1 - abs(2 * v - 1)) * 0)), plain(color, 0.85, 0.3, 14, 0.12), 40, 14, into=g, thick=0.02)
    if badge:
        hexa(h * 0.3, gold(0.4), (r + w * 0.5, y(0.5) - 0.1, top - h * 0.55), 0.03, into=g, turn=math.degrees(math.atan((y(0.6) - y(0.4)) / (0.2 * w))))
    return g


def flame(at, s=1.0, into=None, power=60):
    g = group(at, 0, s, into=into)
    lathe(curve([(0.02, 0), (0.2, 0.18), (0.16, 0.45), (0.05, 0.75), (0.004, 0.95)], 6), glow('#ff5a10', 1.05), into=g, smooth=80)
    lathe(curve([(0.02, 0.0), (0.235, 0.14), (0.1, 0.4), (0.004, 0.6)], 6), glow('#ffa51e', 1.15), (0, -0.05, -0.02), into=g, smooth=80, scale=0.75)
    if power:
        lamp((at[0], at[1] - 0.2, at[2] + 0.5 * s), power, '#ff9a3c', 0.25)
    return g


def lantern(at, s=1.0, power=120):
    g = group(at, 0, s)
    cyl(0.24, 0.07, metal(IRON), into=g)
    cyl(0.16, 0.42, glow('#ffc04a', 1.6), (0, 0, 0.07), into=g)
    for i in range(4):
        a = math.pi / 4 + math.pi / 2 * i
        cyl(0.02, 0.46, metal(IRON), (0.21 * math.cos(a), 0.21 * math.sin(a), 0.06), into=g)
    lathe([(0.27, 0.5), (0.1, 0.68), (0.05, 0.7)], metal(IRON), into=g)
    tube([(0.09 * math.cos(a), 0, 0.77 + 0.09 * math.sin(a)) for a in (2 * math.pi * i / 16 for i in range(17))], 0.016, metal(IRON), into=g, sides=6)
    if power:
        lamp((at[0], at[1] - 0.45 * s, at[2] + 0.3 * s), power, '#ffb45a', 0.2)
    return g


# ---- buildings --------------------------------------------------------------------------------
def house(at, turn=0, scale=1.0, walls='#f0dfbd', roof='#c0472f', timber=True, lit=False, into=None, tall=1.5):
    """2.2 wide and 1.8 deep, its gable to the side."""
    g = group(at, turn, scale, into=into)
    w, d, h = 2.2, 1.8, tall
    box(w, d, h, plain(walls, 0.95, 0.35, 4, 0.1), into=g, bevel=0.02)
    box(w + 0.12, d + 0.12, 0.2, stone('#9c948a'), into=g, bevel=0.04)
    prism(w - 0.06, d, 1.0, plain(walls, 0.95, 0.35, 4, 0.1), (0, 0, h), g)
    rnd = random.Random(int(at[0] * 10) + 3)
    rows, slope = 6, math.hypot(d / 2 + 0.25, 1.28)
    ang = math.degrees(math.atan2(1.28, d / 2 + 0.25))
    for s in (-1, 1):
        k = group((0, 0, h + 1.12), 0 if s < 0 else 180, into=g)
        p = group((0, 0, 0), 0, 1, (ang, 0), k)
        for r_ in range(rows):
            n = 7
            for i in range(n):
                c = shade(roof, rnd.uniform(0.78, 1.15))
                ww = (w + 0.4) / n
                box(ww - 0.015, slope / rows + 0.07, 0.07, plain(tuple(round(q, 2) for q in c), 0.8, 0.3), (-(w + 0.4) / 2 + ww * (i + 0.5), -slope / rows * (r_ + 0.5), 0.035 - 0.0 * r_), 0.02, tilt=(4, 0), into=p)
    box(w + 0.46, 0.16, 0.1, wood('#7a3826', 'x'), (0, 0, h + 1.13), 0.03, into=g)
    if timber:
        t = wood(DARKOAK, 'z', 0.8)
        for x in (-w / 2 + 0.05, w / 2 - 0.05):
            box(0.13, d + 0.05, h, t, (x, 0, 0), 0.02, into=g)
        box(w + 0.03, d + 0.05, 0.12, t, (0, 0, h - 0.12), 0.02, into=g)
    door((-0.42 if w > 2 else 0, -d / 2 - 0.03, 0), into=g)
    window((0.5, -d / 2 - 0.02, 0.72), lit=lit, into=g)
    k = group((w / 2 + 0.01, 0, 0.75), 90, into=g)
    window((0, 0, 0), lit=lit, into=k)
    box(0.36, 0.36, 0.95, stone('#a08c80'), (w / 2 - 0.5, 0.35, h + 0.55), 0.03, into=g)
    return g


def prism(w, d, h, mat, at, into):
    v = [(sx * w / 2, y, z) for sx in (-1, 1) for y, z in ((-d / 2, 0), (d / 2, 0), (0, h))]
    return mesh(v, [(0, 1, 2), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], mat, at, smooth=0, into=into)


def door(at, w=0.6, h=1.02, into=None, color='#74451f', turn=0):
    g = group(at, turn, into=into)
    arch = lambda k: [(-w / 2 * k, 0), (w / 2 * k, 0)] + [(w / 2 * k * math.cos(a), h - w / 2 + w / 2 * k * math.sin(a)) for a in (math.pi * i / 14 for i in range(15))]
    slab(arch(1.22), 0.06, stone('#a89c8c'), into=g)
    slab(arch(1), 0.1, wood(color), into=g)
    for x in (-w * 0.17, w * 0.17):
        box(0.014, 0.012, h * 0.9, plain('#2e1a0c'), (x, -0.052, 0), 0, into=g)
    for z in (0.22, 0.62):
        box(w * 0.7, 0.02, 0.05, metal(IRON), (-w * 0.12, -0.056, z), 0.006, into=g)
    ball(0.035, gold(), (w * 0.32, -0.07, 0.46), into=g)
    return g


def window(at, w=0.52, h=0.56, lit=False, into=None, shutters=None):
    g = group(at, into=into)
    box(w, 0.05, h, glow('#ffc866', 2.6) if lit else plain('#4a7f9c', 0.12, vary=0.3, coat=1), into=g, bevel=0)
    m = wood('#7a4c28', 'z', 0.8)
    for x in (-w / 2, 0, w / 2):
        box(0.05, 0.1, h + 0.04, m, (x, 0, 0), 0.01, into=g)
    for z in (-0.02, h / 2, h):
        box(w + 0.08, 0.1, 0.05, m, (0, 0, z), 0.01, into=g)
    if shutters:
        for s in (-1, 1):
            box(w * 0.5, 0.05, h, wood(shutters), (s * w * 0.78, -0.02, 0), 0.015, into=g)
    return g


def blocks(w, h, at, d=0.6, color='#bdb4a4', turn=0, into=None, course=0.32, long=0.62, seed=0, gap=None):
    """A wall of dressed stones. gap(x, z): True where there is an opening."""
    g = group(at, turn, into=into)
    rnd = random.Random(seed)
    box(w - 0.06, d - 0.08, h - 0.03, stone('#7d766a'), into=g, bevel=0) if not gap else None
    for r_ in range(round(h / course)):
        x = -w / 2 - (long / 2 if r_ % 2 else 0)
        while x < w / 2 - 0.02:
            a, b = max(x, -w / 2), min(x + long, w / 2)
            if b - a > 0.05 and not (gap and gap((a + b) / 2, (r_ + 0.5) * course)):
                c = shade(color, rnd.choice((0.8, 0.9, 1.0, 1.08)))
                box(b - a - 0.02, d, course - 0.02, plain(tuple(round(q, 2) for q in c), 0.92, 0.5, 4, 0.12), ((a + b) / 2, rnd.uniform(-.012, .012), r_ * course), 0.03, into=g)
            x += long
    return g


def merlons(w, at, n=5, d=0.6, color='#bdb4a4', turn=0, into=None, s=0.42):
    g = group(at, turn, into=into)
    for i in range(n):
        box(s, d, s, stone(color), (-w / 2 + s / 2 + (w - s) * i / (n - 1), 0, 0), 0.04, into=g)
    return g


def tower(at, r=0.9, h=4.0, color='#bdb4a4', cap=None, into=None, scale=1.0, lit=True):
    """A round tower of stone with battlements, or a pointed roof in a colour."""
    g = group(at, 0, scale, into=into)
    rnd = random.Random(int(at[0] * 7 + 50))
    n, course = 14, 0.32
    cyl(r - 0.03, h, stone('#7d766a'), into=g, bevel=0)
    for j in range(round(h / course)):
        for i in range(n):
            a0 = 2 * math.pi * (i + (0.5 if j % 2 else 0)) / n
            a1 = a0 + 2 * math.pi / n - 0.02 / r
            k = 4
            z0, z1 = j * course, (j + 1) * course - 0.02
            v = [(q * math.cos(a), q * math.sin(a), z) for z in (z0, z1) for q in (r - 0.1, r) for a in (a0 + (a1 - a0) * t / k for t in range(k + 1))]
            m = k + 1
            f = [(m + t, m + t + 1, 3 * m + t + 1, 3 * m + t) for t in range(k)] + [(2 * m + t, 2 * m + t + 1, 3 * m + t + 1, 3 * m + t) for t in range(k)] + [(0, m, 3 * m, 2 * m), (k, m + k, 3 * m + k, 2 * m + k)] + [(t, t + 1, m + t + 1, m + t) for t in range(k)]
            c = shade(color, rnd.choice((0.8, 0.9, 1.0, 1.08)))
            mesh(v, f, plain(tuple(round(q, 2) for q in c), 0.92, 0.5, 4, 0.12), smooth=30, into=g)
    lathe([(r, 0), (r + 0.16, 0.18), (r + 0.16, 0.34), (r * 0.5, 0.34)], stone(color), (0, 0, h - 0.02), into=g, smooth=30, bevel=0.02)
    if cap:
        lathe(curve([(r + 0.32, 0), (r * 0.55, r * 1.1), (0.02, r * 2.5)], 6), plain(cap, 0.75, 0.5, 8, 0.2), (0, 0, h + 0.3), into=g, smooth=60)
        ball(0.1, gold(), (0, 0, h + 0.3 + r * 2.5), into=g)
    else:
        for i in range(8):
            a = 2 * math.pi * (i + 0.5) / 8
            box(0.3, 0.42 * r + 0.1, 0.34, stone(color), ((r + 0.02) * math.cos(a), (r + 0.02) * math.sin(a), h + 0.3), 0.04, turn=math.degrees(a), into=g)
    slab([(-0.1, 0), (0.1, 0), (0.1, 0.45), (0, 0.6), (-0.1, 0.45)], 0.1, glow('#ffc866', 3) if lit else plain('#15120f'), (0, -r, h * 0.6), 0, into=g)
    return g


def ship(at, turn=0, scale=1.0, hull='#7a4a26', sail=CREAM, stripe=RED, into=None):
    """A merchantman about 4 long, heading to the right."""
    g = group(at, turn, scale, into=into)

    def side(u, v):
        x = -2.0 + 4.1 * u
        beam_ = 0.78 * (1 - abs(2 * u - 0.95) ** 2.6 * 0.96)
        top = 0.75 + 0.55 * abs(2 * u - 0.95) ** 2.4
        t = math.pi * v
        yy = -math.cos(t) * max(0.02, beam_)
        zz = top - math.sin(t) ** 0.6 * (top + 0.28)
        return (x + 0.25 * (u ** 6) * (1 if zz > 0 else 0), yy * (0.55 + 0.45 * min(1, max(0, (zz + 0.28) / 0.8))), zz)
    sheet(side, wood(hull, 'x', 0.6), 50, 40, into=g, thick=0.07)
    for v in (0.0, 1.0):
        tube([side(i / 40, v) for i in range(41)], 0.055, wood('#c58a4c', 'x'), into=g)
    for z in (0.16, 0.18):
        q = z
        tube([V(side(i / 40, q)) + V((0, -0.02, 0)) for i in range(41)], 0.03, wood('#c58a4c', 'x'), into=g, sides=6)
    sheet(lambda u, v: (-1.75 + 3.4 * u, (v - 0.5) * 1.35 * (1 - abs(2 * u - 0.95) ** 2.6), 0.5), wood(PINE, 'x'), 20, 4, into=g)
    box(0.8, 1.0, 0.5, wood(hull, 'x'), (-1.35, 0, 0.5), 0.04, into=g)
    box(0.9, 1.1, 0.07, wood('#c58a4c', 'x'), (-1.35, 0, 1.0), 0.02, into=g)
    for x, h, w in ((0.15, 3.6, 2.1), (1.25, 2.7, 1.35)):
        cyl(0.065, h, wood(OAK), (x, 0, 0.4), r2=0.04, into=g)
        tube([(x + 0.04, -w / 2 - 0.1, 0.4 + h * 0.9), (x + 0.04, w / 2 + 0.1, 0.4 + h * 0.9)], 0.045, wood(OAK), into=g)
        top, bot = 0.4 + h * 0.88, 0.4 + h * 0.3
        full = lambda u, v, x=x, w=w, top=top, bot=bot, lift=0.0: (x + 0.1 + 0.5 * w / 2 * math.sin(math.pi * min(1, v * 1.05)) * (0.4 + 0.6 * math.sin(math.pi * u)) + lift, (u - 0.5) * w * (1 + 0.12 * v), top + (bot - top) * v)
        n = 6
        for i in range(n):
            sheet(lambda u, v, i=i, full=full: full((i + u) / n, v), plain(sail if i % 2 == 0 or not stripe else stripe, 0.95, 0.3, 12, 0.07), 8, 20, into=g, thick=0.02)
    slab([(0, 0), (0.75, -0.14), (0, -0.3)], 0.02, plain(stripe or RED, 0.8), (0.15, 0, 4.1), 0, into=g)
    rnd = random.Random(7)
    for i in range(44):  # foam along the waterline, thickest at the bow
        u = 0.03 + 0.95 * (i // 2) / 21
        b_ = 0.62 * (1 - abs(2 * u - 0.95) ** 2.6 * 0.96) + 0.1
        ball(rnd.uniform(0.06, 0.12) * (0.7 + 0.8 * u), plain('#f4fcff', 0.9, 0.3), (-1.95 + 4.0 * u, (b_ if i % 2 else -b_), 0.22), (1.6, 1, 0.5), into=g)
    tube([(1.95, 0, 1.25), (2.9, 0, 1.75)], 0.045, wood(OAK), into=g)
    for a, b in (((0.15, 0, 3.8), (2.85, 0, 1.75)), ((0.15, 0, 3.8), (-1.75, 0, 1.2)), ((1.25, 0, 3.0), (2.85, 0, 1.75))):
        tube([a, b], 0.012, plain('#3a2a1c'), into=g, sides=5)
    return g


def table(at=(0, 0, 0), w=9.0, d=3.4, color='#8a5a30', planks=5):
    """A table top whose surface is at the at point."""
    for i in range(planks):
        q = d / planks
        box(w, q - 0.025, 0.25, wood(shade_hex(color, 0.9 + 0.07 * (i * 7 % 4)), 'x', 0.55), (at[0], at[1] - d / 2 + q * (i + 0.5), at[2] - 0.25), 0.03)


def shade_hex(c, k):
    return '#' + ''.join(f'{min(255, max(0, round(int(c[i:i + 2], 16) * k))):02x}' for i in (1, 3, 5))


def wall(y, color='#6b4a34', kind='plank', w=16, h=9, at=0):
    """A back wall for a room."""
    if kind == 'plank':
        n = round(w / 0.9)
        for i in range(n):
            box(w / n - 0.03, 0.2, h, wood(shade_hex(color, 0.88 + 0.08 * (i * 5 % 4)), 'z', 0.8), (at - w / 2 + w / n * (i + 0.5), y, -1), 0.03)
    elif kind == 'stone':
        blocks(w, h, (at, y, -1), 0.4, color, course=0.5, long=1.05)
    else:
        box(w, 0.2, h, plain(color, 0.95, 0.4, 2.5, 0.14), (at, y, -1), 0)


def curtain(x0, x1, top, bottom, y, color='#8c1f3a', folds=5, gather=0.0):
    w = x1 - x0
    sheet(lambda u, v: (x0 + w * u * (1 - gather * math.sin(math.pi * min(1, v * 1.3)) * 0.5), y + 0.2 * math.sin(u * folds * 2 * math.pi) * (0.5 + 0.5 * v), top + (bottom - top) * v),
          plain(color, 0.9, 0.2, 10, 0.12), 90, 30, thick=0.03)


def wheat_ear(at, h=1.8, turn=0, tilt=(0, 0), into=None, s=1.0):
    """One big ear on its stalk, for close-ups."""
    g = group(at, turn, 1, tilt, into)
    stalk, seed_ = plain('#d3a035', 0.7, 0.2), plain('#f0bd48', 0.55, 0.25, 9, 0.16)
    path = curve([(0, 0, 0), (0.02, 0, h * 0.55), (0.1 * s, 0, h)], 8)
    tube(path, 0.03 * s, stalk, into=g, sides=8)
    top = V(path[-1])
    for i in range(8):
        z = i * 0.105 * s
        for sd in (-1, 1):
            c = top + V((sd * 0.075 * s + 0.018 * i * s, -0.02, z))
            ball(0.105 * s, seed_, c, (0.62, 0.62, 1.25), tilt=(0, sd * 28), into=g)
            tube([c + V((sd * 0.03 * s, 0, 0.08 * s)), c + V((sd * 0.16 * s, -0.02, 0.5 * s))], [0.012 * s, 0.003 * s], stalk, into=g, sides=5)
        ball(0.1 * s, seed_, top + V((0.018 * i * s, -0.09 * s, z + 0.05 * s)), (0.62, 0.62, 1.25), into=g)
    ball(0.09 * s, seed_, top + V((0.15 * s, 0, 0.86 * s)), (0.6, 0.6, 1.3), into=g)
    return g


def star(at, r=0.5, mat=None, turn=0, tilt=(0, 0), into=None):
    """A plump five-pointed star facing the camera."""
    m = mat or gold(0.2)
    ring = [(r * (1 if i % 2 == 0 else 0.46) * math.sin(math.pi * i / 5), 0, r * (1 if i % 2 == 0 else 0.46) * math.cos(math.pi * i / 5)) for i in range(10)]
    v = ring + [(0, -r * 0.32, 0), (0, r * 0.32, 0)]
    return mesh(v, [(i, (i + 1) % 10, k) for k in (10, 11) for i in range(10)], m, at, turn, 1, tilt, smooth=0, bevel=0.012 * r, into=into)
