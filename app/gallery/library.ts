import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Books, Joinery, dice } from './bookcase';
import { noise } from './building';
import { armchair, floorLamp, roundCarpet } from './reading-chair';

// The library: a round tower of thick stone behind the secret door. A staircase climbs along its
// wall to a gallery, with shelves under it, over it and all the way up; books hang from the
// ceiling on ropes, wound with little lights. The doorway is at z = 0 and the tower lies at -z.

const R = 4.4,
  /** The middle of the tower, and the flat wall it is entered through. */
  Z = -2.6,
  FRONT = -0.36,
  H = 7.2,
  STEPS = 18,
  RISE = 0.17,
  UP = STEPS * RISE,
  FIRST = rad(172),
  TURN = rad(120) / STEPS,
  LANDING = FIRST - STEPS * TURN,
  END = rad(-27),
  INNER = 3.2,
  SHELF = R - 0.32,
  ROW = 0.33;
export const SEAT = new THREE.Vector3(0.05, 0, -4.2);

function rad(degrees: number) {
  return (degrees * Math.PI) / 180;
}
/** A place in the tower: the angle runs from the right (0) by way of the back (90°) to the left. */
const at = (a: number, r: number, y: number): [number, number, number] => [
  Math.cos(a) * r,
  y,
  Z - Math.sin(a) * r,
];
/** Height of the walkway: the steps, then the gallery. */
const tread = (a: number) =>
  a >= FIRST ? 0 : a <= LANDING ? UP : Math.ceil((FIRST - a) / TURN - 1e-6) * RISE;

const WINDOWS = [
  { a: rad(150), y: 3.05 },
  { a: rad(116), y: 4.05 },
  { a: rad(82), y: 5 },
].map((w) => ({ ...w, w: 0.84, h: 1.65 }));

/** One rough block of stone, one unit wide and high, with its edges knocked off. */
function block() {
  const bevel = 0.1,
    random = dice(3),
    face = [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ],
    inner = face.map(([x, y]) => [
      x - Math.sign(x) * bevel * (0.4 + random() * 0.6) * 0.6,
      y - Math.sign(y) * bevel * (0.7 + random() * 0.7),
      1 - random() * 0.12,
    ]),
    pos: number[] = [],
    uv: number[] = [];
  const quad = (p: number[][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(...p[i]);
      uv.push(p[i][0] * 0.55, p[i][1] * 0.3 + p[i][2] * 0.05);
    }
  };
  quad(inner);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      a = [...face[i], 0.62],
      b = [...face[j], 0.62];
    quad([a, b, inner[j], inner[i]]);
    quad([[...face[i], 0], [...face[j], 0], b, a]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Hewn stone: pits, chisel marks and stains. */
function stoneMaps(size: number) {
  const canvas = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      return [c, c.getContext('2d')!] as const;
    },
    [tone, t] = canvas(),
    [bump, b] = canvas(),
    color = t.createImageData(size, size),
    normal = b.createImageData(size, size),
    height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        broad = noise(u * 4, v * 4, 4, 21),
        lump = noise(u * 13, v * 13, 13, 22),
        grain = noise(u * 70, v * 70, 70, 23),
        pit = noise(u * 34, v * 34, 34, 24),
        k = y * size + x;
      height[k] = broad * 1.6 + lump * 1.5 + grain * 0.35 - (pit < 0.2 ? (0.2 - pit) * 5 : 0);
      const s = 150 + broad * 50 + lump * 34 + grain * 22 - (pit < 0.2 ? 38 : 0);
      color.data.set([s, s * 0.965, s * 0.91, 255], k * 4);
    }
  const n = new THREE.Vector3(),
    h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      n.set(h(x - 1, y) - h(x + 1, y), h(x, y + 1) - h(x, y - 1), 0.7).normalize();
      normal.data.set([n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255], (y * size + x) * 4);
    }
  t.putImageData(color, 0, 0);
  b.putImageData(normal, 0, 0);
  const map = new THREE.CanvasTexture(tone),
    normalMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const one of [map, normalMap]) {
    one.wrapS = one.wrapT = THREE.RepeatWrapping;
    one.anisotropy = 4;
  }
  return { map, normalMap };
}

/** The night outside, behind leaded panes. */
function night() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const x = c.getContext('2d')!,
    g = x.createLinearGradient(0, 0, 0, 512),
    random = dice(12);
  g.addColorStop(0, '#101c3a');
  g.addColorStop(0.6, '#2b4a78');
  g.addColorStop(1, '#5a7ea6');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 130; i++) {
    x.fillStyle = `rgba(230,240,255,${0.3 + random() * 0.7})`;
    const r = random() ** 5 * 2.4 + 0.7;
    x.beginPath();
    x.arc(random() * 256, random() * 430, r, 0, 7);
    x.fill();
  }
  x.strokeStyle = '#0a0c10';
  x.lineWidth = 5;
  for (let i = -8; i < 16; i++) {
    x.beginPath();
    x.moveTo(i * 43, 0);
    x.lineTo(i * 43 + 300, 512);
    x.moveTo(i * 43 + 300, 0);
    x.lineTo(i * 43, 512);
    x.stroke();
  }
  x.lineWidth = 12;
  x.strokeRect(0, 0, 256, 512);
  x.beginPath();
  x.moveTo(128, 0);
  x.lineTo(128, 512);
  x.stroke();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** A pointed arch, `grow` larger all round. */
function lancet(w: number, h: number, grow = 0) {
  const x = w / 2 + grow,
    s = new THREE.Shape(),
    spring = h - w * 0.85;
  s.moveTo(-x, -grow);
  s.lineTo(x, -grow);
  s.lineTo(x, spring);
  s.quadraticCurveTo(x, h - w * 0.28, 0, h + grow * 1.2);
  s.quadraticCurveTo(-x, h - w * 0.28, -x, spring);
  return s;
}

function masonry(coarse: boolean) {
  const group = new THREE.Group(),
    random = dice(1907),
    put: { m: THREE.Matrix4; tone: number; warm: number }[] = [],
    out = new THREE.Vector3(),
    way = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  const lay = (x: number, y: number, z: number, w: number, h: number) => {
    const m = new THREE.Matrix4().makeBasis(way, up, out),
      flip = random() > 0.5;
    if (flip) m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI));
    m.scale(new THREE.Vector3(w - 0.016, h - 0.016, 0.06 + random() ** 1.5 * 0.13));
    m.setPosition(x, y, z);
    put.push({ m, tone: 0.62 + random() * 0.5, warm: random() });
  };
  /** Behind shelves nobody sees the wall. */
  const hidden = (a: number, y: number, h: number) => {
    const floor = tread(a),
      over = a < FIRST - 0.05 && a > END + 0.05;
    return over && y - h / 2 > (a <= LANDING ? 0 : floor) && y + h / 2 < floor + ROW * 5 - 0.05;
  };
  const from = -Math.asin((FRONT - Z) / R),
    to = Math.PI - from;
  let y = 0;
  while (y < H) {
    const h = 0.27 + random() * 0.17,
      middle = y + h / 2;
    for (let a = from - random() * 0.08; a < to; ) {
      let w = 0.4 + random() * 0.52,
        c = a + w / R / 2;
      a += w / R;
      // Beside a window the stones are cut to fit.
      for (const one of WINDOWS) {
        if (middle < one.y - h / 2 || middle > one.y + one.h) continue;
        const spring = one.h - one.w * 0.85,
          t = Math.max(0, (middle - one.y - spring) / (one.h - spring)),
          half = (one.w / 2) * Math.sqrt(1 - t * t * 0.96) + 0.03,
          off = (c - one.a) * R,
          left = off - w / 2,
          right = off + w / 2;
        if (right < -half || left > half) continue;
        const [l, m] = off < 0 ? [left, Math.min(right, -half)] : [Math.max(left, half), right];
        w = m - l;
        c = one.a + (l + m) / 2 / R;
      }
      if (w < 0.07 || hidden(c, middle, h)) continue;
      out.set(-Math.cos(c), 0, Math.sin(c));
      way.crossVectors(up, out);
      lay(...at(c, R + 0.02, middle), w, h);
    }
    // The flat wall with the doorway.
    out.set(0, 0, -1);
    way.crossVectors(up, out);
    for (let x = -R; x < R; ) {
      const w = 0.4 + random() * 0.52,
        c = x + w / 2;
      x += w;
      if (Math.abs(c) < 1.36 + w / 2 && y < 2.86) continue;
      if (Math.abs(c) < 3.9) lay(c, middle, FRONT + 0.02, w, h);
    }
    y += h;
  }
  const material = new THREE.MeshStandardMaterial({
    ...stoneMaps(coarse ? 256 : 512),
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.96,
    dithering: true,
  });
  // No two stones show the same piece of the picture.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      vec2 own = fract(instanceMatrix[3].xy * vec2(3.17, 5.71) + instanceMatrix[3].z);
      vMapUv += own; vNormalMapUv += own;`,
    );
  };
  const wall = new THREE.InstancedMesh(block(), material, put.length),
    color = new THREE.Color();
  put.forEach(({ m, tone, warm }, i) => {
    wall.setMatrixAt(i, m);
    wall.setColorAt(
      i,
      color.setRGB(tone * (0.74 + warm * 0.1), tone * 0.71, tone * (0.67 - warm * 0.06)),
    );
  });
  wall.receiveShadow = true;
  wall.computeBoundingSphere();
  const mortar = new THREE.MeshStandardMaterial({
    color: 0x2c2723,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const g = new THREE.CylinderGeometry(
    R + 0.03,
    R + 0.03,
    H,
    72,
    1,
    true,
    Math.PI / 2 + from,
    to - from,
  );
  const back = new THREE.Mesh(g, mortar);
  back.position.set(0, H / 2, Z);
  const flat = new THREE.Shape()
      .moveTo(-R, 0)
      .lineTo(-1.3, 0)
      .lineTo(-1.3, 2.8)
      .lineTo(1.3, 2.8)
      .lineTo(1.3, 0)
      .lineTo(R, 0)
      .lineTo(R, H)
      .lineTo(-R, H),
    entry = new THREE.Mesh(new THREE.ShapeGeometry(flat), mortar);
  entry.position.z = FRONT + 0.03;
  group.add(wall, back, entry);

  // Tall windows, one higher than the other, as the stairs climb past them.
  const sky = night(),
    glass = new THREE.MeshBasicMaterial({ map: sky, color: 0xb9c4d8 }),
    rim = new THREE.MeshStandardMaterial({ color: 0x8d8272, roughness: 0.95 });
  for (const one of WINDOWS) {
    const pane = new THREE.ShapeGeometry(lancet(one.w, one.h), 16),
      p = pane.attributes.position,
      uv = pane.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / one.w + 0.5, p.getY(i) / one.h);
    const frame = lancet(one.w, one.h, 0.13);
    frame.holes.push(lancet(one.w, one.h, -0.01));
    const w = new THREE.Group();
    w.add(
      new THREE.Mesh(pane, glass),
      new THREE.Mesh(
        new THREE.ExtrudeGeometry(frame, {
          depth: 0.13,
          bevelThickness: 0.025,
          bevelSize: 0.025,
          bevelSegments: 2,
          curveSegments: 12,
        }),
        rim,
      ),
    );
    w.position.set(...at(one.a, R + 0.0, one.y));
    w.rotation.y = one.a - Math.PI / 2;
    group.add(w);
  }
  return group;
}

/** Shelves, stairs, gallery, floor and ceiling. */
function joinery(wood: THREE.Material, skin: THREE.Material, coarse: boolean) {
  const group = new THREE.Group(),
    random = dice(2024),
    boards = new Joinery(random),
    books = new Books(random, coarse);
  /** A piece of a ring, from the angle `a` down to `b`. */
  const wedge = (a: number, b: number, r0: number, r1: number, y: number, h: number, shade = 1) =>
    boards.solid(
      [
        at(a, r0, y),
        at(b, r0, y),
        at(b, r1, y),
        at(a, r1, y),
        at(a, r0, y + h),
        at(b, r0, y + h),
        at(b, r1, y + h),
        at(a, r1, y + h),
      ],
      shade,
    );
  /** A bookcase between two angles, open towards the middle of the tower. */
  const bay = (
    a: number,
    b: number,
    r: number,
    y: number,
    rows: number,
    row = ROW,
    last = true,
  ) => {
    const post = 0.034 / r,
      deep = 0.29,
      top = y + rows * row,
      middle = (a + b) / 2,
      out = new THREE.Vector3(-Math.cos(middle), 0, Math.sin(middle)),
      way = new THREE.Vector3(Math.sin(middle), 0, Math.cos(middle)),
      half = (a - b) / 2,
      // The shelf is straight from post to post.
      front = r * Math.cos(half);
    wedge(a, b, r + deep - 0.02, r + deep, y, rows * row, 0.4);
    wedge(a, a - post, r - 0.012, r + deep, y, rows * row + 0.03);
    if (last) wedge(b + post, b, r - 0.012, r + deep, y, rows * row + 0.03);
    for (let j = 0; j <= rows; j++)
      wedge(a, b, r, r + deep, y + j * row, 0.03, j === rows ? 1 : 0.9);
    const long = 2 * r * Math.sin(half) - 0.07;
    for (let j = 0; j < rows; j++) {
      const left = new THREE.Vector3(-out.x * front, y + j * row + 0.03, Z - out.z * front)
        .addScaledVector(way, -long / 2)
        .addScaledVector(out, -0.03);
      books.row(left, way, out, long, row - 0.045);
    }
    return top;
  };

  for (let k = 0; k < STEPS; k++) {
    const a = FIRST - k * TURN,
      b = a - TURN,
      y = (k + 1) * RISE;
    wedge(a + 0.008, b, INNER - 0.03, R, y - 0.045, 0.045, 1.1);
    // The riser, and whatever fits under the step.
    wedge(a - 0.004, a - 0.012, INNER + 0.02, R, y - RISE, RISE - 0.045, 0.7);
    const rows = Math.floor((y - 0.13) / ROW);
    if (rows > 0) bay(a, b, INNER, 0.07, rows, ROW, k === STEPS - 1);
    wedge(a, b, INNER, INNER + 0.05, 0, 0.07, 0.8);
    const above = 0.07 + Math.max(0, rows) * ROW + (rows > 0 ? 0.03 : 0);
    wedge(a, b, INNER + 0.005, INNER + 0.04, above, y - 0.045 - above, 0.75);
    // Over the step, against the wall: these climb along with the stairs.
    bay(a, b, SHELF, y, 5, ROW, true);
  }
  const parts = 6,
    wide = (LANDING - END) / parts;
  for (let k = 0; k < parts; k++) {
    const a = LANDING - k * wide,
      b = a - wide;
    bay(a, b, SHELF, 0.05, 8, 0.345, k === parts - 1);
    bay(a, b, SHELF, UP, 5, ROW, k === parts - 1);
  }
  for (let i = 0; i < 12; i++) {
    const s = (LANDING - END + 0.02) / 12,
      a = LANDING - i * s;
    wedge(a, a - s, INNER - 0.03, R, UP - 0.045, 0.045, 1.05);
    wedge(a, a - s, INNER + 0.02, INNER + 0.09, UP - 0.24, 0.195, 0.85);
    wedge(a, a - s, INNER + 0.09, R, UP - 0.09, 0.03, 0.6);
    if (i % 2) wedge(a, a - 0.03, INNER + 0.05, R, UP - 0.22, 0.14, 0.7);
  }
  // Posts that carry the gallery.
  for (const a of [LANDING - 0.03, LANDING - 0.72, END + 0.06])
    wedge(a + 0.02, a - 0.02, INNER, INNER + 0.13, 0, UP - 0.22, 0.95);

  // Floor and ceiling: boards from wall to wall.
  const plank = 0.24;
  for (let x = -R; x < R; x += plank) {
    const c = Math.min(Math.abs(x), Math.abs(x + plank)),
      far = Z - Math.sqrt(R * R - c * c) - 0.05,
      near = x > -1.4 && x < 1.2 ? 0.02 : FRONT + 0.05,
      cut = near + (far - near) * (0.3 + random() * 0.4);
    for (const [f, t] of [
      [near, cut],
      [cut, far],
    ]) {
      boards.box(x + plank / 2, -0.03, (f + t) / 2, plank - 0.006, 0.045, f - t - 0.005, 0.62);
      boards.box(x + plank / 2, H, (f + t) / 2, plank - 0.006, 0.04, f - t, 0.45);
    }
  }
  for (const z of [-1.2, -2.6, -3.9, -5.3]) {
    const half = Math.sqrt(R * R - (z - Z) ** 2);
    boards.box(0, H - 0.24, z, half * 2, 0.24, 0.2, 0.7);
  }
  const frame = new THREE.Mesh(boards.build(), wood),
    shelf = books.build(skin);
  frame.castShadow = frame.receiveShadow = true;
  shelf.receiveShadow = true;
  group.add(frame, shelf);

  // The railing: thin iron bars and a rail one can hold on to.
  const iron = new THREE.MeshStandardMaterial({ color: 0x17150f, roughness: 0.55, metalness: 0.6 }),
    bars: [number, number][] = [];
  for (let k = 0; k < STEPS; k++)
    for (const f of [0.25, 0.75]) bars.push([FIRST - (k + f) * TURN, (k + 1) * RISE]);
  for (let a = LANDING - 0.03; a > END; a -= TURN / 2) bars.push([a, UP]);
  const slope = (a: number) => Math.min(UP, Math.max(0, ((FIRST - a) / TURN + 0.5) * RISE)) + 0.92;
  const bar = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.009, 0.009, 1, 6),
      iron,
      bars.length,
    ),
    m = new THREE.Matrix4();
  bars.forEach(([a, y], i) => {
    const high = slope(a) - y;
    m.makeScale(1, high, 1).setPosition(...at(a, INNER + 0.04, y + high / 2));
    bar.setMatrixAt(i, m);
  });
  const line: THREE.Vector3[] = [];
  for (let a = FIRST + 0.01; a > END; a -= 0.05)
    line.push(new THREE.Vector3(...at(a, INNER + 0.04, slope(a))));
  const curve = new THREE.CatmullRomCurve3(line),
    hold = new THREE.TubeGeometry(curve, 160, 0.03, 10),
    long = curve.getLength(),
    uv = hold.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * long, uv.getY(i) * 0.19);
  hold.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1.05), 3),
  );
  const rail = new THREE.Mesh(hold, wood);
  rail.castShadow = true;
  const newel = new Joinery(random),
    [nx, , nz] = at(FIRST + 0.03, INNER + 0.04, 0);
  newel.box(nx, 0, nz, 0.1, 1.06, 0.1);
  newel.box(nx, 1.06, nz, 0.14, 0.035, 0.14);
  group.add(bar, rail, new THREE.Mesh(newel.build(), wood));
  return group;
}

const tinted = (g: THREE.BufferGeometry, color: number, shade = 1) => {
  const one = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(color).multiplyScalar(shade),
    n = one.attributes.position.count,
    data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  one.setAttribute('color', new THREE.BufferAttribute(data, 3));
  one.deleteAttribute('uv');
  return one;
};

/** A strip through the points of a profile, `long` wide along x. */
function strip(profile: [number, number][], long: number) {
  const at: number[] = [],
    index: number[] = [];
  profile.forEach(([y, z], i) => {
    at.push(-long / 2, y, z, long / 2, y, z);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

type Hung = {
  x: number;
  z: number;
  y: number;
  turn: number;
  open: number;
  size: number;
  color: number;
};
const HUNG: Hung[] = [
  { x: 0.05, z: 0.1, y: 2.25, turn: 0.35, open: 0.5, size: 1.1, color: 0x7a2b22 },
  { x: -0.62, z: -0.15, y: 2.62, turn: -0.5, open: 0.38, size: 1, color: 0x2f5040 },
  { x: 0.58, z: 0.2, y: 2.78, turn: 1, open: 0.55, size: 0.95, color: 0x2b4058 },
  { x: -0.2, z: -0.55, y: 3.05, turn: 0.1, open: 0.45, size: 1.05, color: 0x9a7438 },
  { x: -0.95, z: 0.35, y: 3.3, turn: 0.8, open: 0.6, size: 0.95, color: 0x5b2a45 },
  { x: 0.98, z: -0.35, y: 3.35, turn: -0.3, open: 0.4, size: 1.1, color: 0x6e4527 },
  { x: 0.25, z: 0.5, y: 3.55, turn: -0.9, open: 0.5, size: 0.95, color: 0x33544f },
  { x: -0.5, z: 0.05, y: 3.95, turn: 0.4, open: 0.42, size: 1.05, color: 0x7f3324 },
  { x: 0.6, z: 0.1, y: 4.2, turn: 0.15, open: 0.55, size: 1, color: 0x27384a },
  { x: -0.05, z: -0.3, y: 4.6, turn: -0.6, open: 0.48, size: 1, color: 0x8a6a35 },
];

/** Books on ropes from the ceiling, half open, each wound with a string of lights. */
function hanging(glow: THREE.Texture) {
  const group = new THREE.Group(),
    paper = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
    bulb = new THREE.MeshBasicMaterial({ color: 0xffd699 }),
    random = dice(88);
  const all = HUNG.map((one) => {
    const g = new THREE.Group(),
      long = 0.32 * one.size,
      wide = 0.23 * one.size,
      drop = H - 0.24 - one.y,
      parts: THREE.BufferGeometry[] = [];
    // Everything is measured from the spine; it hangs that far under the ceiling.
    for (const side of [-1, 1]) {
      const c = Math.cos(one.open),
        s = Math.sin(one.open) * side;
      const cover = new THREE.BoxGeometry(long, wide, 0.007);
      cover.translate(0, -wide / 2, 0).rotateX(-one.open * side);
      cover.translate(0, 0, side * 0.014);
      parts.push(tinted(cover, one.color));
      // Gilt lines on the outside of the cover.
      for (const [x, y, w, h] of [
        [0, -0.12, 0.84, 0.012],
        [0, -0.88, 0.84, 0.012],
        [-0.42, -0.5, 0.008, 0.77],
        [0.42, -0.5, 0.008, 0.77],
        [0, -0.5, 0.3, 0.014],
        [0, -0.56, 0.2, 0.01],
      ]) {
        const gilt = new THREE.PlaneGeometry(w * long, h * wide);
        gilt.translate(x * long, y * wide, side * 0.0045).rotateX(-one.open * side);
        gilt.translate(0, 0, side * 0.014);
        parts.push(tinted(gilt, 0xc79a4a));
      }
      // The block of pages against it, and a few leaves that fell loose.
      const block = new THREE.BoxGeometry(long * 0.95, wide * 0.94, 0.016);
      block.translate(0, -wide * 0.48, -side * 0.012).rotateX(-one.open * side);
      block.translate(0, 0, side * 0.012);
      parts.push(tinted(block, 0xd8c7a0));
      for (let i = 0; i < 4; i++) {
        const lean = one.open * (0.08 + i * 0.2) * side,
          sag = (0.25 + random() * 0.25) * side,
          points: [number, number][] = [];
        let y = -0.004,
          z = 0;
        for (let k = 0; k <= 5; k++) {
          points.push([y, z]);
          const a = lean + sag * (0.5 - k / 5) * 0.8;
          y -= Math.cos(a) * wide * 0.185;
          z += Math.sin(a) * wide * 0.185;
        }
        parts.push(tinted(strip(points, long * 0.93), 0xeadbb6, 0.95 - i * 0.05));
      }
      void c;
      void s;
    }
    const spine = new THREE.CylinderGeometry(0.02, 0.02, long, 10);
    parts.push(tinted(spine.rotateZ(Math.PI / 2).translate(0, -0.004, 0), one.color, 0.85));
    // The rope parts above the book and holds it by both ends of its spine.
    const hemp = 0x9c7c4f,
      rope = (from: THREE.Vector3, to: THREE.Vector3, r: number) => {
        const way = to.clone().sub(from),
          c = new THREE.CylinderGeometry(r, r, way.length(), 6);
        c.applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            way.clone().normalize(),
          ),
        );
        c.translate(...from.clone().add(to).multiplyScalar(0.5).toArray());
        parts.push(tinted(c, hemp));
      },
      knot = new THREE.Vector3(0, 0.2, 0);
    rope(knot, new THREE.Vector3(0, drop, 0), 0.0065);
    for (const side of [-1, 1]) {
      const end = new THREE.Vector3(side * long * 0.36, 0.015, 0);
      rope(knot, end, 0.005);
      const loop = new THREE.TorusGeometry(0.024, 0.005, 6, 14).rotateY(Math.PI / 2);
      parts.push(tinted(loop.translate(end.x, 0, 0), hemp));
    }
    parts.push(tinted(new THREE.SphereGeometry(0.014, 8, 6).translate(0, 0.2, 0), hemp));
    // The wire: around the covers, then up along the rope.
    const deep = Math.cos(one.open) * wide,
      half = Math.sin(one.open) * wide + 0.02,
      wire: THREE.Vector3[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60,
        a = t * Math.PI * 2 * 2.6 + 0.6,
        y = -deep * 0.52 + Math.cos(a) * (deep * 0.56 + 0.022),
        spread = THREE.MathUtils.clamp(-y / deep, 0.12, 1);
      wire.push(
        new THREE.Vector3((t - 0.5) * long * 0.86, y, Math.sin(a) * (half * spread + 0.02)),
      );
    }
    for (let i = 1; i <= 16; i++) {
      const a = i * 1.1;
      wire.push(new THREE.Vector3(Math.cos(a) * 0.022, 0.12 + i * 0.05, Math.sin(a) * 0.022));
    }
    const curve = new THREE.CatmullRomCurve3(wire);
    parts.push(tinted(new THREE.TubeGeometry(curve, 150, 0.0017, 4), 0x6b4a22));
    const book = new THREE.Mesh(mergeGeometries(parts), paper);
    book.castShadow = true;
    const count = 24,
      spots = curve.getSpacedPoints(count - 1);
    const lights = new THREE.Mesh(
      mergeGeometries(
        spots.map((p) => new THREE.IcosahedronGeometry(0.0075, 1).translate(p.x, p.y, p.z)),
      ),
      bulb,
    );
    const shine = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(spots),
      new THREE.PointsMaterial({
        map: glow,
        color: 0xffb45e,
        size: 0.13,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const own = new THREE.Group();
    own.add(book, lights, shine);
    own.position.y = -drop;
    own.rotation.y = one.turn;
    g.add(own);
    g.position.set(SEAT.x + one.x, H - 0.24, SEAT.z + one.z);
    group.add(g);
    return { g, own, shine: shine.material, turn: one.turn };
  });
  return {
    group,
    move(time: number) {
      all.forEach(({ g, own, shine, turn }, i) => {
        g.rotation.set(
          Math.sin(time * 0.6 + i * 1.7) * 0.007,
          0,
          Math.sin(time * 0.5 + i * 2.9) * 0.008,
        );
        own.rotation.y = turn + Math.sin(time * 0.23 + i * 2.1) * 0.22;
        shine.opacity = 0.62 + 0.2 * Math.sin(time * (0.9 + (i % 4) * 0.23) + i * 1.9);
      });
    },
  };
}

export function library(
  timber: THREE.MeshStandardMaterial,
  skin: THREE.Material,
  glow: THREE.Texture,
  coarse: boolean,
  changed: () => void,
) {
  const group = new THREE.Group(),
    hung = hanging(glow),
    chair = armchair(timber, changed),
    rug = roundCarpet(1.32),
    lamp = floorLamp(glow);
  chair.position.copy(SEAT);
  chair.rotation.y = -0.3;
  rug.position.copy(SEAT).setY(0.022);
  rug.position.z += 0.12;
  lamp.group.position.set(SEAT.x + 0.92, 0.02, SEAT.z - 0.25);
  group.add(masonry(coarse), joinery(timber, skin, coarse), hung.group, chair, rug, lamp.group);
  return {
    group,
    brass: lamp.brass,
    /** Where the lamp burns. */
    flame: lamp.group.position.clone().setY(lamp.bulb),
    move: hung.move,
  };
}
