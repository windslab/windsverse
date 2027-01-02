// The café's cat. It goes where it likes: over the courtyard, on tables, walls and roofs, and there
// it sits, washes, sleeps, hunts a butterfly or races about. Its feet stand still on the ground
// while it walks; every pose is a set of numbers (`Pose`) that hang on springs, so that one runs into the next.
// It moves by the old rules of drawn animation: it gathers itself before it acts, starts and stops
// slowly, goes in bows, and head, ears and tail come after the body.
// Lengths are metres in the café's own numbers: x to the back, y up, z to the right.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { plainSurface, toonGradient } from '@/lib/toon';
import { loadPaths, type Leg } from './cat-paths';

/** A little larger than life, or one would hardly find it from the street. */
const SIZE = 1.3;
const { lerp, clamp, smoothstep, damp } = THREE.MathUtils;
const RAD = Math.PI / 180;

/** Angles in degrees. Pitch is against the ground, plus is nose down; yaw and roll against the part before. */
const STAND = {
  y: 0.214, z: -0.112, roll: 0, // the hips
  hips: 0, spine1: 0, spine2: 0, neck: 0, head: 6, // pitch
  bend: 0, neckYaw: 0, headYaw: 0, headRoll: 0, hipYaw: 0,
  tail: 38, curl: -7, tailYaw: 0, sway: 9, // how the tail leaves the body, and bends on from bone to bone
  // Feet, left and right, before and behind: aside, height, forward.
  flx: 0.034, fly: 0, flz: 0.1, frx: 0.034, fry: 0, frz: 0.1,
  hlx: 0.042, hly: 0, hlz: -0.14, hrx: 0.042, hry: 0, hrz: -0.14,
  hock: 0, // how far the hind foot lies down, 0 to 1
  paw: 0, // how far the fore paws hang
  eyes: 1, ears: 0,
}; // prettier-ignore
type Pose = typeof STAND;
const KEYS = Object.keys(STAND) as (keyof Pose)[];
const pose = (more: Partial<Pose>): Pose => ({ ...STAND, ...more });

const SIT = pose({
  y: 0.07, z: -0.1, hips: -52, spine1: -46, spine2: -40, neck: -14, head: 4,
  tail: -12, curl: 2, tailYaw: 25, sway: 5,
  flz: 0.062, frz: 0.062, flx: 0.024, frx: 0.024,
  hlx: 0.056, hrx: 0.056, hlz: 0.012, hrz: 0.006, hock: 1,
}); // prettier-ignore
const LIE = pose({
  y: 0.076, z: -0.1, hips: -4, spine1: -3, spine2: -7, neck: -12, head: 4,
  tail: -42, curl: 4, tailYaw: 21, sway: 6,
  flz: 0.185, frz: 0.17, hlx: 0.07, hrx: 0.07, hlz: -0.05, hrz: -0.05, hock: 1,
}); // prettier-ignore
const LOAF = pose({
  ...LIE, y: 0.072, spine2: -4, flz: 0.1, frz: 0.1, flx: 0.022, frx: 0.022, tailYaw: 25, eyes: 0.45, neck: -6, head: 8,
}); // prettier-ignore
const CURL = pose({
  y: 0.066, z: -0.07, roll: 16, hips: 0, spine1: 2, spine2: 6, neck: 24, head: 34, headRoll: 22,
  bend: 44, neckYaw: 42, headYaw: 34, tail: -30, curl: 2, tailYaw: -31, sway: 0.6,
  flx: -0.02, frx: 0.05, flz: 0.04, frz: 0.03, hlx: -0.01, hrx: 0.06, hlz: -0.02, hrz: -0.03, hock: 1, eyes: 0,
}); // prettier-ignore
const STRETCH = pose({
  y: 0.222, z: -0.13, hips: 24, spine1: 30, spine2: 16, neck: -18, head: -12, tail: 78, curl: -13,
  flz: 0.215, frz: 0.205, hlz: -0.17, hrz: -0.16, eyes: 0.1,
}); // prettier-ignore
const LOW = pose({
  y: 0.135, z: -0.11, hips: 6, spine1: 2, spine2: -2, neck: 8, head: -2, tail: 4, curl: -1, sway: 16,
  flz: 0.13, frz: 0.115, hlz: -0.09, hrz: -0.105, hock: 0.45, ears: 0.25,
}); // prettier-ignore
const REAR = pose({
  ...SIT, y: 0.1, hips: -66, spine1: -62, spine2: -56, neck: -26, head: -14, tail: 2, tailYaw: 8, sway: 14,
  fly: 0.17, flz: 0.1, fry: 0.14, frz: 0.1, paw: 0.5,
}); // prettier-ignore
/** In the air: thrown off the ground, gathered, and reaching for the ground. */
const LAUNCH = pose({
  y: 0.235, hips: -6, spine1: -4, spine2: -4, neck: -6, head: 4, fly: 0.07, fry: 0.085, flz: 0.17, frz: 0.19,
  hlz: -0.3, hrz: -0.29, hly: -0.035, hry: -0.03, tail: 6, curl: 3, ears: 0.3, paw: 0.5,
}); // prettier-ignore
const GATHER = pose({
  y: 0.215, hips: 4, spine1: 0, spine2: -2, fly: 0.07, fry: 0.06, flz: 0.14, frz: 0.16, hly: 0.07, hry: 0.06,
  hlz: -0.05, hrz: -0.07, tail: 22, curl: 4, ears: 0.3, paw: 0.4,
}); // prettier-ignore
const REACH = pose({
  y: 0.225, hips: 2, spine1: 2, spine2: 4, flz: 0.155, frz: 0.14, fly: -0.005, fry: 0, hlz: -0.12, hrz: -0.13,
  hly: 0.07, hry: 0.075, tail: 40, curl: 2, ears: 0.2,
}); // prettier-ignore

const mix = (to: Pose, a: Pose, b: Pose, k: number) => {
  for (const key of KEYS) to[key] = lerp(a[key], b[key], k);
  return to;
};

/** Orange with darker bands, white on chest, belly, muzzle and feet: painted by where it is on the cat. */
function furMaterial() {
  const fur = plainSurface(new THREE.MeshToonMaterial({ gradientMap: toonGradient() }));
  fur.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vOut;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAt = position;\nvOut = normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vAt;
        varying vec3 vOut;
        float catHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float catNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(catHash(i), catHash(i + vec3(1, 0, 0)), f.x), mix(catHash(i + vec3(0, 1, 0)), catHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(catHash(i + vec3(0, 0, 1)), catHash(i + vec3(1, 0, 1)), f.x), mix(catHash(i + vec3(0, 1, 1)), catHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 p = vAt;
          float side = abs(p.x), hair = catNoise(p * vec3(420.0, 420.0, 90.0)), soft = catNoise(p * 38.0);
          float ragged = (catNoise(p * vec3(190.0, 190.0, 60.0)) - 0.5) * 0.012 + (soft - 0.5) * 0.012;
          float head = smoothstep(0.136, 0.15, p.z + (p.y - 0.25) * 0.5) * step(0.235, p.y);
          float tail = step(p.z, -0.178) * step(0.2, p.y), leg = (1.0 - smoothstep(0.13, 0.16, p.y)) * (1.0 - tail);
          // The bands: round the trunk, round legs and tail, and the marks on brow and cheeks.
          float band = 0.0;
          float along = p.z * 118.0 + sin(p.y * 46.0) * 1.1 + (soft - 0.5) * 2.4;
          float trunk = smoothstep(0.2, 0.62, sin(along)) * smoothstep(0.165, 0.2, p.y + ragged);
          float ridge = (1.0 - smoothstep(0.008, 0.015, side + ragged * 0.7)) * step(0.2, p.y);
          band = max(trunk * 0.9, ridge) * (1.0 - tail) * (1.0 - head) * (1.0 - leg);
          band = max(band, leg * smoothstep(0.25, 0.65, sin(p.y * 205.0 + soft * 2.5)) * 0.8);
          band = max(band, tail * smoothstep(0.0, 0.45, sin(p.z * 128.0 + 1.0 + (soft - 0.5))) * 0.95);
          if (head > 0.5) {
            float brow = smoothstep(0.332, 0.345, p.y) * step(0.17, p.z);
            float lines = max(1.0 - smoothstep(0.0022, 0.0045, side), 1.0 - smoothstep(0.0022, 0.0045, abs(side - 0.0135 - (p.y - 0.335) * 0.25)));
            float cheek = smoothstep(0.045, 0.05, side) * step(p.y, 0.325) * smoothstep(0.35, 0.7, sin(p.y * 330.0 + side * 90.0));
            float crown = step(p.z, 0.176) * smoothstep(0.25, 0.65, sin(side * 300.0 + 1.6)) * step(0.3, p.y);
            band = max(max(brow * lines, cheek), crown * 0.8);
          }
          float under = 1.0 - smoothstep(0.158, 0.17, p.y + ragged * 1.6 - max(0.0, p.z - 0.04) * 0.55);
          float white = under * (1.0 - leg) * step(-0.15, p.z) * (1.0 - tail);
          white = max(white, step(p.y + ragged, 0.25) * step(0.098, p.z) * smoothstep(0.1, 0.5, vOut.z) * step(0.15, p.y)); // the bib
          white = max(white, 1.0 - smoothstep(0.044, 0.05, p.y + ragged * 1.5)); // socks
          white = max(white, tail * (1.0 - smoothstep(-0.434, -0.426, p.z + ragged)));
          float muzzle = length((p - vec3(0.0, 0.288, 0.252)) * vec3(0.82, 1.0, 0.8));
          white = max(white, head * (1.0 - smoothstep(0.03, 0.034, muzzle + ragged * 0.6)));
          white = max(white, head * step(0.226, p.z) * (1.0 - smoothstep(0.0035, 0.007, side - max(0.0, 0.335 - p.y) * 0.1 + ragged * 0.3)) * step(p.y, 0.345)); // the blaze
          float inEar = head * smoothstep(0.342, 0.352, p.y) * smoothstep(0.35, 0.75, vOut.z) * smoothstep(0.028, 0.034, side) * (1.0 - smoothstep(0.383, 0.392, p.y));
          vec3 orange = mix(vec3(0.80, 0.335, 0.085), vec3(0.89, 0.46, 0.16), smoothstep(0.24, 0.14, p.y) * 0.8 + (soft - 0.5) * 0.5);
          vec3 c = mix(orange, vec3(0.50, 0.145, 0.028), band);
          c = mix(c, vec3(0.93, 0.88, 0.79), white);
          c = mix(c, vec3(0.86, 0.47, 0.40), inEar * 0.85);
          diffuseColor.rgb = c * (0.9 + 0.17 * hair);
        }`,
      );
  };
  fur.customProgramCacheKey = () => 'situs-cat';
  return fur;
}

type Act =
  | { do: 'hold'; pose: Pose; for: number; with?: 'wash' | 'look' | 'bat' | 'breathe' | 'wiggle' | 'watch' | 'strain'; ease?: number }
  | { do: 'go'; legs: Leg[]; fast: boolean }
  | { do: 'pounce'; to: THREE.Vector3 }
  | { do: 'butterfly'; on: boolean }; // prettier-ignore

export type Cat = Awaited<ReturnType<typeof createCat>>;

export async function createCat(parent: THREE.Object3D, still: boolean) {
  const [gltf, paths] = await Promise.all([
    new GLTFLoader().loadAsync('/situs/kucing.glb?v=1'),
    loadPaths('/situs/jalur.bin?v=1'),
  ]);
  const body = new THREE.Group();
  body.add(gltf.scene);
  body.scale.setScalar(SIZE);
  parent.add(body);
  const bones: Record<string, THREE.Object3D> = {};
  gltf.scene.traverse((node) => {
    const mesh = node as THREE.SkinnedMesh;
    if (mesh.isMesh) {
      (mesh.material as THREE.Material).dispose();
      mesh.material =
        mesh.name === 'bulu'
          ? furMaterial()
          : plainSurface(
              new THREE.MeshToonMaterial({ gradientMap: toonGradient(), vertexColors: true }),
            );
      mesh.frustumCulled = false;
      mesh.receiveShadow = mesh.name === 'bulu';
      mesh.raycast = () => {};
    } else if (node.name) {
      bones[node.name] = node;
    }
  });

  // Its own soft shade on the ground: the shadows of the café are drawn only when the hour changes.
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      uniforms: { dark: { value: 0.5 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float dark; void main(){ float d = length(vUv - 0.5) * 2.0; float a = dark * (1.0 - smoothstep(0.15, 1.0, d)); if (a < 0.01) discard; gl_FragColor = vec4(0.03, 0.022, 0.02, a); }`,
    }),
  );
  shade.geometry.rotateX(-Math.PI / 2);
  shade.raycast = () => {};
  shade.renderOrder = 1;
  parent.add(shade);

  const fly = butterfly();
  parent.add(fly.group);

  // ---- springs: nothing starts or stops at once, and light parts come after heavy ones ----
  const now = { ...STAND }, // where the body is,
    pace = Object.fromEntries(KEYS.map((key) => [key, 0])) as Pose, // how fast it changes,
    goal = { ...STAND }, // and where it wants to be
    shown = { ...STAND },
    from = { ...STAND };
  /** How quick (swings a second) and how firm each part is: the spine leads, head and ears swing after. */
  const GIVE: Partial<Record<keyof Pose, [number, number]>> = {
    y: [3.6, 0.72], z: [3.4, 0.8], roll: [3, 0.75], hips: [3.8, 0.8], spine1: [3.5, 0.78], spine2: [3.3, 0.75],
    bend: [2.8, 0.8], hipYaw: [4.5, 0.7], neck: [3.1, 0.72], head: [3.6, 0.72], neckYaw: [2.9, 0.85], headYaw: [3.3, 0.8],
    headRoll: [2.4, 0.65], ears: [5, 0.45], eyes: [5, 1], hock: [3, 1], paw: [5, 1],
  }; // prettier-ignore
  const FEET: [keyof Pose, keyof Pose, keyof Pose, number][] = [
    ['flx', 'fly', 'flz', 1],
    ['frx', 'fry', 'frz', -1],
    ['hlx', 'hly', 'hlz', 1],
    ['hrx', 'hry', 'hrz', -1],
  ];
  const follow = (dt: number, quick = 1) => {
    for (let n = 0; n < 2; n++)
      for (const key of KEYS) {
        const [f, firm] = GIVE[key] ?? [3, 1],
          w = Math.PI * 2 * f * quick;
        pace[key] += (w * w * (goal[key] - now[key]) - 2 * firm * w * pace[key]) * (dt / 2);
        now[key] += pace[key] * (dt / 2);
      }
    now.y = Math.max(now.y, 0.055);
  };
  /** Slow in, slow out, with a small move the other way first. */
  const anticipate = (k: number, back: number) => {
    const u = clamp(k, 0, 1);
    return (
      THREE.MathUtils.smootherstep(u, 0, 1) -
      (u < 0.4 ? back * Math.sin((u / 0.4) * Math.PI) ** 2 : 0)
    );
  };
  /** When each part sets off while one pose turns into the next, in shares of the time it takes. */
  const LATE: Partial<Record<keyof Pose, number>> = {
    eyes: 0, ears: 0, head: 0, headYaw: 0, headRoll: 0.02, neck: 0.05, neckYaw: 0.03, spine2: 0.1, spine1: 0.15,
    bend: 0.14, hips: 0.2, y: 0.18, z: 0.18, roll: 0.2, hipYaw: 0.2, hock: 0.25, tail: 0.3, curl: 0.34, tailYaw: 0.34, sway: 0.3,
  }; // prettier-ignore

  // ---- where it is and what it does ----
  const home = paths.nearest(new THREE.Vector3(-1.75, 0.68, -2.3)),
    at = paths.point(home);
  let facing = -Math.PI / 2 - 0.5,
    ground = at.y,
    node = home,
    act: Act | undefined,
    since = 0,
    stride = 0,
    wantSpeed = 0,
    speed = 0,
    turnRate = 0,
    slope = 0,
    clock = 0,
    blink = 2,
    earTwitch = 3,
    flick = 2,
    wantGaze = 0,
    nod = 0,
    nextGaze = 0,
    airborne = 0,
    stretch = 0,
    stretchPace = 0,
    gaitNow = { walk: 0, trot: 0, run: 0, long: 0.19, stays: 0.64, high: 0.03 };
  const plan: Act[] = [];
  const chance = (k: number) => Math.random() < k,
    between = (a: number, b: number) => a + Math.random() * (b - a);

  const goTo = (to: number, fast: boolean) => {
    const legs = paths.route(node, to);
    if (!legs) return false;
    plan.push({ do: 'go', legs, fast });
    node = to;
    return true;
  };
  const wander = (fast = false, near?: number) => {
    for (let k = 0; k < 8; k++)
      if (goTo(paths.somewhere(near ? node : undefined, near), fast)) return;
  };
  const nap = () => {
    if (chance(0.5)) plan.push({ do: 'hold', pose: SIT, for: between(4, 7), with: 'wash' });
    plan.push({ do: 'hold', pose: LIE, for: between(2, 4), with: 'look', ease: 1.3 });
    plan.push({ do: 'hold', pose: CURL, for: between(16, 32), with: 'breathe', ease: 2.2 });
    plan.push({ do: 'hold', pose: LIE, for: 1.8, with: 'look', ease: 1.5 });
    plan.push({ do: 'hold', pose: STRETCH, for: 1.9, with: 'strain', ease: 1.3 });
  };
  const play = () => {
    plan.push({ do: 'butterfly', on: true });
    plan.push({ do: 'hold', pose: SIT, for: 2.6, with: 'watch' });
    for (let k = 0; k < 2 + Math.floor(Math.random() * 2); k++) {
      const spot = paths.ahead(node);
      if (spot < 0) break;
      plan.push({ do: 'hold', pose: LOW, for: between(1.5, 2.1), with: 'wiggle', ease: 0.7 });
      plan.push({ do: 'pounce', to: paths.point(spot) });
      node = spot;
      plan.push({ do: 'hold', pose: LOW, for: 0.35, with: 'watch', ease: 0.35 });
      if (chance(0.65)) plan.push({ do: 'hold', pose: REAR, for: 2.6, with: 'bat', ease: 0.7 });
    }
    plan.push({ do: 'butterfly', on: false });
    plan.push({ do: 'hold', pose: SIT, for: 3, with: 'look' });
  };
  const decide = () => {
    const mood = Math.random();
    if (mood < 0.14) {
      // For no reason at all it races from one end to the other.
      for (let k = 0; k < 3; k++) wander(true, 4);
      plan.push({ do: 'hold', pose: SIT, for: 3, with: 'look' });
      return;
    }
    if (mood < 0.24 && goTo(paths.nearest(new THREE.Vector3(-3.5, 0, -3.3)), false)) {
      plan.push({ do: 'hold', pose: LIE, for: between(7, 12), with: 'watch', ease: 1.3 }); // the fish
      return;
    }
    wander(chance(0.2), chance(0.5) ? 4.5 : undefined);
    const roomy = paths.room(node) > 2,
      next = Math.random();
    if (next < 0.2 && roomy) nap();
    else if (next < 0.62 && roomy && paths.ahead(node) >= 0) play();
    else if (next < 0.78) plan.push({ do: 'hold', pose: SIT, for: between(6, 10), with: 'wash' });
    else if (next < 0.88)
      plan.push({ do: 'hold', pose: LOAF, for: between(7, 13), with: 'breathe', ease: 1.4 });
    else plan.push({ do: 'hold', pose: SIT, for: between(3, 7), with: 'look' });
    if (chance(0.25)) plan.push({ do: 'hold', pose: STRETCH, for: 1.8, with: 'strain', ease: 1.2 });
  };

  // ---- feet: each one stays where it was put down until it is lifted ----
  type Foot = {
    /** Where it is in the café, and in the cat's own space. */
    w: THREE.Vector3;
    l: THREE.Vector3;
    was: THREE.Vector3;
    v: THREE.Vector3;
    from: THREE.Vector3;
    to: THREE.Vector3;
    next: THREE.Vector3;
    /** How far on its way, or -1 when it stands. */
    u: number;
    time: number;
    high: number;
    free: boolean;
    /** How far the paw hangs, rolls off and reaches up: these change softly too. */
    hang: number;
    roll: number;
    tip: number;
  };
  const vec = () => new THREE.Vector3(),
    feet: Foot[] = FEET.map(() => ({ w: vec(), l: vec(), was: vec(), v: vec(), from: vec(), to: vec(), next: vec(), u: -1, time: 0.2, high: 0.02, free: false, hang: 0, roll: 0, tip: 0 })), // prettier-ignore
    spot = vec(),
    heading = vec();
  const wish = (i: number, pose: Pose, to: THREE.Vector3) => {
    const [x, y, z, sign] = FEET[i];
    return to.set(pose[x] * sign, pose[y], pose[z]);
  };
  const place = () => {
    body.position.set(at.x, airborne ? at.y : ground, at.z);
    body.rotation.set(-slope * 0.85, facing, 0, 'YXZ');
    body.scale.set(SIZE * (1 - stretch * 0.4), SIZE * (1 - stretch * 0.6), SIZE * (1 + stretch));
    body.updateMatrix();
  };
  const toLocal = new THREE.Matrix4();
  const onGround = (p: THREE.Vector3) => {
    p.y = paths.under(p.x, p.z, p.y) ?? p.y;
    return p;
  };
  const lift = (foot: Foot, time: number, high: number) => {
    foot.from.copy(foot.w);
    foot.u = 0;
    foot.time = time;
    foot.high = high;
    foot.free = false;
  };
  /** A new goal for a foot on its way is taken on softly. */
  const aimFoot = (foot: Foot, dt: number) =>
    foot.to.lerp(onGround(foot.next), foot.u <= 0 ? 1 : 1 - Math.exp(-dt * 20));
  /** On its way: off quickly, over in a bow, and set down softly. */
  const swing = (foot: Foot) => {
    const k = smoothstep(foot.u, 0.02, 0.98);
    foot.w.lerpVectors(foot.from, foot.to, k);
    foot.w.y += Math.pow(Math.sin(Math.PI * Math.pow(foot.u, 0.85)), 1.5) * foot.high * SIZE;
  };
  /** When each foot comes down in the round of a step: fore left, fore right, hind left, hind right. */
  const LATEST = [
    [0.25, 0.75, 0, 0.5],
    [0.5, 1, 0, 0.5],
    [0.45, 0.6, 0, 0.12],
  ];
  const walkFeet = (dt: number, rate: number) => {
    const { trot, run, long, stays, high } = gaitNow;
    heading.set(Math.sin(facing), 0, Math.cos(facing));
    feet.forEach((foot, i) => {
      const late = lerp(lerp(LATEST[0][i], LATEST[1][i], trot), LATEST[2][i], run),
        phase = stride - late,
        k = phase - Math.floor(phase),
        away = k >= stays,
        // Where the cat will be when this foot comes down.
        u = away ? (k - stays) / (1 - stays) : 1,
        takes = (1 - stays) / Math.max(rate, 0.7);
      if (foot.free) lift(foot, 0.2, 0.01);
      const behind = wish(i, goal, spot).z - foot.l.z > long * 0.5 + 0.06;
      if (foot.u < 0 && (away ? u < 0.55 : behind)) {
        lift(foot, 0, high);
      }
      if (foot.u < 0) return;
      const rest = (1 - foot.u) * takes,
        turn = facing + turnRate * rest;
      wish(i, goal, spot).multiplyScalar(SIZE);
      spot.z += (long * 0.5 - 0.008) * SIZE * Math.min(1, speed / 0.25);
      foot.next
        .set(Math.cos(turn) * spot.x + Math.sin(turn) * spot.z, 0, Math.cos(turn) * spot.z - Math.sin(turn) * spot.x)
        .add(body.position)
        .addScaledVector(heading, speed * rest); // prettier-ignore
      foot.next.y = ground + Math.tan(slope) * spot.z;
      aimFoot(foot, dt);
      foot.u += dt / (foot.time || takes);
      if (foot.u >= 1) {
        foot.w.copy(foot.to);
        foot.u = -1;
      } else swing(foot);
    });
  };
  /** On the spot: a foot that is not where the pose wants it takes a step there, one after the other. */
  const settleFeet = (dt: number, pose: Pose, wait: number) => {
    let busy = feet.filter((foot) => foot.u >= 0).length;
    for (const i of [2, 1, 3, 0]) {
      const foot = feet[i];
      wish(i, pose, spot);
      if (spot.y > 0.012) continue;
      onGround(foot.next.copy(spot).applyMatrix4(body.matrix));
      const far = foot.w.distanceTo(foot.next) / SIZE;
      if (foot.free) {
        lift(foot, 0.2, 0.004);
        busy++;
      } else if (foot.u < 0 && far > 0.014 && busy < 2 && since > wait) {
        lift(foot, 0.17 + Math.min(0.16, far), 0.008 + Math.min(0.03, far * 0.24));
        busy++;
      }
      if (foot.u < 0) continue;
      aimFoot(foot, dt);
      foot.u += dt / Math.max(foot.time, 0.12);
      if (foot.u >= 1) {
        foot.w.copy(foot.to);
        foot.u = -1;
      } else swing(foot);
    }
  };
  /** In the air, or a paw that is held up: it swings after the body. */
  const freeFoot = (foot: Foot, i: number, pose: Pose, dt: number, f: number) => {
    if (!foot.free) {
      // It leaves with the speed it has, seen from the body.
      foot.free = true;
      foot.u = -1;
      foot.l.copy(foot.w).applyMatrix4(toLocal);
      foot.v.subVectors(foot.l, foot.was).divideScalar(dt).clampLength(0, 2.5);
    }
    wish(i, pose, spot);
    const w = Math.PI * 2 * f;
    for (let n = 0; n < 2; n++) {
      foot.v
        .addScaledVector(spot.clone().sub(foot.l), w * w * (dt / 2))
        .multiplyScalar(Math.exp(-1.5 * w * (dt / 2)));
      foot.l.addScaledVector(foot.v, dt / 2);
    }
    foot.w.copy(foot.l).applyMatrix4(body.matrix);
  };

  // ---- from the pose to the bones ----
  const one = vec(),
    two = vec(),
    hip = vec(),
    turnQ = new THREE.Quaternion(),
    X = new THREE.Vector3(1, 0, 0),
    frames: Record<string, { p: THREE.Vector3; q: THREE.Quaternion }> = {},
    own: Record<string, THREE.Vector3> = {};
  for (const name in bones) {
    frames[name] = { p: vec(), q: new THREE.Quaternion() };
    own[name] = bones[name].position.clone();
  }
  const parentOf = (name: string) => bones[name].parent!.name;
  /** Turns a bone and works out where it is, in the cat's own space. */
  const set = (name: string, x: number, y = 0, z = 0) => {
    const bone = bones[name],
      before = frames[parentOf(name)];
    bone.rotation.set(x * RAD, y * RAD, z * RAD, 'YXZ');
    if (before) {
      frames[name].p.copy(bone.position).applyQuaternion(before.q).add(before.p);
      frames[name].q.copy(before.q).multiply(bone.quaternion);
    } else {
      frames[name].p.copy(bone.position);
      frames[name].q.copy(bone.quaternion);
    }
  };
  /** Turns a bone so that the next one points along `way` (in the cat's space). */
  const point = (name: string, next: string, way: THREE.Vector3) => {
    const before = frames[parentOf(name)],
      bone = bones[name];
    frames[name].p.copy(bone.position).applyQuaternion(before.q).add(before.p);
    one.copy(way).normalize().applyQuaternion(turnQ.copy(before.q).invert());
    if (next === name) two.set(0, 0, -1);
    else two.copy(own[next]).normalize();
    // Forwards and back first, like a hinge, and only the rest to the side: so no bone ever twists over.
    turnQ.setFromAxisAngle(X, Math.atan2(one.z, one.y) - Math.atan2(two.z, two.y));
    two.applyQuaternion(turnQ);
    bone.quaternion.setFromUnitVectors(two, one).multiply(turnQ);
    frames[name].q.copy(before.q).multiply(bone.quaternion);
  };
  const bendTo = vec(),
    knee = vec(),
    way = vec(),
    aim = vec();
  /** Two bones reach for `aim`; the joint between them gives way towards `side`. */
  const reach = (upper: string, lower: string, end: string, side: number) => {
    const before = frames[parentOf(upper)];
    hip.copy(bones[upper].position).applyQuaternion(before.q).add(before.p);
    const a = own[lower].length(),
      b = own[end].length();
    way.subVectors(aim, hip);
    // Folded up close the joint still knows which way it points.
    const close = Math.exp(-way.length() / 0.022) * 0.05;
    way.y -= close * 0.3;
    way.z += close;
    // Near its full length a leg straightens softly instead of snapping.
    const whole = a + b,
      raw = way.length(),
      soft = whole * 0.9,
      d = Math.max(raw > soft ? soft + (whole - soft) * (1 - Math.exp(-(raw - soft) / (whole - soft))) : raw, Math.abs(a - b) + 0.004); // prettier-ignore
    way.normalize();
    aim.copy(hip).addScaledVector(way, d);
    const k = (a * a - b * b + d * d) / (2 * d),
      out = Math.sqrt(Math.max(0, a * a - k * k));
    bendTo.crossVectors(X, way).multiplyScalar(-side).normalize();
    knee.copy(hip).addScaledVector(way, k).addScaledVector(bendTo, out);
    point(upper, lower, two.subVectors(knee, hip).clone());
    point(lower, end, two.subVectors(aim, knee).clone());
  };
  const level = (name: string, pitch: number) => {
    const before = frames[parentOf(name)];
    turnQ.copy(before.q).invert();
    bones[name].quaternion.setFromAxisAngle(X, pitch * RAD).premultiply(turnQ);
    frames[name].p.copy(bones[name].position).applyQuaternion(before.q).add(before.p);
    frames[name].q.copy(before.q).multiply(bones[name].quaternion);
  };
  /** The tail: every bone follows the one before it, a little later and a little looser. */
  const tail = Array.from({ length: 7 }, () => ({ up: 30, upPace: 0, side: 0, sidePace: 0 }));
  const swingTail = (p: Pose, dt: number, turned: number, jolt: number) => {
    let up = p.tail,
      side = 0;
    const mood = 0.65 + 0.35 * Math.sin(clock * 0.37) * Math.sin(clock * 0.23 + 1);
    tail.forEach((bone, k) => {
      if (k) up += p.curl;
      side +=
        (k ? p.tailYaw : p.tailYaw * 0.5) +
        Math.sin(clock * 1.55 - k * 0.7) * p.sway * mood * (0.25 + k * 0.17);
      bone.side -= turned * (0.35 + k * 0.08);
      bone.upPace -= jolt * 34 * (k + 1);
      const w = Math.PI * 2 * (3.1 - k * 0.27);
      for (let n = 0; n < 2; n++) {
        bone.upPace += (w * w * (up - bone.up) - 1.05 * w * bone.upPace) * (dt / 2);
        bone.sidePace += (w * w * (side - bone.side) - 1.05 * w * bone.sidePace) * (dt / 2);
        bone.up += bone.upPace * (dt / 2);
        bone.side += bone.sidePace * (dt / 2);
      }
    });
  };
  /** Flesh gives a little: no joint of a leg jumps from one moment to the next. */
  const joints = Object.keys(bones)
    .filter((name) => /^(arm|fore|paw|thigh|shin|foot|toe)/.test(name))
    .map((name) => ({ bone: bones[name], soft: new THREE.Quaternion(), set: false }));
  const apply = (p: Pose, dt: number) => {
    bones.hips.position.set(0, p.y, p.z);
    set('hips', p.hips, p.hipYaw, p.roll);
    set('spine1', p.spine1 - p.hips, p.bend);
    set('spine2', p.spine2 - p.spine1, p.bend, -p.roll * 1.5);
    set('neck', p.neck - p.spine2, p.neckYaw);
    // A head turns in a bow: it dips on the way and leans into the turn.
    const quick = pace.headYaw + pace.neckYaw;
    set(
      'head',
      p.head - p.neck + Math.min(7, Math.abs(quick) * 0.028),
      p.headYaw,
      p.headRoll + clamp(quick * 0.025, -7, 7),
    );
    const twitch = earTwitch < 0.2 ? Math.sin((earTwitch / 0.2) * Math.PI) * 24 : 0,
      late = clamp(pace.head * 0.05, -9, 9);
    set(
      'earL',
      -p.ears * 50 + late,
      p.ears * 30 + twitch - clamp(quick * 0.03, -8, 8),
      -p.ears * 30,
    );
    set('earR', -p.ears * 50 + late, -p.ears * 30 - clamp(quick * 0.03, -8, 8), p.ears * 30);
    const shut = blink < 0.2 ? 1 - Math.abs(blink / 0.1 - 1) : 0;
    bones.eyeL.scale.y = bones.eyeR.scale.y = Math.max(0.07, clamp(p.eyes, 0, 1.08) * (1 - shut));
    tail.forEach((bone, k) => {
      const name = 'tail' + k,
        base = frames[parentOf(name)],
        low = hip.copy(bones[name].position).applyQuaternion(base.q).add(base.p).y,
        floor = airborne ? -1 : clamp((0.018 - low) / 0.042, -1, 0.8),
        rise = Math.max(Math.sin(bone.up * RAD), floor),
        flat = Math.sqrt(1 - rise * rise) * (Math.cos(bone.up * RAD) < 0 ? -1 : 1);
      point(
        name,
        k < 6 ? 'tail' + (k + 1) : name,
        way.set(-Math.sin(bone.side * RAD) * flat, rise, -Math.cos(bone.side * RAD) * flat),
      );
    });
    (['L', 'R'] as const).forEach((s, i) => {
      // Fore leg: the shoulder blade goes along, the paw rolls off behind and hangs while it is lifted.
      const fore = feet[i],
        ahead = fore.l.z - STAND.flz,
        { hang, roll: rolls, tip } = fore;
      bones['arm' + s].position.copy(own['arm' + s]);
      bones['arm' + s].position.z += clamp(ahead, -0.1, 0.1) * 0.24;
      bones['arm' + s].position.y += Math.abs(clamp(ahead, -0.1, 0.1)) * -0.06;
      aim.copy(fore.l);
      aim.y += 0.03 + rolls * 0.014;
      aim.z += -0.006 + rolls * 0.01;
      reach('arm' + s, 'fore' + s, 'paw' + s, -1);
      level('paw' + s, hang * 58 + rolls * 34 - (5 + 9 * tip) * (1 - hang));
      // Hind leg: the foot stands on its toes or lies flat, and carries the heel.
      const hind = feet[i + 2],
        up = Math.max(0, hind.l.y),
        back = hind.roll,
        lie = lerp(72, 4, p.hock) + clamp(up * 5, 0, 1) * 24 + back * 20;
      aim.copy(hind.l);
      aim.y += 0.02 + Math.sin(lie * RAD) * 0.0595;
      aim.z -= Math.cos(lie * RAD) * 0.0595;
      reach('thigh' + s, 'shin' + s, 'foot' + s, 1);
      const a = frames['shin' + s];
      frames['foot' + s].p
        .copy(bones['foot' + s].position)
        .applyQuaternion(a.q)
        .add(a.p);
      way.copy(hind.l).sub(frames['foot' + s].p);
      way.y += 0.02;
      point('foot' + s, 'toe' + s, way.clone());
      level('toe' + s, hind.hang * 48 + back * 26);
    });
    for (const joint of joints) {
      joint.soft.slerp(joint.bone.quaternion, joint.set ? 1 - Math.exp(-dt * 48) : 1);
      joint.bone.quaternion.copy(joint.soft);
      joint.set = true;
    }
  };

  // ---- walking ----
  let legs: Leg[] = [],
    legIndex = 0,
    done = 0,
    stage = 0,
    wasFast = false;
  const before = vec(),
    then = vec(),
    reaching = [false, false, false, false];
  const turnBy = (to: number) => Math.atan2(Math.sin(to - facing), Math.cos(to - facing));
  /** Turns towards a direction: gathers way, and comes to rest without a jerk. */
  const turnTo = (off: number, most: number, dt: number) => {
    turnRate = damp(turnRate, clamp(off * 5.5, -most, most), 10, dt);
    facing += turnRate * dt;
  };
  /** Walk, trot and gallop, by how fast it goes (metres a second at its own size). Returns steps a second. */
  const gait = (v: number, dt: number) => {
    const trot = smoothstep(v, 0.5, 0.85),
      run = smoothstep(v, 0.95, 1.35),
      walk = smoothstep(v, 0.02, 0.3),
      stays = lerp(lerp(0.64, 0.5, trot), 0.38, run),
      long = lerp(lerp(lerp(0.11, 0.185, walk), 0.215, trot), 0.27, run),
      rate = (v * stays) / long;
    gaitNow = { walk, trot, run, long, stays, high: lerp(lerp(0.024, 0.034, trot), 0.046, run) };
    stride += rate * dt;
    // The carriage; what swings with every step is laid over it in `steps`.
    Object.assign(goal, STAND);
    goal.y = STAND.y - lerp(0.009 * walk, 0.02, run);
    goal.flx -= 0.012 * walk;
    goal.frx -= 0.012 * walk;
    goal.hlx -= 0.012 * walk;
    goal.hrx -= 0.012 * walk; // prettier-ignore
    goal.neck = lerp(5, 12, run) * walk;
    goal.head = 6 - run * 4;
    goal.tail = lerp(50, 12, run);
    goal.curl = lerp(-9, 1, run);
    goal.sway = lerp(9, 4, run);
    goal.ears = run * 0.4;
    return rate;
  };
  /** What swings with the steps: weight goes from side to side, and at a gallop the back bends and stretches. */
  const steps = (to: Pose, much: number) => {
    const { walk, trot, run } = gaitNow,
      w = stride * Math.PI * 2,
      calm = walk * (1 - run) * much,
      wild = run * much;
    to.y +=
      Math.sin(w * 2 - 0.5) * lerp(0.003, 0.006, trot) * calm + Math.sin(w + 0.3) * 0.016 * wild;
    to.roll += Math.sin(w) * 2.4 * calm;
    to.hipYaw += Math.sin(w + 0.5) * 4.5 * calm;
    to.bend -= Math.sin(w + 0.1) * 3.4 * calm;
    to.hips += Math.sin(w * 2 + 0.4) * 1.2 * calm + Math.sin(w + 0.9) * 15 * wild;
    to.spine1 += Math.sin(w + 0.5) * 3 * wild;
    to.spine2 += Math.sin(w * 2 - 0.8) * 1.2 * calm - Math.sin(w + 0.6) * 12 * wild;
    // The head stays quiet over it all, half a beat later.
    to.neck += Math.sin(w * 2 - 1.6) * 1.4 * calm - Math.sin(w - 0.1) * 5 * wild;
    to.head -= Math.sin(w * 2 - 1.9) * 1.1 * calm - Math.sin(w - 0.4) * 3 * wild;
  };

  const startLeg = () => {
    const leg = legs[legIndex];
    done = 0;
    stage = 0;
    if (leg?.jump) before.copy(at);
  };
  /** The bow of a leap from `a` to `b`, `k` from 0 to 1. */
  const bow = (a: THREE.Vector3, b: THREE.Vector3, k: number, to: THREE.Vector3) => {
    const far = Math.hypot(a.x - b.x, a.z - b.z),
      top = Math.max(a.y, b.y) + 0.1 + far * 0.12,
      p = Math.sqrt(top - a.y),
      q = Math.sqrt(top - b.y),
      peak = p / (p + q);
    to.lerpVectors(a, b, k);
    to.y = top - ((top - a.y) / (peak * peak)) * (k - peak) ** 2;
    return (p + q) * 0.452; // how long it takes, falling as everything falls
  };
  /** Takes aim, gathers itself, pushes off, flies, lands on its fore feet and gives way; true when over. */
  const leap = (a: THREE.Vector3, b: THREE.Vector3, dt: number, quick: boolean) => {
    const low = Math.abs(b.y - a.y) < 0.3 && a.distanceTo(b) < 0.62,
      off = turnBy(Math.atan2(b.x - a.x, b.z - a.z)),
      look = quick ? 0 : low ? 0.06 : 0.42,
      gather = quick ? 0.15 : low ? 0.2 : 0.34,
      flat = Math.hypot(b.x - a.x, b.z - a.z);
    speed = damp(speed, 0, 10, dt);
    if (!stage) {
      turnTo(off, 5, dt);
      slope = damp(slope, 0, 8, dt);
      if (Math.abs(off) < 0.3 || done > 0.01) done += dt;
      const crouch = smoothstep(done, look, look + gather),
        up = clamp((a.y - b.y - 0.1) * 48, -40, 30);
      mix(goal, STAND, LOW, crouch);
      // Eyes on the goal first; then the weight sinks back over the hind legs.
      goal.head = up * lerp(1, 0.7, crouch);
      goal.neck = up * 0.45 * (1 - crouch * 0.4);
      goal.y = lerp(STAND.y - 0.004, low ? 0.15 : 0.118, crouch);
      goal.z = lerp(STAND.z, STAND.z - 0.022, crouch);
      goal.hips = lerp(0, b.y > a.y + 0.2 ? -9 : 7, crouch);
      goal.sway = 4;
      goal.tail = lerp(40, 8, crouch);
      goal.flz = STAND.flz;
      goal.frz = STAND.frz;
      goal.hlz = STAND.hlz + 0.03;
      goal.hrz = STAND.hrz + 0.03; // prettier-ignore
      follow(dt, 1.35);
      place();
      settleFeet(dt, goal, 0);
      if (done > look + gather + (low ? 0.02 : 0.07)) {
        stage = 1;
        done = 0;
        airborne = 1e-3;
        reaching.fill(false);
      }
      return false;
    }
    if (stage === 1) {
      // The legs push it off within a hand's breadth, faster and faster; from there on it flies as
      // thrown, and nothing slows it down. A small animal in a small world falls a little quicker.
      const time = bow(a, b, 0, then) * (low ? 0.9 : 0.86);
      bow(a, b, 0.02, then);
      const push = clamp((0.02 * 0.11) / Math.max(0.001, then.distanceTo(a)), 0.03, 0.2);
      done = Math.min(1, done + (dt / time) * clamp(Math.sqrt(done / push), 0.25, 1));
      facing += clamp(off, -dt * 3, dt * 3);
      bow(a, b, done, at);
      bow(a, b, Math.min(1, done + 0.05), then);
      bow(a, b, Math.max(0, done - 0.05), spot);
      const pitch = clamp(
        (-Math.atan2(then.y - spot.y, Math.max(0.08, flat * 0.1)) / RAD) * 0.6,
        -50,
        40,
      );
      if (done < 0.42) mix(goal, LAUNCH, GATHER, smoothstep(done, 0.14, 0.42));
      else mix(goal, GATHER, REACH, smoothstep(done, 0.5, 0.86));
      goal.hips += pitch;
      goal.spine1 += pitch * 0.92;
      goal.spine2 += pitch * 0.8;
      goal.neck += pitch * 0.3;
      // Eyes on where it will land.
      goal.head += clamp((at.y - b.y) * 30, -6, 26) * smoothstep(done, 0.35, 0.7);
      airborne = Math.max(1e-3, Math.sin(done * Math.PI));
      stretchPace +=
        (0.07 * (1 - smoothstep(done, 0.1, 0.35)) - 0.025 * Math.sin(done * Math.PI)) * dt * 60;
      ground = lerp(a.y, b.y, smoothstep(done, 0.35, 0.65));
      follow(dt, lerp(1.1, 2.2, smoothstep(done, 0.05, 0.4)));
      place();
      toLocal.copy(body.matrix).invert();
      feet.forEach((foot, i) => {
        const fore = i < 2,
          down = fore ? 0.66 : 0.82;
        foot.l.copy(foot.w).applyMatrix4(toLocal);
        // The hind feet push until the legs are at their end.
        if (!fore && !foot.free && done < 0.3 && foot.l.z > -0.25 && foot.l.y > -0.075) return;
        if (done < down) return freeFoot(foot, i, goal, dt, 4);
        if (!reaching[i]) {
          reaching[i] = true;
          foot.from.copy(foot.w);
          foot.free = false;
          foot.u = 0;
          foot.time = (fore ? 0.31 : 0.36) * time;
          foot.high = 0;
        }
        if (foot.u >= 0) landing(foot, i, b, dt);
      });
      if (done >= 1) {
        stage = 2;
        done = 0;
        at.copy(b);
        ground = b.y;
        airborne = 0;
        // All that fell is caught by the legs; the body runs on a little over the feet.
        const fall = Math.sqrt(Math.max(0.05, a.y - b.y + 0.15 + flat * 0.12));
        pace.y -= fall * (low ? 1.5 : 2.3);
        pace.z += Math.min(1.7, (flat / time / SIZE) * 0.75);
        pace.head += fall * 190;
        pace.neck += fall * 120;
        stretchPace += fall * (low ? 0.5 : 1.1);
      }
      return false;
    }
    done += dt;
    Object.assign(goal, STAND);
    goal.y = lerp(0.165, STAND.y - 0.006, smoothstep(done, 0.06, 0.34));
    goal.hips = 5 * (1 - smoothstep(done, 0.05, 0.3));
    goal.tail = 52;
    turnRate = damp(turnRate, 0, 12, dt);
    follow(dt, 1.15);
    place();
    feet.forEach((foot, i) => {
      if (foot.free) lift(foot, 0.14, 0);
      if (foot.u >= 0) landing(foot, i, b, dt);
    });
    return done > (quick || low ? 0.13 : 0.3);
  };
  const landing = (foot: Foot, i: number, b: THREE.Vector3, dt: number) => {
    wish(i, STAND, spot);
    if (i < 2) spot.z += 0.018 - (i % 2) * 0.03;
    else spot.z += 0.03 - (i % 2) * 0.025;
    spot.y = 0;
    spot.multiplyScalar(SIZE);
    foot.next.set(b.x + Math.cos(facing) * spot.x + Math.sin(facing) * spot.z, b.y, b.z + Math.cos(facing) * spot.z - Math.sin(facing) * spot.x); // prettier-ignore
    aimFoot(foot, dt);
    foot.u += dt / Math.max(0.1, foot.time);
    if (foot.u >= 1) {
      foot.w.copy(foot.to);
      foot.u = -1;
    } else swing(foot);
  };

  const begin = () => {
    if (!plan.length) decide();
    act = plan.shift();
    // Whoever lies or sits gets up first.
    if ((act?.do === 'go' || act?.do === 'pounce') && now.y < (act.do === 'go' ? 0.165 : 0.1)) {
      plan.unshift(act);
      act = { do: 'hold', pose: STAND, for: 0.05, ease: now.y < 0.1 ? 0.85 : 0.5 };
    }
    since = 0;
    Object.assign(from, now);
    if (act?.do === 'go') {
      legs = act.legs;
      legIndex = 0;
      wasFast = act.fast;
      startLeg();
    } else if (act?.do === 'pounce') {
      before.copy(at);
      done = stage = 0;
    } else if (act?.do === 'butterfly') {
      fly.show(act.on);
      act = undefined;
    }
  };
  const go = (dt: number) => {
    const leg = legs[legIndex];
    if (!leg) return true;
    if (leg.jump) {
      if (leap(before, leg.points[1], dt, wasFast)) {
        legIndex++;
        wantSpeed = speed = wasFast ? 0.7 : 0.12;
        startLeg();
      }
      return false;
    }
    const stops = legIndex === legs.length - 1 || legs[legIndex + 1]?.jump,
      left = leg.long - done,
      top = wasFast ? 1.9 : 0.54,
      // Before it races off it crouches for a moment.
      ready = wasFast && legIndex === 0 ? smoothstep(since, 0.16, 0.34) : 1;
    paths.along(leg, Math.min(leg.long, done + 0.1 + speed * 0.16), then);
    const off = left > 0.04 ? turnBy(Math.atan2(then.x - at.x, then.z - at.z)) : 0;
    turnTo(off, wasFast ? 6.5 : 3, dt);
    const slow = stops
      ? Math.sqrt(Math.max(0, left - speed * 0.16) * (wasFast ? 3.2 : 1.3)) + 0.05
      : top;
    wantSpeed = damp(
      wantSpeed,
      Math.min(top, slow) * clamp(Math.cos(off) * 1.3 - 0.2, 0, 1) * ready,
      7,
      dt,
    );
    speed = damp(speed, wantSpeed, 11, dt);
    done += speed * dt;
    paths.along(leg, Math.min(done, leg.long), at);
    paths.along(leg, Math.min(leg.long, done + 0.14), then);
    const run = Math.hypot(then.x - at.x, then.z - at.z);
    slope = damp(slope, run > 0.05 ? Math.atan2(then.y - at.y, run) : 0, 6, dt);
    ground = damp(ground, at.y, 16, dt);
    // Turning on the spot it steps as well.
    const rate = gait((speed + Math.abs(turnRate) * 0.06) / SIZE, dt);
    if (ready < 1) {
      goal.y -= 0.045 * (1 - ready);
      goal.z -= 0.02 * (1 - ready);
    }
    // The head looks round the corner first, shoulders and hips come after.
    paths.along(leg, Math.min(leg.long, done + 0.42 + speed * 0.3), then);
    const corner =
      left > 0.3 ? clamp(turnBy(Math.atan2(then.x - at.x, then.z - at.z)) / RAD, -75, 75) : 0;
    goal.neckYaw = corner * 0.34;
    goal.headYaw = corner * 0.38;
    goal.bend = clamp(turnRate * 6.5, -17, 17);
    goal.roll = clamp(-turnRate * speed * 3.4, -9, 9); // leans into it
    follow(dt, 1.15);
    place();
    walkFeet(dt, rate);
    if (done >= leg.long - 0.006) {
      at.copy(leg.points[leg.points.length - 1]);
      legIndex++;
      startLeg();
      return !legs[legIndex];
    }
    return false;
  };
  const hold = (one: Extract<Act, { do: 'hold' }>, dt: number) => {
    speed = damp(speed, 0, 9, dt);
    wantSpeed = 0;
    slope = damp(slope, 0, 5, dt);
    ground = damp(ground, at.y, 16, dt);
    const time = one.ease ?? 0.95;
    for (const key of KEYS) {
      const late = LATE[key] ?? 0.1;
      goal[key] = lerp(
        from[key],
        one.pose[key],
        anticipate((since / time - late) / (1 - 0.34), 0.07),
      );
    }
    for (const [x, y, z] of FEET) for (const key of [x, y, z]) goal[key] = one.pose[key];
    let off = 0;
    if (one.with === 'watch' || one.with === 'wiggle' || one.with === 'bat') {
      // Eyes on the butterfly, or on what swims there.
      fly.at(then);
      if (!fly.visible()) then.set(-3.9, -0.1, -4.6);
      off = turnBy(Math.atan2(then.x - at.x, then.z - at.z));
    }
    turnTo(Math.abs(off) > 0.55 ? off - Math.sign(off) * 0.35 : 0, 1.8, dt);
    const t = Math.max(0, since - time * 0.8),
      end = one.for + time;
    live(one.with, t, smoothstep(t, 0, 0.6) * (1 - smoothstep(since, end - 0.5, end)), end - since);
    follow(dt, one.pose === CURL || one.pose === LOAF ? 0.8 : 1);
    place();
    toLocal.copy(body.matrix).invert();
    feet.forEach((foot, i) => {
      if (wish(i, goal, spot).y > 0.012)
        freeFoot(foot, i, goal, dt, one.with === 'bat' ? 5.5 : 3.6);
    });
    settleFeet(dt, goal, time * 0.12);
    return since > end;
  };

  /** The small things it does while it sits or lies; `on` fades them in and out, `left` is the time to go. */
  const live = (what: string | undefined, t: number, on: number, left: number) => {
    const add = (key: keyof Pose, by: number) => void (goal[key] += by * on),
      be = (key: keyof Pose, to: number, much = on) => void (goal[key] = lerp(goal[key], to, much));
    if (what === 'wash') {
      // A paw to the mouth and some licks: slowly down, quickly up. Then over the ear, and again.
      const round = (t % 5.2) / 5.2,
        over = smoothstep(round, 0.46, 0.58) * (1 - smoothstep(round, 0.9, 1)),
        beat = t * 8.6,
        lick = Math.sin(beat + 0.7 * Math.sin(beat)) * (1 - over) * smoothstep(round, 0.02, 0.1),
        rub = Math.sin((round - 0.58) * 5.2 * 5.6) * over;
      if (on > 0.02) {
        be('flx', lerp(0.01, 0.038, over));
        be('fly', lerp(0.218, 0.3, over) + rub * 0.034 + lick * 0.004);
        be('flz', lerp(0.15, 0.122, over) + rub * 0.02);
      }
      be('paw', 0.65);
      be('head', lerp(25, 31, over) + lick * 6.5 + rub * 8);
      be('neck', 3 + rub * 3);
      be('headYaw', lerp(9, 17, over));
      be('headRoll', lerp(5, -16, over) - rub * 7);
      be('eyes', 0.1);
      be('ears', over * 0.3);
      add('roll', 2.5);
      add('spine2', 3 + lick * 0.8);
    } else if (what === 'look' || what === 'breathe') {
      nextGaze -= 1 / 60;
      if (nextGaze < 0) {
        const old = wantGaze;
        nextGaze = between(1.1, 3.4);
        wantGaze = chance(0.25) ? 0 : between(-62, 62);
        nod = between(-9, 8);
        // One blinks when one looks elsewhere.
        if (Math.abs(wantGaze - old) > 25) blink = 0.2;
      }
      const much = what === 'look' ? 1 : 0;
      add('neckYaw', wantGaze * 0.4 * much);
      add('headYaw', wantGaze * 0.55 * much);
      add('bend', wantGaze * 0.05 * much);
      add('head', nod * much);
      if (what === 'breathe') {
        const breath = Math.sin(clock * 1.5 + 0.5 * Math.sin(clock * 1.5));
        add('spine1', -breath * 2);
        add('y', breath * 0.0022);
        add('head', breath * 0.8);
      }
    } else if (what === 'strain') {
      // The stretch goes through the whole cat, up to a shiver at its end.
      const full = Math.sin(clamp(t / 1.9, 0, 1) * Math.PI);
      add('hips', full * 5);
      add('spine2', full * 4);
      add('y', full * 0.006);
      add('head', -full * 8);
      add('tail', full * 14);
      add('roll', Math.sin(t * 34) * 0.7 * full * full);
    } else if (what === 'watch' || what === 'bat' || what === 'wiggle') {
      const side = clamp(turnBy(Math.atan2(then.x - at.x, then.z - at.z)) / RAD, -70, 70),
        up =
          (-Math.atan2(
            then.y - at.y - 0.34,
            Math.max(0.15, Math.hypot(then.x - at.x, then.z - at.z)),
          ) /
            RAD) *
          0.9;
      add('neckYaw', side * 0.4);
      add('headYaw', side * 0.55);
      be('head', clamp(up, -46, 38), on * (what === 'wiggle' ? 0.5 : 1));
      add('ears', -0.06);
      add('eyes', 0.08);
      if (what === 'wiggle') {
        // The hind end goes from side to side, faster and faster; then, for a moment, nothing at all.
        const near = smoothstep(t, 0.1, 1.2) * smoothstep(left, 0.2, 0.32),
          w = Math.sin(t * 13 + t * t * 2.4) * near;
        goal.hipYaw += w * 10;
        goal.bend -= w * 5;
        goal.roll += w * 2.5;
        goal.y -= 0.014 * (1 - smoothstep(left, 0, 0.35)) - Math.abs(w) * 0.004;
        goal.z -= 0.016 * (1 - smoothstep(left, 0, 0.35));
      }
      if (what === 'bat' && on > 0.02) {
        // Draws back slowly and strikes fast, one paw and then the other.
        const hit = (x: number) => {
            const k = x - Math.floor(x);
            return k < 0.55
              ? -0.4 * smoothstep(k, 0, 0.5)
              : k < 0.72
                ? lerp(-0.4, 1, smoothstep(k, 0.55, 0.7))
                : 1 - smoothstep(k, 0.72, 1);
          },
          a = hit(t * 1.25),
          b = hit(t * 1.25 + 0.5);
        add('fly', a * 0.085 + 0.03);
        add('flz', a * 0.075);
        add('fry', b * 0.085 + 0.03);
        add('frz', b * 0.075);
        add('spine2', -(a + b) * 3);
        add('hipYaw', (b - a) * 5);
        add('bend', (b - a) * 3);
        add('hips', -3);
      }
    }
  };

  let wasFacing = facing,
    wasHigh = at.y,
    wasClimb = 0;
  /** One sixtieth of a second, or less. */
  const tick = (dt: number) => {
    clock += dt;
    blink -= dt;
    if (blink < 0) blink = between(1.8, 5.5);
    earTwitch -= dt;
    if (earTwitch < 0) earTwitch = between(2, 7);
    flick -= dt;
    if (flick < 0) {
      // The tip of the tail has a life of its own.
      flick = between(1.2, 5);
      const hard = between(120, 420) * (chance(0.5) ? 1 : -1);
      if (now.eyes > 0.3) for (let k = 3; k < 7; k++) tail[k].sidePace += hard * (k - 2) * 0.5;
    }
    if (!act) begin();
    since += dt;
    let over = true;
    if (act?.do === 'go') over = go(dt);
    else if (act?.do === 'pounce') over = leap(before, act.to, dt, true);
    else if (act?.do === 'hold') over = hold(act, dt);
    Object.assign(shown, now);
    const striding = act?.do === 'go' && !legs[legIndex]?.jump ? 1 : 0;
    stepping = damp(stepping, striding * smoothstep(speed, 0.03, 0.25), 9, dt);
    if (stepping > 0.003) steps(shown, stepping);
    if (over) act = undefined;
    // Breath, always; and squash and stretch, which come back by themselves.
    shown.y += Math.sin(clock * 2.1) * 0.0013;
    shown.spine2 -= Math.sin(clock * 2.1) * 0.7;
    const w = Math.PI * 2 * 3.4;
    stretchPace += (-w * w * stretch - 1.1 * w * stretchPace) * dt;
    stretch = clamp(stretch + stretchPace * dt, -0.07, 0.1);
    place();
    toLocal.copy(body.matrix).invert();
    feet.forEach((foot, i) => {
      foot.l.copy(foot.w).applyMatrix4(toLocal);
      foot.was.copy(foot.l);
      const u = foot.u,
        fore = i < 2,
        back = (fore ? STAND.flz : STAND.hlz) - foot.l.z;
      foot.hang = damp(
        foot.hang,
        u >= 0
          ? Math.sin(Math.PI * Math.pow(u, 0.55))
          : foot.free
            ? fore
              ? clamp(shown.paw * 1.6, 0, 1)
              : 0.8
            : 0,
        20,
        dt,
      );
      foot.roll = damp(
        foot.roll,
        fore
          ? clamp((back - 0.03) / 0.07, 0, 1) * (1 - shown.paw)
          : clamp((back - 0.02) / 0.08, 0, 1) * (1 - shown.hock),
        20,
        dt,
      );
      foot.tip = damp(foot.tip, u > 0.7 ? 1 : 0, 20, dt);
    });
    const climb = (body.position.y - wasHigh) / dt + pace.y * SIZE,
      jolt = clamp(climb - wasClimb, -0.6, 0.6),
      turned = clamp(
        Math.atan2(Math.sin(facing - wasFacing), Math.cos(facing - wasFacing)) / RAD,
        -12,
        12,
      );
    wasHigh = body.position.y;
    wasClimb = climb;
    wasFacing = facing;
    swingTail(shown, dt, turned, jolt);
  };
  let stepping = 0;
  const start = (pose: Pose) => {
    for (const one of [now, goal, shown, from]) Object.assign(one, pose);
    place();
    feet.forEach((foot, i) => {
      wish(i, pose, foot.l);
      foot.w.copy(foot.l).applyMatrix4(body.matrix);
    });
    tail.forEach((bone, k) => {
      bone.up = pose.tail + pose.curl * k;
      bone.side = pose.tailYaw * (k + 0.5);
    });
  };
  if (still) start(CURL);
  else {
    // First one sees it sit there and wash itself.
    start(SIT);
    plan.push(
      { do: 'hold', pose: SIT, for: 6, with: 'wash' },
      { do: 'hold', pose: STRETCH, for: 1.9, with: 'strain', ease: 1.3 },
    );
  }

  const api = {
    /** Moves it on by `dt` seconds. */
    move(dt: number) {
      if (!still)
        for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 60)
          tick(Math.min(left, 1 / 60));
      apply(shown, dt);
      shade.position.set(at.x, ground + 0.006, at.z);
      shade.rotation.set(-slope * 0.85, facing, 0, 'YXZ');
      const curled = smoothstep(shown.bend, 15, 40);
      shade.scale.set(lerp(0.3, 0.44, curled) * SIZE, 1, lerp(0.56, 0.46, curled) * SIZE);
      shade.material.uniforms.dark.value =
        0.5 * (1 - airborne * 0.7) * clamp(0.45 + paths.roomAt(at) * 0.3, 0, 1);
      fly.move(dt, clock, at, facing);
    },
    dispose() {
      fly.dispose();
    },
  };

  return api;
}

/** What it plays with: a white butterfly that comes down to it and leaves again. */
function butterfly() {
  const group = new THREE.Group(),
    paint = new THREE.MeshBasicMaterial({ color: '#fff6dc', side: THREE.DoubleSide }),
    edge = new THREE.MeshBasicMaterial({ color: '#e3a23c', side: THREE.DoubleSide }),
    wing = (big: number) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.bezierCurveTo(0.012, 0.03, 0.05, 0.05, 0.056, 0.03);
      s.bezierCurveTo(0.06, 0.012, 0.04, 0.0, 0.034, -0.002);
      s.bezierCurveTo(0.05, -0.012, 0.04, -0.036, 0.024, -0.034);
      s.bezierCurveTo(0.01, -0.032, 0.002, -0.014, 0, 0);
      const g = new THREE.ShapeGeometry(s, 6);
      g.rotateX(-Math.PI / 2);
      g.scale(big, 1, big);
      return g;
    },
    large = wing(1),
    small = wing(0.8),
    sides = [1, -1].map((x) => {
      const side = new THREE.Group(),
        inner = new THREE.Mesh(small, paint);
      inner.position.y = 0.001;
      side.add(new THREE.Mesh(large, edge), inner);
      side.scale.x = x;
      group.add(side);
      return side;
    });
  group.traverse((o) => void (o.raycast = () => {}));
  group.visible = false;
  let here = 0,
    want = 0;
  const spot = new THREE.Vector3(),
    last = new THREE.Vector3();
  return {
    group,
    show: (on: boolean) => void (want = on ? 1 : 0),
    visible: () => here > 0.3,
    at: (to: THREE.Vector3) => to.copy(group.position),
    move(dt: number, t: number, by: THREE.Vector3, facing: number) {
      here = clamp(here + Math.sign(want - here) * dt * 0.5, 0, 1);
      group.visible = here > 0.01;
      if (!group.visible) return;
      const a = facing + Math.sin(t * 0.9) * 0.7,
        far = 0.42 + Math.sin(t * 1.7) * 0.1;
      spot.set(
        by.x + Math.sin(a) * far + Math.sin(t * 3.1) * 0.05,
        Math.max(by.y, 0) +
          0.44 +
          Math.sin(t * 2.3) * 0.09 +
          Math.sin(t * 7) * 0.02 +
          (1 - here) * 2.2,
        by.z + Math.cos(a) * far + Math.cos(t * 2.7) * 0.05 + (1 - here) * 0.8,
      );
      last.copy(group.position);
      group.position.lerp(spot, last.lengthSq() === 0 || here < 0.03 ? 1 : 1 - Math.exp(-dt * 5));
      group.scale.setScalar(smoothstep(here, 0, 0.25) * 1.15);
      last.subVectors(group.position, last);
      if (last.lengthSq() > 1e-8) group.rotation.y = Math.atan2(-last.x, -last.z);
      const beat = Math.sin(t * 26) * 0.9 + 0.35;
      sides[0].rotation.z = beat;
      sides[1].rotation.z = -beat;
    },
    dispose() {
      for (const one of [paint, edge, large, small]) one.dispose();
    },
  };
}
