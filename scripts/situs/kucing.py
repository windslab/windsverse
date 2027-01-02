# The cat of the front page, one smooth skin over its bones: blender -b -P kucing.py -- out.glb
# Units are metres, +z is forward, +y up. Bones only have a place, no turn of their own.
import json, struct, sys
import numpy as np
out = sys.argv[-1]
A = np.array
BONES = [  # name, parent, place
    ('hips', -1, (0, .215, -.115)), ('spine1', 0, (0, .222, -.04)), ('spine2', 1, (0, .222, .04)),
    ('neck', 2, (0, .238, .118)), ('head', 3, (0, .288, .168)), ('earL', 4, (.036, .345, .186)), ('earR', 4, (-.036, .345, .186)),
    ('eyeL', 4, (.0285, .318, .2405)), ('eyeR', 4, (-.0285, .318, .2405))]
for k in range(7): BONES.append(('tail%d' % k, 0 if k == 0 else len(BONES) - 1, (0, .238, -.172 - .042 * k)))
for side, x in (('L', 1), ('R', -1)):
    n = len(BONES)
    BONES += [('arm' + side, 2, (.036 * x, .178, .098)), ('fore' + side, n, (.037 * x, .112, .078)), ('paw' + side, n + 1, (.036 * x, .03, .1))]
    n = len(BONES)
    BONES += [('thigh' + side, 0, (.036 * x, .196, -.118)), ('shin' + side, n, (.046 * x, .122, -.082)), ('foot' + side, n + 1, (.041 * x, .076, -.162)), ('toe' + side, n + 2, (.041 * x, .02, -.142))]
ID = {b[0]: i for i, b in enumerate(BONES)}; AT = {b[0]: A(b[2], float) for b in BONES}
# ---- the shape: tapered rods and eggs, melted into one another ----
def rod(p, a, b, r, s, squash=(1, 1, 1)):
    q = A(squash, float); p, a, b = p * q, A(a) * q, A(b) * q
    d = b - a; t = np.clip(((p - a) @ d) / max(d @ d, 1e-9), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (r + (s - r) * t)
def egg(p, c, r):
    q = (p - A(c)) / A(r); n = np.linalg.norm(q, axis=1); g = np.linalg.norm(q / A(r), axis=1)
    return n * (n - 1) / np.maximum(g, 1e-6)
def melt(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4
def skin(p):
    d = egg(p, (0, .203, -.1), (.056, .062, .088))
    d = melt(d, egg(p, (0, .196, 0), (.056, .063, .115)), .05)
    d = melt(d, egg(p, (0, .2, .082), (.054, .066, .07)), .05)
    d = melt(d, rod(p, (0, .218, .1), (0, .282, .165), .047, .04), .045)
    for x in (-1, 1):
        m = A((x, 1, 1))
        d = melt(d, egg(p, A((.034, .182, .088)) * m, (.03, .046, .036)), .03)
        leg = rod(p, A((.036, .165, .092)) * m, AT['foreL'] * m, .027, .0195)
        leg = melt(leg, rod(p, AT['foreL'] * m, A((.036, .034, .1)) * m, .0195, .0155), .012)
        leg = melt(leg, egg(p, A((.036, .0165, .112)) * m, (.0205, .0165, .026)), .012)
        d = melt(d, leg, .022)
        d = melt(d, egg(p, A((.034, .172, -.108)) * m, (.033, .056, .05)), .03)
        leg = rod(p, A((.038, .165, -.105)) * m, A((.046, .122, -.09)) * m, .036, .029)
        leg = melt(leg, rod(p, AT['shinL'] * m, AT['footL'] * m, .025, .0145), .016)
        leg = melt(leg, rod(p, AT['footL'] * m, A((.041, .026, -.146)) * m, .0145, .0145), .01)
        leg = melt(leg, egg(p, A((.041, .0165, -.128)) * m, (.02, .0165, .029)), .012)
        d = melt(d, leg, .022)
    tail = rod(p, (0, .238, -.165), (0, .238, -.3), .0215, .0185)
    tail = melt(tail, rod(p, (0, .238, -.3), (0, .238, -.462), .0185, .0155), .01)
    d = melt(d, tail, .03)
    h = egg(p, (0, .312, .188), (.063, .055, .056))
    for x in (-1, 1): h = melt(h, egg(p, (.03 * x, .297, .204), (.033, .028, .033)), .02)  # cheeks
    h = melt(h, egg(p, (0, .305, .235), (.016, .017, .022)), .022)  # bridge of the nose
    for x in (-1, 1): h = melt(h, egg(p, (.0125 * x, .289, .247), (.0165, .0135, .0145)), .007)  # lips
    h = melt(h, egg(p, (0, .276, .236), (.014, .01, .014)), .012)
    for x in (-1, 1):
        ear = rod(p, (.037 * x, .342, .186), (.05 * x, .398, .182), .0265, .0055, (1, 1, 1.9))
        cup = rod(p, (.039 * x, .346, .2065), (.049 * x, .386, .1985), .0165, .003, (1, 1, 1.9))
        h = melt(h, np.maximum(ear / 1.8, -cup / 1.8), .01)
    return melt(d, h, .028)
# ---- surface nets on a fine grid, then pulled onto the shape ----
H = .007; lo = A((-.092, -.008, -.49)); size = np.ceil((A((.092, .415, .285)) - lo) / H).astype(int) + 1
grid = np.stack(np.meshgrid(*[np.arange(n) for n in size], indexing='ij'), -1).reshape(-1, 3) * H + lo
D = skin(grid).reshape(size); S = D < 0
total = np.zeros(tuple(size - 1) + (3,)); n = np.zeros(tuple(size - 1))
corner = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
cut = lambda c: tuple(slice(k, s - 1 + k) for k, s in zip(c, size))
for c in corner:
    for ax in range(3):
        if c[ax]: continue
        e = list(c); e[ax] = 1; da, db = D[cut(c)], D[cut(e)]; cross = (da < 0) != (db < 0)
        t = np.where(cross, da / np.where(cross, da - db, 1), 0)
        for k in range(3): total[..., k] += cross * (c[k] + (t if k == ax else 0))
        n += cross
live = n > 0; index = -np.ones(live.shape, int); index[live] = np.arange(live.sum())
V = (np.argwhere(live) + total[live] / n[live][:, None]) * H + lo
def slope(p, e=.0012):
    g = np.stack([skin(p + d) - skin(p - d) for d in np.eye(3) * e], 1); return g / (2 * e)
for _ in range(4):
    g = slope(V); V -= g * (skin(V) / np.maximum((g * g).sum(1), .2))[:, None] * .9
N = slope(V, .002); N /= np.linalg.norm(N, axis=1)[:, None]
F = []
for ax in range(3):
    u, w = (ax + 1) % 3, (ax + 2) % 3
    e = [slice(None)] * 3; f = e.copy(); e[ax] = slice(0, -1); f[ax] = slice(1, None)
    a, b = S[tuple(e)], S[tuple(f)]
    for p in np.argwhere(a != b):
        if p[u] == 0 or p[w] == 0 or p[u] >= size[u] - 1 or p[w] >= size[w] - 1: continue
        q = [p.copy() for _ in range(4)]; q[1][u] -= 1; q[2][u] -= 1; q[2][w] -= 1; q[3][w] -= 1
        ids = [index[tuple(k)] for k in q]
        if not a[tuple(p)]: ids = ids[::-1]
        F += [ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]]
F = A(F).reshape(-1, 3)
c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
if (c * N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
# ---- which bone holds which skin ----
RODS = [('hips', (0, .205, -.17), (0, .205, -.085), .055), ('spine1', (0, .2, -.07), (0, .2, .005), .058), ('spine2', (0, .205, .035), (0, .205, .105), .058),
        ('neck', (0, .235, .12), (0, .27, .155), .043), ('head', (0, .31, .17), (0, .305, .23), .052)]
for s, x in (('L', 1), ('R', -1)):
    m = A((x, 1, 1)); RODS.append(('ear' + s, A((.039, .362, .184)) * m, A((.05, .4, .182)) * m, .014))
    P = {k: AT[k + 'L'] * m for k in ('arm', 'fore', 'paw', 'thigh', 'shin', 'foot', 'toe')}
    RODS += [('arm' + s, P['arm'], P['fore'], .025), ('fore' + s, P['fore'], P['paw'], .018), ('paw' + s, P['paw'] - A((0, .006, 0)), P['paw'] + A((0, -.014, .02)), .017),
             ('thigh' + s, P['thigh'], P['shin'], .034), ('shin' + s, P['shin'], P['foot'], .02), ('foot' + s, P['foot'], P['toe'], .0145), ('toe' + s, P['toe'] - A((0, .004, 0)), P['toe'] + A((0, -.004, .025)), .017)]
for k in range(7): RODS.append(('tail%d' % k, AT['tail0'] - A((0, 0, .042 * k)), AT['tail0'] - A((0, 0, .042 * (k + 1))), .018))
W = np.zeros((len(V), len(BONES)))
far = np.stack([rod(V, a, b, r, r) for _, a, b, r in RODS], 1); best = far.min(1)
for k, (name, *_ ) in enumerate(RODS):
    w = np.exp(-(far[:, k] - best) / .009)
    if name[-1] in 'LR' and name[:3] != 'ear': w *= (V[:, 0] * (1 if name[-1] == 'L' else -1) > -.004)
    W[:, ID[name]] = w
E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
for _ in range(7):
    sums, n = np.zeros_like(W), np.zeros(len(V)); np.add.at(sums, E[:, 0], W[E[:, 1]] / W[E[:, 1]].sum(1)[:, None]); np.add.at(n, E[:, 0], 1)
    W = .4 * W / W.sum(1)[:, None] + .6 * sums / n[:, None]
J = np.argsort(-W, 1)[:, :4]; WW = np.take_along_axis(W, J, 1); WW /= WW.sum(1)[:, None]
# ---- eyes, nose, mouth and whiskers: colours of their own, each held by one bone ----
fv, fn, fc, fj, ff = [], [], [], [], []
def part(points, normals, colour, bone, faces):
    n = len(fv); fv.extend(points); fn.extend(normals); fc.extend([colour] * len(points) if np.ndim(colour) == 1 else colour); fj.extend([ID[bone]] * len(points)); ff.extend([[i + n for i in f] for f in faces])
def onto(p):  # where the face is, straight ahead of p
    p = A(p, float)[None]
    for _ in range(60): p = p - A((0, 0, 1)) * np.clip(skin(p), -.004, .004)[:, None] * .6
    return p[0]
rgb = lambda h: [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else 0 for i in (1, 3, 5)]
def disc(c, rx, ry, lift, colour, bone, tilt=0, n=22, point=0):
    ring, points, normals = 5, [], []
    for r in range(ring + 1):
        for k in range(n):
            a = k / n * 2 * np.pi; x, y = np.cos(a) * rx * r / ring, np.sin(a) * ry * r / ring * (1 - point * abs(np.cos(a)) ** 3)
            x, y = x * np.cos(tilt) - y * np.sin(tilt), x * np.sin(tilt) + y * np.cos(tilt)
            p = A((c[0] + x, c[1] + y, .262)); bulge = .0022 * (1 - (r / ring) ** 2)
            for _ in range(40): p[2] -= np.clip(skin(p[None])[0], -.004, .004) * .6
            g = slope(p[None])[0]; g /= np.linalg.norm(g); points.append(p + g * (lift + bulge)); normals.append(g)
    faces = [f for r in range(ring) for k in range(n) for f in ([r * n + k, (r + 1) * n + k, (r + 1) * n + (k + 1) % n], [r * n + k, (r + 1) * n + (k + 1) % n, r * n + (k + 1) % n])]
    part(points, normals, colour, bone, faces)
for s, x in (('L', 1), ('R', -1)):
    c = (.0285 * x, .318)
    disc(c, .0172, .0158, .0004, rgb('#2a1c17'), 'eye' + s, .22 * x)
    disc(c, .0148, .0138, .0012, rgb('#d9a534'), 'eye' + s, .22 * x)
    disc((c[0], c[1] - .003), .0118, .0095, .0019, rgb('#f0cb58'), 'eye' + s, .22 * x)
    disc((c[0] - .0012 * x, c[1]), .0074, .0112, .0027, rgb('#120d0c'), 'eye' + s)
    disc((c[0] + .0045, c[1] + .0055), .0032, .0032, .0042, rgb('#ffffff'), 'eye' + s, n=10)
    disc((c[0] - .004, c[1] - .005), .0016, .0016, .0042, rgb('#ffffff'), 'eye' + s, n=8)
disc((0, .3015), .0078, .0052, .0012, rgb('#d9776c'), 'head', n=16, point=.5)
def thread(points, r, colour, bone, thin=False):
    points = [A(p, float) for p in points]; P, M, faces = [], [], []
    for i, p in enumerate(points):
        d = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, (.2, 1, .3)); u /= np.linalg.norm(u); w = np.cross(d, u); R = r * (1 - .85 * i / (len(points) - 1)) if thin else r
        for k in range(4): a = k * np.pi / 2; o = u * np.cos(a) + w * np.sin(a); P.append(p + o * R); M.append(o)
        if i: faces += [f for k in range(4) for f in ([4 * i - 4 + k, 4 * i - 4 + (k + 1) % 4, 4 * i + (k + 1) % 4], [4 * i - 4 + k, 4 * i + (k + 1) % 4, 4 * i + k])]
    part(P, M, colour, bone, faces)
dark = rgb('#4a2a20')
thread([onto((0, y, .24)) + A((0, 0, -.0003)) for y in (.298, .2935, .289)], .0012, dark, 'head')
for x in (-1, 1):
    thread([onto((x * a, b, .24)) + A((0, 0, -.0003)) for a, b in ((0, .289), (.004, .2845), (.0095, .2825), (.015, .2845), (.0185, .2885))], .0012, dark, 'head')
    for y, up in ((.294, .012), (.289, .0), (.285, -.013)):
        p = onto((x * .02, y, .24)); thread([p + A((x * .062 * t, up * t - .012 * t * t, .03 * t - .03 * t * t)) for t in (0, .33, .66, 1)], .0011, rgb('#fffaf0'), 'head', True)
fv, fn, fc, fj, ff = A(fv), A(fn), A(fc), A(fj), A(ff)
# ---- glTF ----
blob, views, accs = b'', [], []
def put(a, kind, typ, box=False, norm=False):
    global blob
    a = np.ascontiguousarray(a); views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes}); blob += a.tobytes(); blob += b'\0' * (-len(blob) % 4)
    acc = {'bufferView': len(views) - 1, 'componentType': kind, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ}
    if box: acc.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    if norm: acc['normalized'] = True
    accs.append(acc); return len(accs) - 1
def q8(n): return np.concatenate([np.round(n * 127), np.zeros((len(n), 1))], 1).astype('i1')
def w8(w):
    w = np.round(w * 255).astype(int); w[:, 0] += 255 - w.sum(1); return w.astype('u1')
fur = {'POSITION': put(V.astype('<f4'), 5126, 'VEC3', True), 'NORMAL': put(N.astype('<f4'), 5126, 'VEC3'), 'JOINTS_0': put(J.astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': put(w8(WW), 5121, 'VEC4', norm=True)}
one = np.zeros((len(fv), 4)); one[:, 0] = 1; joint = np.zeros((len(fv), 4)); joint[:, 0] = fj
face = {'POSITION': put(fv.astype('<f4'), 5126, 'VEC3', True), 'NORMAL': put(fn.astype('<f4'), 5126, 'VEC3'), 'COLOR_0': put(fc.astype('<f4'), 5126, 'VEC3'), 'JOINTS_0': put(joint.astype('u1'), 5121, 'VEC4'), 'WEIGHTS_0': put(w8(one), 5121, 'VEC4', norm=True)}
inverse = np.tile(np.eye(4), (len(BONES), 1, 1))
for i, b in enumerate(BONES): inverse[i, 3, :3] = -A(b[2])
nodes = [{'name': n, 'translation': (A(at, float) - (A(BONES[p][2]) if p >= 0 else 0)).tolist(), 'children': [k for k, b in enumerate(BONES) if b[1] == i]} for i, (n, p, at) in enumerate(BONES)]
for b in nodes:
    if not b['children']: del b['children']
m = len(nodes); nodes += [{'name': 'bulu', 'mesh': 0, 'skin': 0}, {'name': 'muka', 'mesh': 1, 'skin': 0}]
doc = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0, m, m + 1]}], 'nodes': nodes,
       'meshes': [{'primitives': [{'attributes': fur, 'indices': put(F.astype('<u2').reshape(-1), 5123, 'SCALAR')}]}, {'primitives': [{'attributes': face, 'indices': put(ff.astype('<u2').reshape(-1), 5123, 'SCALAR')}]}],
       'skins': [{'joints': list(range(len(BONES))), 'inverseBindMatrices': put(inverse.astype('<f4').reshape(-1, 16), 5126, 'MAT4')}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
text = json.dumps(doc, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(blob)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print('CAT', len(V), len(F), len(fv), len(blob))
