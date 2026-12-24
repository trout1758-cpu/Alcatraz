"""Settlers scenery — what the Explorers find across the sea, made in Blender: the pirates'
stockade with its lookout, their gun, their loot and the ribs of a ship they burned; the
spice villagers' round houses, their market stall and their baskets of spice.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/voyage.py

writes web/games/settlers/js/view/models/voyage.js
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fields import block, flat, straw, timber  # noqa: E402
from gold import golden, nugget  # noqa: E402
from kit import Model, Vector, apply, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402
from mountains import iron  # noqa: E402

TAU = math.pi * 2
TAR, TAR_LIT = rgb('#4d3626'), rgb('#a27b56')
CLOTH = rgb('#191a20')
BONE = rgb('#f2ead6')
MUD, MUD_LIT = rgb('#a5663c'), rgb('#eab883')
SPICES = [rgb(c) for c in ('#d9481c', '#f0a81a', '#8e2f1a', '#e8c65a', '#b7651f')]


def ring(x, y, r, z, n=14, wob=0.0, seed=0):
    return [(x + math.cos(TAU * i / n) * r * (1 + wob * noise.noise(Vector((i * 1.7, z * 30, seed)))),
             y + math.sin(TAU * i / n) * r * (1 + wob * noise.noise(Vector((i * 1.7, z * 30, seed)))), z) for i in range(n)]


def tarred(p, n, s, i):
    return mix(TAR * 0.6, mix(TAR, TAR_LIT, 0.4 + n.z * 0.4 + noise.noise(p * 55) * 0.7), s * 1.25)


def banner(m, x, y, z, w, h, turn):
    """A black flag streaming from a pole, a skull daubed on it (a bone-white disc and bar)."""
    c, s = math.cos(turn), math.sin(turn)
    verts, faces, nx, ny = [], [], 9, 6
    for i in range(nx):
        for j in range(ny):
            u, v = i / (nx - 1), j / (ny - 1)
            wave = math.sin(u * 7 + v * 1.2) * 0.008 * u
            rag = 0.006 * math.sin(j * 5.1) * (1 if i == nx - 1 else 0)
            q = u * w + rag
            verts.append((x + c * q - s * wave, y + s * q + c * wave, z - v * h - u * u * 0.01))
    for i in range(nx - 1):
        for j in range(ny - 1):
            faces.append((i * ny + j, (i + 1) * ny + j, (i + 1) * ny + j + 1, i * ny + j + 1))
    o = obj('flag', verts, faces)
    apply(o, 'SUBSURF', levels=2)
    apply(o, 'SOLIDIFY', thickness=0.0022, offset=0)

    def paint(p, n, sh, i):
        u, v = ((p.x - x) * c + (p.y - y) * s) / w, (z - p.z) / h
        skull = math.hypot((u - 0.48) * w, (v - 0.42) * h) < h * 0.22 or (abs(v - 0.76) * h < h * 0.07 and abs(u - 0.48) * w < h * 0.32)
        return (BONE if skull else CLOTH) * (0.55 + 0.6 * sh)
    m.add(o, paint)


def stockade():
    """A ring of sharpened logs, open in front, round a lean-to and a lookout with the flag."""
    rnd = random.Random(2)
    m = Model('stockade')
    for k in range(26):
        a = -math.pi / 2 + 0.55 + (TAU - 1.1) * k / 25
        x, y, r = math.cos(a) * 0.165, math.sin(a) * 0.125, rnd.uniform(0.0105, 0.0135)
        h = rnd.uniform(0.078, 0.1)
        lean = (rnd.uniform(-0.006, 0.006), rnd.uniform(-0.006, 0.006))
        m.add(tube('log', [(x, y, -0.01), (x + lean[0], y + lean[1], h), (x + lean[0], y + lean[1], h + 0.022)], [r, r * 0.95, 0.0012], 7),
              lambda p, n, s, i, h=h: mix(tarred(p, n, s, i), rgb('#c79b68') * (0.5 + 0.6 * s), (p.z - h - 0.001) * 80), smooth=40)
    for z in (0.034, 0.066):  # the rope round them
        m.add(tube('rope', [(math.cos(a) * 0.178, math.sin(a) * 0.138, z + 0.003 * math.sin(a * 5)) for a in (-math.pi / 2 + 0.55 + (TAU - 1.1) * k / 40 for k in range(41))], [0.0032] * 41, 5), flat(rgb('#c9aa72')))
    # the lookout: four legs, a floor, a rail, a roof
    tx, ty, top = 0.07, 0.045, 0.2
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(tube('leg', [(tx + sx * 0.046, ty + sy * 0.046, -0.01), (tx + sx * 0.034, ty + sy * 0.034, top + 0.075)], [0.0068, 0.0058], 6), tarred, smooth=False)
        m.add(tube('brace', [(tx + sx * 0.044, ty - 0.044, 0.03), (tx + sx * 0.036, ty + 0.036, top - 0.03)], [0.004, 0.004], 5), tarred, smooth=False)
        m.add(tube('brace', [(tx - 0.044, ty + sx * 0.044, 0.09), (tx + 0.036, ty + sx * 0.036, top - 0.01)], [0.004, 0.004], 5), tarred, smooth=False)
    for k in range(6):
        block(m, (tx - 0.0425 + k * 0.017, ty, top), (0.0155, 0.1, 0.007), timber)
    for sx, sy, w, d in ((0, -1, 0.096, 0.005), (0, 1, 0.096, 0.005), (-1, 0, 0.005, 0.096), (1, 0, 0.005, 0.096)):
        for z in (0.017, 0.031):
            block(m, (tx + sx * 0.044, ty + sy * 0.044, top + z), (w, d, 0.0075), timber)
    roof = [(tx + sx * 0.062, ty + sy * 0.062, top + 0.07) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    o = obj('roof', roof + [(tx, ty, top + 0.122)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)])
    apply(o, 'SUBSURF', levels=3, subdivision_type='SIMPLE')
    m.add(o, lambda p, n, s, i: straw(p, n, s, i) * 0.72, smooth=False)
    m.add(tube('pole', [(tx, ty, top + 0.1), (tx, ty, top + 0.225)], [0.0045, 0.003], 6), timber, smooth=False)
    banner(m, tx, ty, top + 0.222, 0.15, 0.092, 0.35)
    # the lean-to
    for sx in (-1, 1):
        block(m, (-0.075 + sx * 0.048, -0.012, 0.03), (0.008, 0.008, 0.07), timber)
        block(m, (-0.075 + sx * 0.048, 0.062, 0.042), (0.008, 0.008, 0.095), timber)
    for k in range(7):
        block(m, (-0.129 + k * 0.018, 0.024, 0.082 + rnd.uniform(-0.0015, 0.0015)), (0.0168, 0.115, 0.006), timber, tilt=(0, 0.33))
    for x, y in ((-0.1, 0.03), (-0.058, 0.036), (0.02, -0.05)):  # barrels of rum
        m.add(rings('barrel', [ring(x, y, r, z, 11) for z, r in ((0, 0.0125), (0.012, 0.0165), (0.024, 0.0165), (0.036, 0.0125))], True, True),
              lambda p, n, s, i: iron(p, n, s, i) if abs(p.z - 0.012) < 0.003 or abs(p.z - 0.024) < 0.003 else timber(p, n, s, i), smooth=40)
    return m


def cannon():
    m = Model('cannon')
    black = lambda p, n, s, i: mix(rgb('#101216'), rgb('#6d747e'), s * 0.55 + n.z * 0.35)
    m.add(tube('barrel', [(0, 0.052, 0.034), (0, 0.045, 0.035), (0, 0.02, 0.0365), (0, -0.045, 0.043), (0, -0.05, 0.0435), (0, -0.058, 0.044)], [0.006, 0.0155, 0.0145, 0.0105, 0.0135, 0.013], 12), black, smooth=50)
    m.add(tube('mouth', [(0, -0.0575, 0.044), (0, -0.0588, 0.0441)], [0.0082, 0.0082], 10), flat(rgb('#050506')), smooth=False)
    m.add(tube('knob', [(0, 0.05, 0.034), (0, 0.06, 0.0335), (0, 0.066, 0.033)], [0.003, 0.006, 0.002], 8), black)
    for sx in (-1, 1):
        block(m, (sx * 0.018, 0.012, 0.022), (0.007, 0.082, 0.02), timber, tilt=(0, -0.06))
        for y in (-0.018, 0.042):
            m.add(tube('wheel', [(sx * 0.023, y, 0.0115), (sx * 0.0315, y, 0.0115)], [0.0125, 0.0125], 12), timber, smooth=30)
    block(m, (0, 0.012, 0.0165), (0.034, 0.07, 0.007), timber)
    import bpy
    for x, y, z in ((0.056, 0.01, 0.0085), (0.056, 0.028, 0.0085), (0.0725, 0.019, 0.0085), (0.0615, 0.019, 0.022)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.0092, location=(x, y, z))
        bpy.ops.object.transform_apply(location=True)
        m.add(bpy.context.object, black)
    return m


def treasure():
    """An open chest spilling gold."""
    rnd = random.Random(7)
    m = Model('treasure')
    w, d, h = 0.052, 0.034, 0.03
    red = lambda p, n, s, i: mix(rgb('#3d1a0e'), rgb('#a8542a'), s * 0.8 + noise.noise(p * 70) * 0.5)
    block(m, (0, 0, h / 2), (w * 2, d * 2, h), red)
    lid = [[(x, d + 0.004 + math.cos(a) * 0.03 * 0.9 - 0.012, h + 0.006 + 0.026 + math.sin(a) * 0.03) for a in (math.pi * 0.62 + math.pi * k / 7 for k in range(8))] for x in (-w, w)]
    o = obj('lid', lid[0] + lid[1], [(k, k + 1, k + 9, k + 8) for k in range(7)])
    apply(o, 'SOLIDIFY', thickness=0.006, offset=0)
    m.add(o, red, smooth=40)
    for x in (-w * 0.72, w * 0.72):
        block(m, (x, -d - 0.001, h / 2), (0.009, 0.004, h + 0.002), lambda p, n, s, i: golden(p, n, s, i) * 0.8)
    block(m, (0, -d - 0.002, h * 0.72), (0.014, 0.005, 0.014), golden)
    for k in range(34):
        a, r = k * 2.4, math.sqrt(k / 34)
        nugget(m, rnd, (math.cos(a) * r * w * 0.8, math.sin(a) * r * d * 0.75, h + 0.011 * (1 - r)), rnd.uniform(0.0065, 0.009))
    for k in range(9):
        a = -math.pi / 2 + rnd.uniform(-1.0, 1.0)
        q = rnd.uniform(0.012, 0.035)
        nugget(m, rnd, (math.cos(a) * (w * 0.7 + q), -d - q * 0.8, 0.003), rnd.uniform(0.004, 0.006))
    for x, y, c in ((-0.03, -0.012, '#d3263c'), (0.022, 0.006, '#1f9a63'), (0.0, -0.02, '#2f6fd0')):
        nugget(m, rnd, (x, y, h + 0.014), 0.006)
        m.parts[-1] = (m.parts[-1][0], lambda p, n, s, i, c=rgb(c): c * (0.6 + n.z * 0.9), False, 0.0)
    return m


def wreck():
    """The ribs and keel of a burned ship, half sunk in the sand, along x."""
    rnd = random.Random(5)
    m = Model('wreck')
    char = lambda p, n, s, i: mix(tarred(p, n, s, i), rgb('#98846c') * (0.4 + 0.7 * s), 0.35 + noise.noise(p * 30) * 0.8)
    m.add(tube('keel', [(-0.15, 0, 0.055), (-0.135, 0, 0.018), (-0.1, 0, 0.004), (0, 0, 0.0), (0.12, 0, 0.003)], [0.006, 0.0085, 0.009, 0.009, 0.007], 6), char, smooth=False)
    m.add(tube('stem', [(-0.148, 0, 0.05), (-0.166, 0, 0.094), (-0.17, 0, 0.13)], [0.0065, 0.0058, 0.004], 6), char, smooth=False)
    for k in range(8):
        x = -0.11 + k * 0.031
        wide = 0.052 * math.sin(math.pi * (0.22 + 0.62 * k / 7))
        for sy in (-1, 1):
            tall = rnd.uniform(0.6, 1.0) * (0.45 if k in (4, 6) and sy > 0 else 1)
            pts = [(x, 0, 0.004), (x, sy * wide * 0.7, 0.012), (x, sy * wide * 1.1, 0.036), (x + 0.002, sy * wide * 1.15, 0.036 + 0.05 * tall)]
            m.add(tube('rib', pts, [0.0058, 0.0056, 0.0048, 0.0036], 5), char, smooth=False)
    for z, a, b in ((0.026, 0, 6), (0.041, 0, 4), (0.055, 0, 3)):  # a few planks still on
        for k in range(a, b):
            x = -0.11 + k * 0.031 + 0.0155
            wide = 0.052 * math.sin(math.pi * (0.22 + 0.62 * (k + 0.5) / 7))
            block(m, (x, -wide * 1.12 - 0.003, z + 0.004), (0.034, 0.0045, 0.0125), char, tilt=(rnd.uniform(-0.04, 0.04), 0))
    m.add(tube('mast', [(0.05, 0.075, 0.004), (-0.03, 0.03, 0.05), (-0.075, 0.006, 0.078)], [0.0078, 0.0068, 0.0058], 7), char, smooth=False)
    return m


def round_hut():
    """A villager's round house: painted mud walls, a door, a shaggy cone of thatch."""
    rnd = random.Random(4)
    m = Model('roundHut')
    R, H = 0.078, 0.07
    zig = rgb('#fbeed2')

    def wall(p, n, s, i):
        a = math.atan2(p.y, p.x)
        c = mix(MUD * 0.7, MUD_LIT, s * 0.95 + noise.noise(p * 35) * 0.3)
        tooth = 0.043 + 0.008 * abs(((a * 11 / math.pi) % 2) - 1)
        if abs(p.z - tooth) < 0.0045:
            c = zig * (0.5 + 0.55 * s)
        elif p.z < 0.016:
            c = mix(c, rgb('#7d2f1c'), 0.75)
        return c
    n = 60
    m.add(rings('wall', [ring(0, 0, R * k, z, n) for z, k in [(-0.005, 1.02)] + [(H * j / 12, 1.02 - 0.05 * j / 12) for j in range(13)]], False, True), wall, smooth=50)
    # thatch: overlapping skirts, each hem ragged
    for r0, r1, z0, z1 in ((0.112, 0.06, 0.056, 0.108), (0.083, 0.032, 0.088, 0.138), (0.052, 0.004, 0.12, 0.172)):
        k = 40
        hem = [(math.cos(TAU * i / k) * r0 * (1 + rnd.uniform(-0.035, 0.035)), math.sin(TAU * i / k) * r0 * (1 + rnd.uniform(-0.035, 0.035)), z0 + rnd.uniform(-0.005, 0.004)) for i in range(k)]
        under = [(x * 0.86, y * 0.86, z + 0.008) for x, y, z in hem]
        mid = [(math.cos(TAU * i / k) * (r0 + r1) / 2 * 1.03, math.sin(TAU * i / k) * (r0 + r1) / 2 * 1.03, (z0 + z1) / 2 + rnd.uniform(-0.002, 0.002)) for i in range(k)]
        top = ring(0, 0, r1, z1, k)
        m.add(rings('thatch', [under, hem, mid, top], False, True), lambda p, q, s, i: straw(p, q, s, i) * (0.78 + 0.3 * noise.noise(Vector((math.atan2(p.y, p.x) * 14, p.z * 8, 1)))), smooth=30)
    m.add(tube('knot', [(0, 0, 0.165), (0, 0, 0.176), (0, 0, 0.19)], [0.008, 0.0095, 0.002], 8), flat(rgb('#c9472a')))
    # the door, toward -y, with a cloth over it
    for sx in (-1, 1):
        block(m, (sx * 0.021, -R * 1.0, 0.024), (0.007, 0.012, 0.055), timber)
    block(m, (0, -R * 1.0, 0.053), (0.054, 0.014, 0.007), timber)
    block(m, (0, -R * 0.985, 0.022), (0.036, 0.008, 0.052), flat(rgb('#1d1008')))
    block(m, (0.0085, -R * 1.035, 0.026), (0.019, 0.004, 0.048), lambda p, n, s, i: (rgb('#1d8a86') if int(p.z * 160) % 3 else rgb('#f2d9a0')) * (0.5 + 0.6 * s))
    return m


def heap(m, x, y, r, c, z=0.0, rnd=random.Random(3)):
    """A shallow basket with a cone of ground spice."""
    m.add(rings('basket', [ring(x, y, r * 0.8, z, 12), ring(x, y, r * 1.02, z + r * 0.42, 12), ring(x, y, r * 1.12, z + r * 0.62, 12), ring(x, y, r * 0.96, z + r * 0.6, 12)], True, True),
          lambda p, n, s, i: straw(p, n, s, i) * (0.7 if int(p.z * 420) % 2 else 0.92), smooth=30)
    m.add(rings('spice', [ring(x, y, r * 0.98, z + r * 0.55, 12, 0.1, x), ring(x, y, r * 0.6, z + r * 0.98, 12, 0.14, y), ring(x, y, r * 0.12, z + r * 1.38, 12)], False, True),
          lambda p, n, s, i: c * (0.62 + 0.5 * s + noise.noise(p * 260) * 0.22), smooth=60)


def stall():
    """The market: a striped awning over a table of spices, more in baskets before it."""
    m = Model('spiceStall')
    w, d = 0.095, 0.05
    for sx in (-1, 1):
        m.add(tube('post', [(sx * w, d, -0.008), (sx * w, d, 0.14)], [0.0048, 0.0042], 6), timber, smooth=False)
        m.add(tube('post', [(sx * w, -d, -0.008), (sx * w, -d, 0.112)], [0.0048, 0.0042], 6), timber, smooth=False)
    nx, ny = 25, 9
    verts, faces = [], []
    for i in range(nx):
        for j in range(ny):
            u, v = i / (nx - 1), j / (ny - 1)
            sag = 0.012 * math.sin(math.pi * v) * (0.6 + 0.4 * math.sin(math.pi * u)) + 0.0015 * math.sin(u * 40)
            y, z = d + 0.012 - (2 * d + 0.03) * v, 0.142 - 0.03 * v - sag
            verts.append(((u - 0.5) * 2 * (w + 0.012), y, z))
        x = verts[-1][0]
        verts.append((x, verts[-1][1] - 0.003, verts[-1][2] - (0.017 if (i // 2) % 2 else 0.011)))
    ny += 1
    faces = [(i * ny + j, i * ny + j + 1, (i + 1) * ny + j + 1, (i + 1) * ny + j) for i in range(nx - 1) for j in range(ny - 1)]
    o = obj('awning', verts, faces)
    apply(o, 'SOLIDIFY', thickness=0.0026, offset=-1)
    m.add(o, lambda p, n, s, i: (rgb('#d8432b') if int((p.x + 0.2) / 0.0268) % 2 else rgb('#fff1d2')) * (0.55 + 0.55 * s), smooth=40)
    for k in range(3):
        block(m, (0, -0.018 + k * 0.019, 0.045), (w * 1.9, 0.0178, 0.006), timber)
    for sx in (-1, 1):
        for y in (-0.018, 0.02):
            block(m, (sx * w * 0.86, y, 0.02), (0.008, 0.008, 0.05), timber)
    block(m, (0, -0.0285, 0.034), (w * 1.86, 0.003, 0.026), lambda p, n, s, i: (rgb('#1d8a86') if int((p.x + 0.2) * 90) % 3 else rgb('#f3c64a')) * (0.55 + 0.5 * s))
    for k in range(5):
        heap(m, -0.068 + k * 0.034, 0.0, 0.0145, SPICES[k], 0.048)
    for k, (x, y, r) in enumerate(((-0.07, -0.088, 0.024), (-0.014, -0.1, 0.02), (0.045, -0.086, 0.025))):
        heap(m, x, y, r, SPICES[(k * 2 + 1) % 5])
    return m


def baskets():
    """Baskets and a tied sack of spice, set down by a path."""
    m = Model('spiceBaskets')
    heap(m, 0, 0, 0.026, SPICES[1])
    heap(m, 0.055, 0.016, 0.021, SPICES[0])
    heap(m, 0.026, -0.044, 0.018, SPICES[4])
    sack = rgb('#d8bd8a')
    m.add(rings('sack', [ring(-0.034, 0.042, r, z, 12, 0.12, 3) for z, r in ((0, 0.019), (0.012, 0.025), (0.03, 0.021), (0.041, 0.0085), (0.045, 0.0075), (0.056, 0.0135))], True, True),
          lambda p, n, s, i: rgb('#a8472a') * (0.5 + 0.5 * s) if 0.04 < p.z < 0.047 else sack * (0.45 + 0.65 * s + noise.noise(p * 90) * 0.12), smooth=50)
    return m


def totem():
    """A carved, painted post at the village's edge."""
    m = Model('totem')
    n, tones = 12, [rgb(c) for c in ('#c9472a', '#f3c64a', '#1d8a86', '#fbeed2')]
    prof = [(-0.008, 0.013), (0.02, 0.0145), (0.024, 0.0105), (0.03, 0.0105), (0.036, 0.0165), (0.062, 0.0165), (0.068, 0.0105), (0.074, 0.0105), (0.08, 0.018), (0.112, 0.0165), (0.118, 0.0105), (0.124, 0.0125), (0.136, 0.003)]
    m.add(rings('post', [ring(0, 0, r, z, n) for z, r in prof], True, True), lambda p, q, s, i: tones[int((p.z + 0.01) / 0.022) % 4] * (0.45 + 0.65 * s), smooth=35)
    for sx in (-1, 1):
        block(m, (sx * 0.0068, -0.0165, 0.1), (0.0065, 0.004, 0.0065), flat(rgb('#14110e')))
        o = obj('wing', [(sx * 0.014, 0, 0.088), (sx * 0.056, 0, 0.106), (sx * 0.05, 0, 0.092), (sx * 0.052, 0, 0.08), (sx * 0.014, 0, 0.074)], [(0, 1, 2, 3, 4) if sx < 0 else (4, 3, 2, 1, 0)])
        apply(o, 'SOLIDIFY', thickness=0.006, offset=0)
        m.add(o, lambda p, q, s, i: tones[int(abs(p.x) * 90) % 4] * (0.5 + 0.6 * s), smooth=False)
    block(m, (0, -0.018, 0.0885), (0.014, 0.005, 0.0035), flat(rgb('#14110e')))
    return m


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/voyage.js')
    pack([stockade(), cannon(), treasure(), wreck(), round_hut(), stall(), baskets(), totem()],
         out, '// Made by tools/settlers/scenery/voyage.py (Blender). Change that and run it again rather than editing this.\n')
