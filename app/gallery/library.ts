import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Books, Joinery, dice } from './bookcase';
import { Curios, floorPlants, foliage, tinted } from './curios';
import { armchair, floorLamp, pillow, roundCarpet, weave, wool } from './reading-chair';
import { SECTIONS } from './shelves';
import { banner } from './banner';
import { lettering } from './lettering';
import { zodiac } from './zodiac';
import { MOTIFS, stainedGlass, starrySky } from './stained-glass';
import { clayCoat, clayMaps, clayTone } from './yard';

// The library: a round brick tower behind the secret door. A staircase climbs along its wall to a
// gallery, with shelves all the way up and a long bench to read on below. The armchair, the books
// that hang over it and the round window they hang from share the middle of the tower. A screen on
// the middle post finds a book, and every genre has shelves of its own (shelves.ts). The doorway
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
/** From the foot of the stairs to the gallery, and to its end. */
export const WALK = { first: FIRST, landing: LANDING, end: END };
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

/** Under the gallery the shelves of two genres are two bays wide, those in the middle three. */
const BAYS = [2, 3, 2],
  BAY = (END - LANDING) / 7;
/** Where the shelves of every genre begin and end, and whether they are up along the walkway. */
const SPOTS = SECTIONS.map((_, i) => {
  if (i > 2 && i < 9) {
    const from = FIRST + (i - 3) * 3 * TURN;
    return { from, to: from + 3 * TURN, high: true };
  }
  const k = i % 9,
    from = LANDING + BAYS.slice(0, k).reduce((a, b) => a + b, 0) * BAY;
  return { from, to: from + BAYS[k] * BAY, high: i > 2 };
});
const spotAt = (a: number, high: boolean) => {
  const i = SPOTS.findIndex((s) => s.high === high && a >= s.from && a < s.to);
  return i < 0 ? (a < LANDING ? 3 : high ? 11 : 2) : i;
};

/** How far the windows lie back in the wall: room enough to sit in. */
const NICHE = 0.62,
  /** Along the edge of the gallery the floor steps down, to sit on it with one's feet on the ledge. */
  LEDGE = { r: 2.6, drop: 0.42, from: LANDING + 0.1, to: END - 0.02 },
  POST = LANDING + 0.78;
export const SCREEN = { w: 0.19, h: 0.332, y: 1.44 },
  BANNER = { a: rad(-21), w: 1.5, low: 1, high: 6.8, text: 3.64 };

// Each over the middle of a step, from which a ladder leads up to it.
const WINDOWS = [
  { k: 3, y: 2.47 },
  { k: 8, y: 3.33 },
  { k: 13, y: 4.18 },
].map((w) => ({
  k: w.k,
  a: FIRST + (w.k + 0.5) * TURN,
  y: Math.round((w.y - 0.2) / COURSE) * COURSE + 0.2,
  // Wide enough to sit in sideways with one's legs out.
  w: 1.4,
  h: 2.3,
}));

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
      brick = (x: number, y: number, turn: number, long: number, thick: number, back = 0) => {
        const m = frame
          .clone()
          .multiply(new THREE.Matrix4().makeTranslation(x, y, -back))
          .multiply(new THREE.Matrix4().makeRotationZ(turn));
        m.scale(new THREE.Vector3(long - 0.01, thick - 0.012, 0.17 + random() * 0.035));
        put.push(m);
      };
    const sill = one.w / 2 + RIM,
      count = Math.round((sill * 2) / 0.151);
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
      // Ring behind ring, all the way back to the glass.
      for (let back = 0; back < NICHE; back += 0.19) {
        brick(x, y, turn, RIM, thick, back);
        brick(-x, y, Math.PI - turn, RIM, thick, back);
      }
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
  // The mortar is open where the windows are.
  const holes = document.createElement('canvas');
  holes.width = 2048;
  holes.height = 1024;
  const x = holes.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 2048, 1024);
  x.fillStyle = '#000';
  for (const one of WINDOWS) {
    x.beginPath();
    lancet(one.w, one.h, 0.08)
      .getPoints(16)
      .forEach((p) =>
        x.lineTo(((one.a - p.x / R - from) / (to - from)) * 2048, (1 - (one.y + p.y) / H) * 1024),
      );
    x.fill();
  }
  const open = mortar.clone();
  open.alphaMap = new THREE.CanvasTexture(holes);
  open.alphaTest = 0.5;
  const back = new THREE.Mesh(g, open);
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
    w.position.set(...at(one.a, R + NICHE - 0.03, one.y));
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
      new THREE.ExtrudeGeometry(ring, { depth: 0.15 + NICHE, bevelEnabled: false }),
      mortar,
    );
    bed.position.set(...at(one.a, R + 0.02 + NICHE, one.y));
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
  /** The genre it belongs to. */
  spot: number;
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
  /** The books of every genre. */
  const own = SPOTS.map(() => [] as number[]);
  shelves.forEach(({ spot, left, way, out, long, high }, i) => {
    const first = books.count;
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
    for (let n = first; n < books.count; n++) own[spot].push(n);
  });
  return own;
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
    // In front of the bricks, some of which stand out from the wall.
    wedge(a, b, r + deep - 0.075, r + deep - 0.055, y, rows * row, 0.4);
    wedge(a, a - post, r - 0.012, r + deep, y, rows * row + 0.03);
    if (last) wedge(b + post, b, r - 0.012, r + deep, y, rows * row + 0.03);
    for (let j = 0; j <= rows; j++)
      wedge(a, b, r, r + deep, y + j * row, 0.03, j === rows ? 1 : 0.9);
    const long = 2 * r * Math.sin(half) - 0.07;
    for (let j = 0; j < rows; j++) {
      const left = new THREE.Vector3(-out.x * front, y + j * row + 0.03, Z - out.z * front)
        .addScaledVector(way, -long / 2)
        .addScaledVector(out, -0.03);
      shelves.push({
        spot: spotAt(middle, y > BENCH + 0.1),
        left,
        way: way.clone(),
        out: out.clone(),
        long,
        high: row - 0.045,
      });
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
  for (const a of [POST, END - 0.03])
    wedge(a + 0.02, a - 0.02, INNER, INNER + 0.13, 0, UP - 0.22, 0.95);

  // The ledge along the edge of the gallery, one step down.
  const { r: low, drop } = LEDGE,
    deck = UP - drop;
  for (let i = 0; i < 12; i++) {
    const s = (LEDGE.to - LEDGE.from) / 12,
      a = LEDGE.from + i * s,
      b = a + s;
    wedge(a, b, low, INNER + 0.05, deck - 0.045, 0.045, 1.05);
    wedge(a, b, low + 0.02, low + 0.08, deck - 0.2, 0.155, 0.85);
    wedge(a, b, INNER - 0.005, INNER + 0.02, deck, drop - 0.04, 0.8);
    if (i % 2) wedge(a, a + 0.03, low + 0.05, INNER + 0.05, deck - 0.17, 0.13, 0.7);
  }
  for (const a of [LEDGE.from, LEDGE.to - 0.022])
    wedge(a, a + 0.022, low + 0.02, INNER + 0.05, deck - 0.2, 0.155, 0.85);
  // Half a step to get down by.
  wedge(LEDGE.from + 0.07, LEDGE.from + 0.27, INNER - 0.27, INNER, deck, drop / 2, 1);
  // Braces from the posts to the ledge.
  for (const a of [POST, END - 0.03]) {
    const side = 0.035 / INNER;
    boards.solid(
      [
        at(a + side, INNER + 0.02, 1.98),
        at(a - side, INNER + 0.02, 1.98),
        at(a - side, INNER + 0.02, 2.1),
        at(a + side, INNER + 0.02, 2.1),
        at(a + side, low + 0.08, deck - 0.2),
        at(a - side, low + 0.08, deck - 0.2),
        at(a - side, low + 0.2, deck - 0.17),
        at(a + side, low + 0.2, deck - 0.17),
      ],
      0.9,
    );
  }

  /** A straight piece that faces the middle, `off` to its side. */
  const piece = (a: number, off: number, r: number, y: number, w: number, h: number, d: number) => {
    const out = [-Math.cos(a), Math.sin(a)],
      along = [Math.sin(a), Math.cos(a)],
      [x, , z] = at(a, r, 0),
      corner = (s: number, t: number, v: number): [number, number, number] => [
        x + along[0] * (off + (s * w) / 2) + out[0] * ((t * d) / 2),
        v,
        z + along[1] * (off + (s * w) / 2) + out[1] * ((t * d) / 2),
      ],
      ring = (v: number) => [
        corner(-1, 1, v),
        corner(1, 1, v),
        corner(1, -1, v),
        corner(-1, -1, v),
      ];
    boards.solid([...ring(y), ...ring(y + h)], 1.05);
  };
  // A seat in every window, and a ladder up to it from the step below.
  for (const one of WINDOWS) {
    const front = SHELF - 0.05,
      deep = R + NICHE - front,
      foot = (one.k + 1) * RISE;
    piece(one.a, 0, front + deep / 2, one.y - 0.045, one.w + 0.02, 0.052, deep);
    for (const off of [-0.5, 0.5])
      piece(one.a, off, (front + R) / 2 + 0.02, one.y - 0.2, 0.04, 0.155, R - front - 0.08);
    for (const off of [-0.19, 0.19])
      piece(one.a, off, front - 0.045, foot, 0.036, one.y + 0.34 - foot, 0.05);
    for (let y = foot + 0.24; y < one.y - 0.02; y += 0.25)
      piece(one.a, 0, front - 0.045, y, 0.36, 0.03, 0.036);
  }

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
  const own = furnish(shelves, books, curios, random);
  const frame = new THREE.Mesh(boards.build(), wood),
    shelf = books.build(skin);
  frame.castShadow = frame.receiveShadow = true;
  shelf.receiveShadow = true;
  group.add(frame, shelf, curios.build());

  // The railing: one turned white baluster to a step, and a rail one can hold on to.
  const white = new THREE.MeshStandardMaterial({ color: 0xece7dc, roughness: 0.5 }),
    bars: [number, number, number, number][] = [],
    slope = (a: number) => Math.min(UP, Math.max(0, ((a - FIRST) / TURN + 0.5) * RISE)) + 0.92,
    line = INNER + 0.04,
    edge = LEDGE.r + 0.05,
    top = UP + 0.5;
  for (let k = 0; k < STEPS; k++) {
    const a = FIRST + (k + 0.5) * TURN;
    bars.push([a, line, (k + 1) * RISE, slope(a)]);
  }
  for (let i = 1; i < 16; i++)
    bars.push([LEDGE.from + ((LEDGE.to - LEDGE.from) * i) / 16, edge, deck, top]);
  // Across the ends of the ledge, and of the gallery itself.
  for (const a of [LEDGE.from + 0.008, LEDGE.to - 0.008])
    for (const r of [edge + 0.2, edge + 0.4]) bars.push([a, r, deck, top]);
  for (let r = line + 0.2; r < SHELF - 0.1; r += 0.21) bars.push([LEDGE.to, r, UP, UP + 0.92]);
  const bar = new THREE.InstancedMesh(
      new THREE.LatheGeometry(
        [
          [0.027, 0],
          [0.027, 0.09],
          [0.015, 0.105],
          [0.024, 0.13],
          [0.015, 0.155],
          [0.019, 0.2],
          [0.032, 0.31],
          [0.029, 0.4],
          [0.015, 0.55],
          [0.013, 0.61],
          [0.023, 0.64],
          [0.023, 0.665],
          [0.013, 0.69],
          [0.016, 0.77],
          [0.023, 0.82],
          [0.014, 0.855],
          [0.027, 0.88],
          [0.027, 1],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        14,
      ),
      white,
      bars.length,
    ),
    m = new THREE.Matrix4();
  bars.forEach(([a, r, y, high], i) => {
    m.makeScale(1, high - y, 1).setPosition(...at(a, r, y));
    bar.setMatrixAt(i, m);
  });
  const rail = (points: [number, number, number][]) => {
    const curve = new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(...at(...p))),
        false,
        'centripetal',
      ),
      hold = new THREE.TubeGeometry(curve, points.length * 3, 0.052, 14),
      long = curve.getLength(),
      uv = hold.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * long, uv.getY(i) * 0.33);
    hold.setAttribute(
      'color',
      new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1.05), 3),
    );
    const one = new THREE.Mesh(hold, wood);
    one.castShadow = true;
    group.add(one);
  };
  const arc = (from: number, to: number, r: number, y: (a: number) => number) =>
    Array.from({ length: 41 }, (_, i): [number, number, number] => {
      const a = from + ((to - from) * i) / 40;
      return [a, r, y(a)];
    });
  rail(arc(FIRST - 0.01, LEDGE.from, line, slope));
  rail(arc(LEDGE.from, LEDGE.to, edge, () => top));
  for (const a of [LEDGE.from, LEDGE.to])
    rail([
      [a, line, top],
      [a, edge, top],
    ]);
  rail([
    [LEDGE.to, line, UP + 0.92],
    [LEDGE.to, SHELF, UP + 0.92],
  ]);
  const newel = new Joinery(random);
  for (const [a, r, y, high, w] of [
    [FIRST - 0.03, line, 0, 1.12, 0.17],
    [LEDGE.from, line, deck, drop + 1, 0.11],
    [LEDGE.from, edge, deck, drop + 0.58, 0.11],
    [LEDGE.to, edge, deck, drop + 0.58, 0.11],
    [LEDGE.to, line, deck, drop + 1, 0.11],
  ]) {
    const [nx, , nz] = at(a, r, 0);
    newel.box(nx, y, nz, w, high, w);
    newel.box(nx, y, nz, w * 1.3, 0.13, w * 1.3);
    newel.box(nx, y + high, nz, w * 1.35, 0.045, w * 1.35);
  }
  group.add(bar, new THREE.Mesh(newel.build(), wood));
  return { group, shelf, own };
}

/** A cushion bent to the curve of the tower, from one angle to another. */
function bent(from: number, to: number, r: number, deep: number, thick: number, y: number) {
  const g = new RoundedBoxGeometry(1, thick, deep, 5, Math.min(0.04, thick * 0.4)),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, , z] = at((from + to) / 2 - p.getX(i) * 0.985 * (to - from), r - p.getZ(i), 0);
    p.setXYZ(i, x, p.getY(i) + y + thick / 2, z);
  }
  g.computeVertexNormals();
  return weave(g);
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
  for (let k = 0; k < parts; k++)
    seats.push(
      bent(LANDING + k * wide, LANDING + (k + 1) * wide, middle, deep, 0.13, BENCH - 0.097),
    );
  // On the edge of the gallery, to sit with one's feet on the ledge.
  for (let k = 0; k < 6; k++) {
    const from = LEDGE.from + 0.3,
      s = (LEDGE.to - 0.06 - from) / 6;
    seats.push(bent(from + k * s, from + (k + 1) * s, INNER + 0.2, 0.42, 0.075, UP));
  }
  // And in the windows.
  for (const one of WINDOWS) {
    const g = new RoundedBoxGeometry(one.w - 0.08, 0.08, R + NICHE - SHELF - 0.06, 5, 0.03);
    g.rotateY(one.a - Math.PI / 2);
    g.translate(...at(one.a, (R + NICHE + SHELF) / 2 - 0.01, one.y + 0.046));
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
  WINDOWS.forEach((one, i) => {
    const p = new THREE.Mesh(soft, wool([0xe8e0d0, 0xb5714b, 0x7e8794][i])),
      side = i % 2 ? -1 : 1,
      // Against one side of the window.
      a = one.a + (side * (one.w / 2 - 0.12)) / (R + 0.25);
    p.scale.setScalar(0.85);
    p.position.set(...at(a, R + 0.25, one.y + 0.27));
    p.rotation.set(-0.2, one.a - Math.PI / 2 + (side * Math.PI) / 2, 0, 'YXZ');
    group.add(p);
  });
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
    wide = 1.95,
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
  m.position.set(0, 1.22, Z);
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

/** Books on fishing line from the round window, half open. */
function hanging() {
  const group = new THREE.Group(),
    paper = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
    nylon = new THREE.LineBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.32 }),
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
    // Fishing line, hardly to be seen: it parts above the book and holds both ends of its spine.
    const knot = [0, 0.2, 0],
      line = new THREE.BufferGeometry();
    line.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          ...knot,
          ...[0, drop, 0],
          ...knot,
          ...[-long * 0.4, 0.012, 0],
          ...knot,
          ...[long * 0.4, 0.012, 0],
        ],
        3,
      ),
    );
    const book = new THREE.Mesh(mergeGeometries(parts), paper);
    book.castShadow = true;
    const own = new THREE.Group();
    own.add(book, new THREE.LineSegments(line, nylon));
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

/** White paint on wood: the grain still shows through it, a little darker where it is worn. */
function whitewash() {
  const c = document.createElement('canvas'),
    random = dice(311);
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f4f0e6';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const y = random() * 512,
      from = random() * 512,
      long = 90 + random() * 330,
      bend = (random() - 0.5) * 10;
    x.strokeStyle = `rgba(${random() > 0.12 ? '178,166,146' : '122,92,64'},${0.08 + random() * 0.22})`;
    x.lineWidth = 0.6 + random() * 1.6;
    // Once more a whole width to the left, so that the pattern closes.
    for (const left of [from, from - 512]) {
      x.beginPath();
      x.moveTo(left, y);
      x.bezierCurveTo(left + long / 3, y + bend, left + long / 1.5, y - bend, left + long, y);
      x.stroke();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** The mural overhead, and the name of the room in raised letters over the shelves of the gallery. */
function gilding(coarse: boolean) {
  const group = new THREE.Group(),
    from = EYE + 0.36,
    leaf = new THREE.MeshStandardMaterial({
      map: zodiac(from, R, FRONT - Z, coarse ? 1536 : 2048),
      transparent: true,
      depthWrite: false,
      metalness: 0.85,
      roughness: 0.36,
      emissive: 0xffffff,
      emissiveIntensity: 0.3,
    }),
    mural = new THREE.Mesh(new THREE.CircleGeometry(R, 64), leaf);
  leaf.emissiveMap = leaf.map;
  mural.rotation.x = Math.PI / 2;
  mural.position.set(0, H - 0.008, Z);
  const { shapes, wide } = lettering('Winds Library'),
    size = 0.7,
    letters = new THREE.ExtrudeGeometry(shapes, {
      depth: 0.09,
      bevelSize: 0.008,
      bevelThickness: 0.012,
      bevelSegments: 2,
      curveSegments: coarse ? 5 : 9,
    }),
    p = letters.attributes.position;
  // Bent to the wall; from inside the tower one reads towards smaller angles.
  for (let i = 0; i < p.count; i++)
    p.setXYZ(
      i,
      ...at(
        rad(166) - ((p.getX(i) - wide / 2) * size) / R,
        R - 0.02 - p.getZ(i),
        5.58 + p.getY(i) * size,
      ),
    );
  letters.computeVertexNormals();
  const grain = whitewash(),
    // The lamps hardly reach this high: without a glow the paint looks grey. The sides have less
    // of it, which keeps the letters standing out from the wall.
    paint = (glow: number) =>
      new THREE.MeshStandardMaterial({
        map: grain,
        bumpMap: grain,
        bumpScale: 1.6,
        roughness: 0.6,
        emissive: 0xfff6e6,
        emissiveMap: grain,
        emissiveIntensity: glow,
      }),
    name = new THREE.Mesh(letters, [paint(0.42), paint(0.07)]);
  name.castShadow = true;
  group.add(mural, name);
  return { group, leaf };
}

/** The screen on the middle post under the gallery, 15 inches from corner to corner. */
function monitor() {
  const group = new THREE.Group(),
    { w, h } = SCREEN,
    black = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.45 }),
    body = new THREE.Mesh(new RoundedBoxGeometry(w + 0.022, h + 0.03, 0.026, 4, 0.008), black),
    arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.05), black),
    c = document.createElement('canvas');
  c.width = 480;
  c.height = Math.round((480 * h) / w);
  const x = c.getContext('2d')!,
    T = c.height;
  x.fillStyle = '#f3f0e8';
  x.fillRect(0, 0, 480, T);
  x.fillStyle = '#2c5a38';
  x.fillRect(0, 0, 480, 150);
  x.fillStyle = '#f3f0e8';
  x.font = "600 52px 'Hanken Grotesk', sans-serif";
  x.fillText('Cari buku', 36, 96);
  x.fillStyle = '#fff';
  x.fillRect(36, 190, 408, 74);
  x.strokeStyle = '#161714';
  x.lineWidth = 3;
  x.strokeRect(36, 190, 408, 74);
  x.fillStyle = '#6a6a62';
  x.font = "400 28px 'Hanken Grotesk', sans-serif";
  x.fillText('Judul atau penulis', 58, 237);
  x.fillStyle = '#161714';
  x.font = "500 27px 'Hanken Grotesk', sans-serif";
  SECTIONS.slice(0, 9).forEach((one, i) => {
    const y = 320 + i * 58;
    x.fillText(one.name, 36, y);
    x.fillStyle = '#d8d3c6';
    x.fillRect(36, y + 20, 408, 2);
    x.fillStyle = '#161714';
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, color: 0xf2f2f2 }),
  );
  glass.position.z = 0.0135;
  arm.position.z = -0.035;
  group.add(body, arm, glass);
  group.position.set(...at(POST, INNER - 0.06, SCREEN.y));
  group.rotation.y = POST - Math.PI / 2;
  return { group, glass };
}

/** A black enamel sign with the genre over every group of shelves. */
function signs() {
  const c = document.createElement('canvas'),
    w = 512,
    h = 84,
    parts: THREE.BufferGeometry[] = [];
  c.width = w;
  c.height = h * SECTIONS.length;
  const x = c.getContext('2d')!;
  SECTIONS.forEach((one, i) => {
    x.fillStyle = '#161714';
    x.fillRect(0, i * h, w, h);
    x.strokeStyle = '#efe8d8';
    x.lineWidth = 2.5;
    x.strokeRect(7, i * h + 7, w - 14, h - 14);
    x.fillStyle = '#f6f1e4';
    x.textAlign = 'center';
    let size = 40;
    do x.font = `600 ${size--}px 'Hanken Grotesk', sans-serif`;
    while (x.measureText(one.name).width > w - 50);
    x.fillText(one.name, w / 2, i * h + h / 2 + size * 0.36);
    const { from, to, high } = SPOTS[i],
      a = (from + to) / 2,
      stairs = i > 2 && i < 9,
      wide = stairs ? 0.45 : 0.62,
      y = stairs ? tread(a) + ROW * 4 + 0.075 : high ? UP + ROW * 5 + 0.09 : 2.8,
      g = new THREE.BoxGeometry(wide, (wide * h) / w, 0.012),
      uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++)
      uv.setXY(k, uv.getX(k), 1 - (i + 1 - uv.getY(k)) / SECTIONS.length);
    g.rotateY(a - Math.PI / 2).translate(...at(a, SHELF - (high ? 0.005 : 0.04), y));
    parts.push(g);
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({ map, roughness: 0.35 }),
  );
}

/** A point `far` in front of the screen, and one in front of the banner at the height `y`. */
export const screenSpot = (far: number, to: THREE.Vector3) =>
  to.set(...at(POST, INNER - 0.047 - far, SCREEN.y));
export const bannerSpot = (far: number, y: number, to: THREE.Vector3) =>
  to.set(...at(BANNER.a, R - 0.2 - far, y));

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
    lamp = floorLamp(glow),
    built = joinery(timber, skin, plaster, coarse),
    screen = monitor(),
    cloth = banner(BANNER.w, BANNER.low, BANNER.high, coarse),
    gilt = gilding(coarse);
  cloth.group.position.set(...at(BANNER.a, R - 0.2, 0));
  cloth.group.rotation.y = BANNER.a - Math.PI / 2;
  floorPlants().forEach((g, i) => {
    const one = new THREE.Mesh(g, foliage(i === 0));
    // One beside the foot of the stairs, clear of the way up, and one by the wall.
    one.position.set(...at(rad([21, -39][i]), [2.62, 3.75][i], 0.02));
    one.rotation.y = i * 2;
    one.castShadow = one.receiveShadow = true;
    group.add(one);
  });
  chair.position.copy(SEAT).setY(0.04);
  chair.rotation.y = -0.14;
  rug.position.copy(SEAT).setY(0.022);
  lamp.group.position.set(SEAT.x + 0.95, 0.046, SEAT.z + 0.12);
  group.add(
    masonry(coarse),
    built.group,
    signs(),
    screen.group,
    cloth.group,
    gilt.group,
    skylight(coarse),
    nook(glow),
    inscription(coarse),
    hung.group,
    chair,
    rug,
    lamp.group,
  );

  // The book someone looked for comes forward out of its row, with a little light on it.
  const spark = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffd28a,
        opacity: 0,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
    pulled = { i: -1, by: 0, to: 0, home: new THREE.Matrix4(), out: new THREE.Vector3() },
    m = new THREE.Matrix4();
  spark.scale.setScalar(0.8);
  group.add(spark);
  const shift = (by: number) => {
    m.copy(pulled.home);
    m.elements[12] += pulled.out.x * by;
    m.elements[14] += pulled.out.z * by;
    built.shelf.setMatrixAt(pulled.i, m);
    built.shelf.instanceMatrix.needsUpdate = true;
  };
  return {
    group,
    /** Metal that mirrors the lights of the room. */
    metals: [lamp.brass, gilt.leaf],
    /** Where the lamp burns. */
    flame: lamp.group.position.clone().setY(lamp.bulb),
    /** The middle of the reading nook, where its bulbs shine. */
    nook: new THREE.Vector3(...at((LANDING + END) / 2 - 0.1, INNER + 0.3, 1.95)),
    move: hung.move,
    screen: screen.glass,
    cloth: cloth.words,
    spots: SPOTS,
    spotAt,
    /** Where one stands to look at the shelves at the angle `a`, and what one looks at. */
    browse(a: number, high: boolean, eye: THREE.Vector3, to: THREE.Vector3) {
      const gallery = THREE.MathUtils.smoothstep(a, LANDING - 0.05, LANDING + 0.15),
        walk = Math.min(UP, ((a - FIRST) / TURN + 0.5) * RISE),
        y = high ? walk + 1.75 - gallery * 0.3 : 1.62;
      // On the stairs from the middle of the tower, over the railing.
      eye.set(...at(a, high ? 2.4 : 2.42, y));
      to.set(...at(a, SHELF, high ? walk + 0.7 + gallery * 0.12 : y));
    },
    /** The genre that is seen in this direction, or null. */
    seen(from: THREE.Vector3, way: THREE.Vector3) {
      const A = way.x ** 2 + way.z ** 2,
        B = from.x * way.x + (from.z - Z) * way.z,
        C = from.x ** 2 + (from.z - Z) ** 2 - SHELF ** 2,
        t = (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A,
        y = from.y + way.y * t;
      let a = Math.atan2(-(from.z + way.z * t - Z), from.x + way.x * t);
      if (a < -Math.PI / 2) a += Math.PI * 2;
      if (a < FIRST || a > END) return null;
      if (a > LANDING && y > BENCH && y < UP - 0.3) return spotAt(a, false);
      const floor = tread(a);
      return y > floor && y < floor + ROW * (a > LANDING ? 5 : 4) + 0.12 ? spotAt(a, true) : null;
    },
    /** Picks a book of this genre, always the same for the same `key`; gives back its angle and height. */
    find(spot: number, key: string) {
      if (pulled.i >= 0) shift(0);
      const { high } = SPOTS[spot],
        at = new THREE.Vector3(),
        list = built.own[spot].filter((i) => {
          built.shelf.getMatrixAt(i, m);
          at.setFromMatrixPosition(m);
          const a = Math.atan2(-(at.z - Z), at.x),
            y = at.y - (high ? Math.min(UP, tread(a < 0 ? a + Math.PI * 2 : a)) : 0.75);
          return y > (high ? 0.6 : 0.3) && y < 1.1 && m.elements[1] === 0;
        });
      if (!list.length) return null;
      let n = 7;
      for (const c of key) n = (n * 31 + c.charCodeAt(0)) >>> 0;
      pulled.i = list[n % list.length];
      built.shelf.getMatrixAt(pulled.i, pulled.home);
      pulled.out.set(pulled.home.elements[8], 0, pulled.home.elements[10]).normalize();
      pulled.by = 0;
      pulled.to = 0.085;
      at.setFromMatrixPosition(pulled.home);
      spark.position
        .copy(at)
        .addScaledVector(pulled.out, 0.12)
        .setY(at.y + pulled.home.elements[5] * 0.55);
      const a = Math.atan2(-(at.z - Z), at.x);
      return { a: a < 0 ? a + Math.PI * 2 : a, y: at.y + 0.12 };
    },
    /** Puts the book back. */
    forget() {
      pulled.to = 0;
    },
    pull(ease: number) {
      if (pulled.i < 0) return;
      pulled.by += (pulled.to - pulled.by) * ease;
      shift(pulled.by);
      spark.material.opacity = (pulled.by / 0.085) * 0.8;
      if (!pulled.to && pulled.by < 0.001) {
        shift(0);
        spark.material.opacity = 0;
        pulled.i = -1;
      }
    },
  };
}
