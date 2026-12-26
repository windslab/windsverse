import * as THREE from 'three';
import type { Finish, Kit } from './cameras';
import { cord, pot as turnedPot } from './instruments';
import { outward } from './member-plan';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// Collector's figures of our own for the shelves of the Member Room: the gentle folk of a hand-drawn
// film that nobody has made yet. Each stands on y = 0 and looks along +z, about 0.2 m tall.

const matt = (color: number, rough = 0.5, metal = 0): Finish => [color, rough, metal],
  INK = matt(0x141210, 0.25),
  BONE = matt(0xefe7d6),
  LEAF = matt(0x5f8a3e),
  MOSS = matt(0x4f6b3a, 0.8),
  BARK = matt(0x6b4a30, 0.8),
  COPPER = matt(0xa9683f, 0.38, 0.7),
  GLOW = matt(0xffd98a, 0.3);

/** Puts parts together in a figure's own frame, then sets them down where they belong. */
class Maker {
  constructor(
    readonly kit: Kit,
    readonly at: THREE.Matrix4,
  ) {}
  put(g: THREE.BufferGeometry, f: Finish) {
    this.kit.add(g.applyMatrix4(this.at), f);
  }
  ball(f: Finish, x: number, y: number, z: number, a: number, b = a, c = a, tilt = 0) {
    const n = this.kit.round;
    this.put(
      new THREE.SphereGeometry(1, n, Math.round(n * 0.7))
        .scale(a, b, c)
        .rotateZ(tilt)
        .translate(x, y, z),
      f,
    );
  }
  rod(f: Finish, r0: number, r1: number, from: number[], to: number[]) {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)],
      way = b.clone().sub(a),
      g = new THREE.CylinderGeometry(r1, r0, way.length(), 14);
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()),
    );
    this.put(g.translate(...a.add(b).multiplyScalar(0.5).toArray()), f);
  }
  turned(f: Finish, points: number[][], x = 0, y = 0, z = 0) {
    this.put(
      new THREE.LatheGeometry(
        outward(points).map(([r, h]) => new THREE.Vector2(r, h)),
        this.kit.round,
      ).translate(x, y, z),
      f,
    );
  }
  cone(f: Finish, r: number, h: number, x: number, y: number, z: number, tilt = 0, flat = 1) {
    this.put(
      new THREE.ConeGeometry(r, h, 18)
        .translate(0, h / 2, 0)
        .scale(1, 1, flat)
        .rotateZ(tilt)
        .translate(x, y, z),
      f,
    );
  }
  box(f: Finish, w: number, h: number, d: number, x: number, y: number, z: number, turn = 0) {
    this.put(new THREE.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z), f);
  }
  /** A leaf: long, pointed, folded along its middle. */
  leaf(f: Finish, x: number, y: number, z: number, long: number, turn: number, lean: number) {
    const g = new THREE.SphereGeometry(1, 14, 10).scale(long * 0.28, long / 2, long * 0.05);
    this.put(
      g
        .translate(0, long / 2, 0)
        .rotateX(lean)
        .rotateY(turn)
        .translate(x, y, z),
      f,
    );
  }
  eyes(y: number, z: number, apart: number, r: number) {
    for (const s of [-1, 1]) {
      this.ball(INK, s * apart, y, z, r, r * 1.15, r * 0.6);
      this.ball(BONE, s * apart - r * 0.3, y + r * 0.4, z + r * 0.5, r * 0.3);
    }
  }
  cheeks(y: number, z: number, apart: number, r: number) {
    for (const s of [-1, 1]) this.ball(matt(0xd9836a), s * apart, y, z, r, r * 0.6, r * 0.35);
  }
}

export const FIGURES: ((m: Maker) => void)[] = [
  // A keeper of the wood: moss all over, antlers in bud, a sprout on its back.
  (m) => {
    m.ball(MOSS, 0, 0.085, 0, 0.075, 0.085, 0.066);
    m.ball(matt(0xd8d3b0, 0.85), 0, 0.072, 0.02, 0.054, 0.062, 0.05);
    m.eyes(0.128, 0.056, 0.026, 0.0085);
    m.ball(INK, 0, 0.115, 0.064, 0.007, 0.005, 0.004);
    for (const s of [-1, 1]) {
      m.rod(BARK, 0.006, 0.004, [s * 0.03, 0.155, 0], [s * 0.06, 0.205, 0]);
      m.rod(BARK, 0.0042, 0.003, [s * 0.047, 0.183, 0], [s * 0.038, 0.216, 0.006]);
      m.leaf(LEAF, s * 0.06, 0.2, 0, 0.034, s * 1.2, 0.5);
      m.leaf(LEAF, s * 0.038, 0.212, 0.006, 0.026, 0, 0.3);
      m.ball(MOSS, s * 0.072, 0.07, 0.022, 0.018, 0.034, 0.018, s * 0.3);
      m.ball(MOSS, s * 0.034, 0.012, 0.034, 0.026, 0.014, 0.032);
    }
  },
  // Three specks of star dust, each with a light on its feeler.
  (m) => {
    [
      [-0.06, 0.036, 0.02, 0.036, 0x2d3350],
      [0.045, 0.046, 0, 0.046, 0x23273d],
      [-0.005, 0.024, 0.066, 0.024, 0x3a4267],
    ].forEach(([x, y, z, r, colour], i) => {
      m.ball(matt(colour, 0.85), x, y, z, r);
      for (let q = 0; q < 26; q++) {
        const a = q * 2.4,
          h = 1 - (q / 25) * 1.6,
          w = Math.sqrt(Math.max(0, 1 - h * h)),
          [dx, dy, dz] = [Math.cos(a) * w, h, Math.sin(a) * w];
        if (dz > 0.72) continue;
        m.rod(
          matt(colour, 0.85),
          r * 0.13,
          0.0004,
          [x + dx * r * 0.9, y + dy * r * 0.9, z + dz * r * 0.9],
          [x + dx * r * 1.32, y + dy * r * 1.32, z + dz * r * 1.32],
        );
      }
      for (const s of [-1, 1]) {
        m.ball(BONE, x + s * r * 0.36, y + r * 0.15, z + r * 0.86, r * 0.26, r * 0.3, r * 0.16);
        m.ball(INK, x + s * r * 0.33, y + r * 0.13, z + r * 0.98, r * 0.12);
      }
      m.rod(INK, 0.0014, 0.001, [x, y + r, z], [x + 0.012, y + r * 2 + 0.01, z]);
      m.ball(
        [[GLOW, matt(0xf2a1a1, 0.3), matt(0x9fd8d0, 0.3)][i][0], 0.3, 0],
        x + 0.012,
        y + r * 2 + 0.014,
        z,
        0.0085,
      );
    });
  },
  // A gardener robot, round as a kettle, with grass on its shoulders.
  (m) => {
    m.turned(COPPER, [
      [0, 0.05],
      [0.045, 0.052],
      [0.068, 0.08],
      [0.07, 0.115],
      [0.052, 0.145],
      [0, 0.15],
    ]);
    m.turned(matt(0x7d4a2b, 0.4, 0.7), [
      [0.068, 0.092],
      [0.073, 0.094],
      [0.073, 0.1],
      [0.068, 0.102],
    ]);
    m.turned(COPPER, [
      [0, 0.148],
      [0.036, 0.15],
      [0.04, 0.17],
      [0.03, 0.192],
      [0, 0.198],
    ]);
    m.ball(matt(0x23201d, 0.3, 0.4), 0, 0.171, 0.033, 0.017, 0.017, 0.01);
    m.ball(GLOW, 0, 0.171, 0.041, 0.0095, 0.0095, 0.005);
    for (const s of [-1, 1]) {
      m.rod(COPPER, 0.012, 0.013, [s * 0.03, 0.012, 0], [s * 0.03, 0.056, 0]);
      m.ball(COPPER, s * 0.03, 0.009, 0.009, 0.02, 0.011, 0.027);
      m.rod(COPPER, 0.008, 0.008, [s * 0.066, 0.124, 0], [s * 0.094, 0.075, 0.012]);
      m.rod(COPPER, 0.008, 0.01, [s * 0.094, 0.075, 0.012], [s * 0.084, 0.03, 0.03]);
      m.ball(MOSS, s * 0.05, 0.138, 0, 0.026, 0.011, 0.026, -s * 0.5);
      for (let i = 0; i < 4; i++)
        m.leaf(LEAF, s * 0.05, 0.142, (i - 1.5) * 0.009, 0.03, i * 1.4, 0.35);
    }
    m.ball(matt(0xf0c24a), -0.052, 0.176, 0.004, 0.0075);
  },
  // A café that got up and went for a walk.
  (m) => {
    const ROOF = matt(0x9a4a35, 0.7),
      WALL = matt(0xe3d3b2, 0.8);
    m.box(WALL, 0.11, 0.07, 0.085, 0, 0.105, 0);
    m.box(matt(0x5d6b4a, 0.7), 0.06, 0.05, 0.06, 0.03, 0.165, -0.008, 0.06);
    for (const s of [-1, 1]) {
      m.box(ROOF, 0.078, 0.007, 0.1, s * 0.031, 0.157 - 0.004, 0, -s * 0.5);
      m.box(ROOF, 0.045, 0.006, 0.07, 0.03 + s * 0.017, 0.2, -0.008, 0.06 - s * 0.6);
      m.rod(BARK, 0.007, 0.005, [s * 0.034, 0.07, 0], [s * 0.05, 0.036, 0.018 * s + 0.01]);
      m.rod(BARK, 0.005, 0.004, [s * 0.05, 0.036, 0.018 * s + 0.01], [s * 0.04, 0.006, 0.02 * s]);
      for (const t of [-0.5, 0, 0.5])
        m.rod(
          BARK,
          0.004,
          0.0015,
          [s * 0.04, 0.006, 0.02 * s],
          [s * 0.04 + t * 0.032, 0.002, 0.02 * s + 0.026],
        );
    }
    m.box(matt(0x4a2f20, 0.6), 0.026, 0.044, 0.003, -0.03, 0.094, 0.043);
    m.box(GLOW, 0.034, 0.028, 0.003, 0.022, 0.108, 0.043);
    m.box(BARK, 0.0025, 0.028, 0.004, 0.022, 0.108, 0.0435);
    m.box(BARK, 0.034, 0.0025, 0.004, 0.022, 0.108, 0.0435);
    m.box(GLOW, 0.018, 0.018, 0.003, 0.03, 0.168, 0.0225);
    for (let i = 0; i < 6; i++)
      m.box(
        i % 2 ? BONE : matt(0x44603f, 0.7),
        0.0165,
        0.003,
        0.026,
        -0.0415 + i * 0.0165,
        0.132,
        0.053,
      );
    m.rod(COPPER, 0.007, 0.007, [-0.03, 0.15, -0.02], [-0.03, 0.2, -0.02]);
    for (let i = 0; i < 3; i++)
      m.ball(BONE, -0.03 + i * 0.007, 0.212 + i * 0.014, -0.02, 0.008 + i * 0.0025);
    m.ball(matt(0xb9ab91, 0.6), 0.062, 0.09, 0.03, 0.012, 0.01, 0.012);
  },
  // A quiet wanderer in a long cloak, who carries the light.
  (m) => {
    m.turned(matt(0x2f4a63, 0.8), [
      [0, 0],
      [0.056, 0],
      [0.052, 0.03],
      [0.042, 0.09],
      [0.036, 0.13],
      [0.04, 0.155],
      [0.03, 0.185],
      [0.008, 0.21],
      [0, 0.212],
    ]);
    m.ball(matt(0xe9dcc0, 0.6), 0, 0.152, 0.02, 0.026, 0.028, 0.02);
    for (const s of [-1, 1]) m.ball(INK, s * 0.0105, 0.156, 0.0385, 0.0042, 0.0066, 0.003);
    m.ball(INK, 0, 0.141, 0.0385, 0.005, 0.0016, 0.002);
    m.leaf(LEAF, 0, 0.206, 0, 0.034, 0.7, -0.4);
    m.rod(BARK, 0.0035, 0.003, [0.062, 0, 0.026], [0.066, 0.2, 0.026]);
    m.rod(BARK, 0.003, 0.0025, [0.066, 0.2, 0.026], [0.09, 0.196, 0.032]);
    m.rod(INK, 0.0006, 0.0006, [0.09, 0.196, 0.032], [0.09, 0.176, 0.032]);
    m.ball(GLOW, 0.09, 0.16, 0.032, 0.0125, 0.015, 0.0125);
    for (const y of [0.174, 0.146])
      m.rod(INK, 0.008, 0.008, [0.09, y - 0.0015, 0.032], [0.09, y + 0.0015, 0.032]);
    m.ball(matt(0x2f4a63, 0.8), 0.048, 0.112, 0.024, 0.024, 0.012, 0.013, 0.3);
  },
  // A family under mushrooms.
  (m) => {
    [
      [-0.045, 0, 0, 1, 0xb23b2a],
      [0.042, 0, 0.012, 0.72, 0xc98a3c],
      [0.002, 0, 0.056, 0.46, 0x7d9a68],
    ].forEach(([x, , z, k, colour]) => {
      m.turned(
        BONE,
        [
          [0, 0],
          [0.03, 0],
          [0.034, 0.03],
          [0.024, 0.08],
          [0.02, 0.11],
          [0, 0.112],
        ].map(([r, y]) => [r * k, y * k]),
        x,
        0,
        z,
      );
      m.turned(
        matt(colour, 0.35),
        [
          [0.018, 0.096],
          [0.058, 0.094],
          [0.066, 0.1],
          [0.058, 0.13],
          [0.034, 0.154],
          [0, 0.162],
        ].map(([r, y]) => [r * k, y * k]),
        x,
        0,
        z,
      );
      for (let i = 0; i < 7; i++) {
        const a = i * 2.2,
          r = i ? 0.045 : 0.008;
        m.ball(
          BONE,
          x + Math.cos(a) * r * k,
          (i ? 0.141 : 0.16) * k,
          z + Math.sin(a) * r * k,
          0.008 * k,
          0.004 * k,
          0.008 * k,
        );
      }
      for (const s of [-1, 1])
        m.ball(INK, x + s * 0.01 * k, 0.062 * k, z + 0.0275 * k, 0.0034 * k, 0.005 * k, 0.003 * k);
      m.ball(matt(0xd9836a), x, 0.053 * k, z + 0.03 * k, 0.004 * k, 0.002 * k, 0.002 * k);
    });
  },
  // A cat that has the moon to itself.
  (m) => {
    const MOON = matt(0xe8bd52, 0.4),
      CAT = matt(0x1c1a1c, 0.55),
      s = new THREE.Shape();
    s.absarc(0, 0, 0.082, 0.7, Math.PI * 2 - 0.7 + 0.001, false);
    s.absarc(0.034, 0, 0.066, -0.93, 0.93, true);
    // The horns point up: she sits in the hollow.
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.018,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      bevelSegments: 3,
      curveSegments: 30,
    });
    m.put(
      g
        .translate(0, 0, -0.009)
        .rotateZ(Math.PI / 2 + 0.25)
        .translate(0, 0.098, 0),
      MOON,
    );
    m.ball(CAT, 0.006, 0.108, 0, 0.026, 0.034, 0.024);
    m.ball(CAT, 0.006, 0.152, 0.006, 0.0235, 0.021, 0.021);
    for (const q of [-1, 1]) {
      m.cone(CAT, 0.0095, 0.022, 0.006 + q * 0.0135, 0.164, 0.004, -q * 0.22, 0.6);
      m.ball(matt(0xb9d06a, 0.15), 0.006 + q * 0.0088, 0.153, 0.0245, 0.0046, 0.0054, 0.003);
      m.ball(INK, 0.006 + q * 0.0088, 0.153, 0.027, 0.0014, 0.0042, 0.0014);
      m.ball(CAT, 0.006 + q * 0.012, 0.081, 0.02, 0.0085, 0.007, 0.012);
    }
    m.ball(matt(0xd9836a), 0.006, 0.147, 0.027, 0.0022);
    m.rod(CAT, 0.006, 0.005, [0.03, 0.09, -0.006], [0.056, 0.072, -0.004]);
    m.rod(CAT, 0.005, 0.004, [0.056, 0.072, -0.004], [0.066, 0.045, 0]);
    m.turned(
      matt(0x9a3b2c, 0.5),
      [
        [0.0175, 0.1325],
        [0.0215, 0.1335],
        [0.0215, 0.1375],
        [0.0175, 0.1385],
      ],
      0.006,
      0,
      0.003,
    );
    m.ball(MOON, 0.006, 0.131, 0.0245, 0.0042);
    m.rod(matt(0x3a352f, 0.4, 0.6), 0.003, 0.003, [0, 0, -0.004], [0, 0.03, -0.004]);
  },
  // A little seaplane of the island's post.
  (m) => {
    const SKIN = matt(0xe8dfc8, 0.35),
      GREEN = matt(0x4c6b4a, 0.35);
    m.rod(matt(0x3a352f, 0.4, 0.6), 0.003, 0.003, [0, 0, 0], [0, 0.1, 0]);
    const tilt = leaning(m, 0.32);
    tilt.ball(GREEN, 0, 0, 0, 0.092, 0.024, 0.024);
    tilt.ball(SKIN, 0.004, -0.008, 0, 0.082, 0.02, 0.0225);
    tilt.box(SKIN, 0.042, 0.005, 0.24, 0.022, 0.036, 0);
    for (const q of [-1, 1]) {
      tilt.box(GREEN, 0.042, 0.0056, 0.03, 0.022, 0.036, q * 0.106);
      for (const x of [0.008, 0.036])
        tilt.rod(BARK, 0.0016, 0.0016, [x, 0.012, q * 0.018], [x, 0.036, q * 0.036]);
      tilt.rod(BARK, 0.0014, 0.0014, [0.02, 0.036, q * 0.09], [0.02, 0.006, q * 0.09]);
      tilt.ball(GREEN, 0.02, 0.002, q * 0.09, 0.024, 0.0075, 0.0075);
    }
    tilt.box(GREEN, 0.026, 0.0045, 0.08, -0.084, 0.01, 0);
    tilt.box(GREEN, 0.028, 0.036, 0.0045, -0.086, 0.026, 0);
    tilt.ball(COPPER, 0.088, 0.002, 0, 0.011, 0.015, 0.015);
    for (const a of [0.5, 2.6, 4.7])
      tilt.put(
        new THREE.BoxGeometry(0.003, 0.042, 0.007)
          .translate(0, 0.021, 0)
          .rotateX(a)
          .translate(0.101, 0.002, 0),
        BARK,
      );
    tilt.ball(matt(0x9fc4c9, 0.1), 0.026, 0.022, 0, 0.015, 0.011, 0.012);
    tilt.ball(matt(0xc98a5a, 0.6), 0.006, 0.026, 0, 0.0095);
  },
  // Our own spaceman, off duty, with a cup.
  (m) => {
    const SUIT = matt(0xe9e6df, 0.6),
      GREY = matt(0x8f8f8c, 0.5);
    m.ball(SUIT, 0, 0.078, 0, 0.04, 0.045, 0.034);
    m.ball(SUIT, 0, 0.148, 0, 0.046, 0.044, 0.044);
    m.ball(matt(0x0d0f14, 0.05, 0.3), 0, 0.147, 0.0165, 0.035, 0.03, 0.033);
    m.ball(BONE, -0.013, 0.16, 0.046, 0.006, 0.0035, 0.0022, 0.5);
    m.box(GREY, 0.054, 0.062, 0.026, 0, 0.09, -0.036);
    m.box(GREY, 0.034, 0.022, 0.006, 0, 0.084, 0.034);
    for (const [x, c] of [
      [-0.009, 0xc24a34],
      [0, 0xe0b04a],
      [0.009, 0x5f8a3e],
    ])
      m.ball(matt(c, 0.3), x, 0.086, 0.0375, 0.003);
    for (const q of [-1, 1]) {
      m.rod(SUIT, 0.017, 0.016, [q * 0.019, 0.012, 0.002], [q * 0.019, 0.046, 0]);
      m.ball(GREY, q * 0.019, 0.01, 0.008, 0.018, 0.011, 0.025);
      m.ball(GREY, q * 0.046, 0.148, 0, 0.007, 0.012, 0.012);
    }
    m.rod(SUIT, 0.013, 0.012, [-0.036, 0.1, 0], [-0.06, 0.068, 0.014]);
    m.ball(GREY, -0.063, 0.062, 0.017, 0.0125);
    m.rod(SUIT, 0.013, 0.012, [0.036, 0.1, 0.002], [0.052, 0.08, 0.036]);
    m.ball(GREY, 0.052, 0.08, 0.043, 0.0125);
    m.turned(
      matt(0x1b1a19, 0.4),
      [
        [0, 0],
        [0.01, 0],
        [0.0145, 0.024],
        [0.0125, 0.024],
        [0, 0.02],
      ],
      0.052,
      0.086,
      0.054,
    );
  },
  // Somebody small asleep in a teacup.
  (m) => {
    const CUP = matt(0xb8cdd0, 0.2);
    m.turned(CUP, [
      [0, 0],
      [0.034, 0],
      [0.034, 0.008],
      [0.058, 0.03],
      [0.07, 0.075],
      [0.067, 0.076],
      [0.054, 0.034],
      [0, 0.024],
    ]);
    m.turned(CUP, [
      [0, -0.001],
      [0.066, 0.001],
      [0.092, 0.012],
      [0.092, 0.015],
      [0.06, 0.006],
      [0, 0.005],
    ]);
    m.put(
      new THREE.TorusGeometry(0.02, 0.005, 10, 24).scale(1, 1.1, 1).translate(0.074, 0.05, 0),
      CUP,
    );
    m.turned(matt(0x6b3d22, 0.12), [
      [0, 0.063],
      [0.064, 0.063],
      [0.064, 0.06],
    ]);
    m.ball(BONE, -0.006, 0.076, 0, 0.044, 0.03, 0.036);
    m.ball(BONE, 0.016, 0.098, 0.018, 0.028, 0.024, 0.025);
    for (const q of [-1, 1]) {
      m.ball(matt(0xb48a63, 0.7), 0.016 + q * 0.021, 0.116, 0.014, 0.009, 0.016, 0.006, -q * 0.5);
      m.ball(INK, 0.016 + q * 0.0105, 0.099, 0.0412, 0.0052, 0.0011, 0.0016, -q * 0.2);
    }
    m.ball(INK, 0.016, 0.0935, 0.0428, 0.0024, 0.0017, 0.0014);
    m.cheeks(0.0915, 0.0392, 0.0165, 0.0045);
    m.leaf(LEAF, 0.014, 0.12, 0.014, 0.03, 0.4, -0.3);
  },
];

/** The same maker, its frame leaning: for things that fly over their stand. */
function leaning(m: Maker, turn: number) {
  return new Maker(
    m.kit,
    m.at
      .clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, 0.125, 0))
      .multiply(
        new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.22, -turn - 0.35, 0.16)),
      ),
  );
}

/** Sets a figure on its round stand. */
export function figure(kit: Kit, i: number, x: number, y: number, z: number, size = 1, turn = 0) {
  const wide = 0.098 * size;
  pot(
    kit,
    [i % 3 ? 0x1f1c1a : 0x8a5a36, 0.35, 0],
    [
      [0, 0],
      [wide, 0],
      [wide, 0.009],
      [wide - 0.004, 0.013],
      [0, 0.013],
    ],
    x,
    y,
    z,
  );
  FIGURES[i](
    new Maker(
      kit,
      new THREE.Matrix4()
        .makeTranslation(x, y + 0.013, z)
        .multiply(new THREE.Matrix4().makeRotationY(turn))
        .scale(new THREE.Vector3(size, size, size)),
    ),
  );
}
/** A small plant in a pot, to stand between them. */
export function sprout(kit: Kit, x: number, y: number, z: number, size = 1) {
  pot(
    kit,
    matt(0xc9beaa, 0.7),
    [
      [0, 0],
      [0.034, 0],
      [0.045, 0.06],
      [0.041, 0.061],
      [0, 0.054],
    ].map(([a, b]) => [a * size, b * size]),
    x,
    y,
    z,
  );
  const m = new Maker(kit, new THREE.Matrix4().makeTranslation(x, y + 0.054 * size, z));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      far = 0.5 + 0.06 * i;
    cord(
      kit,
      MOSS,
      [0, 0.5, 1].map((t) => [
        x + Math.cos(a) * t * t * 0.06 * far * size,
        y + (0.054 + t * (0.12 - i * 0.006)) * size,
        z + Math.sin(a) * t * t * 0.06 * far * size,
      ]),
      0.0012 * size,
    );
    m.leaf(
      i % 2 ? LEAF : MOSS,
      Math.cos(a) * 0.05 * far * size,
      (0.1 - i * 0.006) * size,
      Math.sin(a) * 0.05 * far * size,
      0.055 * size,
      Math.PI / 2 - a,
      0.75,
    );
  }
}
