import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finished, Kit, ROUGH, WOOD_X, WOOD_Z, type Finish } from './cameras';
import { HALF, HIGH, picture } from './member-plan';

// What stands about in a workshop where shirts are printed: the press itself, a chest of tools, a
// drum, a fan in the wall, a cabinet with fuses, crates, steel beams and the pipes under the ceiling.

const IRON: Finish = [0x1b1a19, 0.45, 0.55],
  STEEL: Finish = [0xa9a7a1, 0.32, 0.85],
  ZINC: Finish = [0x858786, 0.45, 0.7],
  RED: Finish = [0x7d1f17, 0.38, 0.15],
  RUBBER: Finish = [0x121211, 0.85, 0],
  YELLOW: Finish = [0xc9971f, 0.5, 0.05],
  BRASS: Finish = [0xa98548, 0.3, 0.85];

type P3 = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);
/** Things one builds from: rods between two points, bolts, bent pipes. They land in a kit, moved by `at`. */
export function workshop(kit: Kit, at = new THREE.Matrix4()) {
  const add = (g: THREE.BufferGeometry, f: Finish) => kit.add(g.applyMatrix4(at), f),
    box = (
      f: Finish,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      r = 0.003,
    ) => {
      const one = new Kit(kit.round, 2);
      one.box(f, w, h, d, x, y, z, r);
      for (const g of one.parts) kit.parts.push(g.applyMatrix4(at));
    },
    rod = (f: Finish, a: P3, b: P3, r: number, round = 14) => {
      const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)],
        way = q.clone().sub(p),
        long = way.length();
      add(
        new THREE.CylinderGeometry(r, r, long, round)
          .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way.normalize()))
          .translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2),
        f,
      );
    },
    /** A hexagonal head on its washer, looking along `n`. */
    bolt = (x: number, y: number, z: number, n: P3, r = 0.007, f: Finish = STEEL) => {
      const turn = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...n));
      for (const [size, high, up, round] of [
        [1.45, 0.25, 0.12, 14],
        [1, 0.75, 0.55, 6],
      ])
        add(
          new THREE.CylinderGeometry(r * size, r * size, r * high, round)
            .translate(0, r * up, 0)
            .applyQuaternion(turn)
            .translate(x, y, z),
          f,
        );
    },
    turned = (
      f: Finish,
      points: number[][],
      x: number,
      y: number,
      z: number,
      way: P3 = [0, 1, 0],
    ) =>
      add(
        new THREE.LatheGeometry(
          points.map(([a, b]) => new THREE.Vector2(a, b)),
          kit.round,
        )
          .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...way)))
          .translate(x, y, z),
        f,
      ),
    /** A pipe through these points: elbows at its corners, a collar on either side of each. */
    pipe = (f: Finish, points: P3[], r: number) => {
      points.forEach((p, i) => {
        if (i) rod(f, points[i - 1], p, r);
        if (!i || i === points.length - 1) return;
        add(new THREE.SphereGeometry(r * 1.32, 14, 10).translate(...p), f);
        for (const other of [points[i - 1], points[i + 1]]) {
          const to = new THREE.Vector3(...other).sub(new THREE.Vector3(...p)).normalize(),
            c = new THREE.Vector3(...p);
          rod(
            f,
            c
              .clone()
              .addScaledVector(to, r * 0.6)
              .toArray() as P3,
            c
              .clone()
              .addScaledVector(to, r * 2.4)
              .toArray() as P3,
            r * 1.32,
          );
        }
      });
    },
    cable = (f: Finish, points: P3[], r: number, n = 24) =>
      add(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
          n,
          r,
          7,
        ),
        f,
      );
  return { add, box, rod, bolt, turned, pipe, cable };
}

const place = (x: number, y: number, z: number, turn = 0) =>
  new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(turn));

/** Signs, dials and labels, drawn on one sheet of four by two fields. */
const labels = (n: number) =>
  picture(n, n / 2, (x) => {
    x.scale(n / 1024, n / 1024);
    const field = (i: number, ground: string, draw: () => void) => {
      x.save();
      x.translate((i % 4) * 256, Math.floor(i / 4) * 256);
      x.beginPath();
      x.rect(0, 0, 256, 256);
      x.clip();
      x.fillStyle = ground;
      x.fillRect(0, 0, 256, 256);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      draw();
      x.restore();
    };
    field(0, '#d9a21f', () => {
      // High voltage.
      x.fillStyle = x.strokeStyle = '#16130f';
      x.lineWidth = 12;
      x.strokeRect(14, 14, 228, 228);
      x.beginPath();
      x.moveTo(146, 34);
      x.lineTo(86, 122);
      x.lineTo(124, 122);
      x.lineTo(104, 184);
      x.lineTo(172, 90);
      x.lineTo(132, 90);
      x.fill();
      x.font = '800 30px Arial, sans-serif';
      x.fillText('AWAS LISTRIK', 128, 212);
    });
    field(1, '#e7e1d2', () => {
      // A gauge.
      x.strokeStyle = x.fillStyle = '#1b1917';
      for (let i = 0; i <= 30; i++) {
        const a = (0.75 + (i / 30) * 1.5) * Math.PI,
          far = i % 5 ? 92 : 80;
        x.lineWidth = i % 5 ? 3 : 6;
        x.beginPath();
        x.moveTo(128 + Math.cos(a) * far, 128 + Math.sin(a) * far);
        x.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
        x.stroke();
      }
      x.font = '700 26px Arial, sans-serif';
      x.fillText('bar', 128, 180);
      x.strokeStyle = '#a02a1c';
      x.lineWidth = 7;
      x.beginPath();
      x.moveTo(112, 146);
      x.lineTo(186, 76);
      x.stroke();
      x.beginPath();
      x.arc(128, 131, 11, 0, 7);
      x.fill();
    });
    field(2, '#a8835a', () => {
      // The side of a crate.
      x.fillStyle = 'rgba(28,18,10,.86)';
      x.font = '900 48px Arial Black, Arial, sans-serif';
      x.fillText('WINDS', 128, 84);
      x.fillText('LAB', 128, 134);
      x.font = '700 21px Arial, sans-serif';
      x.fillText('KAOS  24S  PANGKEP', 128, 186);
    });
    field(3, '#c9971f', () => {
      x.fillStyle = '#171511';
      for (let i = -2; i < 6; i++) {
        x.beginPath();
        x.moveTo(i * 64, 256);
        x.lineTo(i * 64 + 32, 256);
        x.lineTo(i * 64 + 160, 0);
        x.lineTo(i * 64 + 128, 0);
        x.fill();
      }
    });
    field(4, '#e9e4d8', () => {
      // The platen, ready for the next colour: a print half done.
      x.strokeStyle = '#5c3a26';
      x.lineWidth = 5;
      x.beginPath();
      x.arc(128, 112, 52, 0, 7);
      x.stroke();
      x.beginPath();
      for (let i = 0; i <= 60; i++) x.lineTo(56 + i * 2.4, 128 + 13 * Math.sin(i * 0.33));
      x.stroke();
      x.fillStyle = '#5c3a26';
      x.font = '800 32px Arial, sans-serif';
      x.fillText('WINDS LAB', 128, 204);
    });
    field(5, '#7d1f17', () => {
      x.fillStyle = '#efe7d8';
      x.font = '800 40px Arial, sans-serif';
      x.fillText('APAR', 128, 60);
      x.fillRect(30, 92, 196, 5);
      x.font = '600 21px Arial, sans-serif';
      ['1. Tarik pin', '2. Arahkan', '3. Tekan tuas'].forEach((t, i) =>
        x.fillText(t, 128, 126 + i * 36),
      );
    });
    field(6, '#23221f', () => {
      x.fillStyle = '#d8d2c4';
      x.font = '800 30px Arial, sans-serif';
      x.fillText('STUDIO SABLON', 128, 100);
      x.font = '600 20px Arial, sans-serif';
      x.fillText('Winds Laboratory', 128, 142);
    });
    field(7, '#2c4a63', () => {
      x.fillStyle = '#e9e4d8';
      x.font = '800 44px Arial, sans-serif';
      x.fillText('TINTA', 128, 104);
      x.font = '600 26px Arial, sans-serif';
      x.fillText('plastisol 1 kg', 128, 156);
    });
  });

export function props(coarse: boolean) {
  const group = new THREE.Group(),
    kit = new Kit(coarse ? 18 : 30, 2),
    shown: THREE.BufferGeometry[] = [],
    /** One field of the sheet, on a flat shape. */
    label = (g: THREE.BufferGeometry, i: number, at: THREE.Matrix4) => {
      const uv = g.attributes.uv;
      for (let q = 0; q < uv.count; q++)
        uv.setXY(q, ((i % 4) + uv.getX(q)) / 4, (1 - Math.floor(i / 4) + uv.getY(q)) / 2);
      shown.push((g.index ? g.toNonIndexed() : g).applyMatrix4(at));
    };

  // ---- the press: four arms with a screen in each over four boards, on one post
  {
    const at = place(-2.12, 0, -1.02, 0.5),
      w = workshop(kit, at);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4,
        [c, s] = [Math.cos(a), Math.sin(a)];
      w.rod(IRON, [0, 0.1, 0], [c * 0.42, 0.035, s * 0.42], 0.028);
      w.turned(
        RUBBER,
        [
          [0, 0],
          [0.036, 0],
          [0.036, 0.022],
          [0, 0.026],
        ],
        c * 0.42,
        0,
        s * 0.42,
      );
      w.bolt(c * 0.12, 0.112, s * 0.12, [0, 1, 0], 0.009);
    }
    w.rod(RED, [0, 0.06, 0], [0, 0.8, 0], 0.058, 30);
    for (const y of [0.12, 0.7])
      w.turned(
        IRON,
        [
          [0.058, 0],
          [0.082, 0],
          [0.082, 0.03],
          [0.058, 0.03],
        ].reverse(),
        0,
        y,
        0,
      );
    w.turned(
      STEEL,
      [
        [0, 0],
        [0.15, 0],
        [0.15, 0.022],
        [0.06, 0.03],
        [0.05, 0.13],
        [0, 0.13],
      ],
      0,
      0.8,
      0,
    );
    w.turned(
      RED,
      [
        [0, 0],
        [0.12, 0],
        [0.12, 0.05],
        [0.05, 0.06],
        [0.03, 0.1],
        [0, 0.1],
      ],
      0,
      0.95,
      0,
    );
    for (let i = 0; i < 4; i++) {
      const spin = new THREE.Matrix4().multiplyMatrices(at, place(0, 0, 0, (i / 4) * Math.PI * 2)),
        k = workshop(kit, spin);
      // The arm below with its board, a shirt drawn over two of them.
      k.box(IRON, 0.04, 0.035, 0.42, 0, 0.8, 0.3, 0.004);
      k.box([0x8c6a45, 0.6, 0, WOOD_Z], 0.36, 0.018, 0.46, 0, 0.838, 0.58, 0.007);
      k.box(ZINC, 0.1, 0.008, 0.16, 0, 0.83, 0.42, 0.001);
      for (const x of [-0.036, 0.036])
        for (const z of [0.37, 0.47]) k.bolt(x, 0.83, z, [0, -1, 0], 0.005);
      if (i % 2 === 0) {
        k.box([i ? 0x2a2a2c : 0xd9d3c6, 0.95, 0, 6], 0.375, 0.024, 0.45, 0, 0.836, 0.585, 0.01);
        if (!i)
          label(
            new THREE.PlaneGeometry(0.26, 0.26).rotateX(-Math.PI / 2),
            4,
            new THREE.Matrix4().multiplyMatrices(
              spin,
              new THREE.Matrix4().makeTranslation(0, 0.8612, 0.6),
            ),
          );
      }
      // The arm above is up, its springs tight: a frame of ash with mesh in it.
      const lift = new THREE.Matrix4()
          .makeTranslation(0, 1, 0.13)
          .multiply(new THREE.Matrix4().makeRotationX(i ? -0.3 : -0.1)),
        m = workshop(kit, new THREE.Matrix4().multiplyMatrices(spin, lift));
      m.box(STEEL, 0.034, 0.03, 0.26, 0, -0.015, 0.1, 0.003);
      m.box(IRON, 0.3, 0.032, 0.036, 0, -0.018, 0.22, 0.004);
      for (const x of [-0.11, 0.11]) {
        m.rod(STEEL, [x, 0.014, 0.22], [x, 0.05, 0.22], 0.006, 10);
        m.turned(
          RUBBER,
          [
            [0, 0],
            [0.018, 0],
            [0.018, 0.012],
            [0, 0.014],
          ],
          x,
          0.045,
          0.22,
        );
        // A spring to the head.
        for (let q = 0; q < (coarse ? 6 : 12); q++)
          m.add(
            new THREE.TorusGeometry(0.009, 0.0018, 5, 10).translate(
              x * 0.35,
              0.028,
              0.0 + q * 0.012,
            ),
            STEEL,
          );
      }
      const ash: Finish = [0xb08a5c, 0.55, 0, WOOD_X];
      for (const [bw, bd, x, z] of [
        [0.42, 0.035, 0, 0.255],
        [0.42, 0.035, 0, 0.745],
        [0.035, 0.46, -0.1925, 0.5],
        [0.035, 0.46, 0.1925, 0.5],
      ])
        m.box(ash, bw, 0.032, bd, x, -0.02, z, 0.003);
      m.box(
        [[0x9fb08a, 0xb9b29c, 0x9fb08a, 0xa89f90][i], 0.7, 0],
        0.352,
        0.0015,
        0.46,
        0,
        -0.017,
        0.5,
        0,
      );
      m.box([0x5c3a26, 0.5, 0], 0.22, 0.003, 0.05, 0, -0.0155, 0.33, 0);
      // The squeegee lies in the screen.
      if (i < 2) {
        m.box([0x9a6a42, 0.5, 0, WOOD_X], 0.24, 0.075, 0.022, 0.01, -0.006, 0.4, 0.006);
        m.box([0xc9b27c, 0.6, 0], 0.24, 0.014, 0.008, 0.01, -0.016, 0.4, 0);
      }
    }
    // Pots of ink on the floor beside it, one with a spatula.
    for (const [x, z, h, colour, i] of [
      [0.72, 0.62, 0.16, 0x2c4a63, 0],
      [0.9, 0.5, 0.16, 0x7d1f17, 1],
      [0.79, 0.45, 0.13, 0xd9d3c6, 2],
    ] as const) {
      w.turned(
        [colour, 0.4, 0.1],
        [
          [0, 0],
          [0.068, 0],
          [0.07, 0.004],
          [0.07, h - 0.012],
          [0.074, h - 0.01],
          [0.074, h],
          [0.062, h],
          [0.06, h - 0.016],
          [0, h - 0.018],
        ],
        x,
        0.01,
        z,
      );
      w.turned(
        [[0x5c3a26, 0xc9971f, 0x1b1a19][i], 0.25, 0],
        [
          [0, 0],
          [0.061, 0],
        ].reverse(),
        x,
        0.01 + h - 0.014,
        z,
      );
      w.cable(
        STEEL,
        [
          [x - 0.072, h * 0.8, z],
          [x - 0.06, h * 0.45, z + 0.06],
          [x + 0.06, h * 0.45, z + 0.06],
          [x + 0.072, h * 0.8, z],
        ],
        0.0018,
      );
    }
    w.rod(STEEL, [0.72, 0.1, 0.62], [0.79, 0.3, 0.58], 0.005, 8);
    label(
      new THREE.PlaneGeometry(0.09, 0.09),
      7,
      new THREE.Matrix4().multiplyMatrices(at, place(0.72, 0.09, 0.691)),
    );
    // Yellow lines on the floor: up to here, please.
    for (const [bw, bd, x, z] of [
      [2.06, 0.05, -2.12, -0.46 + 0.05],
      [0.05, 1.24, -1.09, -1.03],
    ])
      kit.box([0xb88a1c, 0.7, 0], bw, 0.0016, bd, x, 0.0075, z, 0);
  }

  // ---- the chest of tools on wheels, against the left wall past the sofa
  {
    const at = place(-HALF + 0.27, 0, -6.16, Math.PI / 2),
      w = workshop(kit, at),
      [W, D] = [0.7, 0.44];
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const [a, b] = [x * (W / 2 - 0.07), z * (D / 2 - 0.06)];
        w.add(
          new THREE.CylinderGeometry(0.05, 0.05, 0.028, 24)
            .rotateZ(Math.PI / 2)
            .translate(a, 0.055, b),
          RUBBER,
        );
        w.add(
          new THREE.CylinderGeometry(0.022, 0.022, 0.034, 16)
            .rotateZ(Math.PI / 2)
            .translate(a, 0.055, b),
          STEEL,
        );
        for (const s of [-1, 1]) w.box(ZINC, 0.004, 0.07, 0.04, a + s * 0.02, 0.05, b, 0);
        w.box(ZINC, 0.07, 0.006, 0.07, a, 0.118, b, 0.001);
      }
    w.box(RED, W, 0.7, D, 0, 0.125, 0, 0.012);
    let y = 0.15;
    for (const h of [0.17, 0.13, 0.1, 0.1, 0.075, 0.07]) {
      w.box([0x8c241b, 0.34, 0.15], W - 0.05, h - 0.008, 0.012, 0, y, D / 2, 0.004);
      w.box(STEEL, W - 0.09, 0.014, 0.018, 0, y + h - 0.034, D / 2 + 0.012, 0.004);
      w.box(IRON, 0.06, 0.018, 0.002, -W / 2 + 0.08, y + h * 0.35, D / 2 + 0.007, 0);
      y += h;
    }
    w.turned(
      STEEL,
      [
        [0, 0],
        [0.012, 0],
        [0.012, 0.006],
        [0, 0.008],
      ]
        .reverse()
        .map(([a, b]) => [a, b]),
      W / 2 - 0.06,
      0.79,
      D / 2 + 0.005,
      [0, 0, 1],
    );
    w.box(RUBBER, W + 0.01, 0.018, D + 0.01, 0, 0.825, 0, 0.005);
    // A handle at its side.
    w.cable(
      STEEL,
      [
        [W / 2, 0.6, -0.14],
        [W / 2 + 0.05, 0.6, -0.14],
        [W / 2 + 0.055, 0.6, 0],
        [W / 2 + 0.05, 0.6, 0.14],
        [W / 2, 0.6, 0.14],
      ],
      0.009,
    );
    // On it: a vice, a hammer, spanners in a row and a tin of brushes.
    const t = 0.843;
    w.box([0x2c4a63, 0.4, 0.35], 0.09, 0.035, 0.11, -0.22, t, 0.06, 0.008);
    w.box([0x2c4a63, 0.4, 0.35], 0.055, 0.075, 0.05, -0.22, t + 0.03, 0.02, 0.008);
    w.box([0x2c4a63, 0.4, 0.35], 0.055, 0.075, 0.034, -0.22, t + 0.03, 0.125, 0.008);
    for (const z of [0.05, 0.104]) w.box(STEEL, 0.075, 0.022, 0.007, -0.22, t + 0.084, z, 0.001);
    w.rod(STEEL, [-0.22, t + 0.055, 0.1], [-0.22, t + 0.055, 0.2], 0.009, 12);
    w.rod(STEEL, [-0.27, t + 0.055, 0.19], [-0.17, t + 0.055, 0.19], 0.004, 8);
    w.rod([0x9a6a42, 0.5, 0, WOOD_X], [-0.05, t + 0.014, 0.13], [0.2, t + 0.014, 0.1], 0.012, 12);
    w.rod(STEEL, [-0.056, t + 0.016, 0.085], [-0.045, t + 0.016, 0.18], 0.014, 14);
    for (let i = 0; i < 5; i++) {
      const [x, l] = [0.0 + i * 0.052, 0.15 - i * 0.015];
      w.box(STEEL, 0.011, 0.005, l, x, t, -0.08, 0.002);
      for (const s of [-1, 1])
        w.add(
          new THREE.TorusGeometry(0.011, 0.004, 6, 16, s > 0 ? 6.3 : 4.6)
            .rotateX(Math.PI / 2)
            .translate(x, t + 0.003, -0.08 + (s * l) / 2),
          STEEL,
        );
    }
    w.turned(
      ZINC,
      [
        [0, 0],
        [0.042, 0],
        [0.042, 0.1],
        [0.038, 0.1],
        [0.038, 0.01],
        [0, 0.01],
      ],
      0.28,
      t,
      0.1,
    );
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      w.rod(
        [[0x9a6a42, 0xc9971f, 0x7d1f17][i % 3], 0.5, 0],
        [0.28 + Math.cos(a) * 0.015, t + 0.02, 0.1 + Math.sin(a) * 0.015],
        [0.28 + Math.cos(a) * 0.035, t + 0.17 + 0.02 * Math.sin(i * 4), 0.1 + Math.sin(a) * 0.035],
        0.005,
        8,
      );
    }
  }

  // ---- a drum of oil in the corner, with a lamp for the work beside it
  {
    const w = workshop(kit, place(-HALF + 0.36, 0, -6.98, 0.4)),
      BLUE: Finish = [0x274457, 0.45, 0.25],
      side: number[][] = [
        [0, 0.01],
        [0.27, 0.01],
        [0.288, 0],
        [0.29, 0.02],
        [0.28, 0.03],
      ];
    for (const y of [0.3, 0.58])
      side.push([0.28, y - 0.025], [0.291, y - 0.01], [0.291, y + 0.01], [0.28, y + 0.025]);
    for (const y of [0.1, 0.15, 0.2, 0.68, 0.73, 0.78])
      side.push([0.28, y - 0.01], [0.284, y], [0.28, y + 0.01]);
    side.sort((a, b) => (a[0] === 0 ? -1 : b[0] === 0 ? 1 : a[1] - b[1]));
    w.turned(
      BLUE,
      [...side, [0.28, 0.85], [0.29, 0.86], [0.29, 0.88], [0.272, 0.88], [0.27, 0.862], [0, 0.862]],
      0,
      0,
      0,
    );
    for (const [x, z, r] of [
      [0.17, 0.08, 0.034],
      [-0.19, -0.03, 0.02],
    ]) {
      w.turned(
        BRASS,
        [
          [0, 0],
          [r, 0],
          [r, 0.008],
          [r * 0.7, 0.013],
          [0, 0.013],
        ],
        x,
        0.862,
        z,
      );
      w.box(BRASS, r * 1.1, 0.006, 0.006, x, 0.875, z, 0.001);
    }
    // The lamp in its cage.
    const y = 0.863;
    w.turned(
      YELLOW,
      [
        [0, 0],
        [0.05, 0],
        [0.05, 0.03],
        [0.03, 0.045],
        [0, 0.045],
      ],
      0,
      y,
      0,
    );
    w.turned(
      [0xf2e3c4, 0.3, 0],
      [
        [0, 0],
        [0.026, 0],
        [0.034, 0.04],
        [0.03, 0.085],
        [0, 0.105],
      ],
      0,
      y + 0.045,
      0,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2,
        [c, s] = [Math.cos(a), Math.sin(a)];
      w.cable(
        STEEL,
        [
          [c * 0.044, y + 0.03, s * 0.044],
          [c * 0.056, y + 0.09, s * 0.056],
          [c * 0.04, y + 0.155, s * 0.04],
          [0, y + 0.175, 0],
        ],
        0.0019,
        12,
      );
    }
    for (const [h, r] of [
      [0.065, 0.053],
      [0.115, 0.053],
    ])
      w.add(
        new THREE.TorusGeometry(r, 0.0019, 6, 28).rotateX(Math.PI / 2).translate(0, y + h, 0),
        STEEL,
      );
    w.add(new THREE.TorusGeometry(0.018, 0.0028, 6, 18).translate(0, y + 0.193, 0), STEEL);
  }

  // ---- the fan in the left wall, over the chest
  const fan = new THREE.Group(),
    FAN = { y: 1.98, z: -6.3, r: 0.33 };
  {
    const at = place(-HALF, FAN.y, FAN.z, Math.PI / 2),
      w = workshop(kit, at),
      { r } = FAN,
      frame = r + 0.07;
    w.box(
      [0x0c0c0c, 0.9, 0],
      frame * 2 - 0.04,
      frame * 2 - 0.04,
      0.004,
      0,
      -frame + 0.02,
      0.004,
      0,
    );
    for (const s of [-1, 1]) {
      w.box(ZINC, frame * 2, 0.045, 0.1, 0, s * frame - 0.0225, 0.05, 0.004);
      w.box(ZINC, 0.045, frame * 2, 0.1, s * frame, -frame, 0.05, 0.004);
      for (const q of [-1, 1]) w.bolt(s * frame, q * frame, 0.1, [0, 0, 1], 0.01);
    }
    w.turned(
      ZINC,
      [
        [r + 0.055, 0],
        [r + 0.02, 0.012],
        [r, 0.03],
        [r, 0.075],
        [r + 0.008, 0.08],
        [r + 0.03, 0.02],
        [r + 0.055, 0.006],
      ],
      0,
      0,
      0.02,
      [0, 0, 1],
    );
    w.turned(
      IRON,
      [
        [0, 0],
        [0.062, 0],
        [0.066, 0.012],
        [0.066, 0.05],
        [0.05, 0.062],
        [0, 0.064],
      ],
      0,
      0,
      0.03,
      [0, 0, 1],
    );
    // The guard in front: rings on spokes.
    for (let i = 1; i <= (coarse ? 4 : 7); i++)
      w.add(
        new THREE.TorusGeometry((r * i) / (coarse ? 4 : 7), 0.0022, 5, 40).translate(0, 0, 0.112),
        STEEL,
      );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.39,
        [c, s] = [Math.cos(a) * (r + 0.02), Math.sin(a) * (r + 0.02)];
      w.rod(STEEL, [-c, -s, 0.109], [c, s, 0.109], 0.004, 8);
    }
    w.pipe(
      IRON,
      [
        [-frame - 0.02, 0.2, 0.03],
        [-frame - 0.09, 0.2, 0.03],
        [-frame - 0.09, HIGH - FAN.y, 0.03],
      ],
      0.011,
    );
    const blades = new Kit(20, 2);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.PlaneGeometry(r * 0.78, 0.17, 10, 6).translate(r * 0.53, 0, 0),
        p = g.attributes.position;
      for (let q = 0; q < p.count; q++) {
        const [x, y] = [p.getX(q), p.getY(q)],
          wide = 0.72 + 0.5 * (x / r);
        p.setXYZ(q, x * (1 - 1.2 * y * y), y * wide + x * 0.14, 0.02 * Math.sin(y * 9) - y * 0.42);
      }
      g.computeVertexNormals();
      const other = g.clone();
      // Seen from both sides.
      const order = other.index!;
      for (let q = 0; q < order.count; q += 3) {
        const a = order.getX(q);
        order.setX(q, order.getX(q + 1));
        order.setX(q + 1, a);
      }
      other.computeVertexNormals();
      for (const one of [g, other])
        blades.add(one.rotateZ((i / 5) * Math.PI * 2), [0x6d6f6e, 0.4, 0.6]);
    }
    blades.turned(
      IRON,
      [
        [0, 0.03],
        [0.05, 0.02],
        [0.06, -0.01],
        [0.06, -0.02],
      ],
      0,
      0,
      0,
    );
    const wheel = new THREE.Mesh(mergeGeometries(blades.parts)!, finished());
    wheel.name = 'wheel';
    fan.add(wheel);
    fan.position.set(-HALF + 0.072, FAN.y, FAN.z);
    fan.rotation.y = Math.PI / 2;
    group.add(fan);
  }

  // ---- fuses in a cabinet by the door, on the right; crates of shirts under it
  {
    const at = place(HALF, 0, -1.16, -Math.PI / 2),
      w = workshop(kit, at),
      GREY: Finish = [0x6c706d, 0.45, 0.3];
    w.box(GREY, 0.56, 0.72, 0.16, 0, 1.3, 0.08, 0.008);
    w.box([0x767a77, 0.42, 0.3], 0.52, 0.68, 0.012, 0, 1.32, 0.166, 0.004);
    for (const y of [1.42, 1.9])
      w.rod(STEEL, [-0.262, y - 0.035, 0.17], [-0.262, y + 0.035, 0.17], 0.009, 12);
    w.box(IRON, 0.026, 0.1, 0.012, 0.2, 1.6, 0.172, 0.003);
    w.box(STEEL, 0.016, 0.07, 0.018, 0.2, 1.615, 0.182, 0.005);
    for (const [x, colour] of [
      [-0.16, 0x9c2a1c],
      [-0.08, 0xc9971f],
      [0, 0x3c6b3a],
    ] as const) {
      w.turned(
        STEEL,
        [
          [0, 0],
          [0.018, 0],
          [0.018, 0.006],
          [0, 0.007],
        ],
        x,
        1.44,
        0.172,
        [0, 0, 1],
      );
      w.turned(
        [colour, 0.25, 0],
        [
          [0, 0],
          [0.013, 0],
          [0.012, 0.012],
          [0, 0.017],
        ],
        x,
        1.44,
        0.178,
        [0, 0, 1],
      );
    }
    for (let i = 0; i < 6; i++) w.box(IRON, 0.16, 0.005, 0.004, 0.12, 1.36 + i * 0.013, 0.172, 0);
    label(
      new THREE.PlaneGeometry(0.2, 0.2),
      0,
      new THREE.Matrix4().multiplyMatrices(at, place(-0.06, 1.72, 0.1735)),
    );
    // The big switch at its side, pipes for the cables, and a gauge on the pipe of air.
    w.box(RED, 0.022, 0.16, 0.03, -0.31, 1.7, 0.1, 0.006);
    w.turned(
      IRON,
      [
        [0, 0],
        [0.024, 0],
        [0.024, 0.02],
        [0, 0.02],
      ],
      -0.282,
      1.72,
      0.1,
      [-1, 0, 0],
    );
    for (const x of [-0.18, -0.1, -0.02])
      w.pipe(
        IRON,
        [
          [x, 2.02, 0.07],
          [x, HIGH, 0.07],
        ],
        0.012,
      );
    w.box(IRON, 0.24, 0.024, 0.02, -0.1, 2.5, 0.07, 0.003);
    w.pipe(
      [0x2c4a63, 0.4, 0.3],
      [
        [0.4, 0, 0.05],
        [0.4, HIGH, 0.05],
      ],
      0.019,
    );
    w.rod(BRASS, [0.4, 1.5, 0.05], [0.4, 1.5, 0.11], 0.011, 12);
    w.turned(
      BRASS,
      [
        [0, 0],
        [0.056, 0],
        [0.058, 0.01],
        [0.058, 0.03],
        [0.05, 0.034],
      ],
      0.4,
      1.5,
      0.1,
      [0, 0, 1],
    );
    label(
      new THREE.CircleGeometry(0.051, 32),
      1,
      new THREE.Matrix4().multiplyMatrices(at, place(0.4, 1.5, 0.131)),
    );
    w.turned(
      RED,
      [
        [0.03, 0],
        [0.038, 0.004],
        [0.038, 0.012],
        [0.03, 0.014],
        [0.03, 0],
      ].reverse(),
      0.4,
      1.12,
      0.1,
      [0, 0, 1],
    );
    for (const a of [0, Math.PI / 2])
      w.rod(
        RED,
        [0.4 - Math.cos(a) * 0.033, 1.12 - Math.sin(a) * 0.033, 0.107],
        [0.4 + Math.cos(a) * 0.033, 1.12 + Math.sin(a) * 0.033, 0.107],
        0.004,
        8,
      );
    w.rod(BRASS, [0.4, 1.12, 0.05], [0.4, 1.12, 0.11], 0.012, 12);
    w.rod(BRASS, [0.4, 1.08, 0.05], [0.4, 1.16, 0.05], 0.027, 16);

    const crate = (
      x: number,
      y: number,
      z: number,
      turn: number,
      W: number,
      H: number,
      D: number,
      text: boolean,
    ) => {
      const own = new THREE.Matrix4().multiplyMatrices(at, place(x, y, z, turn)),
        k = workshop(kit, own),
        pine: Finish = [0x8f6d47, 0.75, 0, ROUGH],
        rows = 3;
      k.box([0x2a1d12, 0.9, 0], W - 0.03, H - 0.02, D - 0.03, 0, 0.01, 0, 0);
      for (let i = 0; i < rows; i++) {
        const h = H / rows - 0.008,
          up = (i * H) / rows;
        for (const s of [-1, 1]) {
          k.box(pine, W, h, 0.014, 0, up, s * (D / 2 - 0.007), 0.002);
          k.box(pine, 0.014, h, D - 0.03, s * (W / 2 - 0.007), up, 0, 0.002);
        }
      }
      for (const sx of [-1, 1])
        for (const s of [-1, 1]) {
          k.box(pine, 0.045, H, 0.012, sx * (W / 2 - 0.0225), 0, s * (D / 2 + 0.006), 0.002);
          if (s > 0)
            for (let i = 0; i < rows; i++)
              k.add(
                new THREE.SphereGeometry(0.004, 8, 6).translate(
                  sx * (W / 2 - 0.0225),
                  ((i + 0.5) * H) / rows,
                  D / 2 + 0.012,
                ),
                STEEL,
              );
        }
      for (let i = 0; i < 4; i++)
        k.box(pine, W, 0.012, D / 4 - 0.006, 0, H, ((i + 0.5) / 4 - 0.5) * D, 0.002);
      if (text)
        label(
          new THREE.PlaneGeometry(H * 0.82, H * 0.82),
          2,
          new THREE.Matrix4().multiplyMatrices(own, place(0, H / 2, D / 2 + 0.0008)),
        );
    };
    crate(-0.02, 0.0, 0.32, 0, 0.62, 0.36, 0.42, true);
    crate(-0.06, 0.373, 0.3, 0.12, 0.48, 0.3, 0.36, true);
    // Folded shirts on top.
    for (let i = 0; i < 4; i++)
      w.box(
        [[0x3c2418, 0xd9d3c6, 0x46563b, 0x1f1f21][i], 0.95, 0, 6],
        0.27 - i * 0.006,
        0.028,
        0.23,
        -0.06 + 0.004 * Math.sin(i * 5),
        0.686 + i * 0.027,
        0.3,
        0.012,
      );
  }

  // ---- the extinguisher between the show case and the mannequin
  {
    const at = place(HALF, 0, -3.82, -Math.PI / 2),
      w = workshop(kit, at);
    w.box(IRON, 0.05, 0.2, 0.012, 0, 0.55, 0.006, 0.002);
    w.turned(
      RED,
      [
        [0, 0],
        [0.062, 0],
        [0.07, 0.01],
        [0.07, 0.34],
        [0.06, 0.38],
        [0.028, 0.405],
        [0.026, 0.42],
        [0, 0.42],
      ],
      0,
      0.3,
      0.085,
    );
    w.turned(
      BRASS,
      [
        [0, 0],
        [0.02, 0],
        [0.02, 0.03],
        [0, 0.03],
      ],
      0,
      0.72,
      0.085,
    );
    w.box(IRON, 0.018, 0.012, 0.11, 0, 0.75, 0.11, 0.003);
    w.box(IRON, 0.018, 0.012, 0.12, 0, 0.775, 0.115, 0.003);
    w.add(new THREE.TorusGeometry(0.013, 0.002, 6, 16).translate(0.026, 0.762, 0.075), STEEL);
    w.turned(
      STEEL,
      [
        [0, 0],
        [0.017, 0],
        [0.017, 0.012],
        [0, 0.013],
      ],
      -0.02,
      0.735,
      0.085,
      [-1, 0, 0],
    );
    w.cable(
      RUBBER,
      [
        [0.02, 0.735, 0.085],
        [0.09, 0.73, 0.095],
        [0.105, 0.62, 0.1],
        [0.092, 0.5, 0.1],
        [0.088, 0.42, 0.1],
      ],
      0.009,
    );
    w.turned(
      RUBBER,
      [
        [0.01, 0],
        [0.012, 0.02],
        [0.02, 0.09],
        [0.017, 0.09],
        [0.009, 0.02],
        [0.01, 0],
      ].reverse(),
      0.088,
      0.43,
      0.1,
      [0, -1, 0],
    );
    for (const y of [0.38, 0.6])
      w.turned(
        IRON,
        [
          [0.0705, 0],
          [0.073, 0.002],
          [0.073, 0.018],
          [0.0705, 0.02],
        ],
        0,
        y,
        0.085,
      );
    // Its label goes around it.
    const g = new THREE.CylinderGeometry(0.0712, 0.0712, 0.13, 20, 1, true, -0.95, 1.9);
    label(g, 5, new THREE.Matrix4().multiplyMatrices(at, place(0, 0.49, 0.085)));
    w.box([0xe9e4d8, 0.6, 0], 0.19, 0.19, 0.004, 0, 1.2, 0.002, 0);
    label(
      new THREE.PlaneGeometry(0.18, 0.18),
      5,
      new THREE.Matrix4().multiplyMatrices(at, place(0, 1.295, 0.0055)),
    );
  }

  // ---- steel: an I-beam under the ceiling on two posts, riveted together
  {
    const Z = -1.67,
      w = workshop(kit),
      PAINT: Finish = [0x34383a, 0.5, 0.4],
      [H, F] = [0.22, 0.13],
      y = HIGH - H;
    w.box(PAINT, HALF * 2, H, 0.012, 0, y, Z, 0);
    for (const q of [y, HIGH - 0.014]) w.box(PAINT, HALF * 2, 0.014, F, 0, q, Z, 0.001);
    for (let i = 0; i < 11; i++) {
      const x = (i / 10 - 0.5) * (HALF * 2 - 0.5);
      if (i % 2)
        for (const s of [-1, 1])
          w.box(PAINT, 0.01, H - 0.02, F / 2 - 0.01, x, y + 0.01, Z + (s * F) / 4, 0);
    }
    for (const s of [-1, 1]) {
      const x = s * (HALF - 0.075);
      w.box(PAINT, 0.12, y, 0.01, x, 0, Z, 0);
      for (const q of [-1, 1]) w.box(PAINT, 0.012, y, F, x + q * 0.06, 0, Z, 0.001);
      w.box(PAINT, 0.2 - 0.05, 0.016, 0.22, x, 0.004, Z, 0.001);
      for (const q of [-1, 1]) w.bolt(x - s * 0.02, 0.02, Z + q * 0.085, [0, 1, 0], 0.011);
      // A plate where they meet, with eight bolts.
      for (const q of [-1, 1]) {
        w.box(PAINT, 0.012, 0.26, F, x - s * 0.072, y - 0.27, Z, 0.001);
        w.box(PAINT, 0.26, 0.012, F, x - s * 0.2, y - 0.012, Z, 0.001);
        for (const h of [0.07, 0.13, 0.19, 0.24])
          w.bolt(x - s * 0.079, y - h, Z + q * 0.04, [-s, 0, 0], 0.008);
        for (const h of [0.12, 0.18, 0.24, 0.3])
          w.bolt(x - s * h, y - 0.013, Z + q * 0.04, [0, -1, 0], 0.008);
      }
      // The gusset in the corner.
      const tri = new THREE.Shape()
        .moveTo(0, 0)
        .lineTo(-s * 0.22, 0)
        .lineTo(-s * 0.03, -0.22)
        .lineTo(0, -0.22);
      w.add(
        new THREE.ExtrudeGeometry(tri, { depth: 0.01, bevelEnabled: false }).translate(
          x - s * 0.078,
          y - 0.012,
          Z - 0.005,
        ),
        PAINT,
      );
    }
    // Black and yellow around the foot of the posts, where one could walk into them.
    for (const s of [-1, 1])
      label(
        new THREE.PlaneGeometry(0.13, 0.4),
        3,
        new THREE.Matrix4().multiplyMatrices(
          new THREE.Matrix4(),
          place(s * (HALF - 0.075 - 0.067), 1.05, Z, (-s * Math.PI) / 2),
        ),
      );
  }

  // ---- under the ceiling: the red pipe of the sprinklers, and conduits from box to box
  {
    const w = workshop(kit),
      y = HIGH - 0.075,
      X = -1.35;
    w.pipe(
      RED,
      [
        [X, y, -0.42],
        [X, y, -7.05],
      ],
      0.022,
    );
    for (const z of [-1.2, -2.7, -4.7, -6.2]) {
      w.rod(RED, [X, y, z - 0.035], [X, y, z + 0.035], 0.03, 16);
      w.rod(STEEL, [X, y - 0.028, z], [X, y - 0.06, z], 0.008, 10);
      w.turned(
        BRASS,
        [
          [0, 0],
          [0.007, 0],
          [0.007, 0.02],
          [0, 0.02],
        ],
        X,
        y - 0.082,
        z,
      );
      w.turned(
        STEEL,
        [
          [0, 0],
          [0.024, 0.001],
          [0.024, 0.003],
          [0, 0.004],
        ],
        X,
        y - 0.09,
        z,
      );
    }
    for (const z of [-0.9, -3.4, -5.5]) {
      w.rod(STEEL, [X, y, z], [X, HIGH, z], 0.004, 8);
      w.add(new THREE.TorusGeometry(0.026, 0.003, 6, 20).translate(X, y, z), ZINC);
    }
    // Conduits.
    const c = HIGH - 0.016;
    w.pipe(
      ZINC,
      [
        [0.45, c, -5.3],
        [1.95, c, -5.3],
        [1.95, c, -0.42],
      ],
      0.0105,
    );
    w.pipe(
      ZINC,
      [
        [0.95, c, -4.2],
        [1.95, c, -4.2],
      ],
      0.0105,
    );
    w.pipe(
      ZINC,
      [
        [1.05, c, -3.35],
        [1.95, c, -3.35],
      ],
      0.0105,
    );
    for (const [x, z] of [
      [1.95, -5.3],
      [1.95, -4.2],
      [1.95, -3.35],
      [1.95, -2.2],
    ]) {
      w.box(ZINC, 0.1, 0.045, 0.1, x, HIGH - 0.045, z, 0.006);
      for (const s of [-1, 1])
        w.bolt(x + s * 0.034, HIGH - 0.045, z + s * 0.034, [0, -1, 0], 0.0045);
    }
    for (const z of [-0.9, -1.5, -2.7, -3.8, -4.8])
      w.box(ZINC, 0.045, 0.012, 0.014, 1.95, HIGH - 0.02, z, 0.001);
  }

  // ---- the sign of the studio over the press
  {
    const at = place(-HALF, 1.62, -1.02, Math.PI / 2),
      w = workshop(kit, at);
    w.box(IRON, 0.66, 0.36, 0.014, 0, -0.18, 0.012, 0.003);
    for (const x of [-0.3, 0.3])
      for (const y of [-0.15, 0.15]) w.bolt(x, y, 0.019, [0, 0, 1], 0.006);
    label(
      new THREE.PlaneGeometry(0.34, 0.34),
      6,
      new THREE.Matrix4().multiplyMatrices(at, place(0, 0, 0.0195)),
    );
    // Squeegees and a roll of tape on hooks below.
    w.box([0x8f6d47, 0.7, 0, ROUGH], 0.9, 0.05, 0.02, 0, -0.36, 0.012, 0.003);
    for (let i = 0; i < 3; i++) {
      const x = -0.3 + i * 0.26;
      w.rod(STEEL, [x, -0.33, 0.02], [x, -0.33, 0.05], 0.003, 8);
      w.box([0x9a6a42, 0.5, 0, WOOD_X], 0.2, 0.09, 0.022, x, -0.45, 0.045, 0.006);
      w.box([[0xc9b27c, 0x7d1f17, 0x2c4a63][i], 0.6, 0], 0.2, 0.03, 0.009, x, -0.476, 0.045, 0.001);
    }
    w.add(
      new THREE.TorusGeometry(0.045, 0.012, 10, 26).translate(0.39, -0.39, 0.04),
      [0xb9a06c, 0.6, 0],
    );
  }

  const goods = new THREE.Mesh(mergeGeometries(kit.parts)!, finished()),
    sheet = new THREE.MeshStandardMaterial({ map: labels(coarse ? 512 : 1024), roughness: 0.7 }),
    paper = new THREE.Mesh(mergeGeometries(shown)!, sheet);
  goods.castShadow = goods.receiveShadow = paper.receiveShadow = true;
  group.add(goods, paper);
  return {
    group,
    shiny: [
      [goods.material as THREE.MeshStandardMaterial, 0.3],
      [(fan.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial, 0.35],
      [sheet, 0.1],
    ] as [THREE.MeshStandardMaterial, number][],
    run(dt: number) {
      fan.children[0].rotation.z -= dt * 2.1;
    },
  };
}
