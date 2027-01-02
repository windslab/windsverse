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
GONE = re.compile(r'^jalan poros|^WS_Cup(\.|$)|^WS_Plywood_Panel_Seam|^WS_Seating_String_Cable|^WS_Courtyard_String_Socket|^[Ll]ampu gantung|^WS_Telescope|^WS_Tree_Fairy|^Pasui|^Cube\.041|^mesin kopi|^meja atas \d|^WS_(Back|Rear)_Bench_Cushion')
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
    mat = bpy.data.materials.get(material) or bpy.data.materials.new(material); mat.use_backface_culling = False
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
        blade(q, yaw + (1 if k % 2 else -1) * rr(.5, 1.2), rr(-.2, .3), rr(.07, .1) * size, rr(.024, .034) * size, rr(.7, 1.2), heart_, tone or mix(G['mid'], G['fresh'], rr(0, 1)), fold=.12, rows=4)
# Over the edge of the terrace and the walls, each bunch of its own length.
SOLID = [(o.name, BVHTree.FromPolygons([v.co for v in o.data.vertices], [tuple(q.vertices) for q in o.data.polygons]))
         for o in scene.objects if o.type == 'MESH' and re.match(r'^(Area bar|meja atas luar|Plane\.00[1678]|Cube\.013|Cube\.003|floor lantai 2)', o.name)]
hung = trailing
def trailing(p, out, long, tone=None):
    """Only from something that is really there: the vine moves to the nearest edge, or does not grow."""
    p = Vector(p); near = min((t.find_nearest(p) for _, t in SOLID), key=lambda h: h[3] if h[0] else 9)
    if near[3] > .3: return
    if near[3] > .05: p = near[0] + Vector(out) * .012
    hung(p, out, long, tone)
for y in (-4.85, -4.72, -4.6, -3.9, -3.55, -3.45, -2.9, -2.3, -2.2, -2.08): trailing((-4.8, y, 2.98), (-1, 0, 0), rr(.25, .6))
# A hedge of them lies on the edge over the counter and spills down in bunches, long at the corners.
for i in range(78):
    y = -5.06 + i * .0357 + rr(-.02, .02); share = abs(y + 3.7) / 1.36
    trailing((-4.94, y, 2.3 + rr(-.02, .03)), (-1, 0, 0), (.14 if i % 2 else .22) + .3 * (math.sin(y * 5.1) * .5 + .5) * rr(.5, 1.2) + .42 * share ** 5 * rr(.5, 1.2))
    for k in range(2): blade((-4.9 + rr(-.03, .1), y, 2.27), rr(0, 6.28), rr(.4, 1.3), rr(.08, .13), rr(.028, .038), rr(.8, 1.5), heart_, mix(G['mid'], G['fresh'], rr(0, 1)), fold=.12, rows=4)
# Round the corner: long ones left and right of the logo, short ones over it.
for i in range(34):
    x = -4.9 + i * .086 + rr(-.02, .02); over = -3.75 < x < -2.4
    trailing((x, -5.12, 2.3 + rr(-.02, .03)), (0, -1, 0), rr(.1, .26) if over else rr(.2, 1.05))
# Long ones from the floor of the terrace, in front of its posts.
for y, x in ((-2.12, -4.72), (-2.02, -4.72), (-1.95, -4.72)): trailing((x, y, 2.42), (-1, 0, 0), rr(.7, 1.5))
for x in (-4.55, -4.45, -2.9, -2.78, -2.7): trailing((x, -1.87, 2.42), (0, 1, 0), rr(.5, 1.3))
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
    def __init__(self): self.v, self.f, self.m, self.mats, self.c, self.coat, self.u = [], [], [], [], [], 'Cat', []
    def paint(self, mat):
        """The number of a material; '#rrggbb' is paint. Then `dry` after the corners are there."""
        self.wet = rgb(mat[1:]) if mat[0] == '#' else (1, 1, 1)
        if mat[0] == '#': mat = self.coat
        if mat not in self.mats: self.mats.append(mat)
        return self.mats.index(mat)
    def dry(self): self.c += [(*self.wet, 1)] * (len(self.v) - len(self.c)); self.u += [(0, 0)] * (len(self.v) - len(self.u))
    def grained(self, first, axis, one, two):
        """Metres along the grain and across it, for the relief of wood; every board cut elsewhere."""
        p = self.v[first]; a, b = p.x * 7.3 + p.y * 3.1 + p.z * 5.7, p.x * 2.9 + p.y * 8.3 + p.z * 4.1
        for i in range(first, len(self.v)): q = self.v[i] - p; self.u[i] = (q.dot(axis) + a % 1, q.dot(one) + q.dot(two) + b % 1)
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
        k = max(range(3), key=lambda i: half[i]); self.grained(first, *[Vector(axes[(k + i) % 3]) for i in range(3)])
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            self.f.append(tuple(first + n for n in f)); self.m.append(which)
    def plate(self, points, off, mat):
        """A flat shape of any outline, as thick as `off`."""
        points, off = [Vector(p) for p in points], Vector(off); which, first, n = self.paint(mat), len(self.v), len(points)
        self.v += points + [p + off for p in points]; self.dry()
        axis = max((b - a for a, b in zip(points, points[1:] + points[:1])), key=lambda d: d.length).normalized(); out = off.normalized()
        self.grained(first, axis, axis.cross(out), out)
        for f in [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]:
            self.f.append(tuple(first + k for k in f)); self.m.append(which)
    def done(self, name):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in self.v], [], self.f)
        for m in self.mats: me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m))
        if self.coat in self.mats:
            ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', [x for c in self.c for x in c])
        if self.coat in ('Cat kayu', 'Cat sirap'):
            uv = me.uv_layers.new(name='UVMap')
            for l in me.loops: uv.data[l.index].uv = self.u[l.vertex_index]
        me.polygons.foreach_set('material_index', self.m)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces: f.smooth = True
        for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > .9)
        bm.to_mesh(me); bm.free()
        scene.collection.objects.link(bpy.data.objects.new(name, me))

STEEL, ALU, CREAM, BULB, SILVER = 'WS_Charcoal_Steel', 'WS_Brushed_Aluminium', 'WS_Painted_Cream_Metal', 'WS_Warm_Bulb', 'WS_Mirror_Silver'

def hanging(kit, q, down):
    """A socket and its bulb."""
    kit.turned(q + Vector((0, 0, .016)), down, [(0, 0), (0, .016), (.02, .021), (.07, .024), (.078, .021), (.078, 0)], STEEL, 12)
    kit.turned(q + down * .058, down, [(0, .014), (.012, .018), (.03, .029), (.05, .034), (.068, .031), (.082, .02), (.088, .008), (.089, 0)], BULB, 14)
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
        hanging(kit, q, down)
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
    tree, kit = surface(name), Kit(); kit.coat = 'Cat sirap'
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
def lampshade(kit, at, out, k=1):
    """An enamel wall lamp on a bent arm, `k` times the usual size."""
    at, out = Vector(at), Vector(out); head = at + (out * .26 + Z * .02) * k
    of = lambda *profile: [(a * k, b * k) for a, b in profile]
    kit.turned(at, out, of((0, 0), (0, .045), (.015, .04), (.02, 0)), '#2f4a3c', 14)
    kit.tube(rounded([at, at + (out * .08 + Z * .1) * k, at + (out * .24 + Z * .12) * k, head]), .01 * k, '#2f4a3c', 7)
    kit.turned(head + Z * .02 * k, -Z, of((0, 0), (0, .03), (.03, .04), (.075, .12), (.082, .122), (.078, .112), (.035, .03), (.035, 0)), '#2f5a44', 20)
    kit.turned(head - Z * .04 * k, -Z, of((0, 0), (.01, .02), (.03, .028), (.05, .018), (.056, 0)), 'WS_Warm_Bulb', 10)

kit, FRONT, RIGHT, LEFT = Kit(), -X, -Y, Y
# The long wall at the right.
cooler(kit, (.05, -5.15, 3.57), RIGHT, [(-.83, -5.02, 3.47), (-.83, -5.02, 2.1), (-.83, -5.03, .15)])
cooler(kit, (3.25, -5.17, 1.5), RIGHT, [(2.7, -5.03, 1.2), (2.7, -5.03, .15)])
kit.tube(rounded([(-.93, -5.16, 4.0), (-.93, -5.05, 3.85), (-.93, -5.05, 2.15), (-1.12, -5.04, 1.95), (-1.12, -5.05, .1)]), .034, '#7f9287', 10)
for z in (3.4, 2.6, 1.5, .7): kit.slab((-.93 if z > 2 else -1.12, -5.03, z), (.05, .04, .012), '#5b6a61', (X, Y, Z), .002)
meter(kit, (1.3, -5.035, 1.5), RIGHT); meter(kit, (1.55, -5.03, 1.44), RIGHT, .1)
kit.tube(rounded([(1.3, -5.02, 1.64), (1.3, -5.02, 2.14), (-.72, -5.02, 2.14), (-.76, -5.02, 3.45)]), .009, '#3a3d3a', 6)
kit.tube(sagging((1.55, -5.03, 1.34), (2.68, -5.03, 1.2), .1), .006, '#3a3d3a', 5)
for k, (x, z, w, h) in enumerate([(-1.75, 1.35, .26, .36), (-1.45, 1.26, .2, .28), (1.42, .92, .24, .33)]):
    paper(kit, (x, -5.0 if x < -1.2 else -5.005, z), RIGHT, w, h, [['#e8dcba', '#c0573d', '#4a4a42'], ['#c9dccb', '#2f5a44', '#e9b44c'], ['#e9b44c', '#f3ead0', '#54483c']][k], k)
lampshade(kit, (-3.07, -4.965, 1.8), RIGHT); lampshade(kit, (2.3, -5.0, 1.85), RIGHT)
# The wall at the left.
kit.tube(rounded([(-1.1, 5.66, 2.44), (-1.1, 5.8, 2.3), (-1.1, 5.8, .9), (-1.0, 5.8, .75), (-1.0, 5.8, .05)]), .03, '#8b9a8c', 10)
for z in (1.5, .5): kit.slab((-1.1 if z > 1 else -1.0, 5.775, z), (.045, .035, .011), '#5b6a61', (X, Y, Z), .002)
for k, (x, z, w, h) in enumerate([(-2.35, 1.08, .3, .42), (-1.98, 1.15, .22, .3), (-2.02, .78, .26, .2), (.35, 1.1, .28, .38)]):
    paper(kit, (x, 5.757, z), LEFT, w, h, [['#dfe3cc', '#3f7460', '#54483c'], ['#d98a4b', '#f3ead0', '#6b3b2a'], ['#f0e4c3', '#b5452f', '#3f7460'], ['#e9b44c', '#2f5a44', '#f3ead0']][k], k + 1)
meter(kit, (.85, 5.79, 1.2), LEFT, .12)
kit.tube(rounded([(.85, 5.77, 1.32), (.85, 5.77, 1.62), (-.6, 5.77, 1.58), (-1.06, 5.77, 1.62)]), .008, '#3a3d3a', 6)
lampshade(kit, (-.35, 5.75, 1.4), LEFT); lampshade(kit, (-2.5, 5.62, 1.38), RIGHT)
# The wall of the upper room over the courtyard.
meter(kit, (-.82, -1.825, 2.72), LEFT, .11)
kit.tube(rounded([(-.82, -1.85, 2.83), (-.82, -1.85, 3.85), (-1.0, -1.8, 4.0)]), .008, '#2e302e', 6)
lampshade(kit, (-.74, -1.86, 3.35), LEFT)
lampshade(kit, (-1.05, -4.82, 3.99), FRONT); lampshade(kit, (-1.05, -3.0, 3.99), FRONT)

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
kit.turned(arm_[-1] - Z * .04, -Z, [(0, 0), (.01, .03), (.03, .045), (.055, .03), (.065, 0)], 'WS_Warm_Bulb', 12)
# Wires from the pole to the house, none as taut as the next.
for p, q, s in (((-2.38, -.8, 6.3), (-1.02, -1.8, 4.02), .32), ((-2.4, -.8, 6.15), (-1.0, -1.8, 3.98), .5), ((-2.42, -.55, 5.9), (-1.49, 5.2, 2.5), .55)):
    kit.tube(sagging(p, q, s), .0085, '#2e302e', 5)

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
# ---- light after dark --------------------------------------------------------------------------------
def bulb(kit, at, r=.028):
    at = Vector(at); kit.turned(at + Z * r, -Z, [(0, 0), (r * .3, r * .7), (r, r), (r * 1.7, r * .7), (r * 2, 0)], BULB, 10)
# Over the terrace: three strings between the roof and two thin posts on the ledge.
kit = Kit()
ends = [Vector(p) for p in ((-1.95, -4.98, 4.18), (-4.66, -5.0, 4.0), (-4.66, -1.84, 4.05), (-1.95, -1.66, 4.14))]
for p in ends[1:3]:
    kit.rod((p.x, p.y, 3.0), p + Z * .04, .016, STEEL, 10); kit.slab((p.x, p.y, 3.03), (.045, .045, .01), STEEL, (X, Y, Z), .002)
for (a, b), n, sag in zip(zip(ends, ends[1:]), (8, 9, 8), (.3, .36, .26)):
    line = sagging(a, b, sag, 48); kit.tube(line, .009, STEEL)
    for i in range(n):
        t = (i + .5 + rr(-.08, .08)) / n * 48; q = line[int(t)].lerp(line[int(t) + 1], t % 1)
        kit.turned(q + Z * .012, (rr(-.08, .08), rr(-.08, .08), -1), [(0, 0), (0, .014), (.05, .02), (.056, .018), (.056, 0)], STEEL, 10); bulb(kit, q - Z * .072, .026)
kit.done('Lampu balkon')

# Round the trunk and out along the branches of the tree, wound by hand, never at the same pitch.
kit, bark = Kit(), surface('pohon pasui')
WAYS = [
    [(1.6, -1.83, .18), (1.65, -1.81, .5), (1.69, -1.62, .85), (1.72, -1.5, 1.2), (2.0, -1.66, 1.55), (2.05, -1.71, 1.9), (2.03, -1.58, 2.25), (2.12, -1.63, 2.6), (2.1, -1.58, 2.95), (2.16, -1.38, 3.3), (2.31, -1.4, 3.65), (2.27, -1.42, 4.1)],
    [(1.86, -1.87, .8), (1.95, -1.94, 1.2), (2.0, -1.96, 1.55), (2.1, -1.97, 1.9), (2.0, -1.93, 2.25), (1.95, -1.81, 2.6), (1.81, -1.78, 2.95), (1.78, -1.76, 3.3), (1.83, -1.62, 3.65)],
    [(1.6, -1.58, 1.5), (1.71, -1.45, 1.9), (1.55, -1.33, 2.25), (1.57, -1.18, 2.6), (1.38, -1.08, 2.95), (1.41, -.96, 3.3)],
    [(1.5, -2.0, .75), (1.33, -2.13, 1.2), (1.3, -2.15, 1.35)]]
spots = []
for w, way in enumerate(WAYS):
    way = [Vector(p) for p in way]; long = sum((b - a).length for a, b in zip(way, way[1:]))
    turn, line, n = rr(0, 6), [], int(long / .016)
    for i in range(n):
        t = i / n * (len(way) - 1); k = int(t); c = way[k].lerp(way[k + 1], t - k)
        turn += .016 / (.05 + .035 * (1 + math.sin(i * .05 + w * 2)))
        d = Vector((math.cos(turn), math.sin(turn), 0)); hit = bark.ray_cast(c, d)
        far = min(hit[3] if hit[0] else .1, .36)
        line.append((c + d * (far + .012), d))
    # Pulled tight: the wire bridges the hollows.
    pts = [p for p, _ in line]
    for _ in range(3): pts = [pts[0]] + [(a + b * 2 + c) / 4 for a, b, c in zip(pts, pts[1:], pts[2:])] + [pts[-1]]
    kit.tube(pts, .0065, '#2b302c', 4)
    spots.append([(p + d * .022, d) for p, (_, d) in zip(pts, line)][6:-3])
def scattered(spots, n, apart):
    """`n` big bulbs, here and there, never two side by side."""
    left, tries = n, 0
    while left and tries < 4000:
        tries += 1; q, d = roll.choice(roll.choices(spots, [len(one) for one in spots])[0])
        if any((q - b).length < apart for b in lit): continue
        lit.append(q); left -= 1
        hanging(kit, q, (d * .3 + Vector((rr(-.15, .15), rr(-.15, .15), -1))).normalized())
lit = []
scattered(spots, 22, .2)
wires = []
for line, a, b in limbs[3:80:4]:
    low = [p - Z * (a + (b - a) * i / 5 + .008) for i, p in enumerate(line)]
    fine = [low[i].lerp(low[i + 1], t / 4) for i in range(5) for t in range(4)] + [low[-1]]
    kit.tube(fine, .0065, '#2b302c', 4); wires.append([(p, Vector()) for p in fine[2:]])
scattered(wires, 28, .3)
print('PLANTS bulbs in the tree', len(lit))
kit.done('Lampu pohon')

# Along the pavement: lamps on the pillars of the fence.
kit = Kit()
for y in (-4.77, -1.58, .8): lampshade(kit, (-5.3, y, 1.07), FRONT, .8)
kit.done('Lampu pagar')

# ---- the pavement: plain square flags, some of them broken, and grass in the joints -----------------------
kit = Kit(); kit.coat = 'Cat batu'
walk = surface('trotoar')
def paved(x, y):
    hit = walk.ray_cast(Vector((x, y, 2)), -Z); return hit[0].z if hit[0] and hit[1].z > .7 else None
def clipped(poly, p, n):
    """What is left of an outline on the side of a line that `n` points to."""
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        da, db = (a - p).dot(n), (b - p).dot(n)
        if da >= 0: out.append(a)
        if da * db < 0: out.append(a.lerp(b, da / (da - db)))
    return out
def flag(poly, tone, up=.016, tip=.003):
    c = sum(poly, Vector((0, 0))) / len(poly); lean = Vector((rr(-tip, tip), rr(-tip, tip))) / .2
    top = []
    for q in poly:
        z = paved(q.x, q.y)
        if z is None: return
        top.append(Vector((q.x, q.y, z + up + (q - c).dot(lean))))
    if max(p.z for p in top) - min(p.z for p in top) > .08: return
    kit.plate(top, (0, 0, -.045), tone)
def square(x0, x1, y0, y1, gap=.007):
    return [Vector(p) for p in ((x0 + gap, y0 + gap), (x1 - gap, y0 + gap), (x1 - gap, y1 - gap), (x0 + gap, y1 - gap))]
FROM, TO, SIDE = -5.58, 5.66, .432
green = []  # where grass stands: (spot, how much)
n = int((TO - FROM) / SIDE)
for k in range(n + 1):
    y = FROM + k * SIDE
    flag(square(-6.56, -6.37, y, min(TO, y + SIDE)), tinted('#dcd8cc' if k % 2 else '#565c58', .03), .05)
    for x0, x1 in ((-6.36, -5.94), (-5.71, -5.3)):
        y1 = min(TO, y + SIDE); poly, tone = square(x0, x1, y, y1), tinted('#bcb8ad', .035)
        if y1 - y < .1: continue
        luck = roll.random()
        if luck < .26:  # broken: cracks from one spot to the edges, and here and there a piece is gone
            m = Vector((x0 + (x1 - x0) * rr(.3, .7), y + SIDE * rr(.3, .7))); a = rr(0, 3.1); pieces = [poly]
            for t in (a, a + rr(.9, 1.9))[: 1 if luck < .08 else 2]:
                w = Vector((math.cos(t), math.sin(t))); pieces = [q for one in pieces for q in (clipped(one, m + w * .005, w), clipped(one, m - w * .005, -w)) if len(q) > 2]
            gone = roll.randrange(len(pieces)) if len(pieces) > 2 and roll.random() < .4 else -1
            for i, one in enumerate(pieces):
                if i == gone: green.append((sum(one, Vector((0, 0))) / len(one), 5)); continue
                flag(one, tone, .016 - rr(0, .007), .006)
            green.append((m, 2))
        elif luck < .36:  # a corner is off
            c = roll.choice(poly); inward = (sum(poly, Vector((0, 0))) / 4 - c).normalized(); flag(clipped(poly, c + inward * rr(.05, .1), (inward + Vector((rr(-.3, .3), 0))).normalized()), tone); green.append((c + inward * .03, 2))
        else: flag(poly, tone)
        for _ in range(3):  # along the joints
            if roll.random() < .5: green.append((Vector((rr(x0, x1), y + rr(-.005, .005))), 1))
            if roll.random() < .4: green.append((Vector((roll.choice((x0, x1)), rr(y, y1))), 1))
# The yellow line that guides those who cannot see it: ridges one feels under the foot or the cane.
y, LINE = FROM, '#d3a748'
while y < TO - .2:
    long = min(.648, TO - y); z, z1 = paved(-5.825, y + .02), paved(-5.825, y + long - .02)
    if z and z1 and abs(z - z1) < .03:
        flag(square(-5.935, -5.715, y, y + long, .0015), tinted(LINE, .02), .016, 0)
        for s_ in (-1, 0, 1): kit.slab((-5.825 + s_ * .062, y + long / 2, (z + z1) / 2 + .0165), (.015, long / 2 - .02, .003), tinted('#dcb35c', .02), (X, Y, Z), .001)
    y += long
kit.done('Batu trotoar')
for q, much in green:
    z = paved(q.x, q.y)
    if z is None: continue
    for _ in range(much):
        c = q + Vector((rr(-.05, .05), rr(-.05, .05))) * (much > 1)
        for k in range(roll.choice((3, 4, 6))): blade((c.x + rr(-.015, .015), c.y + rr(-.015, .015), z + .002), rr(0, 6.28), rr(.6, 1.4), rr(.045, .12), .006, rr(.3, 1.3), strap, mix(G['mid'], G['fresh'], rr(0, 1)), rows=3)
mesh_of('Tanaman trotoar', 'Daun')
for l in (verts, faces, colours, sways): l.clear()

# ---- the sign over the stone fence: frame, face and print are one thing ---------------------------------
kit = Kit()
face = bpy.data.materials.new('WS_Sign_Face'); face.use_nodes = True
next(n for n in face.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.9, .87, .78, 1)
x, y, z, w, h = -5.17, -1.58, 1.52, .5, .235
kit.slab((x + .01, y, z), (.055, w - .02, h - .02), STEEL, (X, Y, Z), 0)
kit.slab((x - .05, y, z), (.012, w - .025, h - .025), 'WS_Sign_Face', (X, Y, Z), 0)
for s in (-1, 1):
    kit.slab((x, y, z + s * h), (.075, w + .02, .02), STEEL, (X, Y, Z), .002); kit.slab((x, y + s * w, z), (.075, .02, h + .02), STEEL, (X, Y, Z), .002)
    for t in (-1, 1): kit.turned((x - .074, y + s * (w - .0), z + t * h), -X, [(0, .009), (.004, .008), (.005, 0)], ALU, 8)
    kit.slab((x, y + s * .16, z - h - .05), (.03, .03, .05), STEEL, (X, Y, Z), .002)
kit.tube(rounded([(x + .06, y + .3, z - .1), (x + .12, y + .3, z - .2), (x + .1, y + .42, z - .55), (x + .05, y + .44, .62)]), .008, '#2e302e', 6)
kit.done('Neon box')
def printed(name, way, size=None, middle=None):
    """A print lies on what is behind it like paint, over every bump."""
    o = bpy.data.objects[name]; me = o.data; me.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    bm = bmesh.new(); bm.from_mesh(me)
    lo, hi = box(list(bm.verts)); c = (lo + hi) / 2
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=14, use_grid_fill=True)
    for v in bm.verts:
        p = (v.co - c) * (size or 1) + (Vector(middle) if middle else c)
        hit = scene.ray_cast(bpy.context.evaluated_depsgraph_get(), p - way * .12, way, distance=.3)
        v.co = p if not hit[0] else hit[1] - way * .003
    bm.to_mesh(me); bm.free()
# The bench by the pole is built in the shape of the sign: the logo is carved into both sides of its back.
for name, half in (('Pahatan kanan', 0), ('Pahatan kiri', math.pi)):
    o = bpy.data.objects['Untitled_Artwork.002'].copy(); o.data = o.data.copy(); o.name = name; scene.collection.objects.link(o)
    o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.transform(Matrix.Rotation(half, 4, 'Z'))
    m = o.data.materials[0].copy(); m.name = 'Artwork pahat'; o.data.materials[0] = m
PRINTS = ('Untitled_Artwork', 'Untitled_Artwork.001', 'Untitled_Artwork.002', 'Pahatan kanan', 'Pahatan kiri')
for o in PRINTS: bpy.data.objects[o].hide_viewport = True
bpy.context.view_layer.update()
printed('Untitled_Artwork.001', X, 1.2, (x - .09, y, z)); printed('Untitled_Artwork.002', Y); printed('Untitled_Artwork', X)
printed('Pahatan kanan', Y, 1.05, (-3.95, -.8, 1.08)); printed('Pahatan kiri', -Y, 1.05, (-3.95, -.7, 1.06))
for o in PRINTS: bpy.data.objects[o].hide_viewport = False

# ---- behind the counter: a small kitchen's worth of coffee -----------------------------------------------
kit, TOP = Kit(), 1.262
def cup(at, r=.024, tone='#f1ebdc', handle=None):
    at = Vector(at); kit.turned(at, Z, [(0, 0), (0, r * .62), (r * .5, r * .9), (r * 1.5, r), (r * 1.5, r * .86), (r * .5, r * .7), (r * .4, 0)], tone, 14)
    if handle is not None:
        d = Vector((math.cos(handle), math.sin(handle), 0)); kit.tube([at + d * (r * .95 + math.sin(t) * r * .55) + Z * (r * .8 - math.cos(t) * r * .45) for t in [k * math.pi / 8 for k in range(9)]], r * .13, tone, 5)
def holder(at, o, s, long=.13):
    """A portafilter: basket, two spouts, and the handle one locks it in with."""
    kit.turned(at, -Z, [(0, 0), (0, .036), (.008, .038), (.014, .034), (.03, .03), (.036, 0)], ALU, 20)
    kit.rod(at + o * .03 - Z * .014, at + o * .06 - Z * .016, .007, ALU, 8)
    kit.turned(at + o * .055 - Z * .016, (o - Z * .1), [(0, 0), (0, .008), (.012, .012), (long * .5, .0105), (long - .012, .014), (long - .002, .011), (long, 0)], '#5a3a26', 12)
    for k in (-1, 1): kit.rod(at - Z * .034 + s * k * .003, at - Z * .052 + s * k * .013, .0045, ALU, 7)
def espresso(x, y, out):
    o = Vector(out).normalized(); s = o.cross(Z).normalized(); at = Vector((x, y, TOP)); body, dark = '#c9ccc3', '#2f3330'
    put = lambda a, b, c: at + s * a + o * b + Z * c
    for a in (-1, 1):
        for b in (-1, 1): kit.turned(put(a * .1, b * .1, 0), Z, [(0, 0), (0, .012), (.012, .01), (.012, 0)], dark, 8)
    kit.slab(put(0, 0, .027), (.125, .13, .016), body, (s, o, Z), 0)
    kit.slab(put(0, .052, .045), (.108, .068, .003), dark, (s, o, Z), 0)
    for k in range(9): kit.slab(put(-.096 + k * .024, .052, .05), (.005, .064, .0025), ALU, (s, o, Z), 0)
    kit.slab(put(0, -.07, .165), (.125, .06, .125), body, (s, o, Z), 0)
    kit.slab(put(0, .03, .262), (.125, .06, .034), body, (s, o, Z), 0)
    kit.slab(put(0, -.01, .3), (.128, .123, .005), dark, (s, o, Z), 0)
    kit.slab(put(0, -.142, .17), (.095, .016, .11), '#a9c6c9', (s, o, Z), 0)
    group = put(-.03, .05, .228); kit.turned(group, -Z, [(0, 0), (0, .034), (.03, .036), (.034, .042), (.046, .042), (.046, 0)], ALU, 22)
    holder(group - Z * .046, (o + s * -.25).normalized(), s)
    dial = put(.068, .09, .262); kit.turned(dial, o, [(0, .024), (.006, .024), (.007, .02), (.003, .019), (.003, 0)], dark, 18); kit.turned(dial + o * .003, o, [(0, .018), (.001, 0)], '#f1ebdc', 16)
    kit.rod(dial + o * .005, dial + o * .005 + (s * .6 + Z * .8) * .014, .0012, '#b5452f', 4)
    for k, c in enumerate(('#e9b44c', '#f1ebdc', '#f1ebdc')): kit.turned(put(-.095 + k * .035, .09, .262), o, [(0, .009), (.005, .008), (.006, 0)], c, 10)
    kit.turned(put(.125, 0, .25), s, [(0, .008), (.014, .008), (.015, .018), (.032, .016), (.034, 0)], dark, 12)
    kit.tube(rounded([put(.1, .085, .232), put(.112, .1, .2), put(.118, .115, .085)]), .0048, ALU, 7)
    for k in range(5): cup(put(-.085 + (k % 3) * .058, -.05 + (k // 3) * .06, .306), .022, ['#f1ebdc', '#e6dcc6', '#3f6b56'][k % 3], k * 1.3)
    for a in (-1, 1): kit.rod(put(a * .118, -.12, .322), put(a * .118, .1, .322), .003, ALU, 5)
    cup(group - Z * .176 + o * 0, .02, '#f1ebdc', .8)
def grinder(x, y, out):
    o = Vector(out).normalized(); s = o.cross(Z).normalized(); at = Vector((x, y, TOP)); put = lambda a, b, c: at + s * a + o * b + Z * c
    kit.slab(put(0, .02, .01), (.06, .085, .01), '#2f3330', (s, o, Z), 0)
    kit.turned(put(0, -.02, .02), Z, [(0, 0), (0, .05), (.01, .054), (.12, .05), (.13, .056), (.165, .056), (.17, .05), (.172, 0)], '#3a3f3b', 22)
    kit.turned(put(0, -.02, .15), Z, [(0, .057), (.004, .059), (.012, .059), (.016, .057)], '#d9a63f', 22)
    kit.turned(put(0, -.02, .192), Z, [(0, 0), (0, .032), (.05, .062), (.1, .064), (.1, .06), (.06, .05), (.058, 0)], '#b9ccc6', 22)
    kit.turned(put(0, -.02, .235), Z, [(0, .046), (.012, .057), (.025, .05), (.028, 0)], '#4a2c1c', 16)
    kit.turned(put(0, -.02, .292), Z, [(0, 0), (0, .068), (.01, .068), (.016, .05), (.018, .012), (.03, .012), (.031, 0)], '#2f3330', 20)
    kit.slab(put(0, .045, .135), (.02, .022, .018), '#2f3330', (s, o, Z), 0); kit.turned(put(0, .055, .12), -Z, [(0, .012), (.03, .009), (.03, 0)], '#2f3330', 10)
    kit.turned(put(0, .055, .02), Z, [(0, 0), (0, .03), (.045, .034), (.045, .03), (.03, .026), (.03, 0)], ALU, 18); kit.turned(put(0, .055, .05), Z, [(0, .027), (.008, .012), (.012, 0)], '#4a2c1c', 12)
    kit.turned(put(.056, -.02, .08), s, [(0, .01), (.006, .01), (.007, 0)], '#b5573c', 10)
# Where the model has them: against the left window, their fronts to the aisle where one works.
espresso(-3.0, -3.25, (0, -1, 0)); grinder(-3.34, -3.25, (0, -1, 0))
# (The aisle behind is cut out of a solid block: this closes its side again.)
kit.slab((-3.1, -3.64, .91), (1.13, .008, .31), '#e9e4d6', (X, Y, Z), .002)
# On the mat beside them: tamper, a second holder, jug, knock box, scales and a cloth.
kit.slab((-4.2, -3.28, TOP + .004), (.1, .075, .004), '#2f3330', (X, Y, Z), .002)
holder(Vector((-4.2, -3.26, TOP + .05)), Vector((-.3, -1, 0)).normalized(), Vector((1, -.3, 0)).normalized(), .11)
kit.turned((-4.13, -3.33, TOP + .008), Z, [(0, 0), (0, .028), (.012, .028), (.016, .01), (.03, .009), (.045, .017), (.06, .014), (.063, 0)], '#6b4630', 16)
q = Vector((-4.05, -3.18, TOP)); kit.turned(q, Z, [(0, 0), (0, .036), (.03, .038), (.065, .028), (.085, .033), (.085, .03), (.06, .025), (.05, 0)], ALU, 18)
kit.tube([q + Vector((-.3, -.95, 0)).normalized() * (.03 + math.sin(t) * .03) + Z * (.045 + math.cos(t) * .026) for t in [k * math.pi / 9 for k in range(10)]], .0045, ALU, 6)
kit.slab((-3.5, -3.45, TOP + .035), (.05, .06, .035), '#2f3330', (X, Y, Z), .003); kit.rod((-3.55, -3.45, TOP + .072), (-3.45, -3.45, TOP + .072), .01, '#6b4630', 10)
kit.slab((-4.33, -3.5, TOP + .008), (.055, .05, .008), '#e6e1d3', (X, Y, Z), .001); kit.slab((-4.375, -3.5, TOP + .018), (.006, .03, .002), '#37423c', (X, Y, Z), 0); cup((-4.315, -3.5, TOP + .016), .024, '#3f6b56', 2)
kit.slab((-3.6, -3.24, TOP + .006), (.06, .045, .006), '#d9d2bd', (X, Y, Z), .005); kit.slab((-3.6, -3.215, TOP + .013), (.06, .008, .002), '#b5573c', (X, Y, Z), .002)
# Cups, sugar, beans, cakes under glass and a small plant where one orders.
for i, (y, n) in enumerate(((-4.72, 4), (-4.63, 3), (-4.55, 2))):
    for k in range(n): cup((-4.33 + (i % 2) * .05, y, TOP + k * .026), .029, ['#f1ebdc', '#d8c4a0', '#3f6b56'][i])
q = Vector((-4.33, -4.33, TOP)); kit.turned(q, Z, [(0, 0), (0, .05), (.008, .05), (.01, .012), (.05, .012), (.055, .09), (.062, .092), (.062, 0)], '#8a5f3e', 22)
for k in range(5):
    a = k * 1.26; kit.turned(q + Vector((math.cos(a) * .05, math.sin(a) * .05, .062)), Z, [(0, 0), (0, .022), (.012, .026), (.022, .02), (.026, 0)], ['#b9773d', '#5a3423', '#d09a55'][k % 3], 10)
for i, (y, t) in enumerate(((-3.13, '#c9955c'), (-3.22, '#a9744a'), (-3.31, '#5f7f63'))):
    kit.slab((-3.9, y, TOP + .07), (.022, .036, .07), t, (X, Y, Z), .004); kit.slab((-3.9, y, TOP + .147), (.005, .036, .01), tinted(t), (X, Y, Z), .003); kit.slab((-3.925, y, TOP + .065), (.002, .022, .026), '#f1ebdc', (X, Y, Z), .001)
for i, (y, t) in enumerate(((-3.58, '#8b4a1c'), (-3.51, '#e3c98a'), (-3.44, '#a8542a'))):
    kit.turned((-3.9, y, TOP), Z, [(0, 0), (0, .026), (.1, .026), (.125, .011), (.15, .011), (.152, 0)], t, 14); kit.turned((-3.9, y, TOP + .04), Z, [(0, .0268), (.045, .0268)], '#f1ebdc', 14)
    kit.rod((-3.9, y, TOP + .15), (-3.9, y, TOP + .185), .005, '#2f3330', 6); kit.rod((-3.892, y, TOP + .182), (-3.935, y, TOP + .178), .006, '#2f3330', 6)
# A little board with drawings, notes on the fridge, and cups on hooks.
u = Vector((.25, 0, 1)).normalized(); kit.slab((-4.42, -3.24, TOP + .075), (.006, .07, .075), '#6b4630', (u.cross(Y) * -1, Y, u), .002); kit.slab((-4.428, -3.24, TOP + .075), (.003, .06, .064), '#2f3a34', (u.cross(Y) * -1, Y, u), 0)
for k in range(4): kit.slab((-4.45 + k * .0065, -3.24 + (k % 2) * .008, TOP + .035 + k * .026), (.002, .04 - k * .004, .003), '#e6dcc6', (X, Y, Z), 0)
for k, (y, z, w, h) in enumerate(((-4.52, 1.6, .09, .12), (-4.68, 1.64, .08, .08), (-4.66, 1.47, .1, .13), (-4.5, 1.42, .07, .07))): paper(kit, (-3.675, y, z), FRONT, w, h, [['#f0e4c3', '#3f7460', '#54483c'], ['#e9b44c', '#b5452f', '#54483c']][k % 2], k)
kit.rod((-3.62, -3.62, 1.82), (-3.62, -3.06, 1.82), .006, STEEL, 7)
for y in (-3.58, -3.1): kit.rod((-3.62, y, 1.82), (-3.62, y, 1.97), .004, STEEL, 5)
for k in range(5):
    y = -3.55 + k * .1; kit.tube([Vector((-3.62, y, 1.826)) + Vector((0, math.sin(t) * .012, -.014 - math.cos(t) * -.012)) for t in [k_ * .5 for k_ in range(9)]], .0025, STEEL, 4); cup((-3.62, y, 1.755), .026, ['#f1ebdc', '#3f6b56', '#c9773f', '#e9b44c', '#f1ebdc'][k], rr(1, 2))
# Small enamel lamps over the counter, each on its own length of cord.
for x, y, z in ((-4.33, -4.5, 1.76), (-4.33, -4.0, 1.73), (-4.31, -3.5, 1.77), (-3.1, -3.45, 1.78)):
    kit.rod((x, y, z + .05), (x, y, 1.97), .004, '#2e302e', 5); kit.turned((x, y, z + .065), -Z, [(0, 0), (0, .014), (.02, .02), (.05, .06), (.06, .062), (.056, .054), (.03, .016), (.03, 0)], ['#2f5a44', '#c9773f'][roll.random() < .3], 18); bulb(kit, (x, y, z + .005), .02)
kit.done('Isi box lantai 1')

# ---- wood and glass on the house ---------------------------------------------------------------------------
kit, rug = Kit(), Kit(); kit.coat, rug.coat = 'Cat kayu', 'Cat karpet'
WOOD, DARKER, LEAF_ = ['#8a5f42', '#7d553b', '#946a4b'], '#5a3d2b', '#4c6a59'
def boards(x0, x1, y0, y1, z, along, wide=.115):
    """Boards on a bench, a finger apart, each cut a little shorter or longer."""
    a0, a1, b0, b1 = (x0, x1, y0, y1) if along is X else (y0, y1, x0, x1)
    n = max(2, round((b1 - b0) / wide)); w = (b1 - b0) / n; cross = Y if along is X else X
    for k in range(n):
        joints = [a0] + ([a0 + (a1 - a0) * rr(.35, .65)] if a1 - a0 > 2 else []) + [a1]
        for p, q in zip(joints, joints[1:]):
            c = along * ((p + q) / 2 + rr(-.006, .006)) + cross * (b0 + (k + .5) * w) + Z * (z + .018 + rr(-.002, .002))
            kit.slab(c, ((q - p) / 2 - .004, w / 2 - .006, .018), tinted(roll.choice(WOOD), .07), (along, cross, along.cross(cross)), .004)
            for e in (-1, 1): kit.turned(c + along * e * ((q - p) / 2 - .05) + Z * .018, Z, [(0, .007), (.002, .005), (.002, 0)], '#3b3a36', 8)
for b in ((-5.07, -4.71, -.58, .99, .385, Y), (-4.7, -3.01, -.58, -.2, .385, X), (-2.42, 1.15, 5.1, 5.49, .39, X), (.79, 1.16, 1.52, 5.08, .39, Y),
          (-.98, 3.66, -4.94, -4.42, .395, X), (-.98, -.5, -4.4, -2.98, .395, Y), (1.09, 1.29, -.5, 1.44, .425, Y)): boards(*b)

# The two low tables upstairs, each on a rug.
for x, y, turn, field, line in ((.35, -3.81, .02, '#a4533d', '#e6d3a8'), (2.57, -3.81, -.025, '#3f6a5c', '#e3c98f')):
    u = Vector((math.cos(turn), math.sin(turn), 0)); v = Z.cross(u); c = Vector((x, y, 2.085)); put = lambda a, b, h=0: c + u * a + v * b + Z * h
    rug.slab(c, (.84, .71, .006), field, (u, v, Z), .003)
    for a, w, tone in ((.77, .012, line), (.72, .02, '#3a3330'), (.67, .008, line)):
        for e in (-1, 1):
            rug.slab(put(0, e * (a - .13), .006), (a, w, .002), tone, (u, v, Z), 0); rug.slab(put(e * a, 0, .006), (w, a - .13, .002), tone, (u, v, Z), 0)
    for i in range(-2, 3):
        for j in range(-1, 2):
            q = put(i * .25, j * .33, .007); d = .09 if (i + j) % 2 else .06
            rug.plate([q + u * d, q + v * d * 1.3, q - u * d, q - v * d * 1.3], (0, 0, .002), line if (i + j) % 2 else '#3a3330')
            if (i + j) % 2: rug.plate([q + Z * .002 + u * d * .5, q + Z * .002 + v * d * .65, q + Z * .002 - u * d * .5, q + Z * .002 - v * d * .65], (0, 0, .002), field)
    for e in (-1, 1):
        for k in range(34): rug.slab(put(e * .865, -.69 + k * .0418 + rr(-.004, .004), -.003), (.028, .005, .002), tinted(line, .06), (u, v, Z), 0)
    for k in range(5): kit.slab(put(0, -.372 + k * .186, .345), (.55, .09, .016), tinted(WOOD[k % 3], .05), (u, v, Z), .004)
    for e in (-1, 1):
        kit.slab(put(0, e * .4, .297), (.46, .016, .032), DARKER, (u, v, Z), .003); kit.slab(put(e * .48, 0, .297), (.016, .38, .032), DARKER, (u, v, Z), .003)
        for f in (-1, 1): kit.slab(put(e * .48, f * .4, .165), (.03, .03, .165), DARKER, (u, v, Z), .004)
for q, tone in (((.1, -3.65, 2.446), '#f1ebdc'), ((2.8, -3.95, 2.446), '#c9773f')):
    kit.turned(q, Z, [(0, 0), (0, .022), (.02, .034), (.05, .036), (.05, .031), (.02, .028), (.018, 0)], tone, 16)

def leaf(hinge, along, out, angle, wide, low, high):
    """One half of a pair of shutters, standing open. `high(t)`: its top, `t` from the hinge."""
    h, a = Vector(hinge), math.radians(angle); d = (Vector(along) * math.cos(a) + Vector(out) * math.sin(a)).normalized(); n = d.cross(Z)
    spot = lambda t, z, o=0: Vector((h.x, h.y, z)) + d * t + n * o
    ts = [.006 + (wide - .012) * k / 8 for k in range(9)]; tone = tinted(LEAF_, .03)
    kit.plate([spot(ts[0], low, -.006), spot(ts[-1], low, -.006)] + [spot(t, high(t), -.006) for t in ts[::-1]], n * .012, tinted('#3d564a', .03))
    for t0, t1 in ((ts[0], ts[0] + .055), (ts[-1] - .055, ts[-1])): kit.plate([spot(t0, low, -.019), spot(t1, low, -.019), spot(t1, high(t1), -.019), spot(t0, high(t0), -.019)], n * .038, tone)
    kit.slab(spot(wide / 2, low + .03), (wide / 2 - .03, .019, .03), tone, (d, n, Z), 0)
    kit.plate([spot(t, high(t) - .06, -.019) for t in ts] + [spot(t, high(t), -.019) for t in ts[::-1]], n * .038, tone)
    z = low + .085
    while z < high(wide * .5) - .07:
        if z < min(high(ts[1]), high(ts[-2])) - .065: kit.slab(spot(wide / 2, z), (wide / 2 - .06, .017, .012), tinted(LEAF_, .05), (d, (n + Z * .7).normalized(), d.cross((n + Z * .7).normalized())), 0)
        z += .043
    for z in (low + .09, high(0) - .1): kit.rod(spot(0, z - .03), spot(0, z + .03), .012, '#2b302c', 8)
    kit.rod(spot(wide - .035, (low + high(wide)) / 2, -.03), spot(wide - .035, (low + high(wide)) / 2, .03), .009, '#2b302c', 8)
def casing(lo, hi, low, high, put, out):
    """Trim round an opening. `put(t, z)`: a spot on the wall, t from lo to hi."""
    ts = [lo + (hi - lo) * k / 12 for k in range(13)]; off = Vector(out) * .03
    kit.plate([put(t, high(t)) for t in ts] + [put(t, high(t) + .045) for t in ts[::-1]], off, DARKER)
    for t, e in ((lo, -1), (hi, 1)): kit.plate([put(t, low), put(t + e * .045, low), put(t + e * .045, high(t) + .045), put(t, high(t))], off, DARKER)
    kit.plate([put(lo - .07, low), put(hi + .07, low), put(hi + .07, low - .035), put(lo - .07, low - .035)], Vector(out) * .07, DARKER)
# Right: the arched window and the square one beside it. Street side: the big one over the terrace.
bow = lambda x: 3.055 - .175 * ((x - .26) / .75) ** 2
side_ = lambda x, z: Vector((x, -4.988, z)); casing(-.49, 1.01, 2.43, bow, side_, RIGHT); casing(1.98, 3.4, 2.47, lambda x: 2.88, side_, RIGHT)
leaf((-.49, -5.02, 0), X, RIGHT, 118, .745, 2.44, lambda t: bow(-.49 + t)); leaf((1.01, -5.02, 0), -X, RIGHT, 104, .745, 2.44, lambda t: bow(1.01 - t))
leaf((1.98, -5.02, 0), X, RIGHT, 108, .705, 2.48, lambda t: 2.875); leaf((3.4, -5.02, 0), -X, RIGHT, 122, .705, 2.48, lambda t: 2.875)
casing(-4.65, -3.14, 3.04, lambda y: 3.92, lambda y, z: Vector((-1.038, y, z)), FRONT)
leaf((-1.07, -4.65, 0), Y, FRONT, 97, .75, 3.05, lambda t: 3.915); leaf((-1.07, -3.14, 0), -Y, FRONT, 106, .75, 3.05, lambda t: 3.915)

# The way in from the terrace: a frame with a round top, and the wall closed above it.
lo, hi, spring, top_z = -2.87, -1.93, 3.44, 4.17
mid_, R_ = (lo + hi) / 2, (hi - lo) / 2; WALL = 'WS_Tree_Bark_baked_Cube.013'; r_ = R_ - .065
arc = [(math.cos(math.pi * k / 20), math.sin(math.pi * k / 20)) for k in range(21)]
on = lambda x, rad, c: Vector((x, mid_ + rad * c[0], spring + rad * c[1]))
for a, b in zip(arc, arc[1:]):
    kit.plate([on(-1.075, r_, a), on(-1.075, R_, a), on(-1.075, R_, b), on(-1.075, r_, b)], X * .145, DARKER)
    kit.plate([on(-1.035, R_ - .01, a), on(-1.035, R_ - .01, b), Vector((-1.035, mid_ + R_ * b[0], top_z)), Vector((-1.035, mid_ + R_ * a[0], top_z))], X * .06, WALL)
for y in (lo + .0325, hi - .0325):
    kit.slab((-1.0025, y, (2.45 + spring) / 2), (.0725, .0325, (spring - 2.45) / 2), DARKER, (X, Y, Z), 0); kit.slab((-1.0025, y, 2.5), (.082, .042, .05), DARKER, (X, Y, Z), .003)
kit.slab((-1.0025, mid_, 2.455), (.08, R_, .012), DARKER, (X, Y, Z), .003)
kit.done('Benda kayu'); rug.done('Benda karpet')

# Glass in every window of the box but the middle one, where one orders.
kit = Kit()
for a, b in (((-4.462, -3.45), (-4.462, -3.035)), ((-4.462, -4.9), (-4.462, -4.48)), ((-4.445, -4.95), (-3.95, -4.95)), ((-4.45, -3.02), (-3.97, -3.02)), ((-3.94, -3.02), (-2.77, -3.02)), ((-2.735, -3.02), (-2.205, -3.02))):
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = (b - a).normalized(); n = d.cross(Z)
    kit.plate([a + Z * 1.255, b + Z * 1.255, b + Z * 1.95, a + Z * 1.95], n * .006, 'WS_Muted_Glass')
kit.done('kaca box')
# Light that slides over the panes: two slanting strokes on each.
kit = Kit()
for a, b, out in (((-4.475, -3.4), (-4.475, -3.07), -X), ((-4.475, -4.86), (-4.475, -4.52), -X), ((-4.41, -4.965), (-3.98, -4.965), -Y), ((-4.42, -3.0), (-4.0, -3.0), Y), ((-3.9, -3.0), (-2.82, -3.0), Y), ((-2.7, -3.0), (-2.24, -3.0), Y)):
    a, b = Vector((*a, 0)), Vector((*b, 0)); w = b - a; d = w.normalized()
    for t, wide in ((.25, .05), (.48, .018)):
        q = a + w * t; kit.plate([q + Z * 1.36, q + d * wide + Z * 1.36, q + d * (wide + .13) + Z * 1.86, q + d * .13 + Z * 1.86], out * .001, 'Kilau')
kit.done('kaca kilau')

# The pavement under the stones is plain concrete.
me = bpy.data.objects['trotoar'].data; plain = bpy.data.materials.new('Trotoar concrete')
for k in range(len(me.materials)): me.materials[k] = plain

print('POTS', len(seen), 'BEDS', len(beds))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='WEBP', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_animations=False)
