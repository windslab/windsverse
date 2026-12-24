import * as THREE from 'three';

// The round front door is a puzzle: a disc and three rings, one in the other, with a sign
// (W and V, interlaced) carved faintly across all of them. Closed, the parts line up; as the door unlocks each
// part turns its own way and the letter falls apart.

const THICK = 0.13;

const SYMBOL = { width: 1200, height: 1200, middle: 610 };
/** The sign on the door: a W and a V woven into each other, with a scroll at every end. */
function symbol() {
  const make = () => {
      const c = document.createElement('canvas');
      c.width = SYMBOL.width;
      c.height = SYMBOL.height;
      return [c, c.getContext('2d')!] as const;
    },
    [half, h] = make(),
    [whole, w] = make();
  type Point = [number, number];
  // A line of the pen through chained Bézier curves, thick in the middle and thin at the ends.
  const pen = (from: Point, curves: [Point, Point, Point][], thick: number[], gap = 0) => {
    const dots: [number, number][] = [];
    let start = from;
    for (const [a, b, end] of curves) {
      for (let i = 0; i <= 160; i++) {
        const t = i / 160,
          s = 1 - t,
          at = (k: 0 | 1) =>
            s ** 3 * start[k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t ** 3 * end[k];
        dots.push([at(0), at(1)]);
      }
      start = end;
    }
    const draw = (extra: number) => {
      h.beginPath();
      dots.forEach(([a, b], i) => {
        const v = (i / (dots.length - 1)) * (thick.length - 1),
          k = Math.min(thick.length - 2, Math.floor(v)),
          r = (thick[k] + (thick[k + 1] - thick[k]) * (v - k)) / 2 + extra;
        h.moveTo(a + r, b);
        h.arc(a, b, r, 0, 7);
      });
      h.fill();
    };
    if (gap) {
      h.globalCompositeOperation = 'destination-out';
      draw(gap);
      h.globalCompositeOperation = 'source-over';
    }
    draw(0);
  };
  // Left half only; the right one is its mirror image.
  // The wing: up from the foot, over the top and into a scroll.
  pen(
    [345, 985],
    [
      [
        [410, 900],
        [442, 790],
        [460, 700],
      ],
      [
        [486, 590],
        [486, 490],
        [474, 420],
      ],
      [
        [446, 255],
        [356, 146],
        [240, 146],
      ],
      [
        [128, 146],
        [72, 232],
        [72, 325],
      ],
      [
        [72, 438],
        [140, 486],
        [208, 486],
      ],
      [
        [276, 486],
        [308, 436],
        [306, 388],
      ],
      [
        [304, 342],
        [272, 316],
        [236, 322],
      ],
    ],
    [20, 34, 44, 40, 28, 38, 44, 36, 34, 30, 14],
  );
  // The foot of the inner arch, ending in a scroll too.
  const arch: [Point, Point, Point][] = [
    [
      [590, 720],
      [545, 800],
      [494, 868],
    ],
    [
      [424, 960],
      [344, 1010],
      [268, 1010],
    ],
    [
      [184, 1010],
      [130, 944],
      [130, 868],
    ],
    [
      [130, 796],
      [180, 756],
      [238, 758],
    ],
    [
      [298, 760],
      [326, 806],
      [304, 858],
    ],
  ];
  pen([611, 606], arch, [22, 36, 40, 34, 38, 32, 30, 14]);
  // The long stroke of the V goes over the wing and under the arch.
  pen(
    [150, 262],
    [
      [
        [140, 214],
        [186, 194],
        [226, 200],
      ],
      [
        [290, 210],
        [318, 262],
        [336, 306],
      ],
      [
        [430, 550],
        [520, 780],
        [611, 1050],
      ],
    ],
    [34, 22, 30, 42, 44, 42, 34],
    13,
  );
  h.save();
  h.beginPath();
  h.arc(521, 805, 74, 0, 7);
  h.clip();
  pen([611, 606], arch, [22, 36, 40, 34, 38, 32, 30, 14], 13);
  h.restore();
  // Between the wings: a bar and a small spear.
  h.fillRect(512, 562, 99, 26);
  h.beginPath();
  h.moveTo(611, 300);
  h.quadraticCurveTo(584, 356, 598, 400);
  h.lineTo(592, 548);
  h.lineTo(611, 548);
  h.fill();

  w.beginPath();
  w.rect(0, 0, 611.5, SYMBOL.height);
  w.save();
  w.clip();
  w.drawImage(half, 0, 0);
  w.restore();
  w.translate(1222, 0);
  w.scale(-1, 1);
  w.beginPath();
  w.rect(0, 0, 611.5, SYMBOL.height);
  w.clip();
  w.drawImage(half, 0, 0);
  return whole;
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

  x.setTransform(px * 0.00262, 0, 0, px * 0.00262, size / 2, size / 2);
  x.translate(-611, -SYMBOL.middle);
  x.drawImage(symbol(), 0, 0);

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

/** Its centre is the origin. `turn` runs from 0, the sign whole, to 1, all parts turned away. */
export function puzzleDoor(r: number, wood: THREE.MeshStandardMaterial, size: number) {
  const group = new THREE.Group(),
    face = new THREE.MeshStandardMaterial({
      ...carvedMaps(r, wood.map!.image as HTMLCanvasElement, size),
      roughness: 0.56,
      side: THREE.DoubleSide,
      dithering: true,
    }),
    edges = [0, 0.56, 1.03, 1.5, r],
    turns = [2.5, -1.45, 0.85, 0],
    slides = [0.045, -0.03, 0.02, 0],
    b = 0.008,
    deep = THICK / 2;
  const parts = turns.map((_, i) => {
    const inner = edges[i] + (i ? 0.002 : 0),
      outer = edges[i + 1] - 0.002,
      part = new THREE.Group();
    for (const side of [1, -1]) {
      const line = [
        [outer, 0],
        [outer, deep - b],
        [outer - b * 0.3, deep - b * 0.3],
        [outer - b, deep],
        [outer - b * 1.4, deep],
        ...(i
          ? [
              [inner + b * 1.4, deep],
              [inner + b, deep],
              [inner + b * 0.3, deep - b * 0.3],
              [inner, deep - b],
              [inner, 0],
            ]
          : [[0, deep]]),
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
      part.add(half);
    }
    group.add(part);
    return part;
  });
  return {
    group,
    turn(t: number) {
      parts.forEach((part, i) => {
        part.rotation.z = turns[i] * t;
        part.position.z = slides[i] * Math.min(1, t * 3);
      });
    },
  };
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
    [0.6, 0.45, 0xffb560],
    [2.2, 0.16, 0xffa650],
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
