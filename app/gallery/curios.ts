import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { noise } from './building';

// What stands between the books: plants, busts of philosophers, a radio, records, globes and the
// like. Every kind is one coloured geometry, drawn as many times as it stands on a shelf. They
// stand on y = 0 and face +z.

type G = THREE.BufferGeometry;

export const tinted = (g: G, color: number, shade = 1) => {
  const one = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(color).multiplyScalar(shade),
    n = one.attributes.position.count,
    data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  one.setAttribute('color', new THREE.BufferAttribute(data, 3));
  one.deleteAttribute('uv');
  return one;
};

const BRASS = 0xb08a48,
  CLAY = 0xb5684a,
  MARBLE = 0xe6e0d3;

const turned = (points: [number, number][], sides = 20) =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    sides,
  );
const ball = (x: number, y: number, z: number, a: number, b = a, c = a) =>
  new THREE.IcosahedronGeometry(1, 1).scale(a, b, c).translate(x, y, z);
const rod = (r: number, long: number, sides = 10) =>
  new THREE.CylinderGeometry(r, r, long, sides).translate(0, long / 2, 0);
const slab = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);

/** A leaf that rises from the origin and bows over towards +z. */
function leaf(long: number, wide: number, lean: number, bow: number, broad = 0.4) {
  const at: number[] = [],
    index: number[] = [],
    steps = 5;
  let y = 0,
    z = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      w =
        (wide / 2) * Math.sin(Math.PI * Math.min(1, t ** (broad < 0.5 ? 0.62 : 1.2) * 0.97 + 0.03)),
      a = lean + bow * t;
    // Folded a little along the middle.
    at.push(-w, y + w * 0.25, z, 0, y, z, w, y + w * 0.25, z);
    if (i) {
      const k = i * 3;
      index.push(k - 3, k - 2, k, k - 2, k + 1, k, k - 2, k - 1, k + 1, k - 1, k + 2, k + 1);
    }
    y += (Math.cos(a) * long) / steps;
    z += (Math.sin(a) * long) / steps;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const pot = (r: number, h: number, color: number) => [
  tinted(
    turned([
      [0, 0],
      [r * 0.72, 0],
      [r * 0.95, h * 0.78],
      [r * 1.06, h * 0.8],
      [r * 1.06, h],
      [r * 0.9, h],
      [r * 0.88, h * 0.88],
    ]),
    color,
  ),
  tinted(
    new THREE.CircleGeometry(r * 0.9, 18).rotateX(-Math.PI / 2).translate(0, h * 0.88, 0),
    0x2b1f16,
  ),
];

function fern() {
  const random = dice(5),
    parts = pot(0.046, 0.075, CLAY);
  for (let i = 0; i < 30; i++) {
    const inner = i / 30,
      g = leaf(0.1 + random() * 0.07, 0.02 + random() * 0.012, 0.1 + inner * 0.55, 1.2 + random());
    g.rotateY(i * 2.4).translate(0, 0.066, 0);
    parts.push(tinted(g, i % 3 ? 0x4c7a3d : 0x6c9a4c, 0.75 + random() * 0.5));
  }
  return parts;
}
function swordPlant() {
  const random = dice(6),
    parts = pot(0.042, 0.07, 0xe4dfd4);
  for (let i = 0; i < 11; i++) {
    const g = leaf(0.11 + random() * 0.08, 0.026, 0.04 + random() * 0.2, random() * 0.16);
    g.rotateY(i * 2.4).translate(Math.sin(i * 2.4) * 0.016, 0.06, Math.cos(i * 2.4) * 0.016);
    parts.push(tinted(g, i % 2 ? 0x3f6b44 : 0x7e9a57, 0.8 + random() * 0.4));
  }
  return parts;
}
/** Its vines fall over the edge of the shelf. */
function ivy() {
  const random = dice(7),
    parts = pot(0.05, 0.08, 0x54626a);
  for (let i = 0; i < 16; i++) {
    const g = leaf(0.055, 0.045, 0.5 + random() * 0.6, 0.8, 1);
    g.rotateY(i * 2.4).translate(
      Math.sin(i * 2.4) * 0.02,
      0.08 + random() * 0.03,
      Math.cos(i * 2.4) * 0.02,
    );
    parts.push(tinted(g, 0x5d8f45, 0.7 + random() * 0.6));
  }
  for (let v = 0; v < 6; v++) {
    const x = (v - 2.5) * 0.024,
      drop = 0.12 + random() * 0.24;
    for (let s = 0; s < drop + 0.12; s += 0.026) {
      const out = Math.min(1, s / 0.12),
        y = 0.085 - Math.max(0, s - 0.1),
        z = 0.03 + out * 0.125 + Math.sin(s * 20 + v) * 0.005,
        g = leaf(0.042, 0.036, 1.9 + random() * 0.7, 0.4, 1);
      g.rotateY((random() - 0.5) * 2.2).translate(x * (1 + out) + (random() - 0.5) * 0.016, y, z);
      parts.push(tinted(g, random() > 0.3 ? 0x568a41 : 0x8db25c, 0.7 + random() * 0.55));
    }
  }
  return parts;
}
function cactus() {
  const parts = pot(0.036, 0.058, 0xc98a5e),
    body = new THREE.SphereGeometry(0.034, 30, 14).scale(1, 1.75, 1),
    p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.13 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 10);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  body.computeVertexNormals();
  parts.push(tinted(body.translate(0, 0.1, 0), 0x55805a));
  parts.push(tinted(ball(0.032, 0.12, 0, 0.017, 0.026, 0.017), 0x648f62));
  for (let i = 0; i < 6; i++)
    parts.push(tinted(leaf(0.02, 0.013, 0.7, 0.4, 1).rotateY(i).translate(0, 0.156, 0), 0xd9638a));
  return parts;
}

/** Broad leaves on stalks, each cut to the middle in several places. */
function monstera(size = 1, count = 11, color = 0xe8e2d6) {
  const random = dice(41),
    parts = pot(0.046, 0.072, color);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4,
      up = 0.05 + (i / count) * 0.085,
      out = 0.028 + random() * 0.045,
      s = new THREE.Shape(),
      w = 0.03 + random() * 0.014;
    s.moveTo(0, 0);
    // Rounded lobes with a cut towards the middle between them, up one side and down the other.
    const lobes = [
      [0.72, -0.16, 0.98, 0.2, 0.4, 0.3],
      [1.08, 0.3, 1.06, 0.62, 0.36, 0.58],
      [1.04, 0.64, 0.92, 0.98, 0.3, 0.86],
      [0.82, 1, 0.52, 1.34, 0, 1.55],
    ];
    for (const [ax, ay, bx, by, x, y] of lobes)
      s.bezierCurveTo(ax * w, ay * w * 1.5, bx * w, by * w * 1.5, x * w, y * w * 1.5);
    for (let k = lobes.length - 1; k >= 0; k--) {
      const [ax, ay, bx, by] = lobes[k],
        [x, y] = k ? lobes[k - 1].slice(4) : [0, 0];
      s.bezierCurveTo(-bx * w, by * w * 1.5, -ax * w, ay * w * 1.5, -x * w, y * w * 1.5);
    }
    const g = new THREE.ShapeGeometry(s, size > 1 ? 10 : 4);
    // The pale veins, on the large one only.
    const vein = (x: number, y: number, from: number, thick: number) => {
      const strip = new THREE.PlaneGeometry(thick, Math.hypot(x, y - from), 1, 5);
      strip.rotateZ(-Math.atan2(x, y - from));
      strip.translate(x / 2, (y + from) / 2, -0.0007);
      return strip;
    };
    const veins =
      size > 1
        ? [
            vein(0, w * 2.2, 0, 0.0016),
            ...[-1, 1].flatMap((side) => [
              vein(side * w * 0.74, w * 0.2, 0, 0.0009),
              vein(side * w * 0.88, w * 0.85, w * 0.35, 0.0009),
              vein(side * w * 0.78, w * 1.34, w * 0.8, 0.0009),
              vein(side * w * 0.4, w * 1.75, w * 1.25, 0.0009),
            ]),
          ]
        : [];
    // Folded a little along the middle, the tip hanging.
    for (const one of [g, ...veins]) {
      const q = one.attributes.position;
      for (let k = 0; k < q.count; k++)
        q.setZ(k, q.getZ(k) - Math.abs(q.getX(k)) * 0.3 + (q.getY(k) / w) ** 2 * w * 0.09);
    }
    g.computeVertexNormals();
    const lean = 0.75 + random() * 0.5,
      hold = (one: G) =>
        one
          .rotateX(lean)
          .rotateY(a)
          .translate(Math.sin(a) * out, 0.062 + up, Math.cos(a) * out);
    hold(g);
    // Lit from above whichever way it is seen, as light shines through a leaf.
    const n = g.attributes.normal;
    for (let k = 0; k < n.count; k++) {
      const v = new THREE.Vector3(n.getX(k), Math.abs(n.getY(k)) + 0.9, n.getZ(k)).normalize();
      n.setXYZ(k, v.x, v.y, v.z);
    }
    parts.push(
      tinted(g, i % 3 ? 0x2f6a3c : 0x4d8a48, 0.75 + random() * 0.5),
      ...veins.map((one) => tinted(hold(one), 0x9dbb7c)),
    );
    const way = new THREE.Vector3(Math.sin(a) * out, up, Math.cos(a) * out),
      stalk = new THREE.CylinderGeometry(
        0.0013 / size ** 0.4,
        0.0018 / size ** 0.4,
        way.length(),
        5,
      );
    stalk.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        way.clone().normalize(),
      ),
    );
    stalk.translate(way.x / 2, 0.062 + way.y / 2, way.z / 2);
    parts.push(tinted(stalk, 0x5d8a4a));
  }
  return parts;
}
/** String of pearls: thin threads full of green beads. */
function pearls() {
  const random = dice(43),
    parts = pot(0.045, 0.062, 0xb9784f);
  for (let v = 0; v < 11; v++) {
    const x = (v - 5) * 0.0125,
      drop = 0.05 + random() * 0.24;
    for (let s = 0; s < drop; s += 0.0125) {
      const over = Math.min(1, s / 0.05);
      parts.push(
        tinted(
          new THREE.IcosahedronGeometry(0.0048 + random() * 0.0018, 0).translate(
            x * (1 + over * 0.5) + (random() - 0.5) * 0.006,
            0.066 - Math.max(0, s - 0.03),
            0.02 + over * 0.125 + (random() - 0.5) * 0.006,
          ),
          0x7fae58,
          0.75 + random() * 0.45,
        ),
      );
    }
  }
  return parts;
}
/** Long leaves, dark with a pale edge and red beneath. */
function calathea() {
  const random = dice(44),
    parts = pot(0.044, 0.068, 0x2f3b38);
  for (let i = 0; i < 15; i++) {
    const long = 0.085 + random() * 0.06,
      lean = 0.15 + (i / 15) * 0.7,
      set = (g: G) => g.rotateY(i * 2.4).translate(0, 0.06, 0);
    parts.push(
      tinted(
        set(leaf(long, 0.046, lean, 0.8, 1)),
        i % 4 ? 0x3c7350 : 0x8c3b55,
        0.8 + random() * 0.4,
      ),
      tinted(set(leaf(long * 0.94, 0.019, lean - 0.015, 0.8, 1).translate(0, 0.002, 0)), 0xb8d39a),
    );
  }
  return parts;
}
/** A rosette of thick leaves in a low bowl. */
function succulent() {
  const parts = pot(0.05, 0.04, 0xcfc7b6);
  for (let i = 0; i < 26; i++) {
    const t = i / 26;
    parts.push(
      tinted(
        leaf(0.05 - t * 0.022, 0.024, 1.25 - t * 1.05, -0.35, 1)
          .rotateY(i * 2.4)
          .translate(0, 0.036 + t * 0.012, 0),
        t > 0.55 ? 0x9cc4a4 : 0x6f9f8b,
        0.85 + (i % 3) * 0.1,
      ),
    );
  }
  return parts;
}
/** Canes of bamboo in a glass of water. */
function bamboo() {
  const random = dice(46),
    parts = [
      tinted(
        new THREE.CylinderGeometry(0.03, 0.028, 0.075, 20, 1, true).translate(0, 0.0375, 0),
        0xc3d6d2,
      ),
      tinted(new THREE.CylinderGeometry(0.027, 0.025, 0.03, 18).translate(0, 0.016, 0), 0x9d9484),
    ];
  for (let i = 0; i < 5; i++) {
    const x = Math.sin(i * 1.3) * 0.014,
      z = Math.cos(i * 1.3) * 0.014,
      tall = 0.12 + random() * 0.06;
    parts.push(tinted(rod(0.0052, tall, 8).translate(x, 0.01, z), 0x6d9c4c));
    for (let y = 0.05; y < tall; y += 0.032)
      parts.push(
        tinted(
          new THREE.CylinderGeometry(0.0063, 0.0063, 0.003, 8).translate(x, 0.01 + y, z),
          0xa9bf76,
        ),
      );
    for (let k = 0; k < 5; k++)
      parts.push(
        tinted(
          leaf(0.07, 0.013, 0.5 + random() * 0.6, 0.8)
            .rotateY(i + k * 1.3)
            .translate(x, tall - 0.012 * k, z),
          0x5f9a45,
          0.8 + random() * 0.4,
        ),
      );
  }
  return parts;
}
/** A small old tree in a flat dish. */
function bonsai() {
  const random = dice(47),
    parts = [
      tinted(slab(0.13, 0.03, 0.08), 0x3b5560),
      tinted(slab(0.12, 0.004, 0.07, 0, 0.029), 0x55703a),
    ],
    trunk = new THREE.CatmullRomCurve3(
      [
        [0.012, 0.03, 0],
        [0.026, 0.065, 0.004],
        [0, 0.1, -0.004],
        [-0.024, 0.13, 0],
        [-0.01, 0.17, 0.002],
      ].map((p) => new THREE.Vector3(...p)),
    );
  parts.push(tinted(new THREE.TubeGeometry(trunk, 18, 0.0068, 7), 0x6b4a33));
  for (const [x, y, w] of [
    [-0.012, 0.185, 0.036],
    [-0.056, 0.146, 0.032],
    [0.046, 0.118, 0.034],
    [0.022, 0.158, 0.027],
  ]) {
    parts.push(
      tinted(
        new THREE.CylinderGeometry(0.0025, 0.0035, Math.abs(x) + 0.014, 5)
          .rotateZ(Math.PI / 2 - 0.2)
          .translate(x / 2, y - 0.02, 0),
        0x6b4a33,
      ),
    );
    for (let i = 0; i < 16; i++)
      parts.push(
        tinted(
          ball(
            x + (random() - 0.5) * w * 1.7,
            y + (random() - 0.4) * 0.014,
            (random() - 0.5) * w * 1.3,
            0.011,
            0.0075,
            0.011,
          ),
          0x3f7440,
          0.7 + random() * 0.6,
        ),
      );
  }
  return parts;
}
function orchid() {
  const parts = pot(0.04, 0.062, 0xf0ece2);
  for (let i = 0; i < 6; i++)
    parts.push(
      tinted(
        leaf(0.09, 0.03, 0.9, 0.9, 1)
          .rotateY(i * 1.05)
          .translate(0, 0.055, 0),
        0x3f7345,
      ),
    );
  for (const side of [-1, 1]) {
    const stem = new THREE.CatmullRomCurve3(
      [
        [0, 0.055, 0],
        [side * 0.01, 0.15, 0.008],
        [side * 0.03, 0.215, 0.024],
        [side * 0.068, 0.225, 0.045],
      ].map((p) => new THREE.Vector3(...p)),
    );
    parts.push(tinted(new THREE.TubeGeometry(stem, 16, 0.0015, 5), 0x567a3d));
    for (let k = 0; k < 5; k++) {
      const at = stem.getPoint(0.6 + k * 0.1);
      for (let i = 0; i < 5; i++)
        parts.push(
          tinted(
            new THREE.CircleGeometry(0.0095, 9)
              .scale(0.75, 1, 1)
              .translate(0, 0.0095, 0)
              .rotateZ((i / 5) * Math.PI * 2)
              .translate(at.x, at.y - 0.004, at.z + 0.007),
            side > 0 ? 0xf3e3ea : 0xd58bb0,
          ),
        );
      parts.push(tinted(ball(at.x, at.y - 0.004, at.z + 0.009, 0.0035), 0xc9a13a));
    }
  }
  return parts;
}

/** Painted things and leaves; a thin leaf is as bright from behind, the light comes through it.
 * `always`: its normals point at the light already, whichever side is seen. */
export function foliage(always = false) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
      normal = normalize( vNormal );
      ${always ? '' : 'if ( dot( normal, vViewPosition ) < 0.0 ) normal = - normal;'}`,
    );
  };
  material.customProgramCacheKey = () => 'leaves' + always;
  return material;
}

/** Plants for the floor, as tall as a child. */
export function floorPlants() {
  return [
    mergeGeometries(monstera(6, 17)).scale(5.6, 5.9, 5.6),
    mergeGeometries(swordPlant()).scale(4.2, 4.4, 4.2),
  ];
}

function globe() {
  const g = new THREE.SphereGeometry(0.076, 44, 28).toNonIndexed(),
    p = g.attributes.position,
    color = new Float32Array(p.count * 3),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2) + 0.5,
      v = p.getY(i) / 0.152 + 0.5,
      land = noise(u * 5, v * 4, 5, 90) * 0.7 + noise(u * 12, v * 9, 12, 91) * 0.3;
    c.set(land > 0.53 ? (land > 0.62 ? 0xa98647 : 0xc7a765) : 0x4f7f88);
    if (Math.abs(v - 0.5) > 0.46) c.set(0xe5ddc8);
    c.toArray(color, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.deleteAttribute('uv');
  g.rotateZ(-0.41).translate(0, 0.142, 0);
  return [
    g,
    tinted(
      new THREE.TorusGeometry(0.084, 0.004, 8, 40, Math.PI * 1.1)
        .rotateZ(-2.1)
        .translate(0, 0.142, 0),
      BRASS,
    ),
    tinted(rod(0.005, 0.05), BRASS).translate(0, 0.012, 0),
    tinted(
      turned([
        [0, 0],
        [0.052, 0],
        [0.05, 0.01],
        [0.02, 0.018],
        [0, 0.022],
      ]),
      0x4a2a1a,
    ),
  ];
}

function radio() {
  const s = new THREE.Shape();
  s.moveTo(-0.12, 0);
  s.lineTo(0.12, 0);
  s.lineTo(0.12, 0.115);
  s.quadraticCurveTo(0.12, 0.165, 0.07, 0.165);
  s.lineTo(-0.07, 0.165);
  s.quadraticCurveTo(-0.12, 0.165, -0.12, 0.115);
  const box = new THREE.ExtrudeGeometry(s, {
      depth: 0.09,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelOffset: -0.005,
      curveSegments: 8,
    }).translate(0, 0.008, -0.055),
    f = 0.0405,
    parts = [
      tinted(box, 0x7a4424),
      tinted(slab(0.112, 0.112, 0.003, -0.046, 0.034, f), 0xcdb27c),
      tinted(slab(0.07, 0.058, 0.003, 0.064, 0.088, f), 0xf0dcae),
      tinted(slab(0.0025, 0.046, 0.002, 0.07, 0.094, f + 0.002), 0xb23a24),
    ];
  for (let i = 0; i < 7; i++)
    parts.push(tinted(slab(0.005, 0.112, 0.006, -0.094 + i * 0.016, 0.034, f), 0x5b3018));
  for (let i = 0; i < 5; i++)
    parts.push(tinted(slab(0.055, 0.0015, 0.002, 0.064, 0.098 + i * 0.01, f + 0.0015), 0x5b4526));
  for (const x of [0.044, 0.084])
    parts.push(
      tinted(
        new THREE.CylinderGeometry(0.013, 0.014, 0.014, 18)
          .rotateX(Math.PI / 2)
          .translate(x, 0.054, f + 0.006),
        0xe6d8b4,
      ),
      tinted(
        new THREE.CylinderGeometry(0.006, 0.006, 0.017, 12)
          .rotateX(Math.PI / 2)
          .translate(x, 0.054, f + 0.006),
        BRASS,
      ),
    );
  for (const x of [-0.09, 0.09]) parts.push(tinted(slab(0.03, 0.008, 0.07, x, 0, -0.01), 0x24140c));
  return parts;
}

/** A sleeve against the back of the shelf with its record half out. */
function record(cover: number, second: number, label: number) {
  const lean = (g: G) => g.rotateX(-0.12).translate(0, 0.002, -0.05),
    disc = (r: number, z: number, t = 0.002) =>
      new THREE.CylinderGeometry(r, r, t, 44).rotateX(Math.PI / 2).translate(0.066, 0.122, z),
    parts = [
      tinted(lean(slab(0.235, 0.235, 0.004, -0.028, 0, 0.004)), cover),
      tinted(lean(new THREE.CircleGeometry(0.076, 36).translate(-0.05, 0.13, 0.0068)), second),
      tinted(lean(new THREE.CircleGeometry(0.046, 32).translate(-0.05, 0.13, 0.0074)), cover, 1.35),
      tinted(lean(slab(0.17, 0.007, 0.001, -0.028, 0.026, 0.0068)), 0xeee2c8),
      tinted(lean(slab(0.1, 0.005, 0.001, -0.063, 0.014, 0.0068)), 0xeee2c8, 0.8),
      tinted(lean(disc(0.117, 0)), 0x121214),
      tinted(lean(disc(0.038, 0.0006)), label),
    ];
  for (const r of [0.05, 0.063, 0.075, 0.088, 0.1, 0.111])
    parts.push(
      tinted(
        lean(new THREE.RingGeometry(r, r + 0.0016, 44).translate(0.066, 0.122, 0.0014)),
        0x3a3a40,
      ),
    );
  return parts;
}

type Head = {
  /** How far down the beard reaches, and how wide it is. */
  beard: number;
  wide: number;
  /** Where the hair begins, from the crown down; and how far it stands out. */
  brow: number;
  curl: number;
  nose: number;
  band?: boolean;
};
/** A philosopher down to the chest, in marble. */
function bust(seed: number, one: Head) {
  const random = dice(seed),
    parts = [
      tinted(
        turned([
          [0, 0],
          [0.034, 0],
          [0.034, 0.008],
          [0.025, 0.013],
          [0.02, 0.022],
          [0.022, 0.034],
          [0.032, 0.04],
          [0, 0.042],
        ]),
        MARBLE,
        0.92,
      ),
    ],
    marble = (g: G, shade = 1) => parts.push(tinted(g, MARBLE, shade));
  // Shoulders and chest, cut off below, with a cloak across them.
  const chest = new THREE.SphereGeometry(1, 26, 16).scale(0.066, 0.056, 0.036),
    p = chest.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      fold = 0.0028 * Math.sin((p.getX(i) + y * 0.8) * 210) * (p.getZ(i) > 0 ? 1 : 0);
    p.setXYZ(i, p.getX(i) * (y < 0 ? 1 + y * 7 : 1), Math.max(-0.048, y), p.getZ(i) + fold);
  }
  chest.computeVertexNormals();
  marble(chest.translate(0, 0.088, 0));
  marble(
    new THREE.CylinderGeometry(0.0165, 0.024, 0.045, 16).rotateX(0.12).translate(0, 0.145, 0.002),
    0.94,
  );
  const Y = 0.186,
    skull = new THREE.SphereGeometry(1, 28, 22).scale(0.0275, 0.037, 0.033),
    s = skull.attributes.position;
  for (let i = 0; i < s.count; i++) {
    const x = s.getX(i),
      y = s.getY(i),
      z = s.getZ(i);
    if (z <= 0) continue;
    // Sockets beside the nose, hollow cheeks.
    const eye = Math.exp(-(((Math.abs(x) - 0.0105) / 0.006) ** 2) - ((y - 0.003) / 0.0055) ** 2),
      cheek = Math.exp(-(((Math.abs(x) - 0.017) / 0.007) ** 2) - ((y + 0.015) / 0.008) ** 2);
    s.setZ(i, z - eye * 0.0055 - cheek * 0.003);
  }
  skull.computeVertexNormals();
  marble(skull.translate(0, Y, 0));
  marble(ball(0, Y - 0.004, 0.0335, 0.0048 * one.nose, 0.0105, 0.0065));
  marble(ball(0, Y - 0.0115, 0.0355, 0.0058 * one.nose, 0.0042, 0.0045));
  for (const x of [-1, 1]) {
    marble(ball(x * 0.0105, Y + 0.0095, 0.0275, 0.0095, 0.0032, 0.005));
    marble(ball(x * 0.0105, Y + 0.002, 0.0245, 0.0048, 0.0036, 0.004), 0.95);
    marble(ball(x * 0.0275, Y - 0.002, -0.002, 0.0035, 0.009, 0.006));
  }
  marble(ball(0, Y - 0.0205, 0.0285, 0.0085, 0.0024, 0.004), 0.9);
  // Hair and beard, lock by lock.
  for (let i = 0; i < 74; i++) {
    const y = 1 - ((i + 0.5) / 74) * 1.55,
      a = i * 2.39996,
      ring = Math.sqrt(1 - y * y),
      front = Math.cos(a) * ring;
    if (y > one.brow || (front > 0.42 && y < 0.62)) continue;
    const r = 0.0058 + random() * 0.0035 + one.curl * 0.3;
    marble(
      ball(
        Math.sin(a) * ring * (0.0275 + one.curl),
        Y + y * (0.036 + one.curl),
        front * (0.032 + one.curl) - 0.002,
        r,
        r * 1.15,
        r,
      ),
      0.86 + random() * 0.16,
    );
  }
  for (let i = 0; i < 46; i++) {
    const t = i / 46,
      down = 0.012 + t * one.beard,
      half = one.wide * (1 - (t * 0.85) ** 2),
      x = (random() * 2 - 1) * half,
      r = 0.0062 + random() * 0.002;
    if (down < 0.022 && Math.abs(x) < 0.0075) continue;
    marble(
      ball(x, Y - down, 0.0265 - (x / 0.025) ** 2 * 0.016 - t * 0.003, r * 0.85, r * 1.35, r),
      0.86 + random() * 0.16,
    );
  }
  if (one.band)
    marble(
      new THREE.TorusGeometry(0.032, 0.0028, 8, 36)
        .rotateX(Math.PI / 2 - 0.12)
        .scale(0.96, 1, 1.12)
        .translate(0, Y + 0.017, -0.002),
    );
  return parts;
}

function hourglass() {
  const parts = [
    tinted(
      turned([
        [0, 0.018],
        [0.028, 0.022],
        [0.031, 0.045],
        [0.018, 0.075],
        [0.004, 0.09],
        [0.018, 0.105],
        [0.031, 0.135],
        [0.028, 0.158],
        [0, 0.162],
      ]),
      0xb9cfd0,
    ),
    tinted(new THREE.ConeGeometry(0.029, 0.034, 20).translate(0, 0.04, 0.0025), 0xd9b06a),
  ];
  for (const y of [0, 0.162])
    parts.push(
      tinted(
        new THREE.CylinderGeometry(0.042, 0.042, 0.016, 28).translate(0, y + 0.008, 0),
        0x5a3018,
      ),
    );
  for (let i = 0; i < 3; i++)
    parts.push(
      tinted(
        rod(0.0036, 0.15).translate(
          Math.sin(i * 2.09 + 1) * 0.036,
          0.012,
          Math.cos(i * 2.09 + 1) * 0.036,
        ),
        BRASS,
      ),
    );
  return parts;
}
/** Rings of the heavens around a small earth. */
function armillary() {
  const ring = (r: number, x: number, z: number, t = 0.0028) =>
      tinted(
        new THREE.TorusGeometry(r, t, 8, 48).rotateX(x).rotateZ(z).translate(0, 0.142, 0),
        BRASS,
      ),
    parts = [
      ring(0.078, 0, 0, 0.0036),
      ring(0.075, Math.PI / 2, 0.41),
      ring(0.07, Math.PI / 2, -0.05),
      ring(0.066, 0.9, 0.3),
      tinted(ball(0, 0.142, 0, 0.017), 0x4d7f8a),
      tinted(rod(0.002, 0.17).translate(0, -0.085, 0).rotateZ(-0.41).translate(0, 0.142, 0), BRASS),
      tinted(rod(0.005, 0.055).translate(0, 0.012, 0), BRASS),
      tinted(
        turned([
          [0, 0],
          [0.044, 0],
          [0.042, 0.008],
          [0.014, 0.016],
          [0, 0.02],
        ]),
        BRASS,
        0.8,
      ),
    ];
  return parts;
}
function camera() {
  const parts = [
    tinted(slab(0.128, 0.066, 0.042, 0, 0, 0), 0x2a2320),
    tinted(slab(0.128, 0.014, 0.042, 0, 0.066, 0), 0xc3bdb0),
    tinted(slab(0.042, 0.02, 0.034, 0, 0.078, 0), 0xc3bdb0, 0.9),
    tinted(slab(0.016, 0.01, 0.002, 0, 0.083, 0.018), 0x1c2a33),
  ];
  for (const [r, z, c] of [
    [0.028, 0.03, 0xc3bdb0],
    [0.024, 0.042, 0x201c1a],
    [0.016, 0.052, 0x33506a],
  ])
    parts.push(
      tinted(
        new THREE.CylinderGeometry(r, r, 0.022, 28).rotateX(Math.PI / 2).translate(0, 0.036, z),
        c,
      ),
    );
  for (const x of [-0.046, 0.046])
    parts.push(
      tinted(new THREE.CylinderGeometry(0.01, 0.01, 0.01, 18).translate(x, 0.085, 0), 0x9b958a),
    );
  return parts;
}
function vase() {
  const random = dice(12),
    parts = [
      tinted(
        turned(
          [
            [0, 0],
            [0.024, 0],
            [0.042, 0.03],
            [0.043, 0.055],
            [0.022, 0.09],
            [0.014, 0.112],
            [0.019, 0.122],
            [0.012, 0.118],
          ],
          26,
        ),
        0xdcd6c8,
      ),
    ];
  // Dried grass.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      lean = 0.1 + random() * 0.24,
      long = 0.08 + random() * 0.035;
    parts.push(
      tinted(rod(0.0009, long, 5).rotateX(lean).rotateY(a).translate(0, 0.115, 0), 0xb99a62),
      tinted(
        ball(0, long, 0, 0.006, 0.019, 0.006).rotateX(lean).rotateY(a).translate(0, 0.115, 0),
        0xd8bd88,
        0.8 + random() * 0.4,
      ),
    );
  }
  return parts;
}
/** A small sailing ship on a stand. */
function ship() {
  const hull = new THREE.SphereGeometry(1, 24, 12).scale(0.082, 0.032, 0.02),
    p = hull.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(i, Math.min(p.getY(i), 0.004 + (p.getX(i) / 0.082) ** 2 * 0.012));
  hull.computeVertexNormals();
  const parts = [
    tinted(hull.translate(0, 0.055, 0), 0x6d3c1f),
    tinted(slab(0.07, 0.008, 0.045), 0x3a2012),
    tinted(slab(0.006, 0.03, 0.03, -0.024, 0.008), 0x3a2012),
    tinted(slab(0.006, 0.03, 0.03, 0.024, 0.008), 0x3a2012),
    tinted(rod(0.0016, 0.06, 6).rotateZ(-1.25).translate(0.07, 0.066, 0), 0x4a2a16),
  ];
  for (const [x, h] of [
    [-0.042, 0.13],
    [0.002, 0.16],
    [0.044, 0.125],
  ]) {
    parts.push(tinted(rod(0.0022, h, 8).translate(x, 0.055, 0), 0x4a2a16));
    for (const [y, w, tall] of [
      [0.036, 0.042, h * 0.36],
      [0.036 + h * 0.4, 0.032, h * 0.28],
    ]) {
      const sail = new THREE.PlaneGeometry(w, tall, 5, 5),
        q = sail.attributes.position;
      for (let i = 0; i < q.count; i++)
        q.setZ(
          i,
          0.009 * Math.cos((q.getX(i) / w) * Math.PI) * Math.cos((q.getY(i) / tall) * Math.PI),
        );
      sail.computeVertexNormals();
      sail.rotateY(0.55).translate(x, 0.055 + y + tall / 2, 0.003);
      parts.push(tinted(sail, 0xe9ddc2));
    }
  }
  return parts;
}

/** `most`: no more than this many in the whole room. */
type Kind = { wide: number; often: number; most?: number; make: () => G[] };
const KINDS: Kind[] = [
  { wide: 0.2, often: 3, make: fern },
  { wide: 0.1, often: 3, make: swordPlant },
  { wide: 0.17, often: 3.4, make: ivy },
  { wide: 0.09, often: 2, make: cactus },
  { wide: 0.16, often: 3, make: () => monstera() },
  { wide: 0.15, often: 3, make: pearls },
  { wide: 0.17, often: 3, make: calathea },
  { wide: 0.12, often: 2.4, make: succulent },
  { wide: 0.12, often: 2.4, make: bamboo },
  { wide: 0.17, often: 2.4, make: bonsai },
  { wide: 0.17, often: 2.4, make: orchid },
  { wide: 0.18, often: 1, most: 2, make: globe },
  { wide: 0.26, often: 1.8, make: radio },
  { wide: 0.33, often: 1.3, make: () => record(0x8f2f24, 0xe0a63c, 0xd9a441) },
  { wide: 0.33, often: 1.3, make: () => record(0x1f4a4c, 0xe6d3a8, 0xc2452d) },
  // Socrates, Plato, Aristotle, and Marcus Aurelius.
  {
    wide: 0.14,
    often: 1.5,
    make: () => bust(21, { beard: 0.034, wide: 0.024, brow: 0.45, curl: 0.0005, nose: 1.35 }),
  },
  {
    wide: 0.14,
    often: 1.5,
    make: () => bust(22, { beard: 0.05, wide: 0.021, brow: 1, curl: 0.0012, nose: 1, band: true }),
  },
  {
    wide: 0.14,
    often: 1.5,
    make: () => bust(23, { beard: 0.027, wide: 0.021, brow: 1, curl: 0.0002, nose: 0.9 }),
  },
  {
    wide: 0.14,
    often: 1.5,
    make: () => bust(24, { beard: 0.036, wide: 0.022, brow: 1, curl: 0.0065, nose: 0.95 }),
  },
  { wide: 0.09, often: 1.4, make: hourglass },
  { wide: 0.17, often: 0.8, most: 2, make: armillary },
  { wide: 0.14, often: 1.4, make: camera },
  { wide: 0.1, often: 2, make: vase },
  { wide: 0.19, often: 1.5, make: ship },
];

export class Curios {
  private put = KINDS.map(() => [] as THREE.Matrix4[]);
  private last = -1;
  constructor(private random: () => number) {}

  /** Something that fits into `room` metres; null if nothing does. */
  pick(room: number) {
    const fits = KINDS.map((k, i) =>
        k.wide < room && i !== this.last && this.put[i].length < (k.most ?? 99) ? k.often : 0,
      ),
      total = fits.reduce((a, b) => a + b, 0);
    if (!total) return null;
    let r = this.random() * total,
      kind = 0;
    while ((r -= fits[kind]) > 0 && kind < KINDS.length - 1) kind++;
    this.last = kind;
    return { kind, wide: KINDS[kind].wide };
  }

  /** `at`: the middle of its foot; `turn`: which way it looks. */
  stand(kind: number, at: THREE.Vector3, turn: number) {
    this.put[kind].push(
      new THREE.Matrix4()
        .makeRotationY(turn + (this.random() - 0.5) * (KINDS[kind].wide > 0.25 ? 0.12 : 0.6))
        .setPosition(at),
    );
  }

  build() {
    const group = new THREE.Group(),
      material = foliage();
    this.put.forEach((list, i) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(mergeGeometries(KINDS[i].make()), material, list.length);
      list.forEach((one, k) => m.setMatrixAt(k, one));
      m.receiveShadow = true;
      m.computeBoundingSphere();
      group.add(m);
    });
    return group;
  }
}
