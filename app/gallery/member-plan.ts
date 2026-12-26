import * as THREE from 'three';

// The measures of the Member Room, in metres. Seen from its doorway (z = 0) it lies along -z.
export const HALF = 3.3,
  FRONT = -0.36,
  LONG = 7.2,
  BACK = FRONT - LONG,
  HIGH = 3.15;
/** The sofa along the left wall: where its middle is. */
export const SOFA = { z: -4.2 };
/** The low table in front of it, how far the button lies from its middle, and the rug under both. */
export const TABLE = { x: -0.25, z: -4.15, w: 1.25, d: 0.72, h: 0.34 };
export const BUTTON = 0.2;
export const RUG = { x: -0.45, z: -4.15, w: 2.7, d: 2.7 };
export const CHAIR = { x: 1.3, z: -5.75, turn: -0.75 };
/** The show case with gifts along the right wall: where its middle is, and how high its foot is. */
export const GOODS = { z: -2.72, long: 1.54, high: 0.72, deep: 0.46 };
/** The picture the projector throws on the left wall, over the sofa. */
export const WALL = { y: 1.86, z: -4.2, out: 0.075 };
/** Letters in the right wall over the show case: how high, and how long. */
export const NAME = { y: 2.06, long: GOODS.long };

// Drawn by lot once, and looked up from then on: these pictures ask for it millions of times.
const lots = new Float32Array(65536).map((_, i) => {
  const n = Math.sin((i & 255) * 127.1 + (i >> 8) * 311.7) * 43758.5453;
  return n - Math.floor(n);
});
const bit = (x: number, y: number) => lots[(x & 255) | ((y & 255) << 8)];
/** Smooth noise between 0 and 1. */
export const cloud = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (
    (bit(i, j) * (1 - u) + bit(i + 1, j) * u) * (1 - v) +
    (bit(i, j + 1) * (1 - u) + bit(i + 1, j + 1) * u) * v
  );
};
/** The same, rough on every scale. */
export const rough = (x: number, y: number, steps = 4) => {
  let sum = 0,
    part = 0.5;
  for (let i = 0; i < steps; i++, part /= 2) {
    sum += cloud(x, y) * part;
    [x, y] = [x * 2.03 + 17.3, y * 2.03 + 5.1];
  }
  return sum / (1 - part * 2);
};
/** The same noise for a shader. */
export const NOISE = `
  float bit2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float cloud(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(bit2(i), bit2(i + vec2(1, 0)), f.x), mix(bit2(i + vec2(0, 1)), bit2(i + vec2(1, 1)), f.x), f.y); }
  float rough(vec2 p){ return cloud(p) * .54 + cloud(p * 2.03 + 7.) * .29 + cloud(p * 4.1 + 3.) * .17; }`;

export const picture = (
  w: number,
  h: number,
  draw: (x: CanvasRenderingContext2D) => void,
  colour = true,
) => {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c);
  if (colour) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/** A profile for the lathe, in the order in which its outside faces outwards. */
export const outward = <P extends number[]>(points: P[]) => {
  let sum = 0;
  for (let i = 1; i < points.length; i++)
    sum += (points[i][0] + points[i - 1][0]) * (points[i][1] - points[i - 1][1]);
  return sum < 0 ? [...points].reverse() : points;
};
/** Lays a picture over a shape at a fixed size: its coordinates become metres, from the side it faces. */
export function metres(g: THREE.BufferGeometry, turned = false) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [nx, ny, nz] = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs),
      [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)],
      at = nx > ny && nx > nz ? [pz, py] : ny > nz ? [px, pz] : [px, py];
    uv.set(turned ? at.reverse() : at, i * 2);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
