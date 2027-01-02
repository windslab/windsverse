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
GONE = re.compile(r'^jalan poros|^WS_Cup(\.|$)|^WS_Plywood_Panel_Seam|^WS_Seating_String_Cable|^WS_Courtyard_String_Socket|^[Ll]ampu gantung|^WS_Telescope|^Pasui')
# Flat prints, mirrors, glass, water, wires and round things keep their own shape.
ASIS = re.compile(r'^(cermin|Untitled|kaca|Kolam|mesin kopi|Pasui|pohon|Lampu|lampu|Cylinder|WS_(Seating|Courtyard|Tree_F|Tele|Coffee|Deck|Garden|Tree_Ba|Raised|Book|Plywood))')
# Flat faces with openings or books and glass that must keep fitting.
WHOLE = re.compile(r'^(Cube\.013|Rak|Plane\.012|WS_Mirror|freezer|kulkas|TV|floor lantai 2$)')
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

def worn(p, by):
    """On top of that, edges that are knocked and painted over many times."""
    a, b = noise.noise_vector(p * 3.3), noise.noise_vector(p * 9 + Vector((5, 1, 8)))
    return p + a * by + b * (by * .55)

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
        elif re.match(r'^meja (atas )?\d|^meja4', o.name):
            # Tables too are never quite square to the wall.
            lo, hi = box(list(bm.verts)); c = (lo + hi) / 2
            turn = Matrix.Translation(c) @ Matrix.Rotation(math.radians(roll.choice((-1, 1)) * roll.uniform(1, 2.6)), 4, 'Z') @ Matrix.Translation(-c)
            for v in bm.verts: v.co = turn @ v.co
        if not WHOLE.match(o.name):
            # Long edges get points of their own, so that they can waver.
            for cuts, least in ((3, 2.4), (2, 1.1), (1, .5)):
                long = [e for e in bm.edges if e.calc_length() > least and len(e.link_faces) == 2 and e.calc_face_angle(0) > .5]
                if long: bmesh.ops.subdivide_edges(bm, edges=long, cuts=cuts)
        w = next((w for k, w in WIDTH if re.match(k, o.name)), 0.026)
        sharp = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(32)]
        bmesh.ops.bevel(bm, geom=sharp, offset=w, offset_type='OFFSET', segments=2 if w < 0.01 else 3, profile=0.5, affect='EDGES', clamp_overlap=True, loop_slide=True, material=-1)
    # (The big wall upstairs has windows cut out of one face, which must stay flat.)
    if not o.name.startswith(('Pasui', 'WS_Tele', 'Cube.013')):
        by = 0 if ASIS.match(o.name) or WHOLE.match(o.name) else .004 if re.match(r'^(kursi|Cube\.022|meja)', o.name) else .009
        for v in bm.verts: v.co = crooked(worn(v.co, by) if by else v.co)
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
    # The heart of it, and the top.
    ((1.5, 0, 4.1), (1.3, 1.1, .9)), ((1.6, -.5, 5.2), (1.3, 1.2, .9)),
    ((1.7, .5, 4.95), (1.2, 1.05, .85)), ((1.6, -.25, 5.85), (.85, .9, .5)),
    # To the left, low over the roof of the courtyard.
    ((.85, .45, 3.2), (1.05, 1.0, .7)), ((1.0, 1.5, 3.3), (1.0, .95, .75)), ((1.15, 2.45, 3.1), (.85, .75, .55)),
    # To the street and to the back.
    ((.6, -.65, 3.75), (.85, .75, .85)), ((2.75, -.3, 3.9), (.95, 1.0, 1.0)), ((2.6, .7, 3.25), (.85, .85, .75)),
    # To the right, over the roof of the upper floor.
    ((1.8, -1.7, 4.95), (1.3, .95, .75)), ((1.6, -2.55, 4.75), (1.05, .85, .5)),
    # Low round the trunk.
    ((1.75, -.5, 2.85), (.8, .45, .6)), ((2.95, -1.1, 3.1), (.5, .6, .6)),
]
trunk = bpy.data.objects['pohon pasui']
wood = [trunk.matrix_world @ v.co for v in trunk.data.vertices]
wood = [v for v in wood if v.z > 2.1]
def free(p):
    """Clear of the rooms and roofs, and of the stairs up to a head above the steps."""
    if p.y < -1.45 and -2.2 < p.x < 4.8: return p.z > 4.3 - .115 * p.x
    if .85 < p.x < 2.65 and p.y < -.95: return p.z > 3.05
    if p.x < 1.42 and p.y > -.75: return p.z > 2.58 - .04 * p.x
    if p.x < .85: return p.z > 2.9
    return p.z > 2.15
limbs = []  # (points, thickness at the start, at the end)
nodes = [(v, .05) for v in wood[::6]]
tips = []
for i in range(308):
    (c, h) = LOBES[i % 14]
    while True:
        d = Vector((rr(-1, 1), rr(-1, 1), rr(-1, 1)))
        if .2 < d.length < 1: break
    d = d.normalized() * (d.length ** .45)
    p = Vector([c[k] + d[k] * h[k] * .86 for k in range(3)])
    if free(p): tips.append((p, c, h))
tips.sort(key=lambda t: (t[0] - Vector((1.9, -1.4, 3.6))).length)
for p, c, h in tips:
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
for p, c, h in tips:
    for k in range(5):
        yaw, rise, long = k * 2.4 + rr(-.4, .4), rr(-.1, .9), rr(.3, .5)
        q, ang, young = Vector(p), rise, roll.random() < .16
        for n in range(8):
            q = q + (Vector((math.cos(yaw), math.sin(yaw), 0)) * math.cos(ang) + Vector((0, 0, math.sin(ang)))) * (long / 8)
            ang -= .24
            if n == 0 or not free(q + Vector((0, 0, -.2))): continue
            first = len(verts)
            tone = mix(DARK, GREEN, min(1, max(0, .42 + (q.z - c[2]) / h[2] * .34 + (q.z - 4) * .1 + rr(-.25, .3))))
            if young and n > 4: tone = mix(tone, LIGHT, .8)
            elif roll.random() < .012: tone = G['yellow']
            # Left and right along the twig by turns, each one hanging from its stalk.
            blade(q, yaw + (1.0 if n % 2 else -1.0) * rr(.6, 1.2), ang + rr(-.5, .1), rr(.21, .3), rr(.042, .055),
                  rr(.5, 1.1), leafy, tone, heart=mix(tone, LIGHT, .35), fold=.3, rows=3)
            count += 1
            # Lit as one soft round crown, with a little of each leaf's own slant.
            round_ = (q - heart_of); round_.y *= .7; round_.normalize()
            own_ = Vector([(q[i] - c[i]) / h[i] for i in range(3)]); own_.normalize()
            round_ = (round_ * .5 + own_ * .7).normalized()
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
# ---- things made of turned and bent pieces --------------------------------------------------------
class Kit:
    """A mesh put together from turned parts, each with a material of the model."""
    def __init__(self): self.v, self.f, self.m, self.mats = [], [], [], []
    def turned(self, a, way, profile, mat, seg=20, flat=None):
        """`profile`: (along, radius) from `a` in the direction `way`."""
        a, way = Vector(a), Vector(way).normalized()
        side = way.cross(Vector((.21, .33, .92))).normalized(); up = way.cross(side)
        if mat not in self.mats: self.mats.append(mat)
        first = len(self.v)
        for t, rad in profile:
            for k in range(seg):
                x = (k + .5) * math.tau / seg
                self.v.append(a + way * t + (side * math.cos(x) + up * math.sin(x)) * max(rad, .0002))
        for i in range(len(profile) - 1):
            for k in range(seg):
                b, n = first + i * seg, (k + 1) % seg
                self.f.append((b + k, b + n, b + seg + n, b + seg + k)); self.m.append(self.mats.index(mat))
    def rod(self, a, b, rad, mat, seg=14, end=None):
        a, b = Vector(a), Vector(b); n = (b - a).length; e = min(rad * .35, n * .2); z = end or rad
        self.turned(a, b - a, [(0, 0), (0, rad - e), (e, rad), (n - e, z), (n, z - min(e, z * .4)), (n, 0)], mat, seg)
    def tube(self, points, rad, mat, seg=7):
        """A wire along many points, without a kink."""
        if mat not in self.mats: self.mats.append(mat)
        first = len(self.v)
        for i, p in enumerate(points):
            way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            side = way.cross(Vector((0, 0, 1))).normalized(); up = side.cross(way)
            for k in range(seg):
                x = k * math.tau / seg
                self.v.append(p + (side * math.cos(x) + up * math.sin(x)) * rad)
        for i in range(len(points) - 1):
            for k in range(seg):
                b, n = first + i * seg, (k + 1) % seg
                self.f.append((b + k, b + seg + k, b + seg + n, b + n)); self.m.append(self.mats.index(mat))
    def done(self, name):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in self.v], [], self.f)
        for m in self.mats: me.materials.append(bpy.data.materials[m])
        me.polygons.foreach_set('material_index', self.m)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces: f.smooth = True
        for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > .9)
        bm.to_mesh(me); bm.free()
        scene.collection.objects.link(bpy.data.objects.new(name, me))

STEEL, ALU, CREAM, BULB, SILVER = 'WS_Charcoal_Steel', 'WS_Brushed_Aluminium', 'WS_Painted_Cream_Metal', 'WS_Warm_Bulb', 'WS_Mirror_Silver'

# Two strings of bulbs, each hanging in one clean curve between two hooks.
for name, a, b, sag in (('Lampu gantung', (-4.36, -1.9, 2.42), (-1.5, 5.2, 2.4), .7), ('lampu gantung 2', (-1.66, -1.9, 2.42), (-1.47, 5.2, 2.41), .56)):
    kit, a, b = Kit(), Vector(a), Vector(b)
    hang = lambda t: a.lerp(b, t) - Vector((0, 0, sag * 4 * t * (1 - t) * (1 + .1 * (t - .5))))
    kit.tube([hang(i / 96) for i in range(97)], .0125, STEEL)
    for q in (a, b): kit.rod(q + Vector((0, 0, -.015)), q + Vector((0, 0, .05)), .016, STEEL, 10)
    n = 15
    for i in range(n):
        q = hang((i + .6 + rr(-.06, .06)) / n)
        down = Vector((rr(-.1, .1), rr(-.1, .1), -1)).normalized()
        kit.turned(q + Vector((0, 0, .016)), down, [(0, 0), (0, .016), (.02, .021), (.07, .024), (.078, .021), (.078, 0)], STEEL, 12)
        kit.turned(q + down * .058, down, [(0, .014), (.012, .018), (.03, .029), (.05, .034), (.068, .031), (.082, .02), (.088, .008), (.089, 0)], BULB, 14)
    kit.done(name)

# A Newtonian reflector on an equatorial mount: open at the top, mirror at the bottom, and the
# eyepiece at the side near the open end.
kit = Kit()
aim = Vector((-.6, -.5, .62)).normalized()
hub = Vector((.47, -.13, 1.2))
over = (aim.cross(Vector((0, 0, 1)))).normalized()  # level, at right angles to the tube
top_ = over.cross(aim).normalized()
seat = hub + Vector((0, 0, .13))
mid = seat + top_ * .1
foot, L, R = mid - aim * .34, .7, .083
kit.turned(foot, aim, [(.02, R), (L - .01, R), (L, R - .003), (L, R - .007), (L - .04, R - .007), (.03, R - .007), (.03, 0)], STEEL, 36)
for t, wide in ((.0, .045), (L - .03, .034)):  # the two end rings
    kit.turned(foot + aim * t, aim, [(0, R - .006), (0, R + .004), (.005, R + .007), (wide - .005, R + .007), (wide, R + .004), (wide, R - .006)], ALU, 36)
kit.turned(foot, aim, [(-.006, 0), (-.006, R - .01), (.0, R - .003), (.006, R - .003)], STEEL, 36)
for k in range(3):  # screws that set the mirror
    x = k * math.tau / 3
    at = foot + (over * math.cos(x) + top_ * math.sin(x)) * R * .62
    kit.rod(at, at - aim * .028, .011, ALU, 10)
kit.turned(foot + aim * .05, aim, [(0, 0), (.004, R * .5), (.01, R * .86)], SILVER, 30)
cross = foot + aim * (L - .085)
for k in range(4):  # the thin arms and the small slanted mirror in the mouth
    x = k * math.tau / 4 + .78
    kit.rod(cross, cross + (over * math.cos(x) + top_ * math.sin(x)) * (R - .006), .0022, STEEL, 5)
kit.rod(cross + aim * .018, cross - aim * .012, .019, STEEL, 16)
kit.turned(cross - aim * .03, (aim + over).normalized(), [(0, 0), (.001, .018), (.004, .018)], SILVER, 16)
# Focuser with its two wheels and the eyepiece.
side = (over * .86 + top_ * .5).normalized()
base = foot + aim * (L - .1) + side * (R - .004)
kit.turned(base, side, [(0, .036), (.008, .036), (.012, .027), (.045, .026), (.047, .021), (.082, .02), (.084, .024), (.096, .024), (.098, .017), (.122, .018), (.127, .014), (.127, 0)], STEEL, 20)
wheel = aim
for z in (-1, 1):
    kit.rod(base + side * .03 + wheel * z * .02, base + side * .03 + wheel * z * .046, .004, ALU, 8)
    kit.rod(base + side * .03 + wheel * z * .044, base + side * .03 + wheel * z * .06, .014, ALU, 14)
# The little finder beside it, on two feet.
fs = (side * .35 + top_ * .94).normalized(); fb = foot + aim * (L - .28) + fs * (R + .045)
kit.turned(fb, aim, [(0, 0), (0, .009), (.02, .01), (.022, .013), (.05, .013), (.06, .012), (.15, .012), (.165, .019), (.2, .019), (.2, .015), (.19, .0)], STEEL, 16)
for t in (.07, .13):
    kit.rod(fb + aim * t - fs * .046, fb + aim * t, .005, ALU, 8)
    kit.turned(fb + aim * (t - .006), aim, [(0, .012), (0, .018), (.012, .018), (.012, .012)], ALU, 16)
# Two rings round the tube with their bolts, on a rail.
for t in (.23, .43):
    at = foot + aim * t
    kit.turned(at, aim, [(0, R - .001), (0, R + .01), (.022, R + .01), (.022, R - .001)], CREAM, 36)
    kit.rod(at + aim * .011 + top_ * (R + .004), at + aim * .011 + top_ * (R + .026), .007, ALU, 8)
    kit.rod(at + aim * .011 - top_ * (R + .018), at + aim * .011 - top_ * R, .014, STEEL, 10)
kit.rod(foot + aim * .19 - top_ * (R + .02), foot + aim * .49 - top_ * (R + .02), .011, ALU, 8)
# The mount: a tilted axis, across it the other axis with its weights, and two slow-motion stems.
kit.turned(hub - Vector((0, 0, .06)), (0, 0, 1), [(0, 0), (0, .05), (.006, .055), (.028, .055), (.034, .04), (.07, .034), (.08, .0)], STEEL, 20)
pole_ = (aim * .5 + Vector((0, 0, 1)) - over * .15).normalized()
kit.rod(hub - pole_ * .035, hub + pole_ * .1, .03, STEEL, 18)
kit.turned(hub + pole_ * .012, pole_, [(0, .03), (0, .039), (.014, .039), (.014, .03)], ALU, 24)
decl = (-over * .9 - Vector((0, 0, 1)) * .5).normalized()
joint = hub + pole_ * .088
kit.rod(joint - decl * .05, joint + decl * .06, .024, STEEL, 16)
kit.rod(joint + decl * .05, joint + decl * .3, .007, ALU, 10)
kit.turned(joint + decl * .17, decl, [(0, .007), (0, .034), (.005, .04), (.04, .04), (.045, .034), (.045, .007)], STEEL, 22)
kit.turned(joint + decl * .228, decl, [(0, .007), (0, .03), (.005, .035), (.03, .035), (.035, .03), (.035, .007)], STEEL, 22)
kit.rod(joint + decl * .3, joint + decl * .312, .012, STEEL, 10)
for d, w in ((aim - Vector((0, 0, .9)), .17), (-aim + over * .6, .13)):
    d = d.normalized(); kit.rod(hub + d * .03, hub + d * w, .004, ALU, 6); kit.rod(hub + d * w, hub + d * (w + .035), .009, STEEL, 10)
# Three legs of two lengths, with clamps, feet, and a tray between them.
feet = [Vector((.16, -.42, .222)), Vector((.37, .27, .222)), Vector((.87, -.2, .222))]
knees = []
for q in feet:
    d = (q - hub); d.z = 0; d.normalize()
    head = hub + d * .045 - Vector((0, 0, .045)); knee = head.lerp(q, .56 + rr(-.03, .03)); way = (q - head).normalized(); sid = way.cross(Vector((0, 0, 1))).normalized()
    for z in (-1, 1): kit.rod(head + sid * .018 * z, knee + sid * .016 * z, .0095, ALU, 10)
    kit.rod(head - sid * .032, head + sid * .032, .013, STEEL, 10)
    kit.rod(head.lerp(q, .3), q, .0085, ALU, 10)
    kit.rod(knee - way * .03, knee + way * .03, .02, STEEL, 12)
    kit.rod(knee + d * .015, knee + d * .045, .009, STEEL, 8)
    kit.rod(q - way * .05, q, .015, STEEL, 10, .019)
    knees.append(head.lerp(q, .5))
tray = sum(knees, Vector()) / 3
for q in knees: kit.rod(tray, q, .006, ALU, 8)
kit.turned(tray - Vector((0, 0, .008)), (0, 0, 1), [(0, 0), (0, .088), (.004, .092), (.018, .092), (.018, .086), (.008, .084), (.008, 0)], STEEL, 24)
for k in range(2): kit.rod(tray + Vector((.03 - k * .06, .03, 0)), tray + Vector((.03 - k * .06, .03, .035 + k * .01)), .012, [STEEL, ALU][k], 12)
kit.done('Teleskop')

print('POTS', len(seen), 'BEDS', len(beds))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='WEBP', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_animations=False)
