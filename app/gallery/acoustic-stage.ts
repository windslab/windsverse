import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { bar, CLOTH, finished, Kit, ROUGH, WOOD_X, WOOD_Y, type Finish } from './cameras';
import {
  acoustic,
  cajon,
  CHROME,
  cord,
  cushion,
  digitalPiano,
  pianoBench,
  INK,
  MATT,
  pot,
  STEEL,
  cajonPedal,
  chimes,
  crash,
  tabletScreen,
  bow,
  violin,
  celloBelly,
  celloEdge,
} from './instruments';
import { carpet } from './photo-studio';
import { foliage, pothos, spiderPlant } from './plants';
import { edisonBulb } from './front-door';
import { roomMirror } from './room-mirror';
import { askew, laid, shaped, sheet, floorMarks, wob } from './wear';
import { blanket, pillow, velvet } from './velvet';

// Noisegasm: the corner for live acoustics at the café, as a small square room. A bench under a mirror
// framed in wood, a guitar, a cajon, a lamp. Over the mirror a sheet of plywood slopes up from the wall
// with a second mirror in it, just as wide, and where that one ends the ceiling runs on level. Beside
// the mirror somebody has drawn the solar system on the wall with a marker. Seen from the doorway
// (z = 0) it lies along -z. All of it stands on a low stage of concrete; before that the floor of the
// hall runs on.

const HALF = 2.12,
  FRONT = -0.36,
  /** The wall with the mirror, and how high it is up to the plywood. */
  WALL = { z: -5.2, high: 2.76 },
  /** The table stands in the middle before the bench; the stage ends half a metre in front of it. */
  T = { x: 0, z: WALL.z + 1.16, h: 0.53, r: 0.322 },
  STAGE = { h: 0.26, deep: 1.16 + 0.322 + 0.5 },
  /** The mirror over the bench; its frame is `rim` wide. The one in the slope is as wide as both. */
  LOOK = { x: 0, y: 1.68, w: 1.6, h: 1.12 },
  rim = 0.088,
  WIDE = LOOK.w + rim * 2,
  /** The sloping sheet: a strip of wood, the mirror, and a narrow strip again. */
  SLOPE = 0.56,
  HOLE = { w: WIDE, h: 1.12, x: 0, y: 0.12 + 0.56 },
  RL = 0.12 + HOLE.h + 0.06,
  ROOF = { deep: RL * Math.cos(SLOPE), rise: RL * Math.sin(SLOPE) },
  HIGH = WALL.high + ROOF.rise;
/** What one looks at from the door, and how far one stands from it. */
export const SCENE = { x: 0, y: 1.56, z: WALL.z + 1.05, far: 3.65 };
export const MURAL_SPOT = {
  x: 1.41,
  // Its first letters begin at the height of the mirror's frame.
  y: LOOK.y + LOOK.h / 2 + rim + 0.052 - 0.91,
  z: WALL.z,
  w: 0.84,
  h: 1.82,
};

const PINE: Finish = [0x74522f, 0.55, 0, WOOD_Y],
  PINE_X: Finish = [0x6e4d2b, 0.55, 0, WOOD_X],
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

/**
 * Makes a drawing look drawn: everything in it, letters too, wavers a little, and the ink runs out and
 * comes back. `k` is the number of pixels to a millimetre.
 */
function unsteady(c: HTMLCanvasElement, k: number) {
  const x = c.getContext('2d')!,
    { width: W, height: H } = c,
    from = x.getImageData(0, 0, W, H),
    to = x.createImageData(W, H),
    a = from.data,
    b = to.data,
    // Two waves for each line and column, enough to never repeat visibly.
    // (The sine of a sum is taken apart, so that no pixel has to ask for one of its own.)
    across = new Float64Array(W * 8);
  for (let i = 0; i < W; i++) {
    const u = i / k,
      e = Math.sin(u * 0.021) * 1.4,
      f = Math.sin(u * 0.13 + 1) * 1.1;
    [e, f * 2, u * 0.027, u * 0.21 + e].forEach((angle, n) => {
      across[i * 8 + n * 2] = Math.sin(angle);
      across[i * 8 + n * 2 + 1] = Math.cos(angle);
    });
  }
  for (let y = 0; y < H; y++) {
    const v = y / k,
      p = Math.sin(v * 0.017) * 1.8,
      q = Math.sin(v * 0.11 + 2) * 1.2,
      [s0, s1, s2, s3] = [v * 0.031, v * 0.19 + p, p, q * 2].map(Math.sin),
      [c0, c1, c2, c3] = [v * 0.031, v * 0.19 + p, p, q * 2].map(Math.cos),
      fade = p * 2 + Math.sin(v * 0.06) * 2;
    for (let i = 0, o = 0; i < W; i++, o += 8) {
      const sx =
          i +
          ((s0 * across[o + 1] + c0 * across[o]) * 2.6 +
            (s1 * across[o + 3] + c1 * across[o + 2]) * 0.85) *
            k,
        sy =
          y +
          ((s2 * across[o + 5] + c2 * across[o + 4]) * 2.6 +
            (s3 * across[o + 7] + c3 * across[o + 6]) * 0.85) *
            k,
        x0 = Math.floor(sx),
        y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) continue;
      const n = (y0 * W + x0) * 4 + 3,
        fx = sx - x0,
        fy = sy - y0,
        ink =
          (a[n] * (1 - fx) + a[n + 4] * fx) * (1 - fy) +
          (a[n + W * 4] * (1 - fx) + a[n + W * 4 + 4] * fx) * fy;
      if (!ink) continue;
      const m = (y * W + i) * 4;
      b[m] = 26;
      b[m + 1] = 23;
      b[m + 2] = 25;
      b[m + 3] = ink * (0.8 + 0.2 * Math.sin((i / k) * 0.05 + fade));
    }
  }
  x.putImageData(to, 0, 0);
}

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
    const x = c.getContext('2d', { willReadFrequently: true })!,
      roll = dice(1930),
      INKY = '#1a1719';
    x.setTransform(k, 0, 0, k, 0, 0);
    x.clearRect(0, 0, W, H);
    x.strokeStyle = x.fillStyle = INKY;
    x.lineCap = x.lineJoin = 'round';
    /** A line as a hand draws it: never quite straight, now thicker, now thinner. */
    const line = (points: number[][], w = 3.2, shake = 2.1) => {
      const beat = roll() * 7;
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1],
          [bx, by] = points[i];
        // The hand presses and lets go.
        x.lineWidth = w * (0.62 + 0.5 * Math.abs(Math.sin(beat + i * 0.37)) + roll() * 0.3);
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
            // No circle comes out round, nor ends where it began.
            q =
              r *
              (1 +
                Math.sin(a * 2 + off) * 0.02 +
                Math.sin(a * 3 - off * 2) * 0.013 +
                Math.sin(a * 7 + off) * 0.004 +
                (i / n - 0.5) * 0.03),
            [px, py] = [Math.cos(a) * q, Math.sin(a) * q * flat];
          return [
            cx + px * Math.cos(turn) - py * Math.sin(turn),
            cy + px * Math.sin(turn) + py * Math.cos(turn),
          ];
        }),
        w,
        1.7,
      );
    };
    /** Short strokes that shade a ball on the lower right. */
    const shade = (cx: number, cy: number, r: number, much = 1) => {
      x.save();
      x.beginPath();
      x.arc(cx, cy, r, 0, 7);
      x.clip();
      for (let i = 0; i < 17 * much; i++) {
        const a = -0.55 + ((i + (roll() - 0.5) * 1.1) / (17 * much)) * 2.5,
          far = r * (0.7 - 0.2 * Math.sin(i * 1.7) + (roll() - 0.5) * 0.24),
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
      arc(cx + 1.8, cy - 1.2, r - 2, 2.6 + roll(), 6 + roll() * 2, 2.4);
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
      // Letter by letter, none on quite the same line, or the same size as the last.
      x.textAlign = 'left';
      const letters = [...text].map((t) => ({ t, size: size * (0.9 + roll() * 0.22) })),
        font = (n: number) => `italic 400 ${n}px 'Crimson Marker', Georgia, serif`;
      let at = 0;
      for (const one of letters) {
        x.font = font(one.size);
        at -= (x.measureText(one.t).width + 1.5) / 2;
      }
      for (const { t, size: n } of letters) {
        x.save();
        x.font = font(n);
        x.translate(at, (roll() - 0.5) * 6);
        x.rotate((roll() - 0.5) * 0.16);
        x.fillText(t, 0, 0);
        x.lineWidth = 0.9 + roll() * 1.5;
        x.strokeText(t, 0, 0);
        x.restore();
        at += x.measureText(t).width + 1.5;
      }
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
        x.translate(at, 142 + (n > 100 ? 9 : 0) + (roll() - 0.5) * 9);
        x.rotate((roll() - 0.5) * 0.07);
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
    unsteady(c, k);
    map.needsUpdate = true;
  };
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
  ).then((faces) => {
    for (const one of faces) document.fonts.add(one);
    draw();
  }, draw);
  return map;
}

/** How high above the foot of the guitar its neck widens into the head. */
const NUT = 0.9;
/** Where the three musicians sit, how high that is, and which way they look. */
export const PLACES = {
  sings: { x: 0.22, z: WALL.z + 0.42, y: 0.475, way: 0.02 },
  guitar: { x: -0.68, z: WALL.z + 0.42, y: 0.475, way: 0.12 },
  cello: { x: 1.26, z: WALL.z + 1.3, y: 0.488, way: -0.42 },
};

export function acousticStage(
  plaster: (color: number) => THREE.MeshStandardMaterial,
  time: { value: number },
  coarse: boolean,
) {
  const group = new THREE.Group(),
    metal = finished(),
    fine = coarse ? 16 : 24,
    k = new Kit(fine, coarse ? 1 : 2),
    { z: Z } = WALL,
    TOP = STAGE.h;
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

  const sharp = coarse ? 2 : 4,
    marks: THREE.Texture[] = [];

  // ——— The stage: a slab cast by hand. Its edge is worn round and has lost a few chips.
  const concrete = plaster(0x8b8880),
    chips = [
      [-1.62, 0.05, 0.03],
      [-0.94, 0.03, 0.014],
      [-0.21, 0.07, 0.022],
      [0.38, 0.025, 0.02],
      [0.86, 0.09, 0.016],
      [1.57, 0.04, 0.034],
    ],
    front = Z + STAGE.deep,
    nose = 0.03;
  put(
    metres(HALF * 2, STAGE.deep - nose).rotateX(-Math.PI / 2),
    concrete,
    0,
    TOP,
    Z + (STAGE.deep - nose) / 2,
  );
  {
    const N = coarse ? 150 : 330,
      line = [
        [-nose, 0],
        [-nose * 0.55, -0.0025],
        [-nose * 0.22, -0.009],
        [-0.002, -0.021],
        [0, -0.04],
        [0, -0.09],
        [0, -TOP],
      ],
      at: number[] = [],
      uv: number[] = [],
      index: number[] = [];
    for (let i = 0; i <= N; i++) {
      const x = -HALF + (i / N) * HALF * 2;
      let gone = 0;
      for (const [cx, wide, deep] of chips)
        gone += deep * Math.exp(-(((x - cx) / wide) ** 2)) * (0.8 + 0.35 * wob(x * 60, cx));
      line.forEach(([dz, dy], q) => {
        const hit = [0, 0.5, 0.9, 1, 0.55, 0.05, 0][q],
          rough = q && q < 5 ? 0.0014 * wob(x * 9, q * 1.3) + 0.0008 * wob(x * 60, q * 3) : 0;
        at.push(x, TOP + dy - gone * hit * 0.7, front + dz - gone * hit + rough);
        uv.push(x, dy - dz);
        if (i && q) {
          const n = line.length,
            a = (i - 1) * n + q - 1,
            b = i * n + q - 1;
          index.push(a, a + 1, b, b, a + 1, b + 1);
        }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    put(g, concrete).castShadow = true;
  }
  const trodden = floorMarks(HALF * 2, STAGE.deep, sharp, 73);
  marks.push(trodden);
  put(
    new THREE.PlaneGeometry(HALF * 2, STAGE.deep - nose).rotateX(-Math.PI / 2),
    laid(trodden),
    0,
    TOP + 0.001,
    Z + (STAGE.deep - nose) / 2,
  );

  // ——— The plywood: the sloping sheets first, `x` along the wall and `y` up the slope.
  const PLY = (i: number): Finish => [[0x5c3d23, 0x654428, 0x523720][i % 3], 0.44, 0, ROUGH],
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
    roof.box(PLY(i), w - 0.005, RL - 0.003, 0.014, x + w / 2, 0, -0.007 - i * 0.002, 0);
    roof.parts.push(askew(roof.parts.pop()!, 0, 0, i ? -0.0006 : 0.0011));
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
      flat.box(PLY(i), w - 0.005, row - 0.008, 0.014, x + w / 2, r * row, -0.007, 0);
      flat.parts.push(
        askew(flat.parts.pop()!, 0.0016 * wob(r, w), 0.0016 * wob(w, r, 2), 0.0028 * wob(r * 3, w)),
      );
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
  roof.parts.push(...roof.parts.splice(-6).map((g, i) => askew(g, 0, 0, 0.09 * wob(i * 2.1, i))));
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
  // Sawn and nailed by hand: no corner closes perfectly, no board has the colour of the next.
  k.parts.push(
    ...k.parts
      .splice(-12)
      .map((g, i) => (i % 6 > 1 ? g : askew(g, 0, 0, 0.0036 * wob(i * 1.9, i)))),
  );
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
      .rotateY(0.13)
      .rotateZ(-0.035)
      .translate(0.08, 2.43, Z + 0.17),
  );
  k.box(MATT, 0.05, 0.07, 0.04, 0.07, 2.47, Z + 0.02, 0.006);
  cord(
    k,
    INK,
    [
      [0.05, 2.53, Z + 0.03],
      [-0.05, 2.57, Z + 0.008],
      [-0.1, 2.66, Z + 0.006],
      [-0.24, 2.72, Z + 0.008],
      [-0.3, 2.77, Z + 0.02],
    ],
    0.0032,
  );
  cord(
    k,
    INK,
    [
      [-0.3, 2.75, Z + 0.012],
      [-0.5, 2.7, Z + 0.006],
      [-0.8, 2.72, Z + 0.006],
      [-0.95, 2.76, Z + 0.012],
    ],
    0.0032,
  );
  /** Halfway between the frame of the mirror and the corner on the left. */
  const BETWEEN = -(HALF + WIDE / 2) / 2;
  // A photograph of this very corner, taped up beside the telephone.
  const photo = paint(coarse ? 256 : 512, coarse ? 205 : 410, (x) => {
      x.fillStyle = '#d9d0bd';
      x.fillRect(0, 0, 512, 410);
    }),
    shot = new Image();
  shot.onload = () => {
    const c = photo.image as HTMLCanvasElement,
      x = c.getContext('2d')!,
      edge = c.width * 0.035;
    x.drawImage(shot, edge, edge, c.width - edge * 2, c.height - edge * 2);
    // Faded a little by the years on the wall.
    x.fillStyle = 'rgba(214,160,96,.1)';
    x.fillRect(0, 0, c.width, c.height);
    photo.needsUpdate = true;
  };
  shot.src = `/gallery/memoirs/${coarse ? '2-s' : '2'}.webp?v=1`;
  marks.push(photo);
  put(
    new THREE.PlaneGeometry(0.3, 0.24),
    new THREE.MeshStandardMaterial({ roughness: 0.55, map: photo }),
    -1.93,
    2.0,
    Z + 0.006,
  ).rotation.set(-0.02, 0, 0.035);
  for (const [x, y, turn] of [
    [-2.06, 2.105, 0.7],
    [-1.79, 2.115, -0.6],
  ])
    k.parts.push(
      new Kit(8, 0)
        .add(new THREE.PlaneGeometry(0.05, 0.018), [0xb9a878, 0.8, 0])
        .make()
        .rotateZ(turn)
        .translate(x, y, Z + 0.0085),
    );
  // The telephone: the handset on its left, a curly cord down and up again.
  const phone = new Kit(fine, 2),
    CREAM: Finish = [0xc2b493, 0.42, 0],
    KEY: Finish = [0xddd4b9, 0.4, 0],
    GREY: Finish = [0xa08f69, 0.45, 0],
    DARK: Finish = [0x23241f, 0.3, 0.1];
  // The bracket on the wall, the body in two halves with a seam, a hump that holds the display.
  phone.box([0x8d7f60, 0.6, 0], 0.13, 0.15, 0.014, 0.02, 0.03, 0.007, 0.004);
  phone.box(BEIGE, 0.262, 0.226, 0.026, 0.012, 0, 0.025, 0.01);
  phone.box([0x5d5138, 0.8, 0], 0.256, 0.22, 0.004, 0.012, 0.003, 0.0385, 0.008);
  phone.box(CREAM, 0.26, 0.224, 0.024, 0.012, 0.001, 0.051, 0.01);
  phone.box(CREAM, 0.162, 0.074, 0.016, 0.055, 0.146, 0.064, 0.007);
  phone.box(DARK, 0.146, 0.056, 0.005, 0.055, 0.155, 0.0715, 0.004);
  phone.box([0xb9b19b, 0.35, 0.2], 0.09, 0.041, 0.003, 0.048, 0.1625, 0.074, 0.003);
  // A lamp that blinks when it rings, and three slim keys beside the display.
  phone.box([0xb02a1c, 0.25, 0], 0.007, 0.007, 0.004, 0.113, 0.193, 0.0745, 0.002);
  for (let i = 0; i < 2; i++)
    phone.box(GREY, 0.018, 0.006, 0.004, 0.112, 0.163 + i * 0.012, 0.0745, 0.002);
  // Twelve keys for the numbers and twelve more, one of them pushed in for good.
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 6; i++) {
      const stuck = row === 2 && i === 4,
        round = i > 2;
      phone.box(
        i === 5 && row === 3 ? [0x9c4433, 0.45, 0] : round ? GREY : KEY,
        round ? 0.015 : 0.0185,
        round ? 0.0095 : 0.0135,
        0.009,
        -0.014 + i * 0.0268,
        0.117 - row * 0.0225 + (round ? 0.002 : 0),
        (stuck ? 0.0625 : 0.0655) + 0.0005 * wob(i * 3, row * 2),
        0.003,
      );
    }
  // The loudspeaker, a switch for the volume, screws.
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 13; i++)
      phone.add(
        new THREE.CircleGeometry(0.0013, 8),
        [0x1a1710, 0.9, 0],
        0.066 + i * 0.0048 + (row % 2) * 0.0024,
        0.0145 + row * 0.0046,
        0.0633,
      );
  phone.box(DARK, 0.024, 0.0035, 0.002, 0.008, 0.02, 0.063, 0.001);
  phone.box(GREY, 0.007, 0.008, 0.006, 0.013, 0.0178, 0.0645, 0.0015);
  // The cradle with its hook, and the handset: two full ends and a slim grip with a seam.
  phone.box([0x9b8c69, 0.5, 0], 0.056, 0.216, 0.006, -0.084, 0.005, 0.0625, 0.005);
  phone.box(DARK, 0.016, 0.01, 0.014, -0.084, 0.178, 0.07, 0.003);
  for (const y of [0.034, 0.194])
    phone.add(cushion(0.056, 0.064, 0.044, 0.017, 0.004), BEIGE, -0.084, y, 0.087);
  phone.add(cushion(0.044, 0.23, 0.028, 0.013, 0.003), BEIGE, -0.084, 0.114, 0.108);
  phone.box([0x6d6148, 0.8, 0], 0.0455, 0.19, 0.0012, -0.084, 0.019, 0.1, 0);
  phone.add(new THREE.TorusGeometry(0.0045, 0.0018, 6, 14), DARK, -0.084, 0.001, 0.09);
  // Its line runs down the wall to a socket.
  cord(
    phone,
    [0x9d9070, 0.6, 0],
    [
      [0.09, 0.004, 0.02],
      [0.094, -0.06, 0.008],
      [0.083, -0.4, 0.004],
      [0.092, -0.8, 0.004],
      [0.088, -1.05, 0.006],
    ],
    0.002,
  );
  phone.box([0xc9c0aa, 0.5, 0], 0.045, 0.045, 0.014, 0.088, -1.1, 0.007, 0.004);
  // What is printed on it, and what the years have done: numbers half rubbed off, yellow plastic, dirt.
  const print = sheet(0.262, 0.226, coarse ? 14 : 34, (x, w, h) => {
    const roll = dice(88),
      put = (px: number, py: number) => [px * 100 + w / 2 - 1.2, h - py * 100] as const;
    const old = x.createLinearGradient(0, 0, w, h);
    old.addColorStop(0, 'rgba(150,96,28,.26)');
    old.addColorStop(0.5, 'rgba(150,96,28,.05)');
    old.addColorStop(1, 'rgba(110,70,24,.24)');
    x.fillStyle = old;
    x.fillRect(0.4, 0.4, w - 0.8, h - 0.8);
    x.textAlign = 'center';
    x.fillStyle = '#2b2720';
    const signs = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'],
      under = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', 'OPER', ''],
      other = [
        'M1',
        'M2',
        'M3',
        'MUTE',
        'HOLD',
        'FLASH',
        'REDIAL',
        'VOL',
        'PAUSE',
        'SP',
        'STORE',
        'OFF',
      ];
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 6; i++) {
        const [px, py] = put(-0.014 + i * 0.0268, 0.117 - row * 0.0225);
        x.globalAlpha = 0.45 + roll() * 0.55;
        if (i < 3) {
          x.font = '700 .95px Helvetica, Arial, sans-serif';
          x.fillText(signs[row * 3 + i], px - 0.35, py - 0.35);
          x.font = '600 .32px Helvetica, Arial, sans-serif';
          x.fillText(under[row * 3 + i], px + 0.45, py - 0.42);
        } else {
          x.font = '600 .36px Helvetica, Arial, sans-serif';
          x.fillText(other[row * 3 + i - 3], px, py + 0.22);
        }
      }
    // Dirt gathers around the keys.
    for (let i = 0; i < 90; i++) {
      const [px, py] = put(-0.03 + roll() * 0.17, 0.03 + roll() * 0.11);
      x.globalAlpha = 0.05 + roll() * 0.1;
      x.fillStyle = '#3a2a14';
      x.beginPath();
      x.ellipse(px, py, 0.05 + roll() * 0.35, 0.04 + roll() * 0.12, roll() * 3, 0, 7);
      x.fill();
    }
    x.globalAlpha = 1;
    // A slip of paper with the numbers that matter.
    const [lx, ly] = put(-0.04, 0.206);
    x.save();
    x.translate(lx, ly);
    x.rotate(-0.04);
    x.fillStyle = '#d8cda8';
    x.fillRect(-0.95, 0, 2.3, 5.2);
    x.fillStyle = '#26407c';
    x.textAlign = 'left';
    x.font = 'italic 600 .62px "Bradley Hand", "Segoe Print", cursive, serif';
    ['Bar', 'Dapur', 'Kasir', 'Luna'].forEach((name, i) => x.fillText(name, -0.8, 1.05 + i * 1.15));
    x.strokeStyle = 'rgba(80,60,30,.5)';
    x.lineWidth = 0.03;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.moveTo(-0.85, 1.25 + i * 1.15);
      x.lineTo(1.25, 1.25 + i * 1.15);
      x.stroke();
    }
    x.restore();
  });
  marks.push(print);
  // The display: it still tells the time.
  const lcd = paint(256, 104, (x) => {
    x.fillStyle = '#7d8f4c';
    x.fillRect(0, 0, 256, 104);
    x.fillStyle = 'rgba(30,40,14,.12)';
    x.font = '700 58px ui-monospace, Menlo, monospace';
    x.fillText('88:88', 22, 64);
    x.fillStyle = '#1b2410';
    x.fillText('21:07', 22, 64);
    x.font = '600 20px ui-monospace, Menlo, monospace';
    x.fillText('12-25  FRI', 24, 92);
  });
  marks.push(lcd);
  const curl: THREE.Vector3[] = [],
    TURNS = 74,
    sag = new THREE.CatmullRomCurve3(
      [
        [-0.084, 0.0, 0.09],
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
  const onWall = (g: THREE.BufferGeometry) =>
    g.scale(1.18, 1.18, 1.18).rotateZ(0.022).translate(BETWEEN, 1.62, Z);
  k.parts.push(onWall(phone.make()));
  put(onWall(new THREE.PlaneGeometry(0.262, 0.226).translate(0.012, 0.114, 0.0703)), laid(print));
  put(
    onWall(new THREE.PlaneGeometry(0.076, 0.031).translate(0.048, 0.183, 0.0758)),
    new THREE.MeshStandardMaterial({
      map: lcd,
      roughness: 0.2,
      emissive: 0x9db45a,
      emissiveMap: lcd,
      emissiveIntensity: 0.16,
    }),
  );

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
  b.add(cushion(BENCH.w - 0.03, 0.066, BENCH.d - 0.07, 0.028, 0.002), GREEN, 0, bs + 0.045, 0.018);
  // Under the seat a white chest with two drawers, both shut, side by side.
  const low = 0.068,
    tall = bs - tube - low - 0.006,
    cell = (BENCH.w - tube * 2) / 2,
    face = bd + tube / 2 - 0.012;
  b.box([0xb9b6ad, 0.6, 0], BENCH.w - tube * 2, tall, BENCH.d - 0.05, 0, low, -0.012, 0);
  for (const s of [-1, 1])
    b.box(WHITE, cell - 0.008, tall - 0.012, 0.018, (s * cell) / 2, low, face, 0.003);
  // One of them closes a hair less well; a slot in each for the fingers.
  b.parts.push(askew(b.parts.pop()!, 0, 0, 0.0028));
  for (const s of [-1, 1])
    b.box(
      [0x2a2825, 0.9, 0],
      0.1,
      0.012,
      0.003,
      (s * cell) / 2,
      low + tall - 0.028,
      face + 0.0088,
      0,
    );
  b.box(FRAME, BENCH.w - tube * 2, 0.016, tube, 0, 0.055, bd, 0.002);
  // All of it wrapped in one big blanket of velvet, pulled over in a hurry, with cushions of the same.
  const soft1 = velvet(0x9c8062),
    soft2 = velvet(0x86694c),
    cosy = (g: THREE.BufferGeometry, m: THREE.Material) => {
      put(g, m, BENCH.x, TOP, BENCH.z).castShadow = true;
    };
  cosy(blanket(BENCH.w, coarse), soft1);
  const lounging: [number, number, number, number, number, number, number, number][] = [
    // width, height, x, y, z, and how it leans, lies and turns
    [0.44, 0.42, -0.6, 0.69, -0.1, -0.34, 0.07, 0.26],
    [0.4, 0.37, -0.24, 0.655, -0.06, -0.5, -0.2, -0.12],
    [0.42, 0.4, 0.62, 0.68, -0.09, -0.4, -0.13, -0.24],
    [0.34, 0.3, 0.27, 0.64, -0.11, -0.42, 0.06, 0.1],
  ];
  lounging.forEach(([w, h, x, y, z, a, c, d], i) =>
    cosy(
      pillow(w, h, i).rotateZ(c).rotateX(a).rotateY(d).translate(x, y, z),
      i % 2 ? soft2 : soft1,
    ),
  );
  placed(b.make(), BENCH.x, TOP, BENCH.z);
  // The guitar hangs beside the telephone, its head in a fork on the wall.
  const HANG = { x: -1.19, y: 0.97 },
    hook = new Kit(fine, 2);
  hook.box([0x4a2a14, 0.35, 0, WOOD_Y], 0.062, 0.125, 0.018, 0, -0.06, 0.009, 0.006);
  for (const y of [-0.042, 0.048])
    hook.add(new THREE.SphereGeometry(0.005, 12, 8).scale(1, 1, 0.4), STEEL, 0, y, 0.0185);
  bar(hook, MATT, [0, 0, 0.016], [0, 0, 0.098], 0.0065);
  for (const s of [-1, 1])
    cord(
      hook,
      MATT,
      [
        [0, 0, 0.096],
        [s * 0.022, -0.001, 0.099],
        [s * 0.034, 0, 0.112],
        [s * 0.035, 0.002, 0.14],
        [s * 0.034, 0.012, 0.158],
      ],
      0.0072,
    );
  k.parts.push(hook.make().translate(HANG.x, HANG.y + NUT, Z));
  k.parts.push(
    acoustic(fine)
      .translate(0, -NUT, 0)
      .rotateX(-0.02)
      .rotateZ(0.028)
      .translate(HANG.x, HANG.y + NUT, Z + 0.024),
  );

  // ——— Lamp, cajon, table with the microphone.
  const LAMP = { x: -(HALF - 0.225), z: Z + 0.3, y: TOP + 1.42 };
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
            [0, '#f08a34'],
            [0.4, '#ffc878'],
            [0.62, '#ffd48c'],
            [1, '#d07a30'],
          ] as [number, string][])
            g.addColorStop(at, color);
          x.fillStyle = g;
          x.fillRect(0, 0, 4, 128);
        }),
      }),
    );
  shade.position.set(LAMP.x, LAMP.y, LAMP.z);
  shade.rotation.set(0.02, 0.4, -0.045);
  group.add(shade);
  const wire = new Kit(fine, 1);
  for (const [r, y] of [
    [0.205, -0.16],
    [0.13, 0.17],
  ])
    wire.add(
      new THREE.TorusGeometry(r, 0.003, 6, 48).rotateX(Math.PI / 2),
      [0xb99a64, 0.6, 0],
      0,
      y,
      0,
    );
  // The seam of the shade.
  bar(wire, [0xa87c42, 0.7, 0], [0, -0.16, 0.206], [0, 0.17, 0.131], 0.0022);
  k.parts.push(
    wire
      .make()
      .applyMatrix4(
        new THREE.Matrix4().compose(shade.position, shade.quaternion, new THREE.Vector3(1, 1, 1)),
      ),
  );
  // Its chain, and its flex to the socket by the skirting.
  cord(
    k,
    [0xa8894e, 0.35, 0.8],
    [
      [LAMP.x + 0.04, LAMP.y - 0.02, LAMP.z + 0.03],
      [LAMP.x + 0.045, LAMP.y - 0.15, LAMP.z + 0.032],
      [LAMP.x + 0.044, LAMP.y - 0.235, LAMP.z + 0.032],
    ],
    0.0012,
  );
  k.add(
    new THREE.SphereGeometry(0.006, 10, 8),
    [0xa8894e, 0.35, 0.8],
    LAMP.x + 0.044,
    LAMP.y - 0.24,
    LAMP.z + 0.032,
  );
  cord(
    k,
    INK,
    [
      [LAMP.x + 0.1, TOP + 0.014, LAMP.z - 0.05],
      [LAMP.x + 0.19, TOP + 0.005, LAMP.z - 0.1],
      [LAMP.x + 0.16, TOP + 0.005, LAMP.z - 0.2],
      [LAMP.x + 0.27, TOP + 0.03, Z + 0.035],
      [LAMP.x + 0.28, TOP + 0.17, Z + 0.03],
    ],
    0.0034,
  );
  const socket = (x: number, y: number, turn: number) =>
    k.parts.push(
      askew(
        new Kit(fine, 2)
          .box([0xc9c2b0, 0.4, 0], 0.082, 0.082, 0.012, 0, 0, 0.006, 0.006)
          .box([0xb5ad9a, 0.5, 0], 0.052, 0.052, 0.004, 0, 0.015, 0.012, 0.012)
          .box(MATT, 0.036, 0.036, 0.034, 0, 0.023, 0.028, 0.012)
          .make(),
        0,
        0,
        turn,
      ).translate(x, y, Z),
    );
  socket(LAMP.x + 0.28, TOP + 0.16, 0.03);
  const BOX = { x: -1.24, z: Z + 1.04, turn: 0.3, w: 0.36 };
  placed(cajon(fine, BOX.w), BOX.x, TOP + 0.014, BOX.z, BOX.turn);
  // Its pedal, a cymbal on the left and bar chimes on the right of whoever looks at the stage.
  placed(
    cajonPedal(fine),
    BOX.x + Math.sin(BOX.turn) * 0.147,
    TOP + 0.014,
    BOX.z + Math.cos(BOX.turn) * 0.147,
    BOX.turn,
  );
  placed(crash(fine), -1.71, TOP + 0.012, Z + 1.0, 0.4);
  placed(chimes(fine), 1.6, TOP + 0.014, Z + 0.36, -0.3);
  // Where the hands hit it the varnish has gone.
  const slapped = sheet(BOX.w - 0.01, 0.45, coarse ? 6 : 10, (x, w, h) => {
    for (const [px, py, r, a] of [
      [5, 5, 7, 0.4],
      [30, 5, 7.5, 0.42],
      [17.5, 9, 8, 0.26],
      [18, 20, 9, 0.12],
    ]) {
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(232,190,130,${a})`);
      g.addColorStop(1, 'rgba(232,190,130,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 46; i++) {
      const [px, py] = [w * Math.abs((i * 0.618) % 1), h * Math.abs((i * 0.377) % 1)];
      x.strokeStyle = i % 3 ? 'rgba(48,24,10,.35)' : 'rgba(240,206,150,.4)';
      x.lineWidth = 0.05 + (i % 4) * 0.03;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + 2.4 * wob(i, 1), py + 1.4 * wob(1, i));
      x.stroke();
    }
    // A round sticker, half scraped off.
    x.fillStyle = 'rgba(225,215,190,.85)';
    x.beginPath();
    x.arc(28, 37, 3, 0.4, 5.6);
    x.lineTo(27, 36.6);
    x.fill();
    x.fillStyle = 'rgba(30,52,38,.9)';
    x.beginPath();
    x.arc(28, 37, 2.2, 0.7, 5.3);
    x.lineTo(27.4, 36.7);
    x.fill();
  });
  marks.push(slapped);
  const palm = put(new THREE.PlaneGeometry(BOX.w - 0.01, 0.45), laid(slapped));
  palm.geometry.translate(0, 0.252, 0.1462).rotateY(BOX.turn);
  palm.position.set(BOX.x, TOP + 0.014, BOX.z);
  // The piano, with its back to the wall on the right.
  const byWall = (g: THREE.BufferGeometry) =>
    g.rotateY(-Math.PI / 2 + 0.16).translate(HALF - 0.29, TOP + 0.012, Z + 1.27);
  k.parts.push(byWall(digitalPiano(fine)));
  // Its bench has been pulled out to the front: the cellist sits on it (musicians.ts).
  placed(pianoBench(fine), PLACES.cello.x, TOP + 0.012, PLACES.cello.z, PLACES.cello.way);
  // The cello and its bow are played, so they are things of their own.
  const cello = new THREE.Group(),
    fiddle = new THREE.Mesh(violin(fine, 2.12), metal),
    stick = new THREE.Mesh(bow(fine, 0.72), metal);
  fiddle.castShadow = stick.castShadow = true;
  cello.add(fiddle);
  // What years of playing did to its belly: gold where the varnish is thin, dark edges, rosin.
  const varnish = sheet(0.22, 0.355, coarse ? 18 : 40, (x, w, h) => {
    const roll = dice(41),
      trace = (inset: number) => {
        x.beginPath();
        for (const [px, py] of celloEdge(inset)) x.lineTo(px * 100 + w / 2, h - py * 100);
        x.closePath();
      };
    trace(0.001);
    x.save();
    x.clip();
    const gold = x.createRadialGradient(w / 2, h * 0.52, 1, w / 2, h * 0.52, 16);
    gold.addColorStop(0, 'rgba(196,124,56,.42)');
    gold.addColorStop(0.45, 'rgba(170,96,38,.2)');
    gold.addColorStop(1, 'rgba(30,10,2,.42)');
    x.fillStyle = gold;
    x.fillRect(0, 0, w, h);
    // The grain of spruce, close in the middle and wider outwards.
    for (let i = -44; i <= 44; i++) {
      const px = w / 2 + Math.sign(i) * (Math.abs(i) / 44) ** 1.25 * 11;
      x.strokeStyle = `rgba(44,16,4,${0.12 + roll() * 0.2})`;
      x.lineWidth = 0.02 + roll() * 0.035;
      x.beginPath();
      for (let q = 0; q <= 12; q++) x.lineTo(px + 0.05 * wob(i, q * 0.7), (q / 12) * h);
      x.stroke();
    }
    for (const s of [-1, 1]) {
      // Bare wood where the hand and the bow have been.
      const bare = x.createRadialGradient(w / 2 + s * 7, h * 0.86, 0, w / 2 + s * 7, h * 0.86, 3.4);
      bare.addColorStop(0, `rgba(206,150,88,${s > 0 ? 0.5 : 0.28})`);
      bare.addColorStop(1, 'rgba(206,150,88,0)');
      x.fillStyle = bare;
      x.fillRect(0, 0, w, h);
    }
    const rosin = x.createRadialGradient(w / 2, h * 0.43, 0.4, w / 2, h * 0.43, 3.2);
    rosin.addColorStop(0, 'rgba(236,226,206,.32)');
    rosin.addColorStop(1, 'rgba(236,226,206,0)');
    x.fillStyle = rosin;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const [px, py, a] = [roll() * w, roll() * h, roll() * 3];
      x.strokeStyle =
        i % 3 ? `rgba(24,8,2,${0.2 + roll() * 0.3})` : `rgba(226,176,116,${0.2 + roll() * 0.3})`;
      x.lineWidth = 0.015 + roll() * 0.03;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + Math.cos(a) * (0.3 + roll()), py + Math.sin(a) * (0.3 + roll()));
      x.stroke();
    }
    x.restore();
    // The purfling: two dark lines with a light one between them.
    for (const [inset, color, wide] of [
      [0.0062, '#120804', 0.15],
      [0.0062, '#c79a62', 0.06],
    ] as [number, string, number][]) {
      trace(inset);
      x.strokeStyle = color;
      x.lineWidth = wide;
      x.stroke();
    }
  });
  marks.push(varnish);
  const old = laid(varnish);
  old.roughness = 0.6;
  cello.add(new THREE.Mesh(celloBelly(2.12, 0.0003), old));
  // What the tablet on it shows: a player, with a cover of the solar system.
  let song = { title: 'Noisegasm', artist: 'Winds Space', playing: false };
  const player = paint(coarse ? 512 : 1024, coarse ? 368 : 736, () => {}),
    drawPlayer = () => {
      const c = player.image as HTMLCanvasElement,
        x = c.getContext('2d')!,
        fit = (text: string, wide: number) => {
          if (x.measureText(text).width <= wide) return text;
          let t = text;
          while (t.length > 1 && x.measureText(t + '…').width > wide) t = t.slice(0, -1);
          return t.trimEnd() + '…';
        };
      x.setTransform(c.width / 512, 0, 0, c.width / 512, 0, 0);
      x.textAlign = 'left';
      x.fillStyle = '#12100e';
      x.fillRect(0, 0, 512, 368);
      x.fillStyle = '#8d8170';
      x.font = '500 13px system-ui, sans-serif';
      x.fillText('21.07', 24, 26);
      x.fillText('Noisegasm', 414, 26);
      x.fillStyle = '#2c5a38';
      x.beginPath();
      x.roundRect(32, 62, 196, 196, 10);
      x.fill();
      x.strokeStyle = '#e9dcc2';
      x.lineWidth = 3;
      for (const r of [30, 54, 80]) {
        x.beginPath();
        x.arc(130, 160, r, 0, 7);
        x.stroke();
      }
      x.fillStyle = '#f2b35e';
      for (const [px, py, r] of [
        [130, 160, 14],
        [160, 160, 6],
        [92, 122, 8],
        [186, 217, 10],
      ]) {
        x.beginPath();
        x.arc(px, py, r, 0, 7);
        x.fill();
      }
      x.fillStyle = '#f1e8d8';
      x.font = '600 28px system-ui, sans-serif';
      x.fillText(fit(song.title, 226), 256, 108);
      x.fillStyle = '#a99c88';
      x.font = '400 20px system-ui, sans-serif';
      x.fillText(fit(song.artist || 'Winds Space', 226), 256, 140);
      // Back, play or pause, next.
      x.fillStyle = '#f1e8d8';
      x.beginPath();
      x.arc(358, 212, 33, 0, 7);
      x.fill();
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(358 + s * 62, 198);
        x.lineTo(358 + s * 84, 212);
        x.lineTo(358 + s * 62, 226);
        x.fill();
        x.fillRect(358 + s * 86 - 2, 198, 4, 28);
      }
      x.fillStyle = '#12100e';
      if (song.playing) {
        x.fillRect(347, 197, 8, 30);
        x.fillRect(361, 197, 8, 30);
      } else {
        x.beginPath();
        x.moveTo(349, 196);
        x.lineTo(374, 212);
        x.lineTo(349, 228);
        x.fill();
      }
      // A wave of sound along the foot.
      for (let i = 0; i < 64; i++) {
        const tall = 5 + 21 * Math.abs(wob(i * 1.7, 3) * Math.sin(i * 0.23 + 0.4));
        x.fillStyle = song.playing || i < 1 ? '#f2b35e' : '#4a4238';
        x.fillRect(32 + i * 7, 314 - tall, 4, tall * 2);
      }
      player.needsUpdate = true;
    };
  drawPlayer();
  marks.push(player);
  put(byWall(tabletScreen()), new THREE.MeshBasicMaterial({ map: player, color: 0xc4bdb2 }));

  const round = new Kit(coarse ? 48 : 88, 1);
  pot(
    round,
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
  k.parts.push(round.make());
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
  // A singer's microphone.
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
  // Its stand is on the floor beside the table, as high as the mouth of whoever sings from the bench.
  const M = { x: PLACES.sings.x + 0.25, y: TOP + 1.0, z: PLACES.sings.z + 0.42 },
    // An arm brings it to her mouth.
    MIC = {
      x: PLACES.sings.x + 0.03,
      y: TOP + 1.07,
      z: PLACES.sings.z + 0.33,
      lean: 1.15,
      turn: 0.5,
    };
  pot(
    k,
    [0x141416, 0.6, 0.3],
    [
      [0, 0],
      [0.125, 0],
      [0.128, 0.008],
      [0.12, 0.017],
      [0.03, 0.026],
      [0.017, 0.04],
      [0.0105, 0.046],
      [0.0105, 0.5],
      [0.0165, 0.502],
      [0.0175, 0.515],
      [0.0165, 0.545],
      [0.013, 0.56],
      [0.0068, 0.562],
      [0.0068, 0.963],
    ],
    M.x,
    TOP + 0.014,
    M.z,
  );
  // Chrome where the paint has worn off, a clip for the cable.
  k.add(new THREE.CylinderGeometry(0.0072, 0.0072, 0.09, 18), STEEL, M.x, TOP + 0.66, M.z);
  k.box(MATT, 0.022, 0.014, 0.02, M.x, TOP + 0.36, M.z + 0.008, 0.003);
  k.add(
    new THREE.CylinderGeometry(0.009, 0.009, 0.03, 16).rotateZ(Math.PI / 2),
    STEEL,
    M.x,
    M.y - 0.032,
    M.z,
  );
  mic.add(new THREE.CylinderGeometry(0.0205, 0.0185, 0.044, 24, 1, true), MATT, 0, -0.045, 0);
  mic.box(MATT, 0.014, 0.034, 0.02, 0, -0.062, 0.027, 0.004);
  k.parts.push(mic.make().rotateX(-MIC.lean).rotateY(MIC.turn).translate(MIC.x, MIC.y, MIC.z));
  const tail = [
    MIC.x + Math.sin(MIC.turn) * Math.sin(MIC.lean) * 0.155,
    MIC.y - Math.cos(MIC.lean) * 0.155,
    MIC.z + Math.cos(MIC.turn) * Math.sin(MIC.lean) * 0.155,
  ];
  bar(
    k,
    [0x141416, 0.6, 0.3],
    [M.x, M.y - 0.032, M.z],
    [(MIC.x + tail[0]) / 2, (MIC.y + tail[1]) / 2 - 0.024, (MIC.z + tail[2]) / 2],
    0.006,
  );
  cord(
    k,
    INK,
    [
      tail,
      [tail[0] + 0.006, tail[1] - 0.05, tail[2] + 0.02],
      // Slung twice around the stand on its way down.
      [M.x + 0.06, M.y - 0.32, M.z + 0.07],
      [M.x + 0.016, M.y - 0.42, M.z + 0.012],
      [M.x - 0.016, M.y - 0.46, M.z + 0.006],
      [M.x + 0.002, M.y - 0.5, M.z - 0.018],
      [M.x + 0.022, M.y - 0.55, M.z + 0.004],
      [M.x, M.y - 0.62, M.z + 0.022],
      [M.x + 0.014, M.y - 0.8, M.z + 0.024],
      [M.x + 0.09, TOP + 0.07, M.z + 0.1],
      [M.x + 0.14, TOP + 0.022, M.z + 0.17],
      [M.x + 0.02, TOP + 0.022, M.z + 0.34],
      [M.x - 0.12, TOP + 0.022, M.z + 0.24],
      [M.x + 0.06, TOP + 0.022, M.z + 0.16],
      [0.72, TOP + 0.02, T.z - 0.22],
      [1.02, TOP + 0.02, T.z - 0.42],
      [1.2, TOP + 0.02, T.z - 0.3],
      [1.08, TOP + 0.022, T.z - 0.16],
      [0.93, TOP + 0.024, T.z - 0.36],
      [1.1, TOP + 0.02, Z + 0.62],
      [1.2, TOP + 0.02, Z + 0.3],
      [1.16, TOP + 0.03, Z + 0.12],
    ],
    0.0036,
  );

  // The strip it ends at, with the lead of the piano, and tape over the cable.
  const strip = new Kit(fine, 1);
  strip.box([0xbdb6a4, 0.45, 0], 0.3, 0.03, 0.05, 0, 0, 0, 0.008);
  for (let i = 0; i < 4; i++)
    strip.add(
      new THREE.CircleGeometry(0.017, 20).rotateX(-Math.PI / 2),
      [0x8b8576, 0.6, 0],
      -0.1 + i * 0.066,
      0.0304,
      0,
    );
  for (const i of [0, 2]) strip.box(MATT, 0.03, 0.034, 0.03, -0.1 + i * 0.066, 0.03, 0, 0.008);
  strip.box([0xb5351f, 0.35, 0], 0.012, 0.007, 0.018, 0.138, 0.029, 0, 0.002);
  k.parts.push(
    strip
      .make()
      .rotateY(0.08)
      .translate(1.26, TOP + 0.001, Z + 0.09),
  );
  cord(
    k,
    INK,
    [
      [1.29, TOP + 0.05, Z + 0.09],
      [1.32, TOP + 0.03, Z + 0.17],
      [1.5, TOP + 0.006, Z + 0.2],
      [1.78, TOP + 0.006, Z + 0.28],
      [1.85, TOP + 0.02, Z + 0.55],
      [1.84, TOP + 0.4, Z + 0.76],
    ],
    0.0034,
  );
  for (const [x, z, turn] of [
    [0.87, T.z - 0.315, 1.05],
    [1.17, Z + 0.45, 0.2],
  ])
    k.parts.push(
      askew(
        new Kit(8, 1).box([0x101012, 0.7, 0], 0.13, 0.0024, 0.048, 0, 0, 0, 0.0012).make(),
        0,
        turn,
        0.02,
      ).translate(x, TOP + 0.024, z),
    );
  // On the table: rings of old cups, and tonight's songs on a creased sheet.
  const rings = sheet(0.6, 0.6, coarse ? 5 : 9, (x) => {
    for (const [px, py, r] of [
      [19, 22, 3.7],
      [24, 38, 3.6],
      [43, 41, 3.8],
    ])
      for (let q = 0; q < 26; q++) {
        x.strokeStyle = `rgba(196,150,96,${0.12 + 0.22 * Math.abs(wob(q, px))})`;
        x.lineWidth = 0.14 + 0.2 * Math.abs(wob(px, q));
        x.beginPath();
        x.arc(px, py, r + 0.06 * wob(q * 2, py), (q / 26) * 6.3, ((q + 1.2) / 26) * 6.3);
        x.stroke();
      }
    for (let i = 0; i < 50; i++) {
      const a = i * 2.4,
        r = 25 * Math.sqrt(i / 50);
      x.strokeStyle = 'rgba(200,196,190,.13)';
      x.lineWidth = 0.05;
      x.beginPath();
      x.moveTo(30 + Math.cos(a) * r, 30 + Math.sin(a) * r);
      x.lineTo(30 + Math.cos(a) * r + 4 * wob(i, 2), 30 + Math.sin(a) * r + 4 * wob(2, i));
      x.stroke();
    }
  });
  put(
    new THREE.CircleGeometry(0.29, 40).rotateX(-Math.PI / 2),
    laid(rings),
    T.x,
    TOP + T.h + 0.0092,
    T.z,
  );
  const list = sheet(0.15, 0.21, coarse ? 40 : 68, (x) => {
    const roll = dice(77);
    x.fillStyle = '#ddd3bb';
    x.fillRect(0, 0, 15, 21);
    // Ruled, with a red margin, torn out of a notebook.
    x.lineWidth = 0.025;
    x.strokeStyle = 'rgba(70,96,140,.35)';
    for (let y = 3.6; y < 21; y += 1.3) {
      x.beginPath();
      x.moveTo(0, y);
      x.lineTo(15, y);
      x.stroke();
    }
    x.strokeStyle = 'rgba(160,50,40,.4)';
    x.beginPath();
    x.moveTo(2.2, 0);
    x.lineTo(2.2, 21);
    x.stroke();
    x.fillStyle = 'rgba(40,24,10,.75)';
    for (let y = 1; y < 21; y += 1.15) {
      x.beginPath();
      x.arc(0.7, y, 0.19, 0, 7);
      x.fill();
    }
    const write = (text: string, px: number, py: number, size: number) => {
      let at = px;
      for (const t of text) {
        x.save();
        x.font = `${size * (0.94 + roll() * 0.12)}px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`;
        x.translate(at, py + (roll() - 0.5) * 0.14);
        x.rotate((roll() - 0.5) * 0.09 - 0.02);
        x.fillText(t, 0, 0);
        x.restore();
        at += x.measureText(t).width * size + size * 0.02;
      }
      return at;
    };
    x.fillStyle = '#1f2a4c';
    x.font = '1px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
    write('Lagu malam ini', 2.7, 2.7, 1.5);
    [
      ['1. Hujan Sore', 'G'],
      ['2. Kopi Terakhir', 'Am'],
      ['3. Luna', 'D'],
      ['4. Bintang Jatuh', 'C'],
      ['5. Pulang', 'Em'],
      ['6. Angin Malam', 'F'],
      ['7. Sampai Jumpa', 'G'],
    ].forEach(([title, key], i) => {
      const y = 6.05 + i * 1.95,
        to = write(title, 2.7, y, 1.02);
      write(key, 12.7, y, 0.95);
      if (i === 1) {
        // Done already.
        x.strokeStyle = '#1f2a4c';
        x.lineWidth = 0.09;
        x.beginPath();
        x.moveTo(2.5, y - 0.3);
        x.quadraticCurveTo(6, y - 0.55, to + 0.2, y - 0.28);
        x.stroke();
      }
    });
    x.strokeStyle = 'rgba(150,40,30,.8)';
    x.lineWidth = 0.09;
    x.beginPath();
    x.ellipse(5.2, 9.65, 2.9, 0.85, -0.03, 0.3, 6.7);
    x.stroke();
    x.fillStyle = 'rgba(120,96,60,.22)';
    x.fillRect(0, 10.4, 15, 0.08);
    x.strokeStyle = 'rgba(96,52,18,.28)';
    x.lineWidth = 0.22;
    x.beginPath();
    x.arc(12.4, 18.6, 3.1, 2.4, 6.1);
    x.stroke();
  });
  marks.push(rings, list);
  bar(
    k,
    [0xb98a2c, 0.5, 0],
    [T.x + 0.02, TOP + T.h + 0.017, T.z + 0.18],
    [T.x + 0.15, TOP + T.h + 0.0135, T.z + 0.09],
    0.0036,
  );
  bar(
    k,
    [0xd9b98a, 0.8, 0],
    [T.x + 0.02, TOP + T.h + 0.017, T.z + 0.18],
    [T.x + 0.0095, TOP + T.h + 0.0172, T.z + 0.187],
    0.0022,
  );
  const CUP = new THREE.Vector3(T.x + 0.115, TOP + T.h + 0.0095, T.z - 0.09);
  const page = shaped(new THREE.PlaneGeometry(0.15, 0.21, 10, 16).rotateX(-Math.PI / 2), (p) => {
    p.y +=
      0.004 +
      0.0045 * Math.abs(p.z / 0.1) +
      0.012 * Math.max(0, p.x / 0.075 - 0.4) ** 2 * (p.z > 0 ? 1 : 0.3);
  });
  const paper = put(
    page.rotateY(0.16),
    new THREE.MeshStandardMaterial({ map: list, roughness: 0.95, side: THREE.DoubleSide }),
    T.x - 0.085,
    TOP + T.h + 0.008,
    T.z + 0.045,
  );
  paper.castShadow = true;

  // ——— The carpet, deep red and worn, on the stage only. It has slid a little out of line.
  const RUG = { x: 0.01, z: Z + 0.2 + 0.83, w: HALF * 2 - 0.32, d: 1.66 },
    rug = carpet(RUG.w * 1.62, RUG.d * 1.62, coarse ? 1.7 : 3);
  {
    // Trodden pale where people pass, and never washed.
    const c = rug.image as HTMLCanvasElement,
      x = c.getContext('2d')!,
      roll = dice(1978);
    x.setTransform(c.width / (RUG.w * 100), 0, 0, c.height / 166, 0, 0);
    for (let i = 0; i < 90; i++) {
      const worn = i < 46,
        [px, py] = worn
          ? [RUG.w * (50 + (roll() - 0.5) * 70), 128 + (roll() - 0.5) * 60]
          : [roll() * RUG.w * 100, roll() * 166],
        r = 5 + roll() * 24,
        g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${worn ? '196,158,122' : '26,12,8'},${0.05 + roll() * 0.08})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let i = 0; i < 1500; i++) {
      x.fillStyle = `rgba(${roll() < 0.5 ? '214,180,140' : '20,8,6'},${0.05 + roll() * 0.12})`;
      x.fillRect(roll() * RUG.w * 100, roll() * 166, 0.3 + roll() * 2, 0.25);
    }
    rug.needsUpdate = true;
  }
  const lift = (x: number, z: number) => {
      const ex = Math.max(0, (x - RUG.w / 2 + 0.2) / 0.2),
        ez = Math.max(0, (z - RUG.d / 2 + 0.2) / 0.2);
      return (
        0.0085 +
        0.0035 * wob(x * 3, z * 4) +
        // Ripples towards the front, and one corner that will not lie flat.
        0.007 * Math.max(0, wob(x * 2.2, 0.4)) * Math.max(0, z / RUG.d + 0.1) +
        0.03 * (ex * ez) ** 1.2
      );
    },
    pile = new THREE.MeshStandardMaterial({
      map: rug,
      bumpMap: rug,
      bumpScale: 1.2,
      roughness: 1,
      color: 0xd6a99c,
      side: THREE.DoubleSide,
    }),
    lay = (one: THREE.BufferGeometry, m: THREE.Material) => {
      put(one, m, RUG.x, TOP, RUG.z).rotation.y = 0.009;
    };
  lay(
    shaped(
      new THREE.PlaneGeometry(RUG.w, RUG.d, coarse ? 50 : 110, coarse ? 24 : 50).rotateX(
        -Math.PI / 2,
      ),
      (p) => {
        p.y = lift(p.x, p.z);
        p.z += 0.006 * wob(p.x * 2.4, 2) * (p.z / RUG.d) * 2;
      },
    ),
    pile,
  );
  const fringe: number[] = [],
    loose = dice(1979);
  for (const s of [-1, 1])
    for (let i = 0; i < 190; i++) {
      if (loose() < 0.06) continue;
      const z = -RUG.d / 2 + (i + 0.5) * (RUG.d / 190),
        x = (s * RUG.w) / 2,
        reach = 0.035 + loose() * 0.045,
        bend = (loose() - 0.5) * 0.045,
        up = lift(x, z);
      for (const [a, y, c] of [
        [x, up, z - 0.0034],
        [x, up, z + 0.0034],
        [x + s * reach, Math.max(0.003, up - 0.008), z + bend],
      ])
        fringe.push(a, y, c);
    }
  const threads = new THREE.BufferGeometry();
  threads.setAttribute('position', new THREE.Float32BufferAttribute(fringe, 3));
  threads.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      fringe.map((_, i) => +(i % 3 === 1)),
      3,
    ),
  );
  lay(
    threads,
    new THREE.MeshStandardMaterial({ color: 0xa8967a, roughness: 1, side: THREE.DoubleSide }),
  );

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
    wallInk(drawn, 1),
    MURAL_SPOT.x,
    MURAL_SPOT.y,
    Z + 0.003,
  );
  // What the house is about, in Japanese: "Winds Space is a hyper realistic painting project that uses
  // space and time as the medium".
  const words = paint(1024, 150, (x) => {
    const roll = dice(33);
    x.fillStyle = '#241f1e';
    x.textAlign = 'center';
    ['ウィンズスペースは、空間と時間を媒体とする', '超写実主義の絵画プロジェクトである。'].forEach(
      (text, row) =>
        [...text].forEach((t, i) => {
          x.save();
          x.translate(30 + i * 47, 56 + row * 68 + (roll() - 0.5) * 5);
          x.rotate((roll() - 0.5) * 0.09);
          x.font = `500 ${44 + roll() * 5}px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", "Noto Sans CJK JP", serif`;
          x.fillText(t, 0, 0);
          x.restore();
        }),
    );
  });
  unsteady(words.image as HTMLCanvasElement, 1.2);
  put(new THREE.PlaneGeometry(0.78, 0.114), wallInk(words, 0.95), BETWEEN, 2.19, Z + 0.003);
  // Under the sun the name of the house, in the same marker.
  const name = paint(coarse ? 512 : 1024, coarse ? 188 : 376, () => {}),
    logo = new Image();
  logo.onload = () => {
    // On a canvas of its own: to read the picture back from the graphics chip, while that is still
    // busy with the shaders, would hold up the whole page.
    const { width, height } = name.image as HTMLCanvasElement,
      sheet = document.createElement('canvas'),
      x = sheet.getContext('2d', { willReadFrequently: true })!;
    sheet.width = width;
    sheet.height = height;
    x.drawImage(logo, 0, 0, width, height);
    const all = x.getImageData(0, 0, width, height),
      d = all.data;
    for (let i = 0; i < d.length; i += 4) {
      // Filled in with strokes: thinner here and there, and skipping over the rough wall.
      const [px, py] = [(i / 4) % width, Math.floor(i / 4 / width)],
        stroke =
          0.8 +
          0.2 *
            Math.sin((px * 0.9 + py * 1.25) * (1024 / width) * 0.42 + wob(px / 70, py / 40) * 2),
        grain = Math.abs((Math.sin(px * 12.9898 + py * 78.233) * 43758.5453) % 1);
      d[i + 3] = d[i] * stroke * (grain < 0.07 ? 0.35 : 1);
      d[i] = 26;
      d[i + 1] = 23;
      d[i + 2] = 25;
    }
    x.putImageData(all, 0, 0);
    unsteady(sheet, width / 780);
    (name.image as HTMLCanvasElement).getContext('2d')!.drawImage(sheet, 0, 0);
    name.needsUpdate = true;
  };
  logo.src = '/gallery/logo-engraved.webp?v=1';
  marks.push(name);
  put(
    // As wide as the whole drawing, close under the sun.
    new THREE.PlaneGeometry(0.8, 0.291),
    wallInk(name, 0.9),
    MURAL_SPOT.x,
    MURAL_SPOT.y - MURAL_SPOT.h / 2 - 0.071,
    Z + 0.003,
  ).rotation.z = 0.008;

  // ——— A string of bulbs left lying about on the stage, still burning.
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
      color: 0xffa04a,
      opacity: 0.75,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    glows: THREE.BufferGeometry[] = [],
    // Where each lies on the carpet, and which way its cap points.
    bulbs = [
      [1.02, 0.86, 0.6],
      [0.72, 1.66, 2.5],
      [0.08, 1.78, -0.5],
      [-0.56, 1.34, 1.1],
      [-0.72, 1.76, 3.4],
      [-1.72, 1.6, 0.3],
    ],
    flex: number[][] = [
      [1.36, TOP + 0.05, Z + 0.1],
      [1.4, TOP + 0.03, Z + 0.24],
      [1.22, TOP + 0.02, Z + 0.5],
    ],
    floorGlow: THREE.BufferGeometry[] = [];
  bulbs.forEach(([x, dz, yaw], i) => {
    const z = Z + dz,
      cap = new THREE.Vector3(Math.cos(yaw), 0.06, Math.sin(yaw)).normalize(),
      lying = new THREE.Matrix4().compose(
        new THREE.Vector3(x, TOP + 0.05, z),
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), cap),
        new THREE.Vector3(1.15, 1.15, 1.15),
      ),
      holder = new Kit(fine, 1);
    pot(holder, MATT, [
      [0.017, 0.035],
      [0.022, 0.04],
      [0.024, 0.09],
      [0.012, 0.115],
      [0, 0.118],
    ]);
    k.parts.push(holder.make().applyMatrix4(lying));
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
      ).applyMatrix4(lying),
    );
    const end = [x + cap.x * 0.135, TOP + 0.052, z + cap.z * 0.135],
      away = [x + cap.x * 0.21, TOP + 0.022, z + cap.z * 0.21],
      last = flex[flex.length - 1];
    cord(
      k,
      INK,
      [end, [(end[0] + away[0]) / 2, TOP + 0.042, (end[2] + away[2]) / 2], away],
      0.0042,
    );
    // The cord wanders from one to the next, and curls once on the way.
    const [mx, mz] = [(last[0] + away[0]) / 2, (last[2] + away[2]) / 2],
      side = i % 2 ? 0.13 : -0.12;
    flex.push(
      [mx + side * 0.7, TOP + 0.02, mz + side],
      [mx + side * 0.1, TOP + 0.021, mz + side * 0.35],
      away,
    );
    const s = new THREE.Sprite(halo);
    s.position.set(x, TOP + 0.055, z);
    s.scale.setScalar(0.62);
    s.renderOrder = 5;
    group.add(s);
    floorGlow.push(
      new THREE.PlaneGeometry(1.05, 1.05)
        .rotateX(-Math.PI / 2)
        .translate(x - cap.x * 0.06, TOP + 0.034, z - cap.z * 0.06),
    );
  });
  cord(k, INK, [...flex, [-1.95, TOP + 0.02, Z + 1.2], [-1.98, TOP + 0.02, Z + 0.95]], 0.0045);
  put(mergeGeometries(floorGlow)!, lit(0xff8636, 0.4)).renderOrder = 2;

  // ——— One old bulb in the middle of the room, the little sister of the one by the front door.
  const drop = 0.72,
    pendant = edisonBulb(drop / 0.62, soft),
    HANG_AT = new THREE.Vector3(0, HIGH - drop, Z + 2.15);
  pendant.group.scale.setScalar(0.62);
  pendant.group.position.copy(HANG_AT);
  // Its glow is warm but leaves the corners dark.
  pendant.halos[0].material.opacity = 0.95;
  pendant.halos[1].material.opacity = 0.2;
  group.add(pendant.group);
  pot(
    k,
    MATT,
    [
      [0, -0.03],
      [0.035, -0.026],
      [0.045, 0],
    ],
    HANG_AT.x,
    HIGH - 0.004,
    HANG_AT.z,
  );

  // ——— Two plants hang from the plywood in nets of cord.
  const green = foliage(time, coarse);
  for (const [x, dz, y, r, vines] of [
    [1.76, 1.78, 2.66, 0.105, 1],
    [-1.62, 1.5, 2.72, 0.09, 0],
  ]) {
    const z = Z + dz,
      top = HIGH - 0.01;
    pot(
      k,
      vines ? [0x9b5a38, 0.8, 0] : [0xb9b0a0, 0.45, 0],
      [
        [0, -0.17],
        [r * 0.62, -0.17],
        [r * 0.7, -0.16],
        [r * 0.96, -0.03],
        [r * 1.05, -0.028],
        [r * 1.06, 0.004],
        [r * 0.96, 0.004],
        [r * 0.92, -0.02],
      ],
      x,
      y,
      z,
    );
    pot(
      k,
      [0x1d140d, 1, 0],
      [
        [r * 0.95, -0.016],
        [0, -0.01],
      ],
      x,
      y,
      z,
    );
    const JUTE: Finish = [0x9a8258, 0.95, 0, CLOTH];
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.35) * (Math.PI / 2),
        on = (d: number, h: number) => [x + Math.cos(a) * d, h, z + Math.sin(a) * d];
      cord(
        k,
        JUTE,
        [
          on(0.004, y - 0.21),
          on(r * 0.72, y - 0.172),
          on(r * 1.09, y - 0.01),
          on(r * 0.72, y + 0.2),
          on(0.006, y + 0.42),
        ],
        0.0027,
      );
    }
    k.add(new THREE.SphereGeometry(0.012, 10, 8), JUTE, x, y - 0.21, z);
    k.add(new THREE.CylinderGeometry(0.003, 0.011, 0.11, 10), JUTE, x, y - 0.268, z);
    cord(
      k,
      JUTE,
      [
        [x, y + 0.41, z],
        [x + 0.004, (y + top) / 2 + 0.2, z],
        [x, top - 0.03, z],
      ],
      0.004,
    );
    k.add(new THREE.TorusGeometry(0.014, 0.0028, 6, 18), STEEL, x, top - 0.016, z);
    const leaves = put(
      vines ? pothos(7, r, coarse) : spiderPlant(11, coarse),
      green,
      x,
      y - 0.004,
      z,
    );
    leaves.castShadow = true;
  }
  put(
    mergeGeometries(glows)!,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a34).multiplyScalar(2) }),
  );
  // Lamplight on the wall behind the shade, and on the plywood.
  const pool = put(
    new THREE.PlaneGeometry(3.1, 2.9),
    lit(0xff8a3c, 0.26),
    LAMP.x + 0.1,
    LAMP.y + 0.1,
    Z + 0.006,
  );
  pool.renderOrder = 1;
  // The soft dark under what stands on the floor.
  const dark: THREE.BufferGeometry[] = [],
    under = (w: number, d: number, x: number, y: number, z: number) =>
      dark.push(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z));
  under(2.5, 1.15, BENCH.x, TOP + 0.016, BENCH.z);
  under(0.62, 1.7, 1.83, TOP + 0.0162, Z + 1.27);
  under(0.6, 0.6, BOX.x, TOP + 0.0165, BOX.z);
  under(0.75, 0.75, PLACES.cello.x, TOP + 0.0161, PLACES.cello.z);
  under(0.36, 0.36, M.x, TOP + 0.0162, M.z);
  under(0.44, 0.44, -1.71, TOP + 0.0164, Z + 1.0);
  under(0.42, 0.42, 1.6, TOP + 0.0167, Z + 0.36);
  under(0.95, 0.95, T.x, TOP + 0.0168, T.z);
  under(0.5, 0.5, LAMP.x, TOP + 0.016, LAMP.z);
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

  // ——— What one can step up to: where to look, from which side, how much has to be in view, and the
  // box that takes the click.
  const hits: THREE.Mesh[] = [],
    unseen = new THREE.MeshBasicMaterial({ visible: false }),
    glass = byWall(tabletScreen()),
    facing = new THREE.Vector3().fromBufferAttribute(
      glass.attributes.normal as THREE.BufferAttribute,
      0,
    );
  glass.computeBoundingBox();
  const pad = glass.boundingBox!.getCenter(new THREE.Vector3());
  glass.dispose();
  const spots = Object.fromEntries(
    (
      [
        [
          'mural',
          [MURAL_SPOT.x, MURAL_SPOT.y - 0.13, Z],
          [-0.05, 0.05, 1],
          [0.8, 2],
          [0.82, 2.1, 0.02],
        ],
        ['ipad', pad.toArray(), facing.toArray(), [0.27, 0.2], [0.1, 0.22, 0.28]],
        ['meja', [T.x, TOP + T.h + 0.03, T.z], [0, 1, 0.8], [0.68, 0.5], [0.66, 0.16, 0.66]],
        [
          'gitar',
          [HANG.x, HANG.y + 0.5, Z + 0.08],
          [-0.1, 0.12, 1],
          [0.44, 1.12],
          [0.42, 1.12, 0.14],
        ],
        [
          'cajon',
          [BOX.x + 0.06, TOP + 0.27, BOX.z + 0.1],
          [0.35, 0.5, 1],
          [0.8, 0.66],
          [0.42, 0.52, 0.36],
        ],
        ['cymbal', [-1.71, TOP + 0.6, Z + 1.0], [0.4, 0.5, 1], [0.5, 0.56], [0.42, 0.3, 0.42]],
        ['chimes', [1.6, TOP + 0.62, Z + 0.37], [-0.3, 0.25, 1], [0.56, 0.52], [0.54, 0.4, 0.12]],
        [
          'piano',
          [HALF - 0.36, TOP + 0.72, Z + 1.27],
          [-1, 0.62, 0.42],
          [1.5, 0.9],
          [0.46, 0.8, 1.36],
        ],
        [
          'cello',
          [PLACES.cello.x, TOP + 0.86, PLACES.cello.z],
          [Math.sin(PLACES.cello.way) - 0.25, 0.14, Math.cos(PLACES.cello.way)],
          [0.9, 1.5],
          [0.6, 1.5, 0.6],
        ],
        ['mic', [MIC.x, MIC.y, MIC.z], [0.75, 0.16, 0.7], [0.4, 0.4], [0.14, 0.95, 0.2]],
      ] as [string, number[], number[], number[], number[]][]
    ).map(([id, at, from, [w, h], box]) => {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(...(box as [number, number, number])),
        unseen,
      );
      hit.position.fromArray(at);
      if (id === 'mic') hit.position.y = TOP + 0.55;
      if (id === 'piano') hit.position.y = TOP + 0.42;
      if (id === 'cello') hit.rotation.y = PLACES.cello.way;
      hit.name = id;
      hits.push(hit);
      group.add(hit);
      return [
        id,
        {
          at: new THREE.Vector3().fromArray(at),
          from: new THREE.Vector3().fromArray(from).normalize(),
          w,
          h,
        },
      ];
    }),
  );
  return {
    group,
    metal,
    foliage: green,
    velvet: [soft1, soft2],
    mirrors: [over, behind],
    middle,
    /** Places to step up to by their address, and the boxes that take a click, named the same. */
    spots,
    hits,
    /** What the cellist plays, and the material of it all. */
    cello,
    bow: stick,
    /** The floor of the stage. */
    floor: TOP + 0.014,
    /** Where the drink stands on the table. */
    cup: CUP,
    /** Shows on the tablet what is playing. */
    play(now: typeof song) {
      song = now;
      drawPlayer();
    },
    lamps: {
      /** Inside the shade, over the bulbs on the floor, and the light that falls out of the shade. */
      shade: new THREE.Vector3(LAMP.x + 0.42, LAMP.y - 0.02, LAMP.z + 0.42),
      bulbs: new THREE.Vector3(0.1, TOP + 0.46, Z + 2.08),
      pendant: HANG_AT.clone().setY(HANG_AT.y - 0.05),
      key: new THREE.Vector3(LAMP.x + 0.07, LAMP.y - 0.18, LAMP.z + 0.03),
      aim: new THREE.Vector3(0.7, TOP + 0.25, Z + 1.35),
    },
    dispose() {
      for (const one of [behind, over]) one.dispose();
      for (const map of [drawn, words, soft, rug, ...marks]) map.dispose();
    },
  };
}
