# Where the cat of the front page can stand and leap: blender -b -P jalur.py -- lembut.glb out.bin
# A grid of 10 cm over every floor, table, wall and roof. Out: int16 [nodes, links], then for each
# node column, row, height in mm, room (cells to the next edge or wall), then the leaps as pairs.
import bpy, re, sys, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
source, out = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
STEP, X0, Y0, NX, NY = .1, -6.55, -5.6, 112, 117
v, f = [], []
for o in bpy.data.objects:
    if o.type != 'MESH' or re.search(r'daun|leaves|^tanaman|pasui$|ranting|lampu pohon|untitled|pahat|kilau|kolam|tree_root|base_plant', o.name, re.I) and o.name != 'pohon pasui': continue
    n = len(v); v += [o.matrix_world @ p.co for p in o.data.vertices]; f += [[n + i for i in p.vertices] for p in o.data.polygons]
tree = BVHTree.FromPolygons(v, f)
DOWN = Vector((0, 0, -1))
def allowed(x, y, z):
    if x < -5.25 and z < .1: return False  # under the pavement
    if -5.0 < x < -.95 and -5.1 < y < -2.95 and .3 < z < 2.3: return False  # the bar: no cats
    if -5.05 < x < -2.72 and 3.55 < y < 5.69 and z < .1: return False  # the pond
    return z > -.05
def free(x, y, z, r=.085):
    return all(tree.find_nearest(Vector((x, y, z + h)), r)[0] is None for h in (.13, .22))
def hollow(x, y, z):
    """Inside a floor or a block: straight up one meets its top side from below."""
    hit, normal, _, far = tree.ray_cast(Vector((x, y, z + .03)), -DOWN)
    return hit is not None and normal.z > .3 and far < 1.9
nodes, at = [], {}
for i in range(NX):
    for j in range(NY):
        x, y, z = X0 + i * STEP, Y0 + j * STEP, 7
        for _ in range(24):
            hit, normal, _, _ = tree.ray_cast(Vector((x, y, z)), DOWN)
            if hit is None: break
            z = hit.z - .01
            if abs(normal.z) > (.8 if hit.z < 2.4 else .6) and allowed(x, y, hit.z) and not hollow(x, y, hit.z) and free(x, y, hit.z):
                at.setdefault((i, j), []).append(len(nodes)); nodes.append((i, j, hit.z))
around = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]
def beside(n, a, b):
    i, j, z = nodes[n]
    slack = 2 if z > 2.4 else 1  # shingles lie unevenly
    return next((m for m in at.get((i + a, j + b), ()) if abs(nodes[m][2] - z) < (.075 if a and b else .06) * slack), None)
region, count = [-1] * len(nodes), 0
sizes = []
for s in range(len(nodes)):
    if region[s] >= 0: continue
    region[s], todo, size = count, [s], 0
    while todo:
        n = todo.pop(); size += 1
        for a, b in around:
            m = beside(n, a, b)
            if m is not None and region[m] < 0: region[m] = count; todo.append(m)
    sizes.append(size); count += 1
room = [0 if any(beside(n, a, b) is None for a, b in around) else 9 for n in range(len(nodes))]
for k in range(1, 7):
    for n in range(len(nodes)):
        if room[n] == 9 and any(room[beside(n, a, b)] == k - 1 for a, b in around): room[n] = k
def leap(a, b):
    """The bow from a to b is free."""
    A, B = nodes[a], nodes[b]; far = math.hypot(A[0] - B[0], A[1] - B[1]) * STEP
    top = max(A[2], B[2]) + .1 + far * .12; p, q = math.sqrt(top - A[2]), math.sqrt(top - B[2]); peak = p / (p + q); k = (top - A[2]) / peak ** 2
    for s in range(1, 14):
        t = s / 14; z = top - k * (t - peak) ** 2
        here = Vector((X0 + (A[0] + (B[0] - A[0]) * t) * STEP, Y0 + (A[1] + (B[1] - A[1]) * t) * STEP, z + .14))
        if tree.find_nearest(here, .08)[0] is not None: return False
    return True
found = {}
for n in range(len(nodes)):
    i, j, z = nodes[n]
    if sizes[region[n]] < 6 or sizes[region[n]] < 40 and z > 3.2: continue  # not on wires and lamps
    for a in range(-13, 14):
        for b in range(-13, 14):
            far = math.hypot(a, b) * STEP
            if not .25 < far < 1.35: continue
            for m in at.get((i + a, j + b), ()):
                r, up = region[m], nodes[m][2] - z
                if r == region[n] or sizes[r] < 6 or sizes[r] < 40 and nodes[m][2] > 3.2 or up < 0 or up > 1.4 or far + up > 2.05: continue
                cost = far + up * .3 + (.25 if room[m] == 0 and sizes[r] > 25 else 0) + (.35 if far < .3 + up * .25 else 0)
                found.setdefault((region[n], r), []).append((cost, n, m))
links = []
for pair, options in found.items():
    options.sort(); kept = []
    for cost, a, b in options[:6000]:
        if len(kept) > 9: break
        if any(math.hypot(nodes[a][0] - nodes[c][0], nodes[a][1] - nodes[c][1]) < 7 for c, _ in kept): continue
        if leap(a, b): kept.append((a, b))
    links += kept
# Only what can be reached from the courtyard.
start = min(range(len(nodes)), key=lambda n: abs(X0 + nodes[n][0] * STEP + 3.3) + abs(Y0 + nodes[n][1] * STEP - 1.6) + abs(nodes[n][2] - .05) * 9)
near = {}
for a, b in links: near.setdefault(region[a], set()).add(region[b]); near.setdefault(region[b], set()).add(region[a])
good, todo = {region[start]}, [region[start]]
while todo:
    for r in near.get(todo.pop(), ()):
        if r not in good: good.add(r); todo.append(r)
keep = [n for n in range(len(nodes)) if region[n] in good]; new = {n: k for k, n in enumerate(keep)}
links = [(new[a], new[b]) for a, b in links if a in new and b in new]
data = [len(keep), len(links)]
for n in keep: data += [nodes[n][0], nodes[n][1], round(nodes[n][2] * 1000), room[n]]
for l in links: data += l
np.array(data, dtype='<i2').tofile(out)
print('NAV', len(nodes), len(keep), len(links))
for r in sorted(good, key=lambda r: -sizes[r])[:45]:
    own = [nodes[n] for n in range(len(nodes)) if region[n] == r]; lo, hi = np.min(own, 0), np.max(own, 0)
    print('NAV', sizes[r], 'x %.1f..%.1f y %.1f..%.1f z %.2f..%.2f' % (X0 + lo[0] * STEP, X0 + hi[0] * STEP, Y0 + lo[1] * STEP, Y0 + hi[1] * STEP, lo[2], hi[2]))
