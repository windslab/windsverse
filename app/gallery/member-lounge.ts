import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cushion } from './instruments';
import { cloud, picture, rough, SOFA, TABLE } from './member-plan';

// The middle of the Member Room: a deep-buttoned sofa for three in maroon leather, and a table cut from
// one block of marble.

/** The maroon of the sofa, and of the door that leads to it. */
export const MAROON = 0x5c0d16;

type Point = { x: number; z: number; nx: number; nz: number };

export function sofa(coarse: boolean) {
  const group = new THREE.Group(),
    W = 1.94,
    DEEP = 0.94,
    THICK = 0.21,
    r = 0.13;
  group.position.z = SOFA.z;
  const n = coarse ? 256 : 512,
    skin = picture(
      n,
      n,
      (x) => {
        const image = x.createImageData(n, n);
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const edge = Math.min(1, Math.min(i, j, n - i, n - j) / 18),
              u = i / 5.5,
              v = j / 5.5,
              cell =
                Math.abs(cloud(u, v) - 0.5) + Math.abs(cloud(u * 1.9 + 9, v * 1.9) - 0.5) * 0.6,
              k = 128 + (THREE.MathUtils.smoothstep(cell, 0.02, 0.2) - 0.6) * 150 * edge;
            image.data.set([k, k, k, 255], (j * n + i) * 4);
          }
        x.putImageData(image, 0, 0);
      },
      false,
    );
  skin.wrapS = skin.wrapT = THREE.RepeatWrapping;
  skin.repeat.setScalar(1 / 0.17);
  const leather = new THREE.MeshStandardMaterial({
      color: 0x4d0911,
      vertexColors: true,
      bumpMap: skin,
      bumpScale: 0.7,
      roughness: 0.34,
      side: THREE.DoubleSide,
    }),
    brass = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.3, metalness: 0.9 }),
    walnut = new THREE.MeshStandardMaterial({ color: 0x2a1710, roughness: 0.4 });

  // From the front of one arm, round the back, to the front of the other: the inner edge, seen from above.
  const plan: Point[] = [],
    half = W / 2,
    back = THICK + 0.02,
    go = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      nx: number,
      nz: number,
      steps: number,
    ) => {
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        plan.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, nx, nz });
      }
    },
    turn = (cx: number, cz: number, from: number) => {
      const steps = coarse ? 6 : 12;
      for (let i = 0; i < steps; i++) {
        const a = from + (i / steps) * (Math.PI / 2);
        plan.push({
          x: cx + Math.cos(a) * r,
          z: cz + Math.sin(a) * r,
          nx: Math.cos(a),
          nz: Math.sin(a),
        });
      }
    },
    fine = coarse ? 0.6 : 1.25;
  go(-half, DEEP - 0.05, -half, back + r, -1, 0, Math.round(48 * fine));
  turn(-half + r, back + r, Math.PI);
  go(-half + r, back, half - r, back, 0, -1, Math.round(130 * fine));
  turn(half - r, back + r, Math.PI * 1.5);
  go(half, back + r, half, DEEP - 0.05, 1, 0, Math.round(48 * fine));
  plan.push({ x: half, z: DEEP - 0.05, nx: 1, nz: 0 });
  // From the seat up over the rolled edge and down behind: how far out, and how high.
  const rise = new THREE.CatmullRomCurve3(
      [
        [0.01, 0.34],
        [0, 0.46],
        [0.012, 0.6],
        [0.03, 0.7],
        [0.034, 0.775],
        [0.068, 0.832],
        [0.125, SOFA.high],
        [0.185, 0.824],
        [0.21, 0.765],
        [0.186, 0.71],
        [0.158, 0.66],
        [0.156, 0.4],
        [0.156, 0.13],
      ].map(([a, b]) => new THREE.Vector3(a, b, 0)),
      false,
      'centripetal',
    ),
    V = coarse ? 44 : 92,
    line = rise.getSpacedPoints(V),
    slope = line.map((_, i) => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(V, i + 1)];
      return new THREE.Vector2(-(b.y - a.y), b.x - a.x).normalize();
    }),
    tall = rise.getLength() / V;
  let far = 0;
  const lengths = plan.map((p, i) => {
      if (i) far += Math.hypot(p.x - plan[i - 1].x, p.z - plan[i - 1].z);
      return far;
    }),
    // A whole number of buttons fits along it.
    stepU = far / Math.round(far / 0.17),
    stepV = 0.112,
    at: number[] = [],
    uv: number[] = [],
    shade: number[] = [],
    index: number[] = [],
    // Buttons from just above the cushions to the crest of the roll.
    lowest = 0.2,
    highest = 0.2 + stepV * 3;
  const tuft = (u: number, v: number) => {
    const s = (u / stepU + (v - lowest) / stepV) / 2,
      t = (u / stepU - (v - lowest) / stepV) / 2,
      a = Math.abs(Math.sin(Math.PI * s)),
      b = Math.abs(Math.sin(Math.PI * t)),
      near = Math.hypot(a, b),
      inside =
        THREE.MathUtils.smoothstep(v, lowest - 0.1, lowest) *
        (1 - THREE.MathUtils.smoothstep(v, highest, highest + 0.13)),
      // Above the last row the folds run straight up over the roll.
      pleat = Math.abs(
        Math.sin(
          (Math.PI * u) / stepU +
            (Math.PI / 2) * (Math.round((highest - lowest) / stepV) % 2 ? 1 : 0),
        ),
      );
    const puff = Math.min(a, b) ** 0.55 * 0.6 + 0.4 * Math.min(1, near),
      straight = pleat ** 0.4,
      above = THREE.MathUtils.smoothstep(v, highest - 0.01, highest + 0.05),
      fade = 1 - THREE.MathUtils.smoothstep(v, highest + 0.14, highest + 0.3),
      k = THREE.MathUtils.lerp(puff, straight, above);
    return 1 - (1 - k) * Math.max(inside, above * fade);
  };
  plan.forEach((p, i) => {
    for (let j = 0; j <= V; j++) {
      const v = j * tall,
        k = tuft(lengths[i], v),
        soft = 0.002 * (cloud(lengths[i] * 9, v * 9) - 0.5),
        // The leather stands towards whoever sits in it.
        out = line[j].x + slope[j].x * (k - 1) * 0.036 * -1 * -1 + soft,
        y = line[j].y + slope[j].y * (k - 1) * 0.036;
      at.push(p.x + p.nx * out, y, p.z + p.nz * out);
      uv.push(lengths[i], v);
      const dark = 0.42 + 0.58 * Math.min(1, k * 1.05) ** 1.4,
        worn = 0.9 + 0.2 * rough(lengths[i] * 3, v * 3, 2);
      shade.push(dark * worn, dark * worn, dark * worn);
      if (i < plan.length - 1 && j < V) {
        const q = i * (V + 1) + j;
        index.push(q, q + 1, q + V + 1, q + 1, q + V + 2, q + V + 1);
      }
    }
  });
  const hide = new THREE.BufferGeometry();
  hide.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  hide.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hide.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  hide.setIndex(index);
  hide.computeVertexNormals();
  const white = (g: THREE.BufferGeometry, k = 1) => {
      const c = g.index ? g.toNonIndexed() : g,
        p = c.attributes.position,
        m = c.attributes.normal,
        lay = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++)
        lay.set(
          Math.abs(m.getY(i)) > 0.6 ? [p.getX(i), p.getZ(i)] : [p.getX(i) + p.getZ(i), p.getY(i)],
          i * 2,
        );
      c.setAttribute('uv', new THREE.BufferAttribute(lay, 2));
      c.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(k), 3));
      return c;
    },
    covers: THREE.BufferGeometry[] = [hide.toNonIndexed()],
    nails: THREE.Matrix4[] = [],
    buttons: THREE.Matrix4[] = [],
    o = new THREE.Object3D(),
    stud = (x: number, y: number, z: number, list = nails, size = 1, look?: THREE.Vector3) => {
      o.position.set(x, y, z);
      o.scale.setScalar(size);
      o.rotation.set(0, 0, 0);
      if (look) o.lookAt(look.add(o.position));
      o.updateMatrix();
      list.push(o.matrix.clone());
    };
  // Buttons where the folds meet.
  for (let row = 0; row <= 3; row++) {
    const v = lowest + row * stepV,
      j = Math.round(v / tall);
    for (let k = row % 2; k * stepU < far + 0.01; k += 2) {
      const i = lengths.findIndex((l) => l >= k * stepU - 0.004);
      if (i < 2 || i > plan.length - 3) continue;
      const p = plan[i],
        out = line[j].x + 0.031;
      stud(
        p.x + p.nx * out,
        line[j].y,
        p.z + p.nz * out,
        buttons,
        1,
        new THREE.Vector3(-p.nx, 0.12, -p.nz),
      );
    }
  }
  // The fronts of the arms: a scroll of leather with a row of brass nails around it.
  for (const side of [-1, 1]) {
    const edge = line
        .filter((_, j) => j % 2 === 0 || j === V)
        .map(({ x, y }) => new THREE.Vector2(x, y)),
      front = new THREE.Shape([new THREE.Vector2(0.01, 0.13), ...edge]),
      g = new THREE.ExtrudeGeometry(front, {
        depth: 0.022,
        bevelEnabled: true,
        bevelSize: 0.008,
        bevelThickness: 0.012,
        bevelSegments: 3,
      });
    if (side < 0) {
      g.scale(-1, 1, 1);
      const p = g.attributes.position,
        m = g.attributes.normal;
      for (let i = 0; i < p.count; i += 3) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
        p.setXYZ(i + 1, x, y, z);
      }
      p.needsUpdate = m.needsUpdate = true;
      g.computeVertexNormals();
    }
    covers.push(white(g.translate(side * half, 0, DEEP - 0.055), 0.86));
    const path = new THREE.CatmullRomCurve3(rise.getSpacedPoints(40));
    for (const p of path.getSpacedPoints(coarse ? 34 : 56)) {
      const inward = new THREE.Vector2(0.105 - p.x, Math.min(0, 0.74 - p.y)).multiplyScalar(0.16);
      stud(side * (half + p.x + inward.x), p.y + inward.y * 1.3, DEEP - 0.018);
    }
  }
  // Three seats, the rail under them, and the feet.
  const seat = W / 3;
  for (let i = 0; i < 3; i++)
    covers.push(
      white(
        cushion(seat - 0.006, 0.2, DEEP - back + 0.03, 0.05, 0.03).translate(
          (i - 1) * seat,
          0.375,
          (DEEP + back) / 2 + 0.03,
        ),
      ),
    );
  covers.push(
    white(
      new THREE.BoxGeometry(W + 0.02, 0.15, DEEP - back - 0.02).translate(
        0,
        0.205,
        (DEEP + back) / 2 - 0.012,
      ),
      0.8,
    ),
  );
  for (let i = 0; i <= (coarse ? 60 : 96); i++)
    stud((i / (coarse ? 60 : 96) - 0.5) * (W - 0.02), 0.15, DEEP - 0.018);
  const body = new THREE.Mesh(mergeGeometries(covers)!, leather);
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  const nail = new THREE.SphereGeometry(0.0065, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(
      Math.PI / 2,
    ),
    button = new THREE.SphereGeometry(0.0125, 12, 7).scale(1, 1, 0.55);
  for (const [g, m, list] of [
    [nail, brass, nails],
    [button, leather.clone(), buttons],
  ] as const) {
    if (g === button) {
      (m as THREE.MeshStandardMaterial).vertexColors = false;
      (m as THREE.MeshStandardMaterial).bumpMap = null;
      m.color.multiplyScalar(0.75);
    }
    const all = new THREE.InstancedMesh(g, m, list.length);
    list.forEach((one, i) => all.setMatrixAt(i, one));
    group.add(all);
  }
  const foot = new THREE.LatheGeometry(
    [
      [0.018, 0],
      [0.026, 0.02],
      [0.022, 0.035],
      [0.043, 0.065],
      [0.047, 0.09],
      [0.034, 0.115],
      [0.044, 0.135],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    18,
  );
  for (const [x, z] of [
    [-half - 0.09, DEEP - 0.1],
    [half + 0.09, DEEP - 0.1],
    [-half - 0.08, 0.11],
    [half + 0.08, 0.11],
  ]) {
    const m = new THREE.Mesh(foot, walnut);
    m.position.set(x, 0, z);
    m.castShadow = true;
    group.add(m);
  }
  return {
    group,
    shiny: [
      [leather, 0.5],
      [brass, 0.9],
      [walnut, 0.3],
    ] as [THREE.MeshStandardMaterial, number][],
  };
}

/** Marble drawn as it grows: cloudy ground and veins that split and fade. One picture is 2.4 m wide. */
export function marbleOf(size: number, ground: number[], deep: number[], vein: number[], gold = 0) {
  const map = picture(size, size, (x) => {
    const image = x.createImageData(size, size);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const u = (i / size) * 3,
          v = (j / size) * 3,
          wu = u + (rough(u * 1.1, v * 1.1, 4) - 0.5) * 1.7,
          wv = v + (rough(u * 1.1 + 40, v * 1.1, 4) - 0.5) * 1.7,
          ridge = (a: number, b: number, sharp: number) =>
            Math.max(0, 1 - Math.abs(rough(a, b, 3) - 0.5) * sharp),
          big =
            ridge(wu * 0.75 + 3, wv * 1.15, 34) ** 1.6 *
            THREE.MathUtils.smoothstep(rough(u + 9, v, 2), 0.32, 0.62),
          small = ridge(wu * 2.1, wv * 2.6 + 8, 40) ** 2 * 0.45 * cloud(u * 2, v * 2 + 7),
          tone = rough(wu * 0.8 + 20, wv * 0.8, 4),
          line = Math.min(1, big + small),
          warm = gold * THREE.MathUtils.smoothstep(cloud(u * 1.3 + 5, v * 1.3), 0.45, 0.75);
        image.data.set(
          [0, 1, 2]
            .map((k) => {
              const base =
                ground[k] + (deep[k] - ground[k]) * THREE.MathUtils.smoothstep(tone, 0.3, 0.75);
              return base + (vein[k] + ([70, 34, -34][k] ?? 0) * warm - base) * line;
            })
            .concat(255),
          (j * size + i) * 4,
        );
      }
    x.putImageData(image, 0, 0);
  });
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.repeat.setScalar(1 / 2.4);
  return map;
}

/** One block: the foot, the waist and the top flow into each other without a joint. */
export function marbleTable(coarse: boolean) {
  const { w, d, h } = TABLE,
    N = coarse ? 72 : 128,
    // Height, and how much of the top's outline is left there.
    profile = [
      [0, 0.6],
      [0.012, 0.612],
      [0.05, 0.6],
      [0.16, 0.5],
      [0.3, 0.435],
      [0.42, 0.45],
      [0.52, 0.56],
      [0.59, 0.76],
      [0.625, 0.93],
      [0.645, 0.985],
      [0.662, 1],
      [0.684, 1],
      [0.695, 0.993],
      [h, 0.98],
    ].map(([y, k]) => new THREE.Vector2(k, y)),
    line = new THREE.SplineCurve(profile).getSpacedPoints(coarse ? 34 : 60),
    at: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  line.push(new THREE.Vector2(0.5, h), new THREE.Vector2(0, h));
  line.forEach(({ x: k, y }, j) => {
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2,
        // Between an ellipse and a rectangle.
        e = 0.62,
        [c, s] = [Math.cos(a), Math.sin(a)],
        // The foot is rounder than the top.
        px = Math.sign(c) * Math.abs(c) ** e * (w / 2) * k,
        pz = Math.sign(s) * Math.abs(s) ** e * (d / 2) * (0.25 + 0.75 * k) * Math.min(1, k * 4);
      at.push(px, Math.min(y, h), pz);
      // The veins run through the block, over the edge and down.
      uv.push(1.3 + px + pz * 0.35, 1.2 + pz + (h - y) * (pz >= 0 ? 1 : -1));
      if (i < N && j < line.length - 1) {
        const q = j * (N + 1) + i;
        index.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const stone = new THREE.MeshPhysicalMaterial({
      map: marbleOf(coarse ? 512 : 1024, [24, 25, 25], [9, 10, 11], [214, 206, 192], 1),
      roughness: 0.16,
      clearcoat: 0.5,
      clearcoatRoughness: 0.08,
    }),
    m = new THREE.Mesh(g, stone);
  m.position.z = TABLE.z;
  m.castShadow = m.receiveShadow = true;
  return { mesh: m, stone };
}
