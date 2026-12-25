// Two leaves of glass in a slim black frame, for the doorway of the acoustic stage. They open into
// the room and rest against its sides.
import * as THREE from 'three';
import { RADIUS } from './building';

/** `w` and `h`: the doorway; its wooden frame takes `lap` of it on every side. */
export function glassDoor(w: number, h: number, coarse: boolean, lap = 0.05) {
  const group = new THREE.Group(),
    wide = w / 2 - lap - 0.006,
    high = h - lap - 0.008,
    r = RADIUS - lap,
    rail = 0.036,
    deep = 0.036,
    foot = 0.016,
    leaves: THREE.Group[] = [],
    metal = new THREE.MeshStandardMaterial({ color: 0x191a19, roughness: 0.46, metalness: 0.55 }),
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
  x.fillStyle = 'rgba(226,236,230,.055)';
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

  const frame = outline(0);
  frame.holes.push(new THREE.Path(outline(rail).getPoints(20)));
  const bars = new THREE.ExtrudeGeometry(frame, {
      depth: deep - 0.008,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelOffset: -0.004,
      bevelSegments: 2,
      curveSegments: 20,
    }).translate(0, 0, -deep / 2 + 0.004),
    pane = new THREE.ShapeGeometry(outline(rail - 0.006), 20),
    uv = pane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / wide, uv.getY(i) / high);
  const pull = new THREE.CylinderGeometry(0.0105, 0.0105, 0.62, 20),
    post = new THREE.CylinderGeometry(0.006, 0.006, 0.05, 12).rotateX(Math.PI / 2),
    pin = new THREE.CylinderGeometry(0.011, 0.011, 0.11, 14);

  for (const side of [-1, 1]) {
    const leaf = new THREE.Group(),
      made = new THREE.Group();
    leaf.position.x = side * wide;
    // The right leaf is the left one turned to face the other way.
    if (side > 0) made.rotation.y = Math.PI;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, px = 0, py = 0, pz = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(px, py, pz);
      made.add(one);
      return one;
    };
    add(bars, metal).castShadow = true;
    add(pane, glass).renderOrder = 6;
    for (const face of [-1, 1]) {
      add(pull, brass, wide - 0.095, 1.06, face * 0.052);
      for (const y of [0.82, 1.3]) add(post, brass, wide - 0.095, y, face * 0.028);
    }
    for (const y of [0.28, high - r - 0.12]) add(pin, metal, 0.004, y, -deep * 0.62);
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
