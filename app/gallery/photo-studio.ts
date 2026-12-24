import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { dice } from './bookcase';
import { collection, finished, fujifilm, Kit, LEATHER, type Finish } from './cameras';

// Story of Winds: a photographer's studio. Shelves full of cameras, old frames that wait for their
// pictures, a carpet from wall to wall, a window onto the evening, and a ceiling of mirrors. In the
// middle the one camera guests may use. Seen from the doorway (z = 0) the room lies along -z.

const HALF = 3.3,
  FRONT = -0.36,
  LONG = 6.1,
  HIGH = 3.35,
  BACK = FRONT - LONG,
  WINDOW = { w: 1.9, h: 1.85, low: 0.82 },
  TABLE = { r: 0.5, h: 0.93 };
/** The middle of the room, where the table stands. */
export const CENTRE = FRONT - LONG / 2;
/** How far from the table one walks around it. */
export const ROUND = 1.95;
const SCALE = 2.15;

const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/** An old Persian carpet, worn where people walk. Drawn in hundredths of a metre. */
function carpet(w: number, h: number, sharp: number) {
  const roll = dice(1911),
    W = w * 100,
    H = h * 100,
    red = '#6b231d',
    navy = '#1f2b40',
    cream = '#d8c39a',
    gold = '#b98a43',
    sage = '#6d7a5a',
    rose = '#b4604a';
  return paint(Math.round(W * sharp), Math.round(H * sharp), (x) => {
    x.scale(sharp, sharp);
    const rect = (inset: number, color: string) => {
        x.fillStyle = color;
        x.fillRect(inset, inset, W - inset * 2, H - inset * 2);
      },
      flower = (
        px: number,
        py: number,
        r: number,
        petals: number,
        outer: string,
        inner: string,
      ) => {
        for (const [k, color] of [
          [1, outer],
          [0.66, inner],
        ] as const) {
          x.fillStyle = color;
          x.beginPath();
          for (let i = 0; i <= petals * 8; i++) {
            const a = (i / (petals * 8)) * Math.PI * 2,
              q = r * k * (0.74 + 0.26 * Math.abs(Math.cos((a * petals) / 2)));
            x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q);
          }
          x.fill();
        }
        x.fillStyle = gold;
        x.beginPath();
        x.arc(px, py, r * 0.22, 0, 7);
        x.fill();
      },
      leaf = (px: number, py: number, a: number, long: number, color: string) => {
        x.fillStyle = color;
        x.beginPath();
        x.ellipse(
          px + (Math.cos(a) * long) / 2,
          py + (Math.sin(a) * long) / 2,
          long / 2,
          long / 5,
          a,
          0,
          7,
        );
        x.fill();
      },
      // A border: things set at even steps along all four sides, turning with them.
      border = (inset: number, step: number, draw: (i: number) => void) => {
        for (const [ox, oy, long, turn] of [
          [inset, inset, W - inset * 2, 0],
          [W - inset, inset, H - inset * 2, Math.PI / 2],
          [W - inset, H - inset, W - inset * 2, Math.PI],
          [inset, H - inset, H - inset * 2, -Math.PI / 2],
        ]) {
          const n = Math.round(long / step / 2) * 2;
          for (let i = 0; i < n; i++) {
            const at = (i / n) * long;
            x.save();
            x.translate(ox + Math.cos(turn) * at, oy + Math.sin(turn) * at);
            x.rotate(turn);
            draw(i);
            x.restore();
          }
        }
      };
    rect(0, cream);
    rect(3, navy);
    border(7, 7, (i) => leaf(0, 0, i % 2 ? 0.8 : -0.8, 6, i % 2 ? cream : rose));
    rect(11, gold);
    rect(12.2, red);
    // The main border: large flowers on a winding stem.
    border(33, 38, (i) => {
      const s = i % 2 ? 1 : -1;
      x.strokeStyle = gold;
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(0, 0);
      x.bezierCurveTo(10, 15 * s, 28, 15 * s, 38, 0);
      x.stroke();
      flower(19, 5 * s, 9, 6, i % 2 ? cream : navy, i % 2 ? rose : cream);
      flower(0, 0, 6, 8, sage, cream);
      leaf(6, 5 * s, 1.1 * s, 9, sage);
      leaf(29, 7 * s, -0.5 * s + 0.6, 9, sage);
      leaf(12, -7 * s, -0.4 * s, 8, rose);
      leaf(25, -7 * s, 0.4 * s, 8, gold);
    });
    rect(54, gold);
    rect(55.2, navy);
    border(59, 8, (i) => flower(4, 0, 3, 4, i % 2 ? rose : cream, i % 2 ? cream : red));
    rect(63, cream);
    rect(64.2, red);
    // The field: vines and flowers, the same in all four quarters.
    const all = (draw: () => void) => {
      for (const [sx, sy] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        x.save();
        x.translate(W / 2, H / 2);
        x.scale(sx, sy);
        draw();
        x.restore();
      }
    };
    const bloom = Array.from({ length: 170 }, () => ({
      a: roll() * 1.57,
      r: 70 + roll() * 190,
      s: 2.2 + roll() ** 2 * 6.5,
      k: roll(),
      t: roll() * 7,
    })).filter(({ a, r }) => Math.cos(a) * r < W / 2 - 72 && Math.sin(a) * r < H / 2 - 72);
    all(() => {
      x.lineWidth = 1.1;
      x.strokeStyle = '#a4764a';
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) * 0.196;
        x.beginPath();
        x.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
        for (let r = 60; r < 275; r += 4) {
          const b = a + Math.sin(r * 0.055 + i) * 0.13,
            px = Math.cos(b) * r,
            py = Math.sin(b) * r;
          if (px > W / 2 - 68 || py > H / 2 - 68) break;
          x.lineTo(px, py);
          if (r % 16 === 0) leaf(px, py, b + (r % 32 ? 0.9 : -0.9), 8, r % 48 ? sage : gold);
        }
        x.stroke();
      }
      for (const { a, r, s, k, t } of bloom) {
        const px = Math.cos(a) * r,
          py = Math.sin(a) * r;
        for (let q = 0; q < 3; q++) leaf(px, py, t + q * 2.1, s * 1.7, sage);
        flower(
          px,
          py,
          s,
          5 + Math.floor(k * 4),
          k < 0.4 ? navy : k < 0.75 ? cream : rose,
          k < 0.4 ? rose : red,
        );
      }
      // A quarter of a medallion in every corner.
      x.save();
      x.translate(W / 2 - 64.2, H / 2 - 64.2);
      for (const [r, color] of [
        [66, gold],
        [64, navy],
        [44, cream],
        [42, sage],
        [22, red],
      ] as const) {
        x.fillStyle = color;
        x.beginPath();
        x.moveTo(0, 0);
        for (let i = 0; i <= 60; i++) {
          const b = Math.PI + (i / 60) * (Math.PI / 2),
            q = r * (0.9 + 0.1 * Math.abs(Math.sin(b * 8)));
          x.lineTo(Math.cos(b) * q, Math.sin(b) * q);
        }
        x.fill();
      }
      for (let i = 0; i < 4; i++) {
        const b = Math.PI + (i + 0.5) * 0.393;
        flower(Math.cos(b) * 53, Math.sin(b) * 53, 6, 6, cream, rose);
        flower(Math.cos(b) * 32, Math.sin(b) * 32, 4.5, 5, cream, red);
      }
      x.restore();
    });
    // The medallion around the table.
    x.save();
    x.translate(W / 2, H / 2);
    for (const [r, n, color] of [
      [112, 16, gold],
      [109, 16, navy],
      [84, 16, cream],
      [82, 16, rose],
      [62, 12, gold],
      [60, 12, navy],
      [36, 8, cream],
      [34, 8, red],
    ] as const) {
      x.fillStyle = color;
      x.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * Math.PI * 2,
          q = r * (0.88 + 0.12 * Math.abs(Math.cos((a * n) / 2)));
        x.lineTo(Math.cos(a) * q * 1.08, Math.sin(a) * q);
      }
      x.fill();
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      flower(Math.cos(a) * 101, Math.sin(a) * 93, 7, 6, i % 2 ? cream : rose, i % 2 ? red : cream);
      flower(Math.cos(a + 0.196) * 74, Math.sin(a + 0.196) * 68, 5, 5, cream, navy);
      leaf(Math.cos(a) * 46, Math.sin(a) * 42, a, 13, i % 2 ? cream : rose);
    }
    x.restore();
    // Worn and faded: rows of knots, and paths where the pile has gone thin.
    for (let i = 0; i < 46; i++) {
      const px = W / 2 + (roll() - 0.5) * W * 0.9,
        py = H / 2 + (roll() - 0.5) * H * 0.9,
        r = 24 + roll() * 60,
        g = x.createRadialGradient(px, py, 0, px, py, r),
        pale = roll() < 0.6;
      g.addColorStop(0, pale ? 'rgba(206,184,148,.2)' : 'rgba(30,18,12,.17)');
      g.addColorStop(1, pale ? 'rgba(206,184,148,0)' : 'rgba(30,18,12,0)');
      x.fillStyle = g;
      x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let y = 0; y < H; y += 1.1) {
      x.fillStyle = `rgba(${roll() < 0.5 ? '20,12,8' : '235,214,180'},${0.05 + roll() * 0.09})`;
      x.fillRect(0, y, W, 0.55);
    }
    for (let i = 0; i < 26000; i++) {
      x.fillStyle = roll() < 0.5 ? 'rgba(20,12,8,.16)' : 'rgba(240,220,190,.13)';
      x.fillRect(roll() * W, roll() * H, 0.5 + roll() * 1.4, 0.6);
    }
  });
}

/** Out of focus, as whatever lies beyond the window is to eyes that look at the room. */
function blurred(map: THREE.CanvasTexture, wide: number) {
  const from = map.image as HTMLCanvasElement,
    c = document.createElement('canvas');
  c.width = wide;
  c.height = Math.round((wide * from.height) / from.width);
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(from, 0, 0, c.width, c.height);
  // Once more over itself, a little to every side.
  const once = document.createElement('canvas');
  once.width = c.width;
  once.height = c.height;
  once.getContext('2d')!.drawImage(c, 0, 0);
  x.clearRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'lighter';
  x.globalAlpha = 1 / 9;
  for (let i = 0; i < 9; i++) x.drawImage(once, (i % 3) - 1, Math.floor(i / 3) - 1);
  map.image = c;
  map.needsUpdate = true;
  return map;
}

/** The evening outside: the limestone hills of Pangkep under the first stars. */
function evening() {
  const roll = dice(77);
  return paint(2048, 1024, (x) => {
    const sky = x.createLinearGradient(0, 0, 0, 800);
    sky.addColorStop(0, '#0a142b');
    sky.addColorStop(0.42, '#172c50');
    sky.addColorStop(0.62, '#3a4f78');
    sky.addColorStop(0.76, '#9a7f8c');
    sky.addColorStop(0.86, '#e39a68');
    sky.addColorStop(1, '#f6c27e');
    x.fillStyle = sky;
    x.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 260; i++) {
      const y = roll() ** 1.6 * 460;
      x.fillStyle = `rgba(235,240,255,${(0.2 + roll() * 0.75) * (1 - y / 520)})`;
      x.beginPath();
      x.arc(roll() * 2048, y, 0.7 + roll() ** 4 * 1.9, 0, 7);
      x.fill();
    }
    // Long thin clouds that still catch the light.
    for (let i = 0; i < 16; i++) {
      const cx = roll() * 2048,
        cy = 430 + roll() * 260,
        w = 160 + roll() * 380;
      const g = x.createRadialGradient(0, 0, 0, 0, 0, w);
      g.addColorStop(0, `rgba(240,168,132,${0.12 + roll() * 0.2})`);
      g.addColorStop(1, 'rgba(240,168,132,0)');
      x.save();
      x.translate(cx, cy);
      x.scale(1, 0.05 + roll() * 0.04);
      x.fillStyle = g;
      x.fillRect(-w, -w, w * 2, w * 2);
      x.restore();
    }
    // Towers of karst, one row behind the other: steep walls, bushes on their heads.
    for (const [base, tall, top, foot, wide, seed] of [
      [742, 118, '#5d6684', '#a98587', 92, 3],
      [782, 138, '#35435c', '#7d6b76', 78, 12],
      [838, 120, '#17242c', '#2f3b42', 66, 31],
    ] as const) {
      const pick = dice(seed),
        ridge = new Float32Array(1025).fill(base);
      for (let cx = -60; cx < 2110; cx += wide * (0.2 + pick() * 0.7)) {
        const w = wide * (0.35 + pick() * 0.75),
          h = tall * (0.2 + pick() ** 1.8 * 1.15),
          lean = (pick() - 0.5) * 0.5,
          steep = 1.6 + pick() * 3.4;
        for (let i = 0; i < 1025; i++) {
          const t = (i * 2 - cx) / w;
          if (Math.abs(t) < 1.3)
            ridge[i] = Math.min(
              ridge[i],
              base - h * Math.max(0, 1 - Math.abs(t) ** steep) * (1 + lean * t * 0.6),
            );
        }
      }
      let rough = 0;
      const line = ridge.map((y, i) => {
          rough = rough * 0.82 + (pick() - 0.5) * 2.4;
          return y + rough + Math.sin(i * 0.31) * 1.2;
        }),
        g = x.createLinearGradient(0, base - tall, 0, base + 30);
      g.addColorStop(0, top);
      g.addColorStop(1, foot);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, 1024);
      line.forEach((y, i) => x.lineTo(i * 2, y));
      x.lineTo(2048, 1024);
      x.fill();
      // Clefts and overhangs in the rock.
      x.save();
      x.clip();
      for (let i = 0; i < 900; i++) {
        const k = Math.floor(pick() * 1024),
          y = line[k] + pick() * 90;
        x.fillStyle = pick() < 0.6 ? 'rgba(12,20,34,.1)' : 'rgba(240,190,160,.05)';
        x.fillRect(k * 2, y, 1.5 + pick() * 3, 6 + pick() * 24);
      }
      x.restore();
    }
    const near = x.createLinearGradient(0, 850, 0, 1024);
    near.addColorStop(0, '#182620');
    near.addColorStop(1, '#0a110d');
    x.fillStyle = near;
    x.beginPath();
    x.moveTo(0, 1024);
    for (let i = 0; i <= 256; i++) x.lineTo(i * 8, 858 - roll() * 14 - Math.sin(i * 0.21) * 9);
    x.lineTo(2048, 1024);
    x.fill();
    for (let i = 0; i < 34; i++) {
      x.fillStyle = `rgba(255,205,130,${0.45 + roll() * 0.5})`;
      x.beginPath();
      x.arc(roll() * 2048, 886 + roll() * 40, 1 + roll() * 1.8, 0, 7);
      x.fill();
    }
  });
}

/** The garden right in front of the window: leaves in the dark, and a string of bulbs. */
function garden() {
  const roll = dice(5);
  return paint(1024, 640, (x) => {
    const blade = (px: number, py: number, a: number, long: number, w: number, color: string) => {
      x.save();
      x.translate(px, py);
      x.rotate(a);
      x.fillStyle = color;
      x.beginPath();
      x.moveTo(0, 0);
      x.bezierCurveTo(long * 0.3, -w, long * 0.7, -w * 0.8, long, long * 0.12);
      x.bezierCurveTo(long * 0.7, w * 0.7, long * 0.3, w * 0.6, 0, 0);
      x.fill();
      x.restore();
    };
    for (let layer = 0; layer < 3; layer++)
      for (let i = 0; i < 26; i++) {
        const px = (i + roll()) * 40,
          py = 668 - layer * 6,
          tall = (1 - layer * 0.2) * (110 + roll() * 150) * (0.6 + 0.8 * Math.abs(px / 512 - 1)),
          color = ['#0f1d16', '#1a3022', '#2c4a30'][layer];
        for (let k = 0; k < 9; k++)
          blade(
            px,
            py,
            -Math.PI / 2 + (k - 4) * 0.23 + (roll() - 0.5) * 0.2,
            tall * (0.7 + roll() * 0.4),
            9 + roll() * 7,
            color,
          );
      }
    x.strokeStyle = '#0c1013';
    x.lineWidth = 2.5;
    x.beginPath();
    const hang = (t: number) => 120 + 95 * (4 * t * (1 - t)) - t * 30;
    for (let i = 0; i <= 60; i++) x.lineTo((i / 60) * 1024, hang(i / 60));
    x.stroke();
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9,
        px = t * 1024,
        py = hang(t) + 15,
        g = x.createRadialGradient(px, py, 0, px, py, 46);
      g.addColorStop(0, 'rgba(255,196,110,.75)');
      g.addColorStop(0.25, 'rgba(255,176,90,.26)');
      g.addColorStop(1, 'rgba(255,170,80,0)');
      x.fillStyle = g;
      x.fillRect(px - 46, py - 46, 92, 92);
      x.fillStyle = '#ffe6b4';
      x.beginPath();
      x.ellipse(px, py, 6, 8.5, 0, 0, 7);
      x.fill();
    }
  });
}

/** An empty frame around an opening of `w` × `h`; its profile runs outwards from the opening. */
function moulded(w: number, h: number, wide: number, deep: number, oval: boolean, kind: number) {
  const profile = [
      [0, 0.1],
      [0.03, 0.42],
      [0.16, 0.46],
      [0.2, 0.32],
      ...(kind
        ? [
            [0.34, 0.36],
            [0.52, 0.62],
            [0.72, 0.95],
            [0.84, 1],
          ]
        : [
            [0.3, 0.5],
            [0.42, 0.85],
            [0.6, 0.98],
            [0.8, 0.8],
          ]),
      [0.94, 0.78],
      [1, 0.55],
      [1, 0],
    ],
    n = oval ? 48 : 4,
    at: number[] = [],
    ring = (out: number, z: number) =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i + (oval ? 0 : 0.5)) / n) * Math.PI * 2;
        return oval
          ? [Math.cos(a) * (w / 2 + out), Math.sin(a) * (h / 2 + out), z]
          : [Math.sign(Math.cos(a)) * (w / 2 + out), Math.sign(Math.sin(a)) * (h / 2 + out), z];
      }),
    rings = profile.map(([o, z]) => ring(o * wide, z * deep));
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n,
        [a, b, c, d] = [rings[j - 1][i], rings[j][i], rings[j][k], rings[j - 1][k]];
      at.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

export function photoStudio(
  planks: THREE.MeshStandardMaterial,
  coat: THREE.MeshStandardMaterial,
  coarse: boolean,
  still: boolean,
) {
  const group = new THREE.Group(),
    roll = dice(1888),
    o = new THREE.Object3D(),
    fine = coarse ? 14 : 22,
    metal = finished(),
    air = { value: 0 },
    // The walnut of the door frames, darkened by the years.
    timber = planks.clone();
  timber.color.setHex(0x8f7566);
  timber.roughness = 0.5;
  const put = <M extends THREE.Material>(
    geometry: THREE.BufferGeometry,
    material: M,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  /** Its grain or plaster is measured in metres. */
  const metres = (g: THREE.BufferGeometry) => {
    const p = g.attributes.position,
      n = g.attributes.normal,
      uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const [nx, ny] = [Math.abs(n.getX(i)), Math.abs(n.getY(i))],
        [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
      uv.set(nx > 0.7 ? [pz, py] : ny > 0.7 ? [px, pz] : [px, py], i * 2);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  };
  /** A board; `upright` turns the grain. */
  const board = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    into?: THREE.Object3D,
  ) => {
    const g = metres(new THREE.BoxGeometry(w, h, d));
    if (h > w && h > d) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
    }
    const m = put(g, timber, x, y, z);
    into?.add(m);
    return m;
  };

  // Walls, with the doorway in front and the window at the back.
  const pierced = (w: number, hole: (path: THREE.Path) => THREE.Path) => {
    const s = new THREE.Shape().moveTo(-w, 0).lineTo(w, 0).lineTo(w, HIGH).lineTo(-w, HIGH);
    s.holes.push(hole(new THREE.Path()));
    return metres(new THREE.ShapeGeometry(s, 24));
  };
  for (const side of [-1, 1])
    put(
      metres(new THREE.PlaneGeometry(LONG, HIGH)),
      coat,
      side * HALF,
      HIGH / 2,
      CENTRE,
    ).rotation.y = (-side * Math.PI) / 2;
  const door = new THREE.Shape()
    .moveTo(-HALF, 0)
    .lineTo(-1.25, 0)
    .lineTo(-1.25, 2.34)
    .quadraticCurveTo(-1.25, 2.78, -0.81, 2.78)
    .lineTo(0.81, 2.78)
    .quadraticCurveTo(1.25, 2.78, 1.25, 2.34)
    .lineTo(1.25, 0)
    .lineTo(HALF, 0)
    .lineTo(HALF, HIGH)
    .lineTo(-HALF, HIGH);
  put(metres(new THREE.ShapeGeometry(door, 24)), coat, 0, 0, FRONT).rotation.y = Math.PI;
  const { w: ww, h: wh, low } = WINDOW,
    arch = 0.3;
  put(
    pierced(HALF, (p) =>
      p
        .moveTo(-ww / 2, low)
        .lineTo(-ww / 2, low + wh - arch)
        .quadraticCurveTo(-ww / 4, low + wh, 0, low + wh)
        .quadraticCurveTo(ww / 4, low + wh, ww / 2, low + wh - arch)
        .lineTo(ww / 2, low),
    ),
    coat,
    0,
    0,
    BACK,
  );
  // Skirting and cornice.
  for (const [y, h, d] of [
    [0.07, 0.14, 0.03],
    [HIGH - 0.05, 0.1, 0.06],
  ]) {
    for (const side of [-1, 1]) board(d, h, LONG, side * (HALF - d / 2), y, CENTRE);
    board(HALF * 2, h, d, 0, y, BACK + d / 2);
    if (y > 1) board(HALF * 2, h, d, 0, y, FRONT - d / 2);
    else
      for (const side of [-1, 1])
        board(HALF - 1.3, h, d, (side * (HALF + 1.3)) / 2, y, FRONT - d / 2);
  }

  // Dark boards, all but hidden under the carpet.
  const dark = timber.clone();
  dark.color.setHex(0x54443a);
  put(
    metres(new THREE.PlaneGeometry(HALF * 2, LONG).rotateX(-Math.PI / 2)),
    dark,
    0,
    0.008,
    CENTRE,
  );
  const rug = carpet(6.36, 5.86, coarse ? 1.6 : 3.2),
    pile = new THREE.MeshStandardMaterial({
      map: rug,
      color: 0xcfc0b2,
      bumpMap: rug,
      bumpScale: 1.4,
      roughness: 1,
    });
  const lying = put(new THREE.BoxGeometry(6.36, 0.016, 5.86), pile, 0, 0.018, CENTRE);
  lying.castShadow = false;

  // The ceiling of mirrors, held by thin strips of brass.
  const mirror = new Reflector(new THREE.PlaneGeometry(HALF * 2, LONG), {
    textureWidth: coarse ? 512 : 1024,
    textureHeight: coarse ? 512 : 1024,
    clipBias: 0.001,
    multisample: coarse ? 0 : 4,
    color: 0xe9e6df,
    shader: {
      name: 'MirrorCeiling',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vAt;
        void main(){ vAt = position.xy; vUv = textureMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec2 vAt;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec2 size = vec2(${((HALF * 2) / 4).toFixed(4)}, ${(LONG / 4).toFixed(4)}),
            p = (vAt + size * 2.) / size, cell = floor(p), q = (fract(p) - .5) * size;
          // No two panes hang quite level.
          vec2 lean = vec2(hash(cell), hash(cell + 7.)) - .5;
          vec2 edge = size * .5 - abs(q);
          float rim = min(edge.x, edge.y), bevel = smoothstep(.026, .022, rim);
          vec2 uv = vUv.xy / vUv.w + lean * .008 + bevel * sign(q) * vec2(edge.x < edge.y, edge.y <= edge.x) * .006;
          vec3 c = min(texture2D(tDiffuse, uv).rgb, vec3(4.)) * color * (.84 + .1 * bevel);
          float strip = smoothstep(.0075, .006, rim);
          c = mix(c, vec3(.085, .056, .024) + c * .12, strip);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.rotation.x = Math.PI / 2;
  mirror.position.set(0, HIGH - 0.002, CENTRE);
  group.add(mirror);

  // The cameras on their shelves: along both walls, beside the window and beside the door.
  const models = collection(fine),
    standing = models.map(() => [] as THREE.Matrix4[]),
    strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(1.5) }),
    wash = new THREE.MeshBasicMaterial({
      map: paint(8, 128, (x) => {
        const g = x.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, 'rgba(255,205,140,.62)');
        g.addColorStop(0.3, 'rgba(255,190,120,.24)');
        g.addColorStop(1, 'rgba(255,180,110,.03)');
        x.fillStyle = g;
        x.fillRect(0, 0, 8, 128);
      }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: true,
    });
  let last = -1;
  const shelves = (
    x: number,
    z: number,
    turn: number,
    wide: number,
    levels: number[],
    top: number,
  ) => {
    const unit = new THREE.Group(),
      deep = 0.27,
      thick = 0.026;
    unit.position.set(x, 0, z);
    unit.rotation.y = turn;
    group.add(unit);
    unit.updateMatrix();
    const foot = levels[0] - 0.02;
    for (const side of [-1, 1])
      board(
        0.03,
        top - foot + 0.02,
        deep,
        side * (wide / 2 + 0.015),
        (top + foot) / 2,
        deep / 2,
        unit,
      );
    board(wide + 0.06, 0.03, deep + 0.015, 0, top + 0.02, deep / 2 + 0.007, unit);
    levels.forEach((y, i) => {
      const up = (levels[i + 1] ?? top) - y;
      board(wide, thick, deep, 0, y - thick / 2, deep / 2, unit);
      const light = new THREE.Mesh(new THREE.BoxGeometry(wide - 0.04, 0.007, 0.012), strip);
      light.position.set(0, y + up - thick - 0.006, 0.03);
      const behind = new THREE.Mesh(new THREE.PlaneGeometry(wide, up - thick), wash);
      behind.position.set(0, y + (up - thick) / 2, 0.004);
      const rear = new THREE.Mesh(metres(new THREE.PlaneGeometry(wide, up)), timber);
      rear.position.set(0, y + up / 2 - thick / 2, 0.003);
      rear.receiveShadow = true;
      behind.position.z = 0.006;
      unit.add(rear, light, behind);
      let at = -wide / 2 + 0.02;
      for (;;) {
        let k = Math.floor(roll() * models.length);
        while (k === last || models[k].h > up - 0.05) k = (k + 1) % models.length;
        const { w } = models[k];
        if (at + w > wide / 2 - 0.02) break;
        last = k;
        const skew = (roll() - 0.5) * 0.5;
        o.position.set(at + w / 2, y + 0.0005, deep * (0.5 + (roll() - 0.5) * 0.12));
        o.rotation.set(0, skew, 0);
        o.scale.setScalar(1);
        o.updateMatrix();
        standing[k].push(o.matrix.clone().premultiply(unit.matrix));
        at += w + 0.022 + roll() * 0.045;
      }
    });
  };
  const five = [0.42, 0.79, 1.16, 1.53, 1.9],
    three = [0.42, 0.79, 1.16];
  shelves(-HALF, CENTRE + 0.95, Math.PI / 2, 3.4, five, 2.27);
  shelves(HALF, CENTRE + 0.75, -Math.PI / 2, 3.7, five, 2.27);
  shelves(-2.35, BACK, 0, 1.62, three, 1.53);
  shelves(-2.3, FRONT, Math.PI, 1.5, three, 1.53);
  models.forEach(({ geometry }, k) => {
    if (!standing[k].length) return;
    const m = new THREE.InstancedMesh(geometry, metal, standing[k].length);
    standing[k].forEach((one, i) => m.setMatrixAt(i, one));
    m.castShadow = m.receiveShadow = true;
    m.computeBoundingSphere();
    group.add(m);
  });

  // The frames, hung close together wherever a wall is free. All of them still empty.
  const frames = new Kit(8),
    woods: Finish[] = [
      [0x9a7433, 0.36, 0.72],
      [0x7d5a24, 0.42, 0.7],
      [0xb39350, 0.34, 0.75],
      [0x3a2114, 0.42, 0.05],
      [0x5b3319, 0.45, 0.05],
      [0x15130f, 0.4, 0.1],
      [0xcfc6b0, 0.7, 0.05],
    ],
    way = new THREE.Matrix4(),
    beads = (g: THREE.BufferGeometry, f: Finish) => frames.add(g.applyMatrix4(way), f);
  const hang = (
    x: number,
    z: number,
    turn: number,
    from: number,
    to: number,
    bottom: number,
    roof: number,
  ) => {
    const taken: [number, number, number, number][] = [];
    for (let i = 0; i < 900; i++) {
      const big = Math.max(0.14, 0.56 * (1 - i / 700)),
        tall = roll() < 0.6,
        a = big * (0.72 + roll() * 0.28),
        h = tall ? a * (1.2 + roll() * 0.2) : a,
        w = tall ? a : a * (1.2 + roll() * 0.25),
        wide = 0.028 + big * (0.05 + roll() * 0.085),
        W = w / 2 + wide,
        H = h / 2 + wide;
      if (from + W > to - W || bottom + H > roof - H) continue;
      const u = from + W + roll() * (to - from - W * 2),
        y = bottom + H + roll() * (roof - bottom - H * 2);
      if (
        taken.some(
          ([p, q, r, s]) => Math.abs(p - u) < r + W + 0.045 && Math.abs(q - y) < s + H + 0.045,
        )
      )
        continue;
      taken.push([u, y, W, H]);
      const oval = roll() < 0.24,
        kind = roll() < 0.5 ? 1 : 0,
        f = woods[Math.floor(roll() * woods.length)],
        deep = 0.022 + wide * 0.32;
      o.position.set(x + Math.cos(turn) * u, y, z - Math.sin(turn) * u);
      o.rotation.set(0, turn, (roll() - 0.5) * 0.02);
      o.scale.setScalar(1);
      o.updateMatrix();
      way.copy(o.matrix);
      const own = way.clone();
      beads(moulded(w, h, wide, deep, oval, kind), f);
      // Carved flowers at the corners of the larger gilt ones, or at the head of an oval.
      if (f[2] > 0.5 && wide > 0.05)
        for (const [cx, cy] of oval
          ? [
              [0, h / 2 + wide * 0.6],
              [0, -h / 2 - wide * 0.6],
            ]
          : [
              [1, 1],
              [-1, 1],
              [1, -1],
              [-1, -1],
            ].map(([p, q]) => [p * (w / 2 + wide * 0.55), q * (h / 2 + wide * 0.55)]))
          for (let k = 0; k < 7; k++) {
            const b = (k / 6) * Math.PI * 2,
              s = wide * (k < 6 ? 0.3 : 0.26),
              off = k < 6 ? wide * 0.4 : 0;
            way.copy(own);
            beads(
              new THREE.SphereGeometry(s, 8, 6)
                .scale(1, 0.62, 0.55)
                .rotateZ(b)
                .translate(
                  cx + Math.cos(b) * off,
                  cy + Math.sin(b) * off,
                  deep * (k < 6 ? 0.9 : 1.15),
                ),
              f,
            );
          }
    }
  };
  // On every wall the place is measured from its middle, to the right as one faces it.
  hang(-HALF + 0.001, CENTRE, Math.PI / 2, -2.95, 0.78, 2.4, 3.22);
  hang(-HALF + 0.001, CENTRE, Math.PI / 2, 0.82, 2.95, 0.5, 3.22);
  hang(HALF - 0.001, CENTRE, -Math.PI / 2, -2.9, 2.9, 2.4, 3.22);
  hang(HALF - 0.001, CENTRE, -Math.PI / 2, -2.5, -1.18, 0.95, 2.36);
  hang(0, BACK + 0.001, 0, -3.2, -1.44, 1.66, 3.22);
  hang(0, FRONT - 0.001, Math.PI, -3.2, -1.42, 0.5, 3.22);
  hang(0, FRONT - 0.001, Math.PI, 1.42, 3.2, 1.66, 3.22);
  const hung = new THREE.Mesh(frames.make(), metal);
  hung.castShadow = hung.receiveShadow = true;
  group.add(hung);

  // The window: two leaves of small panes under a flat arch, a deep sill, linen curtains.
  const wz = BACK + 0.012;
  for (const side of [-1, 1]) {
    board(0.075, wh - arch + 0.02, 0.1, side * (ww / 2 + 0.02), low + (wh - arch) / 2, wz);
    board(0.05, wh - 0.16, 0.05, side * 0.027, low + (wh - 0.1) / 2, wz - 0.02);
    board(0.05, wh - arch, 0.05, side * (ww / 2 - 0.04), low + (wh - arch) / 2, wz - 0.02);
    board(0.022, wh - 0.16, 0.03, (side * ww) / 4, low + (wh - 0.16) / 2, wz - 0.02);
    for (const y of [0.03, 0.44, 0.88, 1.32])
      board(ww / 2 - 0.03, y < 0.1 ? 0.06 : 0.022, 0.03, (side * ww) / 4, low + y, wz - 0.02);
  }
  board(ww + 0.3, 0.045, 0.2, 0, low - 0.02, BACK + 0.1);
  const bow = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(-ww / 2 - 0.045, low + wh - arch),
    new THREE.Vector2(0, low + wh + arch * 0.97),
    new THREE.Vector2(ww / 2 + 0.045, low + wh - arch),
  );
  const crown = new THREE.Shape(bow.getPoints(28));
  bow
    .getPoints(28)
    .reverse()
    .forEach((p) => crown.lineTo(p.x * 0.93, p.y - 0.085));
  put(
    metres(new THREE.ExtrudeGeometry(crown, { depth: 0.09, bevelEnabled: false })),
    timber,
    0,
    0,
    BACK - 0.03,
  );
  const view = put(
    new THREE.PlaneGeometry(22, 11),
    new THREE.MeshBasicMaterial({
      map: blurred(evening(), 1100),
      color: new THREE.Color(0xffffff).multiplyScalar(1.7),
    }),
    0,
    3.55,
    BACK - 9,
  );
  const leaves = put(
    new THREE.PlaneGeometry(5.6, 3.5),
    new THREE.MeshBasicMaterial({
      map: blurred(garden(), 420),
      color: new THREE.Color(0xffffff).multiplyScalar(1.5),
      transparent: true,
      depthWrite: false,
    }),
    0,
    1.86,
    BACK - 1.3,
  );
  leaves.renderOrder = -1;
  view.renderOrder = -2;
  const linen = new THREE.MeshStandardMaterial({
    color: 0xd9ceb8,
    roughness: 0.95,
    side: THREE.DoubleSide,
    emissive: 0x2a2f3c,
    emissiveIntensity: 0.35,
  });
  linen.onBeforeCompile = (shader) => {
    shader.uniforms.air = air;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float air;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // A breath of wind: the foot of the cloth moves, its head hangs still.
        float loose = pow(1. - uv.y, 1.6);
        transformed.z += loose * (.045 + .05 * sin(air * .8 + position.x * 5.) + .025 * sin(air * 1.7 + position.x * 9.));`,
      );
  };
  for (const side of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.5, 2.36, 40, 10),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 0.5,
        v = p.getY(i) / 2.36 + 0.5;
      p.setZ(i, Math.sin(u * 38) * (0.022 + 0.014 * (1 - v)) + Math.sin(u * 17 + 1) * 0.008);
      p.setX(i, p.getX(i) * (1 + 0.16 * (1 - v)));
    }
    g.computeVertexNormals();
    put(g, linen, side * (ww / 2 + 0.17), low + wh - 1.02, BACK + 0.31).castShadow = true;
  }

  // Furniture of the studio, all of the one shared material.
  const things = new Kit(coarse ? 20 : 36),
    BLACKENED: Finish = [0x1a1a1b, 0.5, 0.35],
    BRASS: Finish = [0xa8823f, 0.32, 0.85],
    WALNUT: Finish = [0x5a3420, 0.5, 0],
    PAPER: Finish = [0xb9b2a4, 0.95, 0];
  const rod = (f: Finish, from: number[], to: number[], r: number, sides = 10) => {
    const a = new THREE.Vector3(...(from as [number, number, number])),
      b = new THREE.Vector3(...(to as [number, number, number])),
      g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), sides);
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        b.clone().sub(a).normalize(),
      ),
    );
    const m = a.add(b).multiplyScalar(0.5);
    things.add(g, f, m.x, m.y, m.z);
  };
  rod(
    BRASS,
    [-ww / 2 - 0.5, low + wh + 0.17, BACK + 0.31],
    [ww / 2 + 0.5, low + wh + 0.17, BACK + 0.31],
    0.013,
  );
  for (const side of [-1, 1])
    things.add(
      new THREE.SphereGeometry(0.03, 16, 12),
      BRASS,
      side * (ww / 2 + 0.52),
      low + wh + 0.17,
      BACK + 0.2,
    );
  // In the corner: a roll of paper that comes down the wall and runs out over the floor.
  const px = 2.33,
    pw = 1.55,
    sweep = new THREE.CatmullRomCurve3(
      [
        [2.62, 0.1],
        [1.2, 0.1],
        [0.5, 0.13],
        [0.2, 0.26],
        [0.075, 0.6],
        [0.04, 1.15],
      ].map(([y, z]) => new THREE.Vector3(0, y, z)),
    ),
    paper: number[] = [];
  const line = sweep.getPoints(30);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]],
      l = -pw / 2,
      r = pw / 2;
    paper.push(l, a.y, a.z, l, b.y, b.z, r, b.y, b.z, l, a.y, a.z, r, b.y, b.z, r, a.y, a.z);
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(paper, 3));
  sheet.computeVertexNormals();
  things.add(sheet, PAPER, px, 0, BACK);
  rod(PAPER, [px - pw / 2, 2.66, BACK + 0.1], [px + pw / 2, 2.66, BACK + 0.1], 0.045, 24);
  rod(
    BLACKENED,
    [px - pw / 2 - 0.09, 2.66, BACK + 0.1],
    [px + pw / 2 + 0.09, 2.66, BACK + 0.1],
    0.016,
  );
  // A stool to sit on for a portrait.
  things
    .dial(WALNUT, 0.17, 0.035, px, 0.6, BACK + 0.62)
    .dial(BLACKENED, 0.03, 0.03, px, 0.57, BACK + 0.62);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2),
      z = BACK + 0.62;
    rod(
      WALNUT,
      [px + Math.cos(a) * 0.1, 0.59, z + Math.sin(a) * 0.1],
      [px + Math.cos(a) * 0.19, 0.045, z + Math.sin(a) * 0.19],
      0.013,
    );
    const b = a + Math.PI / 2;
    rod(
      WALNUT,
      [px + Math.cos(a) * 0.16, 0.22, z + Math.sin(a) * 0.16],
      [px + Math.cos(b) * 0.16, 0.22, z + Math.sin(b) * 0.16],
      0.008,
    );
  }
  const tripod = (
    x: number,
    z: number,
    high: number,
    spread: number,
    f: Finish,
    r: number,
    turn = 0,
  ) => {
    for (let i = 0; i < 3; i++) {
      const a = turn + (i / 3) * Math.PI * 2;
      rod(
        f,
        [x + Math.cos(a) * 0.035, high, z + Math.sin(a) * 0.035],
        [x + Math.cos(a) * spread, 0.03, z + Math.sin(a) * spread],
        r,
      );
    }
  };
  // A film lamp of black iron, turned to the paper.
  const lx = 2.78,
    lz = BACK + 1.95,
    ly = 1.86;
  tripod(lx, lz, 1.3, 0.36, BLACKENED, 0.012, 0.4);
  rod(BLACKENED, [lx, 1.25, lz], [lx, ly - 0.17, lz], 0.014);
  const lamp = new Kit(things.round);
  lamp
    .turned(
      BLACKENED,
      [
        [0, -0.2],
        [0.1, -0.19],
        [0.13, -0.14],
        [0.13, 0.1],
        [0.15, 0.11],
        [0.15, 0.14],
        [0.125, 0.14],
      ],
      0,
      0,
      0,
    )
    .turned(
      [0xffdca6, 0.3, 0],
      [
        [0.125, 0.12],
        [0.09, 0.128],
        [0.05, 0.133],
        [0, 0.135],
      ],
      0,
      0,
      0,
    );
  for (let i = 0; i < 4; i++)
    lamp.add(
      new THREE.BoxGeometry(0.2, 0.004, 0.16)
        .translate(0, 0.135, 0.21)
        .rotateX(-0.42)
        .rotateZ((i * Math.PI) / 2),
      BLACKENED,
    );
  for (let i = 0; i < 6; i++)
    lamp.add(
      new THREE.TorusGeometry(0.131, 0.004, 5, things.round),
      BLACKENED,
      0,
      0,
      -0.12 + i * 0.03,
    );
  const head = lamp.make();
  head.lookAt(new THREE.Vector3(px - lx, 1.1 - ly, BACK + 0.4 - lz).normalize());
  head.translate(lx, ly, lz);
  things.parts.push(head);
  const beam = put(
    new THREE.CircleGeometry(0.118, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdfae).multiplyScalar(1.8) }),
    lx,
    ly,
    lz,
  );
  beam.lookAt(px, 1.1, BACK + 0.4);
  beam.translateZ(0.139);
  // Beside the door: a wooden plate camera on its stand, with the black cloth thrown back.
  const vx = 2.42,
    vz = FRONT - 0.72,
    turned = new Kit(things.round);
  tripod(vx, vz, 1.12, 0.42, WALNUT, 0.016, 0.9);
  turned
    .box(WALNUT, 0.2, 0.025, 0.42, 0, 0, 0.02, 0.004)
    .box(WALNUT, 0.27, 0.29, 0.03, 0, 0.025, -0.15, 0.005)
    .box(WALNUT, 0.19, 0.2, 0.022, 0, 0.045, 0.16, 0.004)
    .turned(
      BRASS,
      [
        [0, 0],
        [0.055, 0],
        [0.055, 0.02],
        [0.044, 0.026],
        [0.044, 0.09],
        [0.05, 0.094],
        [0.05, 0.11],
        [0.038, 0.11],
        [0.034, 0.09],
      ],
      0,
      0.145,
      0.17,
    )
    .glass(0.036, 0, 0.145, 0.25);
  for (let i = 0; i < 13; i++) {
    const s = 0.24 - (i / 12) * 0.09 - (i % 2) * 0.016;
    turned.box(
      [0x3a1512, 0.85, 0, LEATHER],
      s,
      s * 1.06,
      0.024,
      0,
      0.145 + (1 - i / 12) * 0.018 - s * 0.53,
      -0.125 + i * 0.0225,
      0,
    );
  }
  for (const side of [-1, 1]) turned.box(BRASS, 0.004, 0.2, 0.016, side * 0.1, 0.02, 0.16, 0);
  const cloth = new THREE.SphereGeometry(0.2, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.62).scale(
      0.92,
      1.05,
      0.72,
    ),
    cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const a = Math.atan2(cp.getZ(i), cp.getX(i)),
      k = 1 + 0.07 * Math.sin(a * 9) * Math.max(0, 0.6 - cp.getY(i) * 3);
    cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) < 0 ? cp.getY(i) * 1.7 : cp.getY(i), cp.getZ(i) * k);
  }
  cloth.computeVertexNormals();
  turned.add(cloth, [0x121110, 0.98, 0], 0, 0.17, -0.2);
  const plate = turned.make();
  plate.rotateY(Math.atan2(-vx, CENTRE - vz) + 0.1).translate(vx, 1.13, vz);
  things.parts.push(plate);

  // The table in the middle: a fluted column and a round top lined with green cloth.
  const column: [number, number][] = [
    [0, 0.02],
    [0.36, 0.02],
    [0.36, 0.07],
    [0.33, 0.085],
    [0.24, 0.1],
    [0.215, 0.14],
    [0.2, 0.46],
    [0.205, 0.78],
    [0.25, 0.83],
    [0.4, 0.862],
    [TABLE.r - 0.02, 0.872],
    [TABLE.r, 0.885],
    [TABLE.r, 0.92],
    [TABLE.r - 0.012, TABLE.h],
    [0, TABLE.h],
  ];
  const turnedWood = new THREE.LatheGeometry(
      column.map(([r, y]) => new THREE.Vector2(r, y)),
      coarse ? 72 : 144,
    ),
    tp = turnedWood.attributes.position,
    tuv = turnedWood.attributes.uv;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i),
      a = Math.atan2(tp.getZ(i), tp.getX(i)),
      flute = y > 0.12 && y < 0.8 ? 1 - 0.055 * (0.5 + 0.5 * Math.cos(a * 24)) : 1;
    tp.setX(i, tp.getX(i) * flute);
    tp.setZ(i, tp.getZ(i) * flute);
    tuv.setXY(i, y > 0.91 ? tp.getX(i) : y * 1.4, y > 0.91 ? tp.getZ(i) : a * 0.32);
  }
  turnedWood.computeVertexNormals();
  put(turnedWood, timber, 0, 0, CENTRE).castShadow = true;
  things
    .add(
      new THREE.TorusGeometry(TABLE.r - 0.055, 0.0045, 8, 96).rotateX(Math.PI / 2),
      BRASS,
      0,
      TABLE.h + 0.001,
      CENTRE,
    )
    .add(
      new THREE.TorusGeometry(TABLE.r + 0.001, 0.007, 8, 96).rotateX(Math.PI / 2),
      BRASS,
      0,
      0.9025,
      CENTRE,
    )
    .add(
      new THREE.CylinderGeometry(TABLE.r - 0.057, TABLE.r - 0.057, 0.003, 72),
      [0x0b1c12, 0.98, 0],
      0,
      TABLE.h + 0.0012,
      CENTRE,
    );
  // Three rolls of film beside the camera.
  for (const [x, z, a, color] of [
    [0.3, 0.13, 0.4, 0x1c4d2c],
    [0.35, 0.03, 1.3, 0x9d998e],
    [0.27, -0.13, 0, 0x1c4d2c],
  ]) {
    const flat = a > 1,
      roll35 = new Kit(20)
        .dial([color, 0.35, 0.25], 0.0125, 0.034, 0, 0.004, 0)
        .dial(BLACKENED, 0.0135, 0.004, 0, 0, 0)
        .dial(BLACKENED, 0.0135, 0.004, 0, 0.038, 0)
        .dial(BLACKENED, 0.0045, 0.006, 0, 0.042, 0)
        .make(1.9);
    if (flat) roll35.rotateZ(Math.PI / 2).translate(0.03, 0.0255, 0);
    roll35.rotateY(a).translate(x, TABLE.h + 0.003, CENTRE + z);
    things.parts.push(roll35);
  }
  const furniture = new THREE.Mesh(things.make(), metal);
  furniture.castShadow = furniture.receiveShadow = true;
  group.add(furniture);

  const fuji = fujifilm(metal, SCALE);
  fuji.position.set(-0.02, TABLE.h + 0.0035, CENTRE + 0.03);
  group.add(fuji);
  const hit = put(
    new THREE.CylinderGeometry(TABLE.r, TABLE.r * 0.6, 0.62, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
    0,
    TABLE.h + 0.02,
    CENTRE,
  );
  hit.receiveShadow = false;

  return {
    group,
    metal,
    timber,
    mirror,
    hit,
    /** Where the camera on the table is looked at. */
    at: new THREE.Vector3(-0.02, TABLE.h + 0.0375 * SCALE, CENTRE + 0.03),
    /** As it is turned by the guest. */
    turn(angle: number) {
      fuji.rotation.y = angle;
    },
    run(time: number) {
      if (!still) air.value = time;
    },
    /** The lamps of the room: over the table, in its middle, and at the window. */
    lamp: new THREE.Vector3(0.35, HIGH - 0.12, CENTRE + 0.55),
    warm: new THREE.Vector3(-0.5, 2.55, CENTRE + 0.2),
    cool: new THREE.Vector3(0, 1.75, BACK + 0.55),
    dispose() {
      mirror.dispose();
      rug.dispose();
    },
  };
}
