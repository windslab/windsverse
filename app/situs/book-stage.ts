// The menu book of the 3D gallery, taken off its stand: it hangs before the guest, opens as the
// page is scrolled, and its leaves turn under a finger.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { menuBook } from '../gallery/menu-book';
import { GAP, SHEETS, W } from '../gallery/menu-leaf';
import type { BookPage } from '../gallery/menu-pages';

const { lerp } = THREE.MathUtils;
export const LAST_LEAF = SHEETS + 1;

export function bookStage(canvas: HTMLCanvasElement, reduced: boolean) {
  const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(28, 1, 10, 300),
    pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  const lamp = new THREE.DirectionalLight('#fff0d8', 4.2);
  lamp.position.set(-22, 34, 46);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  Object.assign(lamp.shadow.camera, {
    left: -24,
    right: 24,
    top: 20,
    bottom: -20,
    near: 10,
    far: 110,
  });
  lamp.shadow.radius = 5;
  lamp.shadow.normalBias = 0.04;
  // So that the back of a leaf that stands up is not black.
  const beside = new THREE.DirectionalLight('#ffe9cf', 1.1);
  beside.position.set(-60, 4, 14);
  scene.add(lamp, new THREE.HemisphereLight('#ffffff', '#8a7a66', 1.5), beside);

  const plain = new THREE.MeshBasicMaterial(),
    made = menuBook(1, plain, plain, coarse),
    // Foot, body and neck of the stand, then the desk: two boards and the book itself.
    book = made.group.children[3].children[2],
    pivot = new THREE.Group();
  pivot.add(book);
  scene.add(pivot);
  made.prepare();

  let width = 1,
    height = 1,
    narrow = false,
    /** On a phone one page fills the screen: -1 the left one, 1 the right one. */
    side: -1 | 1 = 1,
    eye = 0,
    rise = 0,
    leanX = 0,
    leanY = 0,
    wantX = 0,
    wantY = 0,
    before = 0;
  const ray = new THREE.Raycaster();
  return {
    get leaf() {
      return made.leaf;
    },
    get side() {
      return side;
    },
    get narrow() {
      return narrow;
    },
    fill: (pages: BookPage[]) => made.fill(pages),
    /** One step forward or back: a leaf, or on a phone first the other page. */
    step(by: 1 | -1) {
      const leaf = made.leaf;
      if (narrow && leaf > 0) {
        if (by > 0 && side < 0) return void (side = 1);
        if (by < 0 && side > 0 && leaf > 1) return void (side = -1);
      }
      if (leaf + by < 0 || leaf + by > LAST_LEAF) return;
      made.turn(leaf + by);
      // Forward one goes on reading at the left; the first page is at the right of the cover.
      side = by > 0 && leaf > 0 ? -1 : 1;
    },
    turn(to: number) {
      made.turn(to);
      side = 1;
    },
    drag: (by: number) => made.drag(by),
    drop: () => made.drop(),
    /** The side of the book under the pointer: -1, 1, or 0 beside it. */
    hit(x: number, y: number) {
      ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera);
      const at = ray.intersectObject(made.reach)[0];
      if (!at) return 0;
      if (!made.leaf) return 1;
      return made.reach.worldToLocal(at.point).x > 0 ? 1 : -1;
    },
    lean(x: number, y: number) {
      wantX = x;
      wantY = y;
    },
    /** How far it has come in, 0 to 1. */
    arrive(to: number) {
      rise = to;
    },
    draw(t: number) {
      const dt = Math.min(0.05, Math.max(0, t - before)),
        ease = reduced ? 1 : 1 - Math.exp(-dt * 6);
      before = t;
      made.move(dt, reduced);
      const open = made.open,
        half = GAP + W / 2;
      eye += ((narrow && made.leaf ? side * half : 0) - eye) * ease;
      leanX += (wantX - leanX) * ease;
      leanY += (wantY - leanY) * ease;
      book.position.x = lerp(-half, 0, open);
      const away = 1 - rise;
      pivot.rotation.set(
        -0.16 + leanY * 0.1 - away * 0.9,
        leanX * 0.16 + lerp(0.42, 0, open) + away * 1.5,
        away * -0.35,
      );
      pivot.position.set(
        0,
        -away * 16 + (reduced ? 0 : Math.sin(t * 0.9) * 0.22 * (1 - open * 0.6)),
        0,
      );
      // As near as the open book, one page, or the closed cover allows.
      const aspect = width / height,
        need = (w: number, h: number) =>
          Math.max(h, w / aspect) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)),
        shut = need(21, 27),
        read = narrow ? need(17.4, 24.5) : need(35, 30.5);
      camera.position.set(eye, 0, lerp(shut, read, open) + 2 + Math.sin(Math.PI * open) * 16);
      camera.lookAt(eye, 0, 0);
      renderer.render(scene, camera);
    },
    resize() {
      width = canvas.clientWidth || 1;
      height = canvas.clientHeight || 1;
      narrow = width / height < 0.95;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    dispose() {
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const m of [mesh.material ?? []].flat()) {
          for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
          m.dispose();
        }
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
export type BookStage = ReturnType<typeof bookStage>;
