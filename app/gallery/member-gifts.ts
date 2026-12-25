import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { finished, Kit, type Finish } from './cameras';
import { cord, pot as turnedPot } from './instruments';
import { CASE, HALF, outward } from './member-plan';
import { wob } from './wear';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// The glass case with what members can earn: plain mock-ups for now, until the drawings for them are
// ready. The case stands against the right-hand wall; in its own frame it faces +z.

const PALETTE = {
  cream: 0xe9e3d5,
  black: 0x1b1c1a,
  green: 0x2c5a38,
  maroon: 0x6d1420,
  sand: 0xb99b6f,
};

/** A shirt laid flat and filled a little: `flat` seen from the front, 0.56 m from sleeve to sleeve. */
function shirt() {
  const half: [number, number][] = [
      [0.062, 0.3],
      [0.1, 0.295],
      [0.185, 0.262],
      [0.29, 0.14],
      [0.218, 0.085],
      [0.18, 0.125],
      [0.183, -0.1],
      [0.19, -0.36],
    ],
    inside = (x: number, y: number) => {
      const ax = Math.abs(x);
      let hit = false;
      const ring: [number, number][] = [[0, 0.255], [0.035, 0.263], ...half, [0, -0.36]];
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i],
          [xj, yj] = ring[j];
        if (yi > y !== yj > y && ax < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    },
    s = new THREE.Shape();
  s.moveTo(-0.19, -0.36);
  for (const [x, y] of [...half].reverse()) s.lineTo(x, y);
  // (From the hem up the right side, round the neck, and down the left.)
  s.quadraticCurveTo(0.045, 0.255, 0, 0.253);
  s.quadraticCurveTo(-0.045, 0.255, -0.062, 0.3);
  for (const [x, y] of half) s.lineTo(-x, y);
  void inside;
  // Cut into small squares, so it can be puffed out and creased.
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.001, bevelEnabled: false, curveSegments: 10 });
  g.dispose();
  const step = 0.0125,
    front: number[] = [],
    grid = new Map<string, number>(),
    index: number[] = [],
    edge = s.getPoints(10),
    away = (x: number, y: number) => {
      let d = 1;
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i],
          b = edge[i + 1],
          dx = b.x - a.x,
          dy = b.y - a.y,
          t = THREE.MathUtils.clamp(
            ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1),
            0,
            1,
          );
        d = Math.min(d, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
      }
      return d;
    },
    snap = (x: number, y: number) => {
      let best = new THREE.Vector2(x, y),
        d = 1;
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i],
          b = edge[i + 1],
          dx = b.x - a.x,
          dy = b.y - a.y,
          t = THREE.MathUtils.clamp(
            ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1),
            0,
            1,
          ),
          q = new THREE.Vector2(a.x + dx * t, a.y + dy * t),
          e = q.distanceTo(new THREE.Vector2(x, y));
        if (e < d) [d, best] = [e, q];
      }
      return best;
    },
    filled = (i: number, j: number) => inside((i + 0.5) * step, (j + 0.5) * step),
    vertex = (i: number, j: number) => {
      const key = i + ',' + j,
        known = grid.get(key);
      if (known !== undefined) return known;
      let [x, y] = [i * step, j * step];
      const rim = !(filled(i, j) && filled(i - 1, j) && filled(i, j - 1) && filled(i - 1, j - 1));
      if (rim) ({ x, y } = snap(x, y));
      const d = rim ? 0 : away(x, y),
        full = Math.min(1, d / 0.075),
        drape =
          0.008 *
            Math.sin(x * 34 + 2 * wob(x * 3, y * 4)) *
            THREE.MathUtils.smoothstep(0.1 - y, 0, 0.4) +
          0.006 * wob(x * 17 + y * 9, y * 13);
      front.push(x, y, Math.sqrt(1 - (1 - full) ** 2) * (0.042 + drape));
      grid.set(key, front.length / 3 - 1);
      return front.length / 3 - 1;
    };
  for (let j = -30; j < 26; j++)
    for (let i = -25; i < 25; i++)
      if (filled(i, j)) {
        const [a, b, c, d] = [
          vertex(i, j),
          vertex(i + 1, j),
          vertex(i + 1, j + 1),
          vertex(i, j + 1),
        ];
        index.push(a, b, c, a, c, d);
      }
  const one = new THREE.BufferGeometry();
  one.setAttribute('position', new THREE.Float32BufferAttribute(front, 3));
  one.setIndex(index);
  const back = one.clone().scale(1, 1, -0.7),
    order = back.index!;
  for (let i = 0; i < order.count; i += 3) {
    const a = order.getX(i);
    order.setX(i, order.getX(i + 1));
    order.setX(i + 1, a);
  }
  const all = mergeVertices(mergeGeometries([one, back])!, 1e-4);
  all.computeVertexNormals();
  return all;
}

export type Spot = { at: THREE.Vector3; w: number; h: number; from: THREE.Vector3 };

export function giftCase(coarse: boolean) {
  const group = new THREE.Group(),
    roll = dice(77),
    { long, high, deep } = CASE,
    kit = new Kit(coarse ? 20 : 36),
    round = coarse ? 20 : 36;
  group.position.set(HALF, 0, CASE.z);
  group.rotation.y = -Math.PI / 2;

  const BRASS: Finish = [0xa98548, 0.3, 0.9],
    STEEL: Finish = [0xb9babb, 0.28, 0.92],
    WALNUT: Finish = [0x2b1a12, 0.42, 0, 3],
    FELT: Finish = [0x20271f, 0.95, 0],
    matt = (color: number, rough = 0.55): Finish => [color, rough, 0];

  // ---- the case: a walnut foot and back, thin brass posts, shelves of glass
  const foot = 0.3,
    bay = 1.02,
    left = -long / 2,
    split = long / 2 - bay,
    levels = [foot, 0.86, 1.36, 1.86];
  kit.box(WALNUT, long, foot - 0.02, deep, 0, 0, deep / 2, 0.004);
  kit.box(WALNUT, long, 0.1, deep, 0, high, deep / 2, 0.004);
  kit.box(BRASS, long + 0.004, 0.016, deep + 0.006, 0, foot - 0.02, deep / 2, 0.002);
  kit.box(BRASS, long + 0.004, 0.012, deep + 0.006, 0, high - 0.006, deep / 2, 0.002);
  kit.box(FELT, long - 0.01, high - foot, 0.02, 0, foot, 0.011, 0);
  for (const x of [left + 0.009, split, long / 2 - 0.009])
    for (const z of [0.03, deep - 0.009])
      kit.box(BRASS, 0.016, high - foot, 0.016, x, foot, z, 0.002);
  for (const y of levels.slice(1))
    for (const x of [left + 0.02, split - 0.012])
      for (const z of [0.09, deep - 0.08])
        kit.box(BRASS, 0.024, 0.008, 0.012, x, y - 0.017, z, 0.001);
  const mid = (left + split) / 2,
    wide = split - left - 0.03,
    clear = new THREE.MeshStandardMaterial({
      color: 0xd6e8e0,
      roughness: 0.06,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    green = new THREE.MeshStandardMaterial({
      color: 0xa9d3c0,
      emissive: 0x3c7d66,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    }),
    add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      group.add(one);
      return one;
    };
  for (const y of levels.slice(1)) {
    add(
      new THREE.BoxGeometry(wide, 0.01, deep - 0.05),
      clear,
      mid,
      y - 0.005,
      deep / 2,
    ).renderOrder = 1;
    add(new THREE.BoxGeometry(wide, 0.01, 0.002), green, mid, y - 0.005, deep - 0.024);
  }
  // Light from strips behind the front edge, and its glow on the felt.
  const strip = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffe2b4).multiplyScalar(1.7),
    }),
    glow = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float side = smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x);
        gl_FragColor = vec4(vec3(1., .78, .5) * (pow(vUv.y, 2.4) * .3 + .035) * (.55 + .45 * side), 1.); }`,
    });
  const lit = (x: number, w: number, y: number, top: number) => {
    add(new THREE.BoxGeometry(w - 0.06, 0.008, 0.012), strip, x, top - 0.02, deep - 0.045);
    add(new THREE.PlaneGeometry(w, top - y - 0.012), glow, x, (y + top) / 2, 0.024);
  };
  levels.forEach((y, i) => lit(mid, wide, y, levels[i + 1] ?? high));
  const shirts = (split + long / 2) / 2;
  lit(shirts, bay - 0.03, foot, high);
  const pane = add(
    new THREE.PlaneGeometry(long, high - foot),
    clear.clone(),
    0,
    (high + foot) / 2,
    deep,
  );
  (pane.material as THREE.MeshStandardMaterial).opacity = 0.05;
  pane.renderOrder = 4;
  for (const side of [-1, 1]) {
    const flank = add(
      new THREE.PlaneGeometry(deep, high - foot),
      clear,
      (side * long) / 2,
      (high + foot) / 2,
      deep / 2,
    );
    flank.rotation.y = Math.PI / 2;
    flank.renderOrder = 4;
  }

  const spots: Record<string, Spot> = {},
    out = new THREE.Vector3(0, 0.12, 1).normalize(),
    spot = (id: string, x: number, y: number, w: number, h: number) =>
      (spots[id] = { at: new THREE.Vector3(x, y, deep * 0.55), w, h, from: out }),
    /** A blank little card that names what lies there, one day. */
    label = (x: number, y: number) =>
      kit.box(matt(PALETTE.cream, 0.8), 0.07, 0.028, 0.002, x, y, deep - 0.05, 0);

  // ---- tumblers
  {
    const y = levels[2],
      colours = [PALETTE.black, PALETTE.cream, 0, PALETTE.green, PALETTE.maroon];
    colours.forEach((color, i) => {
      const x = mid + (i - 2) * 0.34,
        z = deep * (i % 2 ? 0.42 : 0.56),
        paint: Finish = color ? matt(color, 0.42) : STEEL;
      pot(
        kit,
        paint,
        [
          [0, 0.002],
          [0.031, 0.002],
          [0.033, 0.006],
          [0.0335, 0.012],
          [0.0375, 0.12],
          [0.0425, 0.215],
          [0.043, 0.222],
        ],
        x,
        y,
        z,
      );
      pot(
        kit,
        STEEL,
        [
          [0.0432, 0.221],
          [0.0445, 0.224],
          [0.0445, 0.232],
          [0.043, 0.235],
        ],
        x,
        y,
        z,
      );
      pot(
        kit,
        matt(0x151614, 0.35),
        [
          [0.0425, 0.234],
          [0.0445, 0.237],
          [0.044, 0.251],
          [0.039, 0.256],
          [0.036, 0.252],
          [0, 0.252],
        ],
        x,
        y,
        z,
      );
      kit.box(matt(0x0c0d0c, 0.3), 0.03, 0.006, 0.014, x, y + 0.252, z + 0.018, 0.003);
      kit.add(
        new THREE.CylinderGeometry(0.0034, 0.0034, 0.34, 12).rotateZ(-0.09),
        i % 2 ? STEEL : BRASS,
        x + 0.006,
        y + 0.17 + 0.012,
        z - 0.014,
      );
      label(x, y);
    });
    spot('tumbler', mid, y + 0.14, 1.65, 0.34);
  }

  // ---- stickers, blank, each on its own little easel
  {
    const y = levels[3],
      forms: ((s: THREE.Shape, k: number) => void)[] = [
        (s, k) => void s.absarc(0, 0, 0.066 * k, 0, Math.PI * 2),
        (s, k) => {
          const [a, b, r] = [0.075 * k, 0.052 * k, 0.014 * k];
          s.absarc(a - r, b - r, r, 0, 1.571);
          s.absarc(-a + r, b - r, r, 1.571, 3.142);
          s.absarc(-a + r, -b + r, r, 3.142, 4.712);
          s.absarc(a - r, -b + r, r, 4.712, 6.283);
        },
        (s, k) => {
          for (let i = 0; i <= 60; i++) {
            const t = (i / 60) * Math.PI * 2,
              r = 0.066 * k * (1 + 0.13 * Math.sin(t * 3 + 0.5) + 0.05 * Math.sin(t * 5));
            s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r);
          }
        },
        (s, k) => {
          for (let i = 0; i <= 90; i++) {
            const t = (i / 90) * Math.PI * 2,
              r = 0.064 * k * (1 + 0.09 * Math.abs(Math.cos(t * 5)));
            s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r);
          }
        },
        (s, k) => {
          const [a, b, r] = [0.045 * k, 0.074 * k, 0.045 * k];
          s.absarc(0, b - r, a, 0, Math.PI);
          s.lineTo(-a, -b);
          s.lineTo(a, -b);
        },
      ],
      shades = [
        PALETTE.green,
        PALETTE.sand,
        PALETTE.maroon,
        0x39414c,
        0x7e8f6a,
        PALETTE.black,
        0xc7b691,
      ];
    for (let i = 0; i < 7; i++) {
      const x = mid + (i - 3) * 0.285,
        z = deep * (i % 2 ? 0.4 : 0.55),
        form = forms[i % forms.length],
        lean = -0.2,
        cut = (k: number, thick: number, f: Finish, forward: number) => {
          const s = new THREE.Shape();
          form(s, k);
          kit.add(
            new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 24 })
              .translate(0, 0.09, forward)
              .rotateX(lean),
            f,
            x,
            y + 0.012,
            z,
          );
        };
      cut(1.1, 0.0016, matt(0xf4f1ea, 0.35), 0);
      cut(0.98, 0.0012, matt(shades[i], 0.32), 0.0016);
      for (const side of [-1, 1])
        cord(
          kit,
          BRASS,
          [
            [x + side * 0.03, y, z + 0.03],
            [x + side * 0.02, y + 0.012, z + 0.02],
            [x + side * 0.012, y + 0.12, z - 0.028],
          ],
          0.0016,
        );
      cord(
        kit,
        BRASS,
        [
          [x, y, z - 0.09],
          [x, y + 0.07, z - 0.055],
          [x, y + 0.12, z - 0.028],
        ],
        0.0016,
      );
      label(x, y);
    }
    spot('stiker', mid, y + 0.1, 2, 0.3);
  }

  // ---- bookmarks standing in a block of walnut, their tassels hanging over
  {
    const y = levels[1],
      x0 = mid - wide * 0.25;
    kit.box(WALNUT, 0.82, 0.045, 0.1, x0, y, deep * 0.5, 0.006);
    for (let i = 0; i < 6; i++) {
      const x = x0 + (i - 2.5) * 0.128,
        color = [
          PALETTE.cream,
          PALETTE.green,
          PALETTE.sand,
          PALETTE.maroon,
          PALETTE.black,
          0x7e8f6a,
        ][i],
        s = new THREE.Shape(),
        hole = new THREE.Path(),
        [w, h, r] = [0.0275, 0.19, 0.007];
      s.absarc(w - r, h - r, r, 0, 1.571);
      s.absarc(-w + r, h - r, r, 1.571, 3.142);
      s.lineTo(-w, 0);
      s.lineTo(w, 0);
      hole.absarc(0, h - 0.016, 0.004, 0, Math.PI * 2);
      s.holes.push(hole);
      kit.add(
        new THREE.ExtrudeGeometry(s, { depth: 0.0011, bevelEnabled: false, curveSegments: 8 })
          .rotateX(-0.12)
          .rotateY((roll() - 0.5) * 0.3),
        matt(color, 0.6),
        x,
        y + 0.035,
        deep * 0.5,
      );
      const top = y + 0.035 + 0.172,
        zt = deep * 0.5 - 0.019,
        side = i % 2 ? 1 : -1,
        silk = matt(
          [PALETTE.maroon, PALETTE.sand, PALETTE.green, PALETTE.cream, 0xb08a4a, PALETTE.maroon][i],
          0.75,
        );
      cord(
        kit,
        silk,
        [
          [x, top, zt],
          [x + side * 0.012, top + 0.028, zt + 0.012],
          [x + side * 0.03, top - 0.004, zt + 0.024],
          [x + side * 0.031, top - 0.05, zt + 0.026],
        ],
        0.0013,
      );
      pot(
        kit,
        silk,
        [
          [0, 0.03],
          [0.004, 0.028],
          [0.0045, 0.022],
          [0.0032, 0.018],
          [0.0075, -0.028],
          [0, -0.028],
        ],
        x + side * 0.031,
        top - 0.08,
        zt + 0.026,
      );
    }
    label(x0, y);
    spot('pembatas-buku', x0, y + 0.13, 0.9, 0.32);
  }

  // ---- pins on a sloping cushion
  {
    const y = levels[1],
      x0 = mid + wide * 0.25,
      tilt = -0.62,
      pad = new THREE.BoxGeometry(0.86, 0.3, 0.03).translate(0, 0.15, 0).rotateX(tilt);
    kit.add(pad, matt(0x3a0d13, 0.95), x0, y + 0.01, deep * 0.72);
    const shades = [PALETTE.cream, PALETTE.black, PALETTE.green, PALETTE.maroon, PALETTE.sand];
    for (let i = 0; i < 13; i++) {
      const row = Math.floor(i / 5),
        x = ((i % 5) - (row === 2 ? 1 : 2)) * 0.155 + (row % 2 ? 0.03 : -0.02),
        up = 0.065 + row * 0.085,
        r = i % 3 ? 0.022 : 0.029,
        g = new THREE.LatheGeometry(
          [
            [r * 0.97, 0],
            [r, 0.002],
            [r * 0.88, 0.0055],
            [r * 0.55, 0.0078],
            [0, 0.0085],
          ].map(([a, b]) => new THREE.Vector2(a, b)),
          round,
        )
          .rotateX(Math.PI / 2)
          .translate(x, up, 0.016)
          .rotateX(tilt);
      kit.add(
        g,
        i === 4 || i === 7 ? BRASS : matt(shades[(i * 2) % 5], 0.18),
        x0,
        y + 0.01,
        deep * 0.72,
      );
      const rimmed = new THREE.TorusGeometry(r * 0.99, 0.0011, 6, round)
        .translate(x, up, 0.018)
        .rotateX(tilt);
      kit.add(rimmed, i % 2 ? STEEL : BRASS, x0, y + 0.01, deep * 0.72);
    }
    spot('pin', x0, y + 0.12, 0.95, 0.34);
  }

  // ---- shirts: one on its hanger, others folded underneath and along the foot of the case
  const cloth = new THREE.MeshStandardMaterial({
      color: 0xe6e0d3,
      roughness: 0.96,
      side: THREE.DoubleSide,
    }),
    dark = cloth.clone(),
    worn = shirt(),
    y0 = 1.72;
  dark.color.setHex(0x1d1f1d);
  kit.box(BRASS, bay - 0.05, 0.014, 0.014, shirts, 2.16, deep * 0.5, 0.004);
  for (const [i, x] of [
    [0, shirts - 0.2],
    [1, shirts + 0.2],
  ]) {
    const m = add(worn, i ? dark : cloth, x, y0, deep * (i ? 0.42 : 0.6));
    m.scale.setScalar(1.18);
    m.rotation.y = i ? -0.42 : 0.2;
    m.castShadow = true;
    // Shoulders of wood and a hook of brass.
    const c = Math.cos(m.rotation.y),
      s = Math.sin(m.rotation.y),
      z = m.position.z,
      by = (a: number, b: number): number[] => [x + a * c, y0 + b, z - a * s];
    cord(
      kit,
      WALNUT,
      [by(-0.19, 0.3), by(-0.09, 0.352), by(0, 0.372), by(0.09, 0.352), by(0.19, 0.3)],
      0.011,
    );
    cord(
      kit,
      BRASS,
      [by(0, 0.37), by(0, 0.412), by(0.02, 0.436), by(0.004, 0.462), by(-0.016, 0.444)],
      0.0028,
    );
  }
  const folded = (x: number, y: number, z: number, color: number, k = 1) => {
    // Three layers of cloth, the last one tucked under.
    for (let i = 0; i < 3; i++) {
      const g = new THREE.BoxGeometry(0.25 * k, 0.012, 0.29, 14, 2, 14),
        p = g.attributes.position;
      for (let q = 0; q < p.count; q++) {
        const [a, b, c] = [p.getX(q), p.getY(q), p.getZ(q)],
          rim = Math.min(1, (0.125 * k - Math.abs(a)) / 0.02, (0.145 - Math.abs(c)) / 0.02);
        p.setXYZ(
          q,
          a + 0.002 * wob(c * 20, i + x * 9),
          b * (0.55 + 0.45 * Math.max(0, rim)) + 0.0025 * wob(a * 16 + x * 5, c * 14, i),
          c,
        );
      }
      g.computeVertexNormals();
      kit.add(g, matt(color, 0.95), x + (i - 1) * 0.002, y + 0.007 + i * 0.0125, z);
    }
  };
  for (const [x, list] of [
    [shirts - 0.2, [PALETTE.black, PALETTE.black, PALETTE.cream]],
    [shirts + 0.2, [PALETTE.green, PALETTE.maroon, PALETTE.sand]],
    [mid - 0.75, [PALETTE.cream, PALETTE.cream, PALETTE.cream]],
    [mid - 0.25, [PALETTE.black, PALETTE.black]],
    [mid + 0.25, [PALETTE.green, PALETTE.green, PALETTE.green]],
    [mid + 0.75, [PALETTE.maroon, PALETTE.maroon]],
  ] as [number, number[]][])
    list.forEach((color, i) =>
      folded(x + (roll() - 0.5) * 0.008, levels[0] + i * 0.04, deep * 0.52, color),
    );
  spot('kaos', shirts, 1.55, 0.95, 1.15);
  spot('hadiah', 0, 1.4, long * 0.98, 1.9);

  const made = finished(),
    grain = made.onBeforeCompile;
  // The strips light everything in the case a little, from all sides.
  made.onBeforeCompile = (shader, renderer) => {
    grain.call(made, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight += diffuseColor.rgb * vec3(.2, .175, .14) * (1. - metalnessFactor);\n#include <opaque_fragment>',
    );
  };
  made.customProgramCacheKey = () => 'gifts';
  const goods = new THREE.Mesh(mergeGeometries(kit.parts)!, made);
  goods.castShadow = goods.receiveShadow = true;
  group.add(goods);
  const hits = Object.entries(spots).map(([id, { at, w, h }]) => {
    const all = id === 'hadiah',
      m = add(
        new THREE.BoxGeometry(w, all ? high : h, all ? deep : 0.3),
        new THREE.MeshBasicMaterial({ visible: false }),
        at.x,
        all ? high / 2 : at.y,
        all ? deep / 2 - 0.02 : at.z + 0.06,
      );
    m.name = id;
    return m;
  });
  // The small things do not show in the floor.
  for (const one of [clear, green])
    group.traverse((o) => (o as THREE.Mesh).material === one && o.layers.set(1));
  return {
    group,
    spots,
    hits,
    shiny: [
      [goods.material as THREE.MeshStandardMaterial, 0.45],
      [clear, 0.9],
      [pane.material as THREE.MeshStandardMaterial, 1.2],
      [green, 0.5],
    ] as [THREE.MeshStandardMaterial, number][],
  };
}
