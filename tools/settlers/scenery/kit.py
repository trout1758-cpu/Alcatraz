"""Settlers scenery — what every Blender model in this folder is made with: a few ways to
build a shape, a painter that colours each vertex by hand-picked colours and soft
shadow, and the export to a small JavaScript file the tablet can load.

Models are in the game's units (a tile is about 1.7 across), standing on z = 0, z up.
"""
import base64
import json
import math
import random

import bpy
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def rgb(h):
    """'#rrggbb' as linear light, which is what vertex colours are kept in."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c])


def mix(a, b, t):
    t = min(1.0, max(0.0, t))
    return a * (1 - t) + b * t


def obj(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def rings(name, loops, cap_start=False, cap_end=False):
    """A skin over a list of rings of points (all with the same number of points)."""
    n = len(loops[0])
    verts = [v for loop in loops for v in loop]
    faces = []
    for r in range(len(loops) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i))
    if cap_start:
        faces.append(tuple(range(n - 1, -1, -1)))
    if cap_end:
        faces.append(tuple((len(loops) - 1) * n + i for i in range(n)))
    return obj(name, verts, faces)


def tube(name, path, radii, sides=7, squash=None, caps=True):
    """A round tube along a path of points."""
    path = [Vector(p) for p in path]
    loops = []
    for k, p in enumerate(path):
        d = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized()
        u = d.cross(Vector((0.3, 0.9, 0.1))).normalized()
        w = d.cross(u)
        loops.append([p + (u * math.cos(a) + w * math.sin(a)) * radii[k] * (squash(k, a) if squash else 1)
                      for a in (2 * math.pi * i / sides for i in range(sides))])
    return rings(name, loops, caps, caps)


def apply(o, kind, **settings):
    m = o.modifiers.new(kind.lower(), kind)
    for k, v in settings.items():
        setattr(m, k, v)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def blobs(name, balls, voxel, tris, smooth=2):
    """Overlapping balls melted into one lumpy skin, then thinned to about `tris` triangles."""
    parts = []
    for (x, y, z, r) in balls:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(x, y, z))
        parts.append(bpy.context.object)
    o = join(parts, name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    apply(o, 'REMESH', mode='VOXEL', voxel_size=voxel)
    apply(o, 'SMOOTH', factor=0.5, iterations=smooth)
    count = sum(len(p.vertices) - 2 for p in o.data.polygons)
    apply(o, 'DECIMATE', ratio=min(1, tris / count))
    return o


class Model:
    """Painted parts gathered into one mesh."""

    def __init__(self, name):
        self.name, self.parts = name, []

    def add(self, o, paint, smooth=True):
        """paint(point, normal, shade, number) gives a vertex its colour; shade is 0 (deep in a
        crease) to 1 (open to the sky). smooth: True, False (every face flat), or an angle
        in degrees: faces that meet more sharply than that keep a crisp edge, like cut stone."""
        self.parts.append((o, paint, smooth))
        return o

    def data(self, rays=48, reach=0.12, ground=True):
        deps = bpy.context.evaluated_depsgraph_get()
        P, N, C, I, soups = [], [], [], [], ([], [])
        for o, *_ in self.parts:
            o.data.calc_loop_triangles()
            base = len(soups[0])
            soups[0].extend(o.matrix_world @ v.co for v in o.data.vertices)
            soups[1].extend(tuple(base + i for i in t.vertices) for t in o.data.loop_triangles)
        tree = BVHTree.FromPolygons(*soups)
        rnd = random.Random(5)
        dirs = []
        while len(dirs) < rays:
            v = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
            if 0.1 < v.length < 1:
                dirs.append(v.normalized())

        def shade(p, n):
            lit = total = 0
            for d in dirs:
                if d.dot(n) < 0:
                    d = -d
                w = d.dot(n) * (1.0 + 0.8 * d.z)  # most of the light comes from above
                total += w
                hit = tree.ray_cast(p + n * 0.002, d, reach)
                gone = hit[3] if hit[0] is not None else None
                if gone is None and ground and d.z < 0 and p.z / -d.z < reach:
                    gone = max(0.0, p.z) / -d.z
                lit += w * (1 if gone is None else (gone / reach) ** 1.5 * 0.7)
            return max(0.0, lit / total)

        for o, paint, smooth in self.parts:
            me = o.data
            base = len(P)
            if smooth is not True and smooth is not False:
                near = [[] for _ in me.vertices]
                for t in me.loop_triangles:
                    for i in t.vertices:
                        near[i].append(t.normal * t.area)
                least, made = math.cos(math.radians(smooth)), {}
                for t in me.loop_triangles:
                    for i in t.vertices:
                        n = sum((q for q in near[i] if q.normalized().dot(t.normal) > least), Vector((0, 0, 0)))
                        n = n.normalized() if n.length > 0 else t.normal
                        key = (i, *(round(c, 2) for c in n))
                        if key not in made:
                            made[key] = len(P)
                            co = me.vertices[i].co
                            P.append(co[:]); N.append(n[:]); C.append(paint(co, n, shade(co, n), i))
                        I.append(made[key])
            elif smooth:
                for i, v in enumerate(me.vertices):
                    n = v.normal
                    P.append(v.co[:]); N.append(n[:]); C.append(paint(v.co, n, shade(v.co, n), i))
                I.extend(base + i for t in me.loop_triangles for i in t.vertices)
            else:
                for t in me.loop_triangles:
                    for i in t.vertices:
                        I.append(len(P))
                        co = me.vertices[i].co
                        P.append(co[:]); N.append(t.normal[:]); C.append(paint(co, t.normal, shade(co, t.normal), i))
        return np.array(P), np.array(N), np.clip(np.array(C), 0, 1), np.array(I)


def pack(models, path, note):
    """Writes the models as a JavaScript module (read by js/view/models.js): one that every
    version of the pack's local server already knows how to serve."""
    out = []
    for m in models:
        P, N, C, I = m.data()
        P, N = P[:, [0, 2, 1]] * [1, 1, -1], N[:, [0, 2, 1]] * [1, 1, -1]  # z up -> y up
        size = float(np.abs(P).max())
        assert len(P) < 65536
        b64 = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode()
        out.append((m.name, dict(
            size=round(size, 5),
            position=b64(np.round(P / size * 32767), '<i2'),
            normal=b64(np.round(N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)) * 127), 'i1'),
            color=b64(np.round(np.sqrt(C) * 255), 'u1'),  # square root: finer steps in the darks
            index=b64(I, '<u2'))))
        print(f'{m.name}: {len(I) // 3} triangles, {len(P)} vertices')
    with open(path, 'w') as f:
        f.write(note + 'export default {\n')
        for name, d in out:
            f.write(f'  {name}: {json.dumps(d)},\n')
        f.write('};\n')
