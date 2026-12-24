import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './building';

// The menu room: a white cube with three iced drinks and two plates of snacks on it. Everything is
// measured in centimetres as in the café (a 14 oz cup, its print 5.5 by 5.5) and then shown larger
// than life, the way a gallery would.

/** Metres in the room for every centimetre on the table. */
const SCALE = 0.029,
  SIDE = 38;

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

type Drink = { stops: [number, string][]; swirl: number; drip: number; ice: string; top: string };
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
    ice: '#fff6e6',
    top: '#bd8d5b',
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
    ice: '#e0a878',
    top: '#38150a',
  },
  // Americano over green apple.
  {
    stops: [
      [0, '#6b4128'],
      [0.18, '#53301c'],
      [0.5, '#3a1a0b'],
      [0.7, '#331c08'],
      [0.8, '#38380a'],
      [0.9, '#4a6210'],
      [1, '#3a5212'],
    ],
    swirl: 0.07,
    drip: 0.03,
    ice: '#d9a27a',
    top: '#5d3821',
  },
];

/** What one sees through the plastic: the layers of the drink, with ice pressed against the side. */
function drinkMap({ stops, swirl, drip, ice }: Drink, seed: number) {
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
          255,
        ],
        (j * sw + i) * 4,
      );
    }
  small.width = sw;
  small.height = sh;
  small.getContext('2d')!.putImageData(image, 0, 0);
  x.imageSmoothingQuality = 'high';
  x.drawImage(small, 0, 0, w, h);
  x.fillStyle = x.strokeStyle = ice;
  for (let i = 0; i < 15; i++) {
    const s = 62 + hash(i, seed, 3) * 34,
      px = ((i * 0.618 + hash(i, seed, 1) * 0.06) % 1) * w,
      py = 26 + hash(i, seed, 2) * 165;
    for (const off of [-w, 0, w]) {
      x.save();
      x.translate(px + off, py);
      x.rotate((hash(i, seed, 4) - 0.5) * 1.6);
      x.filter = 'blur(3px)';
      x.beginPath();
      x.roundRect(-s / 2, -s / 2, s, s * 0.86, 16);
      x.globalAlpha = 0.13;
      x.fill();
      x.filter = 'blur(1.5px)';
      x.globalAlpha = 0.2;
      x.lineWidth = 3;
      x.stroke();
      x.globalAlpha = 0.16;
      x.beginPath();
      x.moveTo(-s * 0.3, -s * 0.22);
      x.lineTo(s * 0.1, -s * 0.3);
      x.stroke();
      x.restore();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

/** Drops of water on the outside of a cold cup. */
function dropMap() {
  const s = 512,
    c = document.createElement('canvas'),
    x = c.getContext('2d')!,
    height = new Float32Array(s * s);
  c.width = c.height = s;
  for (let i = 0; i < 620; i++) {
    const r = 1.5 + hash(i, 1, 7) ** 4 * 8,
      cx = hash(i, 2, 7) * s,
      cy = hash(i, 3, 7) * s;
    for (let b = -Math.ceil(r * 1.3); b <= r * 1.3; b++)
      for (let a = -Math.ceil(r); a <= r; a++) {
        const d = Math.hypot(a, b / 1.25) / r;
        if (d >= 1) continue;
        const at = ((Math.floor(cy + b) + s) % s) * s + ((Math.floor(cx + a) + s) % s);
        height[at] = Math.max(height[at], Math.sqrt(1 - d * d) * r * 0.5);
      }
  }
  const image = x.createImageData(s, s);
  for (let y = 0; y < s; y++)
    for (let q = 0; q < s; q++) {
      const dx = height[y * s + ((q + 1) % s)] - height[y * s + ((q + s - 1) % s)],
        dy = height[((y + s - 1) % s) * s + q] - height[((y + 1) % s) * s + q],
        n = 1 / Math.hypot(dx * 0.5, dy * 0.5, 1);
      image.data.set(
        [128 - dx * 0.5 * n * 127, 128 - dy * 0.5 * n * 127, 128 + n * 127, 255],
        (y * s + q) * 4,
      );
    }
  x.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.3);
  map.anisotropy = 8;
  return map;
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
      opacity: 0.05,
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
    wet = gloss({ normalMap: dropMap(), normalScale: new THREE.Vector2(0.55, 0.55) }),
    seal = gloss({ roughness: 0.2 }),
    ice = new THREE.MeshStandardMaterial({
      color: 0xf4f1ea,
      transparent: true,
      opacity: 0.42,
      roughness: 0.12,
    }),
    cube = new RoundedBoxGeometry(2.5, 2.2, 2.4, 3, 0.35),
    ink = new THREE.MeshStandardMaterial({
      color: 0x131313,
      roughness: 0.55,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  new THREE.TextureLoader().load('/gallery/cup-print.webp?v=1', (map) => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    ink.map = map;
    ink.opacity = 1;
    ink.needsUpdate = true;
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
    const liquid = new THREE.Mesh(
      body,
      new THREE.MeshStandardMaterial({ map: drinkMap(drink, 11 + i * 9), roughness: 0.42 }),
    );
    liquid.castShadow = true;
    const surface = new THREE.Mesh(
      new THREE.CircleGeometry(4.33, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: drink.top, roughness: 0.6 }),
    );
    surface.position.y = FULL;
    g.add(liquid, surface);
    for (let k = 0; k < 4; k++) {
      const one = new THREE.Mesh(cube, ice),
        a = k * 1.62 + i * 0.7;
      one.position.set(Math.cos(a) * 2.1, FULL - 0.72 + hash(k, i, 5) * 0.35, Math.sin(a) * 2.1);
      one.rotation.set(hash(k, i, 1) * 0.5, a * 1.7, hash(k, i, 2) * 0.5);
      g.add(one);
    }
    const top = new THREE.Mesh(lid, film),
      sealed = new THREE.Mesh(lid, seal);
    top.position.y = sealed.position.y = 10.98;
    const shine = new THREE.Mesh(shape, wet),
      mark = new THREE.Mesh(print, ink);
    mark.renderOrder = 2;
    shine.renderOrder = 3;
    sealed.renderOrder = 3;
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

/** A fried meatball: round but never a ball, blistered, with a crack or two where it burst. */
function meatball(seed: number, fine: number) {
  const gold = tint(0x9c5a24),
    brown = tint(0x6a3311),
    burnt = tint(0x3a1808),
    crumb = tint(0xc08a52);
  return fried(new THREE.SphereGeometry(1.75, fine, Math.round(fine * 0.7)), (v, color) => {
    const n = v.clone().normalize(),
      s = seed * 13.7,
      at = (k: number) => cloud(n.x * k + s, n.y * k + s * 0.7, n.z * k - s),
      lumps = at(1.6),
      skin = at(6),
      grit = at(17),
      crack = smoothstep(0.05 - Math.abs(at(1.9) - 0.5), 0, 0.045) * smoothstep(at(1.3), 0.46, 0.6);
    v.multiplyScalar(0.97 + lumps * 0.07 + skin * 0.05 + grit * 0.055 - crack * 0.09);
    color
      .copy(gold)
      .lerp(brown, smoothstep(lumps * 0.3 + skin * 0.35 + grit * 0.35, 0.36, 0.64))
      .lerp(burnt, smoothstep(skin * 0.55 + grit * 0.45, 0.58, 0.78) * 0.7)
      .lerp(crumb, crack * 0.85);
  });
}

/** Fried tofu: a soft block with a wrinkled golden skin; `cut` shows the white inside. */
function tofu(seed: number, fine: number, cut = false) {
  const gold = tint(0xc07a24),
    light = tint(0xd29a48),
    edge = tint(0x82420f),
    white = tint(0xf5ead3),
    half = [1.6, 1.15, 1.45];
  return fried(new THREE.BoxGeometry(2, 2, 2, fine, fine, fine), (v, color) => {
    const s = seed * 7.3,
      unit = v.clone(),
      face = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)),
      near = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)].sort((a, b) => b - a),
      // How close this point is to an edge of the block.
      rim = smoothstep(near[1], 0.72, 1),
      inside = cut && unit.z > 0.999 && near[1] < 0.93;
    // Rounded corners, faces that swell a little.
    const round = v.clone().normalize().multiplyScalar(1.28);
    v.lerp(round, 0.13 + rim * 0.1);
    const at = (k: number) => cloud(v.x * k + s, v.y * k - s, v.z * k + s * 0.4),
      wrinkle = at(3.2),
      grit = at(10);
    if (inside) {
      v.multiplyScalar(0.985 + grit * 0.012);
      color.copy(white).multiplyScalar(0.94 + grit * 0.1);
    } else {
      v.multiplyScalar(0.965 + wrinkle * 0.05 + grit * 0.05);
      color
        .copy(gold)
        .lerp(light, smoothstep(wrinkle, 0.5, 0.78) * 0.7)
        .lerp(edge, Math.min(1, rim * 0.7 + smoothstep(grit, 0.5, 0.8) * 0.55));
    }
    v.multiply(new THREE.Vector3(...half)).multiplyScalar(face);
  });
}

function plate() {
  const one = new THREE.Mesh(
    lathe([
      [0, 0.02],
      [3.7, 0],
      [3.9, 0.12],
      [5.6, 0.62],
      [6.35, 1.02],
      [6.5, 1.16],
      [6.42, 1.27],
      [6.2, 1.2],
      [5.4, 0.86],
      [4.3, 0.5],
      [0, 0.46],
    ]),
    // Dark glazed clay, so the gold of the frying stands out.
    new THREE.MeshStandardMaterial({ color: 0x1c1d1b, roughness: 0.5, side: THREE.DoubleSide }),
  );
  one.castShadow = one.receiveShadow = true;
  return one;
}

function snacks(light: boolean) {
  const crust = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 });
  const serve = (
    shapes: THREE.BufferGeometry[],
    places: [number, number, number, number][],
    flat: boolean,
  ) => {
    const g = new THREE.Group();
    g.add(plate());
    places.forEach(([kind, x, y, z], i) => {
      const one = new THREE.Mesh(shapes[kind], crust),
        turn = (k: number) => hash(i, kind + 1, k) - 0.5;
      one.position.set(x, y, z);
      if (flat) one.rotation.set(turn(1) * 0.16, turn(2) * 2.4, turn(3) * 0.16);
      else one.rotation.set(turn(1) * 6, turn(2) * 6, turn(3) * 6);
      one.castShadow = one.receiveShadow = true;
      g.add(one);
    });
    return g;
  };
  const fine = light ? 48 : 76,
    balls = [1, 2, 3].map((n) => meatball(n, fine)),
    blocks = [tofu(1, light ? 14 : 22), tofu(2, light ? 14 : 22), tofu(3, light ? 14 : 22, true)];
  const bakso = serve(
    balls,
    [
      [0, -2.1, 2.15, 1.9],
      [1, 1.5, 2.15, 2.3],
      [2, 3.3, 2.25, -0.9],
      [0, 0.4, 2.15, -1.3],
      [1, -3.2, 2.25, -1.5],
      [2, -0.4, 2.35, -4.1],
      [1, -0.9, 4.75, -0.2],
      [2, 1.75, 4.7, 0.3],
    ],
    false,
  );
  const tahu = serve(
    blocks,
    [
      [0, -2.6, 1.72, 1.5],
      [1, 2.7, 1.72, 1.2],
      [1, -2.3, 1.72, -2.2],
      [0, 1.6, 1.72, -2.5],
      [2, 0.1, 4.02, -0.3],
    ],
    true,
  );
  // The cut one shows its white side to the guest.
  tahu.children[5].rotation.set(0.05, 0.32, -0.04);
  return [bakso, tahu];
}

export function menuTable(light: boolean) {
  const group = new THREE.Group();
  group.scale.setScalar(SCALE);
  const block = new THREE.Mesh(
    new RoundedBoxGeometry(SIDE, SIDE, SIDE, 4, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xf3f1eb, roughness: 0.78, dithering: true }),
  );
  block.position.y = SIDE / 2;
  block.castShadow = block.receiveShadow = true;
  group.add(block);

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

  const places = [
    [-11.4, -7],
    [0, -7],
    [11.4, -7],
    [-8.2, 9],
    [8.2, 9],
  ];
  const hits: THREE.Mesh[] = [];
  const pieces = [...cups(), ...snacks(light)].map((one, i) => {
    const [px, pz] = places[i],
      drink = i < 3,
      stand = new THREE.Group(),
      hit = new THREE.Mesh(
        new THREE.CylinderGeometry(drink ? 5 : 6.6, drink ? 5 : 6.6, drink ? 11.4 : 6.6, 16),
        new THREE.MeshBasicMaterial({ visible: false }),
      ),
      shade = under(drink ? 11 : 15.5, 0.5);
    stand.position.set(px, SIDE, pz);
    shade.position.y = 0.05;
    hit.position.y = drink ? 5.7 : 3.3;
    hit.userData.piece = i;
    hits.push(hit);
    stand.add(shade, one, hit);
    group.add(stand);
    return {
      turn: one,
      /** Its middle, in metres from the foot of the table. */
      middle: new THREE.Vector3(px, SIDE + (drink ? 5.4 : 2.7), pz).multiplyScalar(SCALE),
      drink,
    };
  });
  // Only the cube shows in the polished floor.
  for (const one of group.children.slice(2)) one.traverse((o) => o.layers.set(1));
  return { group, pieces, hits, top: SIDE * SCALE };
}
