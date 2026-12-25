import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A hundred years of cameras, from the folding camera to the mirrorless one. Each stands on y = 0 and
// looks along +z, in metres. A camera is one mesh: colour, roughness and metal are written on its
// corners, so a shelf full of them costs no more than a single one.

export type Finish = [color: number, rough: number, metal: number, kind?: number];
/**
 * Kinds of surface that the shader draws: smooth, grained leather, coated glass, wood with its grain
 * along x, y or z, and woven cloth.
 */
export const LEATHER = 1,
  GLASS = 2,
  WOOD_X = 3,
  WOOD_Y = 4,
  WOOD_Z = 5,
  CLOTH = 6,
  /** Sawn plywood under old varnish, its grain along x: pores, ridges, dull and shiny patches. */
  ROUGH = 7;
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
  /** `edge`: into how many steps the softened edge of a box is divided. */
  constructor(
    readonly round: number,
    readonly edge = round > 20 ? 3 : 2,
  ) {}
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
        ? new RoundedBoxGeometry(w, h, d, this.edge, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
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
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float ridge = 0., near = 0.;
        if (vFinish.z > 6.5) {
          near = 1. - smoothstep(.0012, .007, length(fwidth(vOwn)));
          vec3 g = vOwn;
          // The rings, cut flat, wander across the sheet.
          g.yz += pebble(vec3(g.x * 1.1, g.yz * 2.6)) * .16 + pebble(vec3(g.x * 5., g.yz * 9.)) * .012;
          float rings = pebble(vec3(g.x * .7, g.yz * 24.)), fibre = pebble(vec3(g.x * 5., g.yz * 150.)),
            pore = smoothstep(.2, .34, pebble(vec3(g.x * 17., g.yz * 420.)));
          ridge = fibre * (.35 + .65 * near) + pore * near * .6 + rings * .5;
          diffuseColor.rgb *= (1. + rings * .75 + fibre * .62) * (1. - pore * .55 * near) * (1. + pebble(vOwn * 3.) * .3);
        } else if (vFinish.z > 2.5) {
          float clear = 1. - smoothstep(.0008, .005, length(fwidth(vOwn)));
          if (vFinish.z < 5.5) {
            vec3 g = vFinish.z < 3.5 ? vOwn : vFinish.z < 4.5 ? vOwn.yzx : vOwn.zxy;
            g.yz += pebble(g * vec3(2.3, 5., 5.)) * .02;
            diffuseColor.rgb *= 1. + pebble(vec3(g.x * 2.5, g.yz * 55.)) * .5 + pebble(vec3(g.x * 14., g.yz * 330.)) * .38 * clear;
          } else diffuseColor.rgb *= 1. + pebble(vOwn * 620.) * .5 * clear + pebble(vOwn * 9.) * .1;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp(vFinish.x + ridge * .5, .06, 1.);',
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float grained = step(.5, vFinish.z) * step(vFinish.z, 1.5) * (1. - smoothstep(.0004, .0016, length(fwidth(vOwn))));
        if (vFinish.z > 6.5) {
          vec3 q = vec3(vOwn.x * 7., vOwn.yz * 210.), w = vec3(vOwn.x * 2., vOwn.yz * 38.);
          normal = normalize(normal + vec3(pebble(q) * .3, pebble(q + 9.), pebble(q + 17.)) * .5 * near
            + vec3(0., pebble(w), pebble(w + 5.)) * .22);
        }
        if (grained > .01) {
          vec3 q = vOwn * 2700.;
          normal = normalize(normal + vec3(pebble(q), pebble(q + 9.), pebble(q + 17.)) * .42 * grained);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (vFinish.z > 1.5 && vFinish.z < 2.5) {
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

/** Two points joined by a bar of `w` by `d`; round when `d` is left out. */
export function bar(k: Kit, f: Finish, from: number[], to: number[], w: number, d = 0) {
  const a = new THREE.Vector3(...(from as [number, number, number])),
    b = new THREE.Vector3(...(to as [number, number, number])),
    long = a.distanceTo(b),
    g = d
      ? new RoundedBoxGeometry(w, long, d, Math.min(2, k.edge), Math.min(w, d) * 0.18)
      : w < 0.003
        ? new THREE.CylinderGeometry(w, w, long, 5, 1, true)
        : new THREE.CylinderGeometry(w, w, long, w < 0.012 ? 9 : 14);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.clone().sub(a).normalize(),
    ),
  );
  const m = a.add(b).multiplyScalar(0.5);
  k.add(g, f, m.x, m.y, m.z);
}

/** A mahogany field camera of about 1890 on its stand, looking along +z, `high` to its bed. */
export function fieldCamera(round: number, high: number) {
  const k = new Kit(round),
    WOOD: Finish = [0x5f2a14, 0.34, 0],
    DEEP: Finish = [0x381709, 0.4, 0],
    GILT: Finish = [0xb48a42, 0.26, 0.9],
    CLOTH: Finish = [0x141216, 0.98, 0];
  const screw = (x: number, y: number, z: number, r = 0.0035) =>
    k.add(new THREE.SphereGeometry(r, 8, 6).scale(1, 1, 0.45), GILT, x, y, z);
  const across = (f: Finish, r: number, long: number, x: number, y: number, z: number) =>
    k.add(new THREE.CylinderGeometry(r, r, long, round).rotateZ(Math.PI / 2), f, x, y, z);

  // The bed: two rails with toothed brass strips, a sliding board between them.
  for (const side of [-1, 1]) {
    k.box(WOOD, 0.026, 0.024, 0.5, side * 0.105, 0, 0.03, 0.003);
    k.box(GILT, 0.011, 0.003, 0.46, side * 0.074, 0.0205, 0.04, 0);
    for (let i = 0; i < 56; i++)
      k.box(GILT, 0.011, 0.002, 0.004, side * 0.074, 0.0235, -0.18 + i * 0.008, 0);
    for (const z of [-0.2, 0.27]) {
      k.box(GILT, 0.028, 0.0016, 0.032, side * 0.105, 0.0236, z, 0);
      k.add(
        new THREE.SphereGeometry(0.0035, 8, 6).scale(1, 0.45, 1),
        GILT,
        side * 0.105,
        0.0255,
        z,
      );
    }
    // Knobs that rack the front out and in.
    for (const z of [0.2, -0.06]) {
      across(GILT, 0.005, 0.03, side * 0.13, 0.013, z);
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        k.box(
          GILT,
          0.009,
          0.003,
          0.003,
          side * 0.147,
          0.0115 + Math.cos(a) * 0.0135,
          z + Math.sin(a) * 0.0135,
          0,
        );
      }
      across(GILT, 0.0135, 0.009, side * 0.147, 0.013, z);
      across(GILT, 0.006, 0.014, side * 0.147, 0.013, z);
    }
  }
  k.box(DEEP, 0.184, 0.014, 0.44, 0, 0.004, 0.04, 0.002);
  for (const z of [-0.205, 0.27]) k.box(WOOD, 0.184, 0.024, 0.03, 0, 0, z, 0.003);

  // The back: a deep frame, the focusing glass behind it, a plate holder pushed in from above.
  const FOOT = 0.028,
    TALL = 0.31,
    WIDE = 0.29,
    middle = FOOT + TALL / 2;
  const square = (
    f: Finish,
    w: number,
    h: number,
    thick: number,
    deep: number,
    y: number,
    z: number,
  ) => {
    for (const side of [-1, 1]) {
      k.box(f, thick, h, deep, side * (w / 2 - thick / 2), y - h / 2, z, 0.003);
      k.box(
        f,
        w - thick * 2 + 0.002,
        thick,
        deep,
        0,
        side > 0 ? y + h / 2 - thick : y - h / 2,
        z,
        0.003,
      );
    }
  };
  square(WOOD, WIDE, TALL, 0.03, 0.05, middle, -0.155);
  square(DEEP, WIDE - 0.012, TALL - 0.012, 0.034, 0.018, middle, -0.19);
  square(WOOD, WIDE - 0.05, TALL - 0.05, 0.02, 0.012, middle, -0.203);
  k.box([0x8d9690, 0.42, 0.05], WIDE - 0.08, TALL - 0.08, 0.004, 0, FOOT + 0.04, -0.2, 0);
  k.box(DEEP, 0.2, 0.05, 0.012, 0, FOOT + TALL - 0.004, -0.178, 0.002)
    .box(GILT, 0.204, 0.005, 0.015, 0, FOOT + TALL + 0.045, -0.178, 0.001)
    .box([0x55301a, 0.7, 0, LEATHER], 0.022, 0.034, 0.003, 0.05, FOOT + TALL + 0.047, -0.178, 0);
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const cx = x * (WIDE / 2 - 0.0125),
        cy = middle + y * (TALL / 2 - 0.0125);
      // Brass angles at the corners, each with its three screws.
      k.box(GILT, 0.025, 0.05, 0.002, cx, cy - 0.025 - y * 0.0125, -0.1295, 0);
      k.box(GILT, 0.05, 0.025, 0.0021, cx - x * 0.0125, cy - 0.0125, -0.1295, 0);
      screw(cx, cy, -0.1282);
      screw(cx, cy - y * 0.028, -0.1282);
      screw(cx - x * 0.028, cy, -0.1282);
      k.box(GILT, 0.0016, 0.03, 0.04, x * (WIDE / 2 + 0.0004), cy - 0.015, -0.155, 0);
    }
  // A handle of leather on its side.
  const grip = new THREE.TorusGeometry(0.05, 0.007, 8, 24, Math.PI)
    .rotateZ(-Math.PI / 2)
    .scale(0.55, 1, 1.5);
  k.add(grip, [0x55301a, 0.62, 0, LEATHER], WIDE / 2, middle, -0.155);
  for (const y of [-0.05, 0.05])
    k.box(GILT, 0.006, 0.018, 0.026, WIDE / 2 + 0.002, middle + y - 0.009, -0.155, 0.002);

  // The front: brass stays with a slot, a frame, and the board that carries the lens.
  const eye = middle - 0.004;
  square(WOOD, 0.2, 0.21, 0.02, 0.022, eye, 0.15);
  k.box(DEEP, 0.165, 0.175, 0.012, 0, eye - 0.0875, 0.152, 0.002);
  k.box(WOOD, 0.128, 0.128, 0.009, 0, eye - 0.064, 0.161, 0.003);
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) screw(x * 0.055, eye + y * 0.055, 0.1662, 0.003);
    k.box(GILT, 0.004, 0.17, 0.007, x * 0.103, 0.024, 0.142, 0);
    k.box(GILT, 0.004, 0.17, 0.007, x * 0.103, 0.024, 0.158, 0);
    k.box(GILT, 0.004, 0.012, 0.023, x * 0.103, 0.19, 0.15, 0);
    k.box(GILT, 0.03, 0.004, 0.034, x * 0.09, 0.0235, 0.15, 0);
    across(GILT, 0.009, 0.008, x * 0.11, 0.16, 0.15);
    // Struts that keep the back upright.
    bar(k, GILT, [x * 0.128, 0.026, 0.04], [x * 0.149, 0.19, -0.14], 0.008, 0.0025);
    across(GILT, 0.007, 0.006, x * 0.15, 0.19, -0.14);
    across(GILT, 0.007, 0.008, x * 0.127, 0.027, 0.04);
  }

  // Bellows: folds that narrow towards the lens, with their corners cut.
  const folds = 34,
    ring = (i: number) => {
      const t = i / folds,
        r = 0.118 - t * 0.043 - (i % 2) * 0.015,
        cut = 0.016 + (i % 2) * 0.006,
        y = middle + (eye - middle) * t,
        z = -0.132 + t * 0.274;
      return [
        [r, -r + cut],
        [r, r - cut],
        [r - cut, r],
        [-r + cut, r],
        [-r, r - cut],
        [-r, -r + cut],
        [-r + cut, -r],
        [r - cut, -r],
      ].map(([p, q]) => [p, y + q * 1.04, z]);
    },
    skin: number[] = [];
  for (let i = 0; i < folds; i++) {
    const [a, b] = [ring(i), ring(i + 1)];
    for (let j = 0; j < 8; j++) {
      const n = (j + 1) % 8;
      skin.push(...a[j], ...a[n], ...b[n], ...a[j], ...b[n], ...b[j]);
    }
  }
  const pleats = new THREE.BufferGeometry();
  pleats.setAttribute('position', new THREE.Float32BufferAttribute(skin, 3));
  pleats.computeVertexNormals();
  k.add(pleats, [0x4a1712, 0.7, 0, LEATHER]);

  // A portrait lens of lacquered brass: flange, barrel with raised bands, flared hood.
  const lz = 0.1655;
  k.turned(
    GILT,
    [
      [0, 0],
      [0.054, 0],
      [0.054, 0.004],
      [0.05, 0.006],
      [0.042, 0.007],
      [0.042, 0.018],
      [0.0455, 0.019],
      [0.0455, 0.024],
      [0.042, 0.025],
      [0.042, 0.058],
      [0.0445, 0.059],
      [0.0465, 0.062],
      [0.0445, 0.065],
      [0.042, 0.066],
      [0.042, 0.092],
      [0.046, 0.0935],
      [0.046, 0.099],
      [0.0435, 0.101],
      [0.0445, 0.112],
      [0.05, 0.126],
      [0.053, 0.128],
      [0.053, 0.1315],
      [0.049, 0.1315],
      [0.042, 0.112],
    ],
    0,
    eye,
    lz,
  )
    .turned(
      BLACK,
      [
        [0.0425, 0.114],
        [0.04, 0.1],
        [0.036, 0.097],
      ],
      0,
      eye,
      lz,
    )
    .glass(0.0375, 0, eye, lz + 0.097);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    screw(Math.cos(a) * 0.048, eye + Math.sin(a) * 0.048, lz + 0.0062, 0.0028);
  }
  // The rack that focuses it, and the slot for the stops.
  k.box(GILT, 0.012, 0.012, 0.05, 0, eye + 0.04, lz + 0.043, 0.002).box(
    BLACK,
    0.04,
    0.0022,
    0.0045,
    0,
    eye + 0.0412,
    lz + 0.078,
    0,
  );
  across(GILT, 0.0035, 0.04, 0.016, eye + 0.05, lz + 0.043);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    k.box(
      GILT,
      0.008,
      0.0024,
      0.0024,
      0.038,
      eye + 0.0488 + Math.cos(a) * 0.0112,
      lz + 0.043 + Math.sin(a) * 0.0112,
      0,
    );
  }
  across(GILT, 0.0112, 0.008, 0.038, eye + 0.05, lz + 0.043);

  // The dark cloth, thrown back over the frame and hanging behind it in folds.
  const top = FOOT + TALL + 0.004,
    path = new THREE.CatmullRomCurve3(
      [
        [top - 0.05, -0.118],
        [top + 0.004, -0.124],
        [top + 0.012, -0.15],
        [top + 0.07, -0.17],
        [top + 0.064, -0.198],
        [top - 0.05, -0.222],
        [top - 0.2, -0.24],
        [top - 0.4, -0.262],
      ].map(([y, z]) => new THREE.Vector3(0, y, z)),
    ),
    sheet = new THREE.PlaneGeometry(1, 1, 44, 40),
    sp = sheet.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i),
      t = 0.5 - sp.getY(i),
      q = path.getPoint(t),
      loose = THREE.MathUtils.smoothstep(t, 0.35, 1),
      fold = Math.sin(u * 34 + Math.sin(t * 3) * 0.8) * 0.6 + Math.sin(u * 19 + 2) * 0.4;
    sp.setXYZ(
      i,
      0.028 + u * (0.225 + loose * 0.05) + Math.sin(t * 5) * 0.006,
      q.y - Math.abs(u) ** 3 * 0.12 * loose + Math.max(0, fold) * 0.006 * (1 - loose),
      q.z + fold * (0.003 + 0.019 * loose) - 0.006,
    );
  }
  sheet.computeVertexNormals();
  const wrong = sheet.clone(),
    turnedOver = wrong.index!.array as Uint16Array;
  for (let i = 0; i < turnedOver.length; i += 3)
    [turnedOver[i], turnedOver[i + 1]] = [turnedOver[i + 1], turnedOver[i]];
  wrong.computeVertexNormals();
  k.add(sheet, CLOTH).add(wrong, CLOTH);

  // The stand: a turned head, and three legs of paired laths that run into a single foot.
  k.dial(GILT, 0.05, 0.006, 0, -0.006, 0.02)
    .dial(WOOD, 0.085, 0.022, 0, -0.028, 0.02)
    .dial(GILT, 0.087, 0.004, 0, -0.019, 0.02)
    .dial(GILT, 0.016, 0.05, 0, -0.078, 0.02, true);
  for (let i = 0; i < 3; i++) {
    const a = 0.52 + (i / 3) * Math.PI * 2,
      leg = new Kit(round),
      reach = 0.46,
      at = (t: number, x = 0) => [x, -0.03 - (high - 0.03) * t, 0.07 + reach * t];
    for (const side of [-1, 1]) {
      bar(leg, WOOD, at(0, side * 0.034), at(0.62, side * 0.017), 0.013, 0.022);
      leg.add(
        new THREE.CylinderGeometry(0.009, 0.009, 0.007, 16).rotateZ(Math.PI / 2),
        GILT,
        side * 0.043,
        -0.034,
        0.072,
      );
    }
    bar(leg, WOOD, at(0.4), at(0.97), 0.02, 0.02);
    bar(leg, GILT, at(0.955), at(0.985), 0.024, 0.024);
    bar(leg, GILT, at(0.98), at(1), 0.005);
    for (const t of [0.42, 0.6]) {
      bar(leg, GILT, at(t - 0.012), at(t + 0.012), 0.056 - t * 0.012, 0.027);
      const [, y, z] = at(t);
      leg.add(
        new THREE.CylinderGeometry(0.011, 0.011, 0.012, 18).rotateX(Math.PI / 2),
        GILT,
        0,
        y,
        z + 0.016,
      );
    }
    bar(leg, DEEP, at(0.2, -0.028), at(0.2, 0.028), 0.006);
    k.parts.push(leg.make().rotateY(a).translate(0, 0, 0.02));
  }
  return k.make().translate(0, high, 0);
}

/** The camera on the table, the one guests may use. Larger than life, to be seen across the room. */
export function fujifilm(material: THREE.Material, scale: number) {
  const group = new THREE.Group(),
    k = new Kit(72),
    TOP: Finish = [0xa3a29d, 0.33, 0.9],
    POLISHED: Finish = [0xbdbcb8, 0.2, 0.95],
    INK: Finish = [0x0b0b0c, 0.55, 0.1],
    // The middle of the lens, and the plane it stands on.
    [ex, ey, ez] = [0.0055, 0.0322, 0.018];
  k.slab(TOP, 0.128, 0.0065, 0.037, 0, 0.011)
    .slab(INK, 0.1268, 0.0476, 0.0358, 0.0058, 0.0104)
    .slab(HIDE, 0.1276, 0.0452, 0.0366, 0.007, 0.0109)
    .slab(TOP, 0.128, 0.0202, 0.037, 0.0528, 0.011)
    // The grip in front, the rest for the thumb behind.
    .box(HIDE, 0.0165, 0.0445, 0.0085, -0.0525, 0.0073, 0.018, 0.004)
    .box(HIDE, 0.021, 0.0125, 0.0066, -0.0515, 0.0392, -0.0186, 0.003);
  const ring = (f: Finish, points: [number, number][]) => k.turned(f, points, ex, ey, ez);
  // Ribs of a ring: `n` of them, from `a` to `b` along the barrel.
  const ribs = (f: Finish, n: number, r: number, a: number, b: number, wide: number) => {
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      k.add(
        new THREE.BoxGeometry(0.0009, wide, b - a).rotateZ(t),
        f,
        ex + Math.cos(t) * r,
        ey + Math.sin(t) * r,
        ez + (a + b) / 2,
      );
    }
  };
  ring(TOP, [
    [0, 0],
    [0.0288, 0],
    [0.0288, 0.0018],
    [0.028, 0.0026],
    [0.0268, 0.0026],
  ]);
  ring(TOP, [
    [0.0266, 0.0024],
    [0.0266, 0.0084],
    [0.026, 0.009],
    [0.0252, 0.009],
  ]);
  ring(INK, [
    [0.0254, 0.0086],
    [0.0254, 0.01],
  ]);
  ring(TOP, [
    [0.0252, 0.0096],
    [0.0262, 0.0097],
    [0.0262, 0.0145],
    [0.0252, 0.0146],
  ]);
  ribs(TOP, 92, 0.0263, 0.0103, 0.0139, 0.0009);
  ring(INK, [
    [0.0254, 0.0142],
    [0.0254, 0.0156],
  ]);
  ring(TOP, [
    [0.0252, 0.0152],
    [0.0259, 0.0153],
    [0.0259, 0.0217],
    [0.0252, 0.022],
  ]);
  ribs(TOP, 120, 0.026, 0.0162, 0.0209, 0.0007);
  // The two small wings of the aperture ring.
  for (const side of [-1, 1])
    for (let i = -3; i <= 3; i++) {
      const t = (side > 0 ? 0 : Math.PI) - side * 0.16 + i * 0.045;
      k.add(
        new THREE.BoxGeometry(0.0045, 0.0015, 0.0048).rotateZ(t),
        TOP,
        ex + Math.cos(t) * 0.0272,
        ey + Math.sin(t) * 0.0272,
        ez + 0.0121,
      );
    }
  ring(POLISHED, [
    [0.025, 0.0216],
    [0.025, 0.0252],
    [0.0244, 0.0259],
    [0.0229, 0.0259],
    [0.0224, 0.0252],
    [0.0222, 0.0234],
  ]);
  ring(INK, [
    [0.0224, 0.0236],
    [0.0165, 0.0232],
    [0.0158, 0.0212],
    [0.0149, 0.021],
    [0.0144, 0.0186],
    [0.0135, 0.0184],
    [0.0124, 0.0164],
  ]);
  ring(BLACK, [
    [0.0152, 0.0212],
    [0.0149, 0.0215],
    [0.0146, 0.0211],
  ]);
  k.glass(0.0129, ex, ey, ez + 0.0162);

  // The window of the finder with the small one inside it, the flash, the lamp, two microphones.
  k.box(POLISHED, 0.0236, 0.0156, 0.0008, 0.0478, 0.0551, 0.0184, 0)
    .box(INK, 0.0222, 0.0142, 0.0014, 0.0478, 0.0558, 0.0184, 0)
    .box([0x090d16, 0.05, 0.3, GLASS], 0.0176, 0.0106, 0.0008, 0.0478, 0.0576, 0.0189, 0)
    .box([0x2c3a4c, 0.1, 0.4, GLASS], 0.0098, 0.0062, 0.0005, 0.0462, 0.0598, 0.0193, 0)
    .box(INK, 0.0178, 0.0082, 0.0008, 0.0235, 0.0592, 0.0184, 0)
    .box([0xcfcdc4, 0.28, 0.15], 0.0166, 0.007, 0.001, 0.0235, 0.0598, 0.0187, 0)
    .turned(
      INK,
      [
        [0.0029, 0],
        [0.0029, 0.0006],
        [0.0022, 0.0006],
      ],
      0.0085,
      0.0633,
      0.0184,
    )
    .turned(
      [0x3b1d10, 0.12, 0.2, GLASS],
      [
        [0.0023, 0.0004],
        [0.0012, 0.0008],
        [0, 0.0009],
      ],
      0.0085,
      0.0633,
      0.0184,
    );
  for (let i = 0; i < 9; i++)
    k.box([0x9b9a94, 0.4, 0.2], 0.0162, 0.00022, 0.0003, 0.0235, 0.0602 + i * 0.00074, 0.01925, 0);
  for (const x of [0.0015, 0.0135])
    k.add(new THREE.CircleGeometry(0.0005, 10), INK, x, 0.0633, 0.01856);
  // The lever of the finder by the right hand, and the little wheel above the grip.
  k.turned(
    POLISHED,
    [
      [0.0062, 0],
      [0.0062, 0.0018],
      [0.0057, 0.0023],
      [0, 0.0023],
    ],
    -0.031,
    0.0492,
    0.0184,
  )
    .box(TOP, 0.0036, 0.0125, 0.003, -0.031, 0.0372, 0.0193, 0.0014)
    .add(new THREE.CircleGeometry(0.0016, 18), INK, -0.031, 0.0492, 0.02075)
    .box(INK, 0.0126, 0.0046, 0.0012, -0.0525, 0.0546, 0.0182, 0);
  for (let i = 0; i < 13; i++)
    k.box(TOP, 0.00055, 0.0038, 0.0022, -0.0525 + (i - 6) * 0.0009, 0.055, 0.0186, 0);

  // On top: speed dial on its collar, shutter release in its lever, exposure dial, a small button.
  k.dial(INK, 0.0104, 0.0008, -0.0265, 0.0726, 0.0015)
    .dial(TOP, 0.0102, 0.0066, -0.0265, 0.0734, 0.0015, true)
    .dial(POLISHED, 0.0094, 0.0072, -0.0265, 0.0734, 0.0015)
    .dial(TOP, 0.0069, 0.0024, -0.0475, 0.0728, 0.0092)
    .box(TOP, 0.0058, 0.0024, 0.0052, -0.0525, 0.0728, 0.0137, 0.001)
    .dial(INK, 0.0049, 0.0005, -0.0475, 0.0751, 0.0092)
    .dial(POLISHED, 0.0045, 0.005, -0.0475, 0.0728, 0.0092)
    .add(
      new THREE.TorusGeometry(0.0021, 0.0004, 8, 28).rotateX(Math.PI / 2),
      POLISHED,
      -0.0475,
      0.0778,
      0.0092,
    )
    .add(new THREE.CircleGeometry(0.0018, 20).rotateX(-Math.PI / 2), INK, -0.0475, 0.07792, 0.0092)
    .dial(INK, 0.009, 0.0007, -0.0515, 0.0726, -0.0082)
    .dial(TOP, 0.0088, 0.0056, -0.0515, 0.0733, -0.0082, true)
    .dial(POLISHED, 0.0081, 0.0061, -0.0515, 0.0733, -0.0082)
    .dial(TOP, 0.0021, 0.0012, -0.0375, 0.0728, -0.0105)
    // The shoe: a dark floor with its contacts between two folded rails.
    .box(INK, 0.0192, 0.0006, 0.0182, ex, 0.0728, -0.0015, 0)
    .box(POLISHED, 0.0208, 0.0022, 0.0012, ex, 0.0728, 0.0082, 0);
  for (const side of [-1, 1])
    k.box(POLISHED, 0.0012, 0.003, 0.0186, ex + side * 0.0101, 0.0728, -0.0015, 0).box(
      POLISHED,
      0.0036,
      0.0008,
      0.0186,
      ex + side * 0.0089,
      0.0756,
      -0.0015,
      0,
    );
  for (const [x, z] of [
    [0, 0],
    [-0.0045, -0.0045],
    [0, -0.0045],
    [0.0045, -0.0045],
    [0.0045, 0],
  ])
    k.add(new THREE.CylinderGeometry(0.0009, 0.0009, 0.0003, 14), BRASS, ex + x, 0.0736, z - 0.001);

  // Behind: the eyepiece in its rubber, the screen on its hinge, wheel, stick and buttons.
  k.box(RUBBER, 0.0245, 0.0172, 0.0042, 0.0465, 0.0541, -0.0192, 0.002)
    .box(BLACK, 0.0185, 0.0115, 0.0008, 0.0465, 0.057, -0.0212, 0)
    .box([0x090d16, 0.05, 0.3, GLASS], 0.0145, 0.0086, 0.0006, 0.0465, 0.0584, -0.0215, 0)
    .add(
      new THREE.CylinderGeometry(0.0034, 0.0034, 0.003, 28).rotateX(Math.PI / 2),
      BLACK,
      0.0295,
      0.0628,
      -0.019,
    )
    .box(INK, 0.0755, 0.0478, 0.002, 0.0235, 0.0036, -0.0182, 0.0009)
    .box(BLACK, 0.0735, 0.0462, 0.0036, 0.0235, 0.0044, -0.0194, 0.0014)
    .box(INK, 0.0135, 0.0052, 0.0014, -0.0515, 0.0548, -0.0184, 0);
  for (let i = 0; i < 14; i++)
    k.box(TOP, 0.00055, 0.0042, 0.0026, -0.0515 + (i - 6.5) * 0.0009, 0.0553, -0.0188, 0);
  for (const [x, y, r] of [
    [-0.0225, 0.0462, 0.0021],
    [-0.0225, 0.0105, 0.0024],
    [-0.0445, 0.0105, 0.0024],
    [-0.0325, 0.0462, 0.0021],
    [-0.0335, 0.0225, 0.0052],
    [0.0165, 0.0632, 0.0022],
    [0.0075, 0.0632, 0.0022],
  ])
    k.add(
      new THREE.CylinderGeometry(r, r * 1.04, 0.0018, 28).rotateX(-Math.PI / 2),
      BLACK,
      x,
      y,
      -0.019,
    );
  k.add(
    new THREE.CylinderGeometry(0.0041, 0.0046, 0.0009, 28).rotateX(-Math.PI / 2),
    INK,
    -0.0335,
    0.0352,
    -0.0187,
  )
    .add(new THREE.SphereGeometry(0.0022, 16, 12), RUBBER, -0.0335, 0.0352, -0.0205)
    .add(
      new THREE.TorusGeometry(0.0052, 0.0004, 6, 32).rotateY(Math.PI),
      POLISHED,
      -0.0335,
      0.0225,
      -0.0198,
    );
  // Eyelets for the strap, on small plates.
  for (const side of [-1, 1])
    k.add(
      new THREE.CylinderGeometry(0.0033, 0.0036, 0.0016, 24).rotateZ((side * -Math.PI) / 2),
      POLISHED,
      side * 0.0645,
      0.0605,
      0,
    ).add(
      new THREE.TorusGeometry(0.0034, 0.0007, 8, 24).rotateY(Math.PI / 2),
      POLISHED,
      side * 0.0662,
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
    const m = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(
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
    -0.0335,
    0.0637,
    0.0187,
  );
  // Around the glass: whose lens it is.
  const engraved = label(1024, 1024, (x) => {
    x.translate(512, 512);
    x.fillStyle = '#e9e7e0';
    x.font = `600 58px ${font}`;
    x.textAlign = 'center';
    const words = 'FUJINON ASPHERICAL LENS   SUPER EBC   f=23mm  1:2   ',
      step = (Math.PI * 2) / words.length;
    x.rotate(-Math.PI * 0.62);
    for (const one of words) {
      x.fillText(one, 0, -432);
      x.rotate(step);
    }
  });
  const around = sticker(engraved, 0.0448, 0.0448, ex, ey, ez + 0.0239);
  around.geometry.dispose();
  around.geometry = new THREE.RingGeometry(0.0169, 0.0222, 72, 1);
  // The numbers of the aperture, bent around the barrel.
  const stops = label(2048, 72, (x) => {
      x.fillStyle = '#151515';
      x.font = `700 58px ${font}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      ['A', '16', '11', '8', '5.6', '4', '2.8', '2'].forEach((one, i) => {
        x.fillStyle = one === 'A' ? '#a8261d' : '#151515';
        x.fillText(one, 1024 + (i - 3.5) * 96, 38);
      });
    }),
    numbers = sticker(stops, 1, 1, ex, ey, ez + 0.0055);
  numbers.geometry.dispose();
  numbers.geometry = new THREE.CylinderGeometry(0.02668, 0.02668, 0.0052, 96, 1, true).rotateX(
    Math.PI / 2,
  );
  // What the buttons at the back are called.
  const names = sticker(
    label(512, 640, (x) => {
      x.fillStyle = '#d9d7d0';
      x.font = `600 21px ${font}`;
      x.textAlign = 'center';
      // The plate is 40 by 50 mm; from behind, right and left change places.
      for (const [word, px, py] of [
        ['AEL', -0.0225, 0.0427],
        ['Q', -0.0325, 0.0427],
        ['MENU', -0.0335, 0.0287],
        ['DISP', -0.0445, 0.0063],
        ['PLAY', -0.0225, 0.0063],
      ] as const)
        x.fillText(word, 256 + (-0.036 - px) * 12800, 320 + (0.027 - py) * 12800);
    }),
    0.04,
    0.05,
    -0.036,
    0.027,
    -0.0188,
  );
  names.rotation.y = Math.PI;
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
    0.0184,
    0.0184,
    -0.0265,
    0.0808,
    0.0015,
  ).rotation.x = -Math.PI / 2;
  sticker(
    dial(['0', '1', '2', '3', 'C', '-3', '-2', '-1']),
    0.0156,
    0.0156,
    -0.0515,
    0.0796,
    -0.0082,
  ).rotation.x = -Math.PI / 2;
  // Its screen shows what a guest may expect: the garden, and the marks of the finder.
  const screen = label(768, 512, (x) => {
      x.fillStyle = '#0c0f0d';
      x.fillRect(0, 0, 768, 512);
    }),
    back = sticker(screen, 0.0645, 0.043, 0.0235, 0.0275, -0.0213, 0.62);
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
