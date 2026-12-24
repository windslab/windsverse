import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Books, Joinery, dice } from './bookcase';
import { noise } from './building';
import { armchair, floorLamp, roundCarpet } from './reading-chair';
import { MOTIFS, stainedGlass, starrySky } from './stained-glass';

// The library: a round tower of thick stone behind the secret door. A staircase climbs along its
// wall to a gallery, with shelves under it, over it and all the way up; books hang from the
// ceiling on ropes, under a round window full of stars. The doorway is at z = 0 and the tower lies at -z.

const R = 4.4,
  /** The middle of the tower, and the flat wall it is entered through. */
  Z = -2.6,
  FRONT = -0.36,
  H = 7.2,
  STEPS = 18,
  RISE = 0.17,
  UP = STEPS * RISE,
  /** The stairs climb from the right, along the back, to the gallery on the left. */
  FIRST = rad(8),
  TURN = rad(120) / STEPS,
  LANDING = FIRST + STEPS * TURN,
  END = rad(207),
  INNER = 3.2,
  SHELF = R - 0.32,
  ROW = 0.33,
  /** The round window in the middle of the ceiling. */
  EYE = 1.2;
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
  a <= FIRST ? 0 : a >= LANDING ? UP : Math.ceil((a - FIRST) / TURN - 1e-6) * RISE;

const WINDOWS = [
  { a: rad(30), y: 2.46 },
  { a: rad(64), y: 3.3 },
  { a: rad(98), y: 4.16 },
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

/** The bricks around a window: how far they reach, and the outline they follow. */
const RIM = 0.2,
  OUTLINE = lancet(WINDOWS[0].w, WINDOWS[0].h).getSpacedPoints(400);
const NORMALS = OUTLINE.map((p, i) => {
  const q = OUTLINE[Math.min(400, i + 1)],
    o = OUTLINE[Math.max(0, i - 1)];
  return new THREE.Vector2(q.y - o.y, o.x - q.x).normalize();
});
/** Half the width a window takes with its bricks, `y` above its sill. */
function halfAt(y: number) {
  let half = 0;
  OUTLINE.forEach((p, i) => {
    const x = p.x + NORMALS[i].x * RIM;
    if (Math.abs(p.y + NORMALS[i].y * RIM - y) < 0.05) half = Math.max(half, x);
  });
  return half || (y < 0 ? WINDOWS[0].w / 2 + RIM : 0);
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
      over = a > FIRST + 0.05 && a < END - 0.05;
    return (
      over &&
      y - h / 2 > (a >= LANDING ? 0 : floor) &&
      y + h / 2 < floor + ROW * (a >= LANDING ? 5 : 4) - 0.05
    );
  };
  const from = -Math.asin((FRONT - Z) / R),
    to = Math.PI - from;
  let y = 0;
  while (y < H) {
    let h = 0.27 + random() * 0.17;
    // Every sill rests on a full course.
    for (const one of WINDOWS) {
      const left = one.y - RIM - y;
      if (left > 0.01 && left < h + 0.2) h = left > 0.46 ? left / 2 : left;
    }
    const middle = y + h / 2;
    for (let a = from - random() * 0.08; a < to; ) {
      let w = 0.4 + random() * 0.52,
        c = a + w / R / 2;
      a += w / R;
      // Beside a window the stones are cut to fit.
      for (const one of WINDOWS) {
        if (middle < one.y - RIM || middle > one.y + one.h + RIM) continue;
        const half = halfAt(middle - one.y) + 0.01,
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
  // Bricks stand around every window, each square to the edge it lies on.
  for (const one of WINDOWS) {
    out.set(-Math.cos(one.a), 0, Math.sin(one.a));
    way.crossVectors(up, out);
    const [cx, , cz] = at(one.a, R + 0.02, 0),
      frame = new THREE.Matrix4().makeBasis(way, up, out).setPosition(cx, one.y, cz),
      brick = (x: number, y: number, turn: number, long: number, thick: number) => {
        const m = frame
          .clone()
          .multiply(new THREE.Matrix4().makeTranslation(x, y, 0))
          .multiply(new THREE.Matrix4().makeRotationZ(turn));
        m.scale(new THREE.Vector3(long - 0.01, thick - 0.012, 0.17 + random() * 0.035));
        put.push({ m, tone: 0.78 + random() * 0.42, warm: 1.8 + random() });
      };
    const sill = one.w / 2 + RIM,
      count = 9;
    for (let i = 0; i < count; i++)
      brick(((i + 0.5) / count - 0.5) * sill * 2, -RIM / 2, Math.PI / 2, RIM, (sill * 2) / count);
    // From the sill up to the point, on either side.
    const side = OUTLINE.filter((p, i) => p.x > 0.001 && p.y > 0.001 && NORMALS[i].x > 0.02);
    let long = 0;
    const steps = side.map((p, i) => (long += i ? p.distanceTo(side[i - 1]) : 0)),
      bricks = Math.round(long / 0.118);
    for (let i = 0; i < bricks; i++) {
      const s = ((i + 0.5) / bricks) * long,
        k = Math.max(
          1,
          steps.findIndex((v) => v >= s),
        ),
        p = side[k],
        q = side[k - 1],
        turn = Math.atan2(q.x - p.x, p.y - q.y),
        x = p.x + (Math.cos(turn) * RIM) / 2,
        y = p.y + (Math.sin(turn) * RIM) / 2,
        // On the bend the outer ends lie further apart.
        thick = (long / bricks) * (turn > 0.05 ? 1.1 : 1);
      brick(x, y, turn, RIM, thick);
      brick(-x, y, Math.PI - turn, RIM, thick);
    }
    brick(0, one.h + RIM * 0.62, Math.PI / 2, RIM * 1.25, 0.13);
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
    color: 0x54483b,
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

  // Tall windows, one higher than the other, as the stairs climb past them; no two alike.
  WINDOWS.forEach((one, i) => {
    const pane = new THREE.ShapeGeometry(lancet(one.w, one.h), 16),
      p = pane.attributes.position,
      uv = pane.attributes.uv;
    for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / one.w + 0.5, p.getY(k) / one.h);
    const w = new THREE.Mesh(
      pane,
      new THREE.MeshBasicMaterial({ map: stainedGlass(MOTIFS[i], coarse ? 256 : 420, 40 + i) }),
    );
    w.position.set(...at(one.a, R - 0.02, one.y));
    w.rotation.y = one.a - Math.PI / 2;
    group.add(w);
  });
  return group;
}

/** The stairs stand on a smooth plastered wall, stepped along its top. */
function underStairs(plaster: THREE.Material) {
  const pos: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    parts = 3,
    quad = (p: number[][], n: number[][], t: number[][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(...p[i]);
        normal.push(...n[i]);
        uv.push(...t[i]);
      }
    };
  const top = (k: number) => (k + 1) * RISE - 0.05;
  for (let k = 0; k < STEPS; k++)
    for (let i = 0; i < parts; i++) {
      const b = FIRST + (k + i / parts) * TURN,
        a = b + TURN / parts,
        face = (v: number) => [-Math.cos(v), 0, Math.sin(v)];
      quad(
        [at(a, INNER, 0), at(b, INNER, 0), at(b, INNER, top(k)), at(a, INNER, top(k))],
        [face(a), face(b), face(b), face(a)],
        [
          [-a * INNER, 0],
          [-b * INNER, 0],
          [-b * INNER, top(k)],
          [-a * INNER, top(k)],
        ],
      );
    }
  // Its two ends: low beside the first step, high under the gallery.
  for (const [a, high, way] of [
    [LANDING, UP - 0.05, 1],
    [FIRST, RISE - 0.05, -1],
  ]) {
    const n = [-Math.sin(a) * way, 0, -Math.cos(a) * way],
      ends = way > 0 ? [R, INNER] : [INNER, R];
    quad(
      [at(a, ends[0], 0), at(a, ends[1], 0), at(a, ends[1], high), at(a, ends[0], high)],
      [n, n, n, n],
      [
        [ends[0], 0],
        [ends[1], 0],
        [ends[1], high],
        [ends[0], high],
      ],
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, plaster);
  m.receiveShadow = true;
  return m;
}

/** A round pane in the middle of the ceiling, and the stars above it. */
function skylight(coarse: boolean) {
  const group = new THREE.Group(),
    iron = new THREE.MeshStandardMaterial({ color: 0x17150f, roughness: 0.5, metalness: 0.6 }),
    ring = (r: number, tube: number, y: number) => {
      const one = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 72), iron);
      one.rotation.x = Math.PI / 2;
      one.position.y = y;
      group.add(one);
    };
  const sky = new THREE.Mesh(
    new THREE.CircleGeometry(7, 48),
    new THREE.MeshBasicMaterial({ map: starrySky(coarse ? 1024 : 2048), fog: false }),
  );
  sky.rotation.x = Math.PI / 2;
  sky.position.y = 3;
  const kerb = new THREE.Mesh(
    new THREE.CylinderGeometry(EYE + 0.05, EYE + 0.05, 0.34, 64, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.9, side: THREE.BackSide }),
  );
  kerb.position.y = 0.16;
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(EYE, 64),
    new THREE.MeshBasicMaterial({
      color: 0x9fc0e8,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glass.rotation.x = Math.PI / 2;
  glass.position.y = 0.2;
  // A broad flat ring covers the ends of the boards.
  const board = new THREE.Mesh(
    new THREE.RingGeometry(EYE, EYE + 0.28, 72),
    new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.7 }),
  );
  board.rotation.x = Math.PI / 2;
  board.position.y = -0.012;
  group.add(sky, kerb, glass, board);
  ring(EYE + 0.04, 0.075, -0.01);
  ring(EYE * 0.42, 0.014, 0.18);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8,
      bar = new THREE.Mesh(new THREE.BoxGeometry(EYE * 0.58, 0.03, 0.022), iron);
    bar.position.set(Math.cos(a) * EYE * 0.71, 0.18, Math.sin(a) * EYE * 0.71);
    bar.rotation.y = -a;
    group.add(bar);
  }
  group.position.set(0, H, Z);
  return group;
}

/** Shelves, stairs, gallery, floor and ceiling. */
function joinery(
  wood: THREE.Material,
  skin: THREE.Material,
  plaster: THREE.Material,
  coarse: boolean,
) {
  const group = new THREE.Group(),
    random = dice(2024),
    boards = new Joinery(random),
    books = new Books(random, coarse);
  /** A piece of a ring, from the angle `a` down to `b`. */
  const wedge = (
    from: number,
    to: number,
    r0: number,
    r1: number,
    y: number,
    h: number,
    shade = 1,
  ) => {
    const a = Math.max(from, to),
      b = Math.min(from, to);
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
  };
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
    const a = FIRST + k * TURN,
      b = a + TURN,
      y = (k + 1) * RISE;
    wedge(a - 0.008, b, INNER - 0.04, R, y - 0.055, 0.055, 1.1);
    // The riser.
    wedge(a + 0.004, a + 0.012, INNER + 0.02, R, y - RISE, RISE - 0.055, 0.8);
    // Over the step, against the wall: these climb along with the stairs.
    bay(b, a, SHELF, y, 4, ROW, true);
  }
  group.add(underStairs(plaster));
  const parts = 6,
    wide = (END - LANDING) / parts;
  for (let k = 0; k < parts; k++) {
    const a = END - k * wide,
      b = a - wide;
    bay(a, b, SHELF, 0.05, 8, 0.345, k === parts - 1);
    bay(a, b, SHELF, UP, 5, ROW, k === parts - 1);
  }
  for (let i = 0; i < 12; i++) {
    const s = (END - LANDING + 0.02) / 12,
      a = END + 0.02 - i * s;
    wedge(a, a - s, INNER - 0.03, R, UP - 0.045, 0.045, 1.05);
    wedge(a, a - s, INNER + 0.02, INNER + 0.09, UP - 0.24, 0.195, 0.85);
    wedge(a, a - s, INNER + 0.09, R, UP - 0.09, 0.03, 0.6);
    if (i % 2) wedge(a, a - 0.03, INNER + 0.05, R, UP - 0.22, 0.14, 0.7);
  }
  // Posts that carry the gallery.
  for (const a of [LANDING + 0.72, END - 0.06])
    wedge(a + 0.02, a - 0.02, INNER, INNER + 0.13, 0, UP - 0.22, 0.95);

  // Floor and ceiling: boards from wall to wall.
  const plank = 0.24;
  for (let x = -R; x < R; x += plank) {
    const c = Math.min(Math.abs(x), Math.abs(x + plank)),
      far = Z - Math.sqrt(R * R - c * c) - 0.05,
      near = x > -1.4 && x < 1.2 ? 0.02 : FRONT + 0.05,
      cut = near + (far - near) * (0.3 + random() * 0.4);
    const hole = EYE + 0.03,
      free = c < hole ? Math.sqrt(hole * hole - c * c) : 0;
    for (const [f, t] of free
      ? [
          [near, Z + free],
          [Z - free, far],
        ]
      : [[near, far]])
      boards.box(x + plank / 2, H, (f + t) / 2, plank - 0.006, 0.04, f - t, 0.45);
    for (const [f, t] of [
      [near, cut],
      [cut, far],
    ])
      boards.box(x + plank / 2, -0.03, (f + t) / 2, plank - 0.006, 0.045, f - t - 0.005, 0.62);
  }
  // Beams run past the round window, and two short ones frame it.
  for (const z of [Z + 1.5, Z - 1.5, Z - 2.9]) {
    const half = Math.sqrt(R * R - (z - Z) ** 2);
    boards.box(0, H - 0.24, z, half * 2, 0.24, 0.2, 0.7);
  }
  for (const x of [-1.5, 1.5]) boards.box(x, H - 0.24, Z, 0.2, 0.24, 2.8, 0.7);
  const frame = new THREE.Mesh(boards.build(), wood),
    shelf = books.build(skin);
  frame.castShadow = frame.receiveShadow = true;
  shelf.receiveShadow = true;
  group.add(frame, shelf);

  // The railing: thin iron bars and a rail one can hold on to.
  const iron = new THREE.MeshStandardMaterial({ color: 0x17150f, roughness: 0.55, metalness: 0.6 }),
    bars: [number, number][] = [];
  for (let k = 0; k < STEPS; k++)
    for (const f of [0.25, 0.75]) bars.push([FIRST + (k + f) * TURN, (k + 1) * RISE]);
  for (let a = LANDING + 0.03; a < END; a += TURN / 2) bars.push([a, UP]);
  const slope = (a: number) => Math.min(UP, Math.max(0, ((a - FIRST) / TURN + 0.5) * RISE)) + 0.92;
  const bar = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1, 10),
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
  for (let a = FIRST - 0.01; a < END; a += 0.05)
    line.push(new THREE.Vector3(...at(a, INNER + 0.04, slope(a))));
  const curve = new THREE.CatmullRomCurve3(line),
    hold = new THREE.TubeGeometry(curve, 160, 0.058, 14),
    long = curve.getLength(),
    uv = hold.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * long, uv.getY(i) * 0.36);
  hold.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1.05), 3),
  );
  const rail = new THREE.Mesh(hold, wood);
  rail.castShadow = true;
  const newel = new Joinery(random),
    [nx, , nz] = at(FIRST - 0.03, INNER + 0.04, 0);
  newel.box(nx, 0, nz, 0.17, 1.12, 0.17);
  newel.box(nx, 0, nz, 0.22, 0.14, 0.22);
  newel.box(nx, 1.12, nz, 0.23, 0.05, 0.23);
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
  { x: 0.58, z: 0.15, y: 2.78, turn: 1, open: 0.55, size: 0.95, color: 0x2b4058 },
  { x: -0.2, z: -0.55, y: 3.05, turn: 0.1, open: 0.45, size: 1.05, color: 0x9a7438 },
  { x: -0.95, z: 0.2, y: 3.3, turn: 0.8, open: 0.6, size: 0.95, color: 0x5b2a45 },
  { x: 0.98, z: -0.35, y: 3.35, turn: -0.3, open: 0.4, size: 1.1, color: 0x6e4527 },
  { x: 0.3, z: 0.12, y: 3.55, turn: -0.9, open: 0.5, size: 0.95, color: 0x33544f },
  { x: -0.5, z: 0.05, y: 3.95, turn: 0.4, open: 0.42, size: 1.05, color: 0x7f3324 },
  { x: 0.6, z: 0.1, y: 4.2, turn: 0.15, open: 0.55, size: 1, color: 0x27384a },
  { x: -0.05, z: -0.3, y: 4.6, turn: -0.6, open: 0.48, size: 1, color: 0x8a6a35 },
];

/** Books on ropes from the ceiling, half open. */
function hanging() {
  const group = new THREE.Group(),
    paper = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
    random = dice(88);
  const all = HUNG.map((one) => {
    const g = new THREE.Group(),
      long = 0.32 * one.size,
      wide = 0.23 * one.size,
      drop = H - 0.24 - one.y,
      parts: THREE.BufferGeometry[] = [];
    // Everything is measured from the spine; it hangs that far under the ceiling.
    for (const side of [-1, 1]) {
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
    const book = new THREE.Mesh(mergeGeometries(parts), paper);
    book.castShadow = true;
    const own = new THREE.Group();
    own.add(book);
    own.position.y = -drop;
    own.rotation.y = one.turn;
    g.add(own);
    g.position.set(SEAT.x + one.x, H - 0.24, SEAT.z + one.z);
    group.add(g);
    return { g, own, turn: one.turn };
  });
  return {
    group,
    move(time: number) {
      all.forEach(({ g, own, turn }, i) => {
        g.rotation.set(
          Math.sin(time * 0.6 + i * 1.7) * 0.007,
          0,
          Math.sin(time * 0.5 + i * 2.9) * 0.008,
        );
        own.rotation.y = turn + Math.sin(time * 0.23 + i * 2.1) * 0.22;
      });
    },
  };
}

export function library(
  timber: THREE.MeshStandardMaterial,
  skin: THREE.Material,
  glow: THREE.Texture,
  plaster: THREE.Material,
  coarse: boolean,
) {
  const group = new THREE.Group(),
    hung = hanging(),
    chair = armchair(),
    rug = roundCarpet(1.32),
    lamp = floorLamp(glow);
  chair.position.copy(SEAT);
  chair.rotation.y = -0.3;
  rug.position.copy(SEAT).setY(0.022);
  rug.position.z += 0.12;
  lamp.group.position.set(SEAT.x + 0.95, 0.02, SEAT.z + 0.12);
  group.add(
    masonry(coarse),
    joinery(timber, skin, plaster, coarse),
    skylight(coarse),
    hung.group,
    chair,
    rug,
    lamp.group,
  );
  return {
    group,
    brass: lamp.brass,
    /** Where the lamp burns. */
    flame: lamp.group.position.clone().setY(lamp.bulb),
    move: hung.move,
  };
}
