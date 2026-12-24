import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { bark, limb, sawn, skin, type Chain } from './organic';

// A ketapang kencana: a slender straight trunk, branches in flat tiers one above the other, and
// small leaves in rosettes along the twigs. In the Memoirs room its crown is the ceiling.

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
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 1., .6) * .16;`,
      );
  };
  return material;
}

/** The whorls of branches: how high, how many, and how far out. */
const TIERS = [
  { y: 2.72, count: 5, reach: 1.9 },
  { y: 3.3, count: 7, reach: 3.2 },
  { y: 3.95, count: 7, reach: 3 },
  { y: 4.6, count: 6, reach: 2.2 },
  { y: 5.15, count: 5, reach: 1.3 },
];
/** Up to here, away from the trunk, branches belong to its skin. */
const JOINED = 0.4;

/**
 * The tree on its patch of earth at the origin. `half` is how far the walls are. Along `gap`, a line
 * of sight, its leaves leave the sky open.
 */
export function ketapang(
  half: number,
  foot: number,
  gap: THREE.Ray,
  time: { value: number },
  coarse: boolean,
) {
  const group = new THREE.Group(),
    roll = dice(404),
    wood: THREE.BufferGeometry[] = [],
    chains: Chain[] = [],
    v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    top = 5.6;
  const lean = (y: number) =>
    v(
      Math.sin(y * 1.25) * 0.05 + Math.sin(y * 3.1 + 1) * 0.012,
      y,
      Math.cos(y * 1.05) * 0.05 - 0.05 + Math.sin(y * 2.6) * 0.012,
    );
  const girth = (y: number) =>
    0.03 +
    0.06 * Math.max(0, 1 - y / top) ** 0.8 +
    // Broad at the ground, a little swollen where a whorl of branches sets in.
    0.055 * Math.exp(-(y - foot) / 0.13) +
    TIERS.reduce((sum, one) => sum + 0.012 * Math.exp(-(((y - one.y + 0.06) / 0.07) ** 2)), 0) +
    0.004 * Math.sin(y * 7.3);
  const heights = Array.from(
    { length: 49 },
    (_, i) => foot - 0.14 + ((top - foot + 0.14) * i) / 48,
  );
  chains.push({ points: heights.map(lean), radii: heights.map(girth), blend: 0.07 });
  // Long low ribs that run up the trunk from every root: it is not a turned column.
  const ROOTS = 6;
  for (let i = 0; i < ROOTS; i++) {
    const a = (i / ROOTS) * Math.PI * 2 + (roll() - 0.5) * 0.6,
      out = 0.3 + roll() * 0.14,
      bend = (roll() - 0.5) * 0.9,
      on = (r: number, y: number, twist = 0) => {
        const p = lean(y);
        return v(p.x + Math.cos(a + twist) * r, y, p.z + Math.sin(a + twist) * r);
      },
      curve = new THREE.CatmullRomCurve3([
        on(0.045, foot + 0.75 + roll() * 0.5, -0.5),
        on(0.062, foot + 0.38, -0.2),
        on(0.095, foot + 0.15),
        on(0.17, foot + 0.045, bend * 0.2),
        on(out * 0.75, foot + 0.012, bend * 0.6),
        on(out, foot - 0.05, bend),
      ]),
      points = curve.getPoints(22);
    chains.push({
      points,
      radii: points.map((_, k) => 0.02 + 0.026 * Math.sin((k / 22) * Math.PI) ** 0.8),
      blend: 0.09,
    });
  }
  // Where branches were pruned: short stubs in the middle of the trunk, sawn off flat, each in a
  // collar of new bark.
  const ends: THREE.Mesh[] = [],
    end = sawn(roll);
  for (const [y, a, r, long] of [
    [1.22, 1.15, 0.036, 0.155],
    [1.5, 3.5, 0.03, 0.135],
    [1.78, 0.35, 0.041, 0.17],
    [2.02, 5.2, 0.028, 0.14],
    [2.3, 2.2, 0.033, 0.15],
  ]) {
    const from = lean(y - 0.05),
      along = v(Math.sin(a) * 0.9, 0.42, Math.cos(a) * 0.9).normalize(),
      at = from.clone().addScaledVector(along, long);
    chains.push({
      points: [from, at.clone().addScaledVector(along, 0.03)],
      radii: [r * 1.15, r],
      blend: 0.05,
      cut: { at, along },
    });
    const collar = from.clone().addScaledVector(along, girth(y) + 0.008);
    chains.push({
      points: [collar, collar.clone().addScaledVector(along, 0.012)],
      radii: [r * 1.32, r * 1.18],
      blend: 0.05,
    });
    const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.985, 28), end);
    face.position.copy(at).addScaledVector(along, 0.0012);
    face.lookAt(face.position.clone().add(along));
    face.receiveShadow = true;
    ends.push(face);
  }

  const spots: { p: THREE.Vector3; size: number }[] = [];
  const clear = (p: THREE.Vector3) => gap.distanceToPoint(p) > 0.3 + roll() * 0.12;
  TIERS.forEach(({ y, count, reach }, tier) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + roll() * 0.35) / count) * Math.PI * 2 + tier * 0.7,
        cos = Math.cos(a),
        sin = Math.sin(a),
        long = Math.min(
          reach * (0.88 + roll() * 0.2),
          (half - 0.12) / Math.max(Math.abs(cos), Math.abs(sin)),
        ),
        high = y + roll() * 0.1,
        // It leaves the trunk upwards and then bends out level.
        base = lean(high - 0.1),
        points = [
          base,
          v(base.x + cos * 0.1, high - 0.035, base.z + sin * 0.1),
          v(base.x + cos * 0.24, high + 0.02, base.z + sin * 0.24),
        ];
      const forks = Math.max(3, Math.round(long / 0.42)),
        nodes: THREE.Vector3[] = [];
      for (let k = 1; k <= forks; k++) {
        const s = k / forks,
          off = (k % 2 ? 1 : -1) * 0.05 * (k < forks ? 1 : 0),
          far = 0.24 + (long - 0.24) * s,
          p = v(
            base.x * (1 - s) + cos * far - sin * off,
            high + 0.02 + 0.15 * Math.sin(s * 2.2) + (roll() - 0.5) * 0.03,
            base.z * (1 - s) + sin * far + cos * off,
          );
        points.push(p);
        nodes.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'),
        whole = curve.getLength(),
        first = 0.029 - tier * 0.0025,
        thick = (s: number) =>
          0.005 +
          (first - 0.005) * Math.max(0, 1 - s / whole) ** 0.85 +
          0.014 * Math.exp(-s / 0.09);
      const inner = Array.from({ length: 15 }, (_, k) => (k / 14) * (JOINED + 0.1));
      chains.push({
        points: inner.map((s) => curve.getPointAt(s / whole)),
        // At its end the skin sinks into the tube that carries on from there.
        radii: inner.map(
          (s) => thick(s) * (1 - 0.5 * THREE.MathUtils.smoothstep(s, JOINED, JOINED + 0.1)),
        ),
        blend: 0.055,
      });
      wood.push(
        limb(
          curve,
          JOINED - 0.12,
          (s) =>
            thick(s) * (0.7 + 0.3 * THREE.MathUtils.smoothstep(s, JOINED - 0.12, JOINED - 0.02)),
          coarse ? 6 : 8,
          forks * 4,
        ),
      );
      nodes.forEach((from, n) => {
        const k = n + 1,
          s = k / forks,
          // Where on the branch this fork lies.
          where = (n + 3) / (points.length - 1),
          ahead = curve.getTangent(Math.min(1, where)),
          size = thick(Math.min(whole, long * s));
        for (const side of k === forks ? [-1, 0, 1] : [-1, 1]) {
          const turn = a + side * (0.75 + roll() * 0.3),
            // Broad in the middle of a branch: from above every tier is a disc.
            span =
              (0.3 + Math.min(0.75, (long * s * Math.PI) / count) * 0.8) * (0.8 + roll() * 0.4),
            tip = v(
              THREE.MathUtils.clamp(from.x + Math.cos(turn) * span, 0.08 - half, half - 0.08),
              from.y + 0.03 + roll() * 0.07,
              THREE.MathUtils.clamp(from.z + Math.sin(turn) * span, 0.08 - half, half - 0.08),
            ),
            // A twig sets out along its branch, inside it, and only then turns away.
            twig = new THREE.CatmullRomCurve3(
              [
                from.clone().addScaledVector(ahead, -0.07),
                from.clone().addScaledVector(ahead, 0.012).lerp(tip, 0.05),
                from
                  .clone()
                  .lerp(tip, 0.45)
                  .setY(from.y + 0.015),
                tip,
              ],
              false,
              'centripetal',
            ),
            all = twig.getLength();
          if (gap.distanceToPoint(twig.getPoint(0.6)) < 0.2) continue;
          wood.push(
            limb(
              twig,
              0,
              (q) => 0.0025 + 0.0045 * (1 - q / all) + size * 0.72 * Math.exp(-((q / 0.085) ** 2)),
              coarse ? 4 : 5,
              coarse ? 5 : 8,
            ),
          );
          const steps = Math.max(2, Math.round(from.distanceTo(tip) / (coarse ? 0.17 : 0.105)));
          for (let q = 1; q <= steps; q++) {
            const p = from.clone().lerp(tip, q / steps);
            p.x += (roll() - 0.5) * 0.09;
            p.z += (roll() - 0.5) * 0.09;
            p.y += 0.015 + roll() * 0.03;
            const fits = clear(p);
            if (fits) spots.push({ p, size: (coarse ? 1.35 : 1.08) * (0.8 + roll() * 0.45) });
          }
        }
      });
    }
  });
  const reach = JOINED + 0.2;
  wood.push(
    skin(
      chains,
      v(-reach, foot - 0.12, -reach),
      v(reach, top + 0.05, reach),
      coarse ? 0.02 : 0.0145,
    ),
  );
  const grown = new THREE.Mesh(mergeGeometries(wood), bark(foot));
  grown.castShadow = grown.receiveShadow = true;
  group.add(grown, ...ends);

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
