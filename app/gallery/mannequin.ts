import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// The mannequin of the Member Room: Luna as a shop mannequin, white and without a face, in the shirt
// of the house with its prints, cargo trousers, sneakers, glasses and a wig. She is made in Blender (see
// scripts/mannequin/web.py), every garment a mesh of its own on one skeleton, so that hair and
// outfit can be changed later.

const FILE = '/gallery/member/luna.glb?v=1';
/** Seconds for one slow turn, and how long a hand on it keeps it from turning by itself. */
const TURN = 30,
  PATIENCE = 3;

/**
 * The room's light is low and yellow: part of every colour shows by itself, a little cooler, so that
 * dark brown stays brown and grey stays grey. A short down on the cloth catches the light at the edges.
 */
function dressed(m: THREE.MeshStandardMaterial, own: number, down: number) {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `outgoingLight += diffuseColor.rgb * vec3(.86, 1., 1.2) * ${own.toFixed(2)};
      outgoingLight += diffuseColor.rgb * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * ${down.toFixed(2)} * pow(max(0., 1. - abs(dot(normal, normalize(vViewPosition)))), 3.);
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => `dressed ${own} ${down}`;
}

/** Luna as she stands in the Member Room: a scene of her own every time it is asked for. */
export async function fetchLuna(file = FILE) {
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file);
  scene.traverse((o) => {
    const one = o as THREE.SkinnedMesh;
    if (!one.isMesh) return;
    const m = one.material as THREE.MeshStandardMaterial;
    one.castShadow = m.name !== 'Lensa';
    // Shadows would draw edges on the plain white head, and stripes on the hair.
    one.receiveShadow = !/Lensa|Kulit|Rambut/.test(m.name);
    if (m.name === 'Kulit') m.emissive.set(0x1c1a17);
    if (/Kaos|Rib|Kerah/.test(m.name)) dressed(m, 0.12, 0.5);
    if (/Celana|Saku/.test(m.name)) dressed(m, 0, 0.6);
    if (/Rambut|Sepatu/.test(m.name)) dressed(m, 0.08, 0);
    if (m.map) m.map.anisotropy = 8;
  });
  return scene;
}

export function mannequin(still: boolean) {
  const group = new THREE.Group();
  let asked = false,
    gone = false,
    by = 0,
    rest = 0,
    speed = still ? 0 : 1;
  const load = async () => {
    const scene = await fetchLuna();
    if (gone) return;
    group.add(scene);
  };
  return {
    group,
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
