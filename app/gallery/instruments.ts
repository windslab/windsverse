import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, CLOTH, Kit, LEATHER, WOOD_X, WOOD_Y, WOOD_Z, type Finish } from './cameras';

// The instruments of the music studio, each in metres with its front towards +z. What hangs on a wall
// has its back at z = 0 and the foot of its body at y = 0; what stands has the floor at y = 0.

export const CHROME: Finish = [0xc4c4c6, 0.18, 0.95],
  STEEL: Finish = [0x8f9194, 0.34, 0.9],
  GOLD: Finish = [0xb58d46, 0.26, 0.92],
  INK: Finish = [0x101011, 0.42, 0.1],
  MATT: Finish = [0x19191a, 0.72, 0.05],
  LACQUER: Finish = [0x050505, 0.07, 0.05],
  IVORY: Finish = [0xe6e1d3, 0.3, 0],
  EBONY: Finish = [0x17110e, 0.42, 0, WOOD_Y],
  MAPLE: Finish = [0xb98550, 0.36, 0, WOOD_Y],
  MAHOGANY: Finish = [0x55210f, 0.24, 0, WOOD_Y];

/** A closed outline through points on its right-hand side, from the foot to the head, mirrored. */
function mirrored(half: number[][], scale = 1) {
  const right = half.map(([x, y]) => new THREE.Vector2(x * scale, y * scale)),
    left = right
      .slice(1, -1)
      .reverse()
      .map(({ x, y }) => new THREE.Vector2(-x, y));
  return outline([...right, ...left]);
}
function outline(points: THREE.Vector2[]) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(({ x, y }) => new THREE.Vector3(x, y, 0)),
    true,
    'centripetal',
  );
  return new THREE.Shape(
    curve.getPoints(points.length * 7).map(({ x, y }) => new THREE.Vector2(x, y)),
  );
}
const shape = (points: number[][]) =>
  new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** A slab cut to `form`, its back at `z`. The edges are rounded inwards by `bevel`. */
function plate(
  k: Kit,
  f: Finish,
  form: THREE.Shape,
  deep: number,
  bevel: number,
  z: number,
  y = 0,
) {
  const b = Math.min(bevel, deep / 2.05);
  k.add(
    new THREE.ExtrudeGeometry(form, {
      depth: deep - b * 2,
      bevelEnabled: b > 0,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelThickness: b,
      bevelSegments: k.round > 20 ? 4 : 2,
      curveSegments: 12,
    }),
    f,
    0,
    y,
    z + b,
  );
}
/** Something turned on a lathe, upright: pairs of radius and height. */
export function pot(k: Kit, f: Finish, points: number[][], x = 0, y = 0, z = 0) {
  k.add(
    new THREE.LatheGeometry(
      points.map(([r, h]) => new THREE.Vector2(r, h)),
      k.round,
    ),
    f,
    x,
    y,
    z,
  );
}
/** A soft block: its edges are round by `r`, its faces swell by `puff`. */
export function cushion(w: number, h: number, d: number, r: number, puff: number) {
  const g = new THREE.BoxGeometry(w, h, d, 14, 8, 12),
    p = g.attributes.position,
    v = new THREE.Vector3(),
    core = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    core.set(
      THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r),
      THREE.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r),
      THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r),
    );
    const [a, b, c] = [
        1 - ((v.x * 2) / w) ** 2,
        1 - ((v.y * 2) / h) ** 2,
        1 - ((v.z * 2) / d) ** 2,
      ],
      out = v.clone().sub(core).normalize();
    v.copy(core).addScaledVector(out, r);
    v.x += Math.sign(v.x) * puff * b * c * Math.abs(out.x);
    v.y += Math.sign(v.y) * puff * a * c * Math.abs(out.y);
    v.z += Math.sign(v.z) * puff * a * b * Math.abs(out.z);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const soft = mergeVertices(g, 1e-5);
  soft.computeVertexNormals();
  return soft;
}
/** A cable or cord through some points. */
export function cord(k: Kit, f: Finish, points: number[][], r: number, closed = false) {
  k.add(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        closed,
      ),
      points.length * (k.round > 20 ? 7 : 5),
      r,
      6,
      closed,
    ),
    f,
  );
}

type Head = 'pairs' | 'line';
/** Neck, fingerboard with its frets, strings, and the head with its pegs. */
function neck(
  k: Kit,
  o: {
    /** Height of the bridge, sounding length, and the front of the body. */
    bridge: number;
    scale: number;
    front: number;
    strings: number;
    frets: number;
    nut: number;
    from: number;
    wood: Finish;
    board: Finish;
    head: Head;
    face: Finish;
  },
) {
  const top = o.bridge + o.scale,
    end = o.bridge + o.scale / 2 ** (o.frets / 12) - 0.008,
    wide = o.nut * 1.28,
    z = o.front + 0.001,
    at = (y: number) => o.nut + ((wide - o.nut) * (top - y)) / (top - end);
  const taper = (y0: number, y1: number, grow = 0) =>
    shape([
      [-at(y0) / 2 - grow, y0],
      [at(y0) / 2 + grow, y0],
      [at(y1) / 2 + grow, y1],
      [-at(y1) / 2 - grow, y1],
    ]);
  plate(k, o.wood, taper(o.from, top + 0.012), 0.021, 0.009, z - 0.02);
  plate(k, o.board, taper(end, top), 0.0055, 0.0012, z);
  k.box(IVORY, o.nut, 0.005, 0.0075, 0, top, z + 0.004, 0);
  for (let n = 1; n <= o.frets; n++) {
    const y = o.bridge + o.scale / 2 ** (n / 12);
    k.box(CHROME, at(y) - 0.001, 0.0011, 0.0011, 0, y, z + 0.0058, 0);
    if ([3, 5, 7, 9, 12, 15, 17, 19].includes(n)) {
      const mid = (y + o.bridge + o.scale / 2 ** ((n - 1) / 12)) / 2;
      for (const x of n === 12 ? [-0.011, 0.011] : [0])
        k.add(new THREE.CircleGeometry(0.0032, 14), IVORY, x, mid, z + 0.00575);
    }
  }
  // The head leans back a little; its pegs stand in pairs or in one line.
  const h = new Kit(k.round, 1),
    long = o.head === 'line' ? 0.045 * o.strings * 0.72 + 0.06 : 0.034 * o.strings * 0.72 + 0.045,
    half = o.nut / 2;
  h.add(
    new THREE.ExtrudeGeometry(
      o.head === 'pairs'
        ? shape([
            [-half, 0],
            [half, 0],
            [half + 0.012, 0.03],
            [half + 0.017, long],
            [0.004, long + 0.008],
            [-0.004, long + 0.008],
            [-half - 0.017, long],
            [-half - 0.012, 0.03],
          ])
        : outline(
            [
              [-half, 0],
              [half, 0],
              [half + 0.004, 0.03],
              [half - 0.002, long * 0.6],
              [half + 0.012, long * 0.86],
              [half + 0.002, long],
              [-half - 0.014, long * 0.97],
              [-half - 0.022, long * 0.86],
              [-half - 0.016, 0.05],
            ].map(([x, y]) => new THREE.Vector2(x, y)),
          ),
      { depth: 0.013, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 },
    ),
    o.face,
  );
  const posts: number[][] = [];
  for (let i = 0; i < o.strings; i++) {
    const pair = o.head === 'pairs',
      side = pair ? (i < o.strings / 2 ? -1 : 1) : -1,
      step = pair ? (i < o.strings / 2 ? i : o.strings - 1 - i) : i,
      y = 0.034 + step * (pair ? 0.044 : 0.036),
      x = pair ? side * (half - 0.001) : -half * 0.35 + i * 0.0012;
    posts.push([x, y]);
    h.add(
      new THREE.CylinderGeometry(0.0032, 0.0042, 0.012, 12).rotateX(Math.PI / 2),
      CHROME,
      x,
      y,
      0.019,
    );
    h.add(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 16).rotateX(Math.PI / 2),
      CHROME,
      x,
      y,
      0.0145,
    );
    const out = side * (pair ? half + 0.03 : half + 0.032);
    bar(h, CHROME, [x, y, 0.004], [out, y, 0.004], 0.0022);
    h.add(new THREE.SphereGeometry(0.0085, 12, 8).scale(0.75, 0.95, 0.42), CHROME, out, y, 0.004);
  }
  const lean = 0.2;
  k.parts.push(
    h
      .make()
      .translate(0, 0, -0.0125)
      .rotateX(-lean)
      .translate(0, top + 0.004, z + 0.005),
  );
  for (let i = 0; i < o.strings; i++) {
    const t = i / (o.strings - 1) - 0.5,
      r = o.strings === 4 && o.scale > 0.7 ? 0.0014 - i * 0.0002 : 0.00085 - i * 0.00006,
      [px, py] = posts[i];
    bar(
      k,
      CHROME,
      [t * wide * 0.86, o.bridge, o.front + 0.0125],
      [t * o.nut * 0.8, top + 0.002, z + 0.0095],
      r,
    );
    bar(
      k,
      CHROME,
      [t * o.nut * 0.8, top + 0.002, z + 0.0095],
      [px, top + py * Math.cos(lean), z + 0.0185 - py * Math.sin(lean)],
      r,
    );
  }
}

const FLAT_TOP = [
  [0, 0],
  [0.1, 0.008],
  [0.172, 0.06],
  [0.2, 0.15],
  [0.176, 0.24],
  [0.134, 0.305],
  [0.142, 0.375],
  [0.14, 0.43],
  [0.095, 0.483],
  [0.04, 0.498],
  [0, 0.5],
];
/** A steel-string guitar, or, small and brown, a ukulele. */
export function acoustic(round: number, uke = false) {
  const k = new Kit(round, 1),
    size = uke ? 0.52 : 1,
    deep = uke ? 0.062 : 0.108,
    form = mirrored(FLAT_TOP, size),
    grown = mirrored(FLAT_TOP, size * 1.008),
    side: Finish = uke ? [0x6b3216, 0.3, 0, WOOD_Y] : [0x3a170c, 0.16, 0, WOOD_Y],
    top: Finish = uke ? [0x8d4c22, 0.32, 0, WOOD_Y] : [0xa8622a, 0.26, 0, WOOD_Y],
    hole = 0.33 * size,
    r = 0.05 * size;
  plate(k, side, form, deep - 0.003, 0.004, 0);
  plate(k, uke ? EBONY : IVORY, grown, 0.004, 0.001, deep - 0.006, -0.002 * size);
  plate(k, top, form, 0.004, 0.0012, deep - 0.004);
  k.add(new THREE.CircleGeometry(r, 48), [0x070403, 1, 0], 0, hole, deep + 0.0006);
  for (const [at, w, f] of [
    [1.03, 0.0022, EBONY],
    [1.16, 0.004, uke ? IVORY : [0x2f7a6b, 0.2, 0.3]],
    [1.28, 0.0012, EBONY],
  ] as [number, number, Finish][])
    k.add(new THREE.RingGeometry(r * at, r * at + w, 48), f, 0, hole, deep + 0.0008);
  if (!uke)
    plate(
      k,
      [0x1a0d08, 0.15, 0.05],
      outline(
        [
          [0.048, 0.36],
          [0.062, 0.345],
          [0.062, 0.31],
          [0.09, 0.25],
          [0.1, 0.215],
          [0.078, 0.205],
          [0.05, 0.225],
          [0.036, 0.272],
          [0.052, 0.3],
          [0.056, 0.33],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
      ),
      0.0014,
      0.0002,
      deep,
    );
  const bridge = 0.155 * size;
  k.box(EBONY, 0.155 * size, 0.026 * size, 0.008, 0, bridge - 0.018 * size, deep + 0.004, 0.003);
  k.box(IVORY, 0.078 * size, 0.0026, 0.011, 0, bridge - 0.001, deep + 0.0055, 0);
  neck(k, {
    bridge,
    scale: uke ? 0.38 : 0.648,
    front: deep,
    strings: uke ? 4 : 6,
    frets: uke ? 15 : 20,
    nut: uke ? 0.036 : 0.044,
    from: 0.47 * size,
    wood: uke ? [0x5b2a13, 0.4, 0, WOOD_Y] : [0x4a1d0e, 0.35, 0, WOOD_Y],
    board: EBONY,
    head: 'pairs',
    face: uke ? [0x6b3216, 0.3, 0, WOOD_Y] : [0x1d0d08, 0.15, 0],
  });
  return k.make();
}

const HORNED = [
  [0.02, 0.004],
  [0.1, 0.012],
  [0.152, 0.052],
  [0.165, 0.112],
  [0.148, 0.172],
  [0.119, 0.222],
  [0.12, 0.268],
  [0.142, 0.312],
  [0.146, 0.342],
  [0.122, 0.348],
  [0.086, 0.318],
  [0.046, 0.298],
  [0, 0.302],
  [-0.044, 0.308],
  [-0.072, 0.334],
  [-0.1, 0.382],
  [-0.128, 0.402],
  [-0.146, 0.382],
  [-0.138, 0.322],
  [-0.117, 0.252],
  [-0.124, 0.202],
  [-0.152, 0.146],
  [-0.165, 0.094],
  [-0.146, 0.036],
  [-0.08, 0.004],
];
/** A solid guitar with two horns, or the longer bass. */
export function electric(round: number, paint: Finish, guard: Finish, bass = false) {
  const k = new Kit(round, 1),
    size = bass ? 1.1 : 1,
    deep = 0.042,
    vectors = (points: number[][]) => points.map(([x, y]) => new THREE.Vector2(x * size, y * size)),
    bridge = 0.105 * size;
  plate(k, paint, outline(vectors(HORNED)), deep, 0.009, 0);
  plate(
    k,
    guard,
    outline(
      vectors([
        [0.03, 0.09],
        [0.1, 0.062],
        [0.126, 0.085],
        [0.114, 0.16],
        [0.1, 0.24],
        [0.104, 0.292],
        [0.075, 0.29],
        [0.036, 0.268],
        [-0.034, 0.27],
        [-0.07, 0.305],
        [-0.096, 0.3],
        [-0.084, 0.24],
        [-0.052, 0.185],
        [-0.046, 0.12],
      ]),
    ),
    0.0022,
    0.0004,
    deep,
  );
  const coil = (y: number, tilt: number, w: number) => {
    const p = new Kit(12, 1).box([0xded8c8, 0.4, 0], w, 0.0175, 0.008, 0, -0.00875, 0, 0.004);
    for (let i = 0; i < (bass ? 4 : 6); i++)
      p.add(
        new THREE.CylinderGeometry(0.0024, 0.0024, 0.001, 10).rotateX(Math.PI / 2),
        STEEL,
        (i / (bass ? 3 : 5) - 0.5) * w * 0.74,
        0,
        0.0043,
      );
    k.parts.push(
      p
        .make()
        .rotateZ(tilt)
        .translate(0, y * size, deep + 0.004),
    );
  };
  if (bass) {
    coil(0.17, 0, 0.09);
    coil(0.23, 0, 0.09);
  } else
    for (const [y, t] of [
      [0.135, 0.2],
      [0.187, 0],
      [0.237, 0],
    ])
      coil(y, t, 0.084);
  k.box(CHROME, 0.078, 0.034, 0.006, 0, bridge - 0.022, deep + 0.003, 0.001);
  const count = bass ? 4 : 6;
  for (let i = 0; i < count; i++)
    k.box(
      STEEL,
      0.0085,
      0.02,
      0.005,
      (i / (count - 1) - 0.5) * 0.057,
      bridge - 0.012,
      deep + 0.008,
      0.001,
    );
  if (!bass) {
    cord(
      k,
      CHROME,
      [
        [0.032, bridge - 0.008, deep + 0.006],
        [0.044, bridge + 0.005, deep + 0.03],
        [0.07, bridge + 0.05, deep + 0.034],
        [0.086, bridge + 0.09, deep + 0.03],
      ],
      0.0024,
    );
    k.add(
      new THREE.SphereGeometry(0.0055, 10, 8).scale(1, 1.6, 1),
      IVORY,
      0.088,
      bridge + 0.096,
      deep + 0.03,
    );
  }
  for (const [x, y] of [
    [0.078, 0.158],
    [0.092, 0.122],
    [0.106, 0.086],
  ])
    k.add(
      new THREE.CylinderGeometry(0.0095, 0.0115, 0.011, 24).rotateX(Math.PI / 2),
      bass ? CHROME : IVORY,
      x * size,
      y * size,
      deep + 0.007,
    );
  neck(k, {
    bridge,
    scale: bass ? 0.864 : 0.648,
    front: deep,
    strings: count,
    frets: bass ? 20 : 21,
    nut: bass ? 0.04 : 0.042,
    from: 0.27 * size,
    wood: MAPLE,
    board: bass ? [0x2a130b, 0.45, 0, WOOD_Y] : [0xc08d55, 0.28, 0, WOOD_Y],
    head: 'line',
    face: MAPLE,
  });
  return k.make();
}

const FIDDLE = [
  [0, 0],
  [0.05, 0.007],
  [0.094, 0.04],
  [0.104, 0.082],
  [0.092, 0.118],
  [0.083, 0.139],
  [0.07, 0.146],
  [0.057, 0.17],
  [0.055, 0.194],
  [0.062, 0.216],
  [0.077, 0.23],
  [0.074, 0.25],
  [0.084, 0.284],
  [0.076, 0.322],
  [0.044, 0.348],
  [0.014, 0.355],
  [0, 0.355],
];
const ARCH = 0.0085;
/** Half the width of the violin's body at every height. */
const girth = mirrored(FIDDLE)
  .getPoints()
  .filter(({ x }) => x > 0)
  .sort((p, q) => p.y - q.y);
const wideAt = (y: number) => {
  const i = girth.findIndex((p) => p.y >= y);
  if (i < 1) return i < 0 ? 0.001 : girth[0].x;
  const [p, q] = [girth[i - 1], girth[i]];
  return THREE.MathUtils.lerp(p.x, q.x, (y - p.y) / Math.max(1e-6, q.y - p.y));
};
/** How far the belly rises above its edge at a point: flat near the rim, then swelling. */
function arched(x: number, y: number) {
  const w = Math.max(0.004, wideAt(y) - 0.0045),
    u = Math.min(1, Math.abs(x) / w),
    end = THREE.MathUtils.smoothstep(Math.min(y, 0.355 - y), 0.004, 0.07);
  return ARCH * end * (1 - u * u) ** 1.4;
}
/** The curved belly of a cello for `violin`, or, `size` 2.12, what lies on it: its uv spans the body. */
export function celloBelly(size = 1, over = 0) {
  const U = 26,
    V = 70,
    g = new THREE.PlaneGeometry(2, 1, U, V),
    at = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i < at.count; i++) {
    const y = 0.0035 + (at.getY(i) + 0.5) * 0.348,
      x = at.getX(i) * Math.max(0.001, wideAt(y) - 0.0035);
    at.setXYZ(i, x, y, arched(x, y) + over);
    uv.setXY(i, 0.5 + x / 0.22, y / 0.355);
  }
  g.computeVertexNormals();
  return size === 1 ? g : g.translate(0, 0, 0.0745).scale(size, size, size);
}
/** The edge of that belly, for whoever draws on it: points in its own measure, `inset` from the rim. */
export const celloEdge = (inset: number) => {
  const right = Array.from({ length: 90 }, (_, i) => {
    const y = inset + (i / 89) * (0.355 - inset * 2);
    return [Math.max(0, wideAt(y) - inset), y];
  });
  return [...right, ...right.map(([x, y]) => [-x, y]).reverse()];
};
/** A violin of its natural size, without a bow. Three times that is a cello: `size` 2.12. */
export function violin(round: number, size = 1) {
  const k = new Kit(round, 1),
    cello = size > 1.5,
    VARNISH: Finish = [cello ? 0x66391b : 0x80300e, cello ? 0.52 : 0.17, 0, WOOD_Y],
    BLACK: Finish = [0x0c0908, cello ? 0.55 : 0.35, 0, WOOD_Y],
    rib = cello ? 0.054 : 0.03;
  const inner = mirrored(FIDDLE, 0.975);
  k.add(
    new THREE.ExtrudeGeometry(inner, { depth: rib, bevelEnabled: false, curveSegments: 8 }),
    [cello ? 0x4a2812 : 0x5c1f0a, cello ? 0.58 : 0.22, 0, WOOD_Y],
    0,
    0.004,
    0.006,
  );
  plate(k, VARNISH, mirrored(FIDDLE), 0.012, 0.02, 0);
  plate(k, VARNISH, mirrored(FIDDLE), 0.02, 0.026, rib + 0.0005);
  const flat = rib + 0.0205,
    top = flat + (cello ? ARCH : 0),
    // The f-holes lie on the belly, which curves down towards the edge.
    lie = (x: number, y: number) => (cello ? flat + arched(x, y) + 0.0004 : top - 0.0008);
  if (cello) k.add(celloBelly(), VARNISH, 0, 0, flat);
  // The two f-shaped holes, each a thin line with a dot at either end.
  for (const side of [-1, 1]) {
    cord(
      k,
      [0x070302, 0.9, 0],
      [
        [side * 0.03, 0.216, lie(0.03, 0.216)],
        [side * 0.0365, 0.221, lie(0.0365, 0.221)],
        [side * 0.038, 0.205, lie(0.038, 0.205)],
        [side * 0.042, 0.182, lie(0.042, 0.182)],
        [side * 0.046, 0.16, lie(0.046, 0.16)],
        [side * 0.05, 0.146, lie(0.05, 0.146)],
        [side * 0.057, 0.15, lie(0.057, 0.15) - 0.0004],
      ],
      0.0014,
    );
    k.add(
      new THREE.CircleGeometry(0.0034, 14),
      [0x070302, 0.9, 0],
      side * 0.0305,
      0.2145,
      lie(0.0305, 0.2145) + 0.0012,
    );
    k.add(
      new THREE.CircleGeometry(0.0042, 14),
      [0x070302, 0.9, 0],
      side * 0.0555,
      0.1525,
      lie(0.0555, 0.1525) + 0.0014,
    );
  }
  // Bridge, tailpiece, fingerboard.
  plate(
    k,
    [0xb98a55, 0.6, 0, WOOD_Y],
    shape([
      [-0.021, 0],
      [0.021, 0],
      [0.017, 0.012],
      [0.019, 0.024],
      [0, 0.029],
      [-0.019, 0.024],
      [-0.017, 0.012],
    ]),
    0.003,
    0,
    0,
  );
  const bridge = k.parts.pop()!;
  k.parts.push(bridge.rotateX(Math.PI / 2).translate(0, 0.182, top));
  plate(
    k,
    BLACK,
    shape([
      [-0.009, 0.012],
      [0.009, 0.012],
      [0.021, 0.118],
      [0, 0.126],
      [-0.021, 0.118],
    ]),
    0.006,
    0.002,
    top + 0.004,
  );
  plate(
    k,
    BLACK,
    shape([
      [-0.021, 0.235],
      [0.021, 0.235],
      [0.012, 0.505],
      [-0.012, 0.505],
    ]),
    0.007,
    0.003,
    top + 0.009,
  );
  plate(
    k,
    VARNISH,
    shape([
      [-0.017, 0.345],
      [0.017, 0.345],
      [0.0115, 0.51],
      [-0.0115, 0.51],
    ]),
    0.02,
    0.008,
    top - 0.01,
  );
  // Pegbox with its four pegs, and the scroll.
  const box = new Kit(k.round, 1);
  plate(
    box,
    VARNISH,
    shape([
      [-0.0115, 0],
      [0.0115, 0],
      [0.008, 0.07],
      [-0.008, 0.07],
    ]),
    0.02,
    0.003,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1,
      y = 0.013 + i * 0.014;
    bar(box, BLACK, [-side * 0.013, y, 0.012], [side * 0.026, y, 0.012], 0.0026);
    box.add(
      new THREE.SphereGeometry(0.0085, 12, 8).scale(0.9, 0.8, 0.4),
      BLACK,
      side * 0.031,
      y,
      0.012,
    );
  }
  const spiral: number[][] = [];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 3.6,
      r = 0.0165 * (1 - i / 34);
    spiral.push([0, 0.074 + Math.sin(a - 0.4) * r + 0.009, 0.006 - Math.cos(a - 0.4) * r + 0.006]);
  }
  for (const x of [-0.0055, 0, 0.0055])
    cord(
      box,
      VARNISH,
      spiral.map(([, y, z]) => [x, y, z]),
      0.0046,
    );
  k.parts.push(
    box
      .make()
      .translate(0, 0, -0.016)
      .rotateX(-0.24)
      .translate(0, 0.506, top + 0.008),
  );
  for (let i = 0; i < 4; i++) {
    const t = i / 3 - 0.5,
      r = cello ? 0.0004 + (3 - i) * 0.00012 : 0.0006;
    bar(k, CHROME, [t * 0.034, 0.182, top + 0.029], [t * 0.017, 0.505, top + 0.0175], r);
    bar(k, CHROME, [t * 0.034, 0.182, top + 0.029], [t * 0.026, 0.112, top + 0.0105], r);
  }
  if (cello) {
    const heart: Finish = [0x0a0605, 0.95, 0],
      silk: Finish = [0x5a1420, 0.9, 0, CLOTH];
    // The spike, its collar with a thumbscrew, a tip of rubber.
    bar(k, STEEL, [0, -0.13, rib * 0.6], [0, 0.01, rib * 0.6], 0.0022);
    k.add(new THREE.CylinderGeometry(0.0075, 0.0105, 0.016, 20), BLACK, 0, -0.004, rib * 0.6);
    k.add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 14), GOLD, 0, -0.014, rib * 0.6);
    bar(k, GOLD, [0.003, -0.014, rib * 0.6], [0.011, -0.014, rib * 0.6], 0.0016);
    k.add(new THREE.SphereGeometry(0.0042, 12, 8), MATT, 0, -0.13, rib * 0.6);
    // The bridge is cut open: a heart in the middle, an eye on either side, two feet.
    for (const [x, y, r] of [
      [0, 0.0165, 0.003],
      [-0.0105, 0.0135, 0.0024],
      [0.0105, 0.0135, 0.0024],
      [0, 0.0035, 0.0052],
    ])
      k.add(
        new THREE.CircleGeometry(r, 16).rotateX(-Math.PI / 2).rotateX(Math.PI),
        heart,
        x,
        0.1787,
        top + y,
      );
    for (const s of [-1, 1])
      k.box(
        [0xb98a55, 0.6, 0, WOOD_Y],
        0.012,
        0.006,
        0.003,
        s * 0.0155,
        0.177,
        top + 0.0012,
        0.001,
      );
    // The tail gut over its saddle; four fine tuners; silk where the strings end.
    for (const s of [-1, 1])
      cord(
        k,
        MATT,
        [
          [s * 0.0055, 0.018, top + 0.007],
          [s * 0.005, 0.002, flat + 0.006],
          [s * 0.004, -0.002, rib * 0.8],
        ],
        0.0011,
      );
    k.box(BLACK, 0.02, 0.006, 0.006, 0, 0, flat + 0.002, 0.0015);
    for (let i = 0; i < 4; i++) {
      const t = i / 3 - 0.5;
      k.add(
        new THREE.CylinderGeometry(0.0022, 0.0022, 0.004, 10).rotateX(Math.PI / 2),
        CHROME,
        t * 0.031,
        0.104,
        top + 0.0145,
      );
      bar(k, CHROME, [t * 0.031, 0.104, top + 0.011], [t * 0.029, 0.093, top + 0.0145], 0.0009);
      bar(k, silk, [t * 0.0265, 0.114, top + 0.0109], [t * 0.029, 0.137, top + 0.0168], 0.0011);
      bar(k, silk, [t * 0.0165, 0.508, top + 0.0172], [t * 0.011, 0.523, top + 0.008], 0.0009);
    }
    // The nut, and the button where the neck meets the body.
    k.box([0xb7a98c, 0.5, 0], 0.024, 0.0045, 0.006, 0, 0.5035, top + 0.0145, 0.001);
    // A thin strip of ebony all around the ribs: the lining shows at the corners.
    for (const s of [-1, 1])
      for (const y of [0.1395, 0.2305])
        k.box(
          [0x2a150a, 0.7, 0],
          0.0016,
          0.006,
          rib,
          s * (y < 0.2 ? 0.0815 : 0.0755),
          y - 0.003,
          rib / 2 + 0.006,
          0,
        );
  } else
    k.add(
      new THREE.SphereGeometry(0.026, 20, 12).scale(1.2, 0.8, 0.25),
      BLACK,
      -0.045,
      0.032,
      top + 0.004,
    );
  return k.make(size);
}
/** The bow, upright, hair towards the left. */
export function bow(round: number, long: number) {
  const k = new Kit(round, 1),
    stick: Finish = [0x4a190b, 0.3, 0];
  cord(
    k,
    stick,
    [
      [0.006, 0, 0],
      [-0.002, long * 0.3, 0],
      [-0.008, long * 0.6, 0],
      [0, long, 0],
    ],
    0.004,
  );
  k.box([0xd8d2c0, 0.7, 0], 0.0012, long * 0.94, 0.009, -0.02, long * 0.05, 0, 0);
  k.box([0x0c0908, 0.35, 0], 0.024, 0.045, 0.012, -0.01, long * 0.03, 0, 0.003);
  k.box(stick, 0.024, 0.01, 0.009, -0.01, long * 0.985, 0, 0.002);
  k.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.018, 12), CHROME, 0.007, -0.01, 0);
  return k.make();
}

/** A grand piano with its lid up. The keys are at z = 0, the tail lies along -z. */
export function grandPiano(round: number) {
  const k = new Kit(round, 1),
    GLOSS = LACQUER,
    lying = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2),
    // The case seen from above, with z written as y upwards.
    tail = (inset: number, from: number) => {
      const s = new THREE.Shape(),
        i = inset;
      s.moveTo(-0.75 + i, from);
      s.lineTo(0.75 - i, from);
      s.lineTo(0.75 - i, 0.62);
      s.bezierCurveTo(0.75 - i, 1.06, 0.26 - i * 0.6, 0.96, 0.2 - i * 0.8, 1.42);
      s.bezierCurveTo(0.17 - i, 1.8 - i * 0.4, -0.06, 1.93 - i, -0.34, 1.93 - i);
      s.bezierCurveTo(-0.62 + i * 0.4, 1.93 - i, -0.75 + i, 1.8 - i, -0.75 + i, 1.56);
      s.closePath();
      return s;
    },
    LOW = 0.66,
    RIM = 0.99;
  const rim = tail(0, 0.24);
  rim.holes.push(new THREE.Path(tail(0.045, 0.29).getPoints(20)));
  k.add(
    lying(
      new THREE.ExtrudeGeometry(rim, {
        depth: RIM - LOW,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        bevelSegments: 2,
        curveSegments: 26,
      }),
    ),
    GLOSS,
    0,
    LOW,
    0,
  );
  // Inside: soundboard, the golden iron frame with its bars, strings, dampers.
  k.add(
    lying(new THREE.ShapeGeometry(tail(0.04, 0.28), 26)),
    [0xa9773c, 0.4, 0, WOOD_Z],
    0,
    0.83,
    0,
  );
  const iron = tail(0.06, 0.42),
    window = tail(0.13, 0.74);
  iron.holes.push(new THREE.Path(window.getPoints(20)));
  const FRAME: Finish = [0x9c7431, 0.32, 0.8];
  k.add(
    lying(
      new THREE.ExtrudeGeometry(iron, {
        depth: 0.014,
        bevelSize: 0.004,
        bevelThickness: 0.003,
        bevelSegments: 2,
        curveSegments: 26,
      }),
    ),
    FRAME,
    0,
    0.87,
    0,
  );
  for (const [x0, x1, z1] of [
    [-0.36, -0.42, 1.84],
    [-0.02, -0.12, 1.8],
    [0.3, 0.2, 1.2],
  ])
    bar(k, FRAME, [x0, 0.9, -0.45], [x1, 0.9, -z1 + 0.04], 0.022, 0.03);
  for (let i = 0; i < 74; i++) {
    const t = i / 73,
      x = -0.62 + t * 1.24,
      far = t < 0.62 ? 1.78 - t * t * 0.95 : THREE.MathUtils.lerp(1.4, 0.72, (t - 0.62) / 0.38);
    bar(
      k,
      i < 22 ? [0xa9642f, 0.3, 0.9] : CHROME,
      [x, 0.893, -0.5],
      [x - 0.06 * (1 - t), 0.893, -far],
      i < 22 ? 0.0021 : 0.0009,
    );
    k.add(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.02, 6),
      STEEL,
      x,
      0.9,
      -0.45 - (i % 3) * 0.012,
    );
    if (t < 0.85) k.box(INK, 0.011, 0.012, 0.045, x, 0.897, -0.63 - (1 - t) * 0.06, 0);
  }
  for (let i = 0; i < 5; i++)
    k.add(
      new THREE.TorusGeometry(0.03, 0.006, 6, 20).rotateX(Math.PI / 2),
      FRAME,
      -0.5 + i * 0.24,
      0.888,
      -1.02 - (i % 2) * 0.1 + (i > 2 ? 0.25 : 0),
    );
  // Keybed, cheeks, the fall with the fallboard, 88 keys.
  k.box(GLOSS, 1.5, 0.075, 0.33, 0, LOW - 0.045, -0.13, 0.004);
  for (const side of [-1, 1]) k.box(GLOSS, 0.105, 0.115, 0.3, side * 0.6975, 0.68, -0.125, 0.012);
  k.box(GLOSS, 1.29, 0.026, 0.025, 0, 0.69, 0.02, 0.004);
  k.box(GLOSS, 1.29, 0.13, 0.018, 0, 0.735, -0.178, 0.006);
  k.box(GLOSS, 1.5, 0.05, 0.12, 0, RIM - 0.053, -0.25, 0.006);
  k.box([0x6b1720, 0.95, 0, CLOTH], 1.285, 0.004, 0.012, 0, 0.7385, -0.163, 0);
  const pitch = 1.284 / 52;
  for (let i = 0; i < 52; i++)
    k.box(IVORY, pitch - 0.0011, 0.018, 0.148, -0.642 + (i + 0.5) * pitch, 0.7185, -0.085, 0.0014);
  for (let i = 0; i < 51; i++)
    // The keyboard begins on A: black keys after A, C, D, F and G.
    if ([0, 2, 3, 5, 6].includes(i % 7))
      k.box(
        [0x0d0c0c, 0.3, 0],
        0.0115,
        0.02,
        0.095,
        -0.642 + (i + 1) * pitch,
        0.7305,
        -0.112,
        0.0025,
      );
  // Music desk.
  k.box(GLOSS, 0.74, 0.24, 0.012, 0, 0.99, -0.34, 0.004);
  k.parts.push(k.parts.pop()!.translate(0, -0.99, 0.34).rotateX(-0.28).translate(0, 0.985, -0.37));
  k.box(GLOSS, 0.74, 0.014, 0.05, 0, 0.982, -0.35, 0.004);
  for (const [x, turn] of [
    [-0.105, 0.03],
    [0.105, -0.03],
  ]) {
    k.box([0xd9d3c4, 0.95, 0], 0.205, 0.27, 0.002, 0, 0, 0, 0);
    k.parts.push(k.parts.pop()!.rotateY(turn).rotateX(-0.28).translate(x, 1.0, -0.362));
  }
  // The lid turns about the straight side; a stick holds it.
  const lid = lying(
      new THREE.ExtrudeGeometry(tail(-0.012, 0.42), {
        depth: 0.014,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        bevelSegments: 2,
        curveSegments: 26,
      }),
    ),
    open = 0.62;
  k.add(
    lid
      .translate(0.762, 0, 0)
      .rotateZ(open)
      .translate(-0.762, RIM + 0.012, 0),
    GLOSS,
  );
  // Its front third lies folded back on top of the rest.
  const flap = new THREE.BoxGeometry(1.5, 0.014, 0.34).translate(0.75, 0.034, -0.6);
  k.add(flap.rotateZ(open).translate(-0.75, RIM + 0.012, 0), GLOSS);
  bar(
    k,
    GLOSS,
    [0.69, RIM, -0.66],
    [-0.75 + 1.36 * Math.cos(open), RIM + 1.36 * Math.sin(open), -0.74],
    0.011,
  );
  for (const z of [-0.5, -0.95, -1.4])
    k.add(
      new THREE.CylinderGeometry(0.006, 0.006, 0.09, 10).rotateX(Math.PI / 2),
      GOLD,
      -0.755,
      RIM + 0.012,
      z,
    );
  // Three legs on casters, and the lyre with the pedals.
  for (const [x, z] of [
    [-0.64, -0.34],
    [0.64, -0.34],
    [-0.33, -1.6],
  ]) {
    pot(
      k,
      GLOSS,
      [
        [0.036, 0.09],
        [0.04, 0.1],
        [0.045, 0.3],
        [0.062, 0.56],
        [0.07, 0.6],
        [0.075, LOW + 0.01],
        [0, LOW + 0.01],
      ],
      x,
      0,
      z,
    );
    pot(
      k,
      GOLD,
      [
        [0, 0.055],
        [0.026, 0.055],
        [0.034, 0.07],
        [0.034, 0.1],
        [0, 0.1],
      ],
      x,
      0,
      z,
    );
    k.add(
      new THREE.CylinderGeometry(0.03, 0.03, 0.022, 20).rotateZ(Math.PI / 2),
      GOLD,
      x,
      0.03,
      z + 0.008,
    );
  }
  for (const side of [-1, 1])
    bar(k, GLOSS, [side * 0.075, 0.13, -0.36], [side * 0.1, LOW, -0.36], 0.013);
  k.box(GLOSS, 0.3, 0.05, 0.1, 0, 0.1, -0.36, 0.01);
  for (const x of [-0.07, 0, 0.07]) {
    k.box(GOLD, 0.022, 0.008, 0.13, x, 0.105, -0.27, 0.003);
    bar(k, GOLD, [x, 0.14, -0.4], [x, LOW, -0.4], 0.003);
  }
  // The bench.
  k.add(cushion(0.76, 0.09, 0.34, 0.03, 0.012), [0x1a1816, 0.5, 0, LEATHER], 0, 0.475, 0.36);
  for (let i = 0; i < 10; i++)
    k.add(
      new THREE.SphereGeometry(0.008, 8, 6).scale(1, 0.4, 1),
      INK,
      -0.3 + (i % 5) * 0.15,
      0.531,
      0.29 + Math.floor(i / 5) * 0.14,
    );
  k.box(GLOSS, 0.72, 0.05, 0.31, 0, 0.385, 0.36, 0.006);
  for (const x of [-0.32, 0.32])
    for (const z of [0.23, 0.49]) bar(k, GLOSS, [x, 0, z], [x, 0.4, z], 0.036, 0.036);
  return k.make();
}

/** One drum standing upright on y = 0, open side up. */
function drum(r: number, h: number, shell: Finish, lugs: number, round: number) {
  const k = new Kit(round, 1);
  pot(k, shell, [
    [r, 0.012],
    [r, h - 0.012],
  ]);
  // Mesh heads with their triggers underneath, hoops of chrome.
  for (const y of [0.006, h - 0.006]) {
    k.add(
      new THREE.TorusGeometry(r + 0.004, 0.0055, 8, k.round * 2).rotateX(Math.PI / 2),
      CHROME,
      0,
      y,
      0,
    );
    pot(k, CHROME, [
      [r + 0.008, y - 0.012],
      [r + 0.0085, y + 0.012],
      [r + 0.0045, y + 0.012],
    ]);
  }
  pot(
    k,
    [0xbfbdb6, 0.85, 0, CLOTH],
    [
      [r + 0.004, h - 0.004],
      [0, h - 0.003],
    ],
  );
  pot(
    k,
    [0xa9a7a0, 0.85, 0, CLOTH],
    [
      [0, 0.003],
      [r + 0.004, 0.004],
    ],
  );
  for (let i = 0; i < lugs; i++) {
    const a = ((i + 0.5) / lugs) * Math.PI * 2,
      [x, z] = [Math.cos(a) * (r + 0.011), Math.sin(a) * (r + 0.011)];
    bar(k, CHROME, [x, 0.004, z], [x, h - 0.004, z], 0.0026);
    const lug = new THREE.CapsuleGeometry(0.0085, Math.min(0.05, h * 0.3), 2, 8);
    k.add(lug, CHROME, Math.cos(a) * (r + 0.004), h / 2, Math.sin(a) * (r + 0.004));
  }
  return k.make();
}
/** A pad shaped like a cymbal: bronze, with an edge of black rubber. */
function cymbal(k: Kit, r: number, x: number, y: number, z: number, tilt: number, spin = 0) {
  const c = new Kit(Math.max(36, k.round), 1);
  pot(
    c,
    [0x8a6a2e, 0.34, 0.85],
    [
      [r * 0.93, -0.012],
      [r * 0.6, 0.0005],
      [r * 0.2, 0.012],
      [r * 0.17, 0.02],
      [r * 0.08, 0.033],
      [0, 0.036],
    ],
  );
  pot(c, MATT, [
    [r * 0.93, -0.014],
    [r, -0.017],
    [r, -0.012],
    [r * 0.92, -0.0105],
  ]);
  for (let i = 1; i < 7; i += 2)
    c.add(
      new THREE.TorusGeometry(r * (0.24 + i * 0.1), 0.0007, 3, 44).rotateX(Math.PI / 2),
      [0x6d5222, 0.4, 0.8],
      0,
      0.0112 - i * i * 0.00042 - i * 0.0008,
      0,
    );
  pot(
    c,
    [0x7a5f2c, 0.5, 0.35],
    [
      [r * 0.93, -0.0145],
      [0, 0.008],
    ].reverse(),
  );
  c.add(new THREE.CylinderGeometry(0.008, 0.012, 0.022, 14), MATT, 0, 0.045, 0);
  k.parts.push(c.make().rotateX(tilt).rotateY(spin).translate(x, y, z));
}
export function tripodStand(
  k: Kit,
  x: number,
  z: number,
  high: number,
  spread: number,
  turn = 0,
  f = CHROME,
) {
  bar(k, f, [x, 0.06, z], [x, high, z], 0.0105);
  bar(k, f, [x, 0.1, z], [x, high * 0.6, z], 0.014);
  k.add(new THREE.CylinderGeometry(0.02, 0.02, 0.035, 14), f, x, high * 0.6, z);
  k.add(new THREE.SphereGeometry(0.012, 10, 8).scale(1.7, 1, 0.6), f, x + 0.025, high * 0.6, z);
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * Math.PI * 2,
      [c, s] = [Math.cos(a), Math.sin(a)];
    bar(
      k,
      f,
      [x + c * 0.012, 0.3, z + s * 0.012],
      [x + c * spread, 0.012, z + s * spread],
      0.017,
      0.006,
    );
    bar(
      k,
      f,
      [x + c * 0.012, 0.09, z + s * 0.012],
      [x + c * spread * 0.55, 0.142, z + s * spread * 0.55],
      0.012,
      0.004,
    );
    k.add(new THREE.SphereGeometry(0.014, 10, 8), MATT, x + c * spread, 0.013, z + s * spread);
  }
}
/** An electronic drum kit in wooden shells. The drummer sits at z > 0. */
export function drumKit(round: number, shell: Finish) {
  const k = new Kit(round, 1),
    put = (g: THREE.BufferGeometry, x: number, y: number, z: number) =>
      k.parts.push(g.translate(x, y, z)),
    tilt = (g: THREE.BufferGeometry, rx: number, rz: number) => g.rotateX(rx).rotateZ(rz);
  // Bass drum on its side, with spurs and the pedal.
  put(drum(0.265, 0.4, shell, 10, round + 12).rotateX(-Math.PI / 2), 0, 0.285, -0.05);
  for (const z of [-0.055, -0.445])
    k.add(new THREE.TorusGeometry(0.272, 0.013, 8, 56), shell, 0, 0.285, z);
  k.add(new THREE.CircleGeometry(0.058, 28).rotateY(Math.PI), INK, 0.12, 0.2, -0.452);
  for (const side of [-1, 1])
    bar(k, CHROME, [side * 0.25, 0.3, -0.38], [side * 0.36, 0.01, -0.46], 0.008);
  k.box(STEEL, 0.1, 0.008, 0.31, 0, 0.002, 0.14, 0.002);
  k.box(CHROME, 0.082, 0.008, 0.26, 0, 0, 0, 0.003);
  k.parts.push(k.parts.pop()!.rotateX(0.24).translate(0, 0.05, 0.15));
  for (const side of [-1, 1])
    bar(k, CHROME, [side * 0.05, 0, 0.02], [side * 0.05, 0.22, 0.02], 0.008);
  bar(k, CHROME, [-0.06, 0.21, 0.02], [0.06, 0.21, 0.02], 0.006);
  bar(k, CHROME, [0, 0.21, 0.02], [0, 0.32, 0.06], 0.004);
  k.add(new THREE.SphereGeometry(0.028, 16, 12), [0xd8d2c4, 0.95, 0], 0, 0.33, 0.045);
  // Two toms over it on their arm.
  bar(k, CHROME, [0, 0.52, -0.24], [0, 0.76, -0.24], 0.014);
  for (const [r, h, x] of [
    [0.13, 0.19, -0.17],
    [0.155, 0.21, 0.18],
  ]) {
    put(tilt(drum(r, h, shell, 6, round + 4), 0.36, x < 0 ? -0.08 : 0.08), x, 0.6, -0.2);
    bar(k, CHROME, [0, 0.72, -0.24], [x * 0.5, 0.7, -0.23], 0.01);
  }
  // Snare on its stand, floor tom on three legs.
  put(tilt(drum(0.178, 0.135, shell, 8, round + 8), 0.08, 0.04), -0.38, 0.5, 0.24);
  tripodStand(k, -0.38, 0.24, 0.48, 0.24, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = 0.4 + (i / 3) * Math.PI * 2;
    bar(
      k,
      CHROME,
      [-0.38, 0.4, 0.24],
      [-0.38 + Math.cos(a) * 0.17, 0.51, 0.24 + Math.sin(a) * 0.17],
      0.006,
    );
  }
  put(drum(0.2, 0.37, shell, 8, round + 8), 0.55, 0.24, 0.18);
  for (let i = 0; i < 3; i++) {
    const a = 0.9 + (i / 3) * Math.PI * 2,
      [x, z] = [0.55 + Math.cos(a) * 0.222, 0.18 + Math.sin(a) * 0.222];
    bar(k, CHROME, [x, 0.01, z], [x, 0.46, z], 0.0055);
    k.add(new THREE.SphereGeometry(0.013, 10, 8), MATT, x, 0.013, z);
  }
  // Hi-hat, two crashes, ride.
  tripodStand(k, -0.7, 0.05, 0.98, 0.26, 0.2);
  cymbal(k, 0.18, -0.7, 0.86, 0.05, 0.02);
  cymbal(k, 0.18, -0.7, 0.835, 0.05, Math.PI - 0.02);
  for (const [x, z, y, r, t, s] of [
    [-0.56, -0.42, 1.2, 0.215, 0.3, 0.35],
    [0.5, -0.5, 1.28, 0.225, 0.3, -0.3],
    [0.86, -0.12, 1.0, 0.26, 0.28, -0.75],
  ]) {
    tripodStand(k, x, z, y, 0.29, x);
    cymbal(k, r, x, y + 0.01, z, t, s);
  }
  // The brain of the kit on an arm beside the hi-hat, its cables bundled along the stands.
  const brain = new Kit(16, 1)
    .box(MATT, 0.26, 0.17, 0.05, 0, 0, 0, 0.01)
    .box([0x58c7b2, 0.3, 0], 0.09, 0.045, 0.002, -0.05, 0.1, 0.0255, 0)
    .box([0xc0603a, 0.4, 0], 0.012, 0.006, 0.004, 0.08, 0.135, 0.0255, 0);
  for (let i = 0; i < 10; i++)
    brain.box(
      [0x3b3b3d, 0.5, 0],
      0.016,
      0.011,
      0.006,
      -0.09 + (i % 5) * 0.028,
      0.035 + Math.floor(i / 5) * 0.025,
      0.026,
      0.002,
    );
  for (const [x, y] of [
    [0.08, 0.1],
    [0.06, 0.05],
    [0.1, 0.05],
  ])
    brain.add(
      new THREE.CylinderGeometry(0.012, 0.014, 0.014, 20).rotateX(Math.PI / 2),
      STEEL,
      x,
      y,
      0.031,
    );
  k.parts.push(brain.make().rotateX(-0.35).rotateY(0.7).translate(-0.86, 0.72, 0.32));
  bar(k, CHROME, [-0.7, 0.62, 0.05], [-0.86, 0.76, 0.28], 0.009);
  cord(
    k,
    INK,
    [
      [-0.86, 0.74, 0.28],
      [-0.82, 0.4, 0.2],
      [-0.72, 0.12, 0.08],
      [-0.45, 0.02, -0.1],
      [-0.2, 0.02, 0.05],
      [0.1, 0.015, 0.1],
      [0.5, 0.05, 0.0],
    ],
    0.006,
  );
  // The stool.
  k.add(cushion(0.34, 0.1, 0.34, 0.05, 0.012), [0x1a1816, 0.5, 0, LEATHER], -0.02, 0.49, 0.72);
  tripodStand(k, -0.02, 0.72, 0.45, 0.24, 0.3);
  // Sticks across the snare.
  for (const t of [0.35, 0.6]) {
    const [c, s] = [Math.cos(t), Math.sin(t)];
    bar(
      k,
      [0xc39a63, 0.5, 0],
      [-0.38 - c * 0.2, 0.652, 0.24 + s * 0.2],
      [-0.38 + c * 0.2, 0.652, 0.24 - s * 0.2],
      0.0065,
    );
  }
  return k.make();
}

export function cajon(round: number, w = 0.3) {
  const k = new Kit(round, 1),
    BIRCH: Finish = [0x9a6838, 0.42, 0, WOOD_Y],
    DARK: Finish = [0x4a2212, 0.3, 0, WOOD_Y];
  k.box([0x6d3a1d, 0.36, 0, WOOD_Y], w, 0.46, 0.28, 0, 0.022, 0, 0.012);
  k.box(BIRCH, w - 0.008, 0.452, 0.006, 0, 0.026, 0.142, 0.002);
  k.box(DARK, w - 0.008, 0.012, 0.007, 0, 0.36, 0.1425, 0);
  k.add(new THREE.CircleGeometry(0.058, 36).rotateY(Math.PI), [0x060403, 1, 0], 0, 0.27, -0.1412);
  k.add(new THREE.TorusGeometry(0.06, 0.004, 8, 36), DARK, 0, 0.27, -0.1405);
  for (const x of [0.016 - w / 2, w / 2 - 0.016])
    for (const y of [0.04, 0.15, 0.255, 0.465])
      k.add(new THREE.SphereGeometry(0.0042, 8, 6).scale(1, 1, 0.4), GOLD, x, y, 0.1455);
  for (const x of [0.03 - w / 2, w / 2 - 0.03])
    for (const z of [-0.11, 0.11])
      k.add(new THREE.CylinderGeometry(0.016, 0.013, 0.024, 14), MATT, x, 0.012, z);
  k.add(cushion(w - 0.02, 0.02, 0.26, 0.009, 0.004), [0x22201d, 0.7, 0, LEATHER], 0, 0.49, 0);
  return k.make();
}

/** Three legs, a collar and a tube: the foot of a stand of `high` metres. */
function stand(k: Kit, high: number, reach: number) {
  bar(k, CHROME, [0, 0.05, 0], [0, high * 0.6, 0], 0.0095);
  bar(k, CHROME, [0, high * 0.6, 0], [0, high, 0], 0.0065);
  for (const [y, r] of [
    [0.3, 0.016],
    [0.12, 0.014],
    [high * 0.6, 0.015],
  ])
    k.add(new THREE.CylinderGeometry(r, r, 0.034, 18), STEEL, 0, y, 0);
  // Wing nuts.
  for (const y of [0.3, high * 0.6]) k.box(STEEL, 0.034, 0.014, 0.005, 0.026, y - 0.007, 0, 0.002);
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 3,
      [c, s] = [Math.cos(a), Math.sin(a)];
    for (const side of [-0.006, 0.006]) {
      const [dx, dz] = [-s * side, c * side];
      bar(
        k,
        CHROME,
        [c * 0.014 + dx, 0.3, s * 0.014 + dz],
        [c * reach + dx, 0.014, s * reach + dz],
        0.0035,
      );
    }
    bar(
      k,
      CHROME,
      [c * 0.012, 0.12, s * 0.012],
      [c * reach * 0.62, 0.122, s * reach * 0.62],
      0.0035,
    );
    k.add(
      new THREE.SphereGeometry(0.014, 12, 10).scale(1, 0.9, 1),
      MATT,
      c * reach,
      0.0125,
      s * reach,
    );
  }
}

/** A thin crash cymbal of hammered bronze on its stand, hanging a little crooked. */
export function crash(round: number) {
  const k = new Kit(round, 1),
    BRONZE: Finish = [0xb8863a, 0.36, 0.55],
    high = 0.72,
    plate = new Kit(round, 1),
    R = 0.205;
  stand(k, high, 0.2);
  const line: number[][] = [[0.006, 0.034]];
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    line.push([0.006 + Math.sin(a) * 0.036, 0.014 + Math.cos(a) * 0.02]);
  }
  // The grooves of the lathe.
  for (let i = 1; i <= 46; i++) {
    const t = i / 46;
    line.push([0.042 + t * (R - 0.042), 0.013 - 0.021 * t ** 1.5 + (i % 2 ? 0.0004 : -0.0004)]);
  }
  line.push([R, -0.0092], [0.042, 0.011], [0.006, 0.031]);
  // Shaped while its corners are still shared, so that it shades smoothly from close by.
  const disc = new THREE.LatheGeometry(
      line.map(([r, h]) => new THREE.Vector2(r, h)),
      Math.max(48, round * 3),
    ),
    at = disc.attributes.position;
  // Hammered: no two parts of the rim are at the same height.
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)],
      r = Math.hypot(x, z) / R;
    at.setY(
      i,
      at.getY(i) +
        r * r * 0.0022 * Math.sin(Math.atan2(z, x) * 5) +
        0.0005 * Math.sin(x * 190) * Math.sin(z * 170),
    );
  }
  disc.computeVertexNormals();
  plate.add(disc, BRONZE, 0, 0, 0);
  const bronze = plate.make();
  k.parts.push(
    bronze
      .rotateZ(-0.2)
      .rotateX(0.2)
      .translate(0, high - 0.03, 0),
  );
  // Felts and the nut on top.
  for (const y of [-0.036, 0.012])
    k.add(
      new THREE.CylinderGeometry(0.017, 0.017, 0.013, 20),
      [0x7c2323, 0.95, 0, CLOTH],
      0,
      high + y,
      0,
    );
  k.add(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12), CHROME, 0, high + 0.028, 0);
  k.box(CHROME, 0.036, 0.016, 0.004, 0, high + 0.03, 0, 0.002);
  return k.make();
}

/** Bar chimes: a stick of wood with brass and steel tubes from long to short, on a stand. */
export function chimes(round: number) {
  const k = new Kit(round, 1),
    high = 0.77,
    n = 27,
    long = 0.46;
  stand(k, high, 0.19);
  const rack = new Kit(Math.max(10, round >> 1), 1);
  rack.box([0x5a2c14, 0.35, 0, WOOD_X], long + 0.04, 0.03, 0.024, 0, 0, 0, 0.007);
  for (const s of [-1, 1])
    rack.add(new THREE.SphereGeometry(0.012, 12, 10), GOLD, s * (long / 2 + 0.02), 0.015, 0);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      x = (t - 0.5) * (long - 0.02),
      tall = 0.3 - t * 0.2,
      // They never hang quite still, nor quite straight.
      lean = 0.03 * Math.sin(i * 2.4) + 0.02 * Math.sin(i * 0.7),
      off = 0.05 * Math.sin(i * 1.7),
      metal: Finish = i % 9 === 4 ? CHROME : [0xc29a4c, 0.24, 0.6];
    rack.parts.push(
      new Kit(8, 1)
        .add(new THREE.CylinderGeometry(0.0046, 0.0046, tall, 10), metal, 0, -tall / 2 - 0.02, 0)
        .add(new THREE.CylinderGeometry(0.0009, 0.0009, 0.024, 5), INK, 0, -0.01, 0)
        .make()
        .rotateZ(lean)
        .rotateX(off)
        .translate(x, 0, 0),
    );
  }
  k.parts.push(rack.make().rotateZ(0.035).translate(0, high, 0.012));
  k.add(new THREE.CylinderGeometry(0.013, 0.013, 0.03, 16), STEEL, 0, high - 0.012, 0);
  return k.make();
}

/**
 * A pedal for a cajon whose front is at z = 0: the beater in front of it, and to the right the board for
 * the foot, joined by a cable.
 */
export function cajonPedal(round: number) {
  const k = new Kit(round, 1),
    FELT: Finish = [0xc9bda6, 0.95, 0, CLOTH],
    ALLOY: Finish = [0x8e8f92, 0.4, 0.5];
  // The frame of the beater, its foot under the cajon.
  k.box(MATT, 0.13, 0.006, 0.17, 0.02, 0, 0.07, 0.002);
  for (const s of [-1, 1]) k.box(ALLOY, 0.01, 0.12, 0.022, 0.02 + s * 0.052, 0.004, 0.115, 0.003);
  bar(k, CHROME, [-0.046, 0.112, 0.115], [0.086, 0.112, 0.115], 0.005);
  k.add(
    new THREE.CylinderGeometry(0.019, 0.019, 0.012, 24).rotateZ(Math.PI / 2),
    ALLOY,
    0.052,
    0.112,
    0.115,
  );
  bar(k, CHROME, [0.02, 0.095, 0.12], [0.02, 0.232, 0.052], 0.0032);
  k.add(
    new THREE.CylinderGeometry(0.024, 0.026, 0.036, 24).rotateX(Math.PI / 2 - 0.35),
    FELT,
    0.02,
    0.232,
    0.04,
  );
  // A spring.
  cord(
    k,
    CHROME,
    Array.from({ length: 49 }, (_, i) => [
      -0.047 + Math.cos(i * 0.9) * 0.006,
      0.02 + (i / 48) * 0.085,
      0.13 + Math.sin(i * 0.9) * 0.006,
    ]),
    0.0011,
  );
  // The board for the foot.
  const foot = new Kit(round, 1);
  foot.box(MATT, 0.1, 0.007, 0.29, 0, 0, 0, 0.002);
  const board = new Kit(round, 1);
  board.box(ALLOY, 0.084, 0.009, 0.24, 0, 0, 0, 0.004);
  for (let i = 0; i < 8; i++)
    board.box(MATT, 0.066, 0.003, 0.008, 0, 0.0085, -0.09 + i * 0.025, 0.001);
  board.box(MATT, 0.05, 0.018, 0.008, 0, 0.008, -0.114, 0.003);
  foot.parts.push(board.make().rotateX(0.27).translate(0, 0.05, 0.002));
  for (const s of [-1, 1]) foot.box(ALLOY, 0.007, 0.1, 0.018, s * 0.047, 0.004, -0.115, 0.002);
  bar(foot, CHROME, [-0.05, 0.1, -0.115], [0.05, 0.1, -0.115], 0.004);
  foot.box(ALLOY, 0.07, 0.022, 0.02, 0, 0.004, 0.118, 0.003);
  k.parts.push(
    foot
      .make()
      .rotateY(Math.PI + 0.22)
      .translate(0.25, 0, 0.19),
  );
  cord(
    k,
    INK,
    [
      [0.072, 0.112, 0.115],
      [0.115, 0.125, 0.13],
      [0.15, 0.06, 0.22],
      [0.185, 0.06, 0.32],
      [0.24, 0.1, 0.345],
      [0.272, 0.1, 0.308],
    ],
    0.0042,
  );
  return k.make();
}

/** A djembe: a goblet of wood, its skin pulled tight by a zigzag of rope. */
export function djembe(round: number, size = 1, wood = 0x5a2811) {
  const k = new Kit(round + 14, 1),
    BODY: Finish = [wood, 0.42, 0, WOOD_Y],
    ROPE: Finish = [0x25407a, 0.9, 0],
    out = (y: number) => 0.163 - 0.075 * THREE.MathUtils.smoothstep(0.6 - y, 0.1, 0.33);
  pot(k, BODY, [
    [0.118, 0],
    [0.125, 0.012],
    [0.112, 0.06],
    [0.094, 0.14],
    [0.086, 0.235],
    [0.092, 0.27],
    [0.128, 0.36],
    [0.156, 0.44],
    [0.163, 0.5],
    [0.163, 0.59],
    [0.152, 0.598],
  ]);
  pot(
    k,
    [0xcdb58e, 0.75, 0, LEATHER],
    [
      [0.166, 0.548],
      [0.168, 0.585],
      [0.16, 0.602],
      [0, 0.603],
    ],
  );
  for (const y of [0.1, 0.115, 0.13])
    k.add(
      new THREE.TorusGeometry(0.103 - (y - 0.1) * 0.45, 0.0035, 6, 48).rotateX(Math.PI / 2),
      [0x2b1208, 0.6, 0],
      0,
      y,
      0,
    );
  for (const y of [0.545, 0.557])
    k.add(new THREE.TorusGeometry(0.172, 0.0055, 8, 60).rotateX(Math.PI / 2), INK, 0, y, 0);
  k.add(new THREE.TorusGeometry(0.098, 0.0055, 8, 48).rotateX(Math.PI / 2), INK, 0, 0.268, 0);
  const n = 22;
  for (let i = 0; i < n * 2; i++) {
    const at = (j: number) => ((j % (n * 2)) / (n * 2)) * Math.PI * 2,
      [a, b] = [at(i), at(i + 1)],
      line: number[][] = [];
    for (let s = 0; s <= 3; s++) {
      const t = i % 2 ? s / 3 : 1 - s / 3,
        y = 0.27 + t * 0.275,
        q = a + ((b - a) * s) / 3,
        r = Math.max(out(y), 0.092) + 0.006 + 0.004 * t;
      line.push([Math.cos(q) * r, y, Math.sin(q) * r]);
    }
    for (let s = 0; s < 3; s++) bar(k, ROPE, line[s], line[s + 1], 0.0026);
  }
  return k.make(size);
}

/** A row of keys as on a synthesizer: `octaves` from C to C, in front of z = 0. */
function keys(
  k: Kit,
  octaves: number,
  x: number,
  y: number,
  z: number,
  wide = 0.0234,
  long = 0.135,
) {
  const n = octaves * 7 + 1;
  for (let i = 0; i < n; i++)
    k.box(IVORY, wide - 0.0011, 0.014, long, x + (i + 0.5) * wide, y, z + long / 2, 0.0013);
  for (let i = 0; i < n - 1; i++)
    if (![2, 6].includes(i % 7))
      k.box(INK, 0.0125, 0.013, long * 0.62, x + (i + 1) * wide, y + 0.011, z + long * 0.31, 0.002);
  return n * wide;
}
/** A controller of four octaves with pads, knobs and faders, on a stand crossed like an X. */
export function controller(round: number) {
  const k = new Kit(round, 1),
    y = 0.8,
    w = 0.92;
  k.box(MATT, w, 0.065, 0.31, 0, y, 0, 0.012);
  for (const side of [-1, 1])
    k.box(
      [0x5a2e18, 0.4, 0, WOOD_Z],
      0.02,
      0.078,
      0.316,
      side * (w / 2 + 0.008),
      y - 0.004,
      0,
      0.006,
    );
  keys(k, 4, -0.33, y + 0.058, 0.02);
  for (const x of [-0.405, -0.37])
    k.add(
      new THREE.CylinderGeometry(0.026, 0.026, 0.014, 28).rotateZ(Math.PI / 2),
      [0x47474a, 0.6, 0],
      x,
      y + 0.058,
      0.09,
    );
  const glow = [0x2f9a68, 0xd8a13a, 0xb8452f, 0x3a78b8];
  for (let i = 0; i < 16; i++)
    k.box(
      [glow[(i * 7 + (i >> 2)) % 4], 0.6, 0],
      0.025,
      0.006,
      0.025,
      0.2 + (i % 4) * 0.031,
      y + 0.064,
      -0.128 + (i >> 2) * 0.031,
      0.002,
    );
  for (let i = 0; i < 8; i++) {
    k.add(
      new THREE.CylinderGeometry(0.0085, 0.0098, 0.017, 20),
      STEEL,
      -0.36 + i * 0.034,
      y + 0.0735,
      -0.118,
    );
    k.box(INK, 0.004, 0.001, 0.06, -0.36 + i * 0.034, y + 0.0655, -0.05, 0);
    k.box(
      [0x6b6b6e, 0.4, 0.2],
      0.014,
      0.012,
      0.008,
      -0.36 + i * 0.034,
      y + 0.066,
      -0.066 + ((i * 5) % 7) * 0.006,
      0.002,
    );
  }
  k.box([0x9ed8d0, 0.2, 0], 0.13, 0.001, 0.055, 0.01, y + 0.0655, -0.095, 0);
  for (const z of [-0.09, 0.09]) {
    bar(k, INK, [-0.36, 0.02, z * 2], [0.33, y - 0.01, z], 0.028, 0.028);
    bar(k, INK, [0.36, 0.02, z * 2], [-0.33, y - 0.01, z], 0.028, 0.028);
  }
  for (const x of [-0.36, 0.36]) bar(k, INK, [x, 0.02, -0.24], [x, 0.02, 0.24], 0.016);
  for (const x of [-0.33, 0.33]) bar(k, INK, [x, y - 0.012, -0.16], [x, y - 0.012, 0.16], 0.014);
  k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 18).rotateX(Math.PI / 2), STEEL, 0, 0.405, 0);
  return k.make();
}

/** Two turntables and a mixer on a long console of walnut, records standing below. */
export function djTable(round: number) {
  const k = new Kit(round, 1),
    NUT: Finish = [0x5a2f18, 0.4, 0, WOOD_X],
    H = 0.92,
    W = 1.9;
  k.box(NUT, W, 0.04, 0.56, 0, H - 0.04, 0, 0.004);
  k.box(NUT, W, 0.035, 0.54, 0, 0.14, 0, 0.003);
  k.box(NUT, W - 0.04, 0.03, 0.52, 0, 0.54, 0, 0.003);
  k.box([0x3f2011, 0.5, 0, WOOD_X], W - 0.02, H - 0.2, 0.014, 0, 0.17, -0.262, 0);
  for (const x of [-W / 2 + 0.018, -0.32, 0.32, W / 2 - 0.018])
    k.box([0x5a2f18, 0.4, 0, WOOD_Y], 0.036, H - 0.17, 0.54, x, 0.14, 0, 0.003);
  for (const x of [-W / 2 + 0.12, W / 2 - 0.12])
    for (const z of [-0.2, 0.2]) bar(k, INK, [x, 0, z], [x, 0.145, z], 0.013);
  // Sleeves of records, some leaning.
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [from, to, y] of [
    [-0.92, -0.34, 0.175],
    [0.34, 0.92, 0.175],
    [-0.29, 0.1, 0.175],
    [-0.9, -0.42, 0.57],
  ])
    for (let x = from; x < to; ) {
      const t = 0.003 + chance() * 0.005,
        f = new THREE.Color()
          .setHSL(chance(), 0.15 + chance() * 0.4, 0.12 + chance() * 0.4)
          .getHex(),
        tall = y > 0.5 ? 0.27 : 0.315;
      k.box([f, 0.6, 0], t, tall, tall, x + t / 2, y, 0.08 - chance() * 0.02, 0);
      x += t + 0.0008;
    }
  for (const x of [-0.6, 0.6]) {
    const t = H + 0.022;
    k.box([0x26262a, 0.35, 0.5], 0.45, 0.085, 0.35, x, t, 0, 0.008);
    for (const a of [-0.19, 0.19])
      for (const z of [-0.14, 0.14])
        k.add(new THREE.CylinderGeometry(0.024, 0.026, 0.024, 18), INK, x + a, H + 0.012, z);
    const [px, top] = [x - 0.045, t + 0.085];
    pot(
      k,
      STEEL,
      [
        [0, 0],
        [0.166, 0],
        [0.169, 0.004],
        [0.166, 0.017],
        [0, 0.017],
      ],
      px,
      top,
      0,
    );
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      k.add(
        new THREE.SphereGeometry(0.0022, 5, 4),
        CHROME,
        px + Math.cos(a) * 0.1685,
        top + 0.009,
        Math.sin(a) * 0.1685,
      );
    }
    pot(
      k,
      [0x0b0b0c, 0.24, 0.15],
      [
        [0.152, 0.018],
        [0.152, 0.0205],
        [0.052, 0.021],
      ],
      px,
      top,
      0,
    );
    for (let i = 0; i < 9; i += 2)
      k.add(
        new THREE.TorusGeometry(0.06 + i * 0.0105, 0.0004, 3, 48).rotateX(Math.PI / 2),
        [0x2c2c30, 0.2, 0.4],
        px,
        top + 0.021,
        0,
      );
    pot(
      k,
      [x < 0 ? 0x2c5a38 : 0xa8432a, 0.6, 0],
      [
        [0.052, 0.0212],
        [0, 0.0214],
      ],
      px,
      top,
      0,
    );
    k.add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.02, 10), CHROME, px, top + 0.03, 0);
    // Tone arm, pitch fader, start button.
    const [ax, az] = [x + 0.165, -0.105];
    pot(
      k,
      STEEL,
      [
        [0, 0.018],
        [0.028, 0.018],
        [0.034, 0.012],
        [0.034, 0],
      ],
      ax,
      top,
      az,
    );
    k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 16), CHROME, ax, top + 0.03, az);
    k.add(
      new THREE.CylinderGeometry(0.0135, 0.0135, 0.03, 18).rotateX(Math.PI / 2 - 0.1),
      CHROME,
      ax + 0.004,
      top + 0.045,
      az - 0.045,
    );
    cord(
      k,
      CHROME,
      [
        [ax + 0.002, top + 0.045, az - 0.03],
        [ax, top + 0.043, az + 0.05],
        [ax - 0.012, top + 0.04, az + 0.13],
        [ax - 0.045, top + 0.034, az + 0.185],
      ],
      0.0034,
    );
    k.box(INK, 0.017, 0.01, 0.035, ax - 0.052, top + 0.022, az + 0.198, 0.002);
    k.box(INK, 0.01, 0.002, 0.11, x + 0.185, top, 0.075, 0);
    k.box(STEEL, 0.02, 0.012, 0.012, x + 0.185, top, 0.08, 0.002);
    k.box(STEEL, 0.045, 0.004, 0.028, x - 0.19, top, 0.145, 0.001);
  }
  k.box([0x1b1b1e, 0.5, 0.2], 0.32, 0.105, 0.38, 0, H + 0.004, 0, 0.006);
  for (let c = 0; c < 4; c++) {
    const x = -0.105 + c * 0.07,
      y = H + 0.109;
    for (let r = 0; r < 5; r++) {
      k.add(
        new THREE.CylinderGeometry(0.0085, 0.01, 0.018, 18),
        r ? [0x55555a, 0.4, 0.3] : STEEL,
        x,
        y + 0.009,
        -0.15 + r * 0.04,
      );
      k.box(IVORY, 0.0015, 0.001, 0.008, x, y + 0.018, -0.154 + r * 0.04, 0);
    }
    k.box(INK, 0.004, 0.001, 0.07, x, y, 0.095, 0);
    k.box(CHROME, 0.02, 0.012, 0.01, x, y, 0.075 + ((c * 3) % 4) * 0.013, 0.002);
  }
  k.box(INK, 0.09, 0.001, 0.004, 0, H + 0.109, 0.165, 0);
  k.box(CHROME, 0.01, 0.012, 0.02, 0.012, H + 0.109, 0.165, 0.002);
  return k.make();
}

/**
 * A digital piano on its own stand, with a sheet of music, headphones and a bench half pushed under it.
 * The player sits at +z; it is .33 deep about z = 0 and 1.34 wide.
 */
const TABLET = { w: 0.248, h: 0.178, x: -0.165 };
/** The glass of the tablet on the piano, in the piano's own frame. */
export const tabletScreen = () =>
  new THREE.PlaneGeometry(TABLET.w, TABLET.h)
    .translate(TABLET.x, 0.015 + TABLET.h / 2, 0.0179)
    .rotateX(-0.3)
    .translate(0.02, 0.63 + 0.12, -0.115);

export function digitalPiano(round: number) {
  const k = new Kit(round, 1),
    BODY: Finish = [0x17161a, 0.42, 0.05],
    SIDE: Finish = [0x1d1a1a, 0.55, 0, WOOD_Y],
    W = 1.34,
    y = 0.63;
  // Stand: two sides on feet, a board across the back, the pedals.
  for (const s of [-1, 1]) {
    k.box(SIDE, 0.026, y, 0.24, s * (W / 2 - 0.05), 0.022, -0.02, 0.004);
    k.box(SIDE, 0.05, 0.03, 0.36, s * (W / 2 - 0.05), 0, 0, 0.008);
  }
  k.box(SIDE, W - 0.12, 0.2, 0.016, 0, 0.3, -0.11, 0.002);
  k.box(SIDE, W - 0.12, 0.05, 0.05, 0, 0.055, -0.08, 0.004);
  k.box(BODY, 0.27, 0.075, 0.11, 0, 0.03, -0.02, 0.008);
  for (const x of [-0.07, 0, 0.07]) {
    k.box(GOLD, 0.02, 0.007, 0.085, x, 0.05, 0.07, 0.003);
    k.add(new THREE.CylinderGeometry(0.013, 0.013, 0.007, 18), GOLD, x, 0.0535, 0.112);
  }
  // Body: keybed, cheeks, and the raised part behind the keys with its loudspeakers.
  k.box(BODY, W, 0.062, 0.33, 0, y, 0, 0.01);
  for (const s of [-1, 1])
    k.box(BODY, 0.024, 0.075, 0.3, s * (W / 2 - 0.013), y + 0.045, 0.01, 0.008);
  k.box(BODY, W - 0.004, 0.066, 0.128, 0, y + 0.056, -0.1, 0.012);
  k.box([0x6b1720, 0.95, 0, CLOTH], W - 0.06, 0.004, 0.01, 0, y + 0.0885, -0.0325, 0);
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      k.box([0x08080a, 0.9, 0], 0.26, 0.0016, 0.0042, s * 0.44, y + 0.1215, -0.142 + i * 0.0092, 0);
  // Buttons, a dial, a little display that glows.
  for (let i = 0; i < 9; i++)
    k.box(
      i === 2 ? [0xc4552c, 0.5, 0] : [0x3b3a40, 0.5, 0],
      0.013,
      0.005,
      0.008,
      -0.08 + i * 0.021,
      y + 0.121,
      -0.065,
      0.0015,
    );
  k.add(new THREE.CylinderGeometry(0.0125, 0.014, 0.012, 24), STEEL, -0.125, y + 0.127, -0.085);
  k.box([0x0a1210, 0.15, 0.1], 0.07, 0.0025, 0.026, 0.02, y + 0.1215, -0.1, 0.001);
  k.box([0x9fd8b0, 0.6, 0], 0.03, 0.001, 0.004, 0.01, y + 0.1238, -0.103, 0);
  // 88 keys from A to C, a few of them not quite level any more.
  const pitch = (W - 0.056) / 52;
  for (let i = 0; i < 52; i++)
    k.box(
      [i % 11 === 4 ? 0xcfc6b0 : 0xd9d2c1, 0.3, 0],
      pitch - 0.0012,
      0.016,
      0.146,
      -W / 2 + 0.028 + (i + 0.5) * pitch,
      y + 0.07 + Math.sin(i * 7.3) * 0.0005,
      0.0455,
      0.0014,
    );
  for (let i = 0; i < 51; i++)
    if ([0, 2, 3, 5, 6].includes(i % 7))
      k.box(INK, 0.0115, 0.014, 0.094, -W / 2 + 0.028 + (i + 1) * pitch, y + 0.081, 0.0205, 0.0025);
  // The rest leans back; two sheets on it, one has slid.
  const rest = new Kit(round, 1);
  rest.box(BODY, 0.62, 0.21, 0.007, 0, 0, 0, 0.003);
  rest.box(BODY, 0.62, 0.008, 0.026, 0, 0, 0.014, 0.003);
  // A tablet stands on it for the backing tracks, in a case with worn corners.
  rest.box(
    [0x26262a, 0.55, 0.1],
    TABLET.w + 0.014,
    TABLET.h + 0.014,
    0.011,
    TABLET.x,
    0.008,
    0.012,
    0.005,
  );
  for (const [x, turn] of [
    [0.09, 0.03],
    [0.2, -0.055],
  ]) {
    const page = new Kit(round, 0);
    page.box([0xd8d0bd, 0.95, 0], 0.205, 0.287, 0.0012, 0, 0, 0, 0);
    for (let row = 0; row < 7; row++) {
      for (let l = 0; l < 5; l++)
        page.box(
          [0x6a655c, 0.95, 0],
          0.17,
          0.0005,
          0.0004,
          0,
          0.03 + row * 0.033 + l * 0.0032,
          0.0008,
          0,
        );
      for (let n = 0; n < 11; n++) {
        const [nx, ny] = [
          -0.076 + n * 0.0148,
          0.031 + row * 0.033 + ((n * 5 + row * 3) % 7) * 0.0017,
        ];
        page.box([0x1a1816, 0.95, 0], 0.0036, 0.0026, 0.0005, nx, ny, 0.0008, 0);
        page.box([0x1a1816, 0.95, 0], 0.0006, 0.0098, 0.0004, nx + 0.0016, ny + 0.001, 0.0008, 0);
      }
    }
    rest.parts.push(
      page
        .make()
        .rotateZ(turn)
        .translate(x, 0.01, 0.0055 + (x > 0.1 ? 0.0015 : 0)),
    );
  }
  k.parts.push(
    rest
      .make()
      .rotateX(-0.3)
      .translate(0.02, y + 0.12, -0.115),
  );
  // Headphones left lying on top.
  const ears = new Kit(round, 1);
  ears.add(new THREE.TorusGeometry(0.078, 0.0065, 8, 30, Math.PI).scale(1, 1.08, 1.5), MATT);
  for (const s of [-1, 1]) {
    ears.add(
      new THREE.CylinderGeometry(0.038, 0.036, 0.022, 26).rotateZ(Math.PI / 2),
      MATT,
      s * 0.079,
      -0.022,
      0,
    );
    ears.add(
      cushion(0.02, 0.078, 0.078, 0.009, 0.003),
      [0x232024, 0.75, 0, LEATHER],
      s * 0.063,
      -0.022,
      0,
    );
  }
  k.parts.push(
    ears
      .make()
      .rotateX(-1.42)
      .rotateY(0.6)
      .translate(-0.5, y + 0.146, -0.085),
  );
  // The bench stands half under the keys and a little crooked.
  const seat = new Kit(round, 1);
  seat.add(cushion(0.56, 0.055, 0.29, 0.02, 0.008), [0x1b1a1c, 0.6, 0, LEATHER], 0, 0.468, 0);
  seat.box(MATT, 0.5, 0.018, 0.25, 0, 0.425, 0, 0.003);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      bar(seat, MATT, [s * 0.215, 0.012, t * 0.15], [s * 0.215, 0.43, -t * 0.11], 0.011);
    seat.add(
      new THREE.CylinderGeometry(0.012, 0.012, 0.03, 14).rotateZ(Math.PI / 2),
      STEEL,
      s * 0.215,
      0.244,
      0,
    );
    for (const t of [-1, 1]) seat.box(INK, 0.03, 0.014, 0.034, s * 0.215, 0, t * 0.152, 0.005);
  }
  bar(seat, MATT, [-0.215, 0.24, 0], [0.215, 0.24, 0], 0.008);
  k.parts.push(seat.make().rotateY(0.11).translate(0.09, 0, 0.27));
  return k.make();
}
