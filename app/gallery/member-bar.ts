import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { finished, Kit, type Finish } from './cameras';
import { cord, pot as turnedPot } from './instruments';
import { marbleOf } from './member-lounge';
import { BAR, HALF, metres, picture, rough, outward } from './member-plan';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// The bar of the Member Room: a counter with a shelf behind it full of syrups, the café's own drinks in
// bottles of a litre, an old lever machine and a grinder with a wheel, glasses, and small figures.
// In its own frame it faces +z, away from the left-hand wall it stands against.

type Row = [number, number][];

export function bar(coarse: boolean) {
  const group = new THREE.Group(),
    roll = dice(1938),
    round = coarse ? 18 : 30,
    kit = new Kit(round),
    // What stands in long rows is turned with fewer sides.
    slim = new Kit(coarse ? 9 : 14),
    glassy = new Kit(coarse ? 10 : 16),
    { long, out, high } = BAR,
    deep = 0.52;
  group.position.set(-HALF, 0, BAR.z);
  group.rotation.y = Math.PI / 2;

  const WALNUT: Finish = [0x3a2317, 0.42, 0, 3],
    UPRIGHT: Finish = [0x3a2317, 0.42, 0, 4],
    DARK: Finish = [0x23150e, 0.5, 0, 3],
    BRASS: Finish = [0xb08a48, 0.27, 0.92],
    COPPER: Finish = [0xa65b38, 0.27, 0.92],
    CHROME: Finish = [0xc9c9ca, 0.16, 0.95],
    IRON: Finish = [0x1c1d1d, 0.45, 0.5],
    RED: Finish = [0x6a101a, 0.3, 0.1],
    matt = (color: number, r = 0.6): Finish => [color, r, 0],
    add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      group.add(one);
      return one;
    };

  // ---- the counter: panelled walnut under a slab of marble, with a rail of brass for the feet
  const front = out - 0.05,
    back = front - deep + 0.08,
    top = high - 0.04;
  kit.box(DARK, long - 0.06, 0.1, deep - 0.14, 0, 0, (front + back) / 2 - 0.02, 0.003);
  kit.box(WALNUT, long - 0.02, top - 0.1, deep - 0.09, 0, 0.1, (front + back) / 2, 0.004);
  const fields = 5,
    wide = (long - 0.08) / fields;
  for (let i = 0; i < fields; i++) {
    const x = (i - (fields - 1) / 2) * wide;
    // A frame around every panel, a moulding of brass, and the raised field.
    for (const side of [-1, 1])
      kit.box(UPRIGHT, 0.07, top - 0.16, 0.03, x + side * (wide / 2 - 0.035), 0.13, front, 0.006);
    kit.box(WALNUT, wide - 0.14, 0.09, 0.03, x, 0.13, front, 0.006);
    kit.box(WALNUT, wide - 0.14, 0.09, 0.03, x, top - 0.12, front, 0.006);
    kit.box(UPRIGHT, wide - 0.24, top - 0.42, 0.022, x, 0.27, front - 0.002, 0.01);
    for (const side of [-1, 1]) {
      kit.box(
        BRASS,
        0.005,
        top - 0.34,
        0.005,
        x + side * (wide / 2 - 0.077),
        0.225,
        front + 0.006,
        0,
      );
      kit.box(BRASS, wide - 0.15, 0.005, 0.005, x, side > 0 ? top - 0.12 : 0.22, front + 0.006, 0);
    }
  }
  kit.add(
    new THREE.CylinderGeometry(0.02, 0.02, long - 0.2, round).rotateZ(Math.PI / 2),
    BRASS,
    0,
    0.2,
    front + 0.13,
  );
  for (let i = 0; i < 4; i++) {
    const x = (i / 3 - 0.5) * (long - 0.5);
    kit.add(
      new THREE.CylinderGeometry(0.011, 0.011, 0.13, 10).rotateX(Math.PI / 2),
      BRASS,
      x,
      0.2,
      front + 0.07,
    );
    kit.add(new THREE.SphereGeometry(0.026, 14, 10), BRASS, x, 0.2, front + 0.13);
  }
  const stone = new THREE.MeshStandardMaterial({
      map: marbleOf(coarse ? 512 : 1024, [226, 221, 212], [203, 198, 190], [150, 143, 135], 0.15),
      roughness: 0.18,
    }),
    slab = add(
      metres(new THREE.BoxGeometry(long + 0.06, 0.04, deep)),
      stone,
      0,
      high - 0.02,
      out - deep / 2,
    );
  slab.castShadow = slab.receiveShadow = true;
  // Three stools of maroon leather.
  for (const x of [0.15, 0.8, 1.38]) {
    const z = out + 0.34;
    pot(
      kit,
      BRASS,
      [
        [0, 0],
        [0.19, 0],
        [0.185, 0.012],
        [0.06, 0.024],
        [0.022, 0.05],
        [0.02, 0.6],
        [0.05, 0.66],
        [0.14, 0.675],
      ],
      x,
      0,
      z,
    );
    kit.add(new THREE.TorusGeometry(0.15, 0.009, 8, round).rotateX(Math.PI / 2), BRASS, x, 0.26, z);
    for (let k = 0; k < 3; k++)
      kit.add(
        new THREE.CylinderGeometry(0.006, 0.006, 0.15, 8)
          .rotateZ(Math.PI / 2)
          .translate(0.075, 0, 0)
          .rotateY((k * Math.PI * 2) / 3),
        BRASS,
        x,
        0.26,
        z,
      );
    pot(
      kit,
      RED,
      [
        [0, 0.67],
        [0.175, 0.67],
        [0.188, 0.69],
        [0.186, 0.72],
        [0.165, 0.738],
        [0.09, 0.742],
        [0, 0.735],
      ],
      x,
      0,
      z,
    );
    kit.add(
      new THREE.TorusGeometry(0.182, 0.005, 6, round).rotateX(Math.PI / 2),
      BRASS,
      x,
      0.676,
      z,
    );
  }

  // ---- the shelf behind it
  const rack = { deep: 0.3, foot: 0.88, top: 2.62, levels: [0.92, 1.42, 1.8, 2.18] },
    fill = long - 0.02;
  kit.box(WALNUT, fill, rack.foot, 0.36, 0, 0, 0.18, 0.004);
  for (let i = 0; i < 6; i++) {
    const w = fill / 6,
      x = (i - 2.5) * w;
    kit.box(UPRIGHT, w - 0.03, rack.foot - 0.16, 0.014, x, 0.1, 0.366, 0.004);
    pot(
      kit,
      BRASS,
      [
        [0, 0.02],
        [0.011, 0.016],
        [0.013, 0.008],
        [0.006, 0],
      ],
      x + (i % 2 ? -1 : 1) * (w / 2 - 0.05),
      0.5,
      0.39,
    );
  }
  kit.box(WALNUT, fill + 0.02, 0.04, 0.4, 0, rack.foot, 0.2, 0.004);
  for (const x of [-fill / 2 + 0.02, -fill / 6, fill / 6, fill / 2 - 0.02])
    kit.box(
      UPRIGHT,
      0.03,
      rack.top - rack.foot - 0.04,
      rack.deep,
      x,
      rack.foot + 0.04,
      rack.deep / 2,
      0.003,
    );
  for (const y of rack.levels.slice(1)) {
    kit.box(WALNUT, fill, 0.028, rack.deep, 0, y - 0.028, rack.deep / 2, 0.003);
    kit.box(BRASS, fill, 0.006, 0.006, 0, y + 0.028, rack.deep - 0.01, 0);
  }
  kit.box(WALNUT, fill + 0.08, 0.07, rack.deep + 0.05, 0, rack.top, rack.deep / 2, 0.01);
  kit.box(DARK, fill, rack.top - rack.foot, 0.012, 0, rack.foot, 0.008, 0);
  const strip = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffd39a).multiplyScalar(1.6),
    }),
    glow = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vUv; void main(){ gl_FragColor = vec4(vec3(1., .66, .34) * (pow(1. - vUv.y, 2.2) * .5 + .05), 1.); }`,
    });
  rack.levels.forEach((y, i) => {
    const up = (rack.levels[i + 1] ?? rack.top) - y - 0.03;
    add(new THREE.BoxGeometry(fill - 0.08, 0.006, 0.01), strip, 0, y + 0.004, 0.03);
    add(new THREE.PlaneGeometry(fill - 0.06, up), glow, 0, y + up / 2, 0.017);
  });

  // ---- bottles: the glass, what is in them, and their labels
  const names = [
      'HAZELNUT',
      'VANILLA',
      'CARAMEL',
      'GULA AREN',
      'ROSE',
      'BUTTERSCOTCH',
      'GREEN APPLE',
      'PEACH',
      'LYCHEE',
      'BLUE CURACAO',
      'IRISH',
      'CINNAMON',
      'KOPI SUSU AREN',
      'COLD BREW',
      'WINDS CHOCOLATE',
      'MATCHA',
      'THAI TEA',
      'LEMON TEA',
    ],
    atlas = picture(1024, 1024, (x) => {
      names.forEach((name, i) => {
        const [cx, cy, w, h] = [(i % 4) * 256, Math.floor(i / 4) * 204, 256, 204],
          own = i >= 12;
        x.fillStyle = own ? '#f3f0e8' : ['#efe5cf', '#e9dcc2', '#f1e9da'][i % 3];
        x.fillRect(cx, cy, w, h);
        x.strokeStyle = own ? '#1b1d1a' : '#7a2430';
        x.lineWidth = 3;
        x.strokeRect(cx + 10, cy + 10, w - 20, h - 20);
        x.fillStyle = own ? '#1b1d1a' : '#4a1a20';
        x.textAlign = 'center';
        x.font = `600 ${own ? 30 : 22}px 'Hanken Grotesk', sans-serif`;
        x.fillText(own ? 'Winds Space' : 'SYRUP', cx + w / 2, cy + 66, w - 44);
        x.font = `700 ${own ? 21 : 29}px 'Hanken Grotesk', sans-serif`;
        x.fillText(name, cx + w / 2, cy + 116, w - 44);
        x.font = `500 18px 'Hanken Grotesk', sans-serif`;
        x.fillText(own ? '1 liter' : '750 ml', cx + w / 2, cy + 156);
      });
    }),
    tags: THREE.BufferGeometry[] = [],
    /** A label around the front of a bottle of radius `r`. */
    tag = (i: number, r: number, h: number, x: number, y: number, z: number, turn: number) => {
      const arc = Math.min(2.3, (h * 1.25) / r),
        g = new THREE.CylinderGeometry(r, r, h, 12, 1, true, -arc / 2, arc).toNonIndexed(),
        uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++)
        uv.setXY(
          k,
          ((i % 4) + uv.getX(k)) / 4,
          1 - ((Math.floor(i / 4) + 1 - uv.getY(k)) * 204) / 1024,
        );
      tags.push(g.rotateY(turn).translate(x, y, z));
    },
    grown = (points: Row, by: number): Row => points.map(([r, y]) => [Math.max(0, r + by), y]);
  const syrup = (i: number, x: number, y: number, z: number) => {
    const colour = [
        0x7a4218, 0xd9b36a, 0x9c5416, 0x4a220d, 0xc4465e, 0xa9681f, 0x7fae2c, 0xe39148, 0xe6ccc0,
        0x1c62b0, 0x5d3115, 0x8a2c14,
      ][i],
      shape: Row = [
        [0, 0.002],
        [0.034, 0.002],
        [0.037, 0.008],
        [0.037, 0.165],
        [0.034, 0.19],
        [0.018, 0.225],
        [0.0145, 0.24],
        [0.0145, 0.285],
      ],
      full = 0.15 + roll() * 0.05;
    pot(glassy, [0xdfe9e2, 0.05, 0], shape, x, y, z);
    pot(
      slim,
      [colour, 0.14, 0],
      [
        ...grown(shape.slice(0, 3), -0.0025),
        [0.0345, Math.min(full, 0.165)],
        [0, Math.min(full, 0.165)],
      ],
      x,
      y + 0.002,
      z,
    );
    tag(i, 0.0376, 0.075, x, y + 0.095, z, (roll() - 0.5) * 0.5);
    if (i % 3)
      // A pump to pour it by the shot.
      for (const [r, h, up] of [
        [0.0165, 0.02, 0.292],
        [0.0045, 0.05, 0.325],
        [0.014, 0.014, 0.352],
      ])
        slim.add(new THREE.CylinderGeometry(r, r, h, 14), matt(0x141413, 0.4), x, y + up, z);
    else slim.add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.03, 16), BRASS, x, y + 0.29, z);
    if (i % 3) slim.box(matt(0x141413, 0.4), 0.01, 0.007, 0.05, x, y + 0.349, z + 0.026, 0.002);
  };
  /** The café's own: a litre in a round flask with a swing top. */
  const litre = (i: number, x: number, y: number, z: number) => {
    const colour = [0xa8764a, 0x1b0d07, 0x4a2515, 0x7f9a4a, 0xcf6c2a, 0xa14b12][i],
      shape: Row = [
        [0, 0.002],
        [0.042, 0.002],
        [0.0455, 0.01],
        [0.0455, 0.17],
        [0.042, 0.196],
        [0.024, 0.232],
        [0.0185, 0.25],
        [0.0185, 0.272],
      ];
    pot(glassy, [0xe4ece6, 0.05, 0], shape, x, y, z);
    pot(
      slim,
      [colour, 0.2, 0],
      [...grown(shape.slice(0, 5), -0.003), [0.024, 0.22], [0, 0.22]],
      x,
      y + 0.002,
      z,
    );
    tag(12 + i, 0.0461, 0.092, x, y + 0.095, z, (roll() - 0.5) * 0.35);
    pot(
      slim,
      matt(0xefeae0, 0.3),
      [
        [0.021, 0.268],
        [0.0215, 0.28],
        [0.016, 0.292],
        [0, 0.295],
      ],
      x,
      y,
      z,
    );
    slim.add(
      new THREE.TorusGeometry(0.0205, 0.0026, 6, 18).rotateX(Math.PI / 2),
      matt(0x8e2a24),
      x,
      y + 0.27,
      z,
    );
    for (const side of [-1, 1])
      cord(
        slim,
        CHROME,
        [
          [x + side * 0.02, y + 0.246, z],
          [x + side * 0.026, y + 0.268, z + 0.006],
          [x + side * 0.012, y + 0.29, z],
        ],
        0.0013,
      );
  };
  const row = (from: number, to: number, n: number, one: (x: number, i: number) => void) => {
    for (let i = 0; i < n; i++) one(from + ((i + 0.5) / n) * (to - from), i);
  };
  const third = fill / 3,
    leftmost = -fill / 2 + 0.04;
  row(leftmost, fill / 2 - 0.04, 24, (x, i) =>
    syrup((i * 5) % 12, x, rack.levels[2], 0.17 + (i % 2) * 0.03),
  );
  for (const [z, shift] of [
    [0.11, 0],
    [0.22, 0.05],
  ])
    row(leftmost, leftmost + third - 0.05, 8, (x, i) =>
      litre((i + (z > 0.2 ? 2 : 0)) % 6, x + shift * 0.6, rack.levels[1], z),
    );
  row(leftmost + third * 2, fill / 2 - 0.04, 8, (x, i) =>
    litre((i * 5 + 1) % 6, x, rack.levels[1], 0.18),
  );

  // ---- glasses, upside down and right side up
  const tumbler: Row = [
      [0, 0.004],
      [0.028, 0.003],
      [0.031, 0.008],
      [0.037, 0.115],
      [0.0355, 0.115],
      [0.03, 0.014],
      [0, 0.013],
    ],
    goblet: Row = [
      [0, 0.002],
      [0.032, 0.002],
      [0.03, 0.006],
      [0.005, 0.012],
      [0.0045, 0.075],
      [0.018, 0.09],
      [0.037, 0.125],
      [0.036, 0.165],
      [0.0345, 0.165],
      [0.0355, 0.126],
      [0.016, 0.093],
      [0, 0.09],
    ];
  row(leftmost + third, leftmost + third * 2 - 0.02, 9, (x, i) =>
    [0.09, 0.2].forEach((z) =>
      pot(glassy, [0xf0f6f2, 0.04, 0], i % 3 === 2 ? goblet : tumbler, x, rack.levels[1], z),
    ),
  );

  // ---- the lever machine: a boiler of copper under an eagle's dome of brass
  {
    const x = 0,
      z = 0.24,
      y = rack.foot + 0.04;
    kit.box(IRON, 0.62, 0.03, 0.32, x, y, z, 0.01);
    kit.box(CHROME, 0.58, 0.012, 0.13, x, y + 0.03, z + 0.09, 0.004);
    for (let i = 0; i < 15; i++)
      kit.box(IRON, 0.02, 0.002, 0.1, x - 0.27 + i * 0.0385, y + 0.041, z + 0.09, 0);
    kit.box(RED, 0.54, 0.13, 0.14, x, y + 0.03, z - 0.07, 0.02);
    kit.add(
      new THREE.CapsuleGeometry(0.088, 0.36, 8, round).rotateZ(Math.PI / 2),
      COPPER,
      x,
      y + 0.255,
      z - 0.04,
    );
    for (const side of [-1, 0, 1])
      kit.add(
        new THREE.TorusGeometry(0.0895, 0.006, 8, round).rotateY(Math.PI / 2),
        BRASS,
        x + side * 0.18,
        y + 0.255,
        z - 0.04,
      );
    for (const side of [-1, 1]) {
      const gx = x + side * 0.12;
      // The group, its handle with the filter, and the lever.
      kit.add(new THREE.CylinderGeometry(0.03, 0.036, 0.07, round), CHROME, gx, y + 0.21, z + 0.08);
      kit.add(new THREE.CylinderGeometry(0.02, 0.02, 0.12, round), CHROME, gx, y + 0.3, z + 0.08);
      kit.add(
        new THREE.CylinderGeometry(0.036, 0.03, 0.028, round),
        CHROME,
        gx,
        y + 0.16,
        z + 0.08,
      );
      kit.add(
        new THREE.CylinderGeometry(0.009, 0.013, 0.12, 12).rotateX(Math.PI / 2 + 0.12),
        matt(0x1a0f0a, 0.35),
        gx,
        y + 0.152,
        z + 0.17,
      );
      cord(
        kit,
        CHROME,
        [
          [gx, y + 0.33, z + 0.08],
          [gx, y + 0.42, z + 0.05],
          [gx, y + 0.5, z + 0.1],
        ],
        0.007,
      );
      kit.add(
        new THREE.CylinderGeometry(0.011, 0.013, 0.09, 14).rotateX(0.7),
        matt(0x1a0f0a, 0.35),
        gx,
        y + 0.53,
        z + 0.128,
      );
      // Cups under the spouts.
      pot(
        kit,
        matt(0xf1ede2, 0.2),
        [
          [0, 0.004],
          [0.017, 0],
          [0.026, 0.02],
          [0.03, 0.045],
          [0.028, 0.045],
          [0.023, 0.02],
          [0, 0.012],
        ],
        gx,
        y + 0.042,
        z + 0.085,
      );
    }
    kit.add(
      new THREE.CylinderGeometry(0.034, 0.034, 0.016, round).rotateX(Math.PI / 2),
      BRASS,
      x,
      y + 0.255,
      z + 0.055,
    );
    kit.add(
      new THREE.CylinderGeometry(0.029, 0.029, 0.003, round).rotateX(Math.PI / 2),
      matt(0xf5f0e2, 0.3),
      x,
      y + 0.255,
      z + 0.064,
    );
    kit.box(matt(0x8c1d1d), 0.002, 0.024, 0.002, x + 0.004, y + 0.252, z + 0.066, 0);
  }

  // ---- the grinder with its wheel
  {
    const x = -fill / 3,
      z = 0.2,
      y = rack.foot + 0.04;
    kit.box(UPRIGHT, 0.2, 0.15, 0.2, x, y, z, 0.006);
    kit.box(WALNUT, 0.23, 0.016, 0.23, x, y, z, 0.004);
    kit.box(WALNUT, 0.23, 0.016, 0.23, x, y + 0.15, z, 0.004);
    kit.box(WALNUT, 0.14, 0.06, 0.012, x, y + 0.035, z + 0.1, 0.004);
    kit.add(new THREE.SphereGeometry(0.01, 12, 9), BRASS, x, y + 0.065, z + 0.115);
    pot(
      kit,
      RED,
      [
        [0.075, 0.166],
        [0.05, 0.18],
        [0.04, 0.24],
        [0.058, 0.262],
      ],
      x,
      y,
      z,
    );
    pot(
      kit,
      BRASS,
      [
        [0.05, 0.258],
        [0.085, 0.32],
        [0.092, 0.35],
        [0.088, 0.352],
        [0.05, 0.268],
      ],
      x,
      y,
      z,
    );
    for (let i = 0; i < 60; i++) {
      const a = roll() * 7,
        r = Math.sqrt(roll()) * 0.075;
      kit.add(
        new THREE.SphereGeometry(0.0065, 6, 5).scale(1, 0.7, 0.7).rotateY(roll() * 6),
        matt(0x2a140a, 0.35),
        x + Math.cos(a) * r,
        y + 0.33 + roll() * 0.012,
        z + Math.sin(a) * r,
      );
    }
    for (const side of [-1, 1]) {
      const wx = x + side * 0.115;
      kit.add(
        new THREE.TorusGeometry(0.115, 0.011, 10, round * 2).rotateY(Math.PI / 2),
        RED,
        wx,
        y + 0.22,
        z,
      );
      for (let k = 0; k < 5; k++)
        kit.add(
          new THREE.CylinderGeometry(0.0055, 0.008, 0.112, 8)
            .translate(0, 0.056, 0)
            .rotateX((k * Math.PI * 2) / 5),
          RED,
          wx,
          y + 0.22,
          z,
        );
      kit.add(new THREE.SphereGeometry(0.019, 14, 10), BRASS, wx, y + 0.22, z);
    }
    kit.add(
      new THREE.CylinderGeometry(0.007, 0.007, 0.25, 10).rotateZ(Math.PI / 2),
      IRON,
      x,
      y + 0.22,
      z,
    );
    pot(
      kit,
      matt(0x1a0f0a, 0.35),
      [
        [0, 0.05],
        [0.012, 0.045],
        [0.014, 0.02],
        [0.007, 0],
      ],
      x + 0.14,
      y + 0.3,
      z,
    );
    // Beside it a jar of beans.
    const jx = x + 0.27;
    pot(
      glassy,
      [0xe6eee8, 0.05, 0],
      [
        [0, 0.002],
        [0.055, 0.002],
        [0.058, 0.01],
        [0.058, 0.17],
        [0.045, 0.19],
        [0.045, 0.2],
      ],
      jx,
      y,
      z,
    );
    pot(
      kit,
      matt(0x2a140a, 0.5),
      [
        [0, 0.004],
        [0.054, 0.004],
        [0.055, 0.14],
        [0, 0.15],
      ],
      jx,
      y,
      z,
    );
    kit.add(new THREE.CylinderGeometry(0.048, 0.048, 0.03, round), WALNUT, jx, y + 0.214, z);
  }

  // ---- figures of our own making, on the top shelf and between the bottles
  const ball = (
      f: Finish,
      r: number,
      x: number,
      y: number,
      z: number,
      sx = 1,
      sy = 1,
      sz = 1,
      turn = 0,
    ) =>
      kit.add(
        new THREE.SphereGeometry(r, r > 0.03 ? round : 12, r > 0.03 ? Math.round(round * 0.7) : 8)
          .scale(sx, sy, sz)
          .rotateZ(turn),
        f,
        x,
        y,
        z,
      ),
    eyes = (x: number, y: number, z: number, apart: number, r: number) => {
      for (const s of [-1, 1]) {
        ball(matt(0x0d0d0d, 0.12), r, x + s * apart, y, z);
        ball(matt(0xffffff, 0.2), r * 0.32, x + s * apart + r * 0.3, y + r * 0.35, z + r * 0.8);
      }
    };
  /** The keeper of the woods: a round little owl-bear under a hat of leaves, with a lantern. */
  const keeper = (x: number, y: number, z: number, k: number) => {
    const moss = matt(0x5f7345, 0.95),
      pale = matt(0xd8cfae, 0.95);
    ball(moss, 0.06 * k, x, y + 0.055 * k, z, 1, 1.05, 0.9);
    ball(pale, 0.045 * k, x, y + 0.045 * k, z + 0.019 * k, 0.95, 1, 0.85);
    ball(moss, 0.047 * k, x, y + 0.125 * k, z + 0.004 * k, 1.08, 0.86, 0.94);
    ball(pale, 0.03 * k, x, y + 0.118 * k, z + 0.024 * k, 1.1, 0.8, 0.8);
    eyes(x, y + 0.128 * k, z + 0.045 * k, 0.017 * k, 0.0058 * k);
    kit.add(
      new THREE.ConeGeometry(0.0045 * k, 0.011 * k, 8).rotateX(2),
      matt(0xc78a2f),
      x,
      y + 0.119 * k,
      z + 0.05 * k,
    );
    for (const s of [-1, 1]) {
      ball(
        moss,
        0.021 * k,
        x + s * 0.056 * k,
        y + 0.066 * k,
        z + 0.014 * k,
        0.7,
        1.5,
        0.8,
        s * 0.35,
      );
      ball(moss, 0.02 * k, x + s * 0.028 * k, y + 0.01 * k, z + 0.026 * k, 1, 0.55, 1.4);
    }
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.SphereGeometry(0.03 * k, 12, 8)
        .scale(0.55, 0.08, 1.25)
        .translate(0, 0, 0.026 * k)
        .rotateX(0.42)
        .rotateY((i / 9) * Math.PI * 2);
      kit.add(leaf, matt(i % 2 ? 0x39612f : 0x4c7a35, 0.7), x, y + 0.17 * k, z);
    }
    kit.add(
      new THREE.CylinderGeometry(0.002 * k, 0.003 * k, 0.022 * k, 6).rotateZ(-0.3),
      matt(0x50652f),
      x + 0.002,
      y + 0.18 * k,
      z,
    );
    cord(
      kit,
      BRASS,
      [
        [x + 0.06 * k, y + 0.05 * k, z + 0.03 * k],
        [x + 0.074 * k, y + 0.054 * k, z + 0.036 * k],
        [x + 0.076 * k, y + 0.042 * k, z + 0.036 * k],
      ],
      0.0014 * k,
    );
    ball([0xffc766, 0.3, 0], 0.012 * k, x + 0.076 * k, y + 0.03 * k, z + 0.036 * k, 1, 1.15, 1);
  };
  /** A cat with a traveller's cape and a bell. */
  const wanderer = (x: number, y: number, z: number, k: number) => {
    const fur = matt(0x3b3f47, 0.85);
    pot(
      kit,
      matt(0x7a2430, 0.9),
      [
        [0.042 * k, 0],
        [0.047 * k, 0.012 * k],
        [0.03 * k, 0.07 * k],
        [0.017 * k, 0.092 * k],
        [0, 0.094 * k],
      ],
      x,
      y,
      z,
    );
    ball(fur, 0.034 * k, x, y + 0.118 * k, z + 0.004 * k, 1.12, 0.92, 0.95);
    ball(matt(0xe8e2d4, 0.85), 0.014 * k, x, y + 0.11 * k, z + 0.028 * k, 1.25, 0.8, 0.7);
    for (const s of [-1, 1]) {
      kit.add(
        new THREE.ConeGeometry(0.0125 * k, 0.03 * k, 12).scale(1, 1, 0.55).rotateZ(-s * 0.32),
        fur,
        x + s * 0.021 * k,
        y + 0.152 * k,
        z,
      );
      kit.add(
        new THREE.ConeGeometry(0.007 * k, 0.018 * k, 10).scale(1, 1, 0.4).rotateZ(-s * 0.32),
        matt(0xc98f86),
        x + s * 0.0205 * k,
        y + 0.149 * k,
        z + 0.006 * k,
      );
    }
    eyes(x, y + 0.122 * k, z + 0.033 * k, 0.013 * k, 0.0048 * k);
    ball(matt(0xc77a72), 0.0028 * k, x, y + 0.114 * k, z + 0.039 * k);
    ball(BRASS, 0.007 * k, x, y + 0.086 * k, z + 0.021 * k);
    cord(
      kit,
      fur,
      [
        [x - 0.02 * k, y + 0.01 * k, z - 0.03 * k],
        [x - 0.06 * k, y + 0.014 * k, z - 0.01 * k],
        [x - 0.066 * k, y + 0.05 * k, z],
        [x - 0.054 * k, y + 0.07 * k, z + 0.004],
      ],
      0.007 * k,
    );
  };
  /** A child of the woods with the cap of a mushroom. */
  const sprout = (x: number, y: number, z: number, k: number, cap: number) => {
    ball(matt(0xeee4cd, 0.85), 0.026 * k, x, y + 0.028 * k, z, 1, 1.15, 0.95);
    pot(
      kit,
      matt(cap, 0.5),
      [
        [0, 0.092 * k],
        [0.022 * k, 0.086 * k],
        [0.043 * k, 0.066 * k],
        [0.049 * k, 0.05 * k],
        [0.044 * k, 0.046 * k],
        [0, 0.05 * k],
      ],
      x,
      y,
      z,
    );
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + k * 3;
      ball(
        matt(0xf3ead6, 0.7),
        0.0056 * k,
        x + Math.cos(a) * 0.031 * k,
        y + 0.076 * k,
        z + Math.sin(a) * 0.031 * k,
        1,
        0.6,
        1,
      );
    }
    eyes(x, y + 0.032 * k, z + 0.0235 * k, 0.009 * k, 0.0034 * k);
  };
  /** A small ship of the air, hung with ropes from its balloon. */
  const airship = (x: number, y: number, z: number, k: number) => {
    kit.box(DARK, 0.09 * k, 0.012 * k, 0.05 * k, x, y, z, 0.003);
    kit.add(
      new THREE.CylinderGeometry(0.0025 * k, 0.0025 * k, 0.05 * k, 8),
      BRASS,
      x,
      y + 0.036 * k,
      z,
    );
    ball(matt(0x8a4d2a, 0.6), 0.03 * k, x, y + 0.068 * k, z, 1.75, 0.55, 0.62);
    kit.box(matt(0xd9b98a), 0.08 * k, 0.004 * k, 0.034 * k, x, y + 0.074 * k, z, 0.001);
    ball(matt(0xe2d3ae, 0.8), 0.05 * k, x, y + 0.142 * k, z, 1.9, 0.82, 0.82);
    for (let i = -2; i <= 2; i++) {
      const at = i * 0.031 * k,
        r = 0.0415 * k * Math.sqrt(1 - (at / (0.096 * k)) ** 2);
      kit.add(
        new THREE.TorusGeometry(r, 0.0016 * k, 6, round).rotateY(Math.PI / 2),
        matt(0x8c2a2a),
        x + at,
        y + 0.142 * k,
        z,
      );
      for (const s of [-1, 1])
        cord(
          kit,
          BRASS,
          [
            [x + at, y + 0.115 * k, z + s * r * 0.8],
            [x + at * 0.8, y + 0.076 * k, z + s * 0.017 * k],
          ],
          0.0007 * k,
        );
    }
    for (const a of [0, 2.1, 4.2])
      kit.add(
        new THREE.BoxGeometry(0.03 * k, 0.026 * k, 0.002 * k)
          .translate(-0.092 * k, 0.026 * k, 0)
          .rotateX(a),
        matt(0x8c2a2a),
        x,
        y + 0.142 * k,
        z,
      );
    for (let i = 0; i < 4; i++)
      kit.add(
        new THREE.BoxGeometry(0.002 * k, 0.026 * k, 0.006 * k)
          .translate(0, 0.013 * k, 0)
          .rotateX((i * Math.PI) / 2 + 0.4),
        BRASS,
        x + 0.057 * k,
        y + 0.068 * k,
        z,
      );
  };
  /** A cottage under a hat of thatch, leaning a little. */
  const cottage = (x: number, y: number, z: number, k: number) => {
    pot(
      kit,
      matt(0x6d7d4a, 1),
      [
        [0.07 * k, 0],
        [0.066 * k, 0.012 * k],
        [0, 0.016 * k],
      ],
      x,
      y,
      z,
    );
    kit.add(
      new THREE.CylinderGeometry(0.03 * k, 0.034 * k, 0.07 * k, 14),
      matt(0xddd0b4, 0.95),
      x,
      y + 0.045 * k,
      z,
    );
    kit.add(
      new THREE.ConeGeometry(0.052 * k, 0.075 * k, 16).rotateZ(0.1),
      matt(0x8b5a35, 0.95),
      x,
      y + 0.112 * k,
      z,
    );
    kit.box(
      matt(0x5a2a1a),
      0.017 * k,
      0.032 * k,
      0.004 * k,
      x,
      y + 0.012 * k,
      z + 0.032 * k,
      0.002,
    );
    ball([0xffcf7a, 0.4, 0], 0.0065 * k, x + 0.018 * k, y + 0.05 * k, z + 0.027 * k, 1, 1, 0.4);
    kit.box(matt(0x8d8778), 0.01 * k, 0.03 * k, 0.01 * k, x + 0.026 * k, y + 0.1 * k, z, 0.001);
  };
  {
    const y = rack.levels[3],
      z = 0.17;
    keeper(-1.38, y, z, 1.5);
    sprout(-1.2, y, z + 0.03, 1.2, 0xa5322c);
    sprout(-1.1, y, z - 0.01, 0.9, 0xb98a4a);
    cottage(-0.84, y, z, 1.5);
    airship(-0.32, y, z, 1.6);
    wanderer(0.08, y, z, 1.6);
    keeper(0.36, y, z + 0.02, 1.05);
    cottage(0.75, y, z, 1.2);
    wanderer(0.98, y, z + 0.02, 1.2);
    airship(1.32, y, z, 1.25);
    // The kettle, moka pot and scale stay in reach on the worktop.
    const w = rack.foot + 0.04,
      mx = fill / 3 - 0.08;
    pot(
      kit,
      CHROME,
      [
        [0, 0.002],
        [0.05, 0.002],
        [0.036, 0.075],
        [0.034, 0.085],
        [0.05, 0.165],
        [0.046, 0.172],
        [0.012, 0.186],
        [0, 0.188],
      ],
      mx,
      w,
      0.2,
    );
    ball(matt(0x15110f, 0.4), 0.011, mx, w + 0.195, 0.2);
    cord(
      kit,
      matt(0x15110f, 0.4),
      [
        [mx + 0.043, w + 0.155, 0.2],
        [mx + 0.085, w + 0.15, 0.2],
        [mx + 0.082, w + 0.09, 0.2],
      ],
      0.007,
    );
    const kx = mx + 0.28;
    pot(
      kit,
      COPPER,
      [
        [0, 0.002],
        [0.07, 0.002],
        [0.074, 0.012],
        [0.052, 0.12],
        [0.034, 0.13],
        [0, 0.14],
      ],
      kx,
      w,
      0.2,
    );
    ball(matt(0x1a0f0a, 0.4), 0.011, kx, w + 0.148, 0.2);
    cord(
      kit,
      COPPER,
      [
        [kx + 0.06, w + 0.03, 0.2],
        [kx + 0.11, w + 0.05, 0.2],
        [kx + 0.105, w + 0.12, 0.2],
        [kx + 0.135, w + 0.135, 0.2],
      ],
      0.006,
    );
    cord(
      kit,
      matt(0x1a0f0a, 0.4),
      [
        [kx - 0.045, w + 0.12, 0.2],
        [kx - 0.12, w + 0.125, 0.2],
        [kx - 0.12, w + 0.04, 0.2],
      ],
      0.008,
    );
    keeper(kx + 0.27, w, 0.2, 1.2);
    // A glass, a bar cloth and a small bell on the counter.
    const c = high,
      cz = out - 0.2;
    pot(glassy, [0xf0f6f2, 0.04, 0], tumbler, 0.62, c, cz - 0.08);
    pot(glassy, [0xf0f6f2, 0.04, 0], tumbler, 0.74, c, cz - 0.12);
    pot(
      kit,
      BRASS,
      [
        [0.045, 0],
        [0.046, 0.006],
        [0.038, 0.012],
        [0.034, 0.03],
        [0.02, 0.046],
        [0.006, 0.05],
        [0.006, 0.056],
        [0, 0.058],
      ],
      1.3,
      c,
      cz - 0.1,
    );
    wanderer(1.05, c, cz - 0.1, 0.95);
  }

  // ---- lamps over the counter
  const bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcf94).multiplyScalar(2) });
  for (const x of [-0.95, 0.05, 1.05]) {
    kit.add(new THREE.CylinderGeometry(0.004, 0.004, 1.86, 6), IRON, x, 3.17, out - 0.3);
    pot(
      kit,
      RED,
      [
        [0.012, 0.16],
        [0.03, 0.15],
        [0.045, 0.11],
        [0.13, 0.03],
        [0.142, 0],
        [0.139, 0],
        [0.126, 0.03],
        [0.04, 0.107],
        [0, 0.12],
      ],
      x,
      2.1,
      out - 0.3,
    );
    kit.add(
      new THREE.TorusGeometry(0.141, 0.004, 6, round).rotateX(Math.PI / 2),
      BRASS,
      x,
      2.1,
      out - 0.3,
    );
    add(new THREE.SphereGeometry(0.034, 14, 10), bulb, x, 2.13, out - 0.3);
  }

  const goods = add(mergeGeometries([...kit.parts, ...slim.parts])!, finished());
  goods.castShadow = goods.receiveShadow = true;
  const bottles = finished();
  bottles.transparent = true;
  bottles.opacity = 0.2;
  bottles.depthWrite = false;
  bottles.side = THREE.DoubleSide;
  add(mergeGeometries(glassy.parts)!, bottles).renderOrder = 1;
  const labels = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.8 });
  add(mergeGeometries(tags)!, labels);
  void rough;
  return {
    group,
    /** Where the sheet of paper lies, in the frame of the bar. */
    sheet: new THREE.Vector3(-0.72, high, out - 0.23),
    /** The lamp above it. */
    lamp: new THREE.Vector3(-0.72, 2.02, out - 0.1),
    shiny: [
      [goods.material as THREE.MeshStandardMaterial, 0.55],
      [bottles, 2.6],
      [stone, 0.4],
      [labels, 0.1],
    ] as [THREE.MeshStandardMaterial, number][],
  };
}
