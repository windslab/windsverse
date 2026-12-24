import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A hundred years of cameras, from the folding camera to the mirrorless one. Each stands on y = 0 and
// looks along +z, in metres. A camera is one mesh: colour, roughness and metal are written on its
// corners, so a shelf full of them costs no more than a single one.

export type Finish = [color: number, rough: number, metal: number, kind?: number];
/** Kinds of surface that the shader draws: smooth, grained leather, coated glass. */
export const LEATHER = 1,
  GLASS = 2;
const CHROME: Finish = [0xc9c7c1, 0.27, 0.85],
  SATIN: Finish = [0xb3b1aa, 0.42, 0.75],
  BLACK: Finish = [0x17181a, 0.42, 0.2],
  RUBBER: Finish = [0x101112, 0.85, 0],
  HIDE: Finish = [0x1b1a19, 0.72, 0, LEATHER],
  BRASS: Finish = [0xa8823f, 0.33, 0.85],
  LENS: Finish = [0x07090d, 0.06, 0.1, GLASS],
  WHITE: Finish = [0xe8e4da, 0.45, 0];

const c = new THREE.Color();
export class Kit {
  parts: THREE.BufferGeometry[] = [];
  constructor(readonly round: number) {}
  add(g: THREE.BufferGeometry, [color, rough, metal, kind = 0]: Finish, x = 0, y = 0, z = 0) {
    const one = g.index ? g.toNonIndexed() : g,
      n = one.attributes.position.count,
      tint = new Float32Array(n * 3),
      finish = new Float32Array(n * 3);
    c.setHex(color);
    for (let i = 0; i < n; i++) {
      tint.set([c.r, c.g, c.b], i * 3);
      finish.set([rough, metal, kind], i * 3);
    }
    one.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    one.setAttribute('finish', new THREE.BufferAttribute(finish, 3));
    one.deleteAttribute('uv');
    one.translate(x, y, z);
    this.parts.push(one);
    return this;
  }
  /** A box with softened edges, standing on `y`. */
  box(f: Finish, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.003) {
    const g =
      r > 0.0012
        ? new RoundedBoxGeometry(
            w,
            h,
            d,
            this.round > 20 ? 3 : 2,
            Math.min(r, w / 2.1, h / 2.1, d / 2.1),
          )
        : new THREE.BoxGeometry(w, h, d);
    return this.add(g, f, x, y + h / 2, z);
  }
  /** A slab with round ends as seen from above, standing on `y`. */
  slab(f: Finish, w: number, h: number, d: number, y: number, r = d * 0.4, x = 0, z = 0) {
    const a = w / 2 - r,
      b = d / 2 - r,
      s = new THREE.Shape(),
      bevel = Math.min(0.0012, h / 4);
    s.absarc(a, b, r - bevel, 0, Math.PI / 2);
    s.absarc(-a, b, r - bevel, Math.PI / 2, Math.PI);
    s.absarc(-a, -b, r - bevel, Math.PI, Math.PI * 1.5);
    s.absarc(a, -b, r - bevel, Math.PI * 1.5, Math.PI * 2);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: h - bevel * 2,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      curveSegments: Math.max(4, this.round / 4),
    });
    g.rotateX(-Math.PI / 2);
    return this.add(g, f, x, y + bevel, z);
  }
  /** A knob or dial standing on `y`, ribbed when `teeth` is given. */
  dial(f: Finish, r: number, h: number, x: number, y: number, z: number, teeth = false) {
    const n = teeth ? Math.max(24, this.round * 2) : this.round,
      g = new THREE.CylinderGeometry(r * 0.97, r, h, n);
    if (teeth) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = Math.round(((Math.atan2(p.getZ(i), p.getX(i)) + 7) / (Math.PI * 2)) * n);
        if (k % 2) p.setXYZ(i, p.getX(i) * 0.93, p.getY(i), p.getZ(i) * 0.93);
      }
      g.computeVertexNormals();
    }
    return this.add(g, f, x, y + h / 2, z);
  }
  /** Something turned about the line of sight: pairs of radius and distance forward. */
  turned(f: Finish, points: [number, number][], x: number, y: number, z: number) {
    const g = new THREE.LatheGeometry(
      points.map(([r, q]) => new THREE.Vector2(r, q)),
      this.round,
    );
    return this.add(g.rotateX(Math.PI / 2), f, x, y, z);
  }
  /** A lens: rings of the barrel from the body outwards, and the glass sunk into it. */
  lens(
    r: number,
    long: number,
    x: number,
    y: number,
    z: number,
    { barrel = BLACK, ring = SATIN, rim = BLACK, glass = 0.62, ribs = true } = {},
  ) {
    this.turned(
      ring,
      [
        [0, 0],
        [r * 1.08, 0],
        [r * 1.08, long * 0.2],
        [r, long * 0.2],
      ],
      x,
      y,
      z,
    );
    this.turned(
      barrel,
      [
        [r * 0.99, long * 0.18],
        [r * 0.99, long * 0.86],
        [r * 0.9, long * 0.88],
      ],
      x,
      y,
      z,
    );
    if (ribs && this.round > 14) {
      const n = Math.round(this.round * 1.4);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          tooth = new THREE.BoxGeometry(r * 0.09, r * 0.05, long * 0.26).rotateZ(a + Math.PI / 2);
        this.add(tooth, barrel, x + Math.cos(a) * r, y + Math.sin(a) * r, z + long * 0.52);
      }
    }
    this.turned(
      rim,
      [
        [r * 0.94, long * 0.84],
        [r * 0.95, long],
        [r * 0.86, long],
        [r * glass, long * 0.8],
      ],
      x,
      y,
      z,
    );
    return this.glass(r * glass * 1.02, x, y, z + long * 0.8);
  }
  glass(r: number, x: number, y: number, z: number) {
    return this.turned(
      LENS,
      [
        [r, 0],
        [r * 0.8, r * 0.13],
        [r * 0.5, r * 0.24],
        [r * 0.2, r * 0.29],
        [0, r * 0.3],
      ],
      x,
      y,
      z,
    );
  }
  /** Done: the whole camera as one mesh. */
  make(scale = 1) {
    const g = mergeGeometries(this.parts)!;
    g.scale(scale, scale, scale);
    return g;
  }
}

/** The one material all cameras, frames and lamps in the room share. */
export function finished() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 finish; varying vec3 vFinish, vOwn;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFinish = finish; vOwn = position;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFinish, vOwn;
        float bit(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float pebble(vec3 p){
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(bit(i), bit(i + vec3(1,0,0)), f.x), mix(bit(i + vec3(0,1,0)), bit(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(bit(i + vec3(0,0,1)), bit(i + vec3(1,0,1)), f.x), mix(bit(i + vec3(0,1,1)), bit(i + vec3(1,1,1)), f.x), f.y), f.z) - .5;
        }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float grained = step(.5, vFinish.z) * step(vFinish.z, 1.5) * (1. - smoothstep(.0004, .0016, length(fwidth(vOwn))));
        if (grained > .01) {
          vec3 q = vOwn * 2700.;
          normal = normalize(normal + vec3(pebble(q), pebble(q + 9.), pebble(q + 17.)) * .42 * grained);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (vFinish.z > 1.5) {
          // The coating on the glass: violet head-on, green towards the edge.
          float slant = 1. - abs(dot(normalize(vViewPosition), normalize(vNormal)));
          totalEmissiveRadiance += mix(vec3(.030, .016, .075), vec3(.012, .070, .052), smoothstep(.05, .5, slant)) * (.6 + slant);
        }`,
      );
  };
  return m;
}

type Model = { geometry: THREE.BufferGeometry; w: number; h: number };
/** The collection, oldest first. `fine` is how round the round parts are. */
export function collection(fine: number): Model[] {
  const kit = () => new Kit(fine),
    all: Kit[] = [];

  // A folding camera of the twenties, opened up: a bed with rails, bellows and a brass lens.
  for (const hide of [HIDE, [0x5a2f1d, 0.7, 0, LEATHER] as Finish]) {
    const k = kit()
      .box(hide, 0.092, 0.17, 0.034, 0, 0, -0.03, 0.005)
      .box(BRASS, 0.07, 0.004, 0.092, 0, 0.018, 0.034, 0)
      .box(CHROME, 0.004, 0.006, 0.09, -0.022, 0.021, 0.034, 0)
      .box(CHROME, 0.004, 0.006, 0.09, 0.022, 0.021, 0.034, 0);
    for (let i = 0; i < 9; i++) {
      const t = i / 8,
        s = 0.076 - t * 0.034;
      k.box(
        i % 2 ? HIDE : [0x2a2624, 0.9, 0],
        s - (i % 2) * 0.006,
        s * 1.25 - (i % 2) * 0.006,
        0.008,
        0,
        0.085 - s * 0.62,
        -0.011 + t * 0.062,
        0,
      );
    }
    k.box(BLACK, 0.052, 0.066, 0.004, 0, 0.05, 0.057, 0)
      .turned(
        BRASS,
        [
          [0, 0],
          [0.023, 0],
          [0.023, 0.008],
          [0.016, 0.012],
          [0.016, 0.018],
          [0.011, 0.018],
        ],
        0,
        0.085,
        0.059,
      )
      .glass(0.011, 0, 0.085, 0.074)
      .box(CHROME, 0.012, 0.012, 0.012, 0.022, 0.117, 0.057, 0.002)
      .box(hide, 0.05, 0.006, 0.012, 0, 0.17, -0.03, 0.002);
    all.push(k);
  }

  // A twin-lens reflex with its hood up.
  {
    const k = kit()
      .box(HIDE, 0.074, 0.098, 0.066, 0, 0.004, 0, 0.004)
      .box(CHROME, 0.077, 0.005, 0.07, 0, 0, 0, 0.002)
      .box(CHROME, 0.077, 0.005, 0.07, 0, 0.1, 0, 0.002)
      .box(BLACK, 0.056, 0.088, 0.012, 0, 0.007, 0.038, 0.004);
    for (const [x, z, w, d] of [
      [0, -0.029, 0.062, 0.002],
      [-0.03, 0, 0.002, 0.058],
      [0.03, 0, 0.002, 0.058],
    ])
      k.box(BLACK, w, 0.04, d, x, 0.105, z, 0);
    k.box([0x9fb2b4, 0.15, 0.1], 0.054, 0.001, 0.054, 0, 0.106, 0, 0);
    for (const [y, r] of [
      [0.032, 0.019],
      [0.074, 0.018],
    ])
      k.turned(
        CHROME,
        [
          [0, 0],
          [r, 0],
          [r, 0.01],
          [r * 0.82, 0.012],
          [r * 0.7, 0.007],
        ],
        0,
        y,
        0.044,
      ).glass(r * 0.72, 0, y, 0.05);
    k.add(
      new THREE.CylinderGeometry(0.013, 0.013, 0.01, fine).rotateZ(Math.PI / 2),
      CHROME,
      0.042,
      0.07,
      0.005,
    )
      .add(
        new THREE.CylinderGeometry(0.0025, 0.0025, 0.018, 8).rotateZ(Math.PI / 2),
        CHROME,
        0.055,
        0.052,
        0.005,
      )
      .add(
        new THREE.CylinderGeometry(0.012, 0.012, 0.008, fine).rotateZ(Math.PI / 2),
        SATIN,
        -0.041,
        0.055,
        0.01,
      );
    all.push(k);
  }

  // A box camera: two little windows and one big eye.
  for (const hide of [HIDE, [0x26402f, 0.7, 0, LEATHER] as Finish])
    all.push(
      kit()
        .box(hide, 0.082, 0.108, 0.12, 0, 0, 0, 0.003)
        .box([0x232323, 0.5, 0.3], 0.074, 0.1, 0.004, 0, 0.004, 0.061, 0.001)
        .turned(
          CHROME,
          [
            [0.014, 0],
            [0.015, 0.004],
            [0.011, 0.004],
          ],
          0,
          0.046,
          0.063,
        )
        .glass(0.0115, 0, 0.046, 0.0635)
        .turned(
          CHROME,
          [
            [0.007, 0],
            [0.0075, 0.003],
            [0.005, 0.003],
          ],
          -0.02,
          0.088,
          0.063,
        )
        .glass(0.0055, -0.02, 0.088, 0.0635)
        .turned(
          CHROME,
          [
            [0.007, 0],
            [0.0075, 0.003],
            [0.005, 0.003],
          ],
          0.02,
          0.088,
          0.063,
        )
        .glass(0.0055, 0.02, 0.088, 0.0635)
        .add(
          new THREE.TorusGeometry(0.032, 0.0035, 6, fine, Math.PI)
            .rotateY(Math.PI / 2)
            .scale(2, 0.42, 1),
          hide,
          0,
          0.107,
          0,
        )
        .dial(CHROME, 0.008, 0.006, 0.05, 0.075, 0.02),
    );

  // A rangefinder of the fifties, in chrome and in black.
  for (const [top, hide] of [
    [CHROME, HIDE],
    [BLACK, HIDE],
    [CHROME, [0x6a3420, 0.65, 0, LEATHER] as Finish],
  ]) {
    all.push(
      kit()
        .slab(top, 0.136, 0.007, 0.034, 0)
        .slab(hide, 0.135, 0.04, 0.033, 0.007)
        .slab(top, 0.136, 0.023, 0.034, 0.047)
        .box(BLACK, 0.017, 0.011, 0.002, -0.05, 0.053, 0.0165, 0)
        .glass(0.0055, -0.05, 0.0585, 0.0172)
        .box([0x9aa6a8, 0.2, 0.2], 0.016, 0.008, 0.002, 0, 0.0545, 0.0165, 0)
        .box(BLACK, 0.007, 0.006, 0.002, 0.036, 0.0555, 0.0165, 0)
        .dial(top, 0.0095, 0.008, 0.05, 0.07, 0, true)
        .dial(top, 0.0085, 0.006, 0.022, 0.07, 0, true)
        .dial(CHROME, 0.004, 0.006, 0.036, 0.07, 0.004)
        .dial(top, 0.0105, 0.007, -0.05, 0.07, 0, true)
        .box(CHROME, 0.02, 0.0025, 0.018, -0.012, 0.07, 0, 0)
        .lens(0.024, 0.034, 0.004, 0.033, 0.016, {
          barrel: top,
          rim: BLACK,
          ring: CHROME,
          glass: 0.55,
        }),
    );
  }

  // The single-lens reflex of the seventies with its pointed roof.
  for (const [top, hide, long] of [
    [CHROME, HIDE, 0.045],
    [BLACK, HIDE, 0.07],
  ] as [Finish, Finish, number][]) {
    const prism = new THREE.CylinderGeometry(0.014, 0.027, 0.02, 4, 1)
      .rotateY(Math.PI / 4)
      .scale(1.25, 1, 0.95);
    all.push(
      kit()
        .slab(top, 0.142, 0.009, 0.04, 0, 0.009)
        .slab(hide, 0.141, 0.046, 0.039, 0.009, 0.009)
        .slab(top, 0.142, 0.016, 0.04, 0.055, 0.009)
        .add(prism, top, 0, 0.081, -0.001)
        .box(top, 0.034, 0.016, 0.01, 0, 0.066, 0.021, 0.002)
        .box(BLACK, 0.018, 0.004, 0.016, 0, 0.09, -0.002, 0)
        .dial(top, 0.0115, 0.008, -0.052, 0.071, 0, true)
        .dial(top, 0.0105, 0.008, 0.036, 0.071, 0, true)
        .dial(CHROME, 0.0045, 0.006, 0.054, 0.071, 0.006)
        .add(
          new THREE.CylinderGeometry(0.005, 0.005, 0.014, 10).rotateX(Math.PI / 2),
          top,
          -0.036,
          0.04,
          0.024,
        )
        .lens(0.031, long, 0, 0.036, 0.019, { glass: 0.68 }),
    );
  }

  // The instant camera: a wedge with a wide mouth and a stripe of colours.
  for (const shell of [WHITE, [0x1c1d1f, 0.5, 0] as Finish]) {
    const side = new THREE.Shape()
        .moveTo(0.06, 0)
        .lineTo(0.064, 0.03)
        .lineTo(0.03, 0.044)
        .lineTo(0.022, 0.098)
        .lineTo(-0.012, 0.106)
        .lineTo(-0.07, 0.036)
        .lineTo(-0.074, 0),
      body = new THREE.ExtrudeGeometry(side, {
        depth: 0.106,
        bevelSize: 0.003,
        bevelThickness: 0.003,
        bevelSegments: 2,
      });
    body.translate(0, 0, -0.053).rotateY(-Math.PI / 2);
    const k = kit()
      .add(body, shell, 0, 0.003, 0)
      .box(BLACK, 0.092, 0.006, 0.004, 0, 0.014, 0.065, 0)
      .turned(
        BLACK,
        [
          [0, 0],
          [0.023, 0],
          [0.023, 0.013],
          [0.012, 0.013],
        ],
        0,
        0.069,
        0.026,
      )
      .glass(0.0125, 0, 0.069, 0.036)
      .box([0xf3efdf, 0.25, 0], 0.03, 0.017, 0.004, -0.034, 0.081, 0.025, 0.002)
      .box(BLACK, 0.017, 0.015, 0.004, 0.036, 0.082, 0.025, 0.002)
      .dial([0xc8372c, 0.4, 0], 0.007, 0.004, 0.036, 0.05, 0.036);
    [0x3b82b8, 0x4c9a52, 0xe0b437, 0xd9772f, 0xc23b32].forEach((color, i) =>
      k.box([color, 0.45, 0], 0.0045, 0.03, 0.002, -0.009 + i * 0.0045, 0.018, 0.0662, 0),
    );
    all.push(k);
  }

  // A cine camera for Super 8 on its pistol grip.
  all.push(
    kit()
      .box(BLACK, 0.044, 0.084, 0.13, 0, 0.085, -0.01, 0.006)
      .box(SATIN, 0.0455, 0.05, 0.09, 0, 0.1, -0.018, 0.003)
      .box(HIDE, 0.03, 0.088, 0.042, 0, 0.004, -0.018, 0.009)
      .box(BLACK, 0.036, 0.006, 0.05, 0, 0, -0.018, 0.002)
      .box(BLACK, 0.03, 0.02, 0.1, 0, 0.168, -0.02, 0.006)
      .add(
        new THREE.CylinderGeometry(0.011, 0.009, 0.022, fine).rotateX(Math.PI / 2),
        RUBBER,
        0,
        0.178,
        -0.08,
      )
      .glass(0.007, 0, 0.178, 0.0305)
      .lens(0.026, 0.075, 0, 0.126, 0.054, { ring: SATIN, glass: 0.66 }),
  );

  // The compact of the nineties, all curves, with a flash that looks at you.
  for (const shell of [
    [0x2a2b2e, 0.4, 0.1],
    [0xb79a6a, 0.35, 0.45],
  ] as Finish[])
    all.push(
      kit()
        .box(shell, 0.122, 0.066, 0.036, 0, 0, 0, 0.015)
        .box(BLACK, 0.056, 0.046, 0.012, 0.004, 0.008, 0.019, 0.006)
        .lens(0.017, 0.02, 0.004, 0.029, 0.022, { ribs: false, ring: BLACK, glass: 0.55 })
        .box([0xf0eee6, 0.2, 0.1], 0.026, 0.012, 0.004, 0.044, 0.046, 0.0175, 0.002)
        .box(BLACK, 0.014, 0.01, 0.004, 0.002, 0.0535, 0.0175, 0.002)
        .dial(SATIN, 0.006, 0.003, -0.04, 0.0655, 0),
    );

  // The digicam of two thousand and something.
  for (const shell of [
    [0xc3c7cc, 0.3, 0.7],
    [0xd58aa0, 0.32, 0.5],
    [0x3f6f9e, 0.32, 0.5],
    [0xa7332f, 0.34, 0.45],
  ] as Finish[])
    all.push(
      kit()
        .box(shell, 0.094, 0.056, 0.02, 0, 0, 0, 0.006)
        .box(CHROME, 0.0955, 0.0035, 0.0205, 0, 0.026, 0, 0.0014)
        .turned(
          CHROME,
          [
            [0, 0],
            [0.0235, 0],
            [0.0235, 0.004],
            [0.02, 0.005],
          ],
          0.014,
          0.027,
          0.01,
        )
        .turned(
          SATIN,
          [
            [0.0185, 0],
            [0.0185, 0.011],
            [0.016, 0.012],
          ],
          0.014,
          0.027,
          0.014,
        )
        .turned(
          [0x2b2d30, 0.35, 0.5],
          [
            [0.0155, 0],
            [0.0155, 0.012],
            [0.0135, 0.0125],
            [0.0085, 0.009],
          ],
          0.014,
          0.027,
          0.024,
        )
        .glass(0.0086, 0.014, 0.027, 0.0325)
        .box([0xf2f0ea, 0.2, 0.1], 0.016, 0.008, 0.002, -0.027, 0.042, 0.0097, 0.0014)
        .box(BLACK, 0.007, 0.006, 0.002, 0.012, 0.0465, 0.0097, 0)
        .dial(CHROME, 0.0075, 0.003, -0.024, 0.0555, 0)
        .dial(CHROME, 0.0035, 0.002, -0.006, 0.0555, 0)
        .box([0x10151c, 0.12, 0.2], 0.056, 0.042, 0.0015, 0.012, 0.007, -0.0102, 0),
    );

  // A big digital reflex with a deep grip.
  all.push(
    kit()
      .box(BLACK, 0.142, 0.084, 0.052, 0, 0, -0.004, 0.014)
      .box(RUBBER, 0.036, 0.086, 0.066, -0.055, 0.002, 0.008, 0.014)
      .box(BLACK, 0.058, 0.034, 0.066, 0.004, 0.074, 0.002, 0.014)
      .box(SATIN, 0.02, 0.003, 0.02, 0.004, 0.107, -0.008, 0)
      .dial(BLACK, 0.012, 0.007, 0.048, 0.084, -0.004, true)
      .dial(BLACK, 0.0055, 0.004, -0.054, 0.087, 0.026)
      .box([0xb23025, 0.4, 0], 0.005, 0.014, 0.003, -0.038, 0.062, 0.0395, 0)
      .lens(0.041, 0.098, 0.008, 0.044, 0.022, { ring: BLACK, glass: 0.7 }),
  );

  // And the mirrorless one: small body, large lens.
  for (const top of [BLACK, SATIN])
    all.push(
      kit()
        .slab(top, 0.126, 0.008, 0.036, 0, 0.012)
        .slab(HIDE, 0.125, 0.044, 0.035, 0.008, 0.012)
        .slab(top, 0.126, 0.014, 0.036, 0.052, 0.012)
        .box(RUBBER, 0.02, 0.05, 0.018, -0.05, 0.006, 0.02, 0.008)
        .box(top, 0.036, 0.016, 0.034, 0, 0.062, 0, 0.005)
        .dial(top, 0.0095, 0.008, 0.032, 0.066, -0.002, true)
        .dial(top, 0.009, 0.007, 0.052, 0.066, -0.004, true)
        .dial(top, 0.0095, 0.008, -0.034, 0.066, -0.002, true)
        .dial(CHROME, 0.005, 0.004, -0.052, 0.066, 0.01)
        .lens(0.032, 0.056, 0.002, 0.035, 0.017, { glass: 0.7 }),
    );

  return all.map((k) => {
    const geometry = k.make(1.28);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    geometry.translate(-(min.x + max.x) / 2, 0, 0);
    return { geometry, w: max.x - min.x, h: max.y };
  });
}

/** Words for the metal of the camera, and what its screen and dials show. */
const label = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/** The camera on the table, the one guests may use. Larger than life, to be seen across the room. */
export function fujifilm(material: THREE.Material, scale: number) {
  const group = new THREE.Group(),
    k = new Kit(56),
    TOP: Finish = [0xa3a29d, 0.34, 0.9];
  k.slab(TOP, 0.128, 0.006, 0.037, 0, 0.011)
    .slab(HIDE, 0.1272, 0.0455, 0.0362, 0.006, 0.0108)
    .slab(TOP, 0.128, 0.0205, 0.037, 0.0515, 0.011)
    // The grip, and the plate around the lens.
    .box(HIDE, 0.017, 0.044, 0.007, -0.0525, 0.0068, 0.0185, 0.0033)
    .turned(
      TOP,
      [
        [0, 0],
        [0.0305, 0],
        [0.0305, 0.0025],
        [0.0275, 0.003],
      ],
      0.005,
      0.0335,
      0.018,
    )
    .turned(
      TOP,
      [
        [0.0262, 0.002],
        [0.0262, 0.0085],
        [0.0255, 0.009],
      ],
      0.005,
      0.0335,
      0.018,
    )
    .turned(
      BLACK,
      [
        [0.0252, 0.008],
        [0.0252, 0.0095],
      ],
      0.005,
      0.0335,
      0.018,
    )
    .turned(
      TOP,
      [
        [0.0262, 0.0092],
        [0.0266, 0.0098],
        [0.0266, 0.0168],
        [0.0255, 0.0175],
      ],
      0.005,
      0.0335,
      0.018,
    )
    .turned(
      TOP,
      [
        [0.0252, 0.0172],
        [0.0252, 0.0225],
        [0.0236, 0.0235],
        [0.0222, 0.0228],
        [0.0212, 0.0188],
      ],
      0.005,
      0.0335,
      0.018,
    )
    .turned(
      BLACK,
      [
        [0.0213, 0.019],
        [0.0165, 0.0158],
        [0.0128, 0.0136],
      ],
      0.005,
      0.0335,
      0.018,
    )
    .glass(0.013, 0.005, 0.0335, 0.0315)
    // Finder, flash and lamp.
    .box(BLACK, 0.0215, 0.0142, 0.0016, 0.0485, 0.0545, 0.0182, 0)
    .box([0x0a0f16, 0.06, 0.3, GLASS], 0.0165, 0.0098, 0.0012, 0.0485, 0.0567, 0.0189, 0)
    .box([0xe9e7df, 0.22, 0.1], 0.0165, 0.0072, 0.0012, 0.0225, 0.0585, 0.0183, 0)
    .glass(0.0021, -0.0135, 0.062, 0.0184)
    // Lever for the finder.
    .add(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 28).rotateX(Math.PI / 2),
      TOP,
      0.041,
      0.047,
      0.0195,
    )
    .box(TOP, 0.003, 0.0115, 0.0035, 0.041, 0.0365, 0.0205, 0.0013)
    // On top: speed dial, shutter button in its lever, exposure dial, accessory shoe.
    .dial(TOP, 0.0102, 0.0072, -0.0265, 0.072, 0.0015, true)
    .dial(TOP, 0.0062, 0.0034, -0.0475, 0.072, 0.0095)
    .box(TOP, 0.009, 0.0022, 0.0032, -0.0512, 0.0722, 0.0165, 0.001)
    .dial(CHROME, 0.0042, 0.0062, -0.0475, 0.072, 0.0095)
    .dial(TOP, 0.0088, 0.0062, -0.0515, 0.072, -0.0085, true)
    .box(CHROME, 0.0195, 0.0011, 0.0178, 0.005, 0.072, -0.0015, 0)
    .box(CHROME, 0.0022, 0.0028, 0.0178, -0.0042, 0.072, -0.0015, 0)
    .box(CHROME, 0.0022, 0.0028, 0.0178, 0.0142, 0.072, -0.0015, 0)
    // On the back: finder, screen, buttons and the little stick.
    .box(BLACK, 0.022, 0.0165, 0.003, 0.0475, 0.0535, -0.0185, 0.0013)
    .box(BLACK, 0.0705, 0.0465, 0.0032, 0.0215, 0.0045, -0.0187, 0.0013);
  for (const [x, y, r] of [
    [-0.0235, 0.0455, 0.0024],
    [-0.0235, 0.012, 0.0024],
    [-0.0395, 0.012, 0.0024],
    [-0.0315, 0.0295, 0.0062],
    [-0.0315, 0.0295, 0.0028],
    [-0.0415, 0.0455, 0.0034],
  ])
    k.add(
      new THREE.CylinderGeometry(r, r, 0.003 + (0.007 - r) * 0.25, 24).rotateX(Math.PI / 2),
      BLACK,
      x,
      y,
      -0.0188,
    );
  for (const x of [-0.0655, 0.0655])
    k.add(
      new THREE.TorusGeometry(0.0034, 0.0007, 8, 24).rotateY(Math.PI / 2),
      CHROME,
      x,
      0.0585,
      0,
    );
  const body = new THREE.Mesh(k.make(), material);
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  // The strap of brown leather, lying on the table behind the camera.
  const strap = new THREE.CatmullRomCurve3(
      [
        [-0.0657, 0.056, 0],
        [-0.0745, 0.03, -0.006],
        [-0.082, 0.0035, -0.024],
        [-0.062, 0.002, -0.066],
        [0.004, 0.002, -0.083],
        [0.066, 0.002, -0.064],
        [0.083, 0.0035, -0.022],
        [0.0745, 0.03, -0.006],
        [0.0657, 0.056, 0],
      ].map((p) => new THREE.Vector3(...(p as [number, number, number]))),
    ),
    band = new THREE.TubeGeometry(strap, 90, 0.0021, 8),
    leather = new Kit(8).add(band, [0x6b3d22, 0.62, 0, LEATHER]).make(),
    belt = new THREE.Mesh(leather, material);
  belt.castShadow = true;
  group.add(belt);

  const sticker = (
    map: THREE.Texture,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    lit = 0,
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      lit
        ? new THREE.MeshStandardMaterial({
            color: 0x000000,
            emissive: 0xffffff,
            emissiveMap: map,
            emissiveIntensity: lit,
            roughness: 0.15,
          })
        : new THREE.MeshStandardMaterial({
            map,
            transparent: true,
            roughness: 0.6,
            polygonOffset: true,
            polygonOffsetFactor: -2,
          }),
    );
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  const font = "'Hanken Grotesk', Helvetica, Arial, sans-serif";
  sticker(
    label(1024, 176, (x) => {
      x.fillStyle = '#161616';
      x.font = `800 132px ${font}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.letterSpacing = '12px';
      x.fillText('FUJIFILM', 518, 94);
    }),
    0.031,
    0.0053,
    -0.0345,
    0.0632,
    0.0187,
  );
  const dial = (words: string[]) =>
    label(256, 256, (x) => {
      x.translate(128, 128);
      x.fillStyle = '#1b1b1b';
      x.font = `700 27px ${font}`;
      x.textAlign = 'center';
      words.forEach((word) => {
        x.fillStyle = word === 'A' || word === 'C' ? '#a8261d' : '#1b1b1b';
        x.fillText(word, 0, -88);
        x.rotate((Math.PI * 2) / words.length);
      });
    });
  sticker(
    dial(['A', '4000', '2000', '1000', '500', '250', '125', '60', '30', '15', '8', 'T']),
    0.0188,
    0.0188,
    -0.0265,
    0.0793,
    0.0015,
  ).rotation.x = -Math.PI / 2;
  sticker(
    dial(['0', '1', '2', '3', 'C', '-3', '-2', '-1']),
    0.016,
    0.016,
    -0.0515,
    0.0783,
    -0.0085,
  ).rotation.x = -Math.PI / 2;
  // Its screen shows what a guest may expect: the garden, and the marks of the finder.
  const screen = label(768, 512, (x) => {
      x.fillStyle = '#0c0f0d';
      x.fillRect(0, 0, 768, 512);
    }),
    back = sticker(screen, 0.0645, 0.043, 0.0215, 0.0278, -0.0206, 0.62);
  back.rotation.y = Math.PI;
  const image = new Image();
  image.onload = () => {
    const x = (screen.image as HTMLCanvasElement).getContext('2d')!,
      k = Math.max(768 / image.width, 512 / image.height);
    x.drawImage(
      image,
      384 - (image.width * k) / 2,
      256 - (image.height * k) / 2,
      image.width * k,
      image.height * k,
    );
    x.fillStyle = 'rgba(0,0,0,.5)';
    x.fillRect(0, 462, 768, 50);
    x.fillStyle = '#fff';
    x.font = `600 27px ${font}`;
    x.fillText('P    125    F2.0', 26, 497);
    x.fillText('ISO 400', 628, 497);
    x.fillText('STD', 26, 44);
    x.strokeStyle = '#fff';
    x.lineWidth = 3;
    x.strokeRect(334, 216, 100, 80);
    screen.needsUpdate = true;
  };
  image.src = '/gallery/memoirs/3-s.webp?v=1';
  group.scale.setScalar(scale);
  return group;
}
