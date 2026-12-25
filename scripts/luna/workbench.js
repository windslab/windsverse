// Luna's workbench: shows the model from all sides and hands out the finished files (`files()`).
// Bundle with `npx esbuild scripts/luna/workbench.js --bundle`, open it in a page of its own, save
// what `files()` returns, then run each .glb through `node scripts/luna/pack.mjs in.glb out.glb`.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildLuna } from './model.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
document.body.style.margin = 0;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#e9e1d6');
scene.add(new THREE.HemisphereLight('#fff3e6', '#c9a98f', 2.3));
const key = new THREE.DirectionalLight('#ffeeda', 1.7);
key.position.set(1.2, 2.4, 2.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4 });
key.shadow.normalBias = 0.004;
scene.add(key);
const rim = new THREE.DirectionalLight('#ffb27a', 1.6);
rim.position.set(2.2, 1.6, -2);
scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.16 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const luna = buildLuna();
scene.add(luna);
let tris = 0;
luna.traverse((n) => n.isMesh && (tris += (n.geometry.index ?? n.geometry.attributes.position).count / 3));

/** Draws her turned by `turn`, `size` units high around (x, y). */
window.show = (turn = 0, x = 0, y = 0.6, size = 1.4, w = 1240, h = 776) => {
  renderer.setPixelRatio(1);
  renderer.setSize(w, h);
  luna.rotation.y = turn;
  const camera = new THREE.PerspectiveCamera(16, w / h, 0.05, 40),
    far = size / 2 / Math.tan((8 * Math.PI) / 180);
  camera.position.set(x, y + far * 0.05, far);
  camera.lookAt(x, y, 0);
  renderer.render(scene, camera);
  return tris;
};
/** Next to the design sheet: `views` are [turn, tilt, picture]; the pictures are only on this Mac. */
window.beside = async (views, y = 0.955, size = 0.585) => {
  window.sheet(views.map((v) => v[0]), 0, y, size, views.map((v) => v[1]), 388);
  document.querySelectorAll('img').forEach((n) => n.remove());
  renderer.domElement.style.cssText = 'height:388px;width:1240px';
  for (const [, , name] of views) {
    const img = new Image();
    img.src = name;
    img.style.cssText = `width:${1240 / views.length}px;height:388px;object-fit:contain;background:#e9e1d6`;
    document.body.append(img);
    await img.decode();
  }
};
/** Several turns side by side. */
window.sheet = (turns, x, y, size, tilts = [], H = 776) => {
  const W = 1240;
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.setScissorTest(true);
  turns.forEach((t, i) => {
    const w = W / turns.length,
      camera = new THREE.PerspectiveCamera(16, w / H, 0.05, 40),
      far = size / 2 / Math.tan((8 * Math.PI) / 180);
    luna.rotation.y = t;
    luna.getObjectByName('Luna_Head').rotation.z = tilts[i] ?? 0;
    camera.position.set(x, y + far * 0.05, far);
    camera.lookAt(x, y, 0);
    renderer.setViewport(i * w, 0, w, H);
    renderer.setScissor(i * w, 0, w, H);
    renderer.render(scene, camera);
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, W, H);
  return tris;
};
/** Smaller numbers where nobody sees the difference: normals in bytes, plain shades too. */
function pack(root) {
  root.traverse((n) => {
    if (!n.isMesh) return;
    const { normal, color } = n.geometry.attributes,
      small = (from, Type, top) => {
        const to = new THREE.BufferAttribute(new Type(from.count * 3), 3, true);
        for (let i = 0; i < from.array.length; i++) to.array[i] = Math.round(from.array[i] * top);
        return to;
      };
    n.geometry.setAttribute('normal', small(normal, Int8Array, 127));
    if (color.array.every((x) => x <= 1.0001)) n.geometry.setAttribute('color', small(color, Uint8Array, 255));
  });
  return root;
}
window.files = async () => {
  const glb = async (guest) => new Blob([await new GLTFExporter().parseAsync(pack(buildLuna(guest)), { binary: true })]);
  window.show(0.5, 0, 0.6, 1.46, 1000, 1120);
  const picture = await new Promise((done) => renderer.domElement.toBlob(done, 'image/webp', 0.9));
  return { 'luna-ps1.glb': await glb(false), 'luna-guest.glb': await glb(true), 'luna-ps1-preview.webp': picture };
};
/** Swaps in the visitors' body, to look at. */
window.guest = () => {
  luna.clear();
  luna.add(buildLuna(true));
};
window.show();
