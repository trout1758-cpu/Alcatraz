"""Settlers cards: the scenes themselves, one function to a card. The game crops the wide
ones to between 1.3 and 1.9 times as wide as high, so what matters stays off the edges; the
tall ones (resources and commodities) have a number and a name laid over their lower third.
"""
from props import *

SCENES = {}
WIDE, TALL = (960, 672), (480, 672)


def card(name, size=WIDE):
    def keep(f):
        SCENES[name] = (f, size)
        return f
    return keep


def day(light=0.75, sun_from=(-5, -6, 7), power=3.6, top='#2f8fd8', low='#d5f0f7'):
    sky(top, low, light, '#9fd8f0', fill='#c9e4f5')
    sun(sun_from, power)


def room(light=0.25, color='#8f7fa8'):
    sky('#1a1420', '#1a1420', light * 2.2, fill=color)


def on(h, x, y, sink=0.05):
    return (x, y, h(x, y) - sink)


# ---- development cards ------------------------------------------------------------------------
@card('knight')
def _knight():
    sky('#a8405a', '#ffe08a', 0.7, '#ff9a4a', fill='#ffc9a0')
    sun((6, 5, 4), 4, '#ffb066', 3)
    sun((-5, -7, 5), 3, '#ffe6c8', 12)
    h = hills(0.5, 0.1, 4, 7)
    land(earth('#5f7a2a', '#8f9438', '#c0a848'), h)
    scatter(['pineTall', 'pineWide'], 26, (-14, 14, 9, 22), 3, (0.7, 1.0), ground=h, apart=1.0, avoid=lambda x, y: -7.5 < x < 3)
    tower(on(h, -4.7, 11, 0.4), 1.0, 3.7)
    tower(on(h, -7.2, 12, 0.4), 1.0, 3.0, cap=RED)
    blocks(2.6, 2.4, on(h, -5.9, 11.6, 0.5))
    scatter(['grassTuft', 'daisies'], 50, (-5, 5, 0, 5), 2, (0.9, 1.5), ground=h)
    ball(3.0, glow('#ffdf80', 1.6), (1.7, 40, 6.6))
    knight(RED, (0.1, 0.4, 0), 10, 1.0)
    camera((0.2, -7.6, 1.8), (0.1, 0, 1.72), 54, (0, 0, 2), 0.1)


@card('roadBuilding')
def _road():
    day()
    h = hills(0.6, 0.1, 9, 8)
    land(earth(*MEADOW), h)
    for x, y, s in ((-9, 30, 2.6), (1, 34, 3.0), (11, 31, 2.4)):
        model('peakTall' if x else 'peakTwin', (x, y, 0), x * 40, s)
    cloud((-7, 26, 9.5), 1.0, 1)
    cloud((8, 26, 10.5), 0.8, 2)
    mid = lambda t: 1.9 * math.sin(t * 2.7) * (1 - t * 0.45)
    rnd = random.Random(4)
    path = lambda u, v: ((mid(v) + (u - 0.5) * 1.75, -3 + 14 * v, h(mid(v), -3 + 14 * v) + 0.03 + 0.05 * math.sin(math.pi * u)))
    sheet(path, earth(*SAND, 2.0), 20, 90)
    for i in range(23):  # split logs laid across, as far as the work has got
        t = 0.2 + i * 0.017
        x, y = mid(t), -3 + 14 * t
        dx = (mid(t + 0.01) - mid(t - 0.01)) / 0.02 / 14
        box(1.75, 0.2, 0.1, wood(shade_hex(PINE, rnd.uniform(0.8, 1.1)), 'x', 0.75), (x, y, h(x, y) + 0.06), 0.03, turn=-math.degrees(math.atan(dx)) + rnd.uniform(-3, 3))
    house(on(h, -1.6, 11.8), 25, 0.85)
    house(on(h, 1.7, 12.8), -20, 0.9, roof='#2f6fb0')
    model('windmill', on(h, 4.6, 14), 0, 1.0)
    model('sails', tuple(V(on(h, 4.6, 14)) + V((0, -0.62, 2.42))), 0, 1.0)
    scatter(['leafyRound', 'leafyTwin', 'pineTall'], 26, (-13, 13, 6, 18), 8, (0.65, 0.95), ground=h, apart=1.1, avoid=lambda x, y: abs(x - 0.5) < 4.2)
    scatter(['grassTuft', 'daisies'], 60, (-6, 6, -2.4, 7), 3, (0.9, 1.5), ground=h, avoid=lambda x, y: abs(x - mid((y + 3) / 14)) < 1.2)
    for x, y, z, t in ((-2.6, 0.4, 0, 28), (-2.5, 0.0, 0, 26), (-2.55, 0.2, 0.34, 32)):
        beam((x, y - .3, z), 2.2, 0.32, t)
    figure('#c9702c', (2.75, 0.9, 0), -28, 0.9, hands=((-0.55, -0.45, 1.15), (0.6, -0.5, 1.2)), hair='#4a2c18')
    k = group((2.35, 0.25, 1.0), -28, 0.9, (0, -35))
    cyl(0.05, 1.5, wood(OAK), (0, 0, -0.4), into=k)
    box(0.62, 0.3, 0.3, metal(), (0, 0, 1.0), 0.04, into=k)
    camera((0.2, -7.4, 3.6), (0.05, 2.6, 1.05), 46, (0, 1, 1), 0.05)


@card('yearOfPlenty')
def _plenty():
    sky('#f0a03c', '#fff0b8', 0.8, '#ffd070', fill='#ffe6bd')
    sun((-5, -6, 7), 3.6)
    sun((5, 6, 4), 2.5, '#ffc070')
    h = hills(0.4, 0.1, 2, 9)
    land(earth(*WHEATLAND), h)
    ball(3.4, glow('#fff0b0', 1.5), (0, 42, 6.4))
    for i in range(420):
        r = random.Random(i)
        x, y = r.uniform(-11, 11), r.uniform(3.2, 13)
        model('wheat', on(h, x, y), r.uniform(0, 360), r.uniform(1.0, 1.4), r.uniform(0.95, 1.3))
    crate((0, 0, 0), 3.6, 1.7, 1.25, open_=True, color='#b97c40')
    for i in range(13):  # a sheaf of grain
        wheat_ear((-1.15 + 0.13 * (i % 5), 0.25 + 0.12 * (i // 5), 0.6), 1.25 + 0.12 * (i % 3), tilt=(-6 + 4 * (i // 5), -26 + 4.6 * i), s=1.0)
    for x, y, z, r in ((-0.35, -0.2, 1.3, 0.42), (0.18, -0.35, 1.32, 0.36), (-0.1, 0.1, 1.65, 0.42), (0.3, 0.1, 1.5, 0.36), (-0.62, -0.42, 1.22, 0.28)):
        for j in range(8):
            q = random.Random(j + x * 9)
            ball(r * 0.55, plain('#fbf5e6', 1, 0.6, 9, 0.04), (x + q.uniform(-.7, .7) * r, y + q.uniform(-.7, .7) * r, z + q.uniform(-.4, .7) * r))
    rock((1.1, 0.25, 1.55), 0.62, 5)
    rock((1.5, -0.3, 1.25), 0.36, 6)
    for x, y, z in ((0.9, -0.15, 1.9), (1.32, -0.6, 1.36), (1.32, 0, 2.0)):
        nugget((x, y, z), 0.11, int(x * 50))
    for x, z in ((0.5, 1.3), (0.5, 1.53), (0.62, 1.76)):
        brick((x, -0.45, z - 0.1), 6 + z * 9, seed=int(z * 10))
    for i, (x, y) in enumerate(((2.35, -0.1), (2.5, 0.35), (2.42, 0.1))):
        log((x, y, 0.2 + 0.36 * (i == 2)), 1.5, 0.21, 62)
    for x, y, r in ((-2.4, -0.5, 0.42), (-2.05, -1.05, 0.28)):  # pumpkins
        for k in range(9):
            a = 2 * math.pi * k / 9
            ball(r * 0.62, plain('#e8791f', 0.5, 0.1), (x + r * 0.5 * math.cos(a), y + r * 0.5 * math.sin(a), r * 0.72), (1, 1, 1.15))
        tube([(x, y, r * 1.2), (x + 0.03, y, r * 1.55), (x + 0.12, y, r * 1.75)], 0.05, plain('#5d7a2c'))
    for x, y in ((-1.4, -1.3), (-1.05, -1.15), (1.3, -1.25)):
        ball(0.19, plain('#c92a22', 0.25, coat=0.6), (x, y, 0.17))
        tube([(x, y, 0.33), (x + 0.03, y, 0.45)], 0.018, plain('#5b3a1c'))
    camera((0.1, -8.2, 2.7), (0.1, 0, 1.28), 52, (0, -0.5, 1.3), 0.12)


@card('monopoly')
def _monopoly():
    room(0.35)
    wall(4.6, '#6a4db0', 'plaster')
    table((0, 0.6, 0), 14, 6, '#7a4c28')
    curtain(-7.5, -3.0, 6.4, -0.6, 3.6, '#c4304c', 4)
    curtain(3.0, 7.5, 6.4, -0.6, 3.6, '#c4304c', 4)
    for x, y in ((-2.1, 1.3), (-0.72, 1.45), (0.72, 1.45), (2.1, 1.3)):
        sack((x, y, 0), 1.2, x * 40)
    for x in (-1.4, 0, 1.4):
        sack((x, 0.25, 0), 1.15, x * 25 + 5)
    for x in (-0.75, 0.75):
        sack((x, 1.0, 1.2), 1.1, x * 40)
    k = plain('#5a2a86', 0.9, 0.4)
    ball(0.72, k, (0, 0.85, 2.2), (1.25, 1, 0.42))
    crown((0, 0.85, 2.42), 0.95, 0, (4, 0))
    heap((-2.75, -0.6, 0), 0.75, 0.4, 70, 1)
    heap((2.75, -0.6, 0), 0.75, 0.4, 70, 2)
    for i in range(12):
        r = random.Random(i)
        coin((r.uniform(-1.9, 1.9), r.uniform(-1.5, -0.8), 0), 0.2, r.uniform(0, 90))
    lamp((-3.5, -4.5, 5.5), 1100, '#ffe2b8', 0.9)
    lamp((0, -3, 7), 1500, '#ffe6b5', 0.6, (0, 0.8, 2.4), 40)
    lamp((3.8, 2.8, 4.5), 260, '#b088ff', 0.8)
    camera((0, -8.4, 2.9), (0, 0.6, 1.75), 47, (0, 0, 1.6), 0.08)


@card('victoryPoint')
def _victory():
    sky('#1f6fbf', '#fbe6b0', 0.75, '#8fcdf0', fill='#d5e4ee')
    sun((-5, -6, 7), 3.8)
    h = hills(0.5, 0.1, 5, 9)
    land(earth(*MEADOW), h)
    cloud((-8, 26, 6.5), 1.1, 3)
    cloud((8.5, 28, 8), 1.0, 4)
    g = group((0, 4.2, 0), 0, 1.25)
    for x in (-2.15, 2.15):
        house((x, 0.1, 0), 0, 1.0, lit=False, into=g)
    box(1.9, 1.9, 3.2, plain('#f7e9cc', 0.95, 0.3, 4, 0.08), into=g)
    for x in (-0.9, 0.9):
        blocks(0.3, 3.2, (x, -0.95, 0), 0.24, '#c9bfae', into=g, course=0.32, long=0.4)
    lathe([(1.62, 0), (0.02, 1.75)], plain('#c0472f', 0.8, 0.6, 9, 0.2), (0, 0, 3.2), 4, turn=45, into=g, smooth=0)
    door((0, -0.98, 0), 0.95, 1.55, g)
    k = group((0, -1.0, 2.3), into=g)
    ball(0.42, gold(), (0, 0, 0), (1, 0.2, 1), into=k)
    ball(0.34, plain('#fdf6e2', 0.5), (0, -0.04, 0), (1, 0.2, 1), into=k)
    for a, l in ((0, 0.26), (100, 0.18)):
        tube([(0, -0.13, 0), (l * math.sin(math.radians(a)), -0.13, l * math.cos(math.radians(a)))], 0.022, plain('#2b1c10'), into=k)
    for x in (-4.1, 4.1):
        flag((x, 3.2, 0), BLUE if x < 0 else RED, 1.3 if x > 0 else 1.3, 0.75, 4.2)
    star((0, 3.2, 6.35), 0.85, metal('#ffc531', 0.22))
    sheet(lambda u, v: ((u - 0.5) * (1.4 + 1.6 * (1 - v)), -3 + 6 * v, 0.04), earth(*SAND, 2.0), 10, 20)
    scatter(['leafyRound', 'leafyTwin', 'pineTall'], 24, (-14, 14, 6.5, 16), 4, (0.75, 1.1), ground=h, apart=1.2, avoid=lambda x, y: abs(x) < 4.5 and y < 8)
    scatter(['grassTuft', 'daisies'], 60, (-6, 6, -1, 3), 3, (0.9, 1.4), avoid=lambda x, y: abs(x) < 1.6)
    model('bush', (-1.9, 2.5, 0), 0, 1.2)
    model('bush', (1.9, 2.5, 0), 90, 1.2)
    figure(RED, (-1.5, 1.3, 0), 30, 0.72, hands=((-0.6, -0.2, 1.9), (0.6, -0.2, 1.9)), hair='#3a2416')
    figure(GREEN, (1.6, 1.1, 0), -30, 0.72, SKIN[1], hands=((-0.6, -0.2, 1.9), (0.6, -0.2, 1.9)), hair='#1f1510')
    camera((0, -10.5, 2.6), (0, 3.4, 3.35), 42, (0, 3, 3), 0.03)


# ---- resources and commodities -------------------------------------------------------------------
@card('wood', TALL)
def _wood():
    day(0.8)
    land(earth(*GRASS))
    scatter(['pineTall', 'pineWide'], 24, (-7, 7, 4, 15), 5, (0.9, 1.25), apart=1.1)
    model('pineTall', (-1.15, 2.2, 0), 40, 0.95)
    model('pineWide', (1.5, 3.1, 0), 40, 1.1)
    scatter(['fern', 'grassTuft'], 22, (-2.5, 2.5, -2.6, 2), 6, (0.9, 1.4), avoid=lambda x, y: abs(x) < 1.1)
    for x, z in ((-0.6, 0.29), (0, 0.29), (0.6, 0.29), (-0.3, 0.8), (0.3, 0.8), (0, 1.31)):
        log((x, 0, z), 2.2, 0.295, 80)
    camera((0.7, -6.2, 2.4), (0.0, 0.4, 0.72), 50, (0, -0.8, 0.8), 0.05)


@card('brick', TALL)
def _brick():
    sky('#4aa3da', '#ffe3bd', 0.8, '#b9dff0', fill='#e6e2dc')
    sun((-5, -6, 7), 3.6)
    land(earth(*CLAY))
    model('hillTwin', (-1.9, 6.5, 0), 30, 1.0)
    model('hillBig', (2.4, 8, 0), 80, 1.1)
    model('kiln', (1.5, 3.4, 0), 10, 1.0)
    brickstack((0, 0.1, 0), 3, 6, 14, 1.05, 3)
    brick((-0.55, -0.95, 0), 32, seed=1)
    brick((0.62, -0.85, 0), -18, seed=2)
    scatter(['clod', 'dryBush'], 12, (-2.5, 2.5, -2, 3), 3, avoid=lambda x, y: abs(x) < 1.3)
    camera((0.3, -6.2, 2.5), (0.05, 0.4, 0.6), 57, (0, -0.4, 0.8), 0.05)


@card('wool', TALL)
def _wool():
    day(0.8)
    h = hills(0.35, 0.14, 3, 4)
    land(earth(*MEADOW), h)
    cloud((-3.4, 18, 6), 0.8, 1)
    for x, y, t, s in ((-0.12, 0.4, -38, 1.7), (-2.0, 5.2, 150, 1.0), (1.9, 6.2, 40, 1.0)):
        g = group((x, y, h(x, y)), t, s)
        model('sheep', (0, 0, 0), 0, 1, 1.15, into=g)
        model('sheepHead', SHEEP_HEAD, 0, 1, 1.1, into=g)
    for x in (-2.1, -0.7, 0.7, 2.1):
        model('railFence', (x, 3.4, 0), 0, 1.0)
    scatter(['leafyRound', 'bush'], 7, (-6, 6, 9, 14), 2, (0.8, 1.1), ground=h, apart=1.5)
    scatter(['grassTuft', 'daisies'], 34, (-2.4, 2.4, -2.4, 3), 6, (0.9, 1.3), avoid=lambda x, y: abs(x) < 1.0 and y > -0.5)
    camera((0.1, -6.2, 2.1), (0.0, 0.4, 0.62), 50, (0, -0.4, 0.9), 0.05)


SHEEP_HEAD = (0.62, 0, 0.72)


@card('grain', TALL)
def _grain():
    sky('#3f9fe0', '#fff0c0', 0.8, '#b5e0f0', fill='#e8e6da')
    sun((-5, -6, 6), 3.8, '#ffe9bd')
    land(earth(*WHEATLAND))
    for i in range(320):
        r = random.Random(i)
        x, y = r.uniform(-6, 6), r.uniform(1.6, 11)
        model('wheat', (x, y, 0), r.uniform(0, 360), r.uniform(1.0, 1.35), r.uniform(1.0, 1.35))
    model('windmill', (1.9, 11.5, 0), 0, 1.3)
    model('sails', (1.9, 10.7, 3.15), 0, 1.3)
    for i in range(26):  # the sheaf, tied in the middle
        a = i * 2.4
        q = 0.2 * math.sqrt(i / 26)
        wheat_ear((-q * math.cos(a) * 1.2, -q * math.sin(a), 0.0), 1.6 + 0.16 * (i % 3), i * 50, (8 * math.sin(a) * q * 5, 22 * math.cos(a) * q * 5), s=1.05)
    tube([(0.3 * math.cos(a), 0.3 * math.sin(a), 0.8 + 0.03 * math.sin(3 * a)) for a in (2 * math.pi * i / 30 for i in range(31))], 0.085, plain('#8c4a20', 0.9, 0.5, 12))
    camera((0.2, -6.4, 1.9), (0.0, 0.4, 1.05), 47, (0, -0.2, 1.2), 0.06)


@card('ore', TALL)
def _ore():
    day(0.8)
    land(earth(*ROCK))
    model('peakTall', (-1.6, 9, 0), 20, 1.05)
    model('peakHorn', (2.2, 10, 0), 100, 1.0)
    model('crag', (-2.2, 4.4, 0), 40, 1.0)
    model('crag', (2.3, 4.0, 0), 160, 0.9)
    rock((-0.1, 0.6, 0.72), 1.0, 11, '#7f8a99', squash=(1.05, 0.9, 1.0))
    rock((0.55, 0.2, 0.45), 0.62, 14, '#8f9aa8')
    rock((-0.6, 0.1, 0.42), 0.6, 15, '#8590a0')
    rock((0.1, 0.4, 1.5), 0.5, 16, '#97a2b0')
    rock((-0.95, -0.25, 0.28), 0.42, 5, '#8a94a1')
    rock((0.92, -0.3, 0.32), 0.45, 8, '#8a94a1')
    for x, y, z, s in ((-0.4, -0.28, 1.02, 0.2), (0.5, -0.38, 0.62, 0.24), (0.05, -0.05, 1.5, 0.2), (-0.62, -0.46, 0.5, 0.18), (0.36, 0.0, 1.22, 0.16), (0.95, -0.7, 0.42, 0.15), (-0.98, -0.66, 0.36, 0.13), (0.02, -0.32, 0.72, 0.15)):
        nugget((x, y, z), s, int(x * 90))
    scatter(['scree', 'boulder'], 14, (-2.6, 2.6, -2.4, 3), 4, (0.8, 1.2), avoid=lambda x, y: abs(x) < 1.4)
    camera((0.1, -6.2, 2.2), (0.0, 0.4, 0.6), 55, (0, -0.3, 0.9), 0.05)


@card('paper', TALL)
def _paper():
    room(0.5, '#e8d8b8')
    wall(3.4, '#8fae78', 'plaster')
    table((0, 0, 0), 9, 7, '#8a5a30', 7)
    for i in range(9):  # the ream
        r = random.Random(i)
        box(1.75, 1.15, 0.055, plain('#f6ead0' if i % 2 else '#ead9b4', 0.9), (0.1, 0.9, 0.06 * i), 0.008, turn=r.uniform(-4, 4) - 8)
    for (x, y, z, t) in ((-0.42, 0.75, 0.55, 82), (0.0, 0.8, 0.55, 78), (0.42, 0.8, 0.55, 84), (-0.2, 0.78, 0.98, 80), (0.24, 0.8, 0.98, 82), (0.03, 0.8, 1.4, 79)):
        scroll((x, y, z), 1.6, 0.22, t, ribbon=[RED, BLUE, GREEN][int(abs(x) * 10) % 3])
    k = group((1.05, 0.1, 0))
    lathe(curve([(0.2, 0), (0.25, 0.12), (0.2, 0.3), (0.12, 0.36), (0.14, 0.42)], 5), plain('#23364f', 0.15, coat=1), into=k)
    quill((1.05, 0.1, 0.3), 1.1, (0, 24))
    lamp((-2.6, -3.5, 4.5), 800, '#ffe2b5', 0.8)
    lamp((2.8, -2, 3), 120, '#bcd8ff', 0.8)
    camera((0.15, -6.0, 2.6), (0.2, 0.6, 0.62), 62, (0, 0, 0.9), 0.05)


def quill(at, s=1.0, tilt=(0, 0), turn=0, color='#fbf7ec'):
    g = group(at, turn, s, tilt)
    tube(curve([(0, 0, 0), (0.02, 0, 0.8), (0.14, 0, 1.7)], 6), [0.024 - 0.0017 * i for i in range(13)], plain('#d8c9a0'), into=g, sides=6)
    m = plain(color, 0.8, 0.3, 20, 0.05)
    for s_ in (-1, 1):
        sheet(lambda u, v, s_=s_: (0.02 + 0.13 * v * v + s_ * u * 0.2 * math.sin(math.pi * min(1, 0.1 + v * 0.95)) ** 0.6, -0.05 * u, 0.45 + 1.25 * v + 0.16 * u), m, 6, 24, into=g, thick=0.008)
    return g


@card('cloth', TALL)
def _cloth():
    room(0.5, '#f0d0d8')
    wall(3.4, '#5f9a9a', 'plaster')
    table((0, 0, 0), 9, 7, '#8a5a30', 7)
    bolt((-0.02, 0.5, 0), '#c22f58', 1.9, 0.34)
    bolt((-0.05, 1.15, 0), '#2f6fc0', 1.9, 0.34, loose=False)
    bolt((0.02, 0.8, 0.58), '#e8a92c', 1.8, 0.32, loose=False)
    k = group((1.0, -0.25, 0))
    for z in (0, 0.5):
        cyl(0.19, 0.07, wood(PINE), (0, 0, z), into=k)
    lathe(curve([(0.13, 0.07), (0.165, 0.28), (0.13, 0.5)], 5), plain('#2f9a8a', 0.7, 0.8, 30), into=k)
    lamp((-2.6, -3.5, 4.5), 800, '#ffe2c5', 0.8)
    lamp((2.8, -2, 3), 120, '#bcd8ff', 0.8)
    camera((0.1, -6.0, 2.6), (0.08, 0.6, 0.25), 62, (0, 0, 0.8), 0.05)


@card('coin', TALL)
def _coin():
    room(0.55, '#ffe6b0')
    wall(3.4, '#a3523a', 'plaster')
    table((0, 0, 0), 9, 7, '#6f4522', 7)
    heap((0, 0.9, 0), 1.4, 0.95, 130, 3, 0.25)
    for x, y, n in ((-0.75, -0.1, 9), (-0.2, -0.35, 6), (0.95, -0.05, 12)):
        coins((x, y, 0), n, 0.28, n)
    coin((0.42, -0.5, 0.33), 0.36, 0, (72, 0))
    lamp((-2.6, -3.5, 4.5), 900, '#fff0cf', 0.9)
    lamp((2.8, -2, 3), 200, '#ffd08a', 0.8)
    camera((0.1, -6.0, 2.4), (0.05, 0.6, 0.2), 60, (0, 0, 0.8), 0.05)


# ---- progress cards: Science -------------------------------------------------------------------
def die(at, color='#c8322a', pips='#fff3d8', turn=0, faces=((0, 0), (-1, 1, 1, -1)), s=0.62, into=None, top=5, front=3, side=2):
    g = group(at, turn, s, into=into)
    box(1, 1, 1, plain(color, 0.3, coat=0.5, vary=0.05), bevel=0.12, into=g)
    P = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)]}
    P[5] = P[4] + [(0, 0)]
    P[6] = P[4] + [(-1, 0), (1, 0)]
    m = plain(pips, 0.4)
    for a, b in P[top]:
        ball(0.095, m, (a * 0.25, b * 0.25, 1), (1, 1, 0.25), into=g)
    for a, b in P[front]:
        ball(0.095, m, (a * 0.25, -0.5, 0.5 + b * 0.25), (1, 0.25, 1), into=g)
    for a, b in P[side]:
        for x in (-0.5, 0.5):
            ball(0.095, m, (x, a * 0.25, 0.5 + b * 0.25), (0.25, 1, 1), into=g)
    return g


def shelf(z, y, w=11, items=(), seed=0):
    box(w, 0.7, 0.12, wood('#7a4e2c', 'x'), (0, y, z), 0.02)
    r = random.Random(seed)
    for x, kind in items:
        c = r.choice(['#c4562f', '#3f8fa3', '#d8a531', '#5a9a55', '#b8405a', '#7a5ab0'])
        at = (x, y - 0.05, z + 0.12)
        if kind == 'jar':
            lathe(curve([(0.2, 0), (0.27, 0.15), (0.27, 0.45), (0.14, 0.58), (0.15, 0.66)], 5), plain(c, 0.12, coat=1), at)
            cyl(0.12, 0.12, plain('#a9743f'), (at[0], at[1], at[2] + 0.64))
        elif kind == 'flask':
            lathe(curve([(0.05, 0), (0.3, 0.1), (0.26, 0.36), (0.08, 0.5), (0.08, 0.85)], 5), plain(c, 0.1, coat=1), at)
        else:  # books
            for i in range(5):
                hh = r.uniform(0.6, 0.85)
                box(0.14, 0.45, hh, plain(r.choice(['#8c2f3a', '#2f5a8c', '#3f7a45', '#a87a2c', '#5b3b7c']), 0.7), (x + i * 0.155 - 0.3, y, z + 0.12), 0.02)


@card('alchemist')
def _alchemist():
    room(0.35, '#6a78b0')
    wall(3.2, '#8a7cb0', 'stone')
    shelf(2.75, 2.7, 13, ((-4.2, 'jar'), (-3.4, 'flask'), (-2.6, 'jar'), (2.3, 'books'), (3.4, 'flask'), (4.2, 'jar')), 4)
    table((0, 0.6, 0), 13, 4.4, '#7a4c2a')
    f = figure(PURPLE, (-1.9, 1.6, -0.75), 24, 1.25, hands=((-0.35, -0.75, 1.25), (0.75, -0.6, 1.3)), beard='#e9e6de', belt=None)[1]
    lathe(curve([(0.78, 0.18), (0.46, 0.24), (0.36, 0.6), (0.16, 1.05), (0.02, 1.4)], 5), plain('#43298a', 0.9, 0.3), into=f, smooth=70)
    for a, z, r in ((-90, 0.52, 0.4), (-60, 0.8, 0.29), (-125, 0.75, 0.31)):
        star((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)) - 0.03, z), 0.1, gold(), turn=a + 90, into=f)
    # the flask, on its stand over a flame
    k = group((0.85, 0.35, 0), 0, 1.15)
    tube([(0.42 * math.cos(a), 0.42 * math.sin(a), 0.62) for a in (2 * math.pi * i / 30 for i in range(31))], 0.035, metal(IRON), into=k)
    for a in (30, 150, 270):
        a = math.radians(a)
        tube([(0.42 * math.cos(a), 0.42 * math.sin(a), 0.62), (0.56 * math.cos(a), 0.56 * math.sin(a), 0)], 0.035, metal(IRON), into=k)
    lathe(curve([(0.02, 0), (0.5, 0.16), (0.66, 0.55), (0.5, 0.95), (0.2, 1.18), (0.17, 1.7), (0.23, 1.76)], 6), glass('#d8f4ec', 0.02), (0, 0, 0.62), into=k, smooth=80)
    lathe(curve([(0.02, 0.05), (0.46, 0.2), (0.6, 0.52), (0.55, 0.74), (0.02, 0.76)], 6), glow('#2fd873', 0.75), (0, 0, 0.62), into=k, smooth=80)
    flame((0.85, 0.35, 0.02), 0.6, power=30)
    for i, (x, z, r) in enumerate(((0.8, 2.95, 0.12), (1.0, 3.25, 0.17), (0.78, 3.6, 0.1), (1.12, 3.75, 0.07))):
        ball(r, glow('#5cf09a', 0.9), (x, 0.35, z))
    lamp((0.85, -0.4, 1.8), 130, '#5dff9e', 0.5)
    die((2.2, -0.6, 0), turn=24, s=0.78, top=6)
    die((3.05, 0.2, 0), '#f7efdc', '#241c16', -18, s=0.78, top=5, front=4)
    lamp((-3.5, -4, 5), 1700, '#ffe2bd', 0.8)
    camera((0.35, -7.9, 2.5), (0.3, 0.5, 1.6), 44, (0.3, 0, 1.4), 0.06)


@card('crane')
def _crane():
    day()
    h = hills(0.4, 0.1, 7, 9)
    land(earth(*MEADOW), h)
    cloud((-7, 26, 8), 1.0, 1)
    cloud((6, 28, 10), 0.8, 5)
    tower((-2.5, 4, 0), 1.5, 3.2)
    blocks(3.0, 1.9, (-5.0, 4.4, 0), 0.9)
    # the crane: a mast, an arm, a treadwheel
    g = group((2.2, 3.4, 0))
    m, dk = wood('#b5773c', 'z', 0.7), wood('#8a5628', 'x', 0.7)
    box(0.34, 0.34, 6.0, m, into=g)
    for s in (-1, 1):
        tube([(s * 1.3, 0, 0), (0, 0, 2.6)], 0.1, dk, into=g)
    tube([(1.0, 0, 5.0), (-4.7, 0, 6.6)], 0.15, wood('#c98a4a', 'x', 0.7), into=g)
    tube([(0, 0, 3.6), (-2.5, 0, 5.98)], 0.11, dk, into=g)
    rope = plain('#4a3826')
    tube([(-4.65, 0, 6.6), (-4.65, 0, 5.75)], 0.03, rope, into=g)
    tube([(-4.65, 0, 6.65), (0, -0.1, 5.7), (0.6, -0.7, 1.9)], 0.03, rope, into=g)
    for s in (-1, 1):
        tube([(-4.65, 0, 5.75), (-4.65 + s * 0.5, 0, 5.35)], 0.025, rope, into=g)
    box(1.1, 0.8, 0.6, stone('#d8cbb2'), (-4.65, 0, 4.76), 0.05, into=g)
    for y in (-1.15, -0.45):
        tube([(0.6 + 1.25 * math.cos(a), y, 1.35 + 1.25 * math.sin(a)) for a in (2 * math.pi * i / 40 for i in range(41))], 0.09, dk, into=g)
        for i in range(4):
            a = math.pi * i / 4
            tube([(0.6 + 1.25 * math.cos(a), y, 1.35 + 1.25 * math.sin(a)), (0.6 - 1.25 * math.cos(a), y, 1.35 - 1.25 * math.sin(a))], 0.045, dk, into=g)
    for i in range(20):
        a = 2 * math.pi * i / 20
        box(0.3, 0.75, 0.05, wood(PINE, 'y'), (0.6 + 1.2 * math.cos(a), -0.8, 1.35 + 1.2 * math.sin(a)), 0.01, tilt=(0, -math.degrees(a) + 90), into=g)
    figure('#c9702c', (0.3, 1.0, 0), -20, 0.8, hands=((-0.55, -0.4, 1.1), (0.65, -0.3, 1.9)), hair='#4a2c18')
    figure(BLUE, (-1.75, 3.7, 3.3), 24, 0.72, SKIN[1], hands=((-0.6, -0.2, 1.95), (0.6, -0.2, 1.95)), hair='#1f1510')
    for i, (x, y, z) in enumerate(((-1.2, 0.6, 0), (-2.0, 0.5, 0), (-1.6, 0.6, 0.46))):
        box(0.75, 0.55, 0.45, stone(['#cbbfa8', '#b8ad98', '#d8cbb2'][i]), (x, y, z), 0.04, turn=i * 9 - 6)
    scatter(['leafyRound', 'pineTall'], 16, (-13, 13, 9, 17), 4, (0.7, 1.0), ground=h, apart=1.2)
    scatter(['grassTuft', 'daisies'], 36, (-5, 5, -1.5, 3), 3, (0.9, 1.4))
    camera((-0.3, -9.0, 2.7), (-0.45, 3, 3.1), 43, (0, 3, 3), 0.03)


@card('engineer')
def _engineer():
    day(0.8, low='#ffeec8')
    land(earth(*MEADOW))
    gate = lambda x, z: abs(x) < 0.75 and z < 2.1
    blocks(12, 2.9, (0, 6.5, 0), 0.8, '#cdbfa4', gap=gate, seed=3)
    box(1.7, 0.5, 2.3, plain('#3a2616'), (0, 6.75, 0), 0)
    door((0, 6.08, 0), 1.7, 2.3)
    merlons(12, (0, 6.3, 2.88), 13, 0.5, '#cdbfa4')
    for x in (-3.6, 3.6):
        tower((x, 6.2, 0), 1.15, 4.0, '#cdbfa4', cap='#2f6fb0' if x < 0 else '#2f6fb0')
    scatter(['pineTall', 'leafyRound'], 12, (-14, 14, 11, 16), 5, (0.9, 1.3), apart=1.6)
    table((0, -0.4, 0.9), 9.5, 4.1, '#8f6036', 6)
    k = group((-0.1, -0.05, 0.92), -5, 1, (0, 0))
    sheet(lambda u, v: ((u - 0.5) * 3.7, (v - 0.5) * 1.75, 0.01 + 0.17 * max(0, abs(2 * u - 1) - 0.9) * 10 * 0.6), plain('#2a68a8', 0.85, 0.1, 5, 0.07), 60, 8, into=k, thick=0.012)
    ink = glow('#dff1ff', 0.9)
    pts = lambda *p: tube([(x, y, 0.035) for x, y in p], 0.016, ink, into=k, sides=5)
    pts((-1.4, -0.6), (1.4, -0.6))
    top = [(-1.4, -0.6)]
    for i in range(8):
        x = -1.4 + 0.35 * i
        top += [(x, 0.25), (x + 0.2, 0.25), (x + 0.2, 0.08), (x + 0.35, 0.08)]
    pts(*top, (1.4, -0.6))
    pts(*[(0.35 * math.cos(math.pi * i / 12), -0.25 + 0.3 * math.sin(math.pi * i / 12)) for i in range(13)], (-0.35, -0.6))
    pts((0.35, -0.25), (0.35, -0.6))
    pts((-1.4, 0.55), (1.4, 0.55))
    for x in (-1.4, 0, 1.4):
        pts((x, 0.48), (x, 0.62))
    c = group((1.0, -0.15, 0.95), 25, 0.85)  # the compasses
    for s in (-1, 1):
        tube([(0, 0, 1.25), (s * 0.34, 0, 0.0)], [0.06, 0.02], gold(), into=c)
    ball(0.11, gold(), (0, 0, 1.28), into=c)
    figure('#2f8f7a', (2.65, 1.75, 0), -28, 1.05, hands=((-0.8, -0.75, 1.15), (0.5, -0.6, 1.1)), beard='#6b4022', hair='#6b4022')
    scroll((-2.9, 0.1, 0.92), 1.3, 0.13, 60)
    scroll((-2.6, 0.3, 0.92), 1.3, 0.13, 68, ribbon=BLUE)
    camera((0, -6.8, 3.9), (0, 1.2, 1.55), 42, (0, 0, 1), 0.05)


def gear(at, r=1.0, teeth=12, mat=None, depth=0.25, spin=0.0, into=None):
    pts = []
    for i in range(teeth * 4):
        a = 2 * math.pi * (i + 0.5) / (teeth * 4) + spin
        q = r if i % 4 in (0, 1) else r * 0.83
        pts.append((q * math.cos(a), q * math.sin(a)))
    g = group(at, into=into)
    m = mat or gold(0.35)
    # a ring with teeth, spokes and a hub
    n, inner = len(pts), 0.62 * r
    ring = [(inner * math.cos(2 * math.pi * (i + 0.5) / n + spin), inner * math.sin(2 * math.pi * (i + 0.5) / n + spin)) for i in range(n)]
    v = [(x, y, z) for y in (-depth / 2, depth / 2) for loop in (pts, ring) for x, z in loop]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (i, j, 2 * n + j, 2 * n + i), (n + i, n + j, 3 * n + j, 3 * n + i)]
    mesh(v, f, m, bevel=0.02, into=g, smooth=30)
    for i in range(3):
        a = math.pi * i / 3 + spin
        tube([(inner * 1.03 * math.cos(a), 0, inner * 1.03 * math.sin(a)), (-inner * 1.03 * math.cos(a), 0, -inner * 1.03 * math.sin(a))], depth * 0.3, m, into=g)
    cyl(r * 0.2, depth * 1.3, m, (0, depth * 0.65, 0), tilt=(90, 0), into=g)
    return g


def token(at, n, r=0.9, red=False, into=None, tilt=(0, 0), turn=0):
    """A number token, as on the island, facing the camera."""
    g = group(at, turn, 1, tilt, into)
    cyl(r, 0.16, plain('#f1e4c4', 0.6, 0.1), (0, 0.08, 0), tilt=(90, 0), into=g, bevel=0.04)
    ink = plain('#b3221c' if red else '#2a2018', 0.7)
    words(str(n), r * 1.0, ink, (0, -0.09, r * 0.12), 0.01, into=g)
    dots = 6 - abs(7 - n)
    for i in range(dots):
        ball(r * 0.06, ink, ((i - (dots - 1) / 2) * r * 0.17, -0.09, -r * 0.5), (1, 0.4, 1), into=g)
    return g


@card('inventor')
def _inventor():
    room(0.6, '#e2e6dc')
    wall(2.2, '#3f8f84', 'plaster')
    for x, z, r, n, m, s in ((-3.3, 3.5, 1.35, 14, metal('#c98a45', 0.35), 0), (-1.05, 4.35, 1.0, 11, metal('#b9c3cc', 0.35), 0.1), (3.4, 3.6, 1.45, 15, gold(0.35), 0), (1.05, 4.2, 0.95, 11, metal('#c98a45', 0.35), 0.2), (-3.9, 0.9, 1.25, 13, metal('#b9c3cc', 0.35), 0), (3.9, 0.8, 1.3, 13, metal('#c98a45', 0.35), 0.1)):
        gear((x, 1.7, z), r, n, m, 0.28, s)
    table((0, -0.2, 0), 13, 3.2, '#7f5230')
    token((-1.5, -0.35, 1.85), 4, 1.05, turn=-6)
    token((1.5, -0.35, 1.85), 9, 1.05, turn=6)
    for x in (-1.5, 1.5):
        box(0.9, 0.7, 0.82, wood(OAK, 'x'), (x, -0.3, 0), 0.05)
    a_ = glow('#ffb52e', 0.95)
    for s in (-1, 1):
        path = [(s * 1.25 * math.cos(math.pi * i / 16), -0.6, 1.85 + s * (1.02 + 0.5 * math.sin(math.pi * i / 16))) for i in range(1, 15)]
        tube(path, 0.085, a_)
        e, d = V(path[-1]), (V(path[-1]) - V(path[-2])).normalized()
        w = V((d.z, 0, -d.x))
        slab([(q.x, q.z) for q in (e + d * 0.38, e + w * 0.27, e - w * 0.27)], 0.15, a_, (0, -0.6, 0))
    lamp((-3, -4.5, 5), 900, '#ffecce', 0.9)
    lamp((4, -3, 2.5), 160, '#a8e8ff', 0.8)
    camera((0, -8.0, 2.3), (0, 0, 2.05), 45, (0, -0.4, 1.5), 0.06)


@card('irrigation')
def _irrigation():
    day(0.8)
    h = hills(0.6, 0.09, 6, 13)
    land(earth(*WHEATLAND), h)
    for x, y, s in ((-9, 34, 2.4), (8, 36, 2.8)):
        model('peakTwin', (x, y, 0), x * 30, s)
    cloud((3, 28, 8.5), 0.9, 2)
    mid = lambda y: 0.9 * math.sin(y * 0.28)
    sheet(lambda u, v: (mid(-4 + 17 * v) + (u - 0.5) * 2.5, -4 + 17 * v, 0.02 + 0.22 * max(0, abs(2 * u - 1) - 0.55)), earth(*DIRT, 2.0), 30, 80)
    sheet(lambda u, v: (mid(-4 + 17 * v) + (u - 0.5) * 1.65, -4 + 17 * v, 0.07), water('#1a86b5', '#6fd0e6', 1.6), 10, 80)
    for i in range(420):
        r = random.Random(i)
        x, y = r.uniform(-10, 10), r.uniform(-2.2, 13)
        if abs(x - mid(y)) > 1.5 + 0.2 * r.random() + max(0, 0.6 - y) * 0.45:
            model('wheat', (x, y, 0), r.uniform(0, 360), r.uniform(0.95, 1.3), r.uniform(1.0, 1.35))
    # the sluice gate, raised
    g = group((mid(3.4), 3.4, 0))
    for x in (-1.15, 1.15):
        box(0.26, 0.26, 2.6, wood(OAK), (x, 0, 0), into=g)
    box(2.9, 0.3, 0.26, wood(OAK, 'x'), (0, 0, 2.35), into=g)
    for i in range(3):
        box(2.0, 0.09, 0.3, wood(PINE, 'x'), (0, 0, 0.75 + 0.32 * i), into=g, bevel=0.02)
    cyl(0.05, 1.5, metal(IRON), (0, 0, 1.5), into=g)
    tube([(0.4 * math.cos(a), 0.4 * math.sin(a), 2.95) for a in (2 * math.pi * i / 24 for i in range(25))], 0.045, metal(IRON), into=g)
    for a in (0, 90):
        tube([(0.4 * math.cos(math.radians(a)), 0.4 * math.sin(math.radians(a)), 2.95), (-0.4 * math.cos(math.radians(a)), -0.4 * math.sin(math.radians(a)), 2.95)], 0.03, metal(IRON), into=g)
    f = figure(GREEN, (mid(1.6) + 1.95, 1.3, 0.1), -30, 0.95, SKIN[1], hands=((-0.65, -0.45, 1.25), (0.55, -0.4, 1.0)))[1]
    straw_hat(f)
    k = group((mid(1.6) + 1.3, 0.75, 0))
    cyl(0.045, 2.2, wood(OAK), into=k)
    scatter(['leafyRound', 'pineTall'], 18, (-14, 14, 14, 20), 4, (0.9, 1.3), ground=h, apart=1.3)
    camera((-0.1, -6.8, 3.7), (0.1, 3, 0.95), 42, (0, 1.6, 1), 0.04)


def straw_hat(head, color='#e3bd62'):
    lathe(curve([(0.85, 0.12), (0.82, 0.17), (0.46, 0.24), (0.4, 0.52), (0.02, 0.6)], 5), plain(color, 0.95, 0.6, 24, 0.2), into=head, smooth=60)
    lathe([(0.47, 0.22), (0.45, 0.33)], plain('#8c3024', 0.8), into=head)


@card('medicine')
def _medicine():
    room(0.6, '#d5e8d5')
    wall(3.0, '#c3d8b4', 'plaster')
    box(3.4, 0.1, 2.5, glow('#bfe6f5', 1.1), (0, 2.85, 1.2), 0)
    for x in (-1.7, 0, 1.7):
        box(0.14, 0.2, 2.6, wood(OAK), (x, 2.75, 1.15), 0.02)
    for z in (1.12, 2.4, 3.65):
        box(3.6, 0.2, 0.14, wood(OAK, 'x'), (0, 2.75, z), 0.02)
    table((0, 0.5, 0), 13, 4.2, '#9a6a3c')
    lathe(curve([(0.5, 0), (0.55, 0.1), (0.34, 0.24), (0.7, 0.55), (0.92, 1.15), (0.98, 1.25), (0.88, 1.27), (0.7, 0.9), (0.05, 0.75)], 6), plain('#e9e3d6', 0.4, 0.12, 4, 0.1, 0.3), (0, 0.1, 0), smooth=60)
    ball(0.72, plain('#5f9f45', 0.95, 0.9, 12, 0.35), (0, 0.1, 1.0), (1, 1, 0.35))
    k = group((0.1, 0.1, 1.0), 0, 1, (0, 27))
    lathe(curve([(0.05, 0), (0.2, 0.06), (0.15, 0.4), (0.11, 1.3), (0.17, 1.5), (0.02, 1.62)], 5), plain('#d6cdba', 0.4, 0.12, 4, 0.1, 0.3), into=k, smooth=70)
    for x, c, s in ((-2.2, '#2f8f86', 1.0), (2.45, '#c4562f', 0.95), (3.4, '#d8a531', 0.75), (-3.2, '#7a5ab0', 0.8)):
        lathe(curve([(0.38, 0), (0.46, 0.1), (0.46, 0.75), (0.2, 1.05), (0.2, 1.3), (0.26, 1.34)], 5), plain(c, 0.1, vary=0.15, coat=1), (x, 0.55, 0), scale=s, smooth=60)
        cyl(0.19 * s, 0.22 * s, plain('#a9743f', 0.9, 0.5), (x, 0.55, 1.3 * s))
        box(0.5 * s, 0.02, 0.36 * s, plain('#f6ead0'), (x, 0.55 - 0.47 * s, 0.25 * s), 0.01)
    leaf = plain('#4f9a45', 0.7, 0.2)
    for i, (x, y, t) in enumerate(((-1.35, -0.75, 20), (-1.0, -0.95, 60), (1.25, -0.8, -30), (1.6, -0.65, 10))):
        s_ = group((x, y, 0.04), t)
        tube([(0, 0, 0), (0.75, 0, 0.05)], 0.018, leaf, into=s_)
        for q in range(5):
            for sd in (-1, 1):
                ball(0.13, leaf, (0.14 + q * 0.14, sd * 0.13, 0.05), (1, 0.5, 0.15), turn=sd * 45, into=s_)
    for i in range(7):  # herbs hung to dry
        x = -1.35 + i * 0.45
        tube([(x, 2.3, 4.0), (x, 2.3, 3.3)], 0.015, plain('#8a6a42'))
        for q in range(7):
            r = random.Random(i * 9 + q)
            ball(0.12, plain(['#6f9a48', '#9a78b8', '#c9a24a'][i % 3], 0.9, 0.5), (x + r.uniform(-.1, .1), 2.3 + r.uniform(-.1, .1), 2.85 + q * 0.08), (0.8, 0.8, 1.5))
    lamp((-3, -4.5, 5), 800, '#fff0d5', 0.9)
    lamp((0, 2.2, 3), 90, '#cfeeff', 0.8)
    camera((0, -7.4, 2.7), (0, 0.4, 1.35), 46, (0, 0, 1), 0.07)


@card('mining')
def _mining():
    sky('#e08a4a', '#ffe2ae', 0.7, '#ffc07a', fill='#ffd9b0')
    sun((-5, -7, 6), 3.4, '#ffe2b8')
    land(earth(*DIRT))
    for x, y, s, t, n in ((-4.2, 8.5, 1.25, 30, 'peakTall'), (4.4, 9, 1.2, 200, 'peakTwin'), (0.2, 11, 1.4, 90, 'peakRidge')):
        model(n, (x, y, -0.3), t, s)
    for i in range(34):  # the hillside the tunnel goes into
        r = random.Random(i + 3)
        a = math.pi * (i / 33)
        q = r.uniform(1.75, 2.9)
        rock((q * 1.25 * math.cos(a), 4.6 + r.uniform(0, 1.2), max(0.1, q * 1.15 * math.sin(a))), r.uniform(0.6, 0.95), i, '#6f7986')
    slab([(1.35 * math.cos(math.pi * i / 16), 1.1 + 1.35 * math.sin(math.pi * i / 16)) for i in range(17)] + [(-1.35, 0), (1.35, 0)], 0.1, plain('#0d0a0c', 1, vary=0), (0, 4.7, 0), 0)
    for x in (-1.35, 1.35):
        box(0.36, 0.5, 2.5, wood('#a06a35'), (x, 3.75, 0), 0.04)
    box(3.5, 0.55, 0.42, wood('#a06a35', 'x'), (0, 3.72, 2.45), 0.05)
    lantern((0, 3.35, 1.72), 0.75, 90)
    for x in (-0.42, 0.42):
        tube([(x, -4, 0.12), (x, 4.6, 0.12)], 0.045, metal('#8d97a2', 0.35))
    for i in range(15):
        box(1.35, 0.22, 0.09, wood('#6b4526', 'x'), (0, -3.6 + i * 0.58, 0), 0.02)
    g = group((0, 0.4, 0.12))  # the cart
    prof = lambda z: 0.62 + 0.24 * z
    v = [(sx * prof(z), sy * (0.7 + 0.2 * z), 0.42 + z) for z in (0, 0.92) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    mesh(v, [(0, 1, 2, 3), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], wood('#96602e', 'x', 0.7), bevel=0.04, into=g, smooth=0)
    for z in (0.5, 1.3):
        q = prof(z - 0.42)
        d = 0.7 + 0.2 * (z - 0.42)
        tube([(-q, -d - 0.02, z), (q, -d - 0.02, z), (q, d, z), (-q, d, z), (-q, -d - 0.02, z)], 0.055, metal(IRON, 0.4), into=g)
    for x in (-0.42, 0.42):
        for y in (-0.55, 0.55):
            cyl(0.27, 0.12, metal('#4a525c', 0.4), (x * 1.3 + 0.06, y, 0.25), tilt=(0, -90), into=g)
    ball(0.75, plain('#5d6673', 0.95, 0.8), (0, 0.4, 1.32), (1.05, 1.0, 0.6))
    for i in range(26):
        r = random.Random(i)
        x, y = r.uniform(-.66, .66), r.uniform(-.65, .65)
        rock((x, 0.4 + y, 1.6 + 0.45 * (1 - (x * x + y * y))), r.uniform(0.2, 0.34), i, '#8d97a4')
        if i % 2 == 0:
            nugget((x * 0.9, 0.4 + y * 0.9 - 0.2, 1.8 + 0.4 * (1 - (x * x + y * y))), 0.13, i)
    f = figure('#b0552c', (2.15, 1.6, 0), -24, 1.0, hands=((-0.6, -0.5, 1.2), (0.55, -0.4, 1.0)), beard='#3a2416')[1]
    lathe(curve([(0.52, 0.12), (0.46, 0.2), (0.38, 0.45), (0.02, 0.58)], 5), metal('#c9a24a', 0.4), into=f, smooth=60)
    ball(0.11, glow('#ffe9a8', 5), (0, -0.46, 0.27), into=f)
    k = group((2.95, 1.1, 0.0), -30, 1, (0, 10))
    cyl(0.055, 2.1, wood(OAK), into=k)
    tube(curve([(-0.8, 0, 1.72), (-0.4, 0, 2.0), (0.4, 0, 2.0), (0.8, 0, 1.72)], 5), [0.03 + 0.06 * math.sin(math.pi * i / 15) for i in range(16)], metal(), into=k)
    for i, (x, y, s) in enumerate(((-2.0, 0.4, 0.5), (-2.6, 1.0, 0.7), (-1.7, -0.2, 0.28), (3.2, 0.6, 0.45))):
        rock((x, y, s * 0.5), s, i + 40, '#8a94a1')
        nugget((x + 0.1, y - s * 0.8, s * 0.7), 0.11, i)
    camera((0.1, -7.2, 2.9), (0.05, 1, 1.6), 44, (0, 0, 1.4), 0.05)


@card('printer')
def _printer():
    room(0.55, '#f0dcb8')
    wall(3.2, '#e0c490', 'plaster')
    table((0, 0.7, 0), 13, 4.4, '#8a5a30')
    for i, x in enumerate((-4.3, -3.1, 3.1, 4.3)):
        paper((x, 2.3, 2.65), 0.9, 1.15, i * 5 - 8, lines=6)
        box(0.1, 0.1, 0.2, wood(PINE), (x, 2.2, 3.72), 0.02)
    tube(curve([(-6.5, 2.35, 4.1), (-3.7, 2.35, 3.8), (0, 2.35, 3.95), (3.7, 2.35, 3.8), (6.5, 2.35, 4.1)], 8), 0.025, plain('#5b4630'))
    m = wood('#94602f', 'z', 0.6)
    for x in (-1.25, 1.25):
        box(0.36, 0.45, 3.5, m, (x, 0.9, 0), 0.04)
        box(0.6, 1.5, 0.24, wood('#7a4a22', 'y'), (x, 0.8, 0), 0.04)
    box(3.1, 0.6, 0.5, wood('#a9713c', 'x'), (0, 0.9, 3.3), 0.06)
    cyl(0.17, 1.25, metal('#aab4be', 0.35), (0, 0.9, 2.2))
    for i in range(7):
        tube([(0.18 * math.cos(a), 0.9 + 0.18 * math.sin(a), 2.3 + i * 0.15 + 0.15 * a / 6.28) for a in (2 * math.pi * j / 20 for j in range(21))], 0.025, metal('#8a95a0', 0.35), sides=6)
    tube([(0, 0.6, 2.55), (1.95, -0.25, 2.62)], 0.07, wood(OAK, 'x'))
    ball(0.13, wood(RED), (2.0, -0.28, 2.62))
    box(1.7, 1.2, 0.35, wood('#a9713c', 'x'), (0, 0.8, 1.88), 0.04)
    box(2.35, 1.9, 0.28, wood('#a9713c', 'x'), (0, 0.55, 0.75), 0.04)
    box(1.6, 1.3, 0.14, metal('#4a525c', 0.4), (0, 0.4, 1.03), 0.02)
    paper((0, -0.32, 1.19), 1.45, 1.3, 0, (-80, 0), 7, bend=0.02)
    f = figure('#7a3b8c', (-2.35, 0.95, -0.55), 34, 1.15, hands=((-0.4, -0.7, 1.15), (0.75, -0.55, 1.25)), hair='#b0622c')
    # a fresh sheet, held up
    k = group((-1.35, -0.55, 0.45), 14)
    paper((0, 0, 0), 1.15, 1.45, 0, (-6, 0), 6, into=k)
    f2 = group((2.6, 0.0, 0))
    lathe(curve([(0.34, 0), (0.38, 0.1), (0.38, 0.5), (0.34, 0.55)], 4), plain('#2b2530', 0.4), into=f2)
    cyl(0.3, 0.02, plain('#0c0a10', 0.1, coat=1), (0, 0, 0.54), into=f2)
    for x, t in ((-0.05, -14), (0.12, 12)):
        q = group((x, 0, 0.5), 0, 1, (0, t), f2)
        cyl(0.045, 0.8, wood(PINE), into=q)
        ball(0.2, plain('#2a2230', 0.6), (0, 0, 0.02), into=q)
    for i in range(6):
        box(1.0, 0.8, 0.05, plain('#f6ead0'), (3.7, 0.4, 0.055 * i), 0.006, turn=i * 3 - 8)
    lamp((-3, -4.5, 5), 850, '#fff0d8', 0.9)
    lamp((4, -3, 3.5), 140, '#cfe2ff', 0.8)
    camera((0.1, -7.6, 2.9), (0.1, 0.5, 1.85), 45, (0, 0, 1.6), 0.05)


@card('smith')
def _smith():
    room(0.28, '#7a80b0')
    wall(3.2, '#8a7a88', 'stone')
    land(earth('#3a2a28', '#54403a', '#6b544a', 2.0))
    # the forge
    k = group((2.9, 2.1, 0))
    blocks(2.8, 1.25, (0, 0, 0), 1.5, '#8a7a78', into=k)
    for i in range(26):
        r = random.Random(i)
        ball(r.uniform(0.09, 0.17), glow(r.choice(['#ff5a14', '#ff8a24', '#ffb54a']), r.uniform(0.7, 1.5)), (r.uniform(-.95, .95), r.uniform(-.5, .4), 1.27 + r.uniform(0, 0.1)), into=k)
    for x, y, s in ((-0.4, 0, 1.0), (0.1, 0.1, 1.45), (0.55, -0.1, 0.9)):
        flame((x, y, 1.25), s, into=k, power=0)
    lathe([(1.5, 2.6), (0.7, 3.7), (0.65, 6)], stone('#6b5f66'), into=k, sides=4, turn=45, smooth=0)
    lamp((2.8, 1.2, 2.2), 420, '#ff8a3a', 0.6)
    # the anvil on its stump
    cyl(0.75, 0.75, plain('#6b4526', 0.95, 0.9, 7, 0.35), (0.3, 0, 0))
    a = metal('#6a7480', 0.32)
    box(1.0, 0.62, 0.25, a, (0.3, 0, 0.75), 0.05)
    box(0.5, 0.42, 0.35, a, (0.3, 0, 0.97), 0.05)
    box(1.35, 0.62, 0.32, a, (0.4, 0, 1.3), 0.05)
    lathe(curve([(0.27, 0), (0.2, 0.5), (0.03, 0.95)], 5), a, (-0.25, 0, 1.47), tilt=(0, -90), smooth=70)
    sword((1.15, -0.12, 1.68), 0, 0.92, (0, -88), hot=glow('#ff7a1e', 1.25))
    lamp((0.2, -0.6, 2.1), 90, '#ffb050', 0.4)
    g, f = figure('#5b6f8c', (-1.75, 0.7, 0), 42, 1.25, SKIN[1], hands=((-0.35, -0.8, 1.05), (0.72, -0.35, 1.75)), beard='#5a2f18', hair='#5a2f18')
    slab([(-0.4, 0.1), (0.4, 0.1), (0.36, 1.2), (-0.36, 1.2)], 0.05, plain('#7a4a26', 0.7, 0.3), (0, -0.5, 0.05), 0.03, tilt=(-6, 0), into=g)
    h = group((-0.72, 0.75, 2.2), 12, 1.0, (0, 24))
    cyl(0.055, 1.25, wood(OAK), (0, 0, -0.3), into=h)
    box(0.75, 0.38, 0.38, metal('#98a4b0', 0.35), (0, 0, 0.85), 0.05, into=h)
    for i in range(30):
        r = random.Random(i + 7)
        d = V((r.uniform(-1, 1), r.uniform(-.8, 0.2), r.uniform(0.15, 1.2)))
        p = V((-0.05, -0.15, 1.75)) + d * r.uniform(0.25, 1.05)
        tube([p, p + d.normalized() * r.uniform(0.05, 0.16)], 0.014, glow('#ffd070', 9), sides=5)
    lamp((-3.5, -5, 5), 700, '#dfe4ff', 1.0)
    lamp((1, -5, 3), 130, '#ffd0a0', 0.9)
    camera((0.35, -7.2, 2.5), (0.35, 0.3, 1.75), 44, (0.2, 0, 1.6), 0.05)


# ---- progress cards: Politics -------------------------------------------------------------------
@card('bishop')
def _bishop():
    room(0.55, '#c8ccea')
    wall(3.4, '#8d90a8', 'stone')
    # the window: coloured glass in a pointed arch
    arch = lambda r, h: [(-r, 0), (r, 0)] + [(r - 2 * r * (1 - math.cos(a)) * 1.0, h + 2 * r * math.sin(a)) for a in (math.radians(60) * i / 12 for i in range(13))] + [(-r + 2 * r * (1 - math.cos(a)), h + 2 * r * math.sin(a)) for a in (math.radians(60) * (11 - i) / 12 for i in range(12))]
    slab(arch(2.25, 2.0), 0.3, stone('#cfc8ba'), (0, 3.15, 0.35))
    slab(arch(1.98, 2.0), 0.1, plain('#1d1a24'), (0, 2.98, 0.45))
    panes = ['#2f7fd0', '#d8432f', '#f2b52e', '#3f9a55', '#7a4fc0', '#2f7fd0']
    inside = lambda x, z: abs(x) < 1.85 and (z < 2.0 or (abs(x) + 1.98) ** 2 + (z - 2.0) ** 2 < 3.82 ** 2)
    for i in range(-5, 6):
        for j in range(0, 15):
            x, z = i * 0.39 + (0.195 if j % 2 else 0), 0.2 + j * 0.39
            if inside(x - 0.12, z + 0.15) and inside(x + 0.12, z + 0.15):
                slab([(-0.18, 0), (0, -0.18), (0.18, 0), (0, 0.18)], 0.05, glow(panes[(abs(i) * 2 + j) % 6], 0.95), (x, 2.92, 0.45 + z), 0.02, scale=1.02)
    for x in (-3.7, 3.7):
        cyl(0.42, 7, stone('#c4bdb0'), (x, 2.4, 0))
        cyl(0.6, 0.4, stone('#c4bdb0'), (x, 2.4, 0))
    land(plain('#7a6f6a', 0.5))
    sheet(lambda u, v: ((u - 0.5) * 2.6, -4 + 7 * v, 0.02), plain('#a32a3c', 0.95, 0.3), 4, 4)
    g, f = figure('#f4ecda', (0, 0.3, 0), 0, 1.25, hands=((-0.55, -0.55, 1.15), (0.72, -0.4, 1.3)), beard='#ece8df', belt=None)
    for s in (-1, 1):  # the stole
        sheet(lambda u, v, s=s: (s * (0.1 + 0.12 * v + 0.17 * u), -0.36 - 0.2 * v ** 1.4 - 0.03 * (1 - u), 1.42 - 1.2 * v), plain('#a32a3c', 0.8, 0.2), 4, 16, into=g, thick=0.03)
        hexa(0.07, gold(), (s * 0.3, -0.59, 0.42), 0.04, into=g)
    out = [(-0.42, 0.12), (0.42, 0.12), (0.5, 0.62), (0.28, 1.05), (0, 1.32), (-0.28, 1.05), (-0.5, 0.62)]
    slab(out, 0.62, plain('#fbf4e2', 0.7, 0.2), into=f, bevel=0.12)
    slab([(-0.07, 0.3), (0.07, 0.3), (0.07, 1.12), (-0.07, 1.12)], 0.05, gold(), (0, -0.33, 0), into=f)
    lathe([(0.47, 0.1), (0.5, 0.14), (0.5, 0.28), (0.47, 0.32)], gold(), into=f)
    k = group((0.95, -0.25, 0))
    cyl(0.055, 2.75, gold(), into=k)
    tube([(0.34 - 0.34 * math.cos(a) * (1 - a / 9), 0, 2.75 + 0.42 * math.sin(a) * (1 - a / 14)) for a in (i * 0.2 for i in range(27))], 0.055, gold(), into=k)
    for x, z in ((-2.3, 1.5), (-1.8, 1.1), (2.3, 1.5), (1.85, 1.1)):
        cyl(0.05, z, gold(), (x, 1.4, 0))
        cyl(0.2, 0.06, gold(), (x, 1.4, z))
        cyl(0.1, 0.45, plain('#f5efe0', 0.6), (x, 1.4, z + 0.05))
        flame((x, 1.4, z + 0.52), 0.32, power=25)
    lamp((-3, -5, 5), 850, '#fff0dc', 0.9)
    lamp((0, 2.2, 3.4), 160, '#a8b8ff', 0.8)
    camera((0.1, -7.6, 2.3), (0.1, 0.4, 2.2), 45, (0, 0, 2.2), 0.05)


@card('constitution')
def _constitution():
    room(0.6, '#d5dcf0')
    wall(3.4, '#3f6fae', 'plaster')
    curtain(-8, -3.4, 6.2, -0.6, 2.8, '#c4304c', 4)
    curtain(3.4, 8, 6.2, -0.6, 2.8, '#c4304c', 4)
    table((0, 0, 0), 13, 6, '#8a5a30', 6)
    k = group((0, 0.9, 0.0), 0, 1, (-12, 0))
    paper((0, 0, 0.18), 3.5, 3.0, 0, (0, 0), 8, into=k, bend=0.05, width=0.026)
    for z in (0.16, 3.2):
        cyl(0.17, 3.7, plain('#ead8ac', 0.85), (-1.85, -0.03, z), tilt=(0, 90), into=k)
        for x in (-2.15, 1.85):
            cyl(0.11, 0.3, gold(), (x, -0.03, z), tilt=(0, 90), into=k)
            ball(0.16, gold(), (x + (0 if x < 0 else 0.3), -0.03, z), into=k)
    seal((1.0, -0.2, 1.05), 0.33, into=k)
    for x, t in ((-2.9, 1.0), (2.85, 1.0)):
        cyl(0.3, 0.07, gold(), (x, 0.3, 0))
        cyl(0.055, 0.8, gold(), (x, 0.3, 0))
        cyl(0.2, 0.06, gold(), (x, 0.3, 0.8))
        cyl(0.11, 0.7, plain('#f7f1e2', 0.6), (x, 0.3, 0.86))
        flame((x, 0.3, 1.58), 0.42, power=50)
    ink = group((1.9, -0.75, 0))
    lathe(curve([(0.28, 0), (0.34, 0.12), (0.28, 0.32), (0.16, 0.4), (0.18, 0.48)], 5), plain('#1f3357', 0.15, coat=1), into=ink)
    quill((1.9, -0.75, 0.35), 1.15, (0, 20))
    crown((-1.75, -0.7, 0.0), 0.52, 20)
    lamp((-3, -5, 5.5), 950, '#fff0d8', 0.9)
    lamp((3, -5, 4), 250, '#dfe6ff', 0.9)
    camera((0, -7.6, 2.7), (0, 0.6, 1.62), 45, (0, 0, 1.6), 0.05)


@card('deserter')
def _deserter():
    sky('#101c4a', '#5f7ac0', 0.9, '#2c4285', fill='#7f97dc')
    sun((4, 5, 6), 1.8, '#c8d8ff', 3)
    sun((-5, -6, 6), 1.5, '#a8bdf5', 14)
    h = hills(0.5, 0.1, 12, 8)
    land(earth('#2f5a3c', '#437550', '#5f9468'), h)
    ball(1.9, glow('#fff3cf', 1.0), (5.0, 34, 7.8))
    for i in range(46):
        r = random.Random(i)
        ball(r.uniform(0.04, 0.1), glow('#fff6da', 1.3), (r.uniform(-20, 20), 38, r.uniform(5, 16)))
    for x, y, c in ((-3.6, 7.5, RED), (-5.8, 8.8, BLUE)):  # the camp he's leaving
        g = group(on(h, x, y, 0.1))
        lathe(curve([(1.25, 0), (0.95, 0.9), (0.05, 2.2)], 5), plain('#e6d6b0', 0.95, 0.3), into=g, sides=9, smooth=0)
        slab([(-0.35, 0), (0.35, 0), (0, 1.25)], 0.2, glow('#ffb84a', 1.0), (0, -1.05, 0), 0, into=g, tilt=(-14, 0))
        slab([(0, 0), (0.7, -0.17), (0, -0.34)], 0.03, plain(c), (0, 0, 2.75), 0, into=g)
        cyl(0.03, 0.7, wood(OAK), (0, 0, 2.1), into=g)
    flame(on(h, -2.0, 6.2, 0), 0.9, power=160)
    for a in (0, 60, 120):
        log(on(h, -2.0, 6.2, -0.06), 0.9, 0.08, a)
    scatter(['pineTall', 'pineWide'], 26, (0.5, 14, 7, 17), 3, (0.8, 1.2), (0.75, 0.95), ground=h, apart=1.2)
    model('pineTall', (3.6, 2.6, 0), 20, 0.95)
    model('bush', (2.6, 1.6, 0), 20, 1.5)
    # hooded, on tiptoe, his sack over his shoulder
    g, f = figure('#8a6a4a', (1.0, 0.6, 0), 32, 1.22, hands=((-0.35, -0.55, 1.0), (0.42, -0.4, 1.5)), smile=False, look=-22)
    hood = plain('#5f4230', 0.95, 0.4)
    ball(0.5, hood, (0, 0.13, 0.06), (1.05, 0.95, 1.12), into=f)
    tube([(0.47 * math.cos(a), -0.2 - 0.05 * math.sin(a), 0.08 + 0.53 * math.sin(a)) for a in (2 * math.pi * i / 36 for i in range(37))], 0.085, hood, into=f)
    ball(0.17, hood, (0, 0.42, 0.52), (0.8, 1.3, 0.8), into=f)
    lathe(curve([(0.52, -0.72), (0.6, -0.62), (0.5, -0.46), (0.3, -0.38)], 5), hood, into=f, smooth=70)
    sack((0.7, 0.35, 0.95), 0.62, 0, mark=False, into=g)
    shield(BLUE, (-1.55, -0.45, 0.95), -14, 0.85, (-32, 0))
    sword((-2.6, -0.65, 0.12), 0, 0.85, (4, 82))
    k = group((-0.75, -0.75, 0.32), -25, 0.62, (0, 18))
    helmet(k, plume=BLUE)
    scatter(['grassTuft', 'fern'], 36, (-5, 5, -1.5, 4), 3, (0.9, 1.5), (0.7, 0.9), avoid=lambda x, y: y < 0.8 and x < 2)
    lamp((-3, -4.5, 4), 260, '#ffe2bb', 0.9)
    camera((-0.2, -7.4, 2.5), (-0.2, 1, 1.75), 44, (0, 0.4, 1.5), 0.05)


@card('diplomat')
def _diplomat():
    day(0.8)
    h = hills(0.5, 0.1, 21, 9)
    land(earth(*MEADOW), h)
    cloud((-6, 26, 8.5), 1.0, 1)
    house(on(h, -4.6, 9), 25, 1.1)
    house(on(h, 4.8, 9.5), -25, 1.1, roof='#2f6fb0')
    scatter(['leafyRound', 'pineTall', 'leafyTwin'], 22, (-13, 13, 11, 19), 4, (0.8, 1.1), ground=h, apart=1.2)
    y = lambda x: 5.2 + 0.25 * math.sin(x)
    for s in (-1, 1):  # the road, with one piece gone
        sheet(lambda u, v, s=s: (s * (1.25 + 9 * u), y(s * (1.25 + 9 * u)) + (v - 0.5) * 1.3, 0.05), earth(*SAND, 2.0), 40, 6)
    beam((-1.55, 3.4, 0.72), 2.3, 0.36, 4, (0, -7), color=RED)
    figure('#4f8a4a', (-3.05, 3.2, 0), 12, 0.95, SKIN[2], hands=((-0.55, -0.4, 1.0), (0.62, -0.35, 1.0)), hair='#1f1510')
    figure('#c9702c', (-0.05, 3.2, 0), -12, 0.95, hands=((-0.62, -0.35, 1.2), (0.55, -0.4, 1.0)), hair='#7a4a22')
    # the envoy and the letter
    g, f = figure(BLUE, (2.2, 0.3, 0), -26, 1.02, SKIN[3], hands=((-0.75, -0.6, 1.3), (0.55, -0.5, 1.0)), beard='#3a2416', hair='#3a2416', belt='#e3b341')
    lathe(curve([(0.62, 0.2), (0.66, 0.3), (0.5, 0.52), (0.02, 0.56)], 5), plain('#1f3f86', 0.9, 0.3), into=f, smooth=60)
    ball(0.09, gold(), (0.3, -0.42, 0.34), into=f)
    tube(curve([(0.3, -0.38, 0.35), (0.5, -0.1, 0.8), (0.62, 0.3, 0.85)], 5), [0.06, .1, .12, .13, .13, .12, .11, .1, .08, .06, .03], plain('#fdf8ec', 0.9, 0.5, 14), into=f)
    k = group((0.45, -0.75, 1.12), 5, 0.72, (-6, -5))
    w, d = 1.35, 0.86
    box(2 * w, 0.06, 2 * d, plain('#fbf0d4', 0.85, 0.1), (0, 0, -d), 0.02, into=k)
    e = plain('#ecdab0', 0.85, 0.1)
    slab([(-w, d), (w, d), (0.08, -0.12), (-0.08, -0.12)], 0.05, e, (0, -0.055, 0), 0.015, into=k)
    for s in (-1, 1):
        tube([(s * w, -0.045, -d), (s * 0.3, -0.045, 0.05)], 0.014, plain('#b9a06c'), into=k, sides=5)
    seal((0, -0.13, -0.05), 0.33, into=k)
    scatter(['grassTuft', 'daisies'], 44, (-6, 6, -1.5, 3), 3, (0.9, 1.4))
    camera((0, -7.4, 2.7), (0.0, 1, 1.35), 45, (0, 0, 1.4), 0.06)


@card('intrigue')
def _intrigue():
    room(0.42, '#a99ad8')
    wall(4.0, '#5b468f', 'plaster')
    curtain(-7, -2.3, 6.2, -0.8, 2.6, '#c22f58', 5)
    curtain(2.3, 7, 6.2, -0.8, 2.6, '#c22f58', 5)
    sheet(lambda u, v: (-6 + 12 * u, 2.1 + 0.12 * math.sin(u * 60), 5.4 - v * (0.55 + 0.4 * abs(math.sin(u * math.pi * 5)))), plain('#e0a52e', 0.7, 0.3, 14), 160, 10, thick=0.04)
    table((0, 0, 0), 12, 5.6, '#6b3f2a', 6)
    # the mask
    k = group((0, 0.15, 1.72), 0, 1.2, (-8, 0))

    def half(u, v, s):
        t = u  # from the nose outward
        x = 1.14 * t
        top = 0.36 + 0.3 * t * t + 0.06 * math.sin(t * 6)
        bot = -0.4 + 0.18 * t + 0.35 * max(0, t - 0.65) * 2.3 - 0.12 * math.exp(-((t - 0.25) / 0.2) ** 2)
        return (s * x, 0.62 * t * t, bot + (top - bot) * v)
    m = plain('#fbf1dc', 0.3, 0.05, 4, 0.05, coat=0.7)
    for s in (-1, 1):
        sheet(lambda u, v, s=s: half(u, v, s), m, 40, 24, into=k, thick=0.05)
        ball(0.3, plain('#120c1a', 0.6, vary=0), (s * 0.48, 0.09, 0.05), (0.86, 0.35, 0.42), tilt=(0, -s * 14), turn=s * 28, into=k)
        tube([(s * (0.48 + 0.34 * math.cos(a) * 0.95), 0.03 + 0.17 * max(0, math.cos(a)) - 0.05, 0.05 + 0.19 * math.sin(a) + s * 0 + 0.08 * math.cos(a)) for a in (2 * math.pi * i / 30 for i in range(31))], 0.028, gold(), into=k, sides=8)
        for v in (0, 1):
            tube([V(half(i / 30, v, s)) + V((0, -0.03, 0)) for i in range(31)], 0.034, gold(), into=k, sides=8)
        for i, c in enumerate(('#2f7fd0', '#3f9a8a', '#7a4fc0')):
            tube(curve([(s * 0.95, 0.35, 0.5), (s * (1.25 + 0.12 * i), 0.4, 1.0 - 0.14 * i), (s * (1.6 + 0.16 * i), 0.4, 1.25 - 0.4 * i)], 6), [0.05 + 0.13 * math.sin(math.pi * j / 12) for j in range(13)], plain(c, 0.85, 0.7, 16, 0.2), into=k)
    ball(0.16, plain('#c4162a', 0.08, coat=1), (0, -0.05, 0.5), (0.8, 0.5, 1.1), into=k)
    cyl(0.05, 1.7, gold(), (1.12, 0.6, 0.0))
    sword((-2.0, -0.75, 0.12), 0, 1.0, (3, 78))
    for i, (x, y, t) in enumerate(((1.7, -0.5, 20), (2.1, -0.2, -15))):
        scroll((x, y, 0.0 + 0.0 * i), 1.1, 0.13, t, ribbon=[PURPLE, RED][i])
    for x in (-3.0, 3.1):
        cyl(0.055, 1.0, gold(), (x, 0.6, 0)); cyl(0.3, 0.07, gold(), (x, 0.6, 0)); cyl(0.2, 0.06, gold(), (x, 0.6, 1.0))
        cyl(0.11, 0.55, plain('#f7f1e2', 0.6), (x, 0.6, 1.05))
        flame((x, 0.6, 1.63), 0.42, power=70)
    lamp((-2.5, -5, 4.8), 900, '#ffe6cc', 0.8)
    lamp((3, 1.5, 4.8), 250, '#a88cff', 0.8)
    camera((0, -7.2, 2.5), (0, 0, 1.6), 46, (0, 0, 1.7), 0.06)


@card('saboteur')
def _saboteur():
    room(0.4, '#a890b0')
    wall(4.2, '#7a5a40')
    land(earth('#54403a', '#6b544a', '#7d6455', 2.0))
    for x in (-3.4, 3.4):
        box(0.45, 0.45, 6, wood('#8a5c34'), (x, 2.6, 0), 0.05)
    box(9, 0.5, 0.5, wood('#8a5c34', 'x'), (0, 2.6, 4.3), 0.05)
    for x, y, z in ((-2.6, 2.4, 0), (-3.7, 1.6, 0), (2.8, 2.6, 0)):
        sack((x, y, z), 1.0, x * 40)
    barrel((3.7, 1.2, 0), 1.5, 0.55)
    barrel((-0.9, 3.1, 0), 1.7, 0.62)
    crate((1.5, 3.1, 0), 1.3, 1.0, 1.0, 8)
    g = group((0.55, 0.35, 0))
    barrel((0, 0, 0), 1.9, 0.78, color='#b3502f', into=g)
    k = group((0, -0.79, 0.98), 0, 1.0, into=g)  # a skull, for danger
    b = plain('#f6eedb', 0.6)
    ball(0.33, b, (0, 0, 0.08), (1, 0.4, 0.9), into=k)
    box(0.34, 0.16, 0.2, b, (0, -0.02, -0.32), 0.04, into=k)
    for s in (-1, 1):
        ball(0.095, plain('#1a1210', vary=0), (s * 0.13, -0.115, 0.05), (1, 0.4, 1.1), into=k)
        box(0.02, 0.02, 0.12, plain('#1a1210', vary=0), (s * 0.06, -0.105, -0.31), 0, into=k)
    ball(0.045, plain('#1a1210', vary=0), (0, -0.13, -0.1), (0.8, 0.5, 1.2), into=k)
    fuse = curve([(0.55, 0.35, 1.85), (0.6, 0.3, 2.2), (0.95, 0.1, 2.5), (1.35, 0, 2.35), (1.65, -0.1, 2.6)], 8)
    tube(fuse, 0.045, plain('#e6d3a0', 0.95, 0.8, 30))
    end = V(fuse[-1])
    ball(0.12, glow('#ffd86a', 3), end)
    for i in range(34):
        r = random.Random(i)
        d = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
        q = r.uniform(0.18, 0.62)
        tube([end + d * q * 0.35, end + d * q], [0.022, 0.006], glow(r.choice(['#ffb02e', '#ffe08a', '#ff7a1e']), 2.2), sides=5)
    lamp(tuple(end + V((0, -0.4, 0.1))), 260, '#ffb050', 0.3)
    gg, f = figure('#3a4460', (-1.45, 0.55, 0), 30, 1.15, hands=((-0.25, -0.65, 1.55), (0.6, -0.65, 1.25)), smile=False)
    ball(0.47, plain('#2a3148', 0.95, 0.4), (0, 0.08, 0.1), (1.06, 0.97, 1.02), into=f)
    lathe([(0.44, -0.4), (0.46, -0.3), (0.46, -0.1), (0.44, -0.07)], plain('#2a3148', 0.95, 0.4), into=f)
    tk = group((-0.55, -0.05, 1.3), 0, 1, (0, 28))
    cyl(0.04, 0.7, wood(PINE), into=tk)
    flame((-0.2, -0.05, 1.93), 0.4, power=60)
    lamp((-3.5, -5, 5), 700, '#ffe0c0', 0.9)
    lamp((4, -4, 4), 260, '#b8b0ff', 0.9)
    camera((0.1, -7.2, 2.3), (0.1, 0.6, 1.6), 45, (0, 0, 1.5), 0.05)


@card('spy')
def _spy():
    room(0.5, '#d8c0a8')
    # a heavy door ajar and the one who listens behind it
    wall(5.5, '#5a7a9a', 'plaster')
    box(20, 0.3, 0.3, wood(OAK, 'x'), (0, 5.4, 1.0))
    land(plain('#8a5c38', 0.6, 0.2))
    blocks(6, 6.4, (-4.55, 1.2, 0), 0.7, '#b8ab9c')
    blocks(6, 6.4, (5.05, 1.2, 0), 0.7, '#b8ab9c')
    blocks(4, 1.6, (0.25, 1.2, 4.5), 0.7, '#b8ab9c')
    for x in (-1.6, 2.1):
        box(0.3, 0.85, 4.7, wood('#7a4a26'), (x, 1.15, 0), 0.05)
    box(4.0, 0.85, 0.32, wood('#7a4a26', 'x'), (0.25, 1.15, 4.5), 0.05)
    d = group((1.95, 1.3, 0), -66)
    for i in range(4):
        box(0.8, 0.18, 4.45, wood(shade_hex('#a5662f', 0.9 + 0.06 * (i % 3))), (-0.42 - i * 0.82, 0, 0.02), 0.03, into=d)
    for z in (0.7, 3.5):
        box(3.1, 0.05, 0.26, metal(IRON, 0.4), (-1.6, -0.12, z), 0.02, into=d)
        for i in range(4):
            ball(0.06, gold(0.4), (-0.4 - i * 0.82, -0.16, z + 0.13), into=d)
    tube([(-2.95 + 0.17 * math.cos(a), -0.2, 2.1 + 0.17 * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(25))], 0.04, gold(), into=d)
    g, f = figure('#5a48a0', (-0.25, 0.75, 0), 14, 1.3, SKIN[3], hands=((-0.42, -0.62, 1.1), (0.3, -1.0, 1.72)), look=0)
    lathe(curve([(0.95, 0.2), (0.93, 0.26), (0.47, 0.3), (0.4, 0.68), (0.02, 0.75)], 5), plain('#2f2550', 0.9, 0.3), into=f, smooth=60, tilt=(4, 0))
    lathe([(0.5, 0.29), (0.47, 0.4)], plain('#c23a2c', 0.8), into=f)
    tube(curve([(0.35, 0.2, 0.35), (0.62, 0.3, 0.75), (0.95, 0.35, 0.8)], 5), [0.05, .08, .1, .11, .12, .11, .1, .09, .07, .05, .03], plain('#c23a2c', 0.9, 0.5, 14), into=f)
    # a spyglass at one eye, a stolen paper in the other hand
    k = group((0.16, -0.38, 0.05), 10, 1, (84, 0), f)
    for i, (r, l) in enumerate(((0.11, 0.35), (0.14, 0.35), (0.175, 0.3))):
        cyl(r, l, gold(0.3) if i % 2 == 0 else plain('#6b3a22', 0.5), (0, 0, 0.32 * i), into=k)
    cyl(0.14, 0.02, plain('#9fd8f0', 0.05, coat=1), (0, 0, 0.94), into=k)
    paper((-0.72, -0.35, 1.1), 0.7, 0.9, 14, (-10, 0), 5, bend=0.03)
    paper((1.3, -0.9, 0.01), 0.9, 1.1, 24, (-86, 0), 5, bend=0.03)
    paper((-1.6, -1.1, 0.01), 0.9, 1.1, -30, (-86, 0), 5, bend=0.03)
    lamp((-2.8, -5, 5), 950, '#ffeacb', 0.8)
    lamp((-1.2, 3.8, 4), 260, '#bcd4ff', 0.6)
    camera((-0.1, -7.2, 2.6), (0.05, 1, 2.35), 45, (-0.9, 1, 2.4), 0.05)


@card('warlord')
def _warlord():
    sky('#d8583a', '#ffe49a', 0.75, '#ffab55', fill='#ffcfa5')
    sun((5, 6, 4), 4, '#ffb066', 3)
    sun((-5, -7, 5), 3.2, '#ffe8cc', 10)
    h = hills(0.4, 0.1, 3, 9)
    land(earth('#7a7a30', '#a39440', '#c9ac52'), h)
    ball(3.6, glow('#ffe08a', 1.5), (0, 42, 7.2))
    for i, x in enumerate((-5.6, -3.9, 3.9, 5.6, -4.8, 4.8)):
        knight(RED, (x, 6.2 + (i > 3) * 2.2, 0), 0, 0.95, spear=True, plume=BLUE)
    for i, x in enumerate((-2.35, 2.35)):
        knight(RED, (x, 3.0, 0), -8 if x > 0 else 8, 1.0, spear=True, plume=BLUE)
    for x in (-3.1, 3.1):
        flag((x, 7.5, 0), BLUE, 2.2, 1.3, 6.0)
    g, f = knight(BLUE, (0, 0.3, 0), 8, 1.12, plume=RED, shield_color=BLUE)
    sheet(lambda u, v: ((u - 0.5) * (0.9 + 0.9 * v), 0.42 + 0.35 * v + 0.05 * math.sin(u * 18) * v, 1.42 - 1.35 * v), plain('#c4304c', 0.9, 0.2, 10), 40, 14, into=g, thick=0.03)
    scatter(['grassTuft'], 34, (-5, 5, -1.5, 5), 4, (0.9, 1.4))
    camera((0, -8.0, 2.0), (0, 1, 2.05), 45, (0, 0, 2), 0.05)


@card('wedding')
def _wedding():
    sky('#5fb0e8', '#ffeef0', 0.85, '#cfeaf7', fill='#f5e2e6')
    sun((-5, -6, 7), 3.5, '#fff0dc')
    h = hills(0.4, 0.1, 15, 9)
    land(earth(*MEADOW), h)
    cloud((-7, 26, 8), 1.0, 1)
    cloud((7, 27, 9), 0.9, 2)
    scatter(['leafyRound', 'leafyTwin'], 22, (-13, 13, 9, 17), 4, (0.85, 1.15), ground=h, apart=1.2, avoid=lambda x, y: abs(x) < 1.5)
    path = curve([(-2.0, 1.6, 0), (-2.05, 1.6, 2.2), (-1.35, 1.6, 3.55), (0, 1.6, 4.1), (1.35, 1.6, 3.55), (2.05, 1.6, 2.2), (2.0, 1.6, 0)], 12)
    for dy in (-0.3, 0.3):
        tube([V(p) + V((0, dy, 0)) for p in path], 0.09, wood('#fdf6ea'))
    r = random.Random(5)
    leaf = plain('#5a9a45', 0.8, 0.5)
    for i, p in enumerate(path):
        for q in range(5):
            o = V((r.uniform(-.24, .24), r.uniform(-.5, .3), r.uniform(-.2, .2)))
            ball(0.17, leaf, V(p) + o, (1, 0.6, 0.6), turn=r.uniform(0, 180))
        for q in range(2):
            o = V(p) + V((r.uniform(-.25, .25), -0.5 + r.uniform(-.12, .1), r.uniform(-.18, .18)))
            c = r.choice(['#f0567a', '#ffffff', '#ffb5c5', '#ffd35a'])
            for a in range(5):
                a = a * 2 * math.pi / 5
                ball(0.085, plain(c, 0.7), o + V((0.09 * math.cos(a), 0, 0.09 * math.sin(a))), (1, 0.6, 1))
            ball(0.055, plain('#f2b52e'), o + V((0, -0.05, 0)))
    g, f = figure('#fff8ee', (-0.62, 0.6, 0), 24, 1.05, SKIN[3], hands=((-0.25, -0.72, 1.1), (0.3, -0.7, 1.08)), hair='#5a2f18', belt='#f5b8c8')
    sheet(lambda u, v: (0.52 * math.sin((u - 0.5) * 3.4) * (1 + 0.55 * v), 0.12 + 0.48 * math.cos((u - 0.5) * 3.4) * (1 + 0.6 * v), 0.5 - 2.1 * v), plain('#ffffff', 0.9), 30, 16, into=f, thick=0.015)
    for i in range(9):
        a = math.radians(-160 + 40 * i)
        ball(0.09, plain(['#f0567a', '#ffffff', '#ffb5c5'][i % 3]), (0.42 * math.cos(a), 0.05 + 0.42 * math.sin(a), 0.3), into=f)
    for i in range(12):
        q = random.Random(i)
        ball(0.1, plain(['#f0567a', '#ffffff', '#ffb5c5'][i % 3]), (0.02 + q.uniform(-.2, .2), -0.84 + q.uniform(-.1, .1), 1.2 + q.uniform(-.12, .16)), into=g)
    g2, f2 = figure('#2f4f8a', (0.72, 0.6, 0), -24, 1.1, SKIN[0], hands=((-0.5, -0.45, 1.05), (0.5, -0.4, 1.0)), hair='#b0622c', belt='#e3b341')
    lathe(curve([(0.62, 0.24), (0.62, 0.3), (0.42, 0.33), (0.4, 0.78), (0.02, 0.8)], 4), plain('#243a68', 0.8, 0.2), into=f2, smooth=50)
    for i in range(46):  # petals in the air and on the grass
        q = random.Random(i + 50)
        ball(0.055, plain(q.choice(['#f0567a', '#ffffff', '#ffb5c5'])), (q.uniform(-3.4, 3.4), q.uniform(-1.5, 1), q.uniform(0.02, 3.6) if i % 2 else 0.04), (1, 1, 0.3), tilt=(q.uniform(-60, 60), q.uniform(-60, 60)))
    scatter(['grassTuft', 'daisies'], 44, (-5, 5, -1.5, 5), 3, (0.9, 1.4))
    camera((0, -7.6, 2.1), (0, 1, 2.05), 45, (0, 0.2, 2), 0.05)


# ---- progress cards: Trade ------------------------------------------------------------------------
def sea(y=-6, far=70, mat=None):
    sheet(lambda u, v: (-45 + 90 * u, y + (far - y) * v ** 1.8, 0.07 * math.sin(u * 160 + v * 40) * (1 - v) + 0.06 * math.sin(v * 90)), mat or water('#0f7fae', '#4fbcd6', 0.7), 160, 160)


@card('commercialHarbor')
def _harbor():
    sky('#f0a85a', '#fff0c0', 0.8, '#ffd58a', fill='#ffe8c8')
    sun((-5, -6, 6), 3.6, '#ffe9c4')
    sea()
    ball(2.4, glow('#fff0b5', 1.5), (-9, 42, 7.5))
    ship((-2.6, 6.8, -0.15), -34, 1.05, stripe='#d8432f')
    ship((6.5, 17, -0.1), 170, 0.9, stripe='#2f7fd0')
    for i in range(16):  # the quay
        box(0.62, 4.2, 0.18, wood(shade_hex('#b07c46', 0.86 + 0.07 * (i * 5 % 4)), 'y'), (-0.7 + i * 0.65, 0.2, 0.5), 0.03)
    box(10.5, 0.2, 0.26, wood(OAK, 'x'), (4.3, -1.9, 0.3), 0.03)
    for x in (-0.6, 2.2, 5.0):
        for y in (-1.95, 2.3):
            cyl(0.18, 2.1, plain('#6b4526', 0.95, 0.9, 7, 0.35), (x, y, -1.0))
    crate((3.1, 1.2, 0.68), 1.3, 1.1, 1.1, -8)
    crate((3.2, 1.2, 1.8), 1.0, 0.9, 0.8, 10)
    barrel((1.85, 1.6, 0.68), 1.25, 0.46)
    bolt((1.95, 0.1, 0.68), '#c22f58', 1.25, 0.24, -14)
    bolt((1.95, 0.45, 1.1), '#2f6fc0', 1.25, 0.22, -8, loose=False)
    sack((4.3, 0.4, 0.68), 0.8, 20)
    coins((0.55, -0.55, 0.68), 7, 0.24, 1); coins((0.95, -0.75, 0.68), 4, 0.24, 2); coins((0.25, -0.9, 0.68), 3, 0.24, 3)
    f = figure('#2f8f7a', (0.35, 0.95, 0.68), 22, 0.95, SKIN[2], hands=((-0.6, -0.4, 1.9), (0.55, -0.45, 1.1)), hair='#1f1510', belt='#e3b341')[1]
    lathe(curve([(0.45, 0.14), (0.52, 0.32), (0.42, 0.52), (0.02, 0.56)], 5), plain('#d8432f', 0.9, 0.3), into=f, smooth=60)
    k = group((5.1, -0.8, 0.5))
    cyl(0.07, 2.7, wood(OAK), into=k)
    lantern((4.95, -0.9, 2.6), 0.7, 40)
    camera((0.6, -8.0, 3.0), (0.75, 1, 1.9), 44, (0.8, 0, 1.6), 0.04)


@card('masterMerchant')
def _master():
    room(0.55, '#f0d0b0')
    wall(3.6, '#b0603a', 'plaster')
    curtain(-8, -3.6, 6.2, -0.6, 3.0, '#2f7f78', 4)
    curtain(3.6, 8, 6.2, -0.6, 3.0, '#2f7f78', 4)
    table((0, 0, 0), 13, 6, '#8a5a30', 6)
    f = figure('#8c2440', (-0.8, 1.75, -0.35), 8, 1.35, SKIN[1], hands=((-0.75, -0.55, 0.95), (0.75, -0.55, 0.95)), beard='#2a1a12', belt='#e3b341')[1]
    for i in range(5):  # a turban
        tube([((0.5 - 0.05 * i) * math.cos(a), 0.03 + (0.48 - 0.05 * i) * math.sin(a), 0.29 + 0.1 * i + 0.05 * math.sin(a + i * 1.3)) for a in (2 * math.pi * j / 30 for j in range(31))], 0.12, plain('#f6ecd4', 0.9, 0.3, 10), into=f)
    ball(0.13, plain('#1f8fd0', 0.08, coat=1), (0, -0.55, 0.44), (0.8, 0.5, 1.1), into=f)
    # the scales, tipping
    k = group((0, -0.35, 0))
    lathe(curve([(0.75, 0), (0.7, 0.1), (0.2, 0.22), (0.09, 0.4)], 5), gold(), into=k)
    cyl(0.075, 2.98, gold(), (0, 0, 0.2), into=k)
    ball(0.17, gold(), (0, 0, 3.25), into=k)
    t = math.radians(9)
    b = lambda s: V((s * 1.95 * math.cos(t), 0, 3.05 - s * 1.95 * math.sin(t)))
    tube([b(-1), b(1)], [0.06, 0.06], gold(), into=k)
    for s in (-1, 1):
        e = b(s)
        z = e.z - 1.8
        for a in (90, 210, 330):
            a = math.radians(a)
            tube([e, (e.x + 0.72 * math.cos(a), 0.72 * math.sin(a), z)], 0.014, gold(), into=k, sides=5)
        lathe(curve([(0.05, -0.26), (0.5, -0.18), (0.78, 0.02), (0.75, 0.03), (0.45, -0.12), (0.04, -0.18)], 4), gold(), (e.x, 0, z), into=k, smooth=60)
        if s < 0:
            bolt((e.x, 0.05, z - 0.12), '#2f6fc0', 0.95, 0.18, 0, into=k, loose=False)
            scroll((e.x, -0.32, z - 0.08), 0.85, 0.1, 5, into=k)
        else:
            for i in range(26):
                q = random.Random(i)
                coin((e.x + q.uniform(-.42, .42), q.uniform(-.4, .4), z - 0.1 + q.uniform(0, .3)), 0.2, q.uniform(0, 90), (q.uniform(-25, 25), q.uniform(-25, 25)), into=k)
    for x, y, n in ((-3.0, -0.4, 8), (-2.55, -0.75, 5), (3.05, -0.5, 6)):
        coins((x, y, 0), n, 0.27, n)
    sack((3.4, 0.6, 0), 0.95, 20)
    sack((-3.7, 0.7, 0), 0.95, 50)
    lamp((-3, -5, 5.5), 950, '#ffeccb', 0.9)
    lamp((3.5, -4, 3), 220, '#ffd0a0', 0.9)
    camera((0, -7.9, 2.6), (0, 0.6, 1.95), 44, (0, 0.3, 1.8), 0.04)


@card('merchant')
def _merchant():
    day(0.8)
    land(earth(*SAND, 1.4))
    house((-4.2, 8, 0), 10, 1.5, tall=1.9)
    house((0.2, 9.5, 0), 0, 1.5, roof='#2f6fb0', tall=1.9)
    house((4.6, 8.2, 0), -12, 1.5, roof='#c9862c', tall=1.9)
    cloud((3, 27, 11), 1.0, 1)
    for x in (-2.2, 2.2):
        for y in (0.1, 2.0):
            cyl(0.08, 3.4 if y < 1 else 3.9, wood(OAK), (x, y, 0))
    n = 9
    for i in range(n):
        m = plain('#d8382c' if i % 2 == 0 else '#fff6e4', 0.9, 0.2, 12, 0.06)
        x0 = -2.5 + 5.0 * i / n
        w = 5.0 / n
        sheet(lambda u, v: (x0 + w * u, 2.2 - 2.65 * v, 4.05 - 0.9 * v - 0.12 * math.sin(math.pi * v)), m, 4, 16, thick=0.03)
        slab([(0, 0), (w, 0)] + [(w / 2 + w / 2 * math.cos(a), -0.2 - 0.22 * math.sin(a)) for a in (math.pi * j / 10 for j in range(11))], 0.04, m, (x0, -0.46, 3.16), 0)
    for i in range(4):
        box(4.5, 0.08, 0.27, wood(shade_hex('#a9713c', 0.88 + 0.08 * (i % 3)), 'x'), (0, -0.05, 0.03 + i * 0.29), 0.02)
    box(4.7, 1.3, 0.1, wood('#c98f50', 'x'), (0, 0.45, 1.18), 0.02)
    f = figure('#2f5fb0', (0, 1.45, 0.35), 0, 1.02, SKIN[0], hands=((-0.85, -0.35, 1.75), (0.75, -0.6, 1.15)), beard='#b0622c', belt='#e3b341')[1]
    lathe(curve([(0.45, 0.14), (0.55, 0.3), (0.5, 0.46), (0.02, 0.52)], 5), plain('#8c2440', 0.9, 0.3), into=f, smooth=60)
    tube(curve([(0.3, -0.2, 0.4), (0.55, 0.05, 0.85), (0.85, 0.15, 0.85)], 5), [0.04, .07, .09, .1, .1, .1, .09, .08, .06, .04, .02], plain('#ffcf5a', 0.9, 0.5, 14), into=f)
    bolt((-1.55, 0.3, 1.28), '#c22f58', 0.95, 0.19, 0)
    bolt((-1.55, 0.7, 1.28), '#3f9a8a', 0.95, 0.2, 0, loose=False)
    for i, (x, y, z) in enumerate(((0.75, 0.25, 0), (1.1, 0.2, 0), (0.92, 0.5, 0), (0.93, 0.32, 0.27))):
        ball(0.17, plain('#f08a24', 0.5, 0.2, 20), (x, y, 1.45 + z))
    for i, (x, y, z) in enumerate(((1.55, 0.25, 0), (1.9, 0.25, 0), (1.72, 0.5, 0), (1.73, 0.32, 0.27))):
        ball(0.17, plain('#c92a22', 0.25, coat=0.6), (x, y, 1.45 + z))
    coins((0.05, 0.1, 1.28), 5, 0.17, 1); coins((-0.35, 0.05, 1.28), 3, 0.17, 2)
    barrel((-3.0, 0.4, 0), 1.2, 0.46)
    sack((3.0, 0.3, 0), 0.85, 20)
    crate((3.1, -0.7, 0), 0.9, 0.7, 0.55, 14, open_=True)
    for i in range(9):
        q = random.Random(i)
        ball(0.16, plain('#7aa83c' if i % 2 else '#c92a22', 0.35), (3.1 + q.uniform(-.28, .28), -0.7 + q.uniform(-.2, .2), 0.55 + q.uniform(0, 0.12)))
    camera((0, -7.8, 2.5), (0, 1, 2.05), 45, (0, 0.6, 1.8), 0.05)


@card('merchantFleet')
def _fleet():
    day(0.8)
    sea(-7)
    cloud((-8, 27, 7.5), 1.2, 1)
    cloud((7, 30, 9.5), 1.0, 2)
    ship((0.0, 2.6, -0.25), -36, 1.2, stripe='#d8432f')
    ship((-6.0, 11, -0.2), -36, 1.1, stripe='#f2b52e')
    ship((6.2, 13, -0.2), -36, 1.1, stripe='#2f7fd0')
    for x, y, z, s in ((-3.4, 3, 4.6, 1), (-2.4, 4, 5.2, 0.8), (4.4, 4, 4.4, 0.9)):  # gulls
        for sd in (-1, 1):
            tube(curve([(x, y, z), (x + sd * 0.28 * s, y, z + 0.2 * s), (x + sd * 0.62 * s, y, z + 0.06 * s)], 5), [0.055, .055, .055, .05, .05, .045, .04, .03, .025, .02, .01], plain('#ffffff', 0.9))
    rock((-4.9, 0.6, -0.1), 0.6, 3)
    camera((0.2, -8.4, 2.9), (0.35, 2, 2.15), 45, (0, 1.5, 2), 0.03)


def pedestal(at, color, w=2.0):
    ball(w * 0.5, plain(color, 0.85, 0.4, 7), at, (1.15, 0.95, 0.34))
    for x in (-1, 1):
        tube([(at[0] + x * w * 0.5, at[1] - w * 0.36, at[2] - 0.02), (at[0] + x * w * 0.55, at[1] - w * 0.42, at[2] - 0.3)], [0.05, 0.09], gold())


@card('resourceMonopoly')
def _resources():
    room(0.6, '#f5dfb0')
    wall(4.4, '#c98a2c', 'plaster')
    curtain(-8, -3.7, 6.4, -0.6, 3.4, '#a8541f', 4)
    curtain(3.7, 8, 6.4, -0.6, 3.4, '#a8541f', 4)
    table((0, 0, 0), 14, 7, '#7a4c28', 7)
    box(2.2, 1.4, 1.15, wood('#a9713c', 'x'), (0, 1.5, 0), 0.06)
    pedestal((0, 1.4, 1.45), '#a3243f', 1.9)
    crown((0, 1.4, 1.62), 0.95, 0, (6, 0))
    for x, z in ((-3.15, 0.24), (-2.65, 0.24), (-2.9, 0.67)):
        log((x, 0.0, z), 1.7, 0.245, 80)
    brickstack((-1.55, -0.35, 0), 2, 4, 8, 0.95, 4)
    g = group((0.2, -0.55, 0), -42, 0.95)
    model('sheep', (0, 0, 0), 0, 1, 1.15, into=g)
    model('sheepHead', SHEEP_HEAD, 0, 1, 1.1, into=g)
    for i in range(18):
        a = i * 2.4
        q = 0.16 * math.sqrt(i / 18)
        wheat_ear((1.85 - q * math.cos(a), 0.1 - q * math.sin(a), 0.0), 1.0 + 0.14 * (i % 3), i * 50, (8 * math.sin(a) * q * 6, 20 * math.cos(a) * q * 6), s=0.85)
    tube([(1.85 + 0.24 * math.cos(a), 0.1 + 0.24 * math.sin(a), 0.55) for a in (2 * math.pi * i / 30 for i in range(31))], 0.07, plain('#8c4a20', 0.9, 0.5, 12))
    rock((3.0, 0.1, 0.5), 0.66, 11, '#7f8a99')
    rock((2.75, -0.55, 0.25), 0.36, 5, '#97a2b0')
    for x, y, z, s in ((2.85, -0.45, 0.72, 0.16), (3.2, -0.45, 0.45, 0.14), (2.75, -0.85, 0.32, 0.1)):
        nugget((x, y, z), s, int(x * 90))
    lamp((-3, -5, 5.5), 1050, '#fff0d0', 0.9)
    lamp((0, -3, 7), 900, '#ffe6b5', 0.6, (0, 1.2, 2), 40)
    camera((0, -8.4, 2.7), (0, 0.6, 1.45), 41, (0, 0, 1.2), 0.05)


@card('tradeMonopoly')
def _commodities():
    room(0.6, '#f0d0e0')
    wall(4.4, '#8c4a7a', 'plaster')
    curtain(-8, -3.7, 6.4, -0.6, 3.4, '#5b2f78', 4)
    curtain(3.7, 8, 6.4, -0.6, 3.4, '#5b2f78', 4)
    table((0, 0, 0), 14, 7, '#7a4c28', 7)
    box(2.2, 1.4, 1.15, wood('#a9713c', 'x'), (0, 1.5, 0), 0.06)
    pedestal((0, 1.4, 1.45), '#2f7f78', 1.9)
    crown((0, 1.4, 1.62), 0.95, 0, (6, 0))
    bolt((-2.45, -0.35, 0), '#c22f58', 1.7, 0.3, 6)
    bolt((-2.45, 0.25, 0), '#2f6fc0', 1.7, 0.3, 6, loose=False)
    bolt((-2.42, -0.05, 0.52), '#e8a92c', 1.6, 0.28, 6, loose=False)
    heap((0, -0.35, 0), 1.0, 0.6, 100, 3, 0.22)
    for x, y, n in ((-0.85, -1.0, 5), (0.9, -0.95, 7)):
        coins((x, y, 0), n, 0.25, n)
    for x, y, z in ((2.1, -0.1, 0), (2.6, -0.1, 0), (3.1, -0.1, 0), (2.35, -0.1, 0.4), (2.85, -0.1, 0.4), (2.6, -0.1, 0.8)):
        scroll((x, y, z), 1.4, 0.22, 82, ribbon=[RED, BLUE, GREEN][int(x * 10 + z * 10) % 3])
    lamp((-3, -5, 5.5), 1050, '#fff0dc', 0.9)
    lamp((0, -3, 7), 900, '#ffe6b5', 0.6, (0, 1.2, 2), 40)
    camera((0, -8.4, 2.7), (0, 0.6, 1.45), 41, (0, 0, 1.2), 0.05)
