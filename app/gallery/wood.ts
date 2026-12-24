import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RADIUS, noise, soft } from './building';

// Everything of timber: the round front door that rolls aside, the door frames and the ceiling.

/** Walnut with its grain running along u; one repeat is 2.6 m long and 1.1 m wide. */
export function woodMaps(size: number) {
  const make = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      return [c, c.getContext('2d')!] as const;
    },
    [tone, t] = make(),
    [bump, b] = make(),
    color = t.createImageData(size, size),
    normal = b.createImageData(size, size),
    height = new Float32Array(size * size),
    dark = [70, 37, 22],
    light = [176, 112, 70];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        // Growth rings, bent by slow waves along the board into flames and long lines.
        bend = noise(u * 2, v * 3, 3, 11, 2) * 1.5 + noise(u * 5, v * 9, 9, 12, 5) * 0.3,
        ring = 0.5 + 0.5 * Math.sin((v * 13 + bend * 3) * Math.PI * 2),
        line = 0.5 + 0.5 * Math.sin((v * 41 + bend * 9) * Math.PI * 2),
        fibre = noise(u * 7, v * 150, 150, 13, 7),
        pore = noise(u * 26, v * 256, 256, 14, 26),
        cloud = noise(u * 3, v * 4, 4, 15, 3),
        f =
          (0.12 + ring ** 2 * 0.17 + line * 0.09 + fibre * 0.24 + cloud * 0.38) *
          (pore < 0.14 ? 0.72 : 1),
        i = y * size + x;
      height[i] = f;
      color.data.set([0, 1, 2].map((k) => dark[k] + (light[k] - dark[k]) * f).concat(255), i * 4);
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        up = height[((y + size - 1) % size) * size + x],
        down = height[((y + 1) % size) * size + x];
      normal.data.set([128, 128 + (down - up) * 60, 250, 255], i * 4);
    }
  t.putImageData(color, 0, 0);
  b.putImageData(normal, 0, 0);
  const map = new THREE.CanvasTexture(tone),
    normalMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const one of [map, normalMap]) {
    one.wrapS = one.wrapT = THREE.RepeatWrapping;
    one.repeat.set(1 / 2.6, 1 / 1.1);
    one.anisotropy = 8;
  }
  return { map, normalMap };
}

/** Lays the grain: `along` and `across` give a point's place on its board, in metres. */
function grain<G extends THREE.BufferGeometry>(
  g: G,
  place: (x: number, y: number, z: number) => [number, number],
) {
  const p = g.attributes.position,
    uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set(place(p.getX(i), p.getY(i), p.getZ(i)), i * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** The round leaf, made of upright planks of uneven width. Its centre is the origin. */
export function roundDoor(r: number, wood: THREE.MeshStandardMaterial) {
  const door = new THREE.Group(),
    cuts = [-1, -0.69, -0.36, -0.1, 0.3, 0.62, 1].map((v) => v * r),
    thick = 0.12;
  cuts.slice(0, -1).forEach((from, i) => {
    const to = cuts[i + 1],
      s = new THREE.Shape(),
      steps = 16,
      edge = (x: number) => Math.sqrt(Math.max(0, r * r - x * x));
    for (let k = 0; k <= steps; k++) {
      // Finer steps where the circle is steep.
      const a = Math.acos(from / r) + ((Math.acos(to / r) - Math.acos(from / r)) * k) / steps,
        x = Math.cos(a) * r;
      if (k) s.lineTo(x, edge(x));
      else s.moveTo(x, edge(x));
    }
    for (let k = steps; k >= 0; k--) {
      const a = Math.acos(from / r) + ((Math.acos(to / r) - Math.acos(from / r)) * k) / steps,
        x = Math.cos(a) * r;
      if (edge(x) > 0.001) s.lineTo(x, -edge(x));
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: thick - 0.02,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.009,
      bevelOffset: -0.009,
      bevelSegments: 3,
    });
    g.translate(0, 0, -thick / 2 + 0.01);
    const m = wood.clone();
    m.color.setScalar([1, 0.84, 1.08, 0.92, 1.04, 0.86][i]);
    const plank = new THREE.Mesh(
      toCreasedNormals(
        grain(g, (x, y, z) => [y + i * 1.37, x + z + i * 0.61]),
        0.6,
      ),
      m,
    );
    door.add(plank);
  });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1d1613, roughness: 0.5, metalness: 0.4 });
  door.add(new THREE.Mesh(new THREE.TorusGeometry(r - 0.004, 0.028, 10, 120), iron));
  // The grip: a half-round hollow near the edge, as in the hand-made doors.
  const grip = new THREE.Shape().absarc(0, 0, 0.17, -Math.PI / 2, Math.PI / 2, false).closePath();
  for (const [size, z, color] of [
    [1.16, 0.061, 0x5c3420],
    [1, 0.064, 0x160d08],
  ]) {
    const m = new THREE.Mesh(
      new THREE.ShapeGeometry(grip, 24),
      new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide }),
    );
    m.scale.set(size * 0.95, size * 1.25, 1);
    m.position.set(-r + 0.2, 0, z);
    door.add(m);
    // The same on the inside.
    const back = m.clone();
    back.position.z = -z;
    door.add(back);
  }
  return door;
}

/** The thick round frame, with the dark track the leaf rolls in. Front at z = 0. */
export function roundFrame(inner: number, outer: number, depth: number, wood: THREE.Material) {
  const group = new THREE.Group(),
    b = 0.06,
    profile: THREE.Vector2[] = [],
    corner = (x: number, y: number, from: number) => {
      for (let i = 0; i <= 5; i++) {
        const a = from + (i / 5) * (Math.PI / 2);
        profile.push(new THREE.Vector2(x + Math.cos(a) * b, y + Math.sin(a) * b));
      }
    };
  corner(inner + b, -depth + b, Math.PI);
  corner(outer - b, -depth + b, Math.PI * 1.5);
  corner(outer - b, -b, 0);
  corner(inner + b, -b, Math.PI / 2);
  profile.push(profile[0].clone());
  const g = new THREE.LatheGeometry(profile, 128);
  g.rotateX(Math.PI / 2);
  const middle = (inner + outer) / 2;
  // Six curved pieces, joined; the grain follows each of them.
  const count = g.attributes.position.count,
    uv = g.attributes.uv,
    p = g.attributes.position;
  for (let i = 0; i < count; i++) {
    const around = uv.getX(i) * Math.PI * 2 * middle;
    uv.setXY(i, around, Math.hypot(p.getX(i), p.getY(i)) + p.getZ(i));
  }
  const ring = new THREE.Mesh(g, wood);
  ring.receiveShadow = true;
  group.add(ring);
  const dark = new THREE.MeshStandardMaterial({ color: 0x120c09, roughness: 0.8 });
  for (const [z, w] of [
    [-depth * 0.3, 0.012],
    [-depth * 0.62, 0.012],
  ])
    group.add(new THREE.Mesh(new THREE.TorusGeometry(inner, w, 8, 128).translate(0, 0, z), dark));
  return group;
}

/** The frame of an ordinary doorway, lining the opening and standing a little proud of the wall. */
export function doorFrame(w: number, h: number, depth: number, wood: THREE.Material) {
  const lap = 0.15,
    into = 0.05,
    proud = 0.055,
    outline = (off: number, back: boolean) => {
      const x = w / 2 + off,
        y = h + off,
        r = RADIUS + off,
        points: THREE.Vector2[] = [new THREE.Vector2(-x, -0.1)];
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI - (i / 14) * (Math.PI / 2);
        points.push(new THREE.Vector2(-x + r + Math.cos(a) * r, y - r + Math.sin(a) * r));
      }
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI / 2 - (i / 14) * (Math.PI / 2);
        points.push(new THREE.Vector2(x - r + Math.cos(a) * r, y - r + Math.sin(a) * r));
      }
      points.push(new THREE.Vector2(x, -0.1));
      return back ? points.reverse() : points;
    },
    g = new THREE.ExtrudeGeometry(
      new THREE.Shape([...outline(lap, false), ...outline(-into, true)]),
      {
        depth: depth + proud * 2 - 0.04,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelOffset: -0.02,
        bevelSegments: 4,
      },
    );
  g.translate(0, 0, proud - (depth + proud * 2 - 0.02));
  const cy = h - RADIUS,
    cx = w / 2 - RADIUS,
    arc = (RADIUS * Math.PI) / 2;
  grain(g, (x, y, z) => {
    const ax = Math.abs(x),
      side = x < 0 ? 0 : 3.1;
    if (y <= cy) return [y + side, ax + z];
    if (ax <= cx) return [cy + arc + x + 1.3, y + z];
    const angle = Math.atan2(y - cy, ax - cx);
    return [cy + angle * RADIUS + side, w / 2 - RADIUS + Math.hypot(ax - cx, y - cy) + z];
  });
  const m = new THREE.Mesh(toCreasedNormals(g, 0.6), wood);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Boards along the hall, no two quite alike, carried by rounded beams. Underside at y = 0. */
export function ceiling(
  width: number,
  length: number,
  every: number,
  wood: THREE.MeshStandardMaterial,
) {
  const group = new THREE.Group(),
    at: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    normal: number[] = [],
    index: number[] = [],
    rows = 16,
    board = width / rows,
    chance = (n: number) => {
      const v = Math.sin(n * 91.7) * 43758.5453;
      return v - Math.floor(v);
    };
  let n = 0;
  for (let i = 0; i < rows; i++) {
    let z = 0;
    while (z < length) {
      // The first board of each row is cut short, so the joints never line up.
      const long = (z ? 3.6 : 1) + chance(n + 40) * 2.4,
        x0 = -width / 2 + i * board + 0.006,
        x1 = x0 + board - 0.012,
        y = 0.012 + chance(n + 9) * 0.014,
        shade = 0.72 + chance(n + 77) * 0.42,
        k = at.length / 3;
      at.push(x0, y, -z, x1, y, -z, x1, y, -(z + long - 0.008), x0, y, -(z + long - 0.008));
      const u = chance(n) * 9;
      uv.push(u, i * 0.43, u, i * 0.43 + board, u + long, i * 0.43 + board, u + long, i * 0.43);
      for (let c = 0; c < 4; c++) {
        color.push(shade, shade, shade);
        normal.push(0, -1, 0);
      }
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      z += long;
      n++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  const boards = wood.clone();
  boards.vertexColors = true;
  boards.color.setScalar(1.35);
  boards.side = THREE.DoubleSide;
  group.add(new THREE.Mesh(g, boards));
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x070504 }),
  );
  back.position.set(0, 0.04, -length / 2);
  group.add(back);
  const count = Math.floor(length / every),
    beam = grain(soft(width + 0.1, 0.24, 0.17, 0.025), (x, y, z) => [x, y + z]),
    beams = new THREE.InstancedMesh(beam, wood, count),
    m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    m.makeRotationZ((chance(i + 3) - 0.5) * 0.004);
    m.setPosition(0, -0.1, -(i + 0.5) * every);
    beams.setMatrixAt(i, m);
    beams.setColorAt(i, new THREE.Color().setScalar(0.8 + chance(i + 5) * 0.25));
  }
  group.add(beams);
  return group;
}

/**
 * A wooden lattice where wall meets ceiling or floor: two rails with upright slats between them.
 * Each run follows the foot of a wall in plan (x, z), with the hall on its right-hand side.
 */
export function lattice(
  runs: THREE.Vector2[][],
  bottom: number,
  height: number,
  wood: THREE.Material,
  behind: THREE.Material,
) {
  const group = new THREE.Group(),
    rail = 0.075,
    // Offset from the wall and height of a rail's outline, its two free edges eased.
    outline = (y: number, deep: number) => [
      [0, y],
      [deep - 0.014, y],
      [deep, y + 0.014],
      [deep, y + rail - 0.014],
      [deep - 0.014, y + rail],
      [0, y + rail],
    ],
    sweep = (run: THREE.Vector2[], profile: number[][], m: THREE.Material) => {
      const at: number[] = [],
        uv: number[] = [],
        index: number[] = [];
      let along = 0;
      run.forEach((p, i) => {
        const before = run[Math.max(0, i - 1)],
          after = run[Math.min(run.length - 1, i + 1)],
          d = after.clone().sub(before).normalize();
        if (i) along += p.distanceTo(before);
        for (const [off, y] of profile) {
          at.push(p.x - d.y * off, y, p.y + d.x * off);
          uv.push(along, y + off);
        }
      });
      const n = profile.length;
      for (let i = 0; i < run.length - 1; i++)
        for (let k = 0; k < n - 1; k++) {
          const q = i * n + k;
          index.push(q, q + n, q + 1, q + 1, q + n, q + n + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      const creased = toCreasedNormals(g, 0.5);
      group.add(new THREE.Mesh(creased, m));
    },
    places: THREE.Matrix4[] = [],
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    one = new THREE.Vector3(1, 1, 1),
    gap = 0.13;
  for (const run of runs) {
    sweep(run, outline(bottom, 0.075), wood);
    sweep(run, outline(bottom + height - rail, 0.075), wood);
    sweep(
      run,
      [
        [0.006, bottom + rail / 2],
        [0.006, bottom + height - rail / 2],
      ],
      behind,
    );
    let next = gap / 2;
    for (let i = 1; i < run.length; i++) {
      const d = run[i].clone().sub(run[i - 1]),
        long = d.length();
      d.normalize();
      turn.setFromAxisAngle(up, Math.atan2(-d.y, d.x));
      for (; next < long; next += gap) {
        const p = run[i - 1].clone().addScaledVector(d, next);
        places.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(p.x - d.y * 0.03, bottom + height / 2, p.y + d.x * 0.03),
            turn,
            one,
          ),
        );
      }
      next -= long;
    }
  }
  const slats = new THREE.InstancedMesh(
      grain(new THREE.BoxGeometry(0.045, height - rail, 0.05), (x, y, z) => [y, x + z]),
      wood,
      places.length,
    ),
    shade = new THREE.Color();
  places.forEach((m, i) => {
    slats.setMatrixAt(i, m);
    slats.setColorAt(i, shade.setScalar(0.82 + ((i * 0.618) % 1) * 0.3));
  });
  group.add(slats);
  return group;
}
