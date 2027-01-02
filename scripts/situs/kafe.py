"""The café of the front page, made from the model of the game: soft edges, things a little out of
line as in real life, and every pot with a plant of its own kind.

  node scripts/situs/buka-glb.mjs public/models/winds-space-new.glb /tmp/polos.glb
  Blender -b --factory-startup -P scripts/situs/kafe.py -- /tmp/polos.glb /tmp/lembut.glb
  node scripts/situs/kemas-glb.mjs /tmp/lembut.glb public/situs/kafe.glb
"""
import math, random, re, sys
import bmesh, bpy
from mathutils import Matrix, Vector, noise

SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
scene = bpy.context.scene
bpy.context.view_layer.update()
roll = random.Random(20)
LEAF = re.compile(r'^WS_(Leaf_|Croton)')
GONE = re.compile(r'^jalan poros|^WS_Cup(\.|$)|^WS_Plywood_Panel_Seam|^WS_Seating_String_Cable\.00[2-6]|^Pasui')
# Flat prints, mirrors, glass, water, wires and round things keep their own shape.
ASIS = re.compile(r'^(cermin|Untitled|kaca|Kolam|mesin kopi|Pasui|pohon|Lampu|lampu|Cylinder|WS_(Seating|Courtyard|Tree_F|Tele|Coffee|Deck|Garden|Tree_Ba|Raised|Book|Plywood))')
WIDTH = [  # how round an edge is, in metres
    (r'^kursi( |$|\.)(?!indoor|outdoor|take)|^Cube\.022', 0.007),
    (r'^meja (atas )?\d|^meja4', 0.014),
    (r'^(Cube\.027|Cube\.026|tangga|WS_Tree_Bed)', 0.016),
    (r'^(Cube\.012|Cube\.041|Cube\.048|Cube\.051|Cube\.018|Plane\.004|Rak|Plane\.012|WS_Mirror|freezer|kulkas|TV)', 0.012),
    (r'^(kursi (in|out)door|WS_(Back|Rear)_Bench)', 0.035),
    (r'^Area bar', 0.03),
]

def crooked(p):
    """Where a spot really lies: nothing built by hand is quite straight."""
    n = noise.noise_vector(p * 0.8 + Vector((3.1, 7.7, 1.3)))
    return p + Vector((n.x * 0.022, n.y * 0.022, n.z * 0.013))

def parts(bm, faces=None):
    """Loose pieces, as lists of vertices."""
    left = set(v for f in faces for v in f.verts) if faces else set(bm.verts)
    out = []
    while left:
        stack, one = [left.pop()], []
        while stack:
            v = stack.pop(); one.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left: left.remove(w); stack.append(w)
        out.append(one)
    return out

def box(vs):
    lo = Vector([min(v.co[i] for v in vs) for i in range(3)])
    hi = Vector([max(v.co[i] for v in vs) for i in range(3)])
    return lo, hi

pots, beds, trees = [], [], []
for o in list(bpy.data.objects):
    if o.type != 'MESH': continue
    if GONE.match(o.name):
        bpy.data.objects.remove(o); continue
    if re.match(r'^(cermin|Untitled|mesin kopi|kaca|Kolam)', o.name):
        if o.name[0] in 'cU':
            # Prints and mirrors go along with the wall they hang on, and stay flat.
            lo = [min((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for i in range(3)]
            hi = [max((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for i in range(3)]
            c = Vector([(a + b) / 2 for a, b in zip(lo, hi)])
            off = crooked(c) - c
            if o.name[0] == 'U': off += Vector((0, -.012, 0)) if o.name.endswith('2') else Vector((-.012, 0, 0))
            o.matrix_world = Matrix.Translation(off) @ o.matrix_world
        continue
    me = o.data
    if me.users > 1: me = o.data = me.copy()
    me.transform(o.matrix_world)
    o.parent = None; o.matrix_world = Matrix.Identity(4)
    bm = bmesh.new(); bm.from_mesh(me)
    names = [m.name if m else '' for m in me.materials] or ['']
    # The plants of the game go; where they stood is kept.
    if not o.name.startswith('Pasui'):
        green = [f for f in bm.faces if LEAF.match(names[f.material_index])]
        if green:
            if re.match(r'WS_(Raised_Bed|Tree_Base_Plant(\.00|$))', o.name):
                lo, hi = box([v for f in green for v in f.verts])
                beds.append(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z, max(hi.x - lo.x, hi.y - lo.y) / 2))
            elif o.name == 'WS_Tree_Base_Plant.011':
                lo, hi = box([v for f in green for v in f.verts])
                for k in range(7):
                    a = k * 0.9
                    beds.append((1.67 + math.cos(a) * 0.4, -1.9 + math.sin(a) * 0.4, 0.05, 0.22))
            bmesh.ops.delete(bm, geom=green, context='FACES')
    if re.match(r'^WS_(Deck|Garden|Raised_Pot)', o.name) and 'Rim' not in o.name:
        bm.verts.ensure_lookup_table()
        weld = bm.copy(); bmesh.ops.remove_doubles(weld, verts=weld.verts, dist=0.0008)
        for vs in parts(weld):
            lo, hi = box(vs); d = hi - lo
            # Round and nearly as high as wide: a pot.
            if 0.09 < d.x < 0.6 and abs(d.x - d.y) < 0.06 and d.z > 0.09 and d.z < 0.45 and len(vs) > 14:
                pots.append(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z, d.x / 2, o.name))
        weld.free()
    if not ASIS.match(o.name) and bm.faces:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0006)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.2), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
        if re.match(r'^(kursi( |\.0|$)(?!indoor|outdoor|take)|Cube\.022)', o.name):
            # Stools stand as the last guest left them.
            groups = []
            for vs in parts(bm):
                lo, hi = box(vs)
                hit = [g for g in groups if lo.x < g[1].x + .02 and hi.x > g[0].x - .02 and lo.y < g[1].y + .02 and hi.y > g[0].y - .02]
                for g in hit:
                    groups.remove(g); vs = vs + g[2]
                lo, hi = box(vs); groups.append((lo, hi, vs))
            for lo, hi, vs in groups:
                c = (lo + hi) / 2
                turn = Matrix.Translation(c + Vector((roll.uniform(-.03, .03), roll.uniform(-.03, .03), 0))) @ Matrix.Rotation(math.radians(roll.uniform(-16, 16)), 4, 'Z') @ Matrix.Translation(-c)
                for v in vs: v.co = turn @ v.co
        w = next((w for k, w in WIDTH if re.match(k, o.name)), 0.026)
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(32)]
        bmesh.ops.bevel(bm, geom=sharp, offset=w, offset_type='OFFSET', segments=2 if w < 0.01 else 3, profile=0.5, affect='EDGES', clamp_overlap=True, loop_slide=True, material=-1)
    # (The big wall upstairs has windows cut out of one face, which must stay flat.)
    if not o.name.startswith(('Pasui', 'WS_Tele', 'Cube.013')):
        for v in bm.verts: v.co = crooked(v.co)
    bm.to_mesh(me); bm.free()
    if not len(me.polygons):
        bpy.data.objects.remove(o); continue
    if not ASIS.match(o.name):
        if me.has_custom_normals:
            bpy.context.view_layer.objects.active = o; o.select_set(True)
            bpy.ops.mesh.customdata_custom_splitnormals_clear(); o.select_set(False)
        for p in me.polygons: p.use_smooth = True
        m = o.modifiers.new('n', 'WEIGHTED_NORMAL'); m.keep_sharp = False; m.weight = 80

# ---- plants -------------------------------------------------------------------------------------
verts, faces, colours, sways = [], [], [], []
def mix(a, b, t): return [a[i] + (b[i] - a[i]) * t for i in range(3)]
def rgb(h): return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]

def blade(root, yaw, rise, long, wide, droop, shape, tone, edge=None, heart=None, fold=.25, rows=6, twist=0.0, cut=0, still=False):
    """A leaf that grows from `root`, climbs by `rise` and bends down by `droop` (radians)."""
    # Broad leaves are rounded, narrow ones only folded.
    cols = (-1, -.45, 0, .45, 1) if wide > .028 and rows > 4 else (-1, 0, 1)
    first, phase, ang = len(verts), roll.random(), rise
    p = Vector(root)
    out = Vector((math.cos(yaw), math.sin(yaw), 0)); across0 = Vector((-out.y, out.x, 0))
    k = roll.uniform(.84, 1.14)
    for r in range(rows + 1):
        t = r / rows
        way = out * math.cos(ang) + Vector((0, 0, 1)) * math.sin(ang)
        up = -out * math.sin(ang) + Vector((0, 0, 1)) * math.cos(ang)
        a = twist * t
        across = across0 * math.cos(a) + up * math.sin(a)
        w = wide * shape(t) * (1 - (.62 if cut and r % 2 == 0 and 1 < r < rows - 1 else 0))
        for s in cols:
            q = p + across * (s * w) + up * (abs(s) * w * fold)
            verts.append(q)
            c = list(tone)
            if heart and abs(s) < .6: c = mix(c, heart, .85 if s == 0 else .55)
            if edge and abs(s) == 1: c = list(edge)
            c = [x * k * (.62 + .5 * min(1, t * 1.6)) for x in c]
            colours.append((*c, 1)); sways.append((phase, 0 if still else t * t * min(1, long * 3)))
        p = p + way * (long / rows)
        ang -= droop / rows
    n = len(cols)
    for r in range(rows):
        for c in range(n - 1):
            a = first + r * n + c
            faces.append((a, a + 1, a + n + 1, a + n))

strap = lambda t: min(1, .35 + t * 3) * (1 - t ** 3) ** .8 + .03
oval = lambda t: math.sin(math.pi * min(1, .05 + t * .95)) ** .75 + .02
heart_ = lambda t: 0.06 if t < .3 else max(.03, math.sin(math.pi * ((t - .3) / .7) ** .62) ** .8)
paddle = lambda t: 0.07 if t < .38 else max(.03, math.sin(math.pi * min(1, .08 + (t - .38) / .62 * .92)) ** .7)
spear = lambda t: (.75 + .25 * math.sin(t * 3)) * (1 - t ** 5) + .02
G = dict(fresh=rgb('7fa84a'), mid=rgb('4f8440'), deep=rgb('2f5f38'), blue=rgb('3f7460'), cream=rgb('e9e6bd'), yellow=rgb('d9bb4a'), red=rgb('b5452f'), pink=rgb('c97b76'), rust=rgb('9c6a35'))
rr = roll.uniform

def spider(x, y, z, r):
    for i in range(30):
        blade((x, y, z), i * 2.4 + rr(-.2, .2), rr(.7, 1.45), r * rr(1.7, 2.7), r * .075, rr(1.7, 2.7), strap, mix(G['mid'], G['fresh'], rr(0, 1)), heart=G['cream'])
def bromeliad(x, y, z, r):
    for i in range(18):
        n = i / 18
        blade((x, y, z - .01), i * 2.4, .35 + n * .95, r * rr(1.9, 2.4) * (1 - n * .35), r * .2, .9 - n * .5, strap, mix(G['mid'], G['pink'] if n > .7 else G['fresh'], .3 + n * .5), fold=.45)
def snake(x, y, z, r):
    for i in range(11):
        a, d = i * 2.4, r * .5 * math.sqrt(i / 11)
        blade((x + math.cos(a) * d, y + math.sin(a) * d, z), a, rr(1.25, 1.5), r * rr(1.9, 3.1), r * .15, rr(-.15, .25), spear, mix(G['deep'], G['blue'], rr(0, .8)), edge=G['yellow'], fold=.3, twist=rr(-.7, .7))
def monstera(x, y, z, r):
    for i in range(11):
        blade((x, y, z), i * 2.4 + rr(-.3, .3), rr(.75, 1.4), r * rr(2, 2.9), r * rr(.62, .85), rr(1.3, 2), heart_, mix(G['deep'], G['mid'], rr(0, 1)), heart=G['mid'], fold=.16, rows=11, cut=1)
def croton(x, y, z, r):
    for i in range(24):
        h = (i / 24) * r * 1.3
        blade((x, y, z + h * .7), i * 2.4, rr(.35, .95), r * rr(1.1, 1.6), r * .22, rr(.5, 1.2), oval, mix(G['deep'], G['red'] if i % 3 else G['yellow'], rr(.25, .95)), heart=G['yellow'] if i % 2 else G['red'], fold=.2)
def fern(x, y, z, r):
    for i in range(13):
        yaw, rise, long, droop = i * 2.4, rr(.8, 1.35), r * rr(1.9, 2.6), rr(1.5, 2.1)
        blade((x, y, z), yaw, rise, long, r * .02, droop, strap, G['mid'])
        p, ang, phase = Vector((x, y, z)), rise, 0
        for k in range(12):
            p = p + (Vector((math.cos(yaw), math.sin(yaw), 0)) * math.cos(ang) + Vector((0, 0, 1)) * math.sin(ang)) * (long / 12)
            ang -= droop / 12
            for s in (-1, 1):
                if k: blade(p, yaw + s * 1.25, .1, r * .52 * math.sin(math.pi * (k + 1) / 14), r * .07, .5, oval, mix(G['mid'], G['fresh'], k / 12), rows=2)
def rubber(x, y, z, r):
    for i in range(15):
        h = i / 15 * r * 1.7
        blade((x + rr(-.01, .01), y + rr(-.01, .01), z + h), i * 2.4, rr(.3, .8), r * rr(1, 1.35), r * .34, rr(.3, .9), paddle, mix(G['deep'], G['blue'], rr(0, .6)), heart=G['mid'], fold=.16)
def pothos(x, y, z, r):
    for i in range(20):
        blade((x, y, z), i * 2.4, rr(.3, 1.2), r * rr(.9, 1.6), r * .3, rr(.8, 1.9), heart_, mix(G['mid'], G['fresh'], rr(0, 1)), heart=G['cream'] if i % 3 == 0 else None, fold=.12)
    # Vines over the rim.
    for v in range(4):
        a, n = v * 1.7 + rr(0, .6), 7
        for k in range(n):
            d, fall = r * (1.02 + .1 * math.sin(k)), r * (.1 + .42 * k)
            blade((x + math.cos(a) * d, y + math.sin(a) * d, max(z - fall, z - r * 2.4)), a + (.9 if k % 2 else -.9), .1, r * .55, r * .2, .9, heart_, mix(G['mid'], G['fresh'], rr(.2, 1)), fold=.12, rows=5)
def calathea(x, y, z, r):
    for i in range(15):
        blade((x, y, z), i * 2.4, rr(.8, 1.4), r * rr(1.5, 2.2), r * .36, rr(.8, 1.7), paddle, mix(G['deep'], G['mid'], rr(0, .5)), heart=G['fresh'], edge=G['deep'], fold=.1, rows=9)

KINDS = [monstera, spider, snake, croton, calathea, bromeliad, pothos, rubber, fern]
pots.sort(key=lambda p: (round(p[1], 1), p[0]))
seen = []
for x, y, z, r, name in pots:
    if any((x - a) ** 2 + (y - b) ** 2 < .012 for a, b in seen): continue
    seen.append((x, y))
    near = [k for k in KINDS]
    kind = KINDS[len(seen) * 4 % 9]
    q = crooked(Vector((x, y, z)))
    print('POT', name, round(x, 2), round(y, 2), round(z, 2), round(r, 2), kind.__name__)
    kind(q.x, q.y, q.z - .025, min(r, .17) * rr(.9, 1.12))
LOW = [spider, calathea, bromeliad, fern, croton, pothos]
for i, (x, y, z, r) in enumerate(beds):
    kind = LOW[(i * 5 + 1) % 6]
    if kind is pothos: kind = calathea
    kind(x, y, z, min(.13, r * .5) * rr(.85, 1.2))
# A few leaves have fallen and nobody has swept yet.
for i in range(46):
    a, d = rr(0, 6.28), rr(.3, 1) ** .6 * 1.9
    x, y = 1.0 + math.cos(a) * d * .9 - 1.1, -1.35 + math.sin(a) * d
    if i % 3 == 0: x, y = rr(-2.6, 1), rr(.4, 1.5)
    if not (-2.9 < x < 1.1 and -2.2 < y < 1.5): continue
    blade((x, y, .062 if y > -.5 else .03), a * 3, .12, rr(.05, .085), .017, .3, oval, [G['yellow'], G['rust'], G['fresh']][i % 3], rows=3, still=True)

def mesh_of(name, material):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces)
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    ca.data.foreach_set('color', [x for c in colours for x in c])
    uv = me.uv_layers.new(name='UVMap')
    for l in me.loops: uv.data[l.index].uv = sways[l.vertex_index]
    mat = bpy.data.materials.new(material); mat.use_backface_culling = False
    me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    scene.collection.objects.link(bpy.data.objects.new(name, me))
    print('PLANTS', name, len(faces) * 2)
    return me
mesh_of('Tanaman', 'Daun')
for l in (verts, faces, colours, sways): l.clear()

# ---- the pasui by the stairs ----------------------------------------------------------------------
# Its trunk is the one of the model. The crown is new: long pointed leaves that hang from drooping
# twigs, tall, and reaching out to the left (+y) over the courtyard roof.
roll.seed(54)
LOBES = [  # middle, half size
    ((1.75, -1.0, 4.7), (1.2, 1.0, 1.0)),
    ((1.65, -.45, 5.75), (1.15, 1.15, .95)),
    ((1.6, .35, 4.8), (1.25, 1.15, 1.05)),
    ((1.5, 1.4, 4.35), (1.1, 1.1, .95)),
    ((1.5, .6, 5.75), (1.0, 1.05, .8)),
    ((1.95, -.85, 3.6), (.8, .6, .75)),
    ((1.35, 2.35, 4.0), (.85, .85, .7)),
    ((1.6, -.15, 4.1), (1.1, .9, .8)),
]
trunk = bpy.data.objects['pohon pasui']
wood = [trunk.matrix_world @ v.co for v in trunk.data.vertices]
wood = [v for v in wood if v.z > 2.6]
def free(p):
    """Not inside the upper floor, nor under or in the roof of the courtyard."""
    if p.y < -1.62 and p.z < 4.55: return False
    return p.z > 2.95 or p.y < -.75
limbs = []  # (points, thickness at the start, at the end)
nodes = [(v, .05) for v in wood[::6]]
tips = []
for i in range(215):
    (c, h) = LOBES[i % 8] if i % 9 else LOBES[i % 5]
    while True:
        d = Vector((rr(-1, 1), rr(-1, 1), rr(-1, 1)))
        if .2 < d.length < 1: break
    d = d.normalized() * (d.length ** .45)
    p = Vector([c[k] + d[k] * h[k] * .86 for k in range(3)])
    if free(p): tips.append(p)
tips.sort(key=lambda p: (p - Vector((1.9, -1.4, 3.6))).length)
for p in tips:
    start, w = min(nodes, key=lambda n: (n[0] - p).length + (1.2 if n[0].z > p.z else 0))
    w = max(.011, min(.045, w * .82))
    bend = (start + p) / 2 + Vector((rr(-.1, .1), rr(-.1, .1), (p - start).length * .2))
    line = [start.lerp(bend, t).lerp(bend.lerp(p, t), t) for t in (0, .2, .4, .6, .8, 1)]
    limbs.append((line, w, w * .45))
    nodes += [(line[3], w * .75), (line[5], w * .5)]

heart_of = Vector((1.65, -.1, 4.4))
leafy = lambda t: max(.02, (math.sin(math.pi * min(1, t ** .8 * 1.02)) ** .9) * (1 - .25 * t)) if t < .97 else .01
LIGHT, GREEN, DARK = rgb('8fb648'), rgb('4f8a35'), rgb('2c5a2c')
bent = []
count = 0
for p in tips:
    for k in range(6):
        yaw, rise, long = k * 2.4 + rr(-.4, .4), rr(-.1, .9), rr(.3, .5)
        q, ang, young = Vector(p), rise, roll.random() < .16
        for n in range(8):
            q = q + (Vector((math.cos(yaw), math.sin(yaw), 0)) * math.cos(ang) + Vector((0, 0, math.sin(ang)))) * (long / 8)
            ang -= .24
            if n == 0 or not free(q + Vector((0, 0, -.1))): continue
            first = len(verts)
            tone = mix(DARK, GREEN, min(1, max(0, .35 + (q.z - 3.9) * .22 + rr(-.3, .35))))
            if young and n > 4: tone = mix(tone, LIGHT, .8)
            elif roll.random() < .012: tone = G['yellow']
            # Left and right along the twig by turns, each one hanging from its stalk.
            blade(q, yaw + (1.0 if n % 2 else -1.0) * rr(.6, 1.2), ang + rr(-.5, .1), rr(.21, .3), rr(.042, .055),
                  rr(.5, 1.1), leafy, tone, heart=mix(tone, LIGHT, .35), fold=.3, rows=3)
            count += 1
            # Lit as one soft round crown, with a little of each leaf's own slant.
            round_ = (q - heart_of); round_.y *= .7; round_.normalize()
            for _ in range(len(verts) - first): bent.append(round_)
me = mesh_of('Pasui Daun', 'Daun Pasui')
me.update()
own = [Vector(v.normal) for v in me.vertices]
me.normals_split_custom_set_from_vertices([tuple((b * .75 + (n if n.dot(b) > 0 else -n) * .55).normalized()) for b, n in zip(bent, own)])

verts.clear(); faces.clear(); colours.clear(); sways.clear()
for line, a, b in limbs:
    for i, p in enumerate(line):
        way = (line[min(i + 1, 5)] - line[max(i - 1, 0)]).normalized()
        side = way.cross(Vector((.3, .2, 1))).normalized(); up = side.cross(way)
        r = a + (b - a) * i / 5
        for k in range(5):
            t = k * math.tau / 5
            verts.append(p + (side * math.cos(t) + up * math.sin(t)) * r)
            colours.append((*[x * rr(.85, 1.1) for x in rgb('6f5440')], 1)); sways.append((0, 0))
        if i:
            m = len(verts) - 10
            for k in range(5): faces.append((m + k, m + (k + 1) % 5, m + 5 + (k + 1) % 5, m + 5 + k))
mesh_of('Ranting', 'Ranting')
print('PLANTS pasui leaves', count)
print('POTS', len(seen), 'BEDS', len(beds))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='WEBP', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_animations=False)
