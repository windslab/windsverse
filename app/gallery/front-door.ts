import * as THREE from 'three';

// The round front door, one solid wheel of planks with a sign (W and V, interlaced) carved faintly
// across all of it, and the bulb that lights it.

const THICK = 0.13;

/**
 * The sign on the door: a wide W and a tall V in one even line, woven through each other. Their
 * tips all lie on one circle, just inside the edge of the door. `r` is the door's radius in pixels.
 */
function sign(x: CanvasRenderingContext2D, r: number) {
  const rim = 0.87,
    // Tips are given by their direction from the middle of the door, in degrees.
    tip = (deg: number) =>
      [
        Math.cos((deg * Math.PI) / 180) * rim * r,
        -Math.sin((deg * Math.PI) / 180) * rim * r,
      ] as const,
    line = 0.058 * r,
    w = new Path2D(),
    v = new Path2D(),
    arm = (path: Path2D, side: number, bend: [number, number], to: readonly [number, number]) =>
      path.quadraticCurveTo(side * bend[0] * r, -bend[1] * r, to[0], to[1]);
  // The outer arms open like a cup; the inner ones meet in a point.
  w.moveTo(...tip(154));
  arm(w, -1, [0.5, -0.12], tip(246));
  w.lineTo(0, -0.27 * r);
  w.lineTo(...tip(294));
  arm(w, 1, [0.5, -0.12], tip(26));
  v.moveTo(...tip(119));
  arm(v, -1, [0.16, 0.02], tip(270));
  arm(v, 1, [0.16, 0.02], tip(61));
  const draw = (path: Path2D, gap: boolean) => {
    if (gap) {
      x.globalCompositeOperation = 'destination-out';
      x.lineWidth = line * 1.95;
      x.stroke(path);
      x.globalCompositeOperation = 'source-over';
    }
    x.lineWidth = line;
    x.stroke(path);
  };
  x.lineJoin = 'miter';
  x.miterLimit = 6;
  draw(w, false);
  draw(v, true);
  // On the right the W comes back over the V.
  x.save();
  x.beginPath();
  x.rect(0.06 * r, -0.12 * r, 0.3 * r, 0.62 * r);
  x.clip();
  draw(w, true);
  x.restore();
  // A fine ring through all the tips holds the letters together.
  x.lineWidth = line * 0.42;
  x.beginPath();
  x.arc(0, 0, rim * r, 0, Math.PI * 2);
  x.stroke();
}

/** Planks and the carved sign, drawn once for the whole door: its colour and its relief. */
function carvedMaps(r: number, wood: HTMLCanvasElement, size: number) {
  const make = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
    },
    px = size / (r * 2),
    [face, f] = make(),
    [, x] = make();
  // Upright planks. The wood picture has its grain along x and covers 2.6 by 1.1 metres.
  const joints = [-1, -0.62, -0.21, 0.24, 0.6, 1].map((v) => (v + 1) * r * px);
  joints.slice(0, -1).forEach((from, i) => {
    const w = joints[i + 1] - from,
      tone = [0, 0.13, 0.03, 0.1, 0.05][i];
    f.save();
    f.beginPath();
    f.rect(from, 0, w, size);
    f.clip();
    f.translate(from, 0);
    f.rotate(Math.PI / 2);
    for (let a = -1; a < 2; a++)
      for (let b = 0; b < 3; b++)
        f.drawImage(
          wood,
          (a * 2.6 + i * 0.77) * px,
          -(b * 1.1 + 1.1 - i * 0.31) * px,
          2.6 * px,
          1.1 * px,
        );
    f.restore();
    f.fillStyle = `rgba(20,9,4,${tone})`;
    f.fillRect(from, 0, w, size);
    if (i) {
      f.fillStyle = 'rgba(14,7,4,.6)';
      f.fillRect(from - 0.004 * px, 0, 0.008 * px, size);
    }
  });

  x.translate(size / 2, size / 2);
  sign(x, r * px);

  // How far every point of the letter is from its outline: a chisel goes deepest in the middle.
  const letter = x.getImageData(0, 0, size, size).data,
    depth = new Float32Array(size * size);
  for (let i = 0; i < depth.length; i++) depth[i] = letter[i * 4 + 3] > 127 ? 1e6 : 0;
  const near = (i: number, j: number, far: number) => {
    if (depth[j] + far < depth[i]) depth[i] = depth[j] + far;
  };
  for (let y = 1; y < size - 1; y++)
    for (let i = y * size + 1; i < (y + 1) * size - 1; i++)
      if (depth[i]) {
        near(i, i - 1, 1);
        near(i, i - size, 1);
        near(i, i - size - 1, 1.414);
        near(i, i - size + 1, 1.414);
      }
  for (let y = size - 2; y > 0; y--)
    for (let i = (y + 1) * size - 2; i > y * size; i--)
      if (depth[i]) {
        near(i, i + 1, 1);
        near(i, i + size, 1);
        near(i, i + size + 1, 1.414);
        near(i, i + size - 1, 1.414);
      }
  const color = f.getImageData(0, 0, size, size),
    [relief, n] = make(),
    normal = n.createImageData(size, size),
    height = new Float32Array(size * size);
  for (let i = 0; i < depth.length; i++) {
    const d = depth[i] / px,
      c = color.data,
      // A shallow cut with sloping sides: only the light from above gives it away.
      deep = Math.min(1, d / 0.04);
    height[i] = ((c[i * 4] + c[i * 4 + 1]) / 255) * 0.0035 - deep * 0.012;
    const shade = 1 - deep * 0.25;
    for (let k = 0; k < 3; k++) c[i * 4 + k] *= shade;
  }
  for (let y = 0; y < size; y++)
    for (let q = 0; q < size; q++) {
      const i = y * size + q,
        dx = (height[i + (q < size - 1 ? 1 : 0)] - height[i - (q ? 1 : 0)]) * px * 0.5,
        dy = (height[i - (y ? size : 0)] - height[i + (y < size - 1 ? size : 0)]) * px * 0.5,
        s = 1 / Math.hypot(dx, dy, 1);
      normal.data[i * 4] = 128 - dx * s * 127;
      normal.data[i * 4 + 1] = 128 - dy * s * 127;
      normal.data[i * 4 + 2] = 128 + s * 127;
      normal.data[i * 4 + 3] = 255;
    }
  f.putImageData(color, 0, 0);
  n.putImageData(normal, 0, 0);
  const map = new THREE.CanvasTexture(face),
    normalMap = new THREE.CanvasTexture(relief);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = normalMap.anisotropy = 8;
  return { map, normalMap };
}

/** The wheel. Its centre is the origin. */
export function wheelDoor(r: number, wood: THREE.MeshStandardMaterial, size: number) {
  const group = new THREE.Group(),
    face = new THREE.MeshStandardMaterial({
      ...carvedMaps(r, wood.map!.image as HTMLCanvasElement, size),
      roughness: 0.56,
      side: THREE.DoubleSide,
      dithering: true,
    }),
    b = 0.014,
    deep = THICK / 2;
  for (const side of [1, -1]) {
    const line = [
      [r, 0],
      [r, deep - b],
      [r - b * 0.3, deep - b * 0.3],
      [r - b, deep],
      [r - b * 1.4, deep],
      [0, deep],
    ].map(([at, up]) => new THREE.Vector2(at, up * side));
    if (side < 0) line.reverse();
    const g = new THREE.LatheGeometry(line, 128);
    // Lathes turn around y; the door's axis is z. The sign reads the right way from both sides.
    g.rotateX(Math.PI / 2);
    const p = g.attributes.position,
      uv = g.attributes.uv;
    for (let k = 0; k < p.count; k++)
      uv.setXY(k, 0.5 + (side * p.getX(k)) / (r * 2), 0.5 + p.getY(k) / (r * 2));
    const half = new THREE.Mesh(g, face);
    half.castShadow = half.receiveShadow = true;
    group.add(half);
  }
  return group;
}

/** An old filament bulb on a long cord. The cord hangs from y = `long`, the bulb's heart is at 0. */
export function edisonBulb(long: number, glow: THREE.Texture) {
  const group = new THREE.Group(),
    add = (g: THREE.BufferGeometry, m: THREE.Material, y = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.y = y;
      group.add(one);
      return one;
    },
    black = new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.6 }),
    brass = new THREE.MeshStandardMaterial({ color: 0xb98a45, roughness: 0.32, metalness: 0.9 }),
    lathe = (points: number[][]) =>
      new THREE.LatheGeometry(
        new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40),
        36,
      );
  add(new THREE.CylinderGeometry(0.011, 0.011, long - 0.42, 8), black, 0.42 + (long - 0.42) / 2);
  add(
    lathe([
      [0.012, 0.47],
      [0.03, 0.45],
      [0.062, 0.42],
      [0.07, 0.36],
      [0.07, 0.3],
    ]),
    black,
  );
  add(new THREE.CylinderGeometry(0.066, 0.06, 0.1, 28), brass, 0.265);
  for (const y of [0.235, 0.265, 0.295])
    add(new THREE.TorusGeometry(0.066, 0.006, 6, 28).rotateX(Math.PI / 2), brass, y);
  const glass = add(
    lathe([
      [0.052, 0.225],
      [0.062, 0.17],
      [0.108, 0.07],
      [0.134, -0.03],
      [0.118, -0.12],
      [0.06, -0.175],
      [0, -0.188],
    ]),
    new THREE.MeshStandardMaterial({
      color: 0xc9772a,
      emissive: 0xff7a1e,
      emissiveIntensity: 0.5,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glass.renderOrder = 4;
  // The filament: one wire, up and down around a glass stem.
  add(new THREE.CylinderGeometry(0.008, 0.014, 0.2, 10), brass, 0.12);
  const wire: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 1.85;
    wire.push(new THREE.Vector3(Math.cos(a) * 0.056, i % 2 ? 0.075 : -0.095, Math.sin(a) * 0.056));
  }
  add(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(wire, false, 'catmullrom', 0.25),
      220,
      0.0048,
      6,
    ),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 1.7, 0.4) }),
  );
  const halos = [
    [0.6, 0.45, 0xff9440],
    [2.2, 0.16, 0xff8a35],
  ].map(([size, opacity, color]) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    s.scale.setScalar(size);
    s.renderOrder = 5;
    group.add(s);
    return s;
  });
  return { group, halos };
}
