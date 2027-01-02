// The café's cat. It goes where it likes: over the courtyard, on tables, walls and roofs, and there
// it sits, washes, sleeps, hunts a butterfly or races about. Its feet stand still on the ground
// while it walks; every pose is a set of numbers (`Pose`), so that one runs into the next.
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
  hlx: 0.056, hrx: 0.056, hlz: -0.015, hrz: -0.015, hock: 1,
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
  | { do: 'hold'; pose: Pose; for: number; with?: 'wash' | 'look' | 'bat' | 'breathe' | 'wiggle' | 'watch'; ease?: number }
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
  const bones: Record<string, THREE.Object3D> = {},
    rest: Record<string, THREE.Vector3> = {};
  gltf.scene.updateMatrixWorld(true);
  const into = new THREE.Matrix4().copy(gltf.scene.matrixWorld).invert();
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
      rest[node.name] = node.getWorldPosition(new THREE.Vector3()).applyMatrix4(into);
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

  // ---- where it is and what it does ----
  const home = paths.nearest(new THREE.Vector3(-1.75, 0.68, -2.3)),
    at = paths.point(home),
    now = { ...STAND },
    from = { ...STAND },
    goal = { ...STAND },
    shown = { ...STAND };
  let facing = -Math.PI / 2 - 0.5,
    ground = at.y,
    node = home,
    act: Act | undefined,
    since = 0,
    stride = 0,
    speed = 0,
    turning = 0,
    slope = 0,
    clock = 0,
    blink = 2,
    earTwitch = 3,
    gaze = 0,
    wantGaze = 0,
    nod = 0,
    nextGaze = 0,
    airborne = 0;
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
    if (chance(0.5)) plan.push({ do: 'hold', pose: SIT, for: between(3, 5), with: 'wash' });
    plan.push({ do: 'hold', pose: LIE, for: between(2, 4), with: 'look' });
    plan.push({ do: 'hold', pose: CURL, for: between(16, 32), with: 'breathe', ease: 1.6 });
    plan.push({ do: 'hold', pose: LIE, for: 1.6, with: 'look', ease: 1.1 });
    plan.push({ do: 'hold', pose: STRETCH, for: 2, ease: 0.9 });
  };
  const play = () => {
    plan.push({ do: 'butterfly', on: true });
    plan.push({ do: 'hold', pose: SIT, for: 2.6, with: 'watch' });
    for (let k = 0; k < 2 + Math.floor(Math.random() * 2); k++) {
      const spot = paths.ahead(node);
      if (spot < 0) break;
      plan.push({ do: 'hold', pose: LOW, for: between(1.3, 2), with: 'wiggle', ease: 0.5 });
      plan.push({ do: 'pounce', to: paths.point(spot) });
      node = spot;
      if (chance(0.6)) plan.push({ do: 'hold', pose: REAR, for: 2.2, with: 'bat', ease: 0.45 });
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
      plan.push({ do: 'hold', pose: LIE, for: between(7, 12), with: 'watch' }); // the fish
      return;
    }
    wander(chance(0.2), chance(0.5) ? 4.5 : undefined);
    const roomy = paths.room(node) > 2,
      next = Math.random();
    if (next < 0.2 && roomy) nap();
    else if (next < 0.62 && roomy && paths.ahead(node) >= 0) play();
    else if (next < 0.78) plan.push({ do: 'hold', pose: SIT, for: between(5, 9), with: 'wash' });
    else if (next < 0.88)
      plan.push({ do: 'hold', pose: LOAF, for: between(7, 13), with: 'breathe' });
    else plan.push({ do: 'hold', pose: SIT, for: between(3, 7), with: 'look' });
    if (chance(0.25)) plan.push({ do: 'hold', pose: STRETCH, for: 1.8, ease: 0.8 });
  };

  // ---- from the pose to the bones ----
  const one = new THREE.Vector3(),
    two = new THREE.Vector3(),
    hip = new THREE.Vector3(),
    turnQ = new THREE.Quaternion(),
    X = new THREE.Vector3(1, 0, 0),
    frames: Record<string, { p: THREE.Vector3; q: THREE.Quaternion }> = {};
  for (const name in bones) frames[name] = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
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
    bone.quaternion.setFromUnitVectors(
      (next === name ? two.set(0, 0, -1) : two.copy(bones[next].position)).normalize(),
      one,
    );
    frames[name].q.copy(before.q).multiply(bone.quaternion);
  };
  const bendTo = new THREE.Vector3(),
    knee = new THREE.Vector3(),
    way = new THREE.Vector3(),
    aim = new THREE.Vector3();
  /** Two bones reach for `aim`; the joint between them gives way towards `side`. */
  const reach = (upper: string, lower: string, end: string, side: number) => {
    const before = frames[parentOf(upper)];
    hip.copy(bones[upper].position).applyQuaternion(before.q).add(before.p);
    const a = bones[lower].position.length(),
      b = bones[end].position.length();
    way.subVectors(aim, hip);
    const d = clamp(way.length(), Math.abs(a - b) + 0.004, a + b - 0.0015);
    way.normalize();
    aim.copy(hip).addScaledVector(way, d);
    const k = (a * a - b * b + d * d) / (2 * d),
      out = Math.sqrt(Math.max(0, a * a - k * k));
    bendTo
      .set(0, 0.15, side)
      .addScaledVector(way, -(0.15 * way.y + side * way.z))
      .normalize();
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
  const apply = (p: Pose) => {
    bones.hips.position.set(0, p.y, p.z);
    set('hips', p.hips, p.hipYaw, p.roll);
    set('spine1', p.spine1 - p.hips, p.bend);
    set('spine2', p.spine2 - p.spine1, p.bend);
    set('neck', p.neck - p.spine2, p.neckYaw);
    set('head', p.head - p.neck, p.headYaw, p.headRoll);
    const twitch = earTwitch < 0.16 ? Math.sin((earTwitch / 0.16) * Math.PI) * 24 : 0;
    set('earL', -p.ears * 50, p.ears * 30 + twitch, -p.ears * 30);
    set('earR', -p.ears * 50, -p.ears * 30, p.ears * 30);
    const open = Math.max(0.07, p.eyes * (blink < 0.14 ? Math.abs(blink / 0.07 - 1) : 1));
    bones.eyeL.scale.y = bones.eyeR.scale.y = open;
    // The tail bends on from bone to bone, and lies down where it meets the ground.
    let up = p.tail,
      aside = 0;
    for (let k = 0; k < 7; k++) {
      const name = 'tail' + k,
        base = frames[parentOf(name)];
      if (k) up += p.curl;
      aside +=
        (k ? p.tailYaw : p.tailYaw * 0.5) +
        Math.sin(clock * 1.7 - k * 0.62) * p.sway * (0.25 + k * 0.17);
      const low = hip.copy(bones[name].position).applyQuaternion(base.q).add(base.p).y,
        rise = Math.max(Math.sin(up * RAD), clamp((0.018 - low) / 0.042, -1, 0.8)),
        flat = Math.sqrt(1 - rise * rise) * (Math.cos(up * RAD) < 0 ? -1 : 1);
      point(
        name,
        k < 6 ? 'tail' + (k + 1) : name,
        way.set(-Math.sin(aside * RAD) * flat, rise, -Math.cos(aside * RAD) * flat),
      );
    }
    for (const s of ['L', 'R'] as const) {
      const left = s === 'L',
        sign = left ? 1 : -1,
        h = p.paw * (left ? p.fly : p.fry) * 5;
      // Fore leg: the paw first, then the wrist over it.
      aim.set(
        (left ? p.flx : p.frx) * sign,
        (left ? p.fly : p.fry) + 0.03,
        (left ? p.flz : p.frz) - 0.006,
      );
      reach('arm' + s, 'fore' + s, 'paw' + s, -1);
      level('paw' + s, clamp(h, 0, 1) * 62 - 6 * (1 - clamp(h, 0, 1)));
      // Hind leg: the foot stands on its toes or lies flat, and carries the heel.
      const lift = left ? p.hly : p.hry,
        lie = lerp(72, 4, p.hock) - clamp(lift * 5, 0, 1) * -24;
      aim.set((left ? p.hlx : p.hrx) * sign, lift + 0.02, left ? p.hlz : p.hrz);
      aim.y += Math.sin(lie * RAD) * 0.0595;
      aim.z -= Math.cos(lie * RAD) * 0.0595;
      reach('thigh' + s, 'shin' + s, 'foot' + s, 1);
      const a = frames['shin' + s];
      frames['foot' + s].p
        .copy(bones['foot' + s].position)
        .applyQuaternion(a.q)
        .add(a.p);
      way
        .set((left ? p.hlx : p.hrx) * sign, lift + 0.02, left ? p.hlz : p.hrz)
        .sub(frames['foot' + s].p);
      point('foot' + s, 'toe' + s, way.clone());
      level('toe' + s, clamp(lift * 7, 0, 1) * 50);
    }
  };

  // ---- walking ----
  let legs: Leg[] = [],
    legIndex = 0,
    done = 0,
    crouch = 0,
    wasFast = false;
  const before = new THREE.Vector3(),
    then = new THREE.Vector3();
  const turnBy = (to: number) => Math.atan2(Math.sin(to - facing), Math.cos(to - facing));
  /** One foot on its way: on the ground it goes straight back as fast as the cat goes on. */
  const step = (phase: number, stays: number, long: number, high: number): [number, number] => {
    const k = phase - Math.floor(phase);
    if (k < stays) return [long * (0.5 - k / stays), 0];
    const u = (k - stays) / (1 - stays);
    return [long * (-0.5 + smoothstep(u, 0, 1)), Math.sin(Math.PI * Math.pow(u, 0.85)) * high];
  };
  /** Walk, trot and gallop, by how fast it goes (metres a second at its own size). */
  const gait = (to: Pose, v: number) => {
    const trot = smoothstep(v, 0.45, 0.75),
      run = smoothstep(v, 0.9, 1.3),
      going = smoothstep(v, 0.01, 0.12),
      stays = lerp(lerp(0.64, 0.5, trot), 0.36, run),
      high = lerp(lerp(0.026, 0.036, trot), 0.05, run) * going,
      long = lerp(lerp(0.15, 0.2, trot), 0.28, run) * going,
      a = stride;
    // When each foot comes down: hind left, fore left, hind right, fore right.
    const late = (walk: number, t: number, r: number) => lerp(lerp(walk, t, trot), r, run),
      [hl, hly] = step(a - late(0, 0, 0), stays, long, high),
      [fl, fly_] = step(a - late(0.25, 0.5, 0.45), stays, long, high),
      [hr, hry] = step(a - late(0.5, 0.5, 0.12), stays, long, high),
      [fr, fry] = step(a - late(0.75, 1, 0.6), stays, long, high),
      w = Math.PI * 2;
    Object.assign(to, STAND);
    to.hlz += hl;
    to.hly = hly;
    to.hrz += hr;
    to.hry = hry; // prettier-ignore
    to.flz += fl;
    to.fly = fly_;
    to.frz += fr;
    to.fry = fry; // prettier-ignore
    to.paw = 1;
    const narrow = 0.011 * going;
    to.flx -= narrow;
    to.frx -= narrow;
    to.hlx -= narrow;
    to.hrx -= narrow; // prettier-ignore
    const pulse = Math.sin(a * w * 2) * going;
    to.y +=
      pulse * lerp(0.0035, 0.006, trot) * (1 - run) + Math.sin(a * w) * 0.014 * run - 0.004 * going;
    to.roll = Math.sin(a * w) * 2.6 * going * (1 - run);
    to.hipYaw = Math.sin(a * w + 0.6) * 4 * going * (1 - run * 0.7);
    to.bend = -Math.sin(a * w + 0.6) * 3.2 * going * (1 - run * 0.7);
    // At a gallop the back bends and stretches with every bound.
    const arch = Math.sin(a * w + 0.9) * run;
    to.hips = arch * 15;
    to.spine1 = arch * 3;
    to.spine2 = -arch * 11; // prettier-ignore
    to.neck = lerp(6, 10, run) * going;
    to.head = 6 + pulse * 1.4 - run * 2;
    to.tail = lerp(46, 14, run);
    to.curl = lerp(-8, 1, run);
    to.sway = lerp(8, 4, run); // prettier-ignore
    to.ears = run * 0.35;
    return long / stays;
  };

  const startLeg = () => {
    const leg = legs[legIndex];
    done = 0;
    crouch = 0;
    if (leg?.jump) before.copy(at);
  };
  /** The bow of a leap of `far` metres from `a` to `b`, `k` from 0 to 1. */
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
  /** Leaps on; true when it stands again. */
  const leap = (a: THREE.Vector3, b: THREE.Vector3, dt: number, quick: boolean) => {
    const want = Math.atan2(b.x - a.x, b.z - a.z),
      off = turnBy(want);
    facing += clamp(off, -dt * 7, dt * 7);
    const low = Math.abs(b.y - a.y) < 0.3 && a.distanceTo(b) < 0.6,
      ready = quick ? 0.12 : low ? 0.18 : 0.42;
    if (crouch < ready) {
      if (Math.abs(off) < 0.25) crouch += dt;
      Object.assign(goal, LOW);
      goal.y = 0.12;
      goal.head = clamp((a.y - b.y) * 40, -32, 24);
      goal.sway = 6;
      ease(dt, 14);
      return false;
    }
    const time = bow(a, b, 0, then) * (low ? 0.9 : 1);
    done += dt / time;
    if (done < 1) {
      bow(a, b, done, at);
      bow(a, b, Math.min(1, done + 0.06), then);
      const pitch =
        (-Math.atan2(then.y - at.y, Math.max(0.05, Math.hypot(then.x - at.x, then.z - at.z))) /
          RAD) *
        0.55;
      if (done < 0.35) mix(goal, LAUNCH, GATHER, smoothstep(done, 0.12, 0.35));
      else mix(goal, GATHER, REACH, smoothstep(done, 0.45, 0.85));
      for (const key of ['hips', 'spine1', 'spine2'] as const) goal[key] += clamp(pitch, -48, 42);
      ease(dt, 20);
      airborne = Math.sin(done * Math.PI);
      ground = lerp(a.y, b.y, smoothstep(done, 0.35, 0.65));
      return false;
    }
    at.copy(b);
    ground = b.y;
    airborne = 0;
    // The legs give way, more so after a deep fall.
    const deep = clamp(0.4 + (a.y - b.y) * 0.5, 0.3, 0.9);
    Object.assign(goal, STAND);
    goal.y = lerp(0.2, 0.11, deep);
    goal.hips = 8;
    goal.spine1 = 6;
    goal.spine2 = 4; // prettier-ignore
    crouch += dt;
    ease(dt, 24);
    return crouch > ready + 0.11;
  };
  const ease = (dt: number, k: number) => {
    const by = 1 - Math.exp(-dt * k);
    for (const key of KEYS) now[key] += (goal[key] - now[key]) * by;
  };

  const begin = () => {
    if (!plan.length) decide();
    act = plan.shift();
    since = 0;
    Object.assign(from, now);
    if (act?.do === 'go') {
      legs = act.legs;
      legIndex = 0;
      wasFast = act.fast;
      startLeg();
    } else if (act?.do === 'pounce') {
      before.copy(at);
      done = crouch = 0;
    } else if (act?.do === 'butterfly') {
      fly.show(act.on);
      act = undefined;
    }
  };
  const go = (dt: number) => {
    const leg = legs[legIndex];
    if (!leg) {
      speed = damp(speed, 0, 9, dt);
      gait(goal, speed);
      ease(dt, 10);
      return true;
    }
    if (leg.jump) {
      speed = wasFast ? 0.9 : 0.2;
      if (leap(before, leg.points[1], dt, wasFast)) {
        legIndex++;
        startLeg();
      }
      return false;
    }
    const last = legs.length - 1 === legIndex,
      left = leg.long - done,
      top = wasFast ? 1.9 : 0.6,
      slowDown = last || legs[legIndex + 1]?.jump ? Math.sqrt(Math.max(0, left) * 2.2) + 0.06 : top;
    paths.along(leg, Math.min(leg.long, done + 0.07 + speed * 0.09), then);
    const want = Math.atan2(then.x - at.x, then.z - at.z),
      off = left > 0.03 ? turnBy(want) : 0,
      most = (wasFast ? 7 : 3.6) * dt,
      turned = clamp(off * Math.min(1, dt * 9), -most, most);
    facing += turned;
    turning = damp(turning, turned / Math.max(dt, 1e-3), 6, dt);
    const goalSpeed = Math.min(top, slowDown) * clamp(Math.cos(off) * 1.25 - 0.15, 0.0, 1);
    speed = damp(speed, goalSpeed, 6, dt);
    done += speed * dt;
    paths.along(leg, Math.min(done, leg.long), at);
    // Turning on the spot it steps as well.
    const moved = (speed + Math.abs(turned / Math.max(dt, 1e-3)) * 0.05) / SIZE,
      long = gait(goal, Math.max(moved, 0.02));
    stride += (moved * dt) / Math.max(long, 0.12);
    paths.along(leg, Math.min(leg.long, done + 0.14), then);
    const rise =
      Math.hypot(then.x - at.x, then.z - at.z) > 0.05 ? Math.atan2(then.y - at.y, 0.14) : 0;
    slope = damp(slope, rise, 6, dt);
    ground = damp(ground, at.y, 22, dt);
    goal.bend += clamp(turning * 7, -20, 20);
    goal.neckYaw += clamp(turning * 6, -22, 22);
    goal.headYaw += clamp(turning * 5, -18, 18);
    ease(dt, 30);
    if (done >= leg.long - 0.004) {
      at.copy(leg.points[leg.points.length - 1]);
      legIndex++;
      startLeg();
      return !legs[legIndex];
    }
    return false;
  };
  const hold = (one: Extract<Act, { do: 'hold' }>, dt: number) => {
    speed = 0;
    slope = damp(slope, 0, 5, dt);
    turning = damp(turning, 0, 6, dt);
    const time = one.ease ?? 0.75;
    mix(now, from, one.pose, smoothstep(since / time, 0, 1));
    if (one.with === 'watch' || one.with === 'wiggle' || one.with === 'bat') {
      // Eyes on the butterfly, or on what swims there.
      fly.at(then);
      if (!fly.visible()) then.set(-3.9, -0.1, -4.6);
      const want = turnBy(Math.atan2(then.x - at.x, then.z - at.z));
      if (Math.abs(want) > 0.5) facing += clamp(want, -dt * 1.6, dt * 1.6);
    }
    if (since < time) return false;
    return since > one.for + time;
  };

  const api = {
    /** Moves it on by `dt` seconds. */
    move(dt: number) {
      if (still) {
        Object.assign(now, CURL);
        body.position.set(at.x, at.y, at.z);
        body.rotation.y = facing;
        shade.position.set(at.x, at.y + 0.006, at.z);
        shade.scale.setScalar(0.5 * SIZE);
        apply(now);
        return;
      }
      clock += dt;
      blink -= dt;
      if (blink < 0) blink = between(1.5, 5);
      earTwitch -= dt;
      if (earTwitch < 0) earTwitch = between(2, 7);
      if (!act) begin();
      since += dt;
      if (act) {
        const over =
          act.do === 'go'
            ? go(dt)
            : act.do === 'pounce'
              ? leap(before, act.to, dt, true)
              : act.do === 'hold'
                ? hold(act, dt)
                : true;
        Object.assign(shown, now);
        if (act.do === 'hold') {
          const t = Math.max(0, since - (act.ease ?? 0.75)),
            on =
              smoothstep(t, 0, 0.5) *
              (1 -
                smoothstep(
                  since,
                  act.for + (act.ease ?? 0.75) - 0.5,
                  act.for + (act.ease ?? 0.75),
                ));
          live(act.with, t, on, dt);
        }
        if (over) act = undefined;
      }
      // Breath, always.
      shown.y += Math.sin(clock * 2.1) * 0.0012;
      const incline = -slope;
      body.position.set(at.x, airborne ? at.y : ground, at.z);
      body.rotation.set(incline * 0.85, facing, 0, 'YXZ');
      apply(shown);
      shade.position.set(at.x, ground + 0.006, at.z);
      shade.rotation.set(incline * 0.85, facing, 0, 'YXZ');
      const curled = act?.do === 'hold' && act.pose === CURL;
      shade.scale.set((curled ? 0.44 : 0.3) * SIZE, 1, (curled ? 0.46 : 0.56) * SIZE);
      shade.material.uniforms.dark.value =
        0.5 * (1 - airborne * 0.7) * clamp(0.45 + paths.roomAt(at) * 0.3, 0, 1);
      fly.move(dt, clock, at, facing);
    },
    dispose() {
      fly.dispose();
    },
  };
  /** The small things it does while it sits or lies. */
  const live = (what: string | undefined, t: number, on: number, dt: number) => {
    if (what === 'wash') {
      // A paw to the mouth, four licks, then with the paw over the ear, and again.
      const round = (t % 4.4) / 4.4,
        over = smoothstep(round, 0.45, 0.55) * (1 - smoothstep(round, 0.9, 1)),
        lick = Math.sin(t * 11) * (1 - over),
        rub = Math.sin(t * 7.5) * over,
        up = on;
      shown.flx = lerp(shown.flx, lerp(0.012, 0.04, over), up);
      shown.fly = lerp(shown.fly, lerp(0.222, 0.3, over) + rub * 0.03 + lick * 0.006, up);
      shown.flz = lerp(shown.flz, lerp(0.15, 0.125, over) + rub * 0.018, up);
      shown.paw = lerp(shown.paw, 0.6, up);
      shown.head = lerp(shown.head, lerp(26, 30, over) + lick * 5 + rub * 6, up);
      shown.neck = lerp(shown.neck, 4, up);
      shown.headYaw = lerp(shown.headYaw, lerp(10, 16, over), up);
      shown.headRoll = lerp(shown.headRoll, lerp(4, -14, over) - rub * 5, up);
      shown.eyes = lerp(shown.eyes, 0.12, up);
      shown.roll += 2 * up;
    } else if (what === 'look' || what === 'breathe') {
      nextGaze -= dt;
      if (nextGaze < 0) {
        nextGaze = between(0.9, 2.8);
        wantGaze = between(-58, 58);
        nod = between(-9, 9);
      }
      gaze = damp(gaze, wantGaze, 7, dt);
      const much = what === 'look' ? on : 0;
      shown.neckYaw += gaze * 0.4 * much;
      shown.headYaw += gaze * 0.6 * much;
      shown.head += nod * much;
      if (what === 'breathe') shown.spine1 += Math.sin(clock * 1.5) * 1.6 * on;
    } else if (what === 'watch' || what === 'bat' || what === 'wiggle') {
      const off = clamp(turnBy(Math.atan2(then.x - at.x, then.z - at.z)) / RAD, -70, 70),
        up =
          (-Math.atan2(
            then.y - at.y - 0.34,
            Math.max(0.15, Math.hypot(then.x - at.x, then.z - at.z)),
          ) /
            RAD) *
          0.9;
      shown.neckYaw += off * 0.4 * on;
      shown.headYaw += off * 0.6 * on;
      shown.head = lerp(shown.head, clamp(up, -50, 40), on * (what === 'wiggle' ? 0.5 : 1));
      if (what === 'wiggle') {
        // Just before the spring the hind end goes from side to side.
        const w = Math.sin(t * 19) * on;
        shown.hipYaw += w * 7;
        shown.bend -= w * 3.5;
        shown.y += Math.abs(w) * 0.004;
      }
      if (what === 'bat') {
        const a = Math.max(0, Math.sin(t * 9)),
          b = Math.max(0, Math.sin(t * 9 + Math.PI));
        shown.fly += (a * 0.1 + 0.02) * on;
        shown.flz += a * 0.07 * on;
        shown.fry += (b * 0.1 + 0.02) * on;
        shown.frz += b * 0.07 * on;
        shown.hips -= 4 * on;
      }
    }
  };
  if (still) act = undefined;
  else {
    // First one sees it sit there and wash itself.
    Object.assign(now, SIT);
    plan.push(
      { do: 'hold', pose: SIT, for: 5, with: 'wash' },
      { do: 'hold', pose: STRETCH, for: 1.8, ease: 0.9 },
    );
  }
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
