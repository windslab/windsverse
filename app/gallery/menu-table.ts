import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLANK, noise } from './building';

// The menu room: a white table whose back half is round, with a curved flight of three steps rising
// from it. An iced drink stands on every step, two plates of snacks in front. Everything is measured
// in centimetres as in the café (a 14 oz cup, its print 5.5 by 5.5) and shown larger than life.

/** Metres in the room for every centimetre on the table. */
export const SCALE = 0.029;
const SIDE = 38,
  HALF = SIDE / 2,
  // The stairs: how far the open middle reaches, and how high every step is.
  WELL = 6.4,
  RISE = 3.4;

const hash = (x: number, y: number, z: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
/** Smooth noise in space, 0 to 1. */
function cloud(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    s = (t: number) => t * t * (3 - 2 * t),
    u = s(x - i),
    v = s(y - j),
    w = s(z - k),
    mix = THREE.MathUtils.lerp,
    row = (b: number, c: number) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
const lathe = (points: [number, number][], around = 72) =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    around,
  );
const { smoothstep, lerp } = THREE.MathUtils;

// ---- The cup: straight-sided with a wider collar and a flat rim that the lid is sealed onto.

/** Outer radius of the body at a height; it widens a little towards the collar. */
const bodyAt = (y: number) => 3.45 + ((y - 0.3) / 8.6) * 0.65;
const FULL = 9.75;

type Drink = { stops: [number, string][]; swirl: number; drip: number; top: string; clear: number };
/** `clear`: how far one can look into the drink at the ice, 0 to 1. */
const DRINKS: Drink[] = [
  // Milk on top, coffee and palm sugar below.
  {
    stops: [
      [0, '#c99a66'],
      [0.14, '#dcb98c'],
      [0.32, '#c08d59'],
      [0.52, '#ad753f'],
      [0.72, '#8f5626'],
      [0.88, '#663312'],
      [1, '#3d1a08'],
    ],
    swirl: 0.24,
    drip: 0.05,
    top: '#bd8d5b',
    clear: 0.12,
  },
  // Dark chocolate running down into milk.
  {
    stops: [
      [0, '#2c1007'],
      [0.24, '#3d170a'],
      [0.42, '#6a3115'],
      [0.6, '#a9693a'],
      [0.78, '#c48f5f'],
      [0.92, '#8e5128'],
      [1, '#4d2410'],
    ],
    swirl: 0.12,
    drip: 0.3,
    top: '#38150a',
    clear: 0.2,
  },
  // Deep reddish black coffee, melting into green apple syrup below.
  {
    stops: [
      [0, '#4f1d0c'],
      [0.12, '#3a1207'],
      [0.32, '#260a04'],
      [0.52, '#210904'],
      [0.66, '#2f1a05'],
      [0.78, '#454409'],
      [0.89, '#5c7a11'],
      [1, '#6c9a16'],
    ],
    swirl: 0.17,
    drip: 0.1,
    top: '#3b1308',
    clear: 0.2,
  },
];

/** What one sees through the plastic: the layers of the drink, painted once and laid around the cup. */
function drinkMap({ stops, swirl, drip, clear }: Drink, seed: number) {
  const w = 1024,
    h = 372,
    c = document.createElement('canvas'),
    x = c.getContext('2d')!,
    // The blur of milk and coffee needs no fine detail: worked out small, then enlarged.
    small = document.createElement('canvas'),
    sw = w / 4,
    sh = h / 2,
    image = x.createImageData(sw, sh),
    ramp = stops.map(([at, color]) => [at, new THREE.Color().setStyle(color, 'srgb')] as const),
    rgb = (color: THREE.Color) => color.clone().convertLinearToSRGB(),
    shown = ramp.map(([at, color]) => [at, rgb(color)] as const);
  c.width = w;
  c.height = h;
  for (let j = 0; j < sh; j++)
    for (let i = 0; i < sw; i++) {
      const u = i / sw,
        v = j / sh,
        flow =
          noise(u * 5 + v * 1.5, v * 5, 97, seed, 5) * 0.65 +
          noise(u * 13 + v * 3, v * 14, 97, seed + 1, 13) * 0.35,
        run =
          noise(u * 38, v * 1.6, 97, seed + 2, 38) * 0.6 +
          noise(u * 90, v * 2, 97, seed + 3, 90) * 0.4,
        t = THREE.MathUtils.clamp(
          v +
            (flow - 0.5) * swirl * Math.min(1, v * 5) +
            (0.5 - run) * drip * smoothstep(v, 0.1, 0.4),
          0,
          0.9999,
        );
      let k = 0;
      while (k < shown.length - 2 && shown[k + 1][0] < t) k++;
      const [a, from] = shown[k],
        [b, to] = shown[k + 1],
        f = smoothstep(t, a, b),
        grain = 0.94 + noise(u * 60, v * 30, 97, seed + 4, 60) * 0.12;
      image.data.set(
        [
          lerp(from.r, to.r, f) * grain * 255,
          lerp(from.g, to.g, f) * grain * 255,
          lerp(from.b, to.b, f) * grain * 255,
          255 * (1 - clear * (1 - smoothstep(v, 0.02, 0.36))),
        ],
        (j * sw + i) * 4,
      );
    }
  small.width = sw;
  small.height = sh;
  small.getContext('2d')!.putImageData(image, 0, 0);
  x.imageSmoothingQuality = 'high';
  x.drawImage(small, 0, 0, w, h);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** Marks a material as lit by the photo studio below; the scene hands it those reflections. */
function inStudio<T extends THREE.Material>(material: T, strength: number) {
  material.userData.studio = strength;
  return material;
}
/**
 * What the wet things reflect: tall soft boxes beside and above them, as when a drink is
 * photographed. They stand to the sides, so the print in front stays clear.
 */
export function studio(facing: number) {
  const scene = new THREE.Scene(),
    set = new THREE.Group(),
    lamp = (angle: number, wide: number, y: number, high: number, power: number) => {
      const one = new THREE.Mesh(
        new THREE.PlaneGeometry(wide, high),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(1, 0.95, 0.87).multiplyScalar(power),
          side: THREE.DoubleSide,
        }),
      );
      one.position.set(Math.sin(angle) * 5, y, Math.cos(angle) * 5);
      one.lookAt(0, y > 4 ? 0 : y, 0);
      set.add(one);
    };
  scene.background = new THREE.Color(0x57524a);
  lamp(-1.95, 2.2, 1, 6, 9);
  lamp(2.2, 1, 1, 6, 11);
  lamp(-1.05, 0.5, 1.4, 4.5, 3);
  lamp(Math.PI, 5, 4.6, 2.4, 5);
  set.rotation.y = facing;
  scene.add(set);
  return scene;
}

/** A splinter of crushed ice: a lump with flat broken faces. */
function shard(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 1),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const key = (n: number) => Math.round(n * 50),
      far = 0.62 + hash(key(v.x) + seed * 31, key(v.y), key(v.z)) * 0.5;
    v.multiplyScalar(far);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function cups() {
  const outline: [number, number][] = [
      [0, 0.35],
      [3.0, 0.3],
      [3.12, 0.05],
      [3.3, 0],
      [3.43, 0.1],
      [3.46, 0.35],
      [bodyAt(3), 3],
      [bodyAt(6), 6],
      [bodyAt(8.8), 8.8],
      [4.2, 8.93],
      [4.36, 9],
      [4.38, 9.1],
      [4.44, 10.65],
      [4.5, 10.74],
      [4.82, 10.78],
      [4.88, 10.86],
      [4.82, 10.95],
      [4.4, 10.97],
    ],
    shape = lathe(outline, 96),
    lid = new THREE.CircleGeometry(4.78, 72).rotateX(-Math.PI / 2),
    // The plastic itself is hardly there; what one sees of it is what it reflects.
    film = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.03,
      roughness: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    gloss = (extra: THREE.MeshStandardMaterialParameters) =>
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        roughness: 0.13,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        ...extra,
      }),
    clear = inStudio(gloss({ roughness: 0.1 }), 1),
    seal = inStudio(gloss({ roughness: 0.16, opacity: 0.5 }), 0.7),
    // The ice has taken on the colour of its drink and lets most of it through.
    iceIn = (color: string) => {
      const melted = tint(0xffffff).lerp(new THREE.Color(color), 0.7);
      return inStudio(
        new THREE.MeshStandardMaterial({
          color: melted,
          emissive: melted,
          emissiveIntensity: 0.1,
          transparent: true,
          opacity: 0.3,
          roughness: 0.14,
          flatShading: true,
        }),
        0.3,
      );
    },
    shards = [1, 2, 3].map(shard),
    ink = new THREE.MeshStandardMaterial({
      map: BLANK,
      color: 0x131313,
      roughness: 0.55,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  const pale = ink.clone();
  pale.color.set(0xf4f1ea);
  new THREE.TextureLoader().load('/gallery/cup-print.webp?v=1', (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    ink.map = map;
    ink.opacity = 1;
    ink.needsUpdate = true;
    // The same drawing in white for the dark americano.
    const { width, height } = map.image as HTMLImageElement,
      c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const x = c.getContext('2d')!;
    x.drawImage(map.image as HTMLImageElement, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#fff';
    x.fillRect(0, 0, width, height);
    pale.map = new THREE.CanvasTexture(c);
    pale.map.anisotropy = 8;
    pale.opacity = 1;
    pale.needsUpdate = true;
  });
  // The print, 5.5 by 5.5, laid around the cup.
  const print = new THREE.PlaneGeometry(5.5, 5.5, 28, 8),
    p = print.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 4.75,
      r = bodyAt(y) + 0.02,
      a = p.getX(i) / r;
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
  }
  print.computeVertexNormals();

  const inner: [number, number][] = [
    [0, 0.42],
    [3.2, 0.42],
    [3.34, 0.55],
    [bodyAt(3) - 0.09, 3],
    [bodyAt(6) - 0.09, 6],
    [bodyAt(8.8) - 0.09, 8.85],
    [4.2, 9.05],
    [4.3, 9.15],
    [4.33, FULL],
  ];
  return DRINKS.map((drink, i) => {
    const g = new THREE.Group(),
      body = lathe(inner, 96),
      at = body.attributes.position,
      uv = body.attributes.uv;
    for (let k = 0; k < at.count; k++) uv.setY(k, (at.getY(k) - 0.42) / (FULL - 0.42));
    // Wet and lit from within a little, as light passes through a real drink.
    const map = drinkMap(drink, 11 + i * 9),
      wet = (extra: THREE.MeshPhysicalMaterialParameters) =>
        inStudio(
          new THREE.MeshPhysicalMaterial({
            roughness: 0.32,
            clearcoat: 1,
            clearcoatRoughness: 0.04,
            transparent: true,
            ...extra,
          }),
          1,
        ),
      liquid = new THREE.Mesh(
        body,
        wet({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 }),
      ),
      surface = new THREE.Mesh(
        new THREE.CircleGeometry(4.33, 64).rotateX(-Math.PI / 2),
        wet({ color: drink.top, roughness: 0.12, opacity: 1 - drink.clear }),
      );
    liquid.castShadow = true;
    surface.position.y = FULL;
    liquid.renderOrder = surface.renderOrder = 2;
    g.add(liquid, surface);
    // A handful of crushed ice afloat, most of every piece below the surface.
    const many = 9,
      ice = iceIn(drink.top),
      sunk = iceIn(drink.top),
      place = new THREE.Object3D();
    sunk.depthWrite = false;
    shards.forEach((form, kind) => {
      const heap = new THREE.InstancedMesh(form, ice, many);
      for (let k = 0; k < many; k++) {
        const pick = (q: number) => hash(k * 3 + kind, i + 1, q),
          size = 0.55 + pick(1) * 0.5,
          out = pick(2) ** 0.4 * (4.35 - size),
          a = pick(3) * Math.PI * 2;
        place.position.set(Math.cos(a) * out, FULL - 0.62 + pick(4) * 0.72, Math.sin(a) * out);
        // Below the collar the cup is narrower.
        if (place.position.y < 9.2) {
          place.position.x *= 0.9;
          place.position.z *= 0.9;
        }
        place.position.y = Math.min(place.position.y, 10.85 - size);
        place.rotation.set(pick(5) * 6, pick(6) * 6, pick(7) * 6);
        place.scale.set(size, size * (0.65 + pick(8) * 0.35), size * (0.75 + pick(9) * 0.4));
        place.updateMatrix();
        heap.setMatrixAt(k, place.matrix);
      }
      // Drawn twice: under the surface before the drink, and above it after, so that the drink
      // shows through the ice and not the wall behind the cup.
      const above = new THREE.InstancedMesh(form, ice, many);
      above.instanceMatrix.copy(heap.instanceMatrix);
      heap.material = sunk;
      heap.renderOrder = 1;
      above.renderOrder = 2.5;
      g.add(heap, above);
    });
    const top = new THREE.Mesh(lid, film),
      sealed = new THREE.Mesh(lid, seal);
    top.position.y = sealed.position.y = 10.98;
    const shine = new THREE.Mesh(shape, clear),
      mark = new THREE.Mesh(print, i === 2 ? pale : ink);
    mark.renderOrder = 3;
    shine.renderOrder = 4;
    sealed.renderOrder = 4;
    g.add(new THREE.Mesh(shape, film), top, mark, shine, sealed);
    return g;
  });
}

// ---- The snacks.

/** Shapes a closed form point by point: returns where the point goes and what colour it has. */
function fried(base: THREE.BufferGeometry, shape: (v: THREE.Vector3, color: THREE.Color) => void) {
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const g = mergeVertices(base, 1e-4),
    p = g.attributes.position,
    colors = new Float32Array(p.count * 3),
    v = new THREE.Vector3(),
    color = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    shape(v.fromBufferAttribute(p, i), color);
    p.setXYZ(i, v.x, v.y, v.z);
    color.toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
const tint = (hex: number) => new THREE.Color(hex);

/**
 * A fried meatball under a thick amber glaze: lumpy, a little flat, darker where the sauce has
 * run into the hollows and paler where the meat shows through.
 */
function meatball(seed: number, fine: number) {
  const amber = tint(0xb24a06),
    deep = tint(0x5e1a03),
    meat = tint(0xbd7030);
  return fried(new THREE.SphereGeometry(1.5, fine, Math.round(fine * 0.75)), (v, color) => {
    const n = v.clone().normalize(),
      s = seed * 13.7,
      at = (k: number) => cloud(n.x * k + s, n.y * k + s * 0.7, n.z * k - s),
      form = at(1.5),
      lumps = at(3.6),
      small = at(8),
      height = lumps * 0.65 + small * 0.35;
    v.multiplyScalar(0.85 + form * 0.14 + lumps * 0.15 + small * 0.06);
    v.y *= 0.84 + hash(seed, 2, 1) * 0.08;
    v.x *= 1 + hash(seed, 1, 1) * 0.1;
    if (v.y < -0.95) v.y = -0.95 + (v.y + 0.95) * 0.35;
    color
      .copy(amber)
      .lerp(deep, 1 - smoothstep(height, 0.3, 0.52))
      // The glaze is poured from above, so the bare meat shows lower down.
      .lerp(meat, smoothstep(height, 0.52, 0.72) * (0.25 + 0.55 * smoothstep(-n.y, -0.3, 0.6)));
  });
}

/** Fried tofu, cut open at the top and stuffed with bakso dough that has swollen out of it. */
function tofu(seed: number, fine: number) {
  const gold = tint(0xb5762a),
    light = tint(0xcf9c50),
    edge = tint(0x854812),
    dough = tint(0x80624f),
    pale = tint(0x917160),
    half = new THREE.Vector3(1.22, 1.4, 1.22);
  return fried(new THREE.BoxGeometry(2, 2, 2, fine, fine, fine), (v, color) => {
    const s = seed * 7.3,
      lid = v.y > 0.999,
      out = Math.max(Math.abs(v.x), Math.abs(v.z)),
      near = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)].sort((a, b) => b - a),
      rim = smoothstep(near[1], 0.75, 1),
      wavy = 0.8 + (cloud(v.x * 2 + s, 1, v.z * 2 - s) - 0.5) * 0.18,
      // 1 in the filling, 0 on the skin.
      inside = lid ? 1 - smoothstep(out, wavy - 0.05, wavy + 0.03) : 0,
      dome = lid ? Math.max(0, 1 - (v.x * v.x + v.z * v.z) * 0.75) : 0;
    v.lerp(v.clone().normalize().multiplyScalar(1.28), 0.12 + rim * 0.07);
    const at = (k: number) => cloud(v.x * k + s, v.y * k - s, v.z * k + s * 0.4),
      // Folds in the skin run mostly up and down.
      folds = cloud(v.x * 3 + s, v.y * 1.1, v.z * 3 - s),
      fineGrain = at(9);
    v.multiplyScalar(0.92 + folds * 0.16 + fineGrain * 0.02);
    v.multiply(half);
    v.y += inside * (dome * 0.55 + at(2.6) * 0.2 + at(6) * 0.07 - 0.12);
    color
      .copy(gold)
      .lerp(light, smoothstep(folds, 0.42, 0.75) * 0.8)
      .lerp(edge, Math.min(1, rim * 0.35 + smoothstep(fineGrain, 0.6, 0.85) * 0.4));
    if (inside > 0) color.lerp(dough.clone().lerp(pale, smoothstep(at(5), 0.4, 0.7)), inside);
  });
}

// ---- Outlines seen from above, and forms drawn around them.

type Flat = [number, number];
const line = (a: Flat, b: Flat, n = 60) =>
  Array.from({ length: n + 1 }, (_, i): Flat => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
/** Part of a circle around the middle; the angle runs from the right by the back to the left. */
const arc = (radius: number, from: number, to: number, n = 90) =>
  Array.from({ length: n + 1 }, (_, i): Flat => {
    const a = lerp(from, to, i / n);
    return [Math.cos(a) * radius, -Math.sin(a) * radius];
  });
/** Joins lines and arcs into one outline and rounds the corners between them (0: no corner). */
function outline(parts: Flat[][], corners: number[]) {
  const far = (a: Flat, b: Flat) => Math.hypot(a[0] - b[0], a[1] - b[1]),
    cut = parts.map((part, i) => {
      const before = corners[(i + parts.length - 1) % parts.length],
        after = corners[i];
      return part.filter(
        (p) => far(p, part[0]) >= before - 1e-6 && far(p, part[part.length - 1]) >= after + 1e-3,
      );
    }),
    points: Flat[] = [];
  cut.forEach((part, i) => {
    points.push(...part);
    if (!corners[i]) return;
    const a = part[part.length - 1],
      b = parts[i][parts[i].length - 1],
      c = cut[(i + 1) % cut.length][0];
    for (let k = 1; k < 10; k++) {
      const t = k / 10,
        mix = (q: 0 | 1) => (1 - t) ** 2 * a[q] + 2 * t * (1 - t) * b[q] + t * t * c[q];
      points.push([mix(0), mix(1)]);
    }
  });
  return points;
}
const square = (half: number, corner: number) =>
  outline(
    [
      line([half, half], [half, -half]),
      line([half, -half], [-half, -half]),
      line([-half, -half], [-half, half]),
      line([-half, half], [half, half]),
    ],
    [corner, corner, corner, corner],
  );

/**
 * Carries a profile (how far out, how high) along an outline. A closed one may be covered at its
 * last height; an open one runs thin towards both ends.
 */
function sweep(path: Flat[], profile: Flat[], closed = true, cover = true) {
  const n = path.length,
    m = profile.length,
    at: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  let run = 0;
  const outward = path.map((_, i): Flat => {
    const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
      b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)],
      size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // Outlines run from the right by the back to the left.
    return [(a[1] - b[1]) / size, (b[0] - a[0]) / size];
  });
  const rings = closed ? n + 1 : n;
  for (let i = 0; i < rings; i++) {
    const p = path[i % n],
      o = outward[i % n],
      thin = closed ? 1 : smoothstep(Math.min(i, n - 1 - i), 0, 14);
    if (i) run += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]);
    profile.forEach(([d, h], k) => {
      const a = profile[Math.max(0, k - 1)],
        b = profile[Math.min(m - 1, k + 1)],
        size = Math.hypot(b[0] - a[0], b[1] - a[1]),
        out = (b[1] - a[1]) / size,
        up = -(b[0] - a[0]) / size,
        base = closed ? 0 : profile[0][1];
      at.push(p[0] + o[0] * d * thin, base + (h - base) * thin, p[1] + o[1] * d * thin);
      normal.push(o[0] * out, up, o[1] * out);
      uv.push(run * SCALE, h * SCALE);
    });
  }
  for (let i = 0; i < rings - 1; i++)
    for (let k = 0; k < m - 1; k++) {
      const a = i * m + k,
        b = a + m;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  if (closed && cover) {
    const [d, h] = profile[m - 1],
      first = at.length / 3,
      rim = path.map(
        (p, i) => new THREE.Vector2(p[0] + outward[i][0] * d, p[1] + outward[i][1] * d),
      );
    for (const p of rim) {
      at.push(p.x, h, p.y);
      normal.push(0, 1, 0);
      uv.push(p.x * SCALE, p.y * SCALE);
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(rim, []))
      index.push(first + a, first + b, first + c);
  }
  // Every face looks the way its normals do.
  const side = (q: number) => new THREE.Vector3().fromArray(at, q * 3);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.slice(i, i + 3),
      face = side(b)
        .sub(side(a))
        .cross(side(c).sub(side(a)));
    if (face.dot(new THREE.Vector3().fromArray(normal, a * 3)) < 0) {
      index[i + 1] = c;
      index[i + 2] = b;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
/** A wall from one height to another with a thin bevel around the top. */
const bevelled = (from: number, to: number, round = 0.5): Flat[] => [
  [0, from],
  [0, to - round - 0.4],
  ...Array.from({ length: 8 }, (_, i): Flat => {
    const a = (i / 7) * (Math.PI / 2);
    return [(Math.cos(a) - 1) * round, to + (Math.sin(a) - 1) * round];
  }),
];
/** The hollow that lets a riser flow into the step below it. */
const hollow = (y: number, round: number): Flat[] =>
  Array.from({ length: 8 }, (_, i): Flat => {
    const a = (i / 7) * (Math.PI / 2);
    return [(1 - Math.sin(a)) * round, y + (1 - Math.cos(a)) * round];
  });

/** Sambal tumis: coarse ground chilli in its own red oil, with seeds and bits of skin. */
function sambal() {
  const g = new THREE.Group(),
    paste = tint(0x6e0d04),
    dark = tint(0x360602),
    oil = tint(0x9a2404),
    disc = new THREE.RingGeometry(0.001, 1.57, 56, 20).rotateX(-Math.PI / 2),
    p = disc.attributes.position,
    colors = new Float32Array(p.count * 3),
    color = new THREE.Color(),
    height = (x: number, z: number) => {
      const out = Math.hypot(x, z) / 1.57,
        lumps = cloud(x * 2.3 + 5, 1, z * 2.3 + 5) * 0.34 + cloud(x * 6 + 9, 2, z * 6 + 9) * 0.2;
      // Heaped in the middle; the oil gathers, smooth and flat, along the side.
      return 1.52 + (0.16 + lumps) * (1 - smoothstep(out, 0.62, 1));
    };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = height(x, z);
    p.setY(i, y);
    color
      .copy(dark)
      .lerp(paste, smoothstep(y, 1.66, 1.92))
      .lerp(oil, smoothstep(Math.hypot(x, z), 1, 1.5));
    color.toArray(colors, i * 3);
  }
  disc.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  disc.computeVertexNormals();
  const oily = (extra: THREE.MeshStandardMaterialParameters) =>
      inStudio(
        new THREE.MeshStandardMaterial({
          roughness: 0.2,
          ...extra,
        }),
        0.7,
      ),
    base = new THREE.Mesh(disc, oily({ vertexColors: true })),
    place = new THREE.Object3D(),
    bits = (form: THREE.BufferGeometry, material: THREE.Material, many: number, seed: number) => {
      const all = new THREE.InstancedMesh(form, material, many);
      for (let k = 0; k < many; k++) {
        const a = hash(k, seed, 1) * Math.PI * 2,
          out = Math.sqrt(hash(k, seed, 2)) * 1.38,
          x = Math.cos(a) * out,
          z = Math.sin(a) * out;
        place.position.set(x, height(x, z) + 0.02, z);
        place.rotation.set(hash(k, seed, 3) - 0.5, hash(k, seed, 4) * 6, hash(k, seed, 5) - 0.5);
        place.scale.setScalar(0.7 + hash(k, seed, 6) * 0.7);
        place.updateMatrix();
        all.setMatrixAt(k, place.matrix);
      }
      g.add(all);
    };
  base.receiveShadow = true;
  g.add(base);
  bits(new THREE.SphereGeometry(0.075, 8, 6).scale(1, 0.4, 0.75), oily({ color: 0xc98a3a }), 34, 1);
  bits(new THREE.SphereGeometry(0.17, 7, 5).scale(1, 0.35, 0.55), oily({ color: 0x8a1003 }), 40, 2);
  return g;
}

function plate() {
  const g = new THREE.Group(),
    china = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 }),
    one = new THREE.Mesh(
      sweep(square(5.9, 2.2), [
        [-1.7, 0],
        [-1.3, 0.04],
        [-0.5, 0.5],
        [-0.06, 0.96],
        [0, 1.08],
        [-0.07, 1.18],
        [-0.2, 1.18],
        [-0.36, 1.06],
        [-0.8, 0.66],
        [-1.1, 0.5],
        [-1.4, 0.45],
      ]),
      china,
    );
  one.castShadow = one.receiveShadow = true;
  g.add(one);
  // A small cup of fried sambal in the front corner.
  const pot = new THREE.Group(),
    wall = new THREE.Mesh(
      lathe(
        [
          [0, 0.02],
          [1.25, 0],
          [1.36, 0.1],
          [1.72, 1.8],
          [1.75, 1.92],
          [1.68, 1.98],
          [1.6, 1.9],
          [1.5, 1.4],
        ],
        48,
      ),
      china,
    );
  const relish = sambal();
  wall.castShadow = wall.receiveShadow = true;
  pot.add(wall, relish);
  pot.position.set(3, 0.45, 3);
  g.add(pot);
  return g;
}

/** The glaze that has run off the meatballs: thin and amber at its edge, dark in the middle. */
function pool() {
  const g = new THREE.Group();
  for (const [size, y, color, opacity] of [
    [4.85, 0.49, 0x6b2403, 0.94],
    [4.5, 0.52, 0x3a0f02, 0.98],
  ]) {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2,
        r = size + (cloud(Math.cos(a) * 1.6 + 4, Math.sin(a) * 1.6 + 4, 2) - 0.6) * 1.5,
        // Kept inside the flat of the square plate.
        fit = 4.55 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
        far = (r ** -6 + fit ** -6) ** (-1 / 6);
      shape.lineTo(Math.cos(a) * far, Math.sin(a) * far);
    }
    const one = new THREE.Mesh(
      new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      inStudio(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.16,
          metalness: 0.75,
          transparent: true,
          opacity,
        }),
        0.45,
      ),
    );
    one.position.y = y;
    one.receiveShadow = true;
    g.add(one);
  }
  return g;
}

/** Sesame, chilli flakes and spring onion, scattered over the meatballs and the sauce. */
function garnish(balls: THREE.Mesh[]) {
  const g = new THREE.Group(),
    spots: { at: THREE.Vector3; up: THREE.Vector3; ball: number }[] = [],
    v = new THREE.Vector3(),
    n = new THREE.Vector3();
  balls.forEach((one, ball) => {
    one.updateMatrix();
    const p = one.geometry.attributes.position,
      q = one.geometry.attributes.normal;
    for (let i = 0; i < p.count; i += 3) {
      n.fromBufferAttribute(q, i).applyQuaternion(one.quaternion);
      if (n.y < 0.45) continue;
      v.fromBufferAttribute(p, i).applyMatrix4(one.matrix);
      if (balls.some((other) => other !== one && other.position.distanceTo(v) < 1.6)) continue;
      spots.push({ at: v.clone(), up: n.clone(), ball });
    }
  });
  const place = new THREE.Object3D(),
    up = new THREE.Vector3(0, 1, 0),
    turn = new THREE.Quaternion(),
    scatter = (
      form: THREE.BufferGeometry,
      material: THREE.Material,
      many: number,
      seed: number,
      tones: number[],
      from: typeof spots,
      lift: number,
      tumble: number,
    ) => {
      const all = new THREE.InstancedMesh(form, material, many);
      for (let k = 0; k < many; k++) {
        const pick = (q: number) => hash(k, seed, q),
          loose = pick(1) < 0.16,
          spot = from[Math.floor(pick(2) * from.length)];
        if (loose) {
          // Some of it fell into the sauce, away from the sambal cup.
          const a = lerp(0.12, 1.4, pick(3)) * Math.PI + Math.PI * 0.12;
          place.position.set(Math.cos(a) * 3.75, 0.55 + lift, -Math.sin(a) * 3.75);
          place.quaternion.identity();
        } else {
          place.position.copy(spot.at).addScaledVector(spot.up, lift);
          place.quaternion.setFromUnitVectors(up, spot.up);
        }
        place.quaternion.multiply(turn.setFromAxisAngle(up, pick(5) * 6.3));
        place.rotateX((pick(6) - 0.5) * tumble);
        place.scale.setScalar(0.8 + pick(7) * 0.45);
        place.updateMatrix();
        all.setMatrixAt(k, place.matrix);
        all.setColorAt(k, tint(tones[Math.floor(pick(8) * tones.length)]));
      }
      g.add(all);
    },
    skin = (roughness: number) => new THREE.MeshStandardMaterial({ roughness }),
    // The flakes lie in a little heap on top of each ball.
    crowns = spots.filter(
      ({ at, ball }) =>
        Math.hypot(at.x - balls[ball].position.x + 0.3, at.z - balls[ball].position.z + 0.2) < 0.5,
    );
  scatter(
    new THREE.SphereGeometry(0.15, 8, 6).scale(1, 0.42, 0.6),
    skin(0.4),
    120,
    21,
    [0xe9cf9a, 0xdcb878, 0xf0dcb0],
    spots,
    0.03,
    0.5,
  );
  scatter(
    new THREE.TetrahedronGeometry(0.12),
    skin(0.7),
    170,
    22,
    [0x9a2205, 0xb84408, 0x6e1203, 0xc4660f],
    crowns.length ? crowns : spots,
    0.03,
    3,
  );
  // A ring of spring onion, lying on its side.
  scatter(
    new THREE.LatheGeometry(
      [
        [0.15, -0.24],
        [0.25, -0.24],
        [0.26, 0],
        [0.25, 0.24],
        [0.15, 0.24],
        [0.15, -0.24],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      14,
    ).rotateZ(Math.PI / 2),
    skin(0.35),
    26,
    23,
    [0x3c7d14, 0x5c9c22, 0x2a6410, 0x86b83c],
    spots,
    0.18,
    0.9,
  );
  return g;
}

/** A square of banana leaf under the tofu. */
function leaf() {
  const c = document.createElement('canvas'),
    x = c.getContext('2d')!;
  c.width = c.height = 256;
  x.fillStyle = '#2c5a1c';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 3) {
    x.fillStyle = hash(i, 4, 1) > 0.5 ? '#3f7426' : '#1f4513';
    x.globalAlpha = 0.12 + hash(i, 4, 2) * 0.35;
    x.fillRect(0, i, 256, 1.5);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const form = new THREE.PlaneGeometry(8.9, 8.9, 24, 24).rotateX(-Math.PI / 2),
    p = form.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const far = Math.max(Math.abs(p.getX(i)), Math.abs(p.getZ(i))) / 4.45;
    p.setY(i, 0.5 + smoothstep(far, 0.75, 1) * (0.12 + cloud(p.getX(i), 1, p.getZ(i)) * 0.3));
  }
  form.computeVertexNormals();
  const one = new THREE.Mesh(
    form,
    new THREE.MeshStandardMaterial({ map, roughness: 0.42, side: THREE.DoubleSide }),
  );
  one.receiveShadow = true;
  return one;
}

function snacks(light: boolean) {
  const crust = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 }),
    glazed = inStudio(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.38,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      }),
      0.42,
    );
  const serve = (
    shapes: THREE.BufferGeometry[],
    places: [number, number, number, number][],
    material: THREE.Material,
  ) => {
    const g = new THREE.Group();
    places.forEach(([kind, x, y, z], i) => {
      const one = new THREE.Mesh(shapes[kind], material),
        turn = (k: number) => hash(i, kind + 1, k) - 0.5;
      one.position.set(x, y, z);
      one.rotation.set(turn(1) * 0.6, turn(2) * 6, turn(3) * 0.6);
      one.castShadow = one.receiveShadow = true;
      g.add(one);
    });
    return g;
  };
  const fine = light ? 44 : 72,
    side = light ? 18 : 30,
    balls = [1, 2, 3, 4].map((n) => meatball(n, fine)),
    blocks = [1, 2, 3].map((n) => tofu(n, side));
  const bakso = serve(
    balls,
    [
      [0, -2.9, 1.5, -2.8],
      [1, 0.1, 1.5, -3],
      [2, 3, 1.5, -2.5],
      [3, -3, 1.5, 0.3],
      [1, 0.2, 1.5, 0.1],
      [2, -1.6, 1.5, 3],
      [0, -1.4, 3.65, -1.2],
      [3, 1.5, 3.6, -1.5],
    ],
    glazed,
  );
  // Some stand, some lie with their filling towards the guest, one leans on its neighbour.
  const lying = Math.PI / 2,
    tahu = new THREE.Group();
  for (const [kind, x, y, z, pitch, yaw, roll] of [
    [0, -2.9, 1.95, -2.9, 0, 0.25, 0],
    [1, 0, 1.95, -3.1, 0, -0.15, 0],
    [2, 2.8, 1.77, -3, lying, 0.45, 0],
    [1, -3, 1.77, 0.2, lying, -0.4, 0],
    [0, -0.1, 1.95, -0.2, 0, 0.4, 0],
    [2, -1.2, 1.77, 2.7, lying, 0.3, 0],
    [2, 2.75, 2.25, -0.35, 0.9, -0.2, 0.06],
    [0, -1.5, 4.85, -2.3, lying, -0.12, 0.05],
  ]) {
    const one = new THREE.Mesh(blocks[kind], crust);
    one.position.set(x, y, z);
    one.rotation.set(pitch, yaw, roll, 'YXZ');
    one.castShadow = one.receiveShadow = true;
    tahu.add(one);
  }
  bakso.add(garnish(bakso.children.slice() as THREE.Mesh[]), pool(), plate());
  tahu.add(leaf(), plate());
  return [bakso, tahu];
}

/** The table and its stairs, one white form from the floor up to the highest step. */
function stairs(wood: THREE.Material) {
  const g = new THREE.Group(),
    // Drawn rising to the right, then turned over: the highest step stands on the left.
    flip = (path: Flat[]) => path.map(([x, z]): Flat => [-x, z]).reverse(),
    white = new THREE.MeshStandardMaterial({ color: 0xcbc6bb, roughness: 0.8, dithering: true }),
    put = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const one = new THREE.Mesh(geometry, material);
      one.castShadow = one.receiveShadow = true;
      g.add(one);
    },
    // Straight in front, round at the back: the curve of the stairs, carried down to the floor.
    body = outline(
      [
        line([HALF, HALF], [HALF, 0]),
        arc(HALF, 0, Math.PI, 160),
        line([-HALF, 0], [-HALF, HALF]),
        line([-HALF, HALF], [HALF, HALF]),
      ],
      [0, 0, 6, 6],
    );
  // It stands on a set-back walnut foot, so the white seems to float.
  put(
    sweep(
      body.map(([x, z]): Flat => [x * 0.93, z * 0.93]),
      bevelled(0, 3, 0.1),
    ),
    wood,
  );
  put(
    sweep(body, [[-3, 2.6], [-0.5, 2.6], [-0.15, 2.75], [0, 3.1], ...bevelled(3.4, SIDE)]),
    white,
  );
  // A fine walnut line below every edge, on the table as on the steps.
  const inlay = (path: Flat[], out: number, top: number) =>
    put(
      sweep(
        path,
        [
          [out, top - 1.35],
          [out, top - 1],
        ],
        true,
        false,
      ),
      wood,
    );
  inlay(body, 0.02, SIDE);
  for (let i = 0; i < 3; i++) {
    const end = Math.PI * (1 - i / 3),
      // Each step stands a hair proud of the one it grows out of.
      grow = 0.03 + i * 0.03,
      top = SIDE + RISE * (i + 1),
      on = (radius: number): Flat => [Math.cos(end) * radius, -Math.sin(end) * radius],
      step = flip(
        outline(
          [
            arc(HALF, 0, end, 60 * (3 - i)),
            line(on(HALF), on(WELL)),
            arc(WELL, end, 0, 40 * (3 - i)),
            line([WELL, 0], [HALF, 0]),
          ],
          [1.1, 1.1, 1.1, 1.1],
        ),
      );
    put(
      sweep(
        step,
        bevelled(SIDE - 6, top).map(([d, h]): Flat => [d + grow, h]),
      ),
      white,
    );
    inlay(step, grow + 0.02, top);
    const foot = i
      ? line(on(HALF - 0.9), on(WELL + 0.9), 70)
      : outline(
          [
            line([-HALF + 0.9, 0], [-WELL, 0]),
            arc(WELL, Math.PI, 0, 120),
            line([WELL, 0], [HALF - 0.9, 0]),
          ],
          [1.1, 1.1, 0],
        );
    put(sweep(flip(foot), hollow(top - RISE, 1.1), false), white);
  }
  return g;
}

export function menuTable(light: boolean, wood: THREE.Material) {
  const group = new THREE.Group();
  group.scale.setScalar(SCALE);
  group.add(stairs(wood));

  // Soft darkness where things touch: the floor cannot catch a shadow by itself.
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!,
    fade = x.createRadialGradient(64, 64, 18, 64, 64, 64);
  fade.addColorStop(0, '#000');
  fade.addColorStop(0.55, '#0008');
  fade.addColorStop(1, '#0000');
  x.fillStyle = fade;
  x.fillRect(0, 0, 128, 128);
  const blot = new THREE.CanvasTexture(c),
    under = (size: number, opacity: number) => {
      const one = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          map: blot,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      );
      one.renderOrder = 1;
      return one;
    },
    ground = under(SIDE * 1.95, 0.85);
  ground.position.y = 0.6;
  group.add(ground);

  // One drink in the middle of every step, the plates in front of the stairs.
  const middle = (HALF + WELL) / 2,
    places = [
      ...[5, 3, 1].map((k, i) => [
        Math.cos((k * Math.PI) / 6) * middle,
        SIDE + RISE * (3 - i),
        -Math.sin((k * Math.PI) / 6) * middle,
      ]),
      [-8.6, SIDE, 9.2],
      [8.6, SIDE, 9.2],
    ];
  const hits: THREE.Mesh[] = [];
  const pieces = [...cups(), ...snacks(light)].map((one, i) => {
    const [px, py, pz] = places[i],
      drink = i < 3,
      stand = new THREE.Group(),
      hit = new THREE.Mesh(
        new THREE.CylinderGeometry(drink ? 5 : 6.6, drink ? 5 : 6.6, drink ? 11.4 : 6.6, 16),
        new THREE.MeshBasicMaterial({ visible: false }),
      ),
      shade = under(drink ? 10 : 15, 0.45);
    stand.position.set(px, py, pz);
    shade.position.y = 0.05;
    hit.position.y = drink ? 5.7 : 3.3;
    hit.userData.piece = i;
    hits.push(hit);
    stand.add(shade, one, hit);
    group.add(stand);
    return {
      turn: one,
      /** Its middle, in metres from the foot of the table. */
      middle: new THREE.Vector3(px, py + (drink ? 5.4 : 2), pz).multiplyScalar(SCALE),
      drink,
    };
  });
  // Only the table shows in the polished floor.
  for (const one of group.children.slice(2)) one.traverse((o) => o.layers.set(1));
  return { group, pieces, hits, top: SIDE * SCALE, half: HALF * SCALE };
}
