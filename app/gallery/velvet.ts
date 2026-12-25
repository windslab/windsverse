import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { wob } from './wear';

// The blanket thrown over the bench of the acoustic stage, and the cushions on it: velvet.

/** Velvet: dark where one looks straight at it, light where it turns away, the nap brushed about. */
export function velvet(color: number) {
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.95,
    sheen: 1,
    sheenRoughness: 0.38,
    sheenColor: new THREE.Color(0xd8b592),
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNap = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vNap;
        float bit(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float nap(vec3 p){
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(bit(i), bit(i + vec3(1,0,0)), f.x), mix(bit(i + vec3(0,1,0)), bit(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(bit(i + vec3(0,0,1)), bit(i + vec3(1,0,1)), f.x), mix(bit(i + vec3(0,1,1)), bit(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Strokes of a hand, and the fine pile itself.
          float stroke = nap(vNap * vec3(9., 7., 11.) + nap(vNap * 5.) * 3.), pile = nap(vNap * 420.);
          diffuseColor.rgb *= mix(.66, 1.16, smoothstep(.25, .75, stroke)) * (.86 + .28 * pile);
        }`,
      );
  };
  return material;
}

/** A cushion somebody has leaned on: thin at the seams, with pointed corners and a dent at the top. */
export function pillow(w: number, h: number, seed: number) {
  const N = 22,
    halves = [1, -1].map((side) => {
      const g = new THREE.PlaneGeometry(2, 2, N, N),
        at = g.attributes.position;
      for (let i = 0; i < at.count; i++) {
        // Closer rows by the seams, where it curves most.
        const a = Math.sin((at.getX(i) * Math.PI) / 2),
          b = Math.sin((at.getY(i) * Math.PI) / 2),
          full = Math.sqrt(Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b)),
          dent = Math.exp(-(((a - 0.12 * wob(seed, 1)) / 0.4) ** 2)) * Math.max(0, b) ** 2,
          // Creases run in from the corners.
          crease = (1 - Math.abs(wob(a * 3 + seed, b * 3, seed))) ** 5;
        at.setXYZ(
          i,
          (w / 2) * a * (1 - 0.09 * (1 - b * b)) + 0.004 * wob(b * 4, seed),
          (h / 2) * b * (1 - 0.09 * (1 - a * a)) - 0.045 * dent,
          side *
            (0.082 * full ** 0.8 - 0.011 * crease * full + 0.006 * full * wob(a * 4, b * 4, seed)),
        );
      }
      if (side < 0) {
        const order = g.index!;
        for (let i = 0; i < order.count; i += 3) {
          const q = order.getX(i);
          order.setX(i, order.getX(i + 1));
          order.setX(i + 1, q);
        }
      }
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      return g;
    }),
    g = mergeVertices(mergeGeometries(halves)!, 1e-5);
  g.computeVertexNormals();
  return g;
}

/**
 * One large blanket over a bench `wide` metres wide, in the bench's own frame: from behind the back, over
 * it, across the seat and down the front, hanging over both ends, its hem uneven and partly on the floor.
 */
export function blanket(wide: number, coarse: boolean) {
  const path = new THREE.CatmullRomCurve3(
      [
        [0.6, -0.322],
        [0.7, -0.321],
        [0.742, -0.29],
        [0.7, -0.256],
        [0.58, -0.243],
        [0.485, -0.205],
        [0.466, -0.1],
        [0.464, 0.1],
        [0.466, 0.24],
        [0.45, 0.306],
        [0.4, 0.336],
        [0.25, 0.345],
        [0.1, 0.35],
        [0.028, 0.372],
        [0.016, 0.45],
        [0.016, 0.62],
      ].map(([y, z]) => new THREE.Vector3(0, y, z)),
      false,
      'centripetal',
    ),
    long = path.getLength(),
    // Up to where it reaches the floor.
    down = long - 0.25,
    half = wide / 2 + 0.008,
    over = 0.3,
    U = coarse ? 100 : 210,
    V = coarse ? 60 : 124,
    g = new THREE.PlaneGeometry(2, 1, U, V),
    at = g.attributes.position,
    p = new THREE.Vector3(),
    step = THREE.MathUtils.smoothstep;
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i),
      t = 0.5 - at.getY(i),
      // Skewed: whoever threw it did not look.
      s = u * (half + over) + (t - 0.5) * 0.1,
      reach =
        down -
        0.035 +
        0.06 * wob(u * 2.4, 1) +
        0.02 * wob(u * 7, 4) +
        0.3 * step(u, 0.52, 0.9) -
        0.05 * step(-u, 0.1, 0.6);
    path.getPointAt(Math.min(1, (t * reach) / long), p);
    const past = Math.max(0, Math.abs(s) - half),
      out = Math.sign(s),
      front = step(p.z, 0.28, 0.34) * step(0.46 - p.y, 0, 0.12),
      seat = step(p.z, -0.2, -0.1) * (1 - step(p.z, 0.24, 0.32)),
      back = step(p.y, 0.5, 0.58) * step(p.z, -0.3, -0.25);
    let x = THREE.MathUtils.clamp(s, -half, half);
    // Folds that hang: deep and soft, some of them doubled.
    const hang = Math.sin(s * 21 + 1.6 * wob(s * 2.2, 2) + p.y * 1.5);
    p.z +=
      front * (0.016 + 0.031 * hang + 0.01 * wob(s * 15, p.y * 2)) * (0.45 + 1.4 * (0.46 - p.y));
    x += front * 0.012 * Math.cos(s * 21 + p.y * 3);
    // Creases on the seat, drawn from where people sat, and a heap pushed to one side.
    const crease = (a: number, b: number, c: number) => (1 - Math.abs(wob(a, b, c))) ** 4;
    p.y +=
      seat *
      (0.02 * crease(s * 3.1 + p.z * 4, p.z * 5 - s, 1) +
        0.014 * crease(s * 5 - p.z * 7, p.z * 6, 5) +
        0.075 *
          Math.exp(-(((s - 0.1) / 0.17) ** 2) - ((p.z - 0.12) / 0.13) ** 2) *
          (0.45 + 0.55 * Math.abs(Math.sin(s * 26 + p.z * 17 + 1.4 * wob(s * 7, p.z * 7)))));
    p.z += back * (0.008 + 0.014 * crease(s * 4.2 + p.y * 2, p.y * 3, 3));
    p.y += back * step(p.y, 0.68, 0.74) * 0.006 * wob(s * 9, 2);
    if (past > 0) {
      // Over the end it falls straight down.
      const fold = Math.abs(Math.sin(p.z * 17 + s * 2 + 1.2 * wob(p.z * 5, 3)));
      x = out * (half + 0.01 + Math.min(1, past * 6) * (0.01 + 0.03 * fold));
      p.y -= past * (0.96 + 0.05 * wob(p.z * 8, 1));
    }
    if (p.y < 0.016) {
      // What is too long lies on the floor in waves.
      const rest = 0.016 - p.y;
      p.y = 0.016 + 0.022 * Math.abs(wob(s * 12, rest * 30)) * step(rest, 0, 0.05);
      if (past > 0) x += out * rest * 0.6;
      else p.z += rest * 0.7;
    }
    if (p.z > 0.37) p.y += 0.018 * Math.abs(Math.sin(s * 24 + p.z * 40)) * step(0.1 - p.y, 0, 0.08);
    at.setXYZ(i, x, p.y, p.z);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
