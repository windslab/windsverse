import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';

// A ketapang kencana: a slender straight trunk, branches in flat tiers one above the other, and
// small leaves in rosettes along the twigs. In the Memoirs room its crown is the ceiling.

/** A limb along a line, thinner towards its end. */
function limb(points: THREE.Vector3[], from: number, to: number, sides: number, steps: number) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'),
    { normals, binormals } = curve.computeFrenetFrames(steps, false),
    at: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    long = curve.getLength();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      p = curve.getPointAt(t),
      r = from + (to - from) * t ** 0.8;
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      at.push(
        p.x + normals[i].x * x + binormals[i].x * y,
        p.y + normals[i].y * x + binormals[i].y * y,
        p.z + normals[i].z * x + binormals[i].z * y,
      );
      uv.push(k / sides, t * long);
      if (i && k) {
        const n = i * (sides + 1) + k;
        index.push(n - sides - 2, n - 1, n - sides - 1, n - 1, n, n - sides - 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Grey-brown bark with fine cracks along the trunk and pale patches. */
function bark() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const x = c.getContext('2d')!,
    roll = dice(77);
  x.fillStyle = '#857a6c';
  x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 900; i++) {
    const v = 60 + roll() * 120;
    x.fillStyle = `rgba(${v},${v * 0.9},${v * 0.78},${0.12 + roll() * 0.25})`;
    x.fillRect(roll() * 128, roll() * 256, 1 + roll() * 2, 4 + roll() * 30);
  }
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(190,186,170,${roll() * 0.22})`;
    x.beginPath();
    x.ellipse(roll() * 128, roll() * 256, 4 + roll() * 12, 3 + roll() * 9, 0, 0, 7);
    x.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.5, roughness: 0.95 });
}

/** One leaf from the origin along +z: narrow at its foot, broadest near the round tip. */
export function leafShape(long: number, rise: number) {
  const at: number[] = [];
  const row = (t: number, w: number, y: number) =>
    [
      [-w, y, t],
      [w, y, t],
    ] as const;
  const foot = [0, 0, 0] as const,
    [a, b] = row(0.34 * long, 0.1 * long, 0.36 * long * rise),
    [c, d] = row(0.66 * long, 0.21 * long, 0.57 * long * rise),
    [e, f] = row(0.88 * long, 0.18 * long, 0.62 * long * rise),
    tip = [0, 0.6 * long * rise, long] as const;
  for (const v of [foot, b, a, a, b, d, a, d, c, c, d, f, c, f, e, e, f, tip]) at.push(...v);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return g;
}

const GREENS = [0x4f7a2c, 0x5f8c33, 0x3f6a29, 0x74993a, 0x86a544, 0x54802f],
  OLD = [0xb9a03a, 0xb0642c, 0x9c4327];
export const leafColor = (roll: () => number, old: number, to: THREE.Color) =>
  to
    .setHex(
      roll() < old
        ? OLD[Math.floor(roll() * OLD.length)]
        : GREENS[Math.floor(roll() * GREENS.length)],
    )
    .multiplyScalar(0.8 + roll() * 0.45);

/** Leaves lit from above and seen from below: the light shines through them, and they stir. */
export function leafMaterial(time: { value: number }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.air = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float air;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 where = instanceMatrix[3].xyz;
          transformed.y += (sin(air * .9 + where.x * 1.7 + where.z) + .6 * sin(air * 2.1 + where.z * 3.1)) * .012;
          transformed.xz += sin(air * vec2(.7, .8) + where.zx * 1.9) * .008;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        normal = normalize(vNormal); if (dot(normal, vViewPosition) < 0.) normal = -normal;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1., .5) * .3;`,
      );
  };
  return material;
}

/**
 * The tree on its patch of earth at the origin. `half` is how far the walls are, `high` how high
 * the ceiling: the crown fills everything in between.
 */
export function ketapang(
  half: number,
  high: number,
  foot: number,
  time: { value: number },
  coarse: boolean,
) {
  const group = new THREE.Group(),
    roll = dice(404),
    wood: THREE.BufferGeometry[] = [],
    v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const lean = (y: number) => v(Math.sin(y * 1.3) * 0.045, y, Math.cos(y * 1.1) * 0.04 - 0.04);
  wood.push(
    limb(
      [foot - 0.1, 0.9, 1.6, 2.3, 3, high - 0.25].map(lean),
      0.085,
      0.032,
      coarse ? 9 : 14,
      coarse ? 14 : 26,
    ),
  );
  // Where the trunk spreads into its roots.
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.4,
      out = 0.24 + roll() * 0.12;
    wood.push(
      limb(
        [
          v(Math.cos(a) * 0.03, foot + 0.26, Math.sin(a) * 0.03),
          v(Math.cos(a) * 0.12, foot + 0.08, Math.sin(a) * 0.12),
          v(Math.cos(a) * out, foot - 0.03, Math.sin(a) * out),
        ],
        0.06,
        0.02,
        6,
        6,
      ),
    );
  }
  const spots: { p: THREE.Vector3; size: number }[] = [];
  const tiers = [
    { y: high - 1.62, count: 6, reach: 1.75 },
    { y: high - 1.2, count: 7, reach: 2.8 },
    { y: high - 0.82, count: 9, reach: 4.1 },
    { y: high - 0.46, count: 10, reach: 5 },
  ];
  tiers.forEach(({ y, count, reach }, tier) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + roll() * 0.35) / count) * Math.PI * 2 + tier * 0.7,
        cos = Math.cos(a),
        sin = Math.sin(a),
        long = Math.min(
          reach * (0.88 + roll() * 0.2),
          (half - 0.12) / Math.max(Math.abs(cos), Math.abs(sin)),
        ),
        base = lean(y + roll() * 0.12),
        points = [base];
      // Out almost level, bending a little at every fork.
      const forks = Math.max(3, Math.round(long / 0.42));
      for (let k = 1; k <= forks; k++) {
        const s = k / forks,
          off = (k % 2 ? 1 : -1) * 0.055 * (k < forks ? 1 : 0);
        points.push(
          v(
            base.x * (1 - s) + cos * long * s - sin * off,
            base.y + 0.16 * Math.sin(s * 2.2) + (roll() - 0.5) * 0.03,
            base.z * (1 - s) + sin * long * s + cos * off,
          ),
        );
      }
      wood.push(limb(points, 0.026 - tier * 0.002, 0.006, 5, forks * 2));
      for (let k = 1; k <= forks; k++) {
        const s = k / forks;
        if (s < 0.2) continue;
        for (const side of k === forks ? [-1, 0, 1] : [-1, 1]) {
          const turn = a + side * (0.75 + roll() * 0.3),
            // Broad in the middle of a branch: from above every tier is a disc.
            span =
              (0.3 + Math.min(0.75, (long * s * Math.PI) / count) * 0.8) * (0.8 + roll() * 0.4),
            from = points[k],
            end = v(
              THREE.MathUtils.clamp(from.x + Math.cos(turn) * span, 0.08 - half, half - 0.08),
              from.y + 0.03 + roll() * 0.07,
              THREE.MathUtils.clamp(from.z + Math.sin(turn) * span, 0.08 - half, half - 0.08),
            );
          if (!coarse || tier < 2)
            wood.push(
              limb(
                [
                  from,
                  from
                    .clone()
                    .lerp(end, 0.5)
                    .setY(from.y + 0.01),
                  end,
                ],
                0.007,
                0.003,
                4,
                2,
              ),
            );
          const steps = Math.max(2, Math.round(from.distanceTo(end) / (coarse ? 0.17 : 0.105)));
          for (let n = 1; n <= steps; n++) {
            const p = from.clone().lerp(end, n / steps);
            p.x += (roll() - 0.5) * 0.09;
            p.z += (roll() - 0.5) * 0.09;
            p.y += 0.015 + roll() * 0.03;
            spots.push({ p, size: (coarse ? 1.35 : 1) * (0.8 + roll() * 0.45) });
          }
        }
      }
    }
  });
  // Right under the ceiling the leaves close: hardly anything of it is left to see.
  const step = coarse ? 0.25 : 0.2,
    rows = Math.floor((half * 2) / step);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < rows; j++)
      spots.push({
        p: v(
          (i + 0.2 + roll() * 0.6) * step - half,
          high - 0.12 - roll() * 0.26,
          (j + 0.2 + roll() * 0.6) * step - half,
        ),
        size: (coarse ? 1.7 : 1.2) * (0.8 + roll() * 0.4),
      });
  const branches = new THREE.Mesh(mergeGeometries(wood), bark());
  branches.castShadow = branches.receiveShadow = true;
  group.add(branches);

  const petals = coarse ? 5 : 7,
    rosette = mergeGeometries(
      Array.from({ length: petals }, (_, i) =>
        leafShape(0.105 * (i % 2 ? 0.86 : 1), i % 2 ? 0.75 : 0.32).rotateY(
          (i / petals) * Math.PI * 2,
        ),
      ),
    );
  rosette.computeVertexNormals();
  const leaves = new THREE.InstancedMesh(rosette, leafMaterial(time), spots.length),
    o = new THREE.Object3D(),
    c = new THREE.Color();
  spots.forEach(({ p, size }, i) => {
    o.position.copy(p);
    o.rotation.set((roll() - 0.5) * 0.7, roll() * 7, (roll() - 0.5) * 0.7);
    o.scale.setScalar(size);
    o.updateMatrix();
    leaves.setMatrixAt(i, o.matrix);
    leaves.setColorAt(i, leafColor(roll, 0.035, c));
  });
  leaves.castShadow = true;
  // The mirror in the floor leaves them out.
  leaves.layers.set(1);
  group.add(leaves);
  return group;
}
