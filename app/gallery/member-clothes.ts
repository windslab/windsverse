import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// The clothes on the rail of the Member Room. Each is a flat cut, filled a little and creased; what
// is sewn or printed on it is drawn on one sheet that all of them share. In the frame of a garment
// the front looks along +z and its neck is at y = 0.3.

type Cut = 'tee' | 'long';
type Garment = {
  cut: Cut;
  base: string;
  /** What is drawn on it, in metres, with y up. */
  draw?: (x: CanvasRenderingContext2D) => void;
  rib?: string;
  collar?: boolean;
  hood?: boolean;
};

const CUTS: Record<Cut, [number, number][]> = {
  tee: [
    [0.062, 0.3],
    [0.1, 0.295],
    [0.185, 0.262],
    [0.262, 0.105],
    [0.196, 0.066],
    [0.18, 0.115],
    [0.183, -0.1],
    [0.19, -0.36],
  ],
  long: [
    [0.062, 0.3],
    [0.1, 0.295],
    [0.19, 0.262],
    [0.238, 0.2],
    [0.268, 0.05],
    [0.285, -0.16],
    [0.284, -0.25],
    [0.232, -0.255],
    [0.222, -0.1],
    [0.2, 0.04],
    [0.18, 0.12],
    [0.184, -0.1],
    [0.186, -0.345],
  ],
};
/** Where a garment lies in its field of the sheet. */
const FIELD = 0.7,
  LEFT = -0.35,
  LOW = -0.385;

/** A cut laid flat and filled a little, 0.56 m from sleeve to sleeve. */
function filledCut(cut: Cut, coarse: boolean, own: number) {
  const half = CUTS[cut],
    hem = half[half.length - 1][1],
    inside = (x: number, y: number) => {
      const ax = Math.abs(x);
      let hit = false;
      const ring: [number, number][] = [[0, 0.255], [0.035, 0.263], ...half, [0, hem]];
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i],
          [xj, yj] = ring[j];
        if (yi > y !== yj > y && ax < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    },
    s = new THREE.Shape();
  s.moveTo(-half[half.length - 1][0], hem);
  for (const [x, y] of [...half].reverse()) s.lineTo(x, y);
  s.quadraticCurveTo(0.045, 0.255, 0, 0.253);
  s.quadraticCurveTo(-0.045, 0.255, -0.062, 0.3);
  for (const [x, y] of half) s.lineTo(-x, y);
  const step = coarse ? 0.0195 : 0.011,
    points: number[] = [],
    known = new Map<string, number>(),
    index: number[] = [],
    edge = s.getPoints(8),
    /** The nearest place on the edge, and how far it is. */
    near = (x: number, y: number) => {
      let [bx, by, d] = [x, y, 1];
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i],
          dx = edge[i + 1].x - a.x,
          dy = edge[i + 1].y - a.y,
          t = THREE.MathUtils.clamp(
            ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1),
            0,
            1,
          ),
          [qx, qy] = [a.x + dx * t, a.y + dy * t],
          e = Math.hypot(x - qx, y - qy);
        if (e < d) [bx, by, d] = [qx, qy, e];
      }
      return [bx, by, d];
    },
    filled = (i: number, j: number) => inside((i + 0.5) * step, (j + 0.5) * step),
    vertex = (i: number, j: number) => {
      const key = i + ',' + j,
        old = known.get(key);
      if (old !== undefined) return old;
      let [x, y] = [i * step, j * step];
      const rim = !(filled(i, j) && filled(i - 1, j) && filled(i, j - 1) && filled(i - 1, j - 1)),
        [bx, by, d] = near(x, y);
      if (rim) [x, y] = [bx, by];
      const sleeve = Math.abs(x) > 0.2,
        full = rim ? 0 : Math.min(1, d / (sleeve ? 0.03 : 0.075)),
        // Long soft folds that open towards the hem, a few shallow ones in the bend of the arm.
        drape = sleeve
          ? 0.0035 * Math.sin(y * 60 + own * 3 + Math.abs(x) * 20)
          : 0.013 *
            Math.sin(x * 30 + own * 2 + 1.6 * Math.sin(y * 4 + own) + 1.2 * Math.sin(x * 9 - own)) *
            THREE.MathUtils.smoothstep(0.2 - y, 0, 0.55);
      points.push(x, y, Math.sqrt(1 - (1 - full) ** 2) * ((sleeve ? 0.026 : 0.034) + drape));
      known.set(key, points.length / 3 - 1);
      return points.length / 3 - 1;
    },
    [m, n] = [Math.ceil(0.32 / step), Math.ceil(0.4 / step)];
  for (let j = -n; j < n; j++)
    for (let i = -m; i < m; i++)
      if (filled(i, j)) {
        const [a, b, c, d] = [
          vertex(i, j),
          vertex(i + 1, j),
          vertex(i + 1, j + 1),
          vertex(i, j + 1),
        ];
        index.push(a, b, c, a, c, d);
      }
  // The cloth lies smooth: every point settles between its neighbours, all but the edge.
  const count = points.length / 3,
    sum = new Float32Array(count),
    beside = new Float32Array(count);
  for (let turn = 0; turn < (coarse ? 5 : 12); turn++) {
    sum.fill(0);
    beside.fill(0);
    for (let i = 0; i < index.length; i += 3)
      for (const [a, b] of [
        [index[i], index[i + 1]],
        [index[i + 1], index[i + 2]],
        [index[i + 2], index[i]],
      ]) {
        sum[a] += points[b * 3 + 2];
        sum[b] += points[a * 3 + 2];
        beside[a]++;
        beside[b]++;
      }
    for (let i = 0; i < count; i++)
      if (points[i * 3 + 2] > 0)
        points[i * 3 + 2] += (sum[i] / beside[i] - points[i * 3 + 2]) * 0.7;
  }
  const front = new THREE.BufferGeometry();
  front.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  front.setIndex(index);
  const back = front.clone().scale(1, 1, -0.7),
    order = back.index!;
  for (let i = 0; i < order.count; i += 3) {
    const a = order.getX(i);
    order.setX(i, order.getX(i + 1));
    order.setX(i + 1, a);
  }
  const all = mergeVertices(mergeGeometries([front, back])!, 1e-4);
  // The arms hang a little forward of the body, and the hem swings.
  const p = all.attributes.position,
    ease = THREE.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    p.setZ(
      i,
      p.getZ(i) +
        0.03 * ease(Math.abs(x), 0.17, 0.25) * ease(0.26 - y, 0, 0.4) +
        0.008 * Math.sin(x * 13 + own) * ease(0.05 - y, 0, 0.4),
    );
  }
  all.computeVertexNormals();
  return all;
}

const path = (x: CanvasRenderingContext2D, points: number[][], width: number, colour: string) => {
    x.beginPath();
    points.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.lineWidth = width;
    x.strokeStyle = colour;
    x.stroke();
  },
  lines = (x: CanvasRenderingContext2D, from: number, to: number, gap: number, w: number) => {
    for (let y = from; y < to; y += gap) x.fillRect(-0.35, y, 0.7, w);
  },
  pocket = (x: CanvasRenderingContext2D, at: number, y: number, w: number, h: number) => {
    x.setLineDash([]);
    path(
      x,
      [
        [at - w / 2, y],
        [at - w / 2, y - h],
        [at, y - h - 0.012],
        [at + w / 2, y - h],
        [at + w / 2, y],
        [at - w / 2, y],
      ],
      0.0025,
      'rgba(0,0,0,.45)',
    );
  },
  buttons = (x: CanvasRenderingContext2D, to: number, colour: string) => {
    x.fillStyle = 'rgba(0,0,0,.14)';
    x.fillRect(0.012, to, 0.003, 0.6);
    path(
      x,
      [
        [-0.013, 0.26],
        [-0.013, to],
      ],
      0.0016,
      'rgba(0,0,0,.4)',
    );
    x.fillStyle = colour;
    for (let y = 0.215; y > to + 0.02; y -= 0.075) {
      x.beginPath();
      x.arc(0, y, 0.0052, 0, 7);
      x.fill();
    }
  };

/** From the end of the rail that faces the guest to the far one. */
const RACK: Garment[] = [
  { cut: 'long', base: '#e9e4d8', rib: '#d9d2c2' },
  {
    cut: 'long',
    base: '#e4dccb',
    rib: '#e4dccb',
    draw: (x) => {
      x.fillStyle = '#1f2c45';
      lines(x, -0.33, 0.2, 0.034, 0.015);
    },
  },
  {
    cut: 'long',
    base: '#9a3f22',
    collar: true,
    draw: (x) => {
      x.fillStyle = 'rgba(30,18,14,.62)';
      lines(x, -0.38, 0.32, 0.07, 0.03);
      for (let i = -0.35; i < 0.35; i += 0.07) x.fillRect(i, -0.4, 0.03, 0.75);
      x.fillStyle = 'rgba(236,214,170,.5)';
      lines(x, -0.332, 0.32, 0.07, 0.004);
      for (let i = -0.302; i < 0.35; i += 0.07) x.fillRect(i, -0.4, 0.004, 0.75);
      buttons(x, -0.36, '#d8c9a8');
      pocket(x, 0.085, 0.14, 0.085, 0.085);
    },
  },
  {
    cut: 'tee',
    base: '#c08b3a',
    rib: '#a87630',
    draw: (x) => {
      // A sun over two waves.
      x.fillStyle = '#f0e2c0';
      x.beginPath();
      x.arc(0, 0.07, 0.052, 0, 7);
      x.fill();
      for (const y of [-0.01, -0.035, -0.06]) {
        x.beginPath();
        for (let i = 0; i <= 40; i++)
          x.lineTo(-0.085 + i * 0.00425, y + 0.008 * Math.sin(i * 0.63));
        x.lineWidth = 0.007;
        x.strokeStyle = '#f0e2c0';
        x.stroke();
      }
    },
  },
  {
    cut: 'tee',
    base: '#1d1d1f',
    rib: '#101011',
    collar: true,
    draw: (x) => {
      buttons(x, 0.09, '#8b8578');
      x.fillStyle = '#e8e0cf';
      for (const y of [0.128, 0.119]) x.fillRect(-0.35, y, 0.13, 0.004);
    },
  },
  {
    cut: 'long',
    base: '#3f587a',
    collar: true,
    draw: (x) => {
      buttons(x, -0.36, '#c9b27c');
      for (const side of [-1, 1]) {
        pocket(x, side * 0.088, 0.13, 0.085, 0.085);
        x.fillStyle = 'rgba(210,170,100,.8)';
        x.fillRect(side * 0.088 - 0.043, 0.104, 0.086, 0.0016);
      }
    },
  },
  {
    cut: 'long',
    base: '#5c1f22',
    rib: '#4b181b',
    draw: (x) => {
      x.save();
      x.scale(1, -1);
      x.fillStyle = '#e6d6b8';
      x.textAlign = 'center';
      x.font = '700 .062px Georgia, serif';
      x.fillText('1998', 0, -0.06);
      x.restore();
    },
  },
  {
    cut: 'long',
    base: '#46563b',
    rib: '#3b4932',
    hood: true,
    draw: (x) => {
      path(
        x,
        [
          [-0.125, -0.29],
          [-0.125, -0.2],
          [-0.085, -0.11],
          [0.085, -0.11],
          [0.125, -0.2],
          [0.125, -0.29],
        ],
        0.004,
        'rgba(0,0,0,.42)',
      );
    },
  },
];
const ACROSS = 3;

/** Draws one garment in its field: the cloth, its ribs and seams, and what is printed on it. */
function sew(x: CanvasRenderingContext2D, one: Garment, logo?: CanvasImageSource) {
  x.fillStyle = one.base;
  x.fillRect(LEFT, LOW, FIELD, FIELD);
  one.draw?.(x);
  const long = one.cut === 'long',
    hem = long ? -0.345 : -0.36;
  if (one.rib) {
    x.fillStyle = one.rib;
    const band = long ? 0.04 : 0.012;
    x.fillRect(-0.21, hem, 0.42, band);
    if (long) for (const side of [-1, 1]) x.fillRect(side * 0.258 - 0.045, -0.262, 0.09, 0.045);
    x.beginPath();
    x.ellipse(0, 0.31, 0.066, 0.06, 0, Math.PI, Math.PI * 2);
    x.lineWidth = 0.017;
    x.strokeStyle = one.rib;
    x.stroke();
    if (long) {
      x.fillStyle = 'rgba(0,0,0,.2)';
      for (let i = -0.21; i < 0.21; i += 0.006) x.fillRect(i, hem, 0.0022, band);
      for (const side of [-1, 1])
        for (let i = -0.045; i < 0.045; i += 0.006)
          x.fillRect(side * 0.258 + i, -0.262, 0.0022, 0.045);
    }
    path(
      x,
      [
        [-0.21, hem + band],
        [0.21, hem + band],
      ],
      0.0022,
      'rgba(0,0,0,.4)',
    );
  } else
    path(
      x,
      [
        [-0.21, hem + 0.014],
        [0.21, hem + 0.014],
      ],
      0.0016,
      'rgba(0,0,0,.4)',
    );
  // The seams where the sleeves are set in.
  for (const side of [-1, 1]) {
    x.beginPath();
    x.moveTo(side * 0.172, 0.27);
    x.quadraticCurveTo(side * 0.15, 0.2, side * 0.182, 0.112);
    x.lineWidth = 0.0026;
    x.strokeStyle = 'rgba(0,0,0,.42)';
    x.stroke();
  }
  if (logo) {
    x.save();
    x.scale(1, -1);
    x.drawImage(logo, -0.115, -0.15, 0.23, 0.084);
    x.restore();
  }
}

/** The clothes in one piece. The first hangs at the near end and faces the guest, with our logo. */
export function clothes(rail: { x: number; y: number; z: number; w: number }, coarse: boolean) {
  const cell = coarse ? 320 : 640,
    canvas = document.createElement('canvas'),
    x = canvas.getContext('2d')!,
    map = new THREE.CanvasTexture(canvas),
    parts: THREE.BufferGeometry[] = [],
    hooks: { x: number; z: number; turn: number }[] = [],
    draw = (logo?: CanvasImageSource) =>
      RACK.forEach((one, i) => {
        if (logo && i) return;
        x.save();
        x.beginPath();
        x.rect((i % ACROSS) * cell, Math.floor(i / ACROSS) * cell, cell, cell);
        x.clip();
        x.translate((i % ACROSS) * cell, (Math.floor(i / ACROSS) + 1) * cell);
        x.scale(cell / FIELD, -cell / FIELD);
        x.translate(-LEFT, -LOW);
        sew(x, one, logo);
        x.restore();
      });
  canvas.width = canvas.height = cell * ACROSS;
  draw();
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const at = new THREE.Object3D(),
    // All hang at the same angle; each gets as much of the rail as it is thick, with air between.
    TURN = -1.03,
    room = (one: Garment) =>
      one.hood ? [0.075, 0.125] : one.collar ? [0.066, 0.05] : [0.06, 0.05];
  let next = rail.x - rail.w / 2 + 0.94;
  RACK.forEach((one, i) => {
    const k = 1.36 + 0.03 * Math.sin(i * 5.1),
      pieces = [filledCut(one.cut, coarse, i * 1.7)],
      flat = (points: number[], index: number[]) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        g.setIndex(index);
        g.computeVertexNormals();
        pieces.push(g);
      };
    if (one.collar)
      for (const s of [-1, 1])
        flat(
          [
            [s * 0.004, 0.246, 0.05],
            [s * 0.04, 0.312, 0.004],
            [s * 0.072, 0.306, -0.004],
            [s * 0.098, 0.236, 0.05],
            [s * 0.045, 0.196, 0.062],
          ].flat(),
          s > 0 ? [0, 4, 1, 1, 4, 3, 1, 3, 2] : [0, 1, 4, 1, 3, 4, 1, 2, 3],
        );
    if (one.hood) {
      // It lies on the back in soft rolls, open towards the front.
      const roll = new THREE.TorusGeometry(0.078, 0.034, coarse ? 10 : 16, coarse ? 24 : 40),
        p = roll.attributes.position;
      for (let q = 0; q < p.count; q++) {
        const [a, b, c] = [p.getX(q), p.getY(q), p.getZ(q)],
          up = b > 0 ? 1 : 0.55;
        p.setXYZ(q, a * 1.12, 0.285 + b * 0.85 * up, c * 1.2 + (b < 0 ? -b * 0.35 : -b * 0.3));
      }
      const sack = new THREE.SphereGeometry(1, 22, 16).scale(0.098, 0.1, 0.05);
      sack.translate(0, 0.262, -0.052);
      for (const g of [roll, sack]) {
        g.deleteAttribute('uv');
        g.computeVertexNormals();
        pieces.push(g);
      }
      for (const s of [-1, 1])
        flat(
          [
            s * 0.022,
            0.24,
            0.056,
            s * 0.028,
            0.24,
            0.056,
            s * 0.03,
            0.12,
            0.066,
            s * 0.024,
            0.12,
            0.066,
          ],
          s > 0 ? [0, 3, 2, 0, 2, 1] : [0, 2, 3, 0, 1, 2],
        );
    }
    const g = mergeGeometries(pieces)!,
      p = g.attributes.position,
      uv = new Float32Array(p.count * 2);
    for (let q = 0; q < p.count; q++) {
      const u = THREE.MathUtils.clamp((p.getX(q) - LEFT) / FIELD, 0.01, 0.99),
        v = THREE.MathUtils.clamp((p.getY(q) - LOW) / FIELD, 0.01, 0.99);
      uv.set(
        [(i % ACROSS) + u, ACROSS - 1 - Math.floor(i / ACROSS) + v].map((n) => n / ACROSS),
        q * 2,
      );
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const wide = i ? 0.62 : 0.8,
      [ahead, behind] = room(one).map((d) => (d + 0.012) / Math.sin(-TURN));
    if (i) next += ahead;
    // The first hangs on an arm in front of the rail and faces the guest.
    at.position.set(
      i ? next : rail.x - rail.w / 2 + 0.43,
      rail.y - 0.06 - 0.3 * k,
      rail.z + (i ? 0 : 0.1),
    );
    if (i) next += behind;
    at.rotation.set(0, i ? TURN + 0.012 * Math.sin(i * 2.7) : -0.1, 0);
    at.scale.set(k, k, k * wide);
    at.updateMatrix();
    parts.push(g.applyMatrix4(at.matrix));
    hooks.push({ x: at.position.x, z: at.position.z, turn: at.rotation.y });
  });
  const cloth = new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide });
  // The weave, seen from close by.
  cloth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec2 thread = vMapUv * 2600.; float fine = 1. - smoothstep(.2, 1.2, length(fwidth(thread)));
      diffuseColor.rgb *= 1. - .16 * fine * (sin(thread.x) * sin(thread.y) * .5 + .5);`,
    );
  };
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, cloth);
  mesh.castShadow = mesh.receiveShadow = true;
  let asked = false;
  return {
    mesh,
    hooks,
    /** Fetches the logo for the one in front, and prints it. */
    wake() {
      if (asked) return;
      asked = true;
      inked('#191817').then(
        (logo) => {
          draw(logo);
          map.needsUpdate = true;
        },
        () => {},
      );
    },
  };
}

/** The logo of the house in one colour on a clear ground. */
export async function inked(colour: string) {
  const image = new Image();
  image.src = '/gallery/logo-engraved.webp?v=1';
  await image.decode();
  const c = document.createElement('canvas');
  [c.width, c.height] = [image.naturalWidth, image.naturalHeight];
  const x = c.getContext('2d')!;
  x.drawImage(image, 0, 0);
  const data = x.getImageData(0, 0, c.width, c.height),
    ink = new THREE.Color(colour).getHex();
  for (let i = 0; i < data.data.length; i += 4) {
    const a = (data.data[i] * data.data[i + 3]) / 255;
    data.data.set([ink >> 16, (ink >> 8) & 255, ink & 255, a], i);
  }
  x.putImageData(data, 0, 0);
  return c;
}
