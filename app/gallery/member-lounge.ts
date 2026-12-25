import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { finished, Kit, WOOD_X, type Finish } from './cameras';
import { BUTTON, CHAIR, cloud, NOISE, outward, SOFA, TABLE } from './member-plan';
import { pillow } from './velvet';

// What one sits on in the Member Room: a pale sofa like a row of bubbles, a dark easy chair, the low
// table with the button, and a pale rug under them.

/** Cloth with a curly pile: bouclé. Coloured by its corners. */
function curly() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOwn, vWay;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvOwn = position; vWay = normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn, vWay; ${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 way = abs(vWay);
        vec2 at = way.y > way.x && way.y > way.z ? vOwn.xz : way.x > way.z ? vOwn.zy : vOwn.xy;
        float near = 1. - smoothstep(.002, .012, length(fwidth(at)));
        float curl = mix(.5, cloud(at * 150. + cloud(at * 60.) * 3.), near), worn = cloud(at * 7.);
        diffuseColor.rgb *= (.9 + .18 * curl) * (.93 + .14 * worn);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = normalize(normal + vec3(cloud(at * 150. + 9.) - .5, cloud(at * 150. + 31.) - .5, 0.) * .22 * near);`,
      )
      .replace(
        '#include <opaque_fragment>',
        // Loose fibres catch the light where the cloth turns away.
        `outgoingLight += diffuseColor.rgb * pow(1. - max(0., dot(normalize(vViewPosition), normal)), 3.) * .12;
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'curly';
  return m;
}

/** A bag of down pulled tight by seams: an almost square cushion with grooves where `seams` run. */
function bubble(
  [w, h, d]: [number, number, number],
  seams: { x?: number[]; z?: number[]; y?: number[] },
  coarse: boolean,
  square = 0.62,
) {
  const n = coarse ? 30 : 54,
    g = new THREE.SphereGeometry(1, n, Math.round(n * 0.66)),
    p = g.attributes.position,
    blunt = (v: number) => Math.sign(v) * Math.abs(v) ** square,
    at = (v: number, list: number[] = [], wide: number) =>
      list.reduce((sum, one) => sum + Math.exp(-(((v - one) / wide) ** 2)), 0);
  for (let i = 0; i < p.count; i++) {
    const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)],
      [x, y, z] = [blunt(a), blunt(b), blunt(c)],
      cut = Math.min(1.25, at(x, seams.x, 0.085) + at(y, seams.y, 0.085) + at(z, seams.z, 0.085)),
      crease = 0.012 * (cloud(x * 6 + 3, z * 6 + y * 5) - 0.5),
      k = 1 - 0.13 * cut + crease;
    p.setXYZ(i, (x * w * k) / 2, (y * h * (k - 0.06 * cut)) / 2, (z * d * k) / 2);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const soft = mergeVertices(g, 1e-5);
  soft.computeVertexNormals();
  return soft;
}

/** The pale sofa along the left wall, a row of bubbles; and the dark easy chair opposite. */
export function seats(coarse: boolean) {
  const group = new THREE.Group(),
    material = curly(),
    made = (kit: Kit) => {
      for (const one of kit.parts) one.deleteAttribute('finish');
      const m = new THREE.Mesh(mergeGeometries(kit.parts)!, material);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
      return m;
    },
    pale: Finish = [0xbfb09b, 1, 0],
    coal: Finish = [0x1f1b19, 1, 0];
  {
    const kit = new Kit(24);
    for (let i = 0; i < 3; i++) {
      const z = SOFA.z + (1 - i) * 1.0,
        turn = [0.1, 0, -0.12][i];
      kit.add(
        bubble([1.12, 0.46, 1.04], { x: [0.12], z: [0] }, coarse).rotateY(turn),
        pale,
        -2.66 + (i === 2 ? 0.05 : 0),
        0.225,
        z,
      );
      kit.add(
        bubble([0.44, 0.52, 1.02], { z: [-0.34, 0.34] }, coarse, 0.7)
          .rotateZ(0.12)
          .rotateY(turn),
        pale,
        -3.02,
        0.56,
        z,
      );
    }
    // It curls into the room at the far end.
    kit.add(
      bubble([1.2, 0.44, 0.98], { x: [-0.32, 0.32] }, coarse, 0.7).rotateY(0.22),
      pale,
      -1.95,
      0.215,
      SOFA.z - 1.5,
    );
    // An arm at the near end.
    kit.add(bubble([0.96, 0.5, 0.4], { x: [0] }, coarse, 0.72), pale, -2.66, 0.44, SOFA.z + 1.5);
    kit.add(
      pillow(0.46, 0.46, 3).rotateY(1.2).rotateZ(0.3),
      [0x6a3a26, 1, 0],
      -2.72,
      0.63,
      SOFA.z + 1.12,
    );
    made(kit);
  }
  {
    const kit = new Kit(24);
    kit.add(
      bubble([0.98, 0.42, 0.98], { x: [-0.33, 0.33], z: [0.1] }, coarse),
      coal,
      0,
      0.21,
      0.02,
    );
    kit.add(bubble([0.96, 0.36, 0.42], { x: [-0.33, 0.33] }, coarse, 0.7), coal, 0, 0.32, 0.36);
    // The back folds up out of the seat in three rolls.
    for (const [y, z, w, lean] of [
      [0.42, -0.36, 1, -0.2],
      [0.62, -0.45, 0.96, -0.3],
      [0.8, -0.53, 0.88, -0.4],
    ])
      kit.add(
        bubble([w, 0.33, 0.36], { x: [-0.33, 0.33] }, coarse, 0.7).rotateX(lean),
        coal,
        0,
        y,
        z,
      );
    for (const side of [-1, 1])
      kit.add(
        bubble([0.26, 0.4, 0.86], { z: [-0.2, 0.35] }, coarse, 0.75),
        coal,
        side * 0.46,
        0.36,
        -0.06,
      );
    kit.add(pillow(0.42, 0.42, 8).rotateX(-0.5).rotateZ(0.2), [0x8a6b45, 1, 0], 0.08, 0.58, -0.14);
    const chair = made(kit);
    chair.position.set(CHAIR.x, 0.02, CHAIR.z);
    chair.rotation.y = CHAIR.turn;
  }
  return { group, shiny: [[material, 0.2]] as [THREE.MeshStandardMaterial, number][] };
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
    m = new THREE.MeshLambertMaterial({ color: 0xb3a797 });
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
