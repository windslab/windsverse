import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { bar, CLOTH, finished, Kit, WOOD_X, WOOD_Y, type Finish } from './cameras';
import { acoustic, cajon, CHROME, cord, cushion, INK, MATT, pot, STEEL } from './instruments';
import { carpet } from './photo-studio';
import { roomMirror } from './room-mirror';

// Noisegasm: the corner for live acoustics at the café, as a small square room. A bench under a mirror
// framed in wood, a guitar, a cajon, a lamp. Over the mirror a sheet of plywood slopes up from the wall
// with a second mirror in it, just as wide, and where that one ends the ceiling runs on level. Beside
// the mirror somebody has drawn the solar system on the wall with a marker. Seen from the doorway
// (z = 0) it lies along -z.

const HALF = 1.98,
  FRONT = -0.36,
  /** The wall with the mirror, and how high it is up to the plywood. */
  WALL = { z: -5.2, high: 2.5 },
  /** The mirror over the bench; its frame is `rim` wide. The one in the slope is as wide as both. */
  LOOK = { x: 0, y: 1.42, w: 1.6, h: 1.12 },
  rim = 0.088,
  WIDE = LOOK.w + rim * 2,
  /** The sloping sheet: a strip of wood, the mirror, and a narrow strip again. */
  SLOPE = 0.56,
  HOLE = { w: WIDE, h: 1.12, x: 0, y: 0.12 + 0.56 },
  RL = 0.12 + HOLE.h + 0.06,
  ROOF = { deep: RL * Math.cos(SLOPE), rise: RL * Math.sin(SLOPE) },
  HIGH = WALL.high + ROOF.rise;
/** What one looks at from the door, and how far one stands from it. */
export const SCENE = { x: 0, y: 1.58, z: WALL.z + 1.05, far: 3.65 };
export const MURAL_SPOT = { x: 1.42, y: 1.42, z: WALL.z, w: 0.84, h: 1.82 };

const PINE: Finish = [0x9c6a35, 0.55, 0, WOOD_Y],
  PINE_X: Finish = [0x9c6a35, 0.55, 0, WOOD_X],
  FRAME: Finish = [0x151517, 0.45, 0.3],
  WHITE: Finish = [0xcdcac2, 0.5, 0],
  GREEN: Finish = [0x22332b, 0.9, 0, CLOTH],
  BEIGE: Finish = [0xb7a887, 0.42, 0];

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

/** The solar system, drawn on the wall by hand with a black marker. */
function mural(coarse: boolean) {
  const W = 840,
    H = 1820,
    k = coarse ? 0.75 : 1.5,
    c = document.createElement('canvas');
  c.width = W * k;
  c.height = H * k;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const draw = () => {
    const x = c.getContext('2d')!,
      roll = dice(1930),
      INKY = '#1a1719';
    x.setTransform(k, 0, 0, k, 0, 0);
    x.clearRect(0, 0, W, H);
    x.strokeStyle = x.fillStyle = INKY;
    x.lineCap = x.lineJoin = 'round';
    /** A line as a hand draws it: never quite straight, now thicker, now thinner. */
    const line = (points: number[][], w = 3.2, shake = 1.3) => {
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1],
          [bx, by] = points[i];
        x.lineWidth = w * (0.8 + roll() * 0.45);
        x.beginPath();
        x.moveTo(ax, ay);
        x.quadraticCurveTo(
          (ax + bx) / 2 + (roll() - 0.5) * shake * 2,
          (ay + by) / 2 + (roll() - 0.5) * shake * 2,
          bx,
          by,
        );
        x.stroke();
      }
    };
    const arc = (
      cx: number,
      cy: number,
      r: number,
      from = 0,
      to = Math.PI * 2,
      w = 3.6,
      flat = 1,
      turn = 0,
    ) => {
      const n = Math.max(6, Math.round((r * Math.abs(to - from)) / 11)),
        off = roll() * 7;
      line(
        Array.from({ length: n + 1 }, (_, i) => {
          const a = from + ((to - from) * i) / n,
            q = r + Math.sin(a * 3 + off) * r * 0.012,
            [px, py] = [Math.cos(a) * q, Math.sin(a) * q * flat];
          return [
            cx + px * Math.cos(turn) - py * Math.sin(turn),
            cy + px * Math.sin(turn) + py * Math.cos(turn),
          ];
        }),
        w,
        0.9,
      );
    };
    /** Short strokes that shade a ball on the lower right. */
    const shade = (cx: number, cy: number, r: number, much = 1) => {
      x.save();
      x.beginPath();
      x.arc(cx, cy, r, 0, 7);
      x.clip();
      for (let i = 0; i < 17 * much; i++) {
        const a = -0.55 + (i / (17 * much)) * 2.5,
          far = r * (0.72 - 0.2 * Math.sin(i * 1.7)),
          [c0, s0] = [Math.cos(a), Math.sin(a)];
        line(
          [
            [cx + c0 * r, cy + s0 * r],
            [cx + c0 * far - 7, cy + s0 * far + 9],
          ],
          1.9,
        );
        if (i % 2)
          line(
            [
              [cx + c0 * r * 0.96, cy + s0 * r * 0.96],
              [cx + c0 * far * 1.1 + 9, cy + s0 * far * 1.1 - 7],
            ],
            1.4,
          );
      }
      x.restore();
    };
    const ball = (cx: number, cy: number, r: number, inside: () => void, much = 1) => {
      arc(cx, cy, r, 0.2, 6.6, 4.4);
      arc(cx + 1, cy, r - 2.5, 3.4, 7, 2.2);
      x.save();
      x.beginPath();
      x.arc(cx, cy, r - 2, 0, 7);
      x.clip();
      inside();
      x.restore();
      shade(cx, cy, r, much);
    };
    const wave = (
      cx: number,
      cy: number,
      r: number,
      y: number,
      lean: number,
      size: number,
      w = 2.6,
    ) =>
      line(
        Array.from({ length: 13 }, (_, i) => {
          const u = (i / 12) * 2 - 1;
          return [cx + u * r, cy + y * r + u * lean * r + Math.sin(u * 4 + y * 9) * size * r];
        }),
        w,
      );
    const label = (text: string, px: number, py: number, size = 46, turn = -0.03) => {
      x.save();
      x.translate(px, py);
      x.rotate(turn);
      x.font = `italic 400 ${size}px 'Crimson Marker', Georgia, serif`;
      x.textAlign = 'center';
      x.fillText(text, 0, 0);
      x.lineWidth = 1.1;
      x.strokeText(text, 0, 0);
      x.restore();
    };
    const star = (px: number, py: number, r: number, points = 4) => {
      for (let i = 0; i < points; i++) {
        const a = (i / points) * Math.PI * (points === 4 ? 2 : 1) - Math.PI / 2,
          q = points === 4 && i % 2 ? r * 0.62 : r;
        if (points === 4)
          line(
            [
              [px, py],
              [px + Math.cos(a) * q, py + Math.sin(a) * q],
            ],
            4.2,
          );
        else
          line(
            [
              [px - Math.cos(a) * r, py - Math.sin(a) * r],
              [px + Math.cos(a) * r, py + Math.sin(a) * r],
            ],
            2.6,
          );
      }
    };
    const five = (px: number, py: number, r: number, turn = 0) =>
      line(
        Array.from({ length: 6 }, (_, i) => {
          const a = turn - Math.PI / 2 + (i * 2 * Math.PI * 2) / 5;
          return [px + Math.cos(a) * r, py + Math.sin(a) * r];
        }),
        2.8,
      );

    // The title, its first letters taller, and what is written under it.
    x.textBaseline = 'alphabetic';
    x.textAlign = 'left';
    const title = [
      ['S', 128],
      ['OLAR', 92],
      [' ', 70],
      ['S', 128],
      ['YSTEM', 92],
    ] as [string, number][];
    const font = (n: number) => `400 ${n}px 'Gloock Marker', Georgia, serif`;
    let long = 0;
    for (const [t, n] of title) {
      x.font = font(n);
      long += x.measureText(t).width + t.length * 4;
    }
    let at = (W - long) / 2;
    for (const [t, n] of title) {
      x.font = font(n);
      for (const letter of t) {
        x.save();
        x.translate(at, 142 + (n > 100 ? 9 : 0) + (roll() - 0.5) * 5);
        x.rotate((roll() - 0.5) * 0.035);
        x.fillText(letter, 0, 0);
        x.restore();
        at += x.measureText(letter).width + 4;
      }
    }
    x.textAlign = 'center';
    x.font = `400 28px 'Crimson Marker Upright', Georgia, serif`;
    x.fillText('«THERE IS NOTHING BIGGER OR OLDER THAN THE UNIVERSE»', W / 2, 196, 770);
    x.fillText('STEPHEN HAWKING', W / 2, 230);

    ball(412, 318, 34, () => wave(412, 318, 34, -0.1, 0.3, 0.2, 2));
    label('Pluto', 512, 330, 42);
    ball(208, 432, 76, () => {
      for (const y of [-0.5, -0.2, 0.05, 0.4, 0.6]) wave(208, 432, 76, y, -0.35, 0.12);
    });
    label('Neptune', 228, 336);
    // Uranus with a storm like a snail, and what circles it.
    ball(604, 548, 136, () => {
      line(
        Array.from({ length: 64 }, (_, i) => {
          const a = i * 0.3,
            r = 6 + i * 1.35;
          return [592 + Math.cos(a) * r, 552 + Math.sin(a) * r * 0.72];
        }),
        3,
      );
      for (const y of [-0.82, -0.66, 0.66, 0.8]) wave(604, 548, 136, y, 0.18, 0.05);
    });
    for (const [a, b] of [
      [-2.5, -2.1],
      [-1.9, -1.5],
      [-1.3, -0.9],
      [-0.7, -0.3],
      [0.0, 0.35],
      [0.5, 0.72],
    ])
      arc(604, 548, 172, a, b, 2.4);
    for (const [a, r] of [
      [-1.4, 9],
      [-0.12, 11],
      [0.85, 7],
    ]) {
      const [px, py] = [604 + Math.cos(a) * 172, 548 + Math.sin(a) * 172];
      arc(px, py, r, 0, 6.6, 3);
    }
    label('Uranus', 700, 362);
    // Saturn: the ring runs behind the ball and before it.
    arc(292, 706, 92, 0.2, 6.6, 4.4);
    for (const y of [-0.55, -0.3, 0.45]) wave(292, 706, 88, y, 0.42, 0.05);
    shade(292, 706, 92);
    x.save();
    x.globalCompositeOperation = 'destination-out';
    x.lineWidth = 30;
    x.beginPath();
    x.ellipse(292, 706, 168, 36, 0.56, 0.12, Math.PI - 0.12);
    x.stroke();
    x.restore();
    for (const r of [156, 170, 184]) {
      arc(292, 706, r, -0.1, Math.PI + 0.1, 3.2, 0.24, 0.56);
      arc(292, 706, r, Math.PI + 0.1, Math.PI + 0.98, 2.8, 0.24, 0.56);
      arc(292, 706, r, -0.98, -0.1, 2.8, 0.24, 0.56);
    }
    label('Saturn', 388, 586);
    ball(610, 890, 102, () => {
      for (const y of [-0.62, -0.42, -0.1, 0.12, 0.62, 0.78]) wave(610, 890, 102, y, -0.32, 0.1, 3);
      arc(584, 928, 22, 0, 6.6, 2.8, 0.7, -0.3);
      arc(584, 928, 11, 0, 6.6, 2.4, 0.7, -0.3);
    });
    for (const [a, b] of [
      [-2.2, -1.8],
      [-1.6, -1.25],
      [-0.5, -0.1],
      [0.15, 0.5],
    ])
      arc(610, 890, 134, a, b, 2.4);
    arc(610 + Math.cos(-0.9) * 134, 890 + Math.sin(-0.9) * 134, 8, 0, 6.6, 3);
    label('Jupiter', 684, 742);
    ball(212, 938, 66, () => {
      for (const y of [-0.5, -0.1, 0.3]) wave(212, 938, 66, y, -0.5, 0.16);
    });
    label('Mars', 88, 946);
    label('Moon', 408, 934, 34);
    x.beginPath();
    x.arc(452, 968, 19, -1.2, 1.9);
    x.quadraticCurveTo(462, 968, 459, 950);
    x.fill();
    // The earth, with two fir trees on top.
    ball(404, 1108, 84, () => {
      line(
        [
          [330, 1080],
          [352, 1060],
          [372, 1076],
          [366, 1104],
          [384, 1122],
          [370, 1150],
          [350, 1142],
          [340, 1112],
          [326, 1106],
        ],
        3,
      );
      line(
        [
          [418, 1042],
          [440, 1062],
          [428, 1084],
          [452, 1098],
          [478, 1080],
        ],
        3,
      );
      line(
        [
          [430, 1170],
          [440, 1144],
          [466, 1134],
          [482, 1146],
        ],
        3,
      );
    });
    for (const [px, py, s] of [
      [344, 1040, 1],
      [364, 1028, 1.15],
    ]) {
      line(
        [
          [px, py],
          [px, py - 42 * s],
        ],
        3,
      );
      for (const q of [12, 22, 32])
        line(
          [
            [px - (14 - q * 0.28) * s, py - (q - 8) * s],
            [px, py - (q + 8) * s],
            [px + (14 - q * 0.28) * s, py - (q - 8) * s],
          ],
          2.6,
        );
    }
    label('Earth', 262, 1112);
    ball(250, 1314, 74, () => {
      for (const y of [-0.55, -0.25, 0.02, 0.3, 0.6]) wave(250, 1314, 74, y, -0.4, 0.13);
    });
    label('Venus', 116, 1290);
    ball(588, 1322, 48, () => {
      for (const [a, b, r] of [
        [-16, -14, 9],
        [12, 8, 12],
        [-10, 20, 6],
        [22, -20, 6],
      ])
        arc(588 + a, 1322 + b, r, 0, 6.6, 2.4);
    });
    label('Mercury', 590, 1252);
    // The sun, asleep, half out of the floor.
    const [sx, sy, sr] = [420, 1790, 214];
    arc(sx, sy, sr, Math.PI, Math.PI * 2, 5);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + ((i + 0.5) / 7) * Math.PI,
        on = (b: number, r: number) => [sx + Math.cos(b) * r, sy + Math.sin(b) * r];
      line(
        [
          on(a - 0.17, sr + 4),
          on(a - 0.12, sr + 44),
          on(a + 0.03, sr + 66),
          on(a - 0.03, sr + 108),
          on(a + 0.1, sr + 74),
          on(a + 0.12, sr + 36),
          on(a + 0.17, sr + 4),
        ],
        4,
      );
      line([on(a - 0.04, sr + 14), on(a + 0.02, sr + 44)], 2.4);
      for (let q = 0; q < 5; q++) {
        const b = a + 0.224 + (q - 2) * 0.034;
        if (b < Math.PI * 2 - 0.02) line([on(b, sr + 18), on(b, sr + 62 + (q % 2) * 26)], 2);
      }
    }
    for (const s of [-1, 1]) {
      const ex = sx + s * 70;
      arc(ex, sy - 118, 32, 0.25, Math.PI - 0.25, 4.6, 0.7);
      for (let q = 0; q < 5; q++) {
        const b = 0.5 + q * 0.53;
        line(
          [
            [ex + Math.cos(b) * 31, sy - 118 + Math.sin(b) * 22],
            [ex + Math.cos(b) * 40, sy - 118 + Math.sin(b) * 32],
          ],
          2.6,
        );
      }
      line(
        [
          [ex - 36, sy - 142],
          [ex, sy - 160],
          [ex + 36, sy - 144],
        ],
        4.4,
      );
      for (let q = 0; q < 9; q++) {
        x.beginPath();
        x.arc(sx + s * (58 + roll() * 66), sy - 74 + roll() * 28, 2.4, 0, 7);
        x.fill();
      }
    }
    line(
      [
        [sx - 12, sy - 146],
        [sx - 16, sy - 100],
        [sx - 22, sy - 84],
        [sx, sy - 74],
        [sx + 20, sy - 86],
      ],
      3.8,
    );
    line(
      [
        [sx - 26, sy - 46],
        [sx - 8, sy - 52],
        [sx, sy - 47],
        [sx + 9, sy - 52],
        [sx + 28, sy - 45],
      ],
      4,
    );
    line(
      [
        [sx - 14, sy - 33],
        [sx + 14, sy - 33],
      ],
      3,
    );
    label('Sun', 712, 1562);
    // Stars, constellations, comets.
    star(776, 214, 26);
    star(104, 1452, 38);
    star(150, 540, 17, 3);
    star(700, 1480, 15, 3);
    for (const [px, py, r, t] of [
      [62, 790, 17, 0.3],
      [774, 716, 14, 0],
      [784, 1068, 15, 0.5],
      [520, 1076, 12, 0.2],
      [58, 336, 11, 0],
      [60, 270, 9, 0.4],
      [62, 1650, 11, 0.6],
    ])
      five(px, py, r, t);
    for (const [px, py] of [
      [62, 790],
      [784, 1068],
      [58, 336],
    ])
      for (const q of [0, 1, 2])
        line(
          [
            [px - 30 + q * 13, py - 28 - q * 5],
            [px - 48 + q * 15, py - 66 - q * 5],
          ],
          2.2,
        );
    for (const net of [
      [
        [128, 1124],
        [66, 1204],
        [142, 1236],
      ],
      [
        [560, 1090],
        [640, 1128],
        [744, 1214],
      ],
      [
        [640, 1128],
        [690, 1270],
      ],
      [
        [118, 300],
        [92, 372],
      ],
      [
        [118, 300],
        [150, 304],
      ],
    ]) {
      line(net, 2.4);
      for (const [px, py] of net) {
        x.beginPath();
        x.arc(px, py, 5, 0, 7);
        x.fill();
      }
    }
    for (let i = 0; i < 120; i++) {
      const [px, py] = [24 + roll() * (W - 48), 260 + roll() * 1280];
      x.beginPath();
      x.arc(px, py, 1.4 + roll() * 2.2, 0, 7);
      x.fill();
    }
    // The wall is rough: a marker skips over it.
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 15000; i++) {
      x.globalAlpha = 0.25 + roll() * 0.6;
      x.fillRect(roll() * W, roll() * H, 0.7 + roll() * 1.7, 0.7 + roll() * 1.3);
    }
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    map.needsUpdate = true;
  };
  draw();
  void Promise.all(
    [
      ['Gloock Marker', 'Gloock-Regular'],
      ['Crimson Marker', 'CrimsonPro-Italic'],
      ['Crimson Marker Upright', 'CrimsonPro-Regular'],
    ].map(([name, file]) =>
      new FontFace(
        name,
        `url(/gallery/fonts/${file}.ttf?v=1)`,
        name === 'Crimson Marker' ? { style: 'italic' } : {},
      ).load(),
    ),
  ).then(
    (faces) => {
      for (const one of faces) document.fonts.add(one);
      draw();
    },
    () => {},
  );
  return map;
}

export function acousticStage(
  plaster: (color: number) => THREE.MeshStandardMaterial,
  coarse: boolean,
) {
  const group = new THREE.Group(),
    metal = finished(),
    fine = coarse ? 16 : 24,
    k = new Kit(fine, coarse ? 1 : 2),
    { z: Z } = WALL,
    TOP = 0;
  const put = <M extends THREE.Material>(g: THREE.BufferGeometry, m: M, x = 0, y = 0, z = 0) => {
    const one = new THREE.Mesh(g, m);
    one.position.set(x, y, z);
    one.receiveShadow = true;
    group.add(one);
    return one;
  };
  /** Plaster wants its size in metres as uv. */
  const metres = (w: number, h: number, u = 0) => {
    const g = new THREE.PlaneGeometry(w, h),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w + u, uv.getY(i) * h);
    return g;
  };
  const placed = (g: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0) =>
    k.parts.push(g.rotateY(turn).translate(x, y, z));

  // ——— Four walls, the one in front with the door.
  const white = plaster(0xbdb5a8),
    long = FRONT - Z;
  put(metres(HALF * 2, WALL.high + 0.05), white, 0, (WALL.high + 0.05) / 2, Z);
  for (const s of [-1, 1])
    put(
      metres(long, HIGH, 5 + s).rotateY((-s * Math.PI) / 2),
      white,
      s * HALF,
      HIGH / 2,
      (Z + FRONT) / 2,
    );
  const doorway = new THREE.Shape(
    [
      [-HALF, 0],
      [HALF, 0],
      [HALF, HIGH],
      [-HALF, HIGH],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  doorway.holes.push(
    new THREE.Path(
      [
        [-1.2, 0],
        [-1.2, 2.72],
        [1.2, 2.72],
        [1.2, 0],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    ),
  );
  put(new THREE.ShapeGeometry(doorway).rotateY(Math.PI), white, 0, 0, FRONT);

  // ——— The plywood: the sloping sheets first, `x` along the wall and `y` up the slope.
  const PLY = (i: number): Finish => [[0xa87438, 0xb07b3d, 0xa27036][i % 3], 0.5, 0, WOOD_X],
    nails = (kit: Kit, x: number, y: number, w: number, h: number) => {
      const n = Math.max(2, Math.round(h / 0.24));
      for (let i = 0; i <= n; i++)
        for (const s of [0.03, w - 0.03])
          kit.add(
            new THREE.CircleGeometry(0.0045, 8),
            [0x3a2a18, 0.6, 0.4],
            x + s,
            y + 0.05 + (i / n) * (h - 0.1),
            0.0006,
          );
    },
    roof = new Kit(fine, 1);
  for (const [i, x, w] of [
    [0, -HALF, 0.94],
    [1, -HALF + 0.94, HALF * 2 - 0.94],
  ]) {
    roof.box(PLY(i), w - 0.004, RL, 0.014, x + w / 2, 0, -0.007, 0);
    nails(roof, x, 0, w, RL);
  }
  // Level from where the mirror ends: three rows of sheets, their joints staggered.
  const flat = new Kit(fine, 1),
    far = Z + ROOF.deep,
    row = (FRONT - far) / 3;
  for (let r = 0; r < 3; r++) {
    const split = [0.4, -0.7, 0.2][r];
    for (const [i, x, w] of [
      [r + 2, -HALF, split + HALF],
      [r, split, HALF - split],
    ]) {
      flat.box(PLY(i), w - 0.004, row - 0.004, 0.014, x + w / 2, r * row, -0.007, 0);
      nails(flat, x, r * row, w, row);
    }
  }
  k.parts.push(
    flat
      .make()
      .rotateX(Math.PI / 2)
      .translate(0, HIGH, far),
  );
  const above = HOLE.x;
  // Clips of black iron hold the glass.
  for (const [x, y, lying] of [
    [-0.5, -1, 0],
    [0.45, -1, 0],
    [-0.45, 1, 0],
    [0.5, 1, 0],
    [-1, 0.1, 1],
    [1, -0.15, 1],
  ])
    roof.box(
      MATT,
      lying ? 0.05 : 0.075,
      lying ? 0.075 : 0.05,
      0.02,
      above + (x * HOLE.w) / 2,
      HOLE.y + (y * HOLE.h) / 2 - 0.03,
      0.012,
      0.004,
    );
  roof.box(
    [0x8fa39a, 0.2, 0.3],
    HOLE.w + 0.012,
    HOLE.h + 0.012,
    0.008,
    above,
    HOLE.y - HOLE.h / 2 - 0.006,
    0.004,
    0,
  );
  // Lying in the wall's plane first, then leaned forward about its lower edge.
  const tilt = new THREE.Matrix4()
    .makeTranslation(0, WALL.high, Z)
    .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - SLOPE));
  k.parts.push(roof.make().applyMatrix4(tilt));

  const middle = new THREE.Vector3(0, 1.6, Z + 2.6),
    box = {
      low: new THREE.Vector3(-HALF, 0, Z),
      top: new THREE.Vector3(HALF, HIGH, FRONT),
      middle,
    },
    behind = roomMirror(LOOK.w, LOOK.h, [1, 1], new THREE.Vector3(0, 0, 1), box, coarse),
    over = roomMirror(
      HOLE.w,
      HOLE.h,
      [1, 1],
      new THREE.Vector3(0, -Math.cos(SLOPE), Math.sin(SLOPE)),
      box,
      coarse,
    );
  behind.position.set(LOOK.x, LOOK.y, Z + 0.022);
  over.applyMatrix4(
    tilt.clone().multiply(new THREE.Matrix4().makeTranslation(above, HOLE.y, 0.0135)),
  );
  group.add(behind, over);
  // Its frame: four boards, the upright ones between the other two.
  for (const s of [-1, 1]) {
    k.box(
      PINE_X,
      LOOK.w + rim * 2,
      rim,
      0.036,
      LOOK.x,
      LOOK.y + s * (LOOK.h / 2 + rim / 2) - rim / 2,
      Z + 0.024,
      0.004,
    );
    k.box(
      PINE,
      rim,
      LOOK.h - 0.002,
      0.034,
      LOOK.x + s * (LOOK.w / 2 + rim / 2),
      LOOK.y - LOOK.h / 2 + 0.001,
      Z + 0.024,
      0.004,
    );
    for (const t of [-1, 1])
      for (const q of [0.02, 0.06])
        k.add(
          new THREE.CircleGeometry(0.004, 8),
          [0x33261a, 0.5, 0.5],
          LOOK.x + s * (LOOK.w / 2 + q),
          LOOK.y + t * (LOOK.h / 2 + rim / 2) + (q - 0.04) * 0.5,
          Z + 0.0425,
        );
  }
  // ——— What hangs on the wall. The speaker, and its wire up to the plywood.
  const box1 = new Kit(fine, 2),
    shell = new THREE.Shape(
      [
        [-0.085, 0],
        [0.085, 0],
        [0.074, 0.14],
        [-0.074, 0.14],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    );
  box1.add(
    new THREE.ExtrudeGeometry(shell, {
      depth: 0.2,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 3,
    }).rotateX(-Math.PI / 2),
    [0x151517, 0.5, 0.05],
  );
  box1.box([0x0d0d0e, 0.95, 0, CLOTH], 0.156, 0.186, 0.004, 0, 0.007, 0.0085, 0.002);
  box1.add(new THREE.SphereGeometry(0.006, 12, 8).scale(1, 1, 0.3), CHROME, 0, 0.026, 0.012);
  k.parts.push(
    box1
      .make()
      .rotateX(0.2)
      .rotateY(0.1)
      .translate(0.08, 2.17, Z + 0.17),
  );
  k.box(MATT, 0.05, 0.07, 0.04, 0.07, 2.21, Z + 0.02, 0.006);
  cord(
    k,
    INK,
    [
      [0.05, 2.27, Z + 0.03],
      [-0.05, 2.31, Z + 0.008],
      [-0.1, 2.4, Z + 0.006],
      [-0.24, 2.46, Z + 0.008],
      [-0.3, 2.51, Z + 0.02],
    ],
    0.0032,
  );
  cord(
    k,
    INK,
    [
      [-0.3, 2.49, Z + 0.012],
      [-0.5, 2.44, Z + 0.006],
      [-0.8, 2.46, Z + 0.006],
      [-0.95, 2.5, Z + 0.012],
    ],
    0.0032,
  );
  // A small print, half behind the lamp.
  put(
    new THREE.PlaneGeometry(0.2, 0.27),
    new THREE.MeshStandardMaterial({
      roughness: 0.8,
      map: paint(200, 270, (x) => {
        x.fillStyle = '#8f5638';
        x.fillRect(0, 0, 200, 270);
        for (const [color, cx, cy, r] of [
          ['#c46a44', 62, 92, 48],
          ['#d9b48c', 128, 150, 66],
          ['#4a2c22', 84, 214, 40],
          ['#e6cfae', 142, 62, 26],
        ] as [string, number, number, number][]) {
          x.fillStyle = color;
          x.beginPath();
          x.ellipse(cx, cy, r, r * 1.25, 0.4, 0, 7);
          x.fill();
        }
      }),
    }),
    -1.43,
    1.6,
    Z + 0.004,
  );
  // The telephone: the handset on its left, a curly cord down and up again.
  const phone = new Kit(fine, 2);
  phone.box(BEIGE, 0.215, 0.235, 0.034, 0, 0, 0.017, 0.012);
  phone.box([0xc2b493, 0.42, 0], 0.205, 0.222, 0.03, 0.002, 0.006, 0.046, 0.012);
  phone.box([0x2b2c25, 0.25, 0.1], 0.088, 0.044, 0.006, 0.05, 0.168, 0.063, 0.004);
  phone.box([0x7f8a5c, 0.3, 0], 0.07, 0.027, 0.004, 0.05, 0.176, 0.066, 0.001);
  for (let i = 0; i < 12; i++)
    phone.box(
      [0xd9cfb2, 0.45, 0],
      0.0175,
      0.0125,
      0.008,
      0.026 + (i % 3) * 0.024,
      0.122 - Math.floor(i / 3) * 0.0205,
      0.064,
      0.003,
    );
  for (let i = 0; i < 4; i++)
    phone.box(
      i ? [0xa08f69, 0.45, 0] : [0x9c4433, 0.45, 0],
      0.0145,
      0.0095,
      0.007,
      -0.006,
      0.122 - i * 0.0205,
      0.064,
      0.003,
    );
  for (let i = 0; i < 5; i++)
    phone.box([0x6d6148, 0.7, 0], 0.074, 0.0024, 0.002, 0.05, 0.022 + i * 0.006, 0.0615, 0);
  phone.box([0xaa9b78, 0.42, 0], 0.052, 0.226, 0.014, -0.07, 0.004, 0.062, 0.006);
  for (const y of [0.012, 0.166])
    phone.add(cushion(0.056, 0.062, 0.05, 0.018, 0.004), BEIGE, -0.071, y + 0.031, 0.088);
  phone.add(cushion(0.042, 0.2, 0.028, 0.013, 0.003), BEIGE, -0.071, 0.12, 0.107);
  const curl: THREE.Vector3[] = [],
    TURNS = 74,
    sag = new THREE.CatmullRomCurve3(
      [
        [-0.074, 0.006, 0.09],
        [-0.082, -0.14, 0.05],
        [-0.075, -0.33, 0.03],
        [-0.048, -0.4, 0.028],
        [-0.024, -0.3, 0.03],
        [-0.02, -0.12, 0.03],
        [-0.022, 0.002, 0.036],
      ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
  for (let i = 0; i <= TURNS * 7; i++) {
    const t = i / (TURNS * 7),
      a = t * TURNS * Math.PI * 2,
      p = sag.getPoint(t);
    curl.push(p.add(new THREE.Vector3(Math.cos(a) * 0.0075, 0, Math.sin(a) * 0.0075)));
  }
  phone.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl), TURNS * 7, 0.0021, 4), BEIGE);
  k.parts.push(phone.make().scale(1.18, 1.18, 1.18).translate(-1.1, 1.4, Z));

  // ——— The bench: a frame of black square tube, white drawers, a dark cushion, a white back.
  const BENCH = { x: 0, z: Z + 0.34, w: WIDE, d: 0.62, seat: 0.37 },
    b = new Kit(fine, coarse ? 1 : 2),
    tube = 0.042,
    [bw, bd, bs] = [BENCH.w / 2 - tube / 2, BENCH.d / 2 - tube / 2, BENCH.seat];
  for (const x of [-bw, bw]) {
    b.box(FRAME, tube, bs, tube, x, 0, bd, 0.003);
    b.box(FRAME, tube, 0.72, tube, x, 0, -bd, 0.003);
    b.box(FRAME, tube, tube, BENCH.d - tube * 2, x, 0.055, 0, 0.003);
    b.box(FRAME, tube, tube, BENCH.d - tube * 2, x, bs - tube, 0, 0.003);
  }
  for (const z of [bd, -bd]) b.box(FRAME, BENCH.w - tube * 2, tube, tube, 0, bs - tube, z, 0.003);
  b.box(FRAME, BENCH.w - tube * 2, tube, tube, 0, 0.055, -bd, 0.003);
  b.box(FRAME, BENCH.w - tube * 2, tube, tube, 0, 0.72 - tube, -bd, 0.003);
  b.box(WHITE, BENCH.w - tube * 2, 0.3, 0.02, 0, bs, -bd, 0);
  b.box(WHITE, BENCH.w - 0.01, 0.016, BENCH.d - 0.01, 0, bs, 0, 0.004);
  b.add(cushion(BENCH.w - 0.03, 0.062, BENCH.d - 0.07, 0.028, 0.004), GREEN, 0, bs + 0.047, 0.018);
  // Under the seat a white chest with two drawers, both shut, side by side.
  const low = 0.068,
    tall = bs - tube - low - 0.006,
    cell = (BENCH.w - tube * 2) / 2,
    face = bd + tube / 2 - 0.012;
  b.box([0xb9b6ad, 0.6, 0], BENCH.w - tube * 2, tall, BENCH.d - 0.05, 0, low, -0.012, 0);
  for (const s of [-1, 1])
    b.box(WHITE, cell - 0.008, tall - 0.012, 0.018, (s * cell) / 2, low, face, 0.003);
  b.box(FRAME, BENCH.w - tube * 2, 0.016, tube, 0, 0.055, bd, 0.002);
  // A cushion at one end.
  b.add(
    cushion(0.4, 0.34, 0.13, 0.05, 0.04).rotateX(-0.3).rotateY(0.25),
    [0x57564f, 0.95, 0, CLOTH],
    -0.63,
    bs + 0.24,
    -0.13,
  );
  placed(b.make(), BENCH.x, TOP, BENCH.z);
  // The guitar lies on it, leaning against the back.
  k.parts.push(
    acoustic(fine)
      .rotateZ(-Math.PI / 2)
      .rotateX(-0.98)
      .rotateY(0.05)
      .translate(BENCH.x - 0.36, TOP + bs + 0.215, BENCH.z + 0.09),
  );

  // ——— Lamp, cajon, table with the microphone.
  const LAMP = { x: -1.72, z: Z + 0.3, y: TOP + 1.42 };
  pot(
    k,
    FRAME,
    [
      [0.13, 0],
      [0.13, 0.012],
      [0.03, 0.022],
      [0.011, 0.03],
      [0.011, LAMP.y - TOP + 0.05],
    ],
    LAMP.x,
    TOP,
    LAMP.z,
  );
  k.add(new THREE.SphereGeometry(0.035, 16, 12), [0xffe6b8, 0.4, 0], LAMP.x, LAMP.y, LAMP.z);
  const shadeLine = [
      [0.205, -0.16],
      [0.13, 0.17],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    shade = new THREE.Mesh(
      new THREE.LatheGeometry(shadeLine, 48),
      new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide,
        map: paint(4, 128, (x) => {
          const g = x.createLinearGradient(0, 128, 0, 0);
          for (const [at, color] of [
            [0, '#b8702a'],
            [0.4, '#ffb054'],
            [0.62, '#ffbc62'],
            [1, '#a8662a'],
          ] as [number, string][])
            g.addColorStop(at, color);
          x.fillStyle = g;
          x.fillRect(0, 0, 4, 128);
        }),
      }),
    );
  shade.position.set(LAMP.x, LAMP.y, LAMP.z);
  group.add(shade);
  for (const [r, y] of [
    [0.205, -0.16],
    [0.13, 0.17],
  ])
    k.add(
      new THREE.TorusGeometry(r, 0.003, 6, 48).rotateX(Math.PI / 2),
      [0xb99a64, 0.6, 0],
      LAMP.x,
      LAMP.y + y,
      LAMP.z,
    );
  placed(cajon(fine), -1.09, TOP + 0.014, Z + 0.46, 0.06);

  const T = { x: 0, z: Z + 1.16, h: 0.44 };
  pot(
    k,
    [0x17171a, 0.35, 0.5],
    [
      [0, 0],
      [0.3, 0],
      [0.315, 0.006],
      [0.322, 0.034],
      [0.317, 0.034],
      [0.309, 0.009],
      [0, 0.007],
    ],
    T.x,
    TOP + T.h,
    T.z,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2),
      [cx, cz] = [Math.cos(a), Math.sin(a)];
    bar(
      k,
      FRAME,
      [T.x + cx * 0.25, TOP + 0.014, T.z + cz * 0.25],
      [T.x + cx * 0.25, TOP + T.h, T.z + cz * 0.25],
      0.007,
    );
    const e = a + Math.PI / 2;
    bar(
      k,
      FRAME,
      [T.x + cx * 0.25, TOP + 0.05, T.z + cz * 0.25],
      [T.x + Math.cos(e) * 0.25, TOP + 0.05, T.z + Math.sin(e) * 0.25],
      0.005,
    );
  }
  pot(
    k,
    [0xe2ded3, 0.25, 0],
    [
      [0, 0],
      [0.034, 0],
      [0.04, 0.01],
      [0.042, 0.088],
      [0.039, 0.088],
      [0.037, 0.012],
      [0, 0.01],
    ],
    T.x + 0.13,
    TOP + T.h + 0.007,
    T.z - 0.1,
  );
  pot(
    k,
    [0x23100a, 0.2, 0],
    [
      [0.0388, 0.07],
      [0, 0.07],
    ],
    T.x + 0.13,
    TOP + T.h + 0.007,
    T.z - 0.1,
  );
  k.add(
    new THREE.TorusGeometry(0.024, 0.005, 8, 24).scale(1, 1.15, 1),
    [0xe2ded3, 0.25, 0],
    T.x + 0.18,
    TOP + T.h + 0.053,
    T.z - 0.1,
  );
  // A singer's microphone, lying on its side, and its cable over the edge.
  const mic = new Kit(fine + 8, 1);
  pot(
    mic,
    [0x1b1b1d, 0.5, 0.25],
    [
      [0, -0.155],
      [0.0115, -0.155],
      [0.012, -0.12],
      [0.0185, -0.01],
      [0.0235, 0.004],
    ],
  );
  pot(
    mic,
    [0x9b9c9e, 0.42, 0.85, CLOTH],
    [
      [0.0235, 0.004],
      [0.027, 0.018],
      [0.0265, 0.04],
      [0.018, 0.058],
      [0, 0.064],
    ],
  );
  mic.add(new THREE.TorusGeometry(0.0272, 0.0024, 8, 32).rotateX(Math.PI / 2), CHROME, 0, 0.027, 0);
  mic.box(STEEL, 0.008, 0.017, 0.004, 0, -0.045, 0.0175, 0.001);
  const my = TOP + T.h + 0.034;
  k.parts.push(
    mic
      .make()
      .rotateZ(Math.PI / 2 - 0.05)
      .rotateY(0.55)
      .translate(T.x - 0.1, my, T.z + 0.06),
  );
  const tail = [
    T.x - 0.1 + Math.cos(0.55) * 0.155,
    my - 0.008,
    T.z + 0.06 - Math.sin(0.55) * 0.155,
  ];
  cord(
    k,
    INK,
    [
      tail,
      [tail[0] + 0.05, my - 0.014, tail[2] + 0.02],
      [T.x + 0.16, my - 0.02, T.z + 0.12],
      [T.x + 0.2, my - 0.016, T.z + 0.2],
      [T.x + 0.235, my + 0.006, T.z + 0.226],
      [T.x + 0.262, my - 0.1, T.z + 0.258],
      [T.x + 0.27, TOP + 0.12, T.z + 0.27],
      [T.x + 0.34, TOP + 0.024, T.z + 0.34],
      [T.x + 0.2, TOP + 0.022, T.z + 0.5],
      [T.x - 0.1, TOP + 0.022, T.z + 0.42],
      [T.x - 0.02, TOP + 0.022, T.z + 0.24],
      [T.x + 0.4, TOP + 0.022, T.z + 0.2],
      [1.2, TOP + 0.018, T.z - 0.1],
      [1.7, TOP + 0.018, Z + 0.45],
      [1.92, TOP + 0.018, Z + 0.06],
    ],
    0.0036,
  );

  // ——— The carpet, deep red and worn, from wall to wall.
  const RUG = { x: 0, z: (Z + FRONT) / 2, w: HALF * 2, d: long },
    rug = carpet(RUG.w * 1.62, RUG.d * 1.62, coarse ? 1.7 : 3),
    pile = new THREE.MeshStandardMaterial({
      map: rug,
      bumpMap: rug,
      bumpScale: 1.2,
      roughness: 1,
      color: 0xd6a99c,
    });
  put(new THREE.BoxGeometry(RUG.w, 0.012, RUG.d), pile, RUG.x, TOP + 0.007, RUG.z);
  // ——— Drawings on the wall: the solar system, and the words by the door side.
  const drawn = mural(coarse),
    wallInk = (map: THREE.Texture, opacity: number) =>
      new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        opacity,
        roughness: 0.8,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
  put(
    new THREE.PlaneGeometry(MURAL_SPOT.w, MURAL_SPOT.h),
    wallInk(drawn, 0.93),
    MURAL_SPOT.x,
    MURAL_SPOT.y,
    Z + 0.003,
  );
  const words = paint(1024, 128, (x) => {
    x.fillStyle = '#2a2624';
    x.font = '500 40px ui-monospace, Menlo, monospace';
    x.fillText('WINDS SPACE IS A HYPER REALISTIC PAINTING', 8, 46, 1000);
    x.fillText('PROJECT THAT USES SPACE AND TIME AS THE MEDIUM', 8, 104, 1000);
  });
  put(new THREE.PlaneGeometry(0.6, 0.075), wallInk(words, 0.7), -1.21, 1.93, Z + 0.003);

  // ——— Bulbs on black cord on either side of the mirrors.
  const soft = paint(128, 128, (x) => {
      const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
      for (const [at, a] of [
        [0, 1],
        [0.2, 0.55],
        [0.5, 0.16],
        [1, 0],
      ])
        g.addColorStop(at, `rgba(255,255,255,${a})`);
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    }),
    lit = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({
        map: soft,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    halo = new THREE.SpriteMaterial({
      map: soft,
      color: 0xff9a44,
      opacity: 0.5,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    glows: THREE.BufferGeometry[] = [],
    bulbs = [
      [-1.36, 2.66, Z + 1.5],
      [1.36, 2.74, Z + 1.5],
    ];
  bulbs.forEach(([x, y, z]) => {
    pot(
      k,
      MATT,
      [
        [0, -0.028],
        [0.03, -0.024],
        [0.036, 0],
      ],
      x,
      HIGH,
      z,
    );
    cord(
      k,
      INK,
      [
        [x, HIGH, z],
        [x + 0.004, (HIGH + y) / 2 + 0.1, z],
        [x, y + 0.1, z],
      ],
      0.0045,
    );
    pot(
      k,
      MATT,
      [
        [0.017, 0.035],
        [0.022, 0.04],
        [0.024, 0.09],
        [0.012, 0.115],
        [0, 0.118],
      ],
      x,
      y,
      z,
    );
    glows.push(
      new THREE.LatheGeometry(
        [
          [0, -0.062],
          [0.022, -0.055],
          [0.036, -0.03],
          [0.035, -0.006],
          [0.021, 0.03],
          [0.018, 0.045],
        ].map(([r, h]) => new THREE.Vector2(r, h)),
        20,
      ).translate(x, y, z),
    );
    const s = new THREE.Sprite(halo);
    s.position.set(x, y, z);
    s.scale.setScalar(0.62);
    s.renderOrder = 5;
    group.add(s);
  });
  put(
    mergeGeometries(glows)!,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa94e).multiplyScalar(1.7) }),
  );
  // Lamplight on the wall behind the shade, and on the plywood.
  const pool = put(
    new THREE.PlaneGeometry(3.1, 2.9),
    lit(0xff6a1e, 0.28),
    LAMP.x + 0.1,
    LAMP.y + 0.1,
    Z + 0.006,
  );
  pool.renderOrder = 1;
  const warmth = put(new THREE.PlaneGeometry(2, RL * 1.05), lit(0xff9836, 0.16), 0, 0, 0);
  warmth.applyMatrix4(
    tilt.clone().multiply(new THREE.Matrix4().makeTranslation(-1.7, RL * 0.42, 0.018)),
  );
  warmth.renderOrder = 1;

  // The soft dark under what stands on the floor.
  const dark: THREE.BufferGeometry[] = [],
    under = (w: number, d: number, x: number, y: number, z: number) =>
      dark.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z));
  under(2.5, 1.15, BENCH.x, TOP + 0.0145, BENCH.z);
  under(0.6, 0.6, -1.09, TOP + 0.0147, Z + 0.46);
  under(0.95, 0.95, T.x, TOP + 0.0149, T.z);
  under(0.5, 0.5, LAMP.x, TOP + 0.0143, LAMP.z);
  put(
    mergeGeometries(dark)!,
    new THREE.MeshBasicMaterial({
      map: soft,
      color: 0x000000,
      opacity: 0.8,
      transparent: true,
      depthWrite: false,
    }),
  );

  const things = put(k.make(), metal);
  things.castShadow = true;

  const press = new THREE.Mesh(
    new THREE.PlaneGeometry(MURAL_SPOT.w, MURAL_SPOT.h),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  press.position.set(MURAL_SPOT.x, MURAL_SPOT.y, Z + 0.01);
  group.add(press);

  return {
    group,
    metal,
    mirrors: [over, behind],
    middle,
    /** The drawing on the wall. */
    mural: press,
    lamps: {
      /** Inside the shade, under the bulbs, and the strong one that throws the shadows. */
      shade: new THREE.Vector3(LAMP.x + 0.02, LAMP.y + 0.02, LAMP.z + 0.5),
      bulbs: new THREE.Vector3(0.3, 2.6, Z + 2.3),
      key: new THREE.Vector3(0.75, 3, Z + 3.7),
      aim: new THREE.Vector3(0, 0.75, Z + 0.4),
    },
    dispose() {
      for (const one of [behind, over]) one.dispose();
      for (const map of [drawn, words, soft, rug]) map.dispose();
    },
  };
}
