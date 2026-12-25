import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { NOISE } from './member-plan';

// The mannequin of the Member Room: Luna as in the game, but as tall as a grown-up and with wider
// shoulders, so that a real size S fits. She wears the shirt of the house and her cargo trousers in
// black; her hair is a wig. The shirt comes from scripts/mannequin/make.mjs, where it was let fall on her.

const FILE = '/gallery/member/shirt.bin?v=1',
  /** How many times as large as in the game. */
  LARGE = 1.47;
/** Seconds for one slow turn, and how long a hand on it keeps it from turning by itself. */
const TURN = 30,
  PATIENCE = 3;

async function unpack(data: ArrayBuffer) {
  await MeshoptDecoder.ready;
  const [knots, corners, a, b] = new Uint32Array(data, 0, 4),
    raw = new Uint8Array(knots * 16),
    index = new Uint16Array(corners);
  MeshoptDecoder.decodeVertexBuffer(raw, knots, 16, new Uint8Array(data, 16, a));
  MeshoptDecoder.decodeIndexBuffer(
    new Uint8Array(index.buffer),
    corners,
    2,
    new Uint8Array(data, 16 + a, b),
  );
  const short = new Int16Array(raw.buffer),
    small = new Int8Array(raw.buffer),
    place = new Float32Array(knots * 3),
    way = new Float32Array(knots * 3),
    // 0 at the bottom of a fold, 1 on its back.
    fold = new Float32Array(knots),
    // The place in the knit, and the distance to the nearest seam; all in metres.
    knit = new Float32Array(knots * 3);
  for (let i = 0; i < knots; i++) {
    for (let k = 0; k < 3; k++) {
      place[i * 3 + k] = short[i * 8 + k] / 16000;
      way[i * 3 + k] = small[i * 16 + 8 + k] / 127;
    }
    knit[i * 3] = short[i * 8 + 6] / 16000;
    knit[i * 3 + 1] = short[i * 8 + 7] / 16000;
    fold[i] = raw[i * 16 + 7] / 255;
    knit[i * 3 + 2] = raw[i * 16 + 6] / 10000;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(place, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(way, 3));
  g.setAttribute('fold', new THREE.BufferAttribute(fold, 1));
  g.setAttribute('knit', new THREE.BufferAttribute(knit, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/** Cloth: `yarn` tells how high its surface stands in metres, and how light it is. */
function cloth(color: number, yarn: string, knitted: boolean) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${knitted ? 'attribute vec3 knit; attribute float fold; varying vec3 vKnit; varying float vFold;' : ''} varying vec3 vCloth;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${knitted ? 'vKnit = knit; vFold = fold;' : ''} vCloth = position;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCloth; ${knitted ? 'varying vec3 vKnit; varying float vFold;' : ''}
        ${NOISE}
        float yarn(out float shade) { ${yarn} }`,
      )
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\nfloat shade; float high = yarn(shade); diffuseColor.rgb *= max(.3, shade);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a);
          float det = dot(a, r1);
          vec3 grad = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
          grad /= max(1., length(grad) / (abs(det) * .6 + 1e-12));
          normal = normalize(abs(det) * normal - grad);
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// A short down on the cloth catches the light at the edges.
        outgoingLight += diffuseColor.rgb * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * 1.4 * pow(max(0., 1. - abs(dot(normal, normalize(vViewPosition)))), 3.);
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => (knitted ? 'jersey' : 'twill');
  return m;
}
/** Combed cotton in a fine rib, with fine seams where its parts meet. */
const JERSEY = `
  float turn = vKnit.x / .0031, seen = 1. - smoothstep(.22, .6, fwidth(turn)), rib = cos(turn * 6.2832) * seen;
  float seam = vKnit.z, groove = 1. - smoothstep(.0004, .0019, seam);
  float worn = cloud(vCloth.xy * 34. + vCloth.z * 20.) - .5, fleck = cloud(vec2(vKnit.x * 900., vKnit.y * 160.)) - .5;
  shade = (1. + .13 * rib - .42 * groove + .1 * worn + .16 * fleck) * mix(.62, 1.3, smoothstep(.1, .9, vFold));
  return .00026 * rib - .0011 * groove;`;
/** Black cotton twill. */
const TWILL = `
  float turn = (vCloth.y + vCloth.x * .7 + vCloth.z * .7) / .0026, seen = 1. - smoothstep(.22, .6, fwidth(turn)), line = cos(turn * 6.2832) * seen;
  float worn = cloud(vCloth.xy * 26. + vCloth.z * 31.) - .5;
  shade = 1. + .16 * line + .3 * worn;
  return .0001 * line;`;

/**
 * Her face from the side: set back at the bridge of the nose and a little at the mouth, so that nose and
 * chin stand out clearly; the light still falls on it as on a smooth egg. Heights and depths count from the tip of the nose.
 */
function profile(from: THREE.BufferGeometry) {
  const g = from.clone(),
    at = g.attributes.position.clone(),
    { smoothstep } = THREE.MathUtils;
  let nose = 0;
  for (let i = 1; i < at.count; i++) if (at.getZ(i) > at.getZ(nose)) nose = i;
  const tip = at.getY(nose);
  for (let i = 0; i < at.count; i++) {
    const up = (at.getY(i) - tip) * LARGE,
      middle = 1 - smoothstep(Math.abs(at.getX(i)) * LARGE, 0.05, 0.13),
      bridge = smoothstep(up, 0.004, 0.024) * (1 - smoothstep(up, 0.05, 0.12)),
      mouth = smoothstep(-up, 0.026, 0.045) * (1 - smoothstep(-up, 0.07, 0.095));
    at.setZ(i, at.getZ(i) - ((0.0095 * bridge + 0.004 * mouth) * middle) / LARGE);
  }
  g.setAttribute('position', at);
  return g;
}

export function mannequin(still: boolean) {
  const group = new THREE.Group(),
    twill = cloth(0x2a2a2f, TWILL, false),
    // White and without a face, as shop mannequins are.
    white = new THREE.MeshStandardMaterial({
      color: 0xf6f8fc,
      emissive: 0x3c3832,
      roughness: 0.55,
    });
  let asked = false,
    gone = false,
    by = 0,
    rest = 0,
    speed = still ? 0 : 1;
  const load = async () => {
    const [sewn, luna] = await Promise.all([
      fetch(FILE).then((r) => {
        if (!r.ok) throw Error('No shirt');
        return r.arrayBuffer().then(unpack);
      }),
      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync('/models/luna-ps1.glb?v=7')
        .then((file) => file.scene),
    ]);
    if (gone) return;
    const put = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
      const one = new THREE.Mesh(g, m);
      one.castShadow = one.receiveShadow = true;
      group.add(one);
      return one;
    };
    put(sewn, cloth(0x52443a, JERSEY, true));
    luna.updateMatrixWorld(true);
    const large = new THREE.Matrix4().makeScale(LARGE, LARGE, LARGE),
      // Her hands go where the wider sleeves end.
      hand = (side: number) =>
        new THREE.Matrix4()
          .makeTranslation(side * 0.309, 0.69, 0.04)
          .multiply(new THREE.Matrix4().makeRotationZ(side * 0.14))
          .multiply(large)
          .multiply(new THREE.Matrix4().makeTranslation(-side * 0.162, -0.486, 0)),
      about = (x: number, y: number, m: THREE.Matrix4) =>
        new THREE.Matrix4()
          .makeTranslation(x, y, 0)
          .multiply(m)
          .multiply(new THREE.Matrix4().makeTranslation(-x, -y, 0))
          .multiply(large),
      // She stands as on her reference sheet: the head a little to one side, the toes a little out.
      head = about(0, 1.2, new THREE.Matrix4().makeRotationZ(0.1)),
      leg = (side: number) =>
        about(side * 0.075, 0, new THREE.Matrix4().makeRotationY(side * 0.12)),
      v = new THREE.Vector3();
    luna.traverse((o) => {
      const from = o as THREE.Mesh;
      if (!from.isMesh) return;
      const { name } = from,
        cargo = /body_hips|leg_[lr]_(pants|shin|cargo_pocket)/i.test(name),
        held = /wrist_([lr])_hand/i.exec(name);
      if (!cargo && !held && !/luna_head|body_neck|leg_[lr]_(sole|sneaker)/i.test(name)) return;
      const left = /_l_/i.test(name),
        place = new THREE.Matrix4().multiplyMatrices(
          held
            ? hand(left ? 1 : -1)
            : /leg_[lr]_/i.test(name)
              ? leg(left ? 1 : -1)
              : /luna_head/i.test(name)
                ? head
                : large,
          from.matrixWorld,
        );
      if (cargo) {
        // The waist is drawn in, so that the shirt falls over it.
        const g = new THREE.BufferGeometry(),
          at = from.geometry.attributes.position,
          flat = new Float32Array(at.count * 3);
        for (let i = 0; i < at.count; i++) {
          v.fromBufferAttribute(at, i).applyMatrix4(place);
          const waist = 1 - 0.27 * THREE.MathUtils.smoothstep(v.y, 0.42, 0.575);
          v.set(v.x * waist, v.y, v.z * waist).toArray(flat, i * 3);
        }
        g.setAttribute('position', new THREE.BufferAttribute(flat, 3));
        g.setAttribute(
          'normal',
          from.geometry.attributes.normal
            .clone()
            .applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(place)),
        );
        g.setIndex(from.geometry.index);
        put(g, twill);
        return;
      }
      if (/body_neck/i.test(name)) {
        // A fuller neck, that fills the collar, but no wider than before under the jaw.
        const g = from.geometry.clone().applyMatrix4(place),
          at = g.attributes.position;
        for (let i = 0; i < at.count; i++) {
          const x = at.getX(i),
            z = at.getZ(i),
            wide = 1 + 0.75 * (1 - THREE.MathUtils.smoothstep(at.getY(i), 1.12, 1.24)),
            // Down in the shirt it stays under the cloth.
            fit = Math.min(wide, Math.max(1, 0.084 / Math.max(1e-4, Math.hypot(x, z))));
          at.setXYZ(i, x * fit, at.getY(i), z * fit);
        }
        put(g, white);
        // Where it ends, the top of her chest carries on under the collar.
        const chest = put(new THREE.SphereGeometry(1, 32, 24), white);
        chest.scale.set(0.082, 0.075, 0.074);
        chest.position.set(0, 1.135, 0);
        return;
      }
      const shape = /head_face/i.test(name) ? profile(from.geometry) : from.geometry;
      const one = put(shape, held || /head_(face|skull|ear)/i.test(name) ? white : from.material);
      one.matrixAutoUpdate = false;
      one.matrix.copy(place);
      // The strands of her hair, and her fingers, would shade each other in stripes.
      one.receiveShadow = !held && !/luna_head/i.test(name);
    });
  };
  return {
    group,
    twill,
    /** Fetches it, once; without it the stand stays empty. */
    wake() {
      if (asked) return;
      asked = true;
      load().catch(() => {});
    },
    /** A guest turns it by hand. */
    turn(angle: number) {
      by += angle;
      rest = PATIENCE;
    },
    run(dt: number) {
      rest -= dt;
      const go = still || rest > 0 ? 0 : 1;
      speed += (go - speed) * (1 - Math.exp(-dt * 1.6));
      group.rotation.y += speed * dt * ((Math.PI * 2) / TURN);
      const step = still ? by : by * (1 - Math.exp(-dt * 11));
      group.rotation.y += step;
      by -= step;
    },
    dispose() {
      gone = true;
    },
  };
}
