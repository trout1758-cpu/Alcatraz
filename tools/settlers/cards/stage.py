"""Settlers cards: the stage every card picture is photographed on.

A card is a small scene built from the island's own scenery (the models in
web/games/settlers/js/view/models) and from wooden figures and props made here, lit and
photographed in Blender's Cycles. Units: 1 is about half a person; the island's models
come in ten times their size on the board. z is up, and the camera looks along +y.
"""
import base64
import json
import math
import os
import random
import re

import bpy
import numpy as np
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, '../../../web/games/settlers')
V = Vector
_mats, _meshes, _library = {}, {}, {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _meshes.clear()


def rgb(h):
    if not isinstance(h, str):
        return tuple(h)
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# ---- materials ------------------------------------------------------------------------------
def _material(key, build):
    if key not in _mats:
        m = bpy.data.materials.new(str(key))
        m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links
        b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
        build(n, l, b)
        _mats[key] = m
    return _mats[key]


def _noise(n, l, scale, stretch=(1, 1, 1), detail=4, distort=0.0, coord='Object'):
    tc, mp, t = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexNoise')
    mp.inputs['Scale'].default_value = stretch
    t.inputs['Scale'].default_value = scale
    t.inputs['Detail'].default_value = detail
    t.inputs['Distortion'].default_value = distort
    l.new(tc.outputs[coord], mp.inputs['Vector'])
    l.new(mp.outputs['Vector'], t.inputs['Vector'])
    return t.outputs['Fac']


def _ramp(n, l, fac, stops):
    r = n.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for el, (p, c) in zip(e, stops):
        el.position, el.color = p, (*rgb(c), 1)
    l.new(fac, r.inputs['Fac'])
    return r.outputs['Color']


def _bump(n, l, b, fac, strength, distance=0.05):
    k = n.new('ShaderNodeBump')
    k.inputs['Strength'].default_value = strength
    k.inputs['Distance'].default_value = distance
    l.new(fac, k.inputs['Height'])
    l.new(k.outputs['Normal'], b.inputs['Normal'])


def shade(c, k):
    return tuple(min(1.0, x * k) for x in rgb(c))


def wood(color, along='z', rough=0.5):
    """Painted wood, as the pieces on the board: the grain shows through the paint."""
    def build(n, l, b):
        s = {'x': (0.18, 1, 1), 'y': (1, 0.18, 1), 'z': (1, 1, 0.18)}[along]
        f = _noise(n, l, 5.5, s, 5, 1.2)
        l.new(_ramp(n, l, f, [(0.3, shade(color, 0.62)), (0.5, color), (0.75, shade(color, 1.18))]), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = rough
        _bump(n, l, b, f, 0.25)
    return _material(('wood', color, along, rough), build)


def plain(color, rough=0.8, bump=0.0, scale=6.0, vary=0.12, coat=0.0):
    """Anything matt: cloth, clay, plaster, paper. Slightly uneven, as if painted by hand."""
    def build(n, l, b):
        f = _noise(n, l, scale, detail=5)
        l.new(_ramp(n, l, f, [(0.3, shade(color, 1 - vary * 1.6)), (0.7, shade(color, 1 + vary))]), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = rough
        b.inputs['Coat Weight'].default_value = coat
        if bump:
            _bump(n, l, b, f, bump)
    return _material(('plain', color, rough, bump, scale, vary, coat), build)


def metal(color='#dfe6ec', rough=0.3):
    def build(n, l, b):
        f = _noise(n, l, 7, detail=6)
        l.new(_ramp(n, l, f, [(0.3, shade(color, 0.75)), (0.65, color)]), b.inputs['Base Color'])
        b.inputs['Metallic'].default_value = 0.85
        b.inputs['Roughness'].default_value = rough
        _bump(n, l, b, f, 0.06)
    return _material(('metal', color, rough), build)


def gold(rough=0.26):
    return metal('#f5b431', rough)


def glow(color, strength=6.0):
    def build(n, l, b):
        b.inputs['Base Color'].default_value = (0, 0, 0, 1)
        b.inputs['Emission Color'].default_value = (*rgb(color), 1)
        b.inputs['Emission Strength'].default_value = strength
    return _material(('glow', color, strength), build)


def glass(color, rough=0.05, lit=0.0):
    def build(n, l, b):
        b.inputs['Base Color'].default_value = (*rgb(color), 1)
        b.inputs['Transmission Weight'].default_value = 1
        b.inputs['Roughness'].default_value = rough
        b.inputs['IOR'].default_value = 1.2
        if lit:
            b.inputs['Emission Color'].default_value = (*rgb(color), 1)
            b.inputs['Emission Strength'].default_value = lit
    return _material(('glass', color, rough, lit), build)


def water(deep='#0f6f95', light='#3fa9c4', scale=1.4):
    def build(n, l, b):
        f = _noise(n, l, scale, (1, 2.4, 1), 4, 0.6)
        l.new(_ramp(n, l, f, [(0.35, deep), (0.68, light)]), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.12
        _bump(n, l, b, f, 0.5, 0.25)
    return _material(('water', deep, light, scale), build)


def earth(a, b_, c, scale=0.9, bump=0.35):
    """Ground: three colours in soft patches, a little rough."""
    def build(n, l, b):
        f = _noise(n, l, scale, detail=9, distort=0.3)
        l.new(_ramp(n, l, f, [(0.32, a), (0.5, b_), (0.68, c)]), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.95
        _bump(n, l, b, _noise(n, l, scale * 9, detail=6), bump, 0.08)
    return _material(('earth', a, b_, c, scale, bump), build)


GRASS = ('#3f7a24', '#5f9c30', '#86bb44')
MEADOW = ('#55912c', '#79b53b', '#a3d055')
DIRT = ('#7a4f2a', '#9b6a3a', '#b98a52')
SAND = ('#c9975a', '#dcb277', '#ecca94')
ROCK = ('#5d6673', '#7d8794', '#a3abb5')
CLAY = ('#8f3f1f', '#b3552c', '#cd7444')
WHEATLAND = ('#a8741c', '#c8922a', '#e0b041')


def stone(color='#b8b0a2'):
    return plain(color, 0.9, 0.6, 3.5, 0.2)


def _painted():
    def build(n, l, b):
        a = n.new('ShaderNodeVertexColor')
        a.layer_name = 'Col'
        info, mul = n.new('ShaderNodeObjectInfo'), n.new('ShaderNodeMix')
        mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
        mul.inputs[0].default_value = 1
        l.new(a.outputs['Color'], mul.inputs[6])
        l.new(info.outputs['Color'], mul.inputs[7])
        l.new(mul.outputs[2], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.85
    return _material('painted', build)


# ---- shapes ---------------------------------------------------------------------------------
def link(o, at=(0, 0, 0), turn=0.0, scale=1.0, tilt=(0, 0)):
    bpy.context.scene.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(turn))
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return o


def mesh(verts, faces, mat, at=(0, 0, 0), turn=0.0, scale=1.0, tilt=(0, 0), smooth=40, bevel=0.0, into=None):
    me = bpy.data.meshes.new('m')
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    o = link(bpy.data.objects.new('m', me), at, turn, scale, tilt)
    me.materials.append(mat)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    if bevel:
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments, m.limit_method, m.angle_limit = bevel, 3, 'ANGLE', math.radians(35)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(smooth))
    if into:
        o.parent = into
    return o


def group(at=(0, 0, 0), turn=0.0, scale=1.0, tilt=(0, 0), into=None):
    o = link(bpy.data.objects.new('g', None), at, turn, scale, tilt)
    if into:
        o.parent = into
    return o


def box(w, d, h, mat, at=(0, 0, 0), bevel=0.03, **k):
    """Stands on its at point."""
    x, y = w / 2, d / 2
    v = [(sx * x, sy * y, z) for z in (0, h) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh(v, f, mat, at, bevel=bevel, **k)


def lathe(profile, mat, at=(0, 0, 0), sides=40, smooth=40, **k):
    """A turned shape: profile is a list of (radius, height)."""
    v, f = [], []
    for r, z in profile:
        v += [(r * math.cos(a), r * math.sin(a), z) for a in (2 * math.pi * i / sides for i in range(sides))]
    for j in range(len(profile) - 1):
        for i in range(sides):
            n = (i + 1) % sides
            f.append((j * sides + i, j * sides + n, (j + 1) * sides + n, (j + 1) * sides + i))
    f += [tuple(range(sides)), tuple((len(profile) - 1) * sides + i for i in range(sides))]
    return mesh(v, f, mat, at, smooth=smooth, **k)


def curve(points, n=10):
    """Smooths a profile or a path through its points."""
    p = [V(q) for q in points]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        for t in (j / n for j in range(n)):
            a, b, c, d = p[i - 1:i + 3]
            out.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) / 2)
    return [tuple(q) for q in out + [p[-2]]]


def cyl(r, h, mat, at=(0, 0, 0), r2=None, bevel=0.02, sides=32, **k):
    return lathe([(r, 0), (r if r2 is None else r2, h)], mat, at, sides, bevel=bevel, **k)


def ball(r, mat, at=(0, 0, 0), squash=(1, 1, 1), **k):
    n = 16
    prof = [(max(1e-4, r * math.sin(math.pi * i / n)), -r * math.cos(math.pi * i / n)) for i in range(n + 1)]
    return lathe(prof, mat, at, 28, smooth=80, scale=k.pop('scale', squash), **k)


def tube(path, r, mat, sides=12, **k):
    """A rope, rail or branch along a path. r: one radius, or one for each point."""
    p = [V(q) for q in path]
    v, f, u = [], [], None
    for i, q in enumerate(p):
        d = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
        u = (u - d * u.dot(d)).normalized() if u else d.orthogonal().normalized()
        w, rr = d.cross(u), r if isinstance(r, (int, float)) else r[i]
        v += [q + (u * math.cos(a) + w * math.sin(a)) * rr for a in (2 * math.pi * j / sides for j in range(sides))]
    for i in range(len(p) - 1):
        for j in range(sides):
            n = (j + 1) % sides
            f.append((i * sides + j, i * sides + n, (i + 1) * sides + n, (i + 1) * sides + j))
    f += [tuple(range(sides)), tuple((len(p) - 1) * sides + j for j in range(sides))]
    return mesh(v, f, mat, smooth=60, **k)


def slab(outline, depth, mat, at=(0, 0, 0), bevel=0.02, **k):
    """A flat shape drawn in x (right) and z (up), `depth` thick, facing the camera."""
    n = len(outline)
    v = [(x, y, z) for y in (-depth / 2, depth / 2) for x, z in outline]
    f = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return mesh(v, f, mat, at, bevel=bevel, **k)


def sheet(fn, mat, nu=40, nv=40, at=(0, 0, 0), thick=0.0, **k):
    """A surface: fn(u, v), both 0 to 1, gives a point. For flags, curtains, sails and land."""
    v = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    o = mesh(v, f, mat, at, smooth=70, **k)
    if thick:
        m = o.modifiers.new('t', 'SOLIDIFY')
        m.thickness = thick
    return o


def words(text, size, mat, at=(0, 0, 0), depth=0.02, tilt=(90, 0), turn=0.0, into=None):
    c = bpy.data.curves.new('t', 'FONT')
    c.body, c.size, c.extrude, c.align_x, c.align_y = text, size, depth, 'CENTER', 'CENTER'
    path = os.environ.get('CARD_FONT', '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf')
    if os.path.exists(path):
        c.font = bpy.data.fonts.load(path, check_existing=True)
    o = link(bpy.data.objects.new('t', c), at, turn, 1, tilt)
    c.materials.append(mat)
    if into:
        o.parent = into
    return o


# ---- the island's own scenery -----------------------------------------------------------------
def _load(name):
    if not _library:
        d = os.path.join(GAME, 'js/view/models')
        for f in sorted(os.listdir(d)):
            for m in re.finditer(r'^  (\w+): (\{.*\}),$', open(os.path.join(d, f)).read(), re.M):
                _library[m[1]] = m[2]
    if name not in _meshes:
        m = json.loads(_library[name])
        raw = lambda k, t: np.frombuffer(base64.b64decode(m[k]), t)
        P = raw('position', '<i2').reshape(-1, 3).astype(float) / 32767 * m['size'] * 10
        C = (raw('color', 'u1').reshape(-1, 3) / 255.0) ** 2
        N = raw('normal', 'i1').reshape(-1, 3) / 127.0
        I = raw('index', '<u2').reshape(-1, 3)
        P, N = P[:, [0, 2, 1]] * [1, -1, 1], N[:, [0, 2, 1]] * [1, -1, 1]  # y up -> z up
        me = bpy.data.meshes.new(name)
        me.from_pydata(P.tolist(), [], I.tolist())
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.hstack([C, np.ones((len(C), 1))]).astype('f').ravel())
        for p in me.polygons:
            p.use_smooth = True
        me.normals_split_custom_set_from_vertices(N.tolist())
        me.materials.append(_painted())
        _meshes[name] = me
    return _meshes[name]


def model(name, at=(0, 0, 0), turn=0.0, scale=1.0, tint=1.0, tilt=(0, 0), into=None):
    o = link(bpy.data.objects.new(name, _load(name)), at, turn, scale, tilt)
    o.color = (*((tint,) * 3 if isinstance(tint, (int, float)) else tint), 1)
    if into:
        o.parent = into
    return o


def scatter(names, n, where, seed=1, size=(0.8, 1.2), tint=(0.85, 1.15), ground=None, apart=0.0, avoid=None):
    """n copies strewn over where = (x0, x1, y0, y1)."""
    rnd, put = random.Random(seed), []
    for _ in range(n * 12):
        if len(put) >= n:
            break
        x, y = rnd.uniform(*where[:2]), rnd.uniform(*where[2:])
        if (avoid and avoid(x, y)) or any((x - a) ** 2 + (y - b) ** 2 < apart ** 2 for a, b in put):
            continue
        put.append((x, y))
        model(rnd.choice(names), (x, y, ground(x, y) if ground else 0), rnd.uniform(0, 360), rnd.uniform(*size), rnd.uniform(*tint))


def land(mat, height=None, x=(-30, 30), y=(-8, 60), n=160):
    h = height or (lambda a, b: 0.0)

    def fn(u, v):
        a, b = x[0] + (x[1] - x[0]) * u, y[0] + (y[1] - y[0]) * v ** 1.6
        return (a, b, h(a, b))
    return sheet(fn, mat, n, n)


def hills(amount=0.5, scale=0.12, seed=0, start=6):
    """A height for land(): flat near the camera, rolling further off."""
    def h(x, y):
        k = min(1, max(0, (y - start) / 12))
        return (noise.noise((x * scale + seed, y * scale, seed)) + 0.35) * amount * 4 * k * k * (3 - 2 * k)
    return h


def cloud(at, s=1.0, seed=0, color='#ffffff'):
    rnd = random.Random(seed)
    m = plain(color, 1.0, vary=0.02)
    for i in range(7):
        t = i / 6 * 2 - 1
        r = s * (1.15 - 0.75 * abs(t)) * rnd.uniform(0.85, 1.15)
        ball(r, m, (at[0] + t * 2.4 * s, at[1] + rnd.uniform(-.3, .3) * s, at[2] + r * 0.55), (1.1, 0.8, 0.8))


# ---- light, camera, picture ------------------------------------------------------------------
def sky(top='#3f8fd0', low='#d8eff5', light=1.0, mid=None, fill=None):
    """The sky behind the scene, from the horizon up. light: how much of it falls on the
    scene; fill: the colour of that light, if not the sky's own."""
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    n.clear()
    tc, sep, out = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeOutputWorld')
    l.new(tc.outputs['Generated'], sep.inputs[0])
    col = _ramp(n, l, sep.outputs['Z'], [(0.0, low), (0.14, mid or low), (0.42, top)])
    seen, lit, path, mix = n.new('ShaderNodeBackground'), n.new('ShaderNodeBackground'), n.new('ShaderNodeLightPath'), n.new('ShaderNodeMixShader')
    l.new(col, seen.inputs['Color'])
    if fill:
        lit.inputs['Color'].default_value = (*rgb(fill), 1)
    else:
        l.new(col, lit.inputs['Color'])
    lit.inputs['Strength'].default_value = light
    l.new(path.outputs['Is Camera Ray'], mix.inputs[0])
    l.new(lit.outputs[0], mix.inputs[1])
    l.new(seen.outputs[0], mix.inputs[2])
    l.new(mix.outputs[0], out.inputs[0])


def sun(from_=(-5, -6, 8), power=4.0, color='#fff0d2', soft=4.0):
    d = bpy.data.lights.new('sun', 'SUN')
    d.energy, d.color, d.angle = power, rgb(color), math.radians(soft)
    o = link(bpy.data.objects.new('sun', d))
    o.rotation_euler = (-V(from_)).to_track_quat('-Z', 'Y').to_euler()


def lamp(at, power=200, color='#ffc978', size=0.4, to=None, spot=None):
    """A soft lamp at a point, or a beam from it when spot (degrees) and to are given."""
    d = bpy.data.lights.new('lamp', 'SPOT' if spot else 'POINT')
    d.energy, d.color, d.shadow_soft_size = power, rgb(color), size
    if spot:
        d.spot_size, d.spot_blend = math.radians(spot), 0.7
    o = link(bpy.data.objects.new('lamp', d), at)
    if to:
        o.rotation_euler = (V(to) - V(at)).to_track_quat('-Z', 'Y').to_euler()


def camera(at, to, lens=50, focus=None, blur=0.0):
    """blur: how soft things away from the focus point get, about 0.05 to 0.3."""
    d = bpy.data.cameras.new('cam')
    d.lens = lens
    o = link(bpy.data.objects.new('cam', d), at)
    o.rotation_euler = (V(to) - V(at)).to_track_quat('-Z', 'Y').to_euler()
    if blur:
        d.dof.use_dof = True
        d.dof.focus_distance = (V(focus or to) - V(at)).length
        d.dof.aperture_fstop = 1 / blur
    bpy.context.scene.camera = o


def shoot(path, size=(960, 672), samples=36, exposure=0.0, draft=False):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = 24 if draft else samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.03
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 6
    s.cycles.sample_clamp_indirect = 4
    s.cycles.seed = 3
    s.render.resolution_x, s.render.resolution_y = size
    s.render.resolution_percentage = 50 if draft else 100
    s.view_settings.view_transform = 'Khronos PBR Neutral'  # keeps the paint's own colours
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
