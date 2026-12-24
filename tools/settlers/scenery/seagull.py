"""Settlers scenery — the seagull, made in Blender: its body and a wing, which bends at
the wrist as it beats (js/view/sealife.js flies them).

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/settlers/scenery/seagull.py

writes web/games/settlers/js/view/models/seagull.js
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fields import flat  # noqa: E402
from kit import Model, mix, obj, pack, reset, rgb, rings, tube  # noqa: E402

TAU = math.pi * 2
WHITE, SHADE, GREY, DARK, BLACK = rgb('#ffffff'), rgb('#b9c6d4'), rgb('#66788c'), rgb('#4a5a6c'), rgb('#20242c')
BILL, RED, FOOT = rgb('#f7b32b'), rgb('#e0442a'), rgb('#f0a070')


def body():
    """Flying toward -y: plump breast, round head, tail spread behind, feet tucked up."""
    m = Model('gullBody')
    n, loops = 14, []
    # y along it, half width, half height, how high its middle rides
    for y, w, h, z in ((0.088, 0.004, 0.003, 0.004), (0.07, 0.012, 0.009, 0.003), (0.045, 0.021, 0.018, 0.0), (0.015, 0.028, 0.026, -0.002), (-0.015, 0.0295, 0.028, -0.002),
                       (-0.04, 0.025, 0.025, 0.001), (-0.058, 0.0185, 0.02, 0.006), (-0.071, 0.018, 0.0195, 0.0095), (-0.084, 0.0165, 0.0175, 0.0105), (-0.095, 0.011, 0.0115, 0.009), (-0.1, 0.004, 0.004, 0.0075)):
        loops.append([(math.cos(TAU * i / n) * w, y, z + math.sin(TAU * i / n) * h) for i in range(n)])

    def paint(p, q, s, i):
        c = mix(SHADE, WHITE, 0.25 + s * 0.7 + q.z * 0.35)
        back = min(1.0, max(0.0, (q.z - 0.35) * 3)) * min(1.0, max(0.0, (p.y + 0.047) * 60)) * min(1.0, max(0.0, (0.052 - p.y) * 60))
        return mix(c, GREY * (0.8 + 0.25 * s), back)                                  # the grey mantle between the wings
    m.add(rings('body', loops, True, True), paint, smooth=60)
    # the tail: a fan of feathers
    for k in range(7):
        a = (k - 3) * 0.13
        d, side = (math.sin(a), math.cos(a)), (math.cos(a), -math.sin(a))
        z = 0.004 + abs(k - 3) * -0.0009
        pts = [(d[0] * r + side[0] * w, 0.05 + d[1] * r + side[1] * w, z - r * 0.03) for r, w in ((0.0, -0.004), (0.07, -0.0075), (0.082, -0.004), (0.083, 0.003), (0.07, 0.0075), (0.0, 0.004))]
        for flip in (1, -1):
            m.add(obj('feather', [(x, y, zz + 0.0006 * flip) for x, y, zz in pts], [tuple(range(6))[::-flip]]), lambda p, q, s, i: mix(SHADE, WHITE, 0.6 + 0.4 * s) * (0.9 if i in (0, 1, 2) else 1.0), smooth=False)
    # the bill, hooked, with its red spot
    m.add(tube('bill', [(0, -0.094, 0.0085), (0, -0.108, 0.0075), (0, -0.12, 0.0062), (0, -0.1265, 0.0025)], [0.0062, 0.0046, 0.0036, 0.0008], 8), lambda p, q, s, i: (RED if p.y < -0.112 and p.z < 0.0045 else BILL) * (0.75 + 0.3 * s))
    for sx in (-1, 1):
        m.add(tube('eye', [(sx * 0.0145, -0.0845, 0.0155), (sx * 0.0172, -0.0855, 0.0162)], [0.0032, 0.002], 7), flat(BLACK * 1.0))
        m.add(tube('leg', [(sx * 0.009, 0.03, -0.0205), (sx * 0.01, 0.062, -0.0125)], [0.002, 0.0017], 5), flat(FOOT))
        web = [(sx * 0.01, 0.058, -0.0135), (sx * 0.004, 0.083, -0.0098), (sx * 0.011, 0.087, -0.0098), (sx * 0.018, 0.082, -0.0098)]
        for flip in (1, -1):
            m.add(obj('foot', [(x, y, z + 0.0005 * flip) for x, y, z in web], [(0, 1, 2, 3)[::flip]]), flat(FOOT), smooth=False)
    return m


def wing(name, sections):
    """Out along +x. sections: (x, leading edge y, trailing edge y, height, thickness)."""
    m = Model(name)
    around = [(0, 0), (0.12, -0.4), (0.32, -0.34), (0.62, -0.2), (0.88, -0.1), (1, 0), (0.88, 0.22), (0.62, 0.62), (0.32, 1), (0.12, 0.8)]  # from the leading edge back underneath, and home over the top
    loops = []
    for x, a, b, z, t in sections:
        c = b - a
        loops.append([(x, a + c * u, z + t * v - c * 0.1 * u * u) for u, v in around])
    first, last = sections[0][0], sections[-1][0]

    def paint(p, q, s, i):
        u = around[i % 10][0]
        along = (p.x - first) / (last - first)
        light = 0.74 + 0.3 * s
        black = min(1.0, max(0.0, (along - 0.72 - 0.12 * u) * 18))                      # black tips with white mirrors
        if black > 0:
            under = WHITE if 1 <= i % 10 <= 4 else mix(GREY, DARK, 0.3)
            return (WHITE if 0.91 < along < 0.965 and 0.2 < u < 0.7 else mix(under, BLACK * 1.3, black)) * light
        if 1 <= i % 10 <= 4:                                                                 # white underneath
            return mix(SHADE, WHITE, 0.55 + 0.4 * u) * light
        c = mix(GREY, DARK, 0.25 + 0.35 * math.sin(p.x * 330) * u)
        return mix(c, WHITE, max(0.0, (u - 0.8) * 5) + (0.75 if u == 0 else 0)) * light  # a pale edge before and behind
    m.add(rings('wing', loops, True, True), paint, smooth=50)
    return m


def scallop(x, wave):
    return 0.0022 * abs(math.sin(x * wave))


if __name__ == '__main__':
    reset()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/settlers/js/view/models/seagull.js')
    sections = []
    for k in range(10):  # shoulder to wrist, sweeping forward
        t = k / 10
        x = 0.125 * t
        sections.append((x, -0.036 - 0.026 * math.sin(t * 1.5), 0.03 - 0.02 * t + scallop(x, 170), 0.004, 0.0085 - 0.0035 * t))
    for k in range(25):  # wrist to tip, sweeping back to a point
        t = k / 24
        x = 0.185 * t
        lead = -0.0619 + 0.004 * t + 0.088 * t ** 2.1
        sections.append((x + 0.125, lead, lead + (0.072 * (1 - t) ** 0.72 + 0.004) + scallop(x + 0.125, 170) * (1 - t), 0.004, 0.005 * (1 - t) + 0.0012))
    pack([body(), wing('gullWing', sections)], out,
         '// Made by tools/settlers/scenery/seagull.py (Blender). Change that and run it again rather than editing this.\n')
