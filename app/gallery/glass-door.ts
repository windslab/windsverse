// Two leaves of thick glass without a frame, for the doorway of the acoustic stage: only their
// polished edges, the clamps they hang from and the handles show. They open into the room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RADIUS } from './building';

/** `w` and `h`: the doorway; its wooden frame takes `lap` of it on every side. */
export function glassDoor(w: number, h: number, coarse: boolean, lap = 0.05) {
  const group = new THREE.Group(),
    wide = w / 2 - lap - 0.006,
    high = h - lap - 0.008,
    r = RADIUS - lap,
    // As thick as toughened glass that has to carry itself.
    deep = 0.02,
    foot = 0.012,
    leaves: THREE.Group[] = [],
    metal = new THREE.MeshStandardMaterial({ color: 0x2a2a29, roughness: 0.36, metalness: 0.7 }),
    brass = new THREE.MeshStandardMaterial({ color: 0xa9864c, roughness: 0.34, metalness: 0.85 }),
    // A leaf from its hinge at x = 0 to the middle of the doorway; round where the frame is.
    outline = (off: number) => {
      const s = new THREE.Shape(),
        bend = r - off,
        top = high - off;
      s.moveTo(off, foot + off);
      s.lineTo(wide - 0.003 - off, foot + off);
      s.lineTo(wide - 0.003 - off, top);
      s.lineTo(off + bend, top);
      s.absarc(off + bend, top - bend, bend, Math.PI / 2, Math.PI, false);
      s.closePath();
      return s;
    };
  // The glass is hardly there: a slanting shimmer, and fine etched lines at the height of a hand.
  const c = document.createElement('canvas');
  c.width = coarse ? 256 : 512;
  c.height = c.width * 2;
  const x = c.getContext('2d')!;
  x.scale(c.width / 256, c.width / 256);
  x.fillStyle = 'rgba(206,228,217,.085)';
  x.fillRect(0, 0, 256, 512);
  for (const [at, size, light] of [
    [120, 70, 0.085],
    [215, 18, 0.07],
    [400, 110, 0.06],
  ]) {
    const slant = x.createLinearGradient(0, at, size * 0.8, at + size);
    slant.addColorStop(0, 'rgba(255,255,255,0)');
    slant.addColorStop(0.3, `rgba(255,255,255,${light})`);
    slant.addColorStop(0.7, `rgba(255,255,255,${light})`);
    slant.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = slant;
    x.fillRect(0, 0, 256, 512);
  }
  x.fillStyle = 'rgba(255,255,255,.34)';
  for (const y of [296, 302, 308]) x.fillRect(0, y, 256, 1.6);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const glass = new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // One looks along the glass there, and its green shows.
  const edge = new THREE.MeshStandardMaterial({
    color: 0xa9d3c0,
    emissive: 0x1f4335,
    emissiveIntensity: 0.55,
    roughness: 0.18,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  map.repeat.set(1 / wide, 1 / high);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const bevel = 0.0025,
    slab = new THREE.ExtrudeGeometry(outline(0), {
      depth: deep - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 2,
      curveSegments: 28,
    }).translate(0, 0, -deep / 2 + bevel);
  const pull = new THREE.CylinderGeometry(0.0105, 0.0105, 0.62, 20),
    post = new THREE.CylinderGeometry(0.006, 0.006, 0.05, 12).rotateX(Math.PI / 2),
    clamp = new RoundedBoxGeometry(0.075, 0.115, deep + 0.022, 3, 0.005),
    bolt = new THREE.CylinderGeometry(0.011, 0.011, deep + 0.03, 20).rotateX(Math.PI / 2);

  for (const side of [-1, 1]) {
    const leaf = new THREE.Group(),
      made = new THREE.Group();
    leaf.position.x = side * wide;
    // The right leaf is the left one turned to face the other way.
    if (side > 0) made.rotation.y = Math.PI;
    const add = (
      g: THREE.BufferGeometry,
      m: THREE.Material | THREE.Material[],
      px = 0,
      py = 0,
      pz = 0,
    ) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(px, py, pz);
      made.add(one);
      return one;
    };
    add(slab, [glass, edge]).renderOrder = 6;
    for (const face of [-1, 1]) {
      add(pull, brass, wide - 0.095, 1.06, face * 0.055);
      for (const y of [0.82, 1.3]) add(post, brass, wide - 0.095, y, face * 0.031);
    }
    for (const y of [0.3, high - r - 0.16]) {
      add(clamp, metal, 0.03, y).castShadow = true;
      add(bolt, brass, 0.043, y);
    }
    leaf.add(made);
    leaves.push(leaf);
    group.add(leaf);
  }
  return {
    group,
    /** 0: shut, 1: as wide open as they go. */
    open(t: number) {
      leaves[0].rotation.y = t * 2.2;
      leaves[1].rotation.y = -t * 2.2;
    },
    dispose: () => map.dispose(),
  };
}
