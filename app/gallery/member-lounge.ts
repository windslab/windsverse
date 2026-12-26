import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLOTH, finished, Kit, LEATHER, ROUGH, WOOD_X, type Finish } from './cameras';
import { BUTTON, CHAIR, cloud, NOISE, outward, SOFA, TABLE } from './member-plan';
import { workshop } from './member-props';
import { pillow } from './velvet';

// What one sits on in the Member Room: a sofa of canvas and steel, a brown easy chair, the low
// table with the button, and a grey rug under them.

/** The sofa of canvas and steel along the left wall, and the brown easy chair opposite. */
export function seats(coarse: boolean) {
  const group = new THREE.Group(),
    soft = new Kit(24);
  // ---- the easy chair: brown leather, quilted in channels, in a frame of teak
  const kit = new Kit(coarse ? 18 : 30),
    HIDE: Finish = [0x4a2c1b, 0.42, 0, LEATHER],
    TEAK: Finish = [0x8a5a36, 0.45, 0, WOOD_X],
    PIPING: Finish = [0x2c1a10, 0.5, 0],
    BRASS: Finish = [0xa98548, 0.3, 0.9],
    THREAD: Finish = [0xa7835a, 0.8, 0],
    /**
     * A quilted cushion as seen from its face: `across` by `up` swelling fields between its seams,
     * drawn in where they cross, with a button there, a stitched line along each seam and piping
     * around the edge.
     */
    quilted = (
      [w, h, d]: [number, number, number],
      across: number,
      up: number,
      place: THREE.Matrix4,
      bend = 0,
      skin: Finish = HIDE,
      grain = 110,
    ) => {
      const r = Math.min(0.09, d * 0.48),
        fine = coarse ? 0.55 : 1,
        g = new RoundedBoxGeometry(w, h, d, Math.round(7 * fine), r),
        face = (x: number, y: number) => {
          const [u, v] = [(x / w + 0.5) * across, (y / h + 0.5) * up],
            [fu, fv] = [Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v))],
            inner = (a: number, n: number) => Math.round(a) > 0 && Math.round(a) < n,
            [a, b] = [inner(u, across) ? fu * (w / across) : 1, inner(v, up) ? fv * (h / up) : 1],
            groove = Math.exp(-a / 0.02) + Math.exp(-b / 0.02),
            knot = Math.exp(-(a * a + b * b) / 0.0011),
            // Wrinkles run out from the seams.
            pull =
              (cloud(x * 46 + 9, y * 13 + across) - 0.5) * Math.exp(-b / 0.05) +
              (cloud(x * 13 + 4, y * 46 + up) - 0.5) * Math.exp(-a / 0.05);
          return (
            -0.03 * Math.min(1.2, groove) -
            0.022 * knot +
            0.012 * pull +
            0.012 * (cloud(x * 7, y * 7 + d) - 0.5)
          );
        },
        arc = (x: number, y: number) => bend * ((2 * x) / w) ** 2 + face(x, y);
      // The broad face needs many corners: a sheet of its own, laid over the block.
      const sheet = new THREE.PlaneGeometry(
          w - r,
          h - r,
          Math.round(w * grain * fine),
          Math.round(h * grain * fine),
        ),
        p = sheet.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [x, y] = [p.getX(i), p.getY(i)],
          // Round towards the edge, so it sinks into the block.
          e = Math.min((w - r) / 2 - Math.abs(x), (h - r) / 2 - Math.abs(y)),
          k = THREE.MathUtils.smoothstep(e, 0, 0.05);
        p.setZ(i, d / 2 - 0.012 + (0.05 + face(x, y)) * k + bend * ((2 * x) / w) ** 2);
      }
      sheet.computeVertexNormals();
      const q = g.attributes.position;
      for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + bend * ((2 * q.getX(i)) / w) ** 2);
      g.computeVertexNormals();
      kit.add(sheet.applyMatrix4(place), skin);
      kit.add(g.applyMatrix4(place), skin);
      for (let i = 1; i < across; i++)
        for (let j = 1; j < up; j++) {
          const [x, y] = [(i / across - 0.5) * w, (j / up - 0.5) * h];
          kit.add(
            new THREE.SphereGeometry(0.0125, 14, 8)
              .scale(1, 1, 0.5)
              .translate(x, y, d / 2 + 0.043 + arc(x, y))
              .applyMatrix4(place),
            PIPING,
          );
        }
      const dash = (x: number, y: number, along: boolean) => {
        for (const s of [-1, 1]) {
          const [a, b] = along ? [x, y + s * 0.011] : [x + s * 0.011, y];
          kit.add(
            new THREE.BoxGeometry(along ? 0.008 : 0.0016, along ? 0.0016 : 0.008, 0.0016)
              .translate(a, b, d / 2 + 0.0395 + arc(a, b))
              .applyMatrix4(place),
            THREAD,
          );
        }
      };
      if (!coarse && skin === HIDE) {
        for (let i = 1; i < across; i++)
          for (let y = -h / 2 + 0.08; y < h / 2 - 0.08; y += 0.0145)
            dash((i / across - 0.5) * w, y, false);
        for (let j = 1; j < up; j++)
          for (let x = -w / 2 + 0.08; x < w / 2 - 0.08; x += 0.0145)
            dash(x, (j / up - 0.5) * h, true);
      }
      const [a, b, c] = [w / 2 - r * 0.42, h / 2 - r * 0.42, r * 0.7],
        line: THREE.Vector3[] = [];
      for (const [sx, sy, from] of [
        [1, 1, 0],
        [-1, 1, 1],
        [-1, -1, 2],
        [1, -1, 3],
      ])
        for (let i = 0; i <= 4; i++) {
          const t = ((from + i / 4) * Math.PI) / 2,
            x = sx * (a - c) + Math.cos(t) * c;
          line.push(
            new THREE.Vector3(
              x,
              sy * (b - c) + Math.sin(t) * c,
              d / 2 - r * 0.2 + bend * ((2 * x) / w) ** 2,
            ),
          );
        }
      kit.add(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(line, true, 'catmullrom', 0.2),
          coarse ? 60 : 130,
          0.0065,
          6,
          true,
        ).applyMatrix4(place),
        PIPING,
      );
    },
    at = (x: number, y: number, z: number, rx = 0, ry = 0) =>
      new THREE.Matrix4()
        .makeTranslation(x, y, z)
        .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)));
  // Seat, back and a roll for the neck; the arms are quilted on the inside.
  quilted([0.7, 0.74, 0.2], 3, 3, at(0, 0.37, 0.07, -Math.PI / 2 + 0.07));
  quilted([0.76, 0.56, 0.17], 4, 2, at(0, 0.68, -0.36, -0.27), 0.05);
  quilted([0.62, 0.19, 0.13], 1, 1, at(0, 0.985, -0.375, -0.3), 0.04);
  for (const s of [-1, 1]) {
    quilted([0.74, 0.3, 0.13], 3, 1, at(s * 0.435, 0.49, 0.02, 0, (-s * Math.PI) / 2));
    // A frame of round teak: legs, an arm rest along the top, rails between.
    const bar = (points: number[][], r: number, f: Finish = TEAK) =>
      kit.add(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
          coarse ? 16 : 30,
          r,
          coarse ? 8 : 14,
        ),
        f,
      );
    bar(
      [
        [s * 0.545, 0.02, 0.44],
        [s * 0.535, 0.32, 0.4],
        [s * 0.53, 0.63, 0.36],
        [s * 0.53, 0.665, 0.3],
        [s * 0.53, 0.67, 0.1],
        [s * 0.53, 0.66, -0.2],
        [s * 0.525, 0.64, -0.36],
        [s * 0.52, 0.6, -0.42],
      ],
      0.021,
    );
    bar(
      [
        [s * 0.535, 0.02, -0.54],
        [s * 0.52, 0.3, -0.43],
        [s * 0.505, 0.62, -0.45],
        [s * 0.47, 0.9, -0.55],
      ],
      0.021,
    );
    bar(
      [
        [s * 0.538, 0.24, 0.41],
        [s * 0.525, 0.235, 0],
        [s * 0.522, 0.23, -0.45],
      ],
      0.016,
    );
    for (const [x, z] of [
      [0.546, 0.442],
      [0.536, -0.545],
    ])
      kit.add(new THREE.CylinderGeometry(0.024, 0.019, 0.045, 18), BRASS, s * x, 0.0225, z);
  }
  for (const [y, z] of [
    [0.24, 0.41],
    [0.23, -0.45],
    [0.88, -0.545],
  ])
    kit.add(
      new THREE.CylinderGeometry(0.015, 0.015, y > 0.5 ? 0.95 : 1.06, 14).rotateZ(Math.PI / 2),
      TEAK,
      0,
      y,
      z,
    );
  const leather = finished(),
    chair = new THREE.Mesh(mergeGeometries(kit.parts)!, leather);
  chair.castShadow = chair.receiveShadow = true;
  chair.position.set(CHAIR.x, 0, CHAIR.z);
  chair.rotation.y = CHAIR.turn;
  group.add(chair);
  soft.add(
    pillow(0.42, 0.3, 8)
      .rotateX(-0.42)
      .rotateZ(0.06)
      .applyMatrix4(
        new THREE.Matrix4()
          .makeTranslation(CHAIR.x, 0, CHAIR.z)
          .multiply(new THREE.Matrix4().makeRotationY(CHAIR.turn))
          .multiply(new THREE.Matrix4().makeTranslation(0.03, 0.64, -0.2)),
      ),
    [0xb79a6c, 1, 0, CLOTH],
  );

  // ---- the sofa: thick canvas cushions on a frame of black channel iron, with planks for its arms
  kit.parts = [];
  {
    const LONG = 2.74,
      DEEP = 0.86,
      base = new THREE.Matrix4()
        .makeTranslation(-3.24, 0, SOFA.z)
        .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)),
      set = (x: number, y: number, z: number, rx = 0) => base.clone().multiply(at(x, y, z, rx)),
      w = workshop(kit, base),
      CANVAS: Finish = [0x6f6b62, 0.95, 0, CLOTH],
      IRON: Finish = [0x1b1a19, 0.45, 0.55],
      PLANK: Finish = [0x7d5636, 0.6, 0, ROUGH],
      each = (LONG - 0.24) / 3;
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * each;
      quilted(
        [each - 0.012, 0.72, 0.19],
        2,
        2,
        set(x, 0.385, 0.47, -Math.PI / 2 + 0.05),
        0,
        CANVAS,
        60,
      );
      quilted([each - 0.012, 0.44, 0.17], 2, 1, set(x, 0.68, 0.17, -0.2), 0.012, CANVAS, 60);
    }
    // Two long channels, cross bars, and six legs with a foot plate or a castor.
    for (const z of [0.1, DEEP - 0.05]) {
      w.box(IRON, LONG, 0.09, 0.008, 0, 0.2, z, 0.001);
      for (const y of [0.2, 0.282]) w.box(IRON, LONG, 0.008, 0.045, 0, y, z - 0.02, 0.001);
      for (const x of [-LONG / 2 + 0.05, -each / 2, each / 2, LONG / 2 - 0.05])
        w.bolt(x, 0.245, z + 0.004, [0, 0, 1], 0.009);
    }
    for (let i = 0; i < 9; i++)
      w.box(PLANK, 0.09, 0.018, DEEP - 0.12, (i / 8 - 0.5) * (LONG - 0.26), 0.274, DEEP / 2, 0.003);
    for (const x of [-1, 0, 1])
      for (const z of [0.1, DEEP - 0.07]) {
        const a = x * (LONG / 2 - 0.09);
        w.rod(IRON, [a, 0.075, z], [a, 0.2, z], 0.017);
        w.add(
          new THREE.CylinderGeometry(0.036, 0.036, 0.026, 22)
            .rotateZ(Math.PI / 2)
            .translate(a, 0.044, z),
          [0x131312, 0.8, 0],
        );
        for (const s of [-1, 1]) w.box(IRON, 0.004, 0.055, 0.034, a + s * 0.018, 0.036, z, 0);
        w.box(IRON, 0.05, 0.007, 0.05, a, 0.088, z, 0.001);
      }
    for (const s of [-1, 1]) {
      const x = s * (LONG / 2 - 0.03);
      // A loop of pipe, two planks across it, bolted through.
      w.pipe(
        IRON,
        [
          [x, 0.24, 0.06],
          [x, 0.66, 0.06],
          [x, 0.66, DEEP - 0.03],
          [x, 0.24, DEEP - 0.03],
        ],
        0.018,
      );
      for (const y of [0.35, 0.47]) {
        w.box(PLANK, 0.022, 0.1, DEEP - 0.04, x - s * 0.028, y, DEEP / 2, 0.003);
        for (const z of [0.06, DEEP - 0.03]) w.bolt(x + s * 0.018, y + 0.05, z, [s, 0, 0], 0.008);
      }
      w.box(PLANK, 0.11, 0.024, DEEP - 0.02, x, 0.678, DEEP / 2 - 0.02, 0.004);
      for (const z of [0.12, DEEP - 0.14]) w.bolt(x, 0.702, z, [0, 1, 0], 0.006);
    }
    // The bar behind the back cushions.
    for (const y of [0.5, 0.78])
      w.rod(IRON, [-LONG / 2 + 0.03, y, 0.04], [LONG / 2 - 0.03, y, 0.04], 0.014);
    for (const [x, turn, colour] of [
      [-1.0, 0.35, 0x6a3a26],
      [0.98, -0.3, 0xa87630],
    ])
      soft.add(
        pillow(0.42, 0.42, 3 + x)
          .rotateX(-0.3)
          .rotateY(turn)
          .applyMatrix4(set(x, 0.7, 0.36)),
        [colour, 1, 0, CLOTH],
      );
  }
  const canvas = new THREE.Mesh(mergeGeometries(kit.parts)!, leather);
  canvas.castShadow = canvas.receiveShadow = true;
  const cushions = new THREE.Mesh(mergeGeometries(soft.parts)!, leather);
  cushions.castShadow = cushions.receiveShadow = true;
  group.add(canvas, cushions);
  return {
    group,
    shiny: [[leather, 0.45]] as [THREE.MeshStandardMaterial, number][],
  };
}

/** The low table of plain boards: a wide top on a narrower box, and on it the button. */
export function coffeeTable(coarse: boolean) {
  const group = new THREE.Group(),
    kit = new Kit(coarse ? 24 : 40),
    { w, d, h } = TABLE,
    wood: Finish = [0x9a6a42, 0.5, 0, WOOD_X],
    pot = (f: Finish, points: number[][], x: number, y: number, z: number) =>
      kit.add(
        new THREE.LatheGeometry(
          outward(points).map(([r, q]) => new THREE.Vector2(r, q)),
          kit.round,
        ),
        f,
        x,
        y,
        z,
      );
  group.position.set(TABLE.x, 0, TABLE.z);
  kit.box(wood, w, 0.05, d, 0, h - 0.05, 0, 0.003);
  for (const side of [-1, 1]) {
    kit.box(wood, w - 0.3, h - 0.05, 0.03, 0, 0, side * (d / 2 - 0.13), 0.002);
    kit.box(wood, 0.03, h - 0.05, d - 0.26, side * (w / 2 - 0.15), 0, 0, 0.002);
  }
  // Iron at its corners, straps over the top, and castors under it.
  {
    const it = workshop(kit),
      IRON: Finish = [0x1b1a19, 0.45, 0.55];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const [x, z] = [(sx * w) / 2, (sz * d) / 2];
        it.box(IRON, 0.075, 0.056, 0.004, x - sx * 0.036, h - 0.053, z + sz * 0.001, 0);
        it.box(IRON, 0.004, 0.056, 0.075, x + sx * 0.001, h - 0.053, z - sz * 0.036, 0);
        it.box(IRON, 0.075, 0.003, 0.075, x - sx * 0.036, h, z - sz * 0.036, 0);
        it.bolt(x - sx * 0.05, h - 0.025, z + sz * 0.003, [0, 0, sz], 0.006);
        it.bolt(x + sx * 0.003, h - 0.025, z - sz * 0.05, [sx, 0, 0], 0.006);
        it.bolt(x - sx * 0.036, h + 0.002, z - sz * 0.036, [0, 1, 0], 0.005);
      }
      for (const sz of [-1, 1]) {
        it.box(IRON, 0.035, h - 0.06, 0.004, sx * (w / 2 - 0.2), 0, sz * (d / 2 - 0.113), 0);
        for (const y of [0.06, 0.22])
          it.bolt(sx * (w / 2 - 0.2), y, sz * (d / 2 - 0.111), [0, 0, sz], 0.007);
      }
    }
  }
  // Books, a dark cup on them, and a cutting in a small clay jug.
  const book = (
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    turn: number,
    color: number,
  ) => {
    const lay = (f: Finish, w1: number, h1: number, d1: number, up: number) =>
      kit.add(new THREE.BoxGeometry(w1, h1, d1).rotateY(turn), f, x, y + up + h1 / 2, z);
    lay([color, 0.6, 0], a, 0.003, c, 0);
    lay([0xcdbfa6, 0.95, 0], a - 0.008, b - 0.006, c - 0.01, 0.003);
    lay([color, 0.6, 0], a, 0.003, c, b - 0.003);
    return y + b;
  };
  let up = book(-0.36, h, -0.12, 0.3, 0.03, 0.22, 0.12, 0x7a4a30);
  up = book(-0.35, up, -0.12, 0.27, 0.022, 0.2, 0.2, 0xbcae94);
  book(0.36, h, 0.1, 0.29, 0.036, 0.22, -0.2, 0x1c1a19);
  pot(
    [0x141210, 0.45, 0],
    [
      [0, 0],
      [0.036, 0],
      [0.04, 0.005],
      [0.041, 0.07],
      [0.038, 0.071],
      [0.036, 0.055],
      [0, 0.055],
    ],
    -0.35,
    up,
    -0.12,
  );
  pot(
    [0x7d5a3e, 0.8, 0],
    [
      [0, 0],
      [0.034, 0],
      [0.05, 0.035],
      [0.045, 0.075],
      [0.022, 0.1],
      [0.024, 0.112],
      [0, 0.105],
    ],
    0.3,
    h,
    -0.2,
  );
  for (let i = 0; i < 8; i++) {
    const g = new THREE.SphereGeometry(1, 10, 8).scale(0.026, 0.004, 0.036),
      a = i * 2.4,
      high = 0.13 + i * 0.016;
    kit.add(
      g
        .translate(0, 0, 0.034)
        .rotateX(-0.5 - i * 0.06)
        .rotateY(a),
      [0x3c5230, 0.5, 0],
      0.3,
      h + high,
      -0.2,
    );
  }
  kit.add(
    new THREE.CylinderGeometry(0.0025, 0.003, 0.16, 8),
    [0x46552f, 0.7, 0],
    0.3,
    h + 0.17,
    -0.2,
  );
  // The button, in a ring of brass: it glows a little, so that one wants to press it.
  pot(
    [0xa8854c, 0.3, 0.9],
    [
      [0.052, 0],
      [0.062, 0],
      [0.063, 0.004],
      [0.061, 0.014],
      [0.055, 0.017],
      [0.0525, 0.015],
      [0.052, 0],
    ],
    0,
    h,
    BUTTON,
  );
  const goods = new THREE.Mesh(mergeGeometries(kit.parts)!, finished()),
    glow = new THREE.MeshStandardMaterial({
      color: 0xf0dfc4,
      emissive: 0xffa75a,
      emissiveIntensity: 0.5,
      roughness: 0.4,
    }),
    button = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0.051, 0],
          [0.051, 0.022],
          [0.048, 0.027],
          [0.03, 0.03],
          [0, 0.031],
        ].map(([r, q]) => new THREE.Vector2(r, q)),
        40,
      ),
      glow,
    );
  goods.castShadow = goods.receiveShadow = true;
  button.position.set(0, h, BUTTON);
  group.add(goods, button);
  return {
    group,
    button,
    glow,
    shiny: [[goods.material as THREE.MeshStandardMaterial, 0.3]] as [
      THREE.MeshStandardMaterial,
      number,
    ][],
  };
}

/** A rug of soft pale wool: the same strands cut through at one height after another. */
export function shaggy(w: number, d: number, coarse: boolean) {
  const LAYERS = coarse ? 9 : 18,
    HIGH = 0.032,
    sheets = Array.from({ length: LAYERS }, (_, i) => {
      const t = i / (LAYERS - 1),
        g = new THREE.PlaneGeometry(w + 0.12, d + 0.12, 24, 18).rotateX(-Math.PI / 2),
        p = g.attributes.position;
      for (let q = 0; q < p.count; q++)
        p.setY(q, 0.004 + t * HIGH * (0.75 + 0.4 * cloud(p.getX(q) * 2.4 + 9, p.getZ(q) * 2.4)));
      g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(p.count).fill(t), 1));
      return g;
    }),
    m = new THREE.MeshLambertMaterial({ color: 0x77716a });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float layer; varying float vLayer; varying vec2 vRug;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLayer = layer; vRug = position.xz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vLayer; varying vec2 vRug; ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Tufts lean this way and that; every strand ends at a height of its own.
          vec2 lean = vec2(cloud(vRug * 7.) - .5, cloud(vRug * 7. + 40.) - .5) * .05;
          vec2 at = vRug - lean * vLayer * vLayer;
          vec2 e = abs(at) - vec2(${(w / 2 - 0.12).toFixed(3)}, ${(d / 2 - 0.12).toFixed(3)});
          float beyond = length(max(e, 0.)) - .12 + (cloud(at * 26.) - .5) * .05;
          vec2 q = at * 190., cell = floor(q);
          float own = bit2(cell), tuft = cloud(at * 17.);
          float long_ = (.35 + .65 * own) * (.8 + .3 * tuft);
          float strand = 1. - length(fract(q) - .5) * 1.25;
          if (beyond > 0. || (vLayer > .02 && (long_ < vLayer || strand < vLayer * .55))) discard;
          diffuseColor.rgb *= (.5 + .7 * vLayer) * (.78 + .44 * own) * (.92 + .16 * tuft);
        }`,
      );
  };
  const one = new THREE.Mesh(mergeGeometries(sheets)!, m);
  one.receiveShadow = true;
  return one;
}
