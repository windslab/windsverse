import * as THREE from 'three';
import { floatingIsland } from './floating-island';

// The Windstopia room: small round hills under a painted sky, and the island of the game floating
// above them. Its light is painted too, so the lamps of the gallery have nothing to do in here.

/** Half the room, and where its middle lies behind the door. */
const HALF = 5.55,
  HIGH = 6.4;
export const HILLS = -5.6;
/** The wall with the door, behind the thickness of the hall's own wall. */
const FRONT = -0.36;
/** The island's sea level, and how far away one walks around it. */
export const AFLOAT = 1.42;
export const STEPS = 4.4;
const SUN = new THREE.Vector3(-0.56, 0.62, 0.44).normalize();

/** Round hills: where they stand, how wide and how high they are. */
const ROUNDS = [
  [-4.5, -8.9, 2.5, 1.35],
  [-1.6, -10.4, 2.3, 1.15],
  [2.0, -10.2, 2.7, 1.5],
  [4.9, -8.2, 2.3, 1.15],
  [5.0, -5.0, 1.9, 0.85],
  [4.6, -2.1, 2.1, 1.0],
  [-5.1, -5.6, 1.9, 0.95],
  [-4.4, -2.3, 2.0, 0.9],
  [-1.9, -6.9, 1.5, 0.42],
  [1.7, -4.6, 1.5, 0.36],
  [2.4, -7.3, 1.3, 0.4],
  [-2.4, -4.1, 1.4, 0.34],
];
/** How high the meadow stands: smooth domes, melted together. */
export function hill(x: number, z: number) {
  let sum = 0;
  for (const [a, b, r, h] of ROUNDS) {
    const d = Math.min(1, ((x - a) ** 2 + (z - b) ** 2) / (r * r)),
      y = h * (1 - d) ** 1.5 * (1 + 0.5 * d);
    sum += y ** 3;
  }
  const y = Math.cbrt(sum) + 0.05 + 0.025 * Math.sin(x * 1.3 + 1) * Math.cos(z * 1.1);
  // Level with the hall in the doorway.
  const near = THREE.MathUtils.smoothstep(-z, 0.1, 1.5);
  return THREE.MathUtils.lerp(0.012, y, near * near);
}

function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function meadow(coarse: boolean, onReady: (group: THREE.Object3D) => Promise<unknown>) {
  const group = new THREE.Group(),
    time = { value: 0 },
    sun = SUN.clone();
  const put = (g: THREE.BufferGeometry, m: THREE.Material, y = 0) => {
    const one = new THREE.Mesh(g, m);
    one.position.y = y;
    group.add(one);
    return one;
  };

  // ——— The sky: coloured by direction, so the corners of the room do not show.
  const sky = new THREE.TextureLoader().load('/gallery/windstopia/sky.webp?v=1');
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.wrapS = THREE.RepeatWrapping;
  sky.generateMipmaps = false;
  sky.minFilter = THREE.LinearFilter;
  const air = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { sky: { value: sky }, time },
    vertexShader: `varying vec3 vAt; void main(){ vAt = (modelMatrix * vec4(position, 1.)).xyz - (modelMatrix * vec4(0., 1.1, ${HILLS.toFixed(2)}, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform sampler2D sky; uniform float time; varying vec3 vAt;
      void main(){
        vec3 d = normalize(vAt);
        vec2 at = vec2(atan(d.z, d.x) / 6.2831853 + time * .0004, .5 + asin(d.y) / 3.14159265);
        gl_FragColor = vec4(texture2D(sky, at).rgb, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const box: THREE.BufferGeometry[] = [
    new THREE.PlaneGeometry(HALF * 2, HIGH).translate(0, HIGH / 2, HILLS - HALF),
    new THREE.PlaneGeometry(HALF * 2, HIGH).rotateY(Math.PI / 2).translate(-HALF, HIGH / 2, HILLS),
    new THREE.PlaneGeometry(HALF * 2, HIGH).rotateY(Math.PI / 2).translate(HALF, HIGH / 2, HILLS),
    new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(Math.PI / 2).translate(0, HIGH, HILLS),
  ];
  const front = new THREE.Shape()
    .moveTo(-HALF, 0)
    .lineTo(-1.2, 0)
    .lineTo(-1.2, 2.72)
    .lineTo(1.2, 2.72)
    .lineTo(1.2, 0)
    .lineTo(HALF, 0)
    .lineTo(HALF, HIGH)
    .lineTo(-HALF, HIGH);
  box.push(new THREE.ShapeGeometry(front).translate(0, 0, FRONT));
  for (const g of box) put(g, air);

  // ——— The hills.
  const shine = new THREE.Vector3(),
    colour = new THREE.Color(),
    tone = new THREE.Color(),
    warm = new THREE.Color(0x9ccb45),
    lush = new THREE.Color(0x4f9a2e),
    cool = new THREE.Color(0x2c6a2b);
  /** The colour of the grass at a place, in the sun and in the shadow of the island. */
  const lawn = (x: number, z: number, y: number) => {
    const e = 0.05;
    shine.set(hill(x - e, z) - hill(x + e, z), 2 * e, hill(x, z - e) - hill(x, z + e)).normalize();
    const facing = Math.max(0, shine.dot(sun)) / sun.y,
      down = (AFLOAT - 0.4 - y) / sun.y,
      sx = x + sun.x * down,
      sz = z - HILLS + sun.z * down,
      covered = 1 - THREE.MathUtils.smoothstep(Math.hypot(sx, sz), 1.3, 2.5),
      patch = 0.5 + 0.5 * Math.sin(x * 1.9 + Math.sin(z * 1.4) * 1.3) * Math.cos(z * 1.7 + x * 0.4);
    colour.copy(cool).lerp(lush, THREE.MathUtils.clamp(facing * 1.05, 0, 1));
    colour.lerp(
      warm,
      THREE.MathUtils.clamp((facing - 0.72) * 1.5, 0, 0.85) * (0.65 + 0.35 * patch),
    );
    return colour.lerp(tone.copy(cool).multiplyScalar(0.8), covered * 0.62);
  };
  const N = coarse ? 90 : 150,
    g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N, N).rotateX(-Math.PI / 2),
    at = g.attributes.position,
    tint = new Float32Array(at.count * 3);
  g.translate(0, 0, HILLS);
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i),
      z = at.getZ(i),
      y = hill(x, z);
    at.setY(i, y);
    lawn(x, z, y);
    tint.set([colour.r, colour.g, colour.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  put(
    g,
    new THREE.ShaderMaterial({
      vertexColors: true,
      vertexShader: `varying vec3 vTint; varying vec2 vAt; void main(){ vTint = color.rgb; vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 vTint; varying vec2 vAt;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
        void main(){
          float n = noise(vAt * vec2(70., 48.)) * .5 + noise(vAt * 24.) * .3 + noise(vAt * 5.) * .2;
          gl_FragColor = vec4(vTint * (.62 + .62 * n), 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );

  // ——— Grass, stirred by the wind.
  const rnd = random(11),
    blades: number[] = [],
    tips: number[] = [];
  for (let i = 0; i < (coarse ? 6 : 8); i++) {
    const a = rnd() * 7,
      r = 0.05 * Math.sqrt(rnd()),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      turn = rnd() * 7,
      w = 0.0042 + rnd() * 0.0022,
      h = 0.055 + rnd() * 0.05,
      lean = 0.03 * rnd();
    blades.push(
      x - Math.cos(turn) * w,
      0,
      z - Math.sin(turn) * w,
      x + Math.cos(turn) * w,
      0,
      z + Math.sin(turn) * w,
      x + Math.sin(turn) * lean,
      h,
      z + Math.cos(turn) * lean,
    );
    tips.push(0, 0, 1);
  }
  const tuft = new THREE.InstancedBufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  tuft.setAttribute('tip', new THREE.Float32BufferAttribute(tips, 1));
  const COUNT = coarse ? 11000 : 34000,
    spots = new Float32Array(COUNT * 4),
    hues = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const x = (rnd() * 2 - 1) * HALF,
      z = FRONT - 0.03 - rnd() * (HALF - HILLS + FRONT - 0.05),
      y = hill(x, z);
    spots.set([x, y - 0.004, z, (0.75 + rnd() * 0.6) * (z > -0.8 ? 0.55 : 1)], i * 4);
    lawn(x, z, y);
    const k = 0.88 + rnd() * 0.3;
    hues.set([colour.r * k * 1.05, colour.g * k, colour.b * k * 0.9], i * 3);
  }
  tuft.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 4));
  tuft.setAttribute('hue', new THREE.InstancedBufferAttribute(hues, 3));
  tuft.instanceCount = COUNT;
  const grass = put(
    tuft,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time },
      vertexShader: `attribute float tip; attribute vec4 spot; attribute vec3 hue; uniform float time; varying vec3 vTint;
        void main(){
          float a = fract(sin(dot(spot.xz, vec2(12.9898, 78.233))) * 43758.5) * 6.283;
          vec3 p = position * spot.w;
          p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
          // Gusts that roll over the hills.
          float gust = sin(spot.x * 1.5 + spot.z * .9 - time * 1.5) * .5 + .5;
          float sway = sin(time * 3.1 + a * 3. + spot.x * 6.) * .35 + gust;
          p.xz += tip * spot.w * vec2(.021, .012) * sway;
          vTint = hue * mix(.72, 1.42 + .22 * gust, tip);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + spot.xyz, 1.);
        }`,
      fragmentShader: `varying vec3 vTint; void main(){ gl_FragColor = vec4(vTint, 1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  grass.frustumCulled = false;

  // ——— Daisies and buttercups here and there.
  const petals: number[] = [],
    dyes: number[] = [],
    R = 0.021;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2,
      w = 0.3;
    petals.push(0, 0.002, 0);
    petals.push(Math.cos(a - w) * R, 0.005, Math.sin(a - w) * R);
    petals.push(Math.cos(a + w) * R, 0.005, Math.sin(a + w) * R);
    dyes.push(0, 0, 0);
    // The heart in the middle.
    petals.push(0, 0.007, 0);
    petals.push(Math.cos(a) * R * 0.36, 0.006, Math.sin(a) * R * 0.36);
    petals.push(Math.cos(a + 0.9) * R * 0.36, 0.006, Math.sin(a + 0.9) * R * 0.36);
    dyes.push(1, 1, 1);
  }
  const bloom = new THREE.InstancedBufferGeometry(),
    FLOWERS = coarse ? 260 : 620,
    where = new Float32Array(FLOWERS * 4),
    dye = new Float32Array(FLOWERS * 3);
  bloom.setAttribute('position', new THREE.Float32BufferAttribute(petals, 3));
  bloom.setAttribute('heart', new THREE.Float32BufferAttribute(dyes, 1));
  for (let i = 0, x = 0, z = -3; i < FLOWERS; i++) {
    // In small companies.
    if (i % 9 === 0) {
      x = (rnd() * 2 - 1) * (HALF - 0.5);
      z = -1 - rnd() * 9.6;
    }
    const a = x + (rnd() - 0.5) * 0.9,
      b = z + (rnd() - 0.5) * 0.9;
    where.set([a, hill(a, b) + 0.06 + rnd() * 0.035, b, 0.75 + rnd() * 0.7], i * 4);
    colour.setHex([0xffffff, 0xffffff, 0xffe45c, 0xffc9dc][Math.floor((i % 36) / 9)]);
    dye.set([colour.r, colour.g, colour.b], i * 3);
  }
  bloom.setAttribute('spot', new THREE.InstancedBufferAttribute(where, 4));
  bloom.setAttribute('hue', new THREE.InstancedBufferAttribute(dye, 3));
  bloom.instanceCount = FLOWERS;
  put(
    bloom,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time },
      vertexShader: `attribute float heart; attribute vec4 spot; attribute vec3 hue; uniform float time; varying vec3 vTint;
        void main(){
          vec3 p = position * spot.w; float lean = .35 + .4 * fract(spot.x * 91.7);
          p.yz = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * p.yz;
          float gust = sin(spot.x * 1.5 + spot.z * .9 - time * 1.5) * .5 + .5;
          p.xz += vec2(.016, .009) * gust;
          vTint = mix(hue * .96, vec3(.93, .6, .08), heart);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + spot.xyz, 1.);
        }`,
      fragmentShader: `varying vec3 vTint; void main(){ gl_FragColor = vec4(vTint, 1.);
        #include <colorspace_fragment>
      }`,
    }),
  ).frustumCulled = false;

  // ——— The island, fetched when a guest comes near.
  const base = new THREE.Group();
  base.position.set(0, AFLOAT, HILLS);
  group.add(base);
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 16, 10).scale(1, 0.42, 1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  base.add(hit);
  let isle: Awaited<ReturnType<typeof floatingIsland>> | null = null,
    asked = false,
    gone = false,
    shown = 0;
  const luna = new THREE.Vector3(0.2, AFLOAT + 0.05, HILLS + 1);
  return {
    group,
    hit,
    /** Luna, in the room. */
    luna,
    wake() {
      if (asked) return;
      asked = true;
      floatingIsland(time, coarse)
        .then(async (one) => {
          if (gone) return one.dispose();
          one.group.scale.setScalar(0.001);
          base.add(one.group);
          one.group.updateWorldMatrix(true, true);
          await onReady(one.group).catch(() => {});
          isle = one;
        })
        .catch(() => (asked = false));
    },
    run(dt: number, now: number, still: boolean, met: number | null) {
      time.value = now;
      if (!isle) return;
      if (shown < 1) {
        // It rises from between the hills.
        shown = still ? 1 : Math.min(1, shown + dt / 1.8);
        isle.group.scale.setScalar(0.6 + 0.4 * THREE.MathUtils.smootherstep(shown, 0, 1));
      }
      isle.move(dt, still, met);
      luna.copy(isle.seat).add(base.position);
      luna.y += isle.group.position.y;
    },
    dispose() {
      gone = true;
      isle?.dispose();
      sky.dispose();
    },
  };
}
