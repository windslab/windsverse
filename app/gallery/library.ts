import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Books, Joinery, dice } from './bookcase';
import { Curios, tinted } from './curios';
import { armchair, floorLamp, pillow, roundCarpet, weave, wool } from './reading-chair';
import { MOTIFS, stainedGlass, starrySky } from './stained-glass';
import { clayCoat, clayMaps, clayTone } from './yard';

// The library: a round brick tower behind the secret door. A staircase climbs along its wall to a
// gallery, with shelves all the way up and a long bench to read on below. The armchair, the books
// that hang over it and the round window they hang from share the middle of the tower. The doorway
// is at z = 0 and the tower lies at -z.

const R = 4.4,
  /** The middle of the tower, and the flat wall it is entered through. */
  Z = -3.6,
  FRONT = -0.36,
  H = 7.2,
  STEPS = 18,
  RISE = 0.17,
  UP = STEPS * RISE,
  /** The stairs climb from the right, along the back, to the gallery on the left. */
  FIRST = rad(8),
  TURN = rad(120) / STEPS,
  LANDING = FIRST + STEPS * TURN,
  END = rad(218),
  INNER = 3.2,
  SHELF = R - 0.32,
  ROW = 0.33,
  /** How high one sits on the bench under the gallery. */
  BENCH = 0.48,
  /** The round window in the middle of the ceiling. */
  EYE = 2.3,
  /** Its iron rings; the books hang from the inner ones. */
  RINGS = [0.5, 1.05, 1.68],
  /** One course of bricks, joint and all. */
  COURSE = 0.109,
  BOOKS = 1000;
export const SEAT = new THREE.Vector3(0, 0, Z);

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
].map((w) => ({ a: w.a, y: Math.round((w.y - 0.2) / COURSE) * COURSE + 0.2, w: 0.84, h: 1.65 }));

/** One brick, one unit wide and high, with its edges knocked off. */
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
      uv.push(p[i][0] * 0.48, p[i][1] * 0.15 + p[i][2] * 0.05);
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
/** Half the width of the glass between two heights above the sill. */
function glassAt(low: number, high: number) {
  let half = 0;
  for (const p of OUTLINE) if (p.y > low - 0.01 && p.y < high + 0.01) half = Math.max(half, p.x);
  return half;
}

function masonry(coarse: boolean) {
  const group = new THREE.Group(),
    random = dice(1907),
    put: THREE.Matrix4[] = [],
    out = new THREE.Vector3(),
    way = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    // A phone gets bricks twice as high.
    row = COURSE * (coarse ? 2 : 1),
    long = coarse ? 0.46 : 0.317;
  const lay = (x: number, y: number, z: number, w: number, h: number) => {
    const m = new THREE.Matrix4().makeBasis(way, up, out);
    m.multiply(
      new THREE.Matrix4().makeRotationZ((random() - 0.5) * 0.02 + (random() > 0.5 ? Math.PI : 0)),
    );
    m.scale(new THREE.Vector3(w - 0.015, h - 0.016, 0.062 + random() ** 2 * 0.045));
    m.setPosition(x, y, z);
    put.push(m);
  };
  /** Behind shelves and stairs nobody sees the wall. */
  const hidden = (a: number, y: number) =>
    a > FIRST + 0.05 &&
    a < END - 0.05 &&
    y + row / 2 < tread(a) + ROW * (a >= LANDING ? 5 : 4) - 0.05;
  const from = -Math.asin((FRONT - Z) / R),
    to = Math.PI - from,
    chord = Math.sqrt(R * R - (FRONT - Z) ** 2);
  for (let k = 0; k * row < H; k++) {
    const y = k * row,
      middle = y + row / 2;
    for (let a = from - ((k % 2) * 0.5 + random() * 0.1) * (long / R); a < to; ) {
      let w = long * (0.96 + random() * 0.08),
        c = a + w / R / 2;
      a += w / R;
      // Cut at a window, but only under the bricks that frame it, so that nothing stays open.
      for (const one of WINDOWS) {
        if (y + row <= one.y || y >= one.y + one.h) continue;
        const half = glassAt(y - one.y, y + row - one.y) + 0.05,
          off = (c - one.a) * R,
          left = off - w / 2,
          right = off + w / 2;
        if (right < -half || left > half) continue;
        const [l, m] = off < 0 ? [left, Math.min(right, -half)] : [Math.max(left, half), right];
        w = m - l;
        c = one.a + (l + m) / 2 / R;
      }
      if (w < 0.03 || hidden(c, middle)) continue;
      out.set(-Math.cos(c), 0, Math.sin(c));
      way.crossVectors(up, out);
      lay(...at(c, R + 0.02, middle), w, row);
    }
    // The flat wall with the doorway.
    out.set(0, 0, -1);
    way.crossVectors(up, out);
    for (let x = -chord - (k % 2) * 0.5 * long; x < chord; x += long) {
      const c = x + long / 2;
      if (Math.abs(c) < 1.3 + long / 2 && y < 2.8) continue;
      lay(c, middle, FRONT + 0.02, long, row);
    }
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
        put.push(m);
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
  const wall = new THREE.InstancedMesh(block(), clayCoat(clayMaps(coarse ? 256 : 512)), put.length);
  put.forEach((m, i) => {
    wall.setMatrixAt(i, m);
    wall.setColorAt(i, clayTone(i * 3.3 + 1));
  });
  wall.receiveShadow = true;
  wall.computeBoundingSphere();
  const mortar = new THREE.MeshStandardMaterial({
    color: 0xb9a68c,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const g = new THREE.CylinderGeometry(
    R - 0.012,
    R - 0.012,
    H,
    96,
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
  entry.position.z = FRONT - 0.012;
  group.add(wall, back, entry);

  // Tall windows, one higher than the other, as the stairs climb past them; no two alike.
  WINDOWS.forEach((one, i) => {
    const pane = new THREE.ShapeGeometry(lancet(one.w, one.h), 16),
      p = pane.attributes.position,
      uv = pane.attributes.uv;
    for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / one.w + 0.5, p.getY(k) / one.h);
    const w = new THREE.Mesh(
      pane,
      new THREE.MeshBasicMaterial({
        map: stainedGlass(MOTIFS[i], coarse ? 256 : 420, 40 + i, 900 + i * 350),
      }),
    );
    w.position.set(...at(one.a, R - 0.06, one.y));
    w.rotation.y = one.a - Math.PI / 2;
    group.add(w);
    // The bed of mortar the bricks around it lie in.
    const side = OUTLINE.map((p, k) => p.clone().addScaledVector(NORMALS[k], RIM - 0.014)).filter(
        (p, k) => p.x > 0.02 && OUTLINE[k].y > 0.001,
      ),
      edge = one.w / 2 + RIM - 0.014,
      ring = new THREE.Shape([
        new THREE.Vector2(-edge, -RIM + 0.014),
        new THREE.Vector2(edge, -RIM + 0.014),
        ...side,
        new THREE.Vector2(0, one.h + RIM * 1.1),
        ...side.map((p) => new THREE.Vector2(-p.x, p.y)).reverse(),
      ]);
    ring.holes.push(new THREE.Path(lancet(one.w, one.h, 0.012).getSpacedPoints(80)));
    const bed = new THREE.Mesh(
      new THREE.ExtrudeGeometry(ring, { depth: 0.15, bevelEnabled: false }),
      mortar,
    );
    bed.position.set(...at(one.a, R + 0.02, one.y));
    bed.rotation.y = one.a - Math.PI / 2;
    bed.receiveShadow = true;
    group.add(bed);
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
    new THREE.CircleGeometry(9, 48),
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
  ring(EYE + 0.04, 0.08, -0.01);
  for (const r of RINGS) ring(r, 0.016, 0.18);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 28), iron);
  hub.position.y = 0.18;
  group.add(hub);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12,
      long = EYE - (i % 3 ? RINGS[0] : 0),
      mid = EYE - long / 2,
      bar = new THREE.Mesh(new THREE.BoxGeometry(long, 0.034, 0.024), iron);
    bar.position.set(Math.cos(a) * mid, 0.18, Math.sin(a) * mid);
    bar.rotation.y = -a;
    group.add(bar);
  }
  group.position.set(0, H, Z);
  return group;
}

type Shelf = {
  /** Its left end, the way along it and the way towards the reader. */
  left: THREE.Vector3;
  way: THREE.Vector3;
  out: THREE.Vector3;
  long: number;
  high: number;
};

/** Spreads the books over the shelves, some here and some there, and puts other things between. */
function furnish(shelves: Shelf[], books: Books, curios: Curios, random: () => number) {
  const most = shelves.map((s) => Math.floor((s.long - 0.03) / 0.046)),
    share = shelves.map((s) => s.long * (random() < 0.1 ? 0 : 0.25 + random())),
    all = share.reduce((a, b) => a + b, 0),
    count = share.map((s, i) => Math.min(most[i], Math.floor((s / all) * BOOKS)));
  for (let left = BOOKS - count.reduce((a, b) => a + b, 0); left > 0; ) {
    const i = Math.floor(random() * shelves.length);
    if (count[i] >= most[i]) continue;
    count[i]++;
    left--;
  }
  shelves.forEach(({ left, way, out, long, high }, i) => {
    const things: { kind: number; wide: number }[] = [];
    let free = long - 0.02 - count[i] * 0.043;
    for (let k = 0; k < 3; k++) {
      const one = free > 0.09 && random() < 0.88 ? curios.pick(free - 0.01) : null;
      if (!one) break;
      things.push(one);
      free -= one.wide + 0.02;
    }
    // Books in one or two groups, things before, between and after them.
    const groups =
        count[i] > 5 && things.length && random() < 0.55
          ? [Math.ceil(count[i] * (0.35 + random() * 0.3))]
          : [count[i]],
      rest = count[i] - groups[0];
    if (rest) groups.push(rest);
    const line: (number | { kind: number; wide: number })[] = groups.filter((n) => n);
    things.forEach((one, k) =>
      line.splice(groups.length > 1 && !k ? 1 : random() < 0.5 ? 0 : line.length, 0, one),
    );
    const gap = Math.max(0, free) / Math.max(1, line.length);
    let s = 0.01;
    line.forEach((one, k) => {
      if (typeof one === 'number') {
        const lean = gap > 0.075 && random() < 0.8,
          end = books.some(left, way, out, s, one, one * 0.043, high, lean);
        s = Math.max(s + one * 0.043 + gap, end + 0.004);
      } else {
        s += k ? gap * 0.5 : 0;
        const at = left
          .clone()
          .addScaledVector(way, Math.min(s + one.wide / 2, long - one.wide / 2))
          .addScaledVector(out, -0.1);
        curios.stand(one.kind, at, Math.atan2(out.x, out.z));
        s += one.wide + 0.02 + (k ? gap * 0.5 : gap);
      }
    });
  });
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
    books = new Books(random, coarse),
    curios = new Curios(random),
    shelves: Shelf[] = [];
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
      shelves.push({ left, way: way.clone(), out: out.clone(), long, high: row - 0.045 });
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
  const parts = 7,
    wide = (END - LANDING) / parts;
  for (let k = 0; k < parts; k++) {
    const a = END - k * wide,
      b = a - wide;
    bay(a, b, SHELF, BENCH + 0.04, 6, 0.37, k === parts - 1);
    wedge(
      a,
      b,
      SHELF - 0.03,
      R,
      BENCH + 0.04 + 6 * 0.37 + 0.03,
      UP - 0.12 - (BENCH + 0.07 + 6 * 0.37),
      0.9,
    );
    // The long bench under the gallery, as deep as the stairs are wide.
    wedge(a, b, INNER + 0.14, SHELF, 0.05, BENCH - 0.18, 0.9);
    wedge(a, b, INNER + 0.12, SHELF, BENCH - 0.13, 0.035, 1.05);
    wedge(a, b, INNER + 0.18, SHELF + 0.29, 0, 0.05, 0.45);
    wedge(a, b, SHELF, SHELF + 0.29, 0.05, BENCH - 0.01, 0.6);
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
  for (const a of [LANDING + 0.78, END - 0.03])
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
  // Beams from the round window to the wall.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12,
      end = Math.min(R, Math.sin(a) < 0 ? (FRONT - Z) / -Math.sin(a) : R),
      side = (r: number, by: number, y: number): [number, number, number] => [
        Math.cos(a) * r - Math.sin(a) * by,
        y,
        Z - Math.sin(a) * r - Math.cos(a) * by,
      ],
      ends = (y: number) => [
        side(EYE + 0.1, -0.09, y),
        side(end, -0.09, y),
        side(end, 0.09, y),
        side(EYE + 0.1, 0.09, y),
      ];
    boards.solid([...ends(H - 0.2), ...ends(H)], 0.7);
  }
  furnish(shelves, books, curios, random);
  const frame = new THREE.Mesh(boards.build(), wood),
    shelf = books.build(skin);
  frame.castShadow = frame.receiveShadow = true;
  shelf.receiveShadow = true;
  group.add(frame, shelf, curios.build());

  // The railing: white bars and a rail one can hold on to.
  const white = new THREE.MeshStandardMaterial({ color: 0xece7dc, roughness: 0.5 }),
    bars: [number, number][] = [];
  for (let k = 0; k < STEPS; k++)
    for (const f of [0.25, 0.75]) bars.push([FIRST + (k + f) * TURN, (k + 1) * RISE]);
  for (let a = LANDING + 0.03; a < END; a += TURN / 2) bars.push([a, UP]);
  const slope = (a: number) => Math.min(UP, Math.max(0, ((a - FIRST) / TURN + 0.5) * RISE)) + 0.92;
  const bar = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1, 10),
      white,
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

/** Cushions on the bench, and bulbs on cords under the gallery. */
function nook(glow: THREE.Texture) {
  const group = new THREE.Group(),
    parts = 7,
    wide = (END - LANDING) / parts,
    deep = SHELF - INNER - 0.17,
    middle = INNER + 0.13 + deep / 2,
    seats: THREE.BufferGeometry[] = [],
    random = dice(31);
  for (let k = 0; k < parts; k++) {
    const g = new RoundedBoxGeometry(1, 0.13, deep, 5, 0.04),
      p = g.attributes.position;
    // Bent to the curve of the wall, and a little fuller in the middle.
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        a = LANDING + (k + 0.5 - x * 0.985) * wide,
        [px, , pz] = at(a, middle - z, 0);
      p.setXYZ(i, px, p.getY(i) + BENCH - 0.032, pz);
    }
    g.computeVertexNormals();
    seats.push(weave(g));
  }
  const bench = new THREE.Mesh(mergeGeometries(seats), wool(0x5f7d63));
  bench.receiveShadow = true;
  group.add(bench);
  // Something soft to lean on.
  const soft = pillow();
  for (const [t, color] of [
    [0.4, 0xe8e0d0],
    [0.93, 0xb5714b],
    [2.5, 0xe8e0d0],
    [3.6, 0x7e8794],
    [4.1, 0xe8e0d0],
    [5.7, 0xb5714b],
    [6.35, 0xe8e0d0],
  ]) {
    const a = LANDING + t * wide,
      one = new THREE.Mesh(soft, wool(color));
    one.position.set(...at(a, SHELF - 0.13, BENCH + 0.21));
    one.rotation.set(-0.26, a - Math.PI / 2, (random() - 0.5) * 0.3, 'YXZ');
    group.add(one);
  }
  const metal: THREE.BufferGeometry[] = [],
    glass: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const y = 2.02 + [0.1, 0, 0.16, 0.04, 0.13, 0.02][k],
      [x, , z] = at(LANDING + (k + 0.6) * ((END - LANDING) / 6.2), INNER + 0.42, 0),
      put = (g: THREE.BufferGeometry, up: number) => g.translate(x, y + up, z);
    metal.push(
      tinted(
        put(new THREE.CylinderGeometry(0.004, 0.004, UP - 0.1 - y, 6), (UP - 0.1 - y) / 2),
        0x1a1512,
      ),
      tinted(put(new THREE.CylinderGeometry(0.016, 0.019, 0.055, 16), 0.075), 0x9a7638),
      tinted(put(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 20), UP - 0.1 - y), 0x9a7638),
    );
    glass.push(
      put(
        new THREE.LatheGeometry(
          [
            [0, -0.052],
            [0.02, -0.049],
            [0.036, -0.032],
            [0.041, -0.008],
            [0.034, 0.018],
            [0.02, 0.04],
            [0.016, 0.052],
          ].map(([a, b]) => new THREE.Vector2(a, b)),
          20,
        ),
        0,
      ),
    );
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffb060,
        opacity: 0.75,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.scale.setScalar(0.95);
    halo.position.set(x, y, z);
    group.add(halo);
  }
  group.add(
    new THREE.Mesh(
      mergeGeometries(metal),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
    ),
    new THREE.Mesh(
      mergeGeometries(glass),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.1, 0.85) }),
    ),
  );
  return group;
}

/** Winds's own words, on the plaster under the stairs. */
function inscription(coarse: boolean) {
  const sheet = document.createElement('canvas'),
    wide = 2.7,
    high = wide * 0.3125,
    turn = wide / INNER,
    middle = rad(97);
  sheet.width = coarse ? 1024 : 2048;
  sheet.height = sheet.width * 0.3125;
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const g = new THREE.CylinderGeometry(
      INNER - 0.006,
      INNER - 0.006,
      high,
      40,
      1,
      true,
      middle - turn / 2 + Math.PI / 2,
      turn,
    ),
    uv = g.attributes.uv;
  // Read from inside the round.
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const m = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.8,
      side: THREE.BackSide,
    }),
  );
  m.position.set(0, 1.2, Z);
  void new FontFace('Crimson Upright', 'url(/gallery/fonts/CrimsonPro-Regular.ttf?v=1)')
    .load()
    .then(
      (face) => {
        document.fonts.add(face);
        const x = sheet.getContext('2d')!,
          w = sheet.width,
          lines = ['Every book you leave unread', 'is a world you will never visit.'];
        x.textAlign = 'center';
        x.fillStyle = '#2a2621';
        x.font = `400 100px 'Crimson Upright', Georgia, serif`;
        const size = (w * 97) / Math.max(...lines.map((line) => x.measureText(line).width));
        x.font = `400 ${size}px 'Crimson Upright', Georgia, serif`;
        lines.forEach((line, i) => x.fillText(line, w / 2, size * (0.95 + i * 1.12)));
        x.font = `400 ${size * 0.6}px 'Crimson Upright', Georgia, serif`;
        x.fillText('— Winds', w / 2, size * 3.05);
        map.needsUpdate = true;
      },
      () => {},
    );
  return m;
}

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
  /** 0: from the hub of the round window; 1 and 2: from its inner rings, at the angle `a`. */
  ring: number;
  a: number;
  y: number;
  turn: number;
  open: number;
  size: number;
  color: number;
};
const HUNG: Hung[] = [
  { ring: 0, a: 0, y: 2.42, turn: 0.3, open: 0.5, size: 1.1, color: 0x7a2b22 },
  { ring: 1, a: 200, y: 3.0, turn: -0.5, open: 0.38, size: 1, color: 0x2f5040 },
  { ring: 1, a: 320, y: 2.78, turn: 1, open: 0.55, size: 0.95, color: 0x2b4058 },
  { ring: 1, a: 80, y: 3.5, turn: 0.1, open: 0.45, size: 1.05, color: 0x9a7438 },
  { ring: 2, a: 175, y: 2.95, turn: 0.8, open: 0.6, size: 0.95, color: 0x5b2a45 },
  { ring: 2, a: 10, y: 3.2, turn: -0.3, open: 0.4, size: 1.1, color: 0x6e4527 },
  { ring: 2, a: 55, y: 2.7, turn: -0.9, open: 0.5, size: 0.95, color: 0x33544f },
  { ring: 2, a: 125, y: 3.85, turn: 0.4, open: 0.42, size: 1.05, color: 0x7f3324 },
  { ring: 2, a: 235, y: 3.95, turn: 0.15, open: 0.55, size: 1, color: 0x27384a },
  { ring: 2, a: 300, y: 4.25, turn: -0.6, open: 0.48, size: 1, color: 0x8a6a35 },
];

/** Books on ropes from the round window, half open. */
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
      drop = H + 0.17 - one.y,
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
    g.position.set(...at(rad(one.a), one.ring ? RINGS[one.ring - 1] : 0, H + 0.17));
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
  chair.position.copy(SEAT).setY(0.04);
  chair.rotation.y = -0.14;
  rug.position.copy(SEAT).setY(0.022);
  lamp.group.position.set(SEAT.x + 0.95, 0.046, SEAT.z + 0.12);
  group.add(
    masonry(coarse),
    joinery(timber, skin, plaster, coarse),
    skylight(coarse),
    nook(glow),
    inscription(coarse),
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
    /** The middle of the reading nook, where its bulbs shine. */
    nook: new THREE.Vector3(...at((LANDING + END) / 2 - 0.1, INNER + 0.3, 1.95)),
    move: hung.move,
  };
}
