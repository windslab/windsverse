import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RADIUS, noise, soft } from './building';

// Everything of timber: the round front door that rolls aside, the door frames and the ceiling.

/** Walnut with its grain running along u; one repeat is 2.6 m long and 1.1 m wide.
 * `figure`: how much the grain wanders, 1 for flames and close to 0 for straight lines. */
export function woodMaps(size: number, figure = 1) {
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
        bend = (noise(u * 2, v * 3, 3, 11, 2) * 1.5 + noise(u * 5, v * 9, 9, 12, 5) * 0.3) * figure,
        ring = 0.5 + 0.5 * Math.sin((v * 13 + bend * 3) * Math.PI * 2),
        line = 0.5 + 0.5 * Math.sin((v * 41 + bend * 9) * Math.PI * 2),
        fibre = noise(u * 7, v * 150, 150, 13, 7),
        pore = noise(u * 26, v * 256, 256, 14, 26),
        cloud = noise(u * 3, v * 4, 4, 15, 3),
        f =
          (0.12 +
            ring ** 2 * 0.17 +
            line * 0.09 +
            fibre * 0.24 +
            0.19 +
            (cloud - 0.5) * 0.38 * figure) *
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

/** The round frame, with the dark track the leaf rolls in. Front at z = 0. `legs`: only an arch,
 * standing on straight legs of that length. */
export function roundFrame(
  inner: number,
  outer: number,
  depth: number,
  wood: THREE.Material,
  legs?: number,
) {
  const half = legs !== undefined;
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
  const g = half
    ? new THREE.LatheGeometry(profile, 96, Math.PI / 2, Math.PI)
    : new THREE.LatheGeometry(profile, 128);
  g.rotateX(Math.PI / 2);
  if (half) {
    // The first and last segment of the turning become the legs.
    const at = g.attributes.position,
      rows = 97,
      n = profile.length;
    for (let i = 0; i < rows; i++) {
      const a = THREE.MathUtils.clamp((i - 1) / (rows - 3), 0, 1) * Math.PI,
        lift = i && i < rows - 1 ? legs : 0;
      for (let k = 0; k < n; k++)
        at.setXYZ(
          i * n + k,
          Math.cos(a) * profile[k].x,
          Math.sin(a) * profile[k].x + lift,
          profile[k].y,
        );
    }
    g.computeVertexNormals();
  }
  const middle = (inner + outer) / 2;
  // Six curved pieces, joined; the grain follows each of them.
  const count = g.attributes.position.count,
    uv = g.attributes.uv,
    p = g.attributes.position;
  for (let i = 0; i < count; i++) {
    const around = uv.getX(i) * Math.PI * 2 * middle;
    if (half) {
      const y = p.getY(i),
        x = p.getX(i),
        up = y - legs;
      if (up <= 0.001) uv.setXY(i, y + (x > 0 ? 0 : 4.1), Math.abs(x) + p.getZ(i));
      else
        uv.setXY(
          i,
          legs + Math.atan2(up, Math.abs(x)) * middle + (x > 0 ? 0 : 4.1),
          Math.hypot(x, up) + p.getZ(i),
        );
    } else uv.setXY(i, around, Math.hypot(p.getX(i), p.getY(i)) + p.getZ(i));
  }
  const ring = new THREE.Mesh(g, wood);
  ring.castShadow = ring.receiveShadow = true;
  group.add(ring);
  if (half) return group;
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
    steps = 14,
    into = 0.05,
    proud = 0.055,
    outline = (off: number, back: boolean) => {
      const x = w / 2 + off,
        y = h + off,
        r = RADIUS + off,
        points: THREE.Vector2[] = [new THREE.Vector2(-x, -0.1)];
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI - (i / steps) * (Math.PI / 2);
        points.push(new THREE.Vector2(-x + r + Math.cos(a) * r, y - r + Math.sin(a) * r));
      }
      for (let i = 0; i <= steps; i++) {
        const a = Math.PI / 2 - (i / steps) * (Math.PI / 2);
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
 * A plain plank along the walls, from end to end. Each run follows the foot of a wall in plan
 * (x, z), with the hall on its right-hand side.
 */
export function moulding(
  runs: THREE.Vector2[][],
  bottom: number,
  height: number,
  wood: THREE.Material,
) {
  const group = new THREE.Group(),
    deep = 0.055,
    ease = 0.014,
    // Offset from the wall and height, with the two free edges eased.
    outline = [
      [0, 0],
      [deep - ease, 0],
      [deep, ease],
      [deep, height - ease],
      [deep - ease, height],
      [0, height],
    ];
  for (const run of runs) {
    const at: number[] = [],
      uv: number[] = [],
      index: number[] = [],
      n = outline.length;
    let along = 0;
    run.forEach((p, i) => {
      const before = run[Math.max(0, i - 1)],
        after = run[Math.min(run.length - 1, i + 1)],
        d = after.clone().sub(before).normalize();
      if (i) along += p.distanceTo(before);
      for (const [off, y] of outline) {
        at.push(p.x - d.y * off, bottom + y, p.y + d.x * off);
        uv.push(along, y + off);
      }
    });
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
    group.add(new THREE.Mesh(toCreasedNormals(g, 0.5), wood));
  }
  return group;
}
