import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';

// The place to stay in the library: an armchair, a plain old floor lamp beside it and a
// round carpet below.

const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/** Cloth laid on from the nearest side, so that its weave is the same size everywhere. */
export function weave(g: THREE.BufferGeometry) {
  const one = g.index ? g.toNonIndexed() : g,
    p = one.attributes.position,
    uv = new Float32Array(p.count * 2),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    const [x, y, z] = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)];
    for (let k = i; k < i + 3; k++) {
      const [u, v] =
        x > y && x > z
          ? [p.getZ(k), p.getY(k)]
          : y > z
            ? [p.getX(k), p.getZ(k)]
            : [p.getX(k), p.getY(k)];
      uv.set([u / 0.16, v / 0.16], k * 2);
    }
  }
  one.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return one;
}

let threads: THREE.Texture | undefined;
/** Woollen cloth; `weave` its geometry first. */
export function wool(color: number) {
  if (!threads) {
    threads = charcoal();
    threads.wrapS = threads.wrapT = THREE.RepeatWrapping;
  }
  // The threads are grey, so the colour has to be stronger than it should look.
  return new THREE.MeshStandardMaterial({
    map: threads,
    color: new THREE.Color(color).multiplyScalar(2.1),
    roughness: 0.96,
  });
}

/** A square cushion, 44 cm wide, standing on nothing: its middle is the origin. */
export function pillow() {
  const g = new THREE.BoxGeometry(2, 2, 2, 18, 18, 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      full = ((1 - x * x) * (1 - y * y)) ** 0.42,
      // Pulled in along the sides, so that the corners stand out.
      in1 = 1 - 0.09 * (1 - y * y),
      in2 = 1 - 0.09 * (1 - x * x);
    p.setXYZ(i, x * 0.22 * in1, y * 0.22 * in2, p.getZ(i) * (0.006 + full * 0.075));
  }
  g.computeVertexNormals();
  return weave(g);
}

/** Charcoal wool, light and dark threads crossing. */
const charcoal = () =>
  paint(256, 256, (x) => {
    const random = dice(64);
    x.fillStyle = '#7d8088';
    x.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 256; j += 2)
      for (let i = 0; i < 256; i += 2) {
        const v = random() * 0.38 + ((i + j) % 4 ? 0 : 0.14);
        x.fillStyle = random() > 0.42 ? `rgba(18,19,24,${v})` : `rgba(226,228,236,${v * 0.7})`;
        x.fillRect(i, j, random() > 0.6 ? 4 : 2, 2);
      }
  });

/** The same on the other side; its triangles are turned round again. */
function mirrored(g: THREE.BufferGeometry) {
  const one = g.clone(),
    order = one.index!;
  for (const name of ['position', 'normal']) {
    const a = one.attributes[name];
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  for (let i = 0; i < order.count; i += 3) {
    const a = order.getX(i);
    order.setX(i, order.getX(i + 1));
    order.setX(i + 1, a);
  }
  return one;
}

/** Where the back is hinged to the seat, and how far it leans. */
const HIP = { y: 0.47, z: -0.22 },
  LEAN = 0.15;

/** How far a point lies outside a closed outline; negative within. */
function outside(px: number, py: number, line: THREE.Vector2[]) {
  let d = 1e9,
    within = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const a = line[i],
      b = line[j],
      ex = b.x - a.x,
      ey = b.y - a.y,
      wx = px - a.x,
      wy = py - a.y,
      t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    if (a.y > py !== b.y > py && px < (ex * (py - a.y)) / ey + a.x) within = !within;
  }
  return Math.sqrt(d) * (within ? -1 : 1);
}

/**
 * One side of the chair. `arm` is drawn from the front, `wing` from the side; where they meet, one
 * melts into the other. The surface is found on a grid (surface nets).
 */
function flank(arm: THREE.Shape, wing: THREE.Shape) {
  const cell = 0.0115,
    lo = [0.25, 0.14, -0.46],
    n = [27, 95, 78],
    armLine = arm.getSpacedPoints(44),
    wingLine = wing.getSpacedPoints(40),
    c = Math.cos(LEAN),
    s = Math.sin(LEAN),
    front = new Float32Array(n[0] * n[1]),
    profile = new Float32Array(n[1] * n[2]),
    ahead = new Float32Array(n[1] * n[2]);
  for (let j = 0; j < n[1]; j++) {
    const y = lo[1] + j * cell;
    for (let i = 0; i < n[0]; i++) front[j * n[0] + i] = outside(lo[0] + i * cell, y, armLine);
    for (let k = 0; k < n[2]; k++) {
      // Into the frame of the leaning back.
      const v = y - HIP.y,
        w = lo[2] + k * cell - HIP.z,
        up = v * c - w * s,
        fore = v * s + w * c;
      profile[j * n[2] + k] = outside(fore, up, wingLine);
      ahead[j * n[2] + k] = fore;
    }
  }
  /** A flat shape given some thickness, with rounded edges. */
  const thick = (flat: number, through: number, r: number) => {
    const a = flat + r,
      b = through + r;
    return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r;
  };
  const field = new Float32Array(n[0] * n[1] * n[2]),
    id = (i: number, j: number, k: number) => (k * n[1] + j) * n[0] + i;
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) {
        const x = lo[0] + i * cell,
          z = lo[2] + k * cell,
          a = thick(front[j * n[0] + i], Math.abs(z - 0.01) - 0.38, 0.02),
          // The wing opens a little towards the front.
          b = thick(
            profile[j * n[2] + k],
            Math.abs(x - 0.357 - ahead[j * n[2] + k] * 0.16) - 0.054,
            0.05,
          ),
          // Only at the back, where they meet, do they melt together.
          soft = 0.085,
          h = Math.max(soft - Math.abs(a - b), 0) / soft;
        field[id(i, j, k)] = Math.min(a, b) - (h * h * h * soft) / 6;
      }
  const at: number[] = [],
    normal: number[] = [],
    index: number[] = [],
    where = new Int32Array(field.length).fill(-1),
    corner = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => [b & 1, (b >> 1) & 1, b >> 2]),
    near = corner.map(([a, b, d]) => id(a, b, d));
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const base = id(i, j, k),
          within = field[base] < 0;
        if (near.every((d) => field[base + d] < 0 === within)) continue;
        const v = near.map((d) => field[base + d]);
        let count = 0;
        const p = [0, 0, 0];
        for (let a = 0; a < 8; a++)
          for (const bit of [1, 2, 4]) {
            const b = a | bit;
            if (b === a || v[a] < 0 === v[b] < 0) continue;
            const t = v[a] / (v[a] - v[b]);
            for (let e = 0; e < 3; e++) p[e] += corner[a][e] + (corner[b][e] - corner[a][e]) * t;
            count++;
          }
        if (!count) continue;
        where[id(i, j, k)] = at.length / 3;
        at.push(
          lo[0] + (i + p[0] / count) * cell,
          lo[1] + (j + p[1] / count) * cell,
          lo[2] + (k + p[2] / count) * cell,
        );
        const g = [0, 0, 0];
        v.forEach((d, b) => corner[b].forEach((one, e) => (g[e] += one ? d : -d)));
        const long = Math.hypot(...g) || 1;
        normal.push(g[0] / long, g[1] / long, g[2] / long);
      }
  const step = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++)
        for (let e = 0; e < 3; e++) {
          const inside = field[id(i, j, k)] < 0,
            [x, y, z] = step[e];
          if (inside === field[id(i + x, j + y, k + z)] < 0) continue;
          const u = step[(e + 1) % 3],
            w = step[(e + 2) % 3],
            q = [
              where[id(i, j, k)],
              where[id(i - u[0], j - u[1], k - u[2])],
              where[id(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2])],
              where[id(i - w[0], j - w[1], k - w[2])],
            ];
          if (!inside) q.reverse();
          index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  g.setIndex(index);
  return g;
}

/**
 * A wing chair: a buttoned back between two wings, rolled arms, a loose piped cushion and turned
 * black legs. Faces +z.
 */
export function armchair() {
  const group = new THREE.Group(),
    map = charcoal(),
    cloth = new THREE.MeshStandardMaterial({ map, color: 0xb4bccb, roughness: 0.96 }),
    piping = new THREE.MeshStandardMaterial({ map, color: 0x747b88, roughness: 0.96 }),
    black = new THREE.MeshStandardMaterial({ color: 0x14130f, roughness: 0.35 }),
    low: THREE.BufferGeometry[] = [],
    high: THREE.BufferGeometry[] = [],
    cord: THREE.BufferGeometry[] = [];
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 1);
  const pipe = (points: THREE.Vector3[], closed: boolean, r = 0.0055) =>
      weave(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points, closed, 'centripetal'),
          points.length * 4,
          r,
          7,
          closed,
        ),
      ),
    body = (shape: THREE.Shape, deep: number, round: number) =>
      new THREE.ExtrudeGeometry(shape, {
        depth: deep - round * 2,
        bevelThickness: round,
        bevelSize: round,
        bevelOffset: -round,
        bevelSegments: 5,
        curveSegments: 20,
      }).translate(0, 0, round);

  // The frame under the seat, with a seam along its front.
  low.push(weave(new RoundedBoxGeometry(0.62, 0.2, 0.72, 4, 0.025).translate(0, 0.27, 0)));
  for (const y of [0.3, 0.19])
    cord.push(
      pipe(
        [-0.29, 0, 0.29].map((x) => new THREE.Vector3(x, y, 0.362)),
        false,
      ),
    );

  // Arms: a slim side that rolls outwards at the top. The front shows the roll, edged with cord.
  const arm = new THREE.Shape();
  arm.moveTo(0.285, 0.17);
  arm.lineTo(0.415, 0.17);
  arm.bezierCurveTo(0.425, 0.3, 0.4, 0.38, 0.425, 0.44);
  arm.bezierCurveTo(0.5, 0.45, 0.515, 0.55, 0.455, 0.605);
  arm.bezierCurveTo(0.4, 0.65, 0.29, 0.64, 0.285, 0.53);
  arm.closePath();
  const edge = arm.getSpacedPoints(46).map((p) => new THREE.Vector3(p.x, p.y, 0.384));
  edge.pop();
  for (const side of [-1, 1])
    cord.push(
      pipe(
        edge.map((p) => new THREE.Vector3(p.x * side, p.y, p.z)),
        true,
      ),
    );

  // The cushion: full in the middle, with a cord around both edges.
  const seat = new RoundedBoxGeometry(0.57, 0.15, 0.66, 12, 0.035),
    q = seat.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i) / 0.285,
      z = q.getZ(i) / 0.33,
      full = (1 - x * x) * (1 - z * z);
    q.setY(i, q.getY(i) + (q.getY(i) > 0 ? 0.034 : -0.004) * full);
    q.setZ(i, q.getZ(i) + (z > 0.8 ? 0.014 * (1 - x * x) : 0));
  }
  seat.computeVertexNormals();
  low.push(weave(seat.translate(0, 0.445, 0.055)));
  for (const y of [0.51, 0.382]) {
    const loop: THREE.Vector3[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2,
        square = (v: number) => Math.sign(v) * Math.abs(v) ** 0.16,
        x = square(Math.cos(a)),
        z = square(Math.sin(a));
      loop.push(
        new THREE.Vector3(x * 0.281, y, 0.055 + z * 0.327 + (z > 0.8 ? 0.014 * (1 - x * x) : 0)),
      );
    }
    cord.push(pipe(loop, true));
  }

  // The back, measured from the seat up; it leans as one piece with the wings.
  const wide = 0.3,
    tall = 0.68,
    crown = (x: number) => tall - 0.03 * (x / wide) ** 2,
    back = new THREE.Shape();
  back.moveTo(-wide, -0.28);
  back.lineTo(wide, -0.28);
  back.lineTo(wide, crown(wide) - 0.03);
  back.quadraticCurveTo(wide, crown(wide), wide - 0.04, crown(wide - 0.04));
  back.quadraticCurveTo(0, tall + 0.03, -wide + 0.04, crown(wide - 0.04));
  back.quadraticCurveTo(-wide, crown(wide), -wide, crown(wide) - 0.03);
  back.closePath();
  high.push(weave(toCreasedNormals(body(back, 0.15, 0.045).translate(0, 0, -0.13), 0.9)));
  // Buttons in a lattice of diamonds pull the padding in, with soft folds from one to the next.
  const A = 0.142,
    B = 0.118,
    buttons: [number, number][] = [];
  for (let j = 0; j < 5; j++)
    for (let i = -2; i <= 2; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * A;
      if (Math.abs(x) < 0.23) buttons.push([x, 0.13 + j * B]);
    }
  const pad = new THREE.PlaneGeometry(wide * 2 - 0.02, 0.7, 90, 104).translate(0, 0.33, 0),
    v = pad.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = Math.min(v.getY(i), crown(x) - 0.004),
      s = x / A,
      t = (y - 0.13) / (B * 2),
      fold = Math.abs(Math.sin(Math.PI * (s + t)) * Math.sin(Math.PI * (s - t)));
    let near = 1;
    for (const [bx, by] of buttons) near = Math.min(near, Math.hypot(x - bx, y - by));
    const within =
        THREE.MathUtils.smoothstep(y, 0.02, 0.13) *
        THREE.MathUtils.smoothstep(crown(x) - y, 0.02, 0.1) *
        THREE.MathUtils.smoothstep(wide - Math.abs(x), 0.01, 0.07),
      rim =
        Math.min(1, (wide - Math.abs(x)) / 0.05) ** 0.5 * Math.min(1, (crown(x) - y) / 0.06) ** 0.5,
      full = 0.052 * (Number.isNaN(rim) ? 0 : rim),
      dent = 0.026 * Math.exp(-((near / 0.032) ** 2)) + 0.014 * (1 - fold ** 0.45);
    v.setXYZ(i, x, y, 0.004 + full - dent * within);
  }
  pad.computeVertexNormals();
  high.push(weave(pad));
  for (const [x, y] of buttons)
    high.push(
      weave(new THREE.SphereGeometry(0.0125, 16, 10).scale(1, 1, 0.5).translate(x, y, 0.027)),
    );
  // Wings: narrow above the arm, full at the height of the head.
  const wing = new THREE.Shape();
  wing.moveTo(-0.13, -0.05);
  wing.lineTo(0.12, -0.05);
  wing.bezierCurveTo(0.1, 0.12, 0.15, 0.24, 0.215, 0.37);
  wing.bezierCurveTo(0.275, 0.5, 0.25, 0.66, 0.13, 0.7);
  wing.bezierCurveTo(0.04, 0.72, -0.04, 0.7, -0.13, 0.66);
  wing.closePath();
  // Arm and wing are upholstered as one: a single skin that flows from the roll into the wing.
  const right = flank(arm, wing);
  low.push(weave(right), weave(mirrored(right)));

  const add = (parts: THREE.BufferGeometry[], m: THREE.Material) => {
    const one = new THREE.Mesh(mergeGeometries(parts), m);
    one.castShadow = one.receiveShadow = true;
    return one;
  };
  const upper = add(high, cloth);
  upper.position.set(0, HIP.y, HIP.z);
  upper.rotation.x = -LEAN;
  group.add(add(low, cloth), add(cord, piping), upper);
  const leg = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.019, 0],
      [0.021, 0.035],
      [0.016, 0.05],
      [0.03, 0.062],
      [0.036, 0.08],
      [0.03, 0.098],
      [0.018, 0.108],
      [0.03, 0.12],
      [0.038, 0.135],
      [0.038, 0.18],
      [0, 0.18],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    28,
  );
  for (const x of [-0.33, 0.33])
    for (const z of [-0.31, 0.32]) {
      const one = new THREE.Mesh(leg, black);
      one.position.set(x, 0, z);
      one.castShadow = true;
      group.add(one);
    }
  return group;
}

/** A thick white woollen rug, tufted in rings. */
export function roundCarpet(r: number) {
  const size = 1024,
    map = paint(size, size, (x) => {
      const random = dice(15);
      x.fillStyle = '#d6d1c6';
      x.fillRect(0, 0, size, size);
      for (let i = 0; i < 52000; i++) {
        const d = Math.sqrt(random()) * size * 0.5,
          a = random() * 7,
          ring = 0.5 + 0.5 * Math.cos((d / size) * Math.PI * 2 * 34);
        x.fillStyle =
          random() < 0.35 + ring * 0.4
            ? `rgba(255,253,246,${0.25 + random() * 0.4})`
            : `rgba(128,116,98,${0.1 + random() * 0.24})`;
        x.beginPath();
        x.ellipse(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, 5.5, 2.2, a + 1.57, 0, 7);
        x.fill();
      }
    }),
    m = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [r, 0],
          [r + 0.012, 0.008],
          [r, 0.02],
          [r - 0.03, 0.025],
          [0, 0.025],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        96,
      ),
      new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, roughness: 1 }),
    ),
    p = m.geometry.attributes.position,
    uv = m.geometry.attributes.uv;
  for (let i = 0; i < p.count; i++)
    uv.setXY(i, p.getX(i) / r / 2.06 + 0.5, p.getZ(i) / r / 2.06 + 0.5);
  m.receiveShadow = true;
  return m;
}

/** An old reading lamp without frills: a slim brass pole and a plain linen shade. */
export function floorLamp(glow: THREE.Texture) {
  const group = new THREE.Group(),
    brass = new THREE.MeshStandardMaterial({ color: 0x8a6a3c, roughness: 0.38, metalness: 0.85 }),
    put = (g: THREE.BufferGeometry, m: THREE.Material, y: number, x = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, 0);
      group.add(one);
      return one;
    };
  put(new THREE.CylinderGeometry(0.15, 0.155, 0.018, 48), brass, 0.009).castShadow = true;
  put(new THREE.CylinderGeometry(0.014, 0.02, 0.05, 20), brass, 0.04);
  put(new THREE.CylinderGeometry(0.0095, 0.0095, 1.5, 14), brass, 0.77).castShadow = true;
  put(new THREE.CylinderGeometry(0.015, 0.015, 0.035, 16), brass, 0.92);
  put(new THREE.SphereGeometry(0.014, 16, 12), brass, 1.6);
  // Linen, lit from within: brightest around the bulb, with its weave showing.
  const linen = paint(256, 128, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#b98a52');
    g.addColorStop(0.55, '#f5c684');
    g.addColorStop(1, '#c08c50');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 128);
    const random = dice(8);
    for (let i = 0; i < 2600; i++) {
      x.fillStyle = random() > 0.5 ? 'rgba(90,45,10,.09)' : 'rgba(255,240,205,.1)';
      if (i % 2) x.fillRect(random() * 256, random() * 128, 1, 6 + random() * 12);
      else x.fillRect(random() * 256, random() * 128, 6 + random() * 14, 1);
    }
  });
  put(
    new THREE.CylinderGeometry(0.12, 0.2, 0.27, 56, 1, true),
    new THREE.MeshBasicMaterial({ map: linen, side: THREE.DoubleSide }),
    1.44,
  );
  for (const [r, y] of [
    [0.2, 1.305],
    [0.12, 1.575],
  ])
    put(new THREE.TorusGeometry(r, 0.0035, 8, 56).rotateX(Math.PI / 2), brass, y);
  // The little chain that switches it on.
  put(new THREE.CylinderGeometry(0.0018, 0.0018, 0.15, 6), brass, 1.25, 0.05);
  put(new THREE.SphereGeometry(0.008, 12, 8), brass, 1.172, 0.05);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: 0xffb066,
      opacity: 0.28,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.scale.setScalar(1.5);
  halo.position.y = 1.42;
  group.add(halo);
  return { group, brass, bulb: 1.4 };
}
