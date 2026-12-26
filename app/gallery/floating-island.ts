import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createLunaAnimation } from '../luna/animation';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { lunaCafeRig } from '../luna/cafe-rig';

// The island of the game as a diorama: every hill, tree, house and car has the size, the place and
// the colour it has in the game (lib/cafe-world.ts), without its drawn shades and outlines. All of
// it was read out of the running game and saved with its sunlight in /gallery/windstopia
// (scripts/windstopia-diorama); only the rock underneath and the falling water are added here.

/** Metres in the room for one metre in the game. */
export const SMALL = 0.007;
/** The middle of the island in the game, and how much ground the picture of the land covers. */
const MID = { x: -106, z: 0.84 },
  SPAN = 440;
/** Where the sunlight in the picture comes from, as the game counts its directions. */
const SUN = new THREE.Vector3(0.44, 0.62, 0.56).normalize();
/** Luna's round in front of the café, in metres of the game. She stops at the first point. */
const ROUND = [
  [-12.4, 5],
  [-12.6, 10],
  [-16, 13],
  [-20, 9],
  [-18, 3],
  [-14.4, 1.4],
];
/** As tall as she is in the game. */
const LUNA_TALL = 1.2216;
/** The two lanes of the road: where they run, and which way (1: towards the pier's side). */
const LANES = [
    { x: -8.98, to: 1 },
    { x: -7.16, to: -1 },
  ],
  ROAD = 134;

const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;

const hash = (x: number, z: number) => {
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  noise = (x: number, z: number) => {
    const a = Math.floor(x),
      b = Math.floor(z),
      u = THREE.MathUtils.smoothstep(x - a, 0, 1),
      v = THREE.MathUtils.smoothstep(z - b, 0, 1);
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(hash(a, b), hash(a + 1, b), u),
      THREE.MathUtils.lerp(hash(a, b + 1), hash(a + 1, b + 1), u),
      v,
    );
  },
  rough = (x: number, z: number, times: number) => {
    let sum = 0,
      by = 0.5;
    for (let i = 0; i < times; i++) {
      sum += noise(x + i * 17, z + i * 9) * by;
      x *= 2.03;
      z *= 2.03;
      by *= 0.5;
    }
    return sum;
  };

/**
 * Coloured faces in the same sun as the picture of the land: cheaper than real lamps, and not
 * touched by those of the room.
 */
export function sunlit(sun: THREE.Vector3, smooth = false, grain: 'stone' | 'leaves' | '' = '') {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    uniforms: { sun: { value: sun } },
    vertexShader: `varying vec3 vAt; varying vec3 vTint; varying vec3 vN; varying vec3 vRaw;
      void main(){
        vec4 p = vec4(position, 1.); vec3 n = normal;
        vTint = color.rgb; vRaw = position;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint *= instanceColor;
        #endif
        p = modelMatrix * p; vAt = p.xyz; vN = mat3(modelMatrix) * n;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `uniform vec3 sun; varying vec3 vAt; varying vec3 vTint; varying vec3 vN; varying vec3 vRaw; ${grain ? NOISE : ''}
      void main(){
        ${smooth ? 'vec3 n = normalize(vN);' : 'vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));'}
        vec3 tint = vTint;
        ${
          grain === 'leaves'
            ? `vec2 l = vec2(vRaw.x * .8 + vRaw.z * .6, vRaw.y * 1.1 + vRaw.x * .35 - vRaw.z * .4) * 1.4;
        float g = noise(l * 5.) * .4 + noise(l.yx * 11. + 3.) * .35 + noise(l * 23.) * .25;
        tint *= .5 + g;`
            : grain
              ? `// Cracks and layers of the stone.
        vec2 q = vec2(vRaw.x + vRaw.z * .8, vRaw.y * 2.6 + vRaw.x * .15);
        float g = noise(q * .16) * .45 + noise(q * vec2(.42, .55)) * .33 + noise(q * vec2(1.1, 1.4)) * .22;
        tint *= .5 + 1.05 * g;
        n = normalize(n + (vec3(noise(q * .5), noise(q * .5 + 9.), noise(q * .5 + 23.)) - .5) * .7);`
              : ''
        }
        float up = .5 + .5 * n.y;
        vec3 light = vec3(1.2, 1.09, .9) * max(0., dot(n, sun)) + vec3(.4, .47, .58) * (.45 + .55 * up);
        gl_FragColor = vec4(tint * light, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** The rock the island was torn from: thick under its middle, hanging in spires. */
function rock(edge: (a: number) => number, coarse: boolean) {
  const AROUND = coarse ? 150 : 260,
    IN = coarse ? 34 : 60,
    at: number[] = [],
    tint: number[] = [],
    index: number[] = [],
    c = new THREE.Color(),
    pale = new THREE.Color(0xa08d74),
    deep = new THREE.Color(0x5d5148),
    moss = new THREE.Color(0x6d8f45);
  for (let j = 0; j <= IN; j++)
    for (let i = 0; i <= AROUND; i++) {
      const a = ((i % AROUND) / AROUND) * Math.PI * 2,
        t = j / IN,
        // From the edge a short way out and down, then in under the island.
        r = edge(a) * (1 - t ** 1.25) * (1 + 0.012 * Math.sin(Math.min(1, t * 9) * Math.PI)),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        ridge = 1 - Math.abs(2 * rough(x * 0.017 + 5, z * 0.017 + 2, 4) - 0.93) * 1.9,
        spire = Math.max(0, rough(x * 0.031 + 40, z * 0.031, 3) - 0.42) * 2.4,
        body = Math.pow(Math.min(1, 1 - (1 - t ** 1.25) ** 2), 0.62),
        y =
          -(j ? 2.2 : -0.35) -
          body * (20 + 46 * THREE.MathUtils.clamp(ridge, 0, 1) + 32 * spire) -
          Math.min(1, t * 14) * 9 * rough(a * 9, 1, 3);
      at.push(x, y, z);
      // Layers in the stone, and moss just under the edge.
      const layer = noise(y * 0.42 + 2 * noise(x * 0.03, z * 0.03), 3);
      c.copy(deep)
        .lerp(pale, layer * 0.75 + 0.35 * (rough(x * 0.09, z * 0.09 + y * 0.05, 3) - 0.2))
        .lerp(moss, THREE.MathUtils.smoothstep(y + 16 * noise(a * 14, 7), -9, 3) * 0.85)
        .multiplyScalar(THREE.MathUtils.lerp(1, 0.72, t));
      tint.push(c.r, c.g, c.b);
      if (i && j) {
        const n = j * (AROUND + 1) + i;
        index.push(n - AROUND - 2, n - AROUND - 1, n - 1, n - AROUND - 1, n, n - 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Water that runs over the edge between two angles and turns to spray on its way down. */
function fall(edge: (a: number) => number, from: number, to: number, deep: number) {
  const W = 14,
    H = 26,
    at: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= W; i++) {
      const u = i / W,
        v = j / H,
        a = from + (to - from) * u,
        // A parabola: out over the edge, then down.
        out = -5 + 13 * Math.sqrt(v) + 1.4 * Math.sin(u * 9 + 2) * v,
        r = edge(a) + out;
      at.push(Math.cos(a) * r, 0.45 - Math.max(0, out + 1) ** 2 * (deep / 81), Math.sin(a) * r);
      uv.push(u, v);
      if (i && j) {
        const n = j * (W + 1) + i;
        index.push(n - W - 2, n - W - 1, n - 1, n - W - 1, n, n - 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** A soft heap of cloud. */
function puff() {
  const s = 256,
    c = document.createElement('canvas');
  c.width = s;
  c.height = s / 2;
  const x = c.getContext('2d')!;
  for (const [tone, dy, grow] of [
    ['190,212,230', 7, 1],
    ['255,255,252', -3, 0.94],
  ] as const)
    for (let i = 0; i < 26; i++) {
      const u = i / 25,
        r = (9 + 25 * Math.sin(Math.PI * u) * (0.55 + 0.45 * hash(i, 4))) * grow,
        px = 42 + u * (s - 84) + (hash(i, 1) - 0.5) * 16,
        py = 88 - r * 0.72 - hash(i, 2) * 12 * Math.sin(Math.PI * u) + dy,
        g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${tone},.62)`);
      g.addColorStop(0.55, `rgba(${tone},.34)`);
      g.addColorStop(1, `rgba(${tone},0)`);
      x.fillStyle = g;
      x.fillRect(0, 0, s, s / 2);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Loads the island. It hangs with its sea level at the height of the group. */
export async function floatingIsland(time: { value: number }, coarse: boolean) {
  const read = async () => {
      const answer = await fetch('/gallery/windstopia/island.bin?v=1');
      if (!answer.ok) throw new Error('island');
      return answer.arrayBuffer();
    },
    pictures = new THREE.TextureLoader();
  const [data, land, near, model] = await Promise.all([
    read(),
    pictures.loadAsync('/gallery/windstopia/land.webp?v=1'),
    pictures.loadAsync('/gallery/windstopia/near.webp?v=1'),
    new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync('/models/luna-ps1.glb?v=7')
      .catch(() => null),
  ]);
  let from = 0;
  const take = <T extends ArrayBufferView>(
    kind: new (b: ArrayBuffer, at: number, n: number) => T,
    n: number,
  ) => {
    const list = new kind(data, from, n);
    from += Math.ceil(list.byteLength / 4) * 4;
    return list;
  };
  // The numbers in the file: sizes, the edge by its angle, heights, things, trees, cars, flowers.
  const [side, corners, faces, wood, loose] = take(Uint32Array, 5),
    sizes = take(Uint32Array, loose * 2),
    rim = take(Int16Array, 360),
    high = take(Int16Array, side * side),
    things = take(Int16Array, corners * 3),
    trees = take(Int16Array, wood * 6),
    thingFaces = take(Uint16Array, faces),
    thingTint = take(Uint8Array, corners * 4);

  const group = new THREE.Group(),
    /** Everything in it is measured in metres of the game, from the middle of the island. */
    world = new THREE.Group(),
    sun = new THREE.Vector3(),
    c = new THREE.Color(),
    edge = (a: number) => {
      const u = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * 360,
        i = Math.floor(u);
      return THREE.MathUtils.lerp(rim[i % 360], rim[(i + 1) % 360], u - i) / 100;
    },
    height = (x: number, z: number) => {
      const u = THREE.MathUtils.clamp((x / SPAN + 0.5) * (side - 1), 0, side - 1.001),
        v = THREE.MathUtils.clamp((z / SPAN + 0.5) * (side - 1), 0, side - 1.001),
        i = Math.floor(u),
        j = Math.floor(v),
        h = (a: number, b: number) => Math.max(0, high[b * side + a] / 200);
      return THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(h(i, j), h(i + 1, j), u - i),
        THREE.MathUtils.lerp(h(i, j + 1), h(i + 1, j + 1), u - i),
        v - j,
      );
    };
  world.scale.setScalar(SMALL);
  world.rotation.y = -Math.PI / 2;
  group.add(world);
  const put = <G extends THREE.BufferGeometry>(geometry: G, material: THREE.Material) => {
    const m = new THREE.Mesh(geometry, material);
    world.add(m);
    return m;
  };
  const shape = (at: Int16Array, by: number, tint: Uint8Array, shift = false) => {
    const g = new THREE.BufferGeometry(),
      spots = new Float32Array(at.length),
      tones = new Float32Array(at.length);
    for (let i = 0; i < at.length / 3; i++) {
      spots[i * 3] = at[i * 3] / by - (shift ? 100 + MID.x : 0);
      spots[i * 3 + 1] = at[i * 3 + 1] / by;
      spots[i * 3 + 2] = at[i * 3 + 2] / by - (shift ? MID.z : 0);
      c.setRGB(
        tint[i * 4] / 255,
        tint[i * 4 + 1] / 255,
        tint[i * 4 + 2] / 255,
        THREE.SRGBColorSpace,
      );
      tones.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(spots, 3));
    g.setAttribute('color', new THREE.BufferAttribute(tones, 3));
    return g;
  };

  // ——— The land and the water around it, in one piece; around the café a sharper picture.
  for (const one of [land, near]) {
    one.colorSpace = THREE.SRGBColorSpace;
    one.anisotropy = coarse ? 4 : 8;
  }
  const step = coarse ? 2 : 1,
    n = (side - 1) / step,
    ground = new THREE.PlaneGeometry(SPAN, SPAN, n, n).rotateX(-Math.PI / 2),
    at = ground.attributes.position;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++)
      at.setY(j * (n + 1) + i, Math.max(0, high[j * step * side + i * step] / 200));
  const soil = new THREE.ShaderMaterial({
    uniforms: { land: { value: land }, near: { value: near }, time },
    vertexShader: `varying vec2 vAt; varying float vSlab;
      void main(){ vAt = position.xz; vSlab = uv.x > 1.5 ? 1. : 0.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D land; uniform sampler2D near; uniform float time; varying vec2 vAt; varying float vSlab; ${NOISE}
      void main(){
        vec4 c = texture2D(land, vec2(.5 + vAt.x / ${SPAN}., .5 - vAt.y / ${SPAN}.));
        vec2 q = (vAt - vec2(${(-14 - MID.x).toFixed(2)}, ${(2 - MID.z).toFixed(2)})) / 96.;
        float by = 1. - smoothstep(.44, .495, max(abs(q.x), abs(q.y)));
        if (by > 0.) {
          vec4 d = texture2D(near, vec2(.5 + q.x, .5 - q.y));
          // The café has a floor of its own.
          if (d.a < .4) discard;
          c = mix(c, d, by);
        }
        if (c.a < .34) discard;
        float water = smoothstep(.96, .74, c.a);
        // Up close the grass has blades, and the waves catch the sun.
        float close = 1. - smoothstep(.02, .3, fwidth(vAt.x) + fwidth(vAt.y));
        c.rgb *= 1. + (1. - water) * (1. - vSlab) * close * ((noise(vAt * vec2(9., 7.)) * .5 + noise(vAt * vec2(27., 21.)) * .5) - .5) * .42;
        vec2 p = vAt * .62;
        float w = noise(p * vec2(1., 1.7) + vec2(time * .22, time * .13)) * noise(p * vec2(1.9, 1.3) - vec2(time * .17, -time * .2));
        c.rgb += water * (smoothstep(.3, .66, w) * .13 - .02);
        gl_FragColor = vec4(c.rgb, 1.);
        #include <colorspace_fragment>
      }`,
  });
  put(ground, soil);
  // The road lies a little higher than the grass beside it.
  const slab = new THREE.BoxGeometry(4.05, 0.7, 284).translate(-8.07 - MID.x, 0.427, 0),
    mark = slab.attributes.uv;
  for (let i = 0; i < mark.count; i++) mark.setX(i, 2);
  put(slab, soil);
  put(rock(edge, coarse), sunlit(sun, true, 'stone'));

  // ——— The café, the lighthouse, the bridge, the pier with its boat, the camp in the mountains.
  const built = shape(things, 100, thingTint, true);
  built.setIndex(new THREE.BufferAttribute(thingFaces, 1));
  built.computeVertexNormals();
  const plain = sunlit(sun);
  put(built, plain);

  // ——— Trees: the game's round crowns, only smooth and leafy.
  const white = (g: THREE.BufferGeometry, hex: number, low = 1) => {
    const p = g.attributes.position,
      list = new Float32Array(p.count * 3);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    for (let i = 0; i < p.count; i++) {
      const k = low + (1 - low) * ((p.getY(i) - min.y) / (max.y - min.y));
      c.setHex(hex).multiplyScalar(k);
      list.set([c.r, c.g, c.b], i * 3);
    }
    return g.setAttribute('color', new THREE.BufferAttribute(list, 3));
  };
  const stems = new THREE.InstancedMesh(
      white(new THREE.CylinderGeometry(0.12, 0.18, 1.4, 8).translate(0, 0.7, 0), 0x6b4a32),
      sunlit(sun, true),
      wood,
    ),
    crowns = new THREE.InstancedMesh(
      white(
        new THREE.SphereGeometry(1, coarse ? 16 : 28, coarse ? 10 : 18)
          .scale(1, 0.85, 1)
          .translate(0, 2.1, 0),
        0xffffff,
        0.62,
      ),
      sunlit(sun, true, 'leaves'),
      wood,
    ),
    o = new THREE.Object3D(),
    greens = [0x4f6b33, 0x5d7a3a, 0x6e8a42, 0x47612f].map((h) =>
      new THREE.Color(h).multiplyScalar(1.5),
    );
  for (let i = 0; i < wood; i++) {
    const [x, y, z, wide, tall, kind] = trees.subarray(i * 6, i * 6 + 6);
    o.position.set(x / 100 - 100 - MID.x, y / 100, z / 100 - MID.z);
    o.rotation.y = hash(i, 9) * 20;
    o.scale.set(wide / 1000, tall / 1000, wide / 1000);
    o.updateMatrix();
    stems.setMatrixAt(i, o.matrix);
    crowns.setMatrixAt(i, o.matrix);
    crowns.setColorAt(i, greens[kind]);
  }
  world.add(stems, crowns);

  // ——— Cars, as in the game two and a truck on each lane; and the dandelions around the café.
  const dim = new THREE.MeshBasicMaterial({
      color: 0x12200c,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      fog: false,
    }),
    round = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    cars: { m: THREE.Mesh; lane: (typeof LANES)[number]; start: number }[] = [],
    petals = new THREE.Group();
  petals.position.set(-MID.x, 0, -MID.z);
  world.add(petals);
  for (let i = 0; i < loose; i++) {
    const count = sizes[i * 2],
      many = sizes[i * 2 + 1],
      g = shape(take(Int16Array, count * 3), 1000, take(Uint8Array, count * 4));
    g.computeVertexNormals();
    if (!many) {
      const lane = LANES[i < 3 ? 0 : 1],
        m = put(g, plain),
        shade = new THREE.Mesh(round, dim);
      shade.scale.set(0.95, 1, i % 3 === 2 ? 1.95 : 1.4);
      shade.position.set(0, 0.02, 0);
      m.add(shade);
      m.rotation.y = lane.to > 0 ? Math.PI : 0;
      cars.push({ m, lane, start: [0, 0.36, 0.71, 0.17, 0.62][i] });
      continue;
    }
    const spots = take(Float32Array, many * 16),
      flowers = new THREE.InstancedMesh(g, plain, many);
    flowers.instanceMatrix.array.set(spots);
    petals.add(flowers);
  }

  // ——— Where the river leaves the land, and in two other places, water falls off the edge.
  const pour = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { time },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float time; varying vec2 vUv; ${NOISE}
      void main(){
        float run = sqrt(vUv.y);
        float s = noise(vec2(vUv.x * 17., run * 5. - time * 1.5)) * .6 + noise(vec2(vUv.x * 43., run * 11. - time * 2.6)) * .4;
        float side = smoothstep(0., .16, vUv.x) * smoothstep(1., .84, vUv.x);
        float a = side * smoothstep(0., .1, vUv.y) * (1. - smoothstep(.35, 1., vUv.y)) * (.45 + .75 * smoothstep(.3, .7, s));
        gl_FragColor = vec4(mix(vec3(.42, .78, .84), vec3(.97, 1., 1.), smoothstep(.25, .75, s + vUv.y * .25)), min(1., a));
        #include <colorspace_fragment>
      }`,
  });
  for (const [a, wide, deep] of [
    [-0.84, 0.09, 84],
    [0.83, 0.09, 84],
    [-2.55, 0.12, 76],
    [2.3, 0.11, 76],
  ])
    put(fall(edge, a - wide / 2, a + wide / 2, deep), pour).renderOrder = 2;

  // ——— A few small clouds of its own.
  const cotton = puff(),
    drifting = Array.from({ length: 6 }, (_, i) => {
      const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: cotton,
            transparent: true,
            depthWrite: false,
            opacity: 0.62,
            fog: false,
            toneMapped: false,
          }),
        ),
        wide = 0.34 + 0.26 * hash(i, 11);
      sprite.scale.set(wide * (i % 2 ? 1 : -1), wide * 0.5, 1);
      sprite.renderOrder = 3;
      group.add(sprite);
      return {
        sprite,
        a: (i / 6) * Math.PI * 2 + hash(i, 12),
        r: i % 2 ? 0.95 + 0.2 * hash(i, 13) : 1.55 + 0.2 * hash(i, 13),
        y: i % 2 ? 0.44 + 0.1 * hash(i, 14) : -0.14 - 0.14 * hash(i, 14),
        speed: 0.012 + 0.008 * hash(i, 15),
      };
    });

  // ——— Luna, on her round in front of the café.
  const walk = new THREE.CatmullRomCurve3(
      ROUND.map(([x, z]) => new THREE.Vector3(x - MID.x, 0, z - MID.z)),
      true,
    ),
    around = walk.getLength(),
    figure = new THREE.Group();
  let luna: ReturnType<typeof lunaCafeRig> | null = null,
    hello: ReturnType<typeof createLunaAnimation> | null = null,
    greeting = 0,
    known = false,
    far = 0,
    rest = 3,
    stride = 0;
  if (model) {
    model.scene.traverse((node) => {
      const m = node as THREE.Mesh;
      if (!m.isMesh) return;
      const old = m.material as THREE.MeshStandardMaterial;
      m.material = new THREE.MeshBasicMaterial({
        map: old.map,
        color: old.color,
        vertexColors: old.vertexColors,
        fog: false,
        toneMapped: false,
      });
    });
    hello = createLunaAnimation(model.scene);
    luna = lunaCafeRig(model.scene as THREE.Group, LUNA_TALL);
    const shade = new THREE.Mesh(round, dim);
    shade.scale.setScalar(0.36);
    shade.position.y = 0.025;
    figure.add(luna.root, shade);
    world.add(figure);
  }
  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    /** Where she is, in the room of the group. */
    seat = new THREE.Vector3();

  const move = (dt: number, still: boolean, met: number | null) => {
    const t = time.value;
    sun.copy(SUN).transformDirection(world.matrixWorld);
    if (!still) group.position.y = Math.sin(t * 0.42) * 0.008;
    for (const one of drifting) {
      const a = one.a + (still ? 0 : t * one.speed);
      one.sprite.position.set(Math.cos(a) * one.r, one.y, Math.sin(a) * one.r);
    }
    for (const { m, lane, start } of cars) {
      const u = (start + (still ? 0.2 : (t * 8.5) / (ROAD * 2))) % 1,
        z = (u * 2 - 1) * ROAD * lane.to;
      m.position.set(lane.x - MID.x, 0.787, z - MID.z);
      // They come out of the distance, and are gone again at the other end.
      m.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0, 0.022)));
    }
    if (!luna) return;
    if (rest > 0) rest -= dt;
    else if (!still && met === null) {
      far += dt * 1.25;
      if (far >= around) {
        far -= around;
        rest = 7;
      }
    }
    const going = rest <= 0 && !still && met === null;
    stride += ((going ? 1 : 0) - stride) * Math.min(1, dt * 5);
    walk.getPointAt(far / around, p);
    walk.getTangentAt(far / around, q);
    // While she stands still she turns to whoever is looking.
    const to = going
        ? Math.atan2(q.x, q.z)
        : Math.atan2(-Math.cos(0.55 - (met ?? 0)), Math.sin(0.55 - (met ?? 0))),
      by = Math.atan2(Math.sin(to - figure.rotation.y), Math.cos(to - figure.rotation.y));
    figure.rotation.y += by * Math.min(1, dt * 4);
    figure.position.set(p.x, height(p.x, p.z) + 0.01, p.z);
    luna.update(t, Math.sin(far * 5.4) * 1.1 * stride, 'idle', still);
    // Whoever comes up to her is greeted.
    if (met !== null && !known) greeting = 5.4;
    known = met !== null;
    if (greeting > 0) {
      if (greeting > 4.2 && greeting - dt <= 4.2) hello!.greet();
      greeting -= dt;
      if (greeting < 4.2) hello!.update(dt, true, still);
    }
    seat.copy(figure.position).applyMatrix4(world.matrix);
    seat.y += (LUNA_TALL / 2) * SMALL;
  };
  world.updateMatrix();
  move(0, true, null);
  return {
    group,
    move,
    /** Luna, as seen from the middle of the island. */
    seat,
    dispose() {
      for (const one of [land, near, cotton]) one.dispose();
    },
  };
}
