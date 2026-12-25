import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createLunaAnimation } from '../luna/animation';
import { lunaCafeRig } from '../luna/cafe-rig';

// The island of the game, small enough to walk around. Its land, café, lighthouse, pier and trees
// were taken from the game itself (lib/cafe-world.ts) and saved with their sunlight in
// /gallery/windstopia; only the rock underneath, the falling water and Luna are added here.

/** Metres in the room for one metre in the game. */
export const SMALL = 0.0115;
/** The middle of the island in the game, and how much ground the picture of the land covers. */
const MID = { x: -106, z: 0.84 },
  SPAN = 440;
/** Where the sunlight in the picture comes from, as the game counts its directions. */
const SUN = new THREE.Vector3(0.44, 0.62, 0.56).normalize();
/** Luna's round in front of the café, in metres of the game. She stops at the first point. */
const ROUND = [
  [-14.5, 5.5],
  [-13, 13],
  [-19, 17],
  [-25, 9],
  [-22, -4],
  [-14, -5],
];
export const LUNA_TALL = 4.6;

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
            ? `vec2 l = vec2(vRaw.x * .8 + vRaw.z * .6, vRaw.y * 1.1 + vRaw.x * .35 - vRaw.z * .4);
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
          body * (30 + 66 * THREE.MathUtils.clamp(ridge, 0, 1) + 44 * spire) -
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
  };
  const [data, land, model] = await Promise.all([
    read(),
    new THREE.TextureLoader().loadAsync('/gallery/windstopia/land.webp?v=1'),
    new GLTFLoader().loadAsync('/models/luna-ps1.glb?v=6').catch(() => null),
  ]);
  // The numbers in the file: sizes, the edge by its angle, heights, things, trees.
  let from = 0;
  const take = <T extends ArrayBufferView>(
      kind: new (b: ArrayBuffer, at: number, n: number) => T,
      n: number,
    ) => {
      const list = new kind(data, from, n);
      from += Math.ceil(list.byteLength / 4) * 4;
      return list;
    },
    [side, corners, faces, wood] = take(Uint32Array, 4),
    rim = take(Int16Array, 360),
    high = take(Int16Array, side * side),
    things = take(Int16Array, corners * 3),
    trees = take(Int16Array, wood * 4),
    thingFaces = take(Uint16Array, faces),
    thingTint = take(Uint8Array, corners * 4);

  const group = new THREE.Group(),
    /** Everything in it is measured in metres of the game, from the middle of the island. */
    world = new THREE.Group(),
    sun = new THREE.Vector3(),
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
  const garbage: { dispose(): void }[] = [land];
  const put = <G extends THREE.BufferGeometry>(geometry: G, material: THREE.Material) => {
    const m = new THREE.Mesh(geometry, material);
    world.add(m);
    return m;
  };

  // ——— The land and the water around it, in one piece.
  land.colorSpace = THREE.SRGBColorSpace;
  land.anisotropy = coarse ? 4 : 8;
  const step = coarse ? 2 : 1,
    n = (side - 1) / step,
    ground = new THREE.PlaneGeometry(SPAN, SPAN, n, n).rotateX(-Math.PI / 2),
    at = ground.attributes.position;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++)
      at.setY(j * (n + 1) + i, Math.max(0, high[j * step * side + i * step] / 200));
  put(
    ground,
    new THREE.ShaderMaterial({
      uniforms: { land: { value: land }, time },
      vertexShader: `varying vec2 vUv; varying vec2 vAt;
        void main(){ vUv = uv; vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D land; uniform float time; varying vec2 vUv; varying vec2 vAt; ${NOISE}
        void main(){
          vec4 c = texture2D(land, vUv);
          if (c.a < .34) discard;
          float water = smoothstep(.96, .74, c.a);
          // Small waves with the sun on them.
          vec2 p = vAt * .62;
          float w = noise(p * vec2(1., 1.7) + vec2(time * .22, time * .13)) * noise(p * vec2(1.9, 1.3) - vec2(time * .17, -time * .2));
          c.rgb += water * (smoothstep(.3, .66, w) * .17 - .02);
          gl_FragColor = vec4(c.rgb, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  put(rock(edge, coarse), sunlit(sun, true, 'stone'));

  // ——— The café, the lighthouse, the bridge, the pier with its boat, the camp in the mountains.
  const built = new THREE.BufferGeometry(),
    spots = new Float32Array(corners * 3),
    tones = new Float32Array(corners * 3),
    c = new THREE.Color();
  for (let i = 0; i < corners; i++) {
    spots[i * 3] = things[i * 3] / 100 - 100 - MID.x;
    spots[i * 3 + 1] = things[i * 3 + 1] / 100;
    spots[i * 3 + 2] = things[i * 3 + 2] / 100 - MID.z;
    c.setRGB(
      thingTint[i * 4] / 255,
      thingTint[i * 4 + 1] / 255,
      thingTint[i * 4 + 2] / 255,
      THREE.SRGBColorSpace,
    );
    tones.set([c.r, c.g, c.b], i * 3);
  }
  built.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  built.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  built.setIndex(new THREE.BufferAttribute(thingFaces, 1));
  built.computeVertexNormals();
  put(built, sunlit(sun));

  // ——— Trees: a trunk under a few round heaps of leaves.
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
  const heap = (fine: number) => {
    const g = mergeVertices(
        new THREE.IcosahedronGeometry(1, fine).deleteAttribute('uv').deleteAttribute('normal'),
      ),
      leaves = g.attributes.position,
      v = new THREE.Vector3();
    for (let i = 0; i < leaves.count; i++) {
      v.fromBufferAttribute(leaves, i);
      v.multiplyScalar(
        0.9 +
          0.11 * Math.sin(v.x * 3.4 + 1) * Math.cos(v.z * 3.1) +
          0.08 * Math.sin(v.y * 4.3 + v.x * 2.3) +
          (fine > 3 ? 0.05 * Math.sin(v.x * 11 + v.y * 7) * Math.sin(v.z * 12 + v.y * 5) : 0),
      );
      leaves.setXYZ(i, v.x * 1.35, 2.75 + v.y * 1.45, v.z * 1.35);
    }
    g.computeVertexNormals();
    return white(g, 0xffffff, 0.5);
  };
  // Those around Luna are seen from close by.
  const v = new THREE.Vector3(),
    close = Array.from(
      { length: wood },
      (_, i) => Math.hypot(trees[i * 4] / 100 - 100 + 14, trees[i * 4 + 2] / 100 - 5) < 62,
    ),
    many = close.filter(Boolean).length;
  const stems = new THREE.InstancedMesh(
      white(new THREE.CylinderGeometry(0.13, 0.2, 1.9, 6, 1, true).translate(0, 0.9, 0), 0x7a5b3e),
      sunlit(sun, true),
      wood,
    ),
    leafy = sunlit(sun, true, 'leaves'),
    crowns = [
      new THREE.InstancedMesh(heap(coarse ? 1 : 2), leafy, wood - many),
      new THREE.InstancedMesh(heap(coarse ? 3 : 5), leafy, many),
    ],
    placed = [0, 0],
    o = new THREE.Object3D();
  const greens = [0x5f9a3c, 0x7db14a, 0x4c8638, 0x92b94f, 0x6fa63f].map((h) => new THREE.Color(h));
  for (let i = 0; i < wood; i++) {
    const size = trees[i * 4 + 3] / 1000,
      k = hash(i, 9);
    o.position.set(
      trees[i * 4] / 100 - 100 - MID.x,
      trees[i * 4 + 1] / 100 - 0.2,
      trees[i * 4 + 2] / 100 - MID.z,
    );
    o.rotation.y = k * 20;
    o.scale.set(size, size * (0.85 + 0.4 * hash(i, 3)), size);
    o.updateMatrix();
    stems.setMatrixAt(i, o.matrix);
    const kind = close[i] ? 1 : 0,
      n = placed[kind]++;
    crowns[kind].setMatrixAt(n, o.matrix);
    crowns[kind].setColorAt(n, greens[Math.floor(k * greens.length)]);
  }
  world.add(stems, ...crowns);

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
  // The river reaches the edge left and right of the café.
  for (const [a, wide, deep] of [
    [-0.84, 0.1, 92],
    [0.83, 0.1, 92],
    [0.42, 0.15, 74],
    [-2.55, 0.13, 80],
    [2.3, 0.12, 80],
  ])
    put(fall(edge, a - wide / 2, a + wide / 2, deep), pour).renderOrder = 2;

  // ——— Little rocks that came along, and clouds.
  const pebble = mergeVertices(
      new THREE.IcosahedronGeometry(1, 3).deleteAttribute('uv').deleteAttribute('normal'),
    ),
    stone = pebble.attributes.position,
    shades: number[] = [];
  for (let i = 0; i < stone.count; i++) {
    v.fromBufferAttribute(stone, i);
    const top = THREE.MathUtils.smoothstep(v.y, 0.1, 0.35);
    v.multiplyScalar(0.75 + 0.5 * rough(v.x * 2 + 9, v.z * 2 + v.y, 3));
    v.y = v.y > 0 ? v.y * 0.42 : v.y * 1.5 * (0.7 + 0.6 * noise(v.x * 4, v.z * 4));
    stone.setXYZ(i, v.x, v.y, v.z);
    c.setHex(0x8b7a66).lerp(new THREE.Color(0x7dab45), top);
    shades.push(c.r, c.g, c.b);
  }
  pebble.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  pebble.computeVertexNormals();
  const bits = Array.from({ length: 7 }, (_, i) => {
    const m = put(pebble, sunlit(sun, true)),
      a = [0.9, 1.75, 2.75, 3.6, 4.5, 5.35, 6.05][i],
      r = edge(a) + 16 + 22 * hash(i, 5);
    m.position.set(Math.cos(a) * r, -18 - 34 * hash(i, 6), Math.sin(a) * r);
    m.scale.setScalar(4.5 + 8 * hash(i, 7));
    m.rotation.y = i * 2;
    return { m, y: m.position.y, k: i * 1.7 };
  });
  const cotton = puff();
  garbage.push(cotton);
  const drifting = Array.from({ length: 9 }, (_, i) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cotton,
        transparent: true,
        depthWrite: false,
        opacity: i < 3 ? 0.9 : 0.8,
        fog: false,
        toneMapped: false,
      }),
    );
    const wide = 0.62 + 0.5 * hash(i, 11);
    sprite.scale.set(wide * (i % 2 ? 1 : -1), wide * 0.5, 1);
    sprite.renderOrder = 3;
    group.add(sprite);
    // A few around the peaks, the others along the edge and below it.
    return {
      sprite,
      a: (i / 9) * Math.PI * 2 + hash(i, 12),
      r: i < 3 ? 1.15 + 0.3 * hash(i, 13) : 2.15 + 0.35 * hash(i, 13),
      y: i < 3 ? 0.62 + 0.14 * i : i % 2 ? 0.3 + 0.2 * hash(i, 14) : -0.35 - 0.25 * hash(i, 14),
      speed: 0.011 + 0.008 * hash(i, 15),
    };
  });

  // ——— Luna, on her round in front of the café.
  const walk = new THREE.CatmullRomCurve3(
      ROUND.map(([x, z]) => new THREE.Vector3(x - MID.x, 0, z - MID.z)),
      true,
    ),
    around = walk.getLength();
  let hello: ReturnType<typeof createLunaAnimation> | null = null,
    greeting = 0,
    known = false;
  let luna: ReturnType<typeof lunaCafeRig> | null = null,
    far = 0,
    rest = 3,
    stride = 0;
  const shade = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x12240c,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      fog: false,
    }),
  );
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
    const figure = new THREE.Group();
    figure.add(luna.root, shade);
    shade.position.y = 0.12;
    luna.root.userData.figure = figure;
    world.add(figure);
  }
  const p = new THREE.Vector3(),
    q = new THREE.Vector3();
  /** Where she is, in the room of the group. */
  const seat = new THREE.Vector3();

  const move = (dt: number, still: boolean, met: number | null) => {
    const t = time.value;
    sun.copy(SUN).transformDirection(world.matrixWorld);
    if (!still) {
      for (const { m, y, k } of bits) {
        m.position.y = y + Math.sin(t * 0.5 + k) * 1.6;
        m.rotation.y += dt * 0.05;
      }
      group.position.y = Math.sin(t * 0.42) * 0.014;
    }
    for (const one of drifting) {
      const a = one.a + (still ? 0 : t * one.speed);
      one.sprite.position.set(Math.cos(a) * one.r, one.y, Math.sin(a) * one.r);
    }
    if (!luna) return;
    if (rest > 0) rest -= dt;
    else if (!still && met === null) {
      far += dt * 2.3;
      if (far >= around) {
        far -= around;
        rest = 7;
      }
    }
    const going = rest <= 0 && !still && met === null;
    stride += ((going ? 1 : 0) - stride) * Math.min(1, dt * 5);
    walk.getPointAt(far / around, p);
    walk.getTangentAt(far / around, q);
    const figure = luna.root.userData.figure as THREE.Object3D,
      // While she stands still she turns to whoever is looking.
      to = going
        ? Math.atan2(q.x, q.z)
        : met === null
          ? -1.07
          : Math.atan2(-Math.cos(0.55 - met), Math.sin(0.55 - met)),
      by = Math.atan2(Math.sin(to - figure.rotation.y), Math.cos(to - figure.rotation.y));
    figure.rotation.y += by * Math.min(1, dt * 4);
    figure.position.set(p.x, height(p.x, p.z) + 0.05, p.z);
    luna.update(t, Math.sin(far * 2.1) * 1.25 * stride, 'idle', still);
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
  return {
    group,
    move,
    /** Luna, as seen from the middle of the island. */
    seat,
    dispose() {
      for (const one of garbage) one.dispose();
    },
  };
}
