"""The café of the front page, made from the model of the game: soft edges, things a little out of
line as in real life, and every pot with a plant of its own kind.

  node scripts/situs/buka-glb.mjs public/models/winds-space-new.glb /tmp/polos.glb
  Blender -b --factory-startup -P scripts/situs/kafe.py -- /tmp/polos.glb /tmp/lembut.glb
  node scripts/situs/kemas-glb.mjs /tmp/lembut.glb public/situs/kafe.glb
"""
import math, random, re, sys
import bmesh, bpy
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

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
def trailing(p, out, long, tone=None):
    """A vine that hangs down from an edge, leaves left and right of it."""
    p, yaw = Vector(p), math.atan2(out[1], out[0])
    for k in range(int(long / .042)):
        q = p + Vector(out) * (.03 + .02 * math.sin(k * .8)) + Vector((-out[1], out[0], 0)) * (.03 * math.sin(k * .5 + p.y * 9)) - Vector((0, 0, k * .042))
        size = .5 + .5 * (1 - k * .042 / long)
        blade(q, yaw + (1 if k % 2 else -1) * rr(.5, 1.2), rr(-.2, .3), rr(.07, .1) * size, rr(.024, .034) * size, rr(.7, 1.2), heart_, tone or mix(G['mid'], G['fresh'], rr(0, 1)), fold=.12, rows=5)
# Over the edge of the terrace and the walls, each bunch of its own length.
for y in (-4.85, -4.72, -4.6, -3.55, -3.45, -2.3, -2.2, -2.08): trailing((-4.8, y, 2.98), (-1, 0, 0), rr(.25, .8))
for x in (-2.85, -2.75, -2.62, -.05, .05, .18, .3, 1.1, 1.2): trailing((x, 5.76, 1.72), (0, 1, 0), rr(.2, .75))
for x in (-.75, -.6, -.5, 3.6, 3.72, 3.85): trailing((x, -5.02, 2.02), (0, -1, 0), rr(.25, .8))
for y in (.9, 1.02, 3.3, 3.4, 3.52, 5.3, 5.42): trailing((-3.0 if y > 1.5 else -.95, y, 2.5), (-1, 0, 0), rr(.15, .45))
# Weeds in the joints, along the feet of walls and on the roofs.
for i in range(70):
    x, y, z = [(rr(-5.2, 4), -5.04, .0), (rr(-3, 1.3), 5.78, .0), (-5.28, rr(-4.5, 5.4), .5 if i % 2 else .02), (rr(-1.8, 4.2), rr(-5.1, -1.8), None), (rr(-2.6, 1), rr(1.4, 5.5), None)][i % 5]
    if z is None:
        hit = scene.ray_cast(bpy.context.evaluated_depsgraph_get(), Vector((x, y, 9)), Vector((0, 0, -1)))
        if not hit[0] or not hit[4].name.startswith('Plane.00'): continue
        z = hit[1].z + .02
    for k in range(roll.choice((4, 6, 8))):
        blade((x + rr(-.03, .03), y + rr(-.02, .02), z), rr(0, 6.28), rr(.7, 1.4), rr(.07, .17), .008, rr(.3, 1.2), strap, mix(G['mid'], G['fresh'], rr(0, 1)), rows=3)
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
for i in range(205):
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
    for k in range(roll.choice((3, 4, 4))):
        yaw, rise, long = k * 2.4 + rr(-.4, .4), rr(-.1, .9), rr(.3, .5)
        q, ang, young = Vector(p), rise, roll.random() < .16
        for n in range(8):
            q = q + (Vector((math.cos(yaw), math.sin(yaw), 0)) * math.cos(ang) + Vector((0, 0, math.sin(ang)))) * (long / 8)
            ang -= .24
            if n < 2 or roll.random() < .1 or not free(q + Vector((0, 0, -.2))): continue
            first = len(verts)
            tone = mix(DARK, GREEN, min(1, max(0, .42 + (q.z - c[2]) / h[2] * .34 + (q.z - 4) * .1 + rr(-.25, .3))))
            if young and n > 4: tone = mix(tone, LIGHT, .8)
            elif roll.random() < .012: tone = G['yellow']
            # Left and right along the twig by turns, each one hanging from its stalk.
            blade(q, yaw + (1.0 if n % 2 else -1.0) * rr(.6, 1.2), ang + rr(-.5, .1), rr(.2, .33), rr(.042, .06),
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
    def __init__(self): self.v, self.f, self.m, self.mats, self.c = [], [], [], [], []
    def paint(self, mat):
        """The number of a material; '#rrggbb' is paint. Then `dry` after the corners are there."""
        self.wet = rgb(mat[1:]) if mat[0] == '#' else (1, 1, 1)
        if mat[0] == '#': mat = 'Cat'
        if mat not in self.mats: self.mats.append(mat)
        return self.mats.index(mat)
    def dry(self): self.c += [(*self.wet, 1)] * (len(self.v) - len(self.c))
    def turned(self, a, way, profile, mat, seg=20, flat=None):
        """`profile`: (along, radius) from `a` in the direction `way`."""
        a, way = Vector(a), Vector(way).normalized()
        side = way.cross(Vector((.21, .33, .92))).normalized(); up = way.cross(side)
        which = self.paint(mat)
        first = len(self.v)
        for t, rad in profile:
            for k in range(seg):
                x = (k + .5) * math.tau / seg
                self.v.append(a + way * t + (side * math.cos(x) + up * math.sin(x)) * max(rad, .0002))
        self.dry()
        for i in range(len(profile) - 1):
            for k in range(seg):
                b, n = first + i * seg, (k + 1) % seg
                self.f.append((b + k, b + n, b + seg + n, b + seg + k)); self.m.append(which)
    def rod(self, a, b, rad, mat, seg=14, end=None):
        a, b = Vector(a), Vector(b); n = (b - a).length; e = min(rad * .35, n * .2); z = end or rad
        self.turned(a, b - a, [(0, 0), (0, rad - e), (e, rad), (n - e, z), (n, z - min(e, z * .4)), (n, 0)], mat, seg)
    def tube(self, points, rad, mat, seg=7):
        """A wire along many points, without a kink."""
        which = self.paint(mat)
        first = len(self.v)
        for i, p in enumerate(points):
            way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            side = way.cross(Vector((0, 0, 1))).normalized(); up = side.cross(way)
            for k in range(seg):
                x = k * math.tau / seg
                self.v.append(p + (side * math.cos(x) + up * math.sin(x)) * rad)
        self.dry()
        for i in range(len(points) - 1):
            for k in range(seg):
                b, n = first + i * seg, (k + 1) % seg
                self.f.append((b + k, b + seg + k, b + seg + n, b + n)); self.m.append(which)
    def slab(self, at, half, mat, axes, rough=0):
        """A board or box, its corners a little off."""
        which, at, first = self.paint(mat), Vector(at), len(self.v)
        for x in (-1, 1):
            for y in (-1, 1):
                for z in (-1, 1):
                    q = at + axes[0] * (x * half[0]) + axes[1] * (y * half[1]) + axes[2] * (z * half[2])
                    self.v.append(q + Vector((rr(-rough, rough), rr(-rough, rough), rr(-rough, rough) * .5)))
        self.dry()
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.f.append(tuple(first + n for n in f)); self.m.append(which)
    def sheet(self, rows, mat):
        """Cloth: rows of points, seen from both sides."""
        which, first, n = self.paint(mat), len(self.v), len(rows[0])
        for back in (0, .006): self.v += [p + Vector((back, 0, 0)) for row in rows for p in row]
        self.dry(); half = len(rows) * n
        for i in range(len(rows) - 1):
            for k in range(n - 1):
                a = first + i * n + k; f = (a, a + 1, a + n + 1, a + n)
                self.f += [f, tuple(x + half for x in reversed(f))]; self.m += [which, which]
    def done(self, name):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in self.v], [], self.f)
        for m in self.mats: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
        if 'Cat' in self.mats:
            ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', [x for c in self.c for x in c])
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

# ---- what gathers on and around a building over the years -------------------------------------------
# Painted pieces carry a colour of their own ('#rrggbb'); `Kit` gives them the material 'Cat'.
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
def tinted(h, by=.12):
    k = 1 + rr(-by, by)
    return '#' + ''.join('%02x' % max(0, min(255, int(int(h[i:i + 2], 16) * k + rr(-5, 5)))) for i in (1, 3, 5))
def sagging(a, b, sag, n=28):
    a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / n) - Z * (sag * 4 * (i / n) * (1 - i / n)) for i in range(n + 1)]
def rounded(points, n=6):
    """A bent pipe: the corners of the line are rounded."""
    points = [Vector(p) for p in points]; out = [points[0]]
    for a, b, c in zip(points, points[1:], points[2:]):
        r = min(.07, (a - b).length * .45, (c - b).length * .45)
        p, q = b + (a - b).normalized() * r, b + (c - b).normalized() * r
        out += [p.lerp(b, t / n).lerp(b.lerp(q, t / n), t / n) for t in range(n + 1)]
    return out + [points[-1]]
def surface(name):
    me = bpy.data.objects[name].data
    return BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])

def shingled(name, tones, wide, long, seed):
    """Wooden shingles over a roof, one by one, wherever there is roof under all of a piece."""
    tree, kit = surface(name), Kit()
    me = bpy.data.objects[name].data
    lo = [min(v.co[i] for v in me.vertices) for i in range(2)]; hi = [max(v.co[i] for v in me.vertices) for i in range(2)]
    def top(x, y):
        hit = tree.ray_cast(Vector((x, y, 9)), -Z)
        return hit[0].z if hit[0] and hit[1].z > .8 else None
    rows, cols = round((hi[0] - lo[0]) / long), round((hi[1] - lo[1]) / wide)
    long, wide = (hi[0] - lo[0]) / rows, (hi[1] - lo[1]) / cols
    for r in range(rows):
        for c in range(-1, cols + 1):
            x = hi[0] - (r + .5) * long
            y = lo[1] + (c + .5 + (.5 if r % 2 else 0)) * wide
            y0, y1 = max(lo[1] + .01, y - wide / 2), min(hi[1] - .01, y + wide / 2)
            if y1 - y0 < wide * .3: continue
            at = [top(x + a * long * .44, y_) for a in (-1, 1) for y_ in (y0 + .03, y1 - .03)]
            if None in at or roll.random() < .012: continue
            high, low = (at[0] + at[1]) / 2, (at[2] + at[3]) / 2
            if abs(high - low) > .2: continue
            way = Vector((long * .88, 0, low - high)).normalized()
            turn = Matrix.Rotation(math.radians(rr(-2.2, 2.2) if roll.random() < .85 else rr(-7, 7)), 3, 'Z')
            u, v = turn @ way, turn @ Y
            tilt = (u + Z * .05).normalized()
            n = u.cross(v).normalized()
            centre = Vector((x + rr(-.02, .02), (y0 + y1) / 2, (high + low) / 2)) + n * (.022 + rr(0, .014))
            kit.slab(centre, (long * .59, (y1 - y0) / 2 - rr(.002, .009), .011), tinted(roll.choice(tones), .1), (Vector((u.x, u.y, u.z + .035)).normalized(), v, n), .006)
    kit.done('Sirap ' + seed)
    return top
over_top = shingled('Plane.006', ['#4a5650', '#3f4a47', '#55635a', '#46524b', '#5d6258', '#6a5f50'], .33, .43, 'atas')
yard_top = shingled('Plane.008', ['#c98f4a', '#bd8040', '#d59d57', '#b47539', '#a96a38', '#cf9a5f', '#9c6a45'], .36, .46, 'halaman')

def cooler(kit, at, out, pipe):
    """The outside unit of an air conditioner on its two brackets."""
    at, out = Vector(at), Vector(out); side = out.cross(Z).normalized(); body = tinted('#d9d2bd', .04)
    face = at + out * .135
    kit.slab(at, (.3, .13, .2), body, (side, out, Z), .006)
    kit.slab(at + Z * .205, (.315, .145, .012), tinted('#c4bda8', .04), (side, out, Z), .003)
    hub = face - side * .08
    kit.turned(hub, out, [(0, .165), (.012, .165), (.014, .15), (.004, .148), (.002, 0)], '#3b403e', 26)
    for r in (.05, .09, .13):
        kit.tube([hub + out * .014 + (side * math.cos(a) + Z * math.sin(a)) * r for a in [k * math.tau / 24 for k in range(25)]], .0035, '#8f8b7e', 5)
    for k in range(6):
        a = k * math.tau / 6; kit.rod(hub + out * .012, hub + out * .012 + (side * math.cos(a) + Z * math.sin(a)) * .155, .004, '#8f8b7e', 5)
    kit.rod(hub, hub + out * .02, .026, '#55584f', 12)
    for k in range(6): kit.slab(face + side * .2 + Z * (.13 - k * .035), (.06, .004, .006), '#a8a18d', (side, out, Z), .001)
    for s in (-1, 1):
        kit.slab(at + side * s * .2 - Z * .215, (.014, .16, .012), '#5c4a3d', (side, out, Z), .002)
        kit.rod(at + side * s * .2 - Z * .22 + out * .12, at + side * s * .2 - Z * .38 - out * .13, .009, '#5c4a3d', 6)
    for k, d in enumerate((0, .03)):
        kit.tube(rounded([at + side * (.31 + 0 * d) - Z * (.1 + d), at + side * (.37 + d) - Z * (.1 + d)] + [Vector(p) + side * d for p in pipe]), .011, ['#d8d3c4', '#6d5a49'][k], 7)
def paper(kit, at, out, w, h, tones, seed):
    """A bill on a wall: only shapes, no words."""
    at, out = Vector(at), Vector(out); side = out.cross(Z).normalized(); a = math.radians(rr(-4, 4))
    u, v = side * math.cos(a) + Z * math.sin(a), Z * math.cos(a) - side * math.sin(a)
    kit.slab(at, (w / 2, .004, h / 2), tinted(tones[0], .04), (u, out, v), .004)
    f = at + out * .006
    if seed % 3 == 0:
        kit.turned(f + v * h * .14, out, [(0, 0), (.002, w * .27), (0, w * .28)], tones[1], 18)
        for k in range(3): kit.slab(f - v * h * (.2 + k * .09), (w * (.34 - k * .07), .002, h * .018), tones[2], (u, out, v), 0)
    elif seed % 3 == 1:
        kit.slab(f + v * h * .17, (w * .38, .002, h * .22), tones[1], (u, out, v), .003)
        for k in range(4): kit.slab(f - v * h * (.14 + k * .08) - u * w * .05 * (k % 2), (w * .33, .002, h * .014), tones[2], (u, out, v), 0)
    else:
        for k in range(3): kit.slab(f + v * h * (.28 - k * .27), (w * .36, .002, h * .09), tones[1 + k % 2], (u, out, v), .003)
    for s in (-1, 1): kit.slab(f + v * h * .47 + u * s * w * .42, (.016, .003, .009), '#d9c98f', (u, out, v), .002)
def meter(kit, at, out, h=.15):
    at, out = Vector(at), Vector(out); side = out.cross(Z).normalized()
    kit.slab(at, (h * .68, .045, h), tinted('#b9b6a4', .05), (side, out, Z), .004)
    kit.turned(at + out * .046 + Z * h * .3, out, [(0, h * .44), (.02, h * .42), (.026, h * .3), (.027, 0)], '#4b5552', 18)
    kit.slab(at + out * .047 - Z * h * .5, (h * .4, .004, h * .17), '#8d4a35', (side, out, Z), .002)
def lampshade(kit, at, out):
    """An enamel wall lamp on a bent arm."""
    at, out = Vector(at), Vector(out); head = at + out * .26 + Z * .02
    kit.turned(at, out, [(0, 0), (0, .045), (.015, .04), (.02, 0)], '#2f4a3c', 14)
    kit.tube(rounded([at, at + out * .08 + Z * .1, at + out * .24 + Z * .12, head]), .01, '#2f4a3c', 7)
    kit.turned(head + Z * .02, -Z, [(0, 0), (0, .03), (.03, .04), (.075, .12), (.082, .122), (.078, .112), (.035, .03), (.035, 0)], '#2f5a44', 20)

kit, FRONT, RIGHT, LEFT = Kit(), -X, -Y, Y
# The long wall at the right.
cooler(kit, (.05, -5.15, 3.57), RIGHT, [(-.83, -5.02, 3.47), (-.83, -5.02, 2.1), (-.83, -5.03, .15)])
cooler(kit, (3.25, -5.17, 1.5), RIGHT, [(2.7, -5.03, 1.2), (2.7, -5.03, .15)])
kit.tube(rounded([(-.93, -5.16, 4.0), (-.93, -5.05, 3.85), (-.93, -5.05, 2.15), (-1.12, -5.04, 1.95), (-1.12, -5.05, .1)]), .034, '#7f9287', 10)
for z in (3.4, 2.6, 1.5, .7): kit.slab((-.93 if z > 2 else -1.12, -5.03, z), (.05, .04, .012), '#5b6a61', (X, Y, Z), .002)
meter(kit, (-.3, -5.04, 1.62), RIGHT); meter(kit, (-.06, -5.035, 1.56), RIGHT, .1)
kit.tube(rounded([(-.3, -5.02, 1.76), (-.3, -5.02, 1.98), (-.75, -5.02, 2.02), (-.8, -5.02, 3.7)]), .009, '#3a3d3a', 6)
kit.tube(sagging((-.06, -5.03, 1.46), (2.68, -5.03, 1.2), .1), .006, '#3a3d3a', 5)
for k, (x, z, w, h) in enumerate([(-1.75, 1.35, .26, .36), (-1.45, 1.26, .2, .28), (.2, .95, .24, .33)]):
    paper(kit, (x, -5.0 if x < -1.2 else -5.005, z), RIGHT, w, h, [['#e8dcba', '#c0573d', '#4a4a42'], ['#c9dccb', '#2f5a44', '#e9b44c'], ['#e9b44c', '#f3ead0', '#54483c']][k], k)
lampshade(kit, (-2.05, -5.0, 1.8), RIGHT); lampshade(kit, (2.3, -5.0, 1.85), RIGHT)
# The wall at the left.
kit.tube(rounded([(-1.1, 5.66, 2.44), (-1.1, 5.8, 2.3), (-1.1, 5.8, .9), (-1.0, 5.8, .75), (-1.0, 5.8, .05)]), .03, '#8b9a8c', 10)
for z in (1.5, .5): kit.slab((-1.1 if z > 1 else -1.0, 5.775, z), (.045, .035, .011), '#5b6a61', (X, Y, Z), .002)
for k, (x, z, w, h) in enumerate([(-2.35, 1.08, .3, .42), (-1.98, 1.15, .22, .3), (-2.02, .78, .26, .2), (.35, 1.1, .28, .38)]):
    paper(kit, (x, 5.757, z), LEFT, w, h, [['#dfe3cc', '#3f7460', '#54483c'], ['#d98a4b', '#f3ead0', '#6b3b2a'], ['#f0e4c3', '#b5452f', '#3f7460'], ['#e9b44c', '#2f5a44', '#f3ead0']][k], k + 1)
meter(kit, (.85, 5.79, 1.2), LEFT, .12)
kit.tube(rounded([(.85, 5.77, 1.32), (.85, 5.77, 1.62), (-.6, 5.77, 1.58), (-1.06, 5.77, 1.62)]), .008, '#3a3d3a', 6)
lampshade(kit, (-.35, 5.75, 1.4), LEFT)
# The wall of the upper room over the courtyard.
meter(kit, (-.82, -1.825, 2.72), LEFT, .11)
kit.tube(rounded([(-.82, -1.85, 2.83), (-.82, -1.85, 3.85), (-1.0, -1.8, 4.0)]), .008, '#2e302e', 6)
lampshade(kit, (-.74, -1.86, 3.35), LEFT)

# On the roof: an aerial, a dish and a tank for water.
def mast(x, y, h, lean=.03):
    a = Vector((x, y, over_top(x, y) or 4.1)); b = a + Vector((lean * h, lean * h * .6, h))
    kit.rod(a - Z * .02, b, .014, '#6f6a60', 8); kit.slab(a + Z * .03, (.06, .06, .012), '#57524a', (X, Y, Z), .004)
    return a, b
a, b = mast(-1.45, -2.15, 1.35)
for end in ((-1.9, -2.9), (-.95, -2.6)):
    z = over_top(*end)
    if z: kit.tube(sagging(a.lerp(b, .7), (*end, z + .02), .015, 8), .004, '#3a3d3a', 4)
boom = Vector((-.55, .84, .04)).normalized(); cross = boom.cross(Z).normalized()
kit.rod(b - boom * .42, b + boom * .48, .008, '#8b877b', 6)
for k in range(8):
    q, l = b + boom * (-.4 + k * .12), .3 - k * .022
    d = (cross + Z * rr(-.07, .07)).normalized(); kit.rod(q - d * l, q + d * l * rr(.75, 1), .005, '#8b877b', 5)
kit.rod(a.lerp(b, .78) - cross * .24, a.lerp(b, .78) + cross * .24, .006, '#8b877b', 5)
a, b = mast(-1.5, -4.75, .55, -.04)
look_ = Vector((-.5, -.45, .74)).normalized()
kit.turned(b + look_ * .02, look_, [(0, 0), (.012, .12), (.05, .24), (.1, .33), (.108, .335), (.1, .322), (.058, .23), (.022, .115), (.012, 0)], '#a9a596', 30)
for k in range(3):
    t = k * math.tau / 3; s_ = look_.cross(Z).normalized(); u_ = s_.cross(look_)
    kit.rod(b + look_ * .11 + (s_ * math.cos(t) + u_ * math.sin(t)) * .32, b + look_ * .4, .005, '#6f6a60', 5)
kit.rod(b + look_ * .36, b + look_ * .44, .022, '#8d4a35', 10)
c = Vector((3.35, -4.35, 0)); base = (over_top(c.x, c.y) or 3.7) + .3
for sx in (-1, 1):
    for sy in (-1, 1):
        q = c + Vector((sx * .25, sy * .25, 0)); kit.rod(Vector((q.x, q.y, (over_top(q.x, q.y) or 3.7) - .02)), Vector((q.x, q.y, base)), .016, '#6b5245', 6)
    kit.rod(c + Vector((sx * .25, -.25, base - .05)), c + Vector((sx * .25, .25, base - .28)), .008, '#6b5245', 5)
for k in range(5): kit.slab(c + Vector((-.26 + k * .13, 0, base + .012)), (.055, .32, .014), tinted('#7d5f47', .12), (X, Y, Z), .004)
kit.turned(c + Z * (base + .026), Z, [(0, 0), (0, .25), (.02, .265), (.1, .262), (.11, .272), (.13, .272), (.14, .262), (.26, .262), (.27, .272), (.29, .272), (.3, .262), (.42, .26), (.5, .2), (.53, .1), (.535, .095), (.565, .095), (.575, .08), (.58, 0)], '#c9793f', 30)
kit.tube(rounded([c + Vector((0, -.27, base + .08)), c + Vector((0, -.4, base + .08)), c + Vector((.3, -.76, base - .3)), (3.86, -5.03, 3.3), (3.86, -5.03, .1)]), .012, '#d8d3c4', 7)

# On the pole: a box, straps, a coil of spare cable, and a lamp over the street.
pole = Vector((-2.45, -.69, 0))
kit.slab(pole + Vector((-.2, 0, 3.15)), (.07, .12, .19), '#8c958b', (X, Y, Z), .006)
kit.slab(pole + Vector((-.2, 0, 3.36)), (.09, .14, .012), '#6b746b', (X, Y, Z), .003)
kit.slab(pole + Vector((-.275, .03, 3.12)), (.004, .035, .05), '#d9a63a', (X, Y, Z), .002)
for z in (3.05, 3.26, 4.35, 5.2): kit.turned(pole + Z * z, Z, [(0, .1), (0, .152), (.03, .152), (.03, .1)], '#5c615b', 20)
for k in range(5):
    r = .17 + k * .012
    kit.tube([pole + Vector((-.15 - .01 * k, math.cos(t) * r, 4.55 + math.sin(t) * r * 1.15)) for t in [n * math.tau / 26 + k for n in range(27)]], .009, '#2e302e', 5)
kit.tube(rounded([pole + Vector((-.1, .05, 4.9)), pole + Vector((-.14, .06, 4.4)), pole + Vector((-.15, .06, 3.34))]), .009, '#2e302e', 5)
arm_ = [pole + Vector((-.1, 0, 4.9)), pole + Vector((-.3, 0, 5.25)), pole + Vector((-.95, 0, 5.38)), pole + Vector((-1.15, 0, 5.34))]
kit.tube(rounded(arm_, 8), .02, '#6c746d', 8)
kit.turned(arm_[-1] + Z * .05, (-.25, 0, -1), [(0, 0), (.0, .05), (.05, .075), (.09, .15), (.1, .15), (.092, .13), (.05, .05), (.05, 0)], '#59625c', 20)
# Wires from the pole to the house, none as taut as the next.
for p, q, s in (((-2.38, -.8, 6.3), (-1.02, -1.8, 4.02), .32), ((-2.4, -.8, 6.15), (-1.0, -1.8, 3.98), .5), ((-2.42, -.55, 5.9), (-1.49, 5.2, 2.5), .55)):
    kit.tube(sagging(p, q, s), .0085, '#2e302e', 5)

# The edge of the terrace: a striped valance with a wavy hem, a little faded.
n, y0, y1 = 20, -4.98, -1.92
for k in range(n):
    w = (y1 - y0) / n; y = y0 + (k + .5) * w; fall = .2 + rr(-.012, .012)
    tone = tinted('#3d6a50' if k % 2 else '#efe6cf', .07); out_ = .06 + .012 * math.sin(k * 1.7)
    kit.sheet([[Vector((-4.755 - out_ * t - .01 * math.sin(s * math.pi), y + (s - .5) * w, 2.45 - (fall + (.035 * math.sin(s * math.pi) if t == 1 else 0)) * t)) for s in (0, .25, .5, .75, 1)] for t in (0, .5, 1)], tone)
# Crates, a can and a bucket where somebody put them down.
dg = bpy.context.evaluated_depsgraph_get()
def ground(x, y, under=1.0):
    hit = scene.ray_cast(dg, Vector((x, y, under)), -Z); return hit[1].z if hit[0] else 0
def crate(x, y, turn, tone, on=None, h=.2):
    z = on if on is not None else ground(x, y); u = Vector((math.cos(turn), math.sin(turn), 0)); v = Z.cross(u)
    for s in (-1, 1):
        for k in range(3):
            up = Z * (z + .035 + k * h * .33)
            kit.slab(Vector((x, y, 0)) + up + v * s * .13, (.2, .009, .026), tinted(tone), (u, v, Z), .004)
            kit.slab(Vector((x, y, 0)) + up + u * s * .19, (.009, .125, .026), tinted(tone), (u, v, Z), .004)
        for t in (-1, 1): kit.slab(Vector((x, y, z + h / 2)) + u * s * .175 + v * t * .115, (.014, .014, h / 2), tinted(tone), (u, v, Z), .003)
    kit.slab(Vector((x, y, z + .015)), (.19, .125, .008), tinted(tone), (u, v, Z), .003)
    return z + h
up = crate(1.05, 1.18, .2, '#b0834f'); crate(1.07, 1.2, .55, '#9a6c43', up)
crate(-3.35, -.3, 1.3, '#a87c4c')
x, y = -4.45, 1.75; z = ground(x, y)
kit.turned((x, y, z), Z, [(0, 0), (0, .085), (.01, .09), (.16, .08), (.17, .082), (.172, .06), (.15, .055), (.14, 0)], '#4f7f78', 20)
kit.tube(rounded([(x + .07, y, z + .04), (x + .16, y, z + .12), (x + .23, y, z + .21)]), .014, '#4f7f78', 8); kit.rod((x + .225, y, z + .2), (x + .255, y, z + .225), .018, '#3f6862', 12, .034)
kit.tube([Vector((x - .02 - math.sin(t) * .1, y, z + .1 + math.cos(t) * .1)) for t in [k * math.pi / 12 for k in range(-2, 13)]], .008, '#3f6862', 6)
x, y = -2.95, .85; z = ground(x, y)
kit.turned((x, y, z), Z, [(0, 0), (0, .09), (.2, .115), (.205, .122), (.215, .122), (.215, .11), (.03, .08), (.03, 0)], '#b5573c', 22)
kit.tube([Vector((x + .03 + .05 * math.sin(t), y + math.cos(t) * .118, z + .205 + .03 * math.sin(t))) for t in [k * math.pi / 12 for k in range(13)]], .005, '#6f6a60', 5)
kit.done('Benda kecil')

print('POTS', len(seen), 'BEDS', len(beds))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='WEBP', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_animations=False)
