import * as THREE from 'three';
import { dice } from './bookcase';

// Stained glass for the windows of the library, each with a picture of its own from nature. The
// picture is painted flat first; then the panes are broken into pieces and set in lead.

type Draw = (x: CanvasRenderingContext2D, tone: (i: number) => string) => void;
export type Motif = { tones: string[]; draw: Draw };

const W = 100,
  H = 196;

const blob = (x: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string) => {
  x.fillStyle = fill;
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.fill();
};
const leaf = (
  x: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  long: number,
  wide: number,
  turn: number,
  fill: string,
) => {
  x.save();
  x.translate(cx, cy);
  x.rotate(turn);
  x.fillStyle = fill;
  x.beginPath();
  x.moveTo(0, 0);
  x.quadraticCurveTo(wide, -long / 2, 0, -long);
  x.quadraticCurveTo(-wide, -long / 2, 0, 0);
  x.fill();
  x.restore();
};
const area = (x: CanvasRenderingContext2D, fill: string, path: string) => {
  x.fillStyle = fill;
  x.fill(new Path2D(path));
};

export const MOTIFS: Motif[] = [
  {
    // The sun going down behind the mountains, over the sea.
    tones: [
      '#e8933a',
      '#f3c04c',
      '#d9542e',
      '#fbe08a',
      '#5b4a86',
      '#3b5f8f',
      '#27706a',
      '#4b9a8a',
      '#1d4e74',
      '#2f7fa8',
      '#7fc0c9',
      '#f4f0dc',
    ],
    draw: (x, t) => {
      x.fillStyle = t(0);
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) {
        const a = Math.PI + (i / 16) * Math.PI;
        x.fillStyle = t(i % 2 ? 1 : 2);
        x.beginPath();
        x.moveTo(50, 92);
        x.lineTo(50 + Math.cos(a) * 220, 92 + Math.sin(a) * 220);
        x.lineTo(50 + Math.cos(a + 0.2) * 220, 92 + Math.sin(a + 0.2) * 220);
        x.fill();
      }
      blob(x, 50, 90, 25, t(1));
      blob(x, 50, 90, 19, t(3));
      area(x, t(4), 'M0 104 L22 72 L40 98 L60 80 L78 60 L100 92 L100 130 L0 130Z');
      area(x, t(5), 'M0 118 L30 90 L52 116 L74 92 L100 116 L100 136 L0 136Z');
      area(x, t(6), 'M0 124 Q26 106 50 124 T100 120 L100 142 L0 142Z');
      area(x, t(8), 'M0 134 L100 134 L100 196 L0 196Z');
      area(
        x,
        t(9),
        'M0 146 Q14 138 28 146 T56 146 T84 146 T112 146 L112 158 Q98 150 84 158 T56 158 T28 158 T0 158Z',
      );
      area(
        x,
        t(10),
        'M0 168 Q14 160 28 168 T56 168 T84 168 T112 168 L112 177 Q98 169 84 177 T56 177 T28 177 T0 177Z',
      );
      area(x, t(7), 'M0 186 Q14 179 28 186 T56 186 T84 186 T112 186 L112 196 L0 196Z');
      for (const [cx, cy, s] of [
        [28, 42, 1],
        [66, 30, 0.8],
      ])
        area(
          x,
          t(11),
          `M${cx} ${cy} q${-7 * s} ${-9 * s} ${-16 * s} ${-5 * s} q${9 * s} ${1 * s} ${16 * s} ${11 * s} q${7 * s} ${-10 * s} ${16 * s} ${-11 * s} q${-9 * s} ${-4 * s} ${-16 * s} ${5 * s}Z`,
        );
    },
  },
  {
    // An old tree under a full moon.
    tones: [
      '#2c4f86',
      '#4f86b5',
      '#f2ead0',
      '#d8c98c',
      '#6b4426',
      '#8a5c30',
      '#2f6b3a',
      '#5a9a45',
      '#9cbf4e',
      '#1f4d3a',
      '#c2452d',
      '#86b3cc',
    ],
    draw: (x, t) => {
      x.fillStyle = t(0);
      x.fillRect(0, 0, W, H);
      blob(x, 62, 56, 46, t(1));
      blob(x, 62, 56, 34, t(11));
      blob(x, 62, 56, 22, t(2));
      area(x, t(9), 'M0 158 Q30 140 60 156 T100 150 L100 196 L0 196Z');
      area(x, t(6), 'M0 174 Q34 158 64 174 T100 170 L100 196 L0 196Z');
      area(
        x,
        t(4),
        'M36 178 Q44 150 42 122 Q38 100 18 84 L22 79 Q40 90 46 102 Q46 82 38 62 L44 59 Q53 78 53 98 Q62 84 80 78 L83 84 Q62 96 58 122 Q56 152 68 180 Q50 170 36 178Z',
      );
      area(x, t(5), 'M47 172 Q52 146 50 118 L54 118 Q53 148 58 172Z');
      const random = dice(19);
      for (const [cx, cy, r] of [
        [18, 74, 17],
        [40, 50, 18],
        [82, 72, 17],
        [64, 88, 11],
        [30, 96, 10],
      ])
        for (let i = 0; i < 13; i++) {
          const a = random() * 7,
            d = Math.sqrt(random()) * r;
          leaf(
            x,
            cx + Math.cos(a) * d,
            cy + Math.sin(a) * d + 5,
            15,
            9,
            random() * 5 - 2.5,
            t([6, 7, 8, 7][i % 4]),
          );
        }
      for (const [cx, cy] of [
        [12, 84],
        [48, 62],
        [86, 84],
        [34, 40],
        [72, 68],
      ])
        blob(x, cx, cy, 3.6, t(10));
    },
  },
  {
    // Flowers with a butterfly over them.
    tones: [
      '#d9b45a',
      '#efd591',
      '#3f7f8c',
      '#2f6b3a',
      '#6fa548',
      '#c23b3a',
      '#e8795a',
      '#8c3f7d',
      '#c27fb8',
      '#2a62a8',
      '#6fb0dc',
      '#f6e3a0',
    ],
    draw: (x, t) => {
      x.fillStyle = t(0);
      x.fillRect(0, 0, W, H);
      for (let i = 5; i > 0; i--) blob(x, 50, 196, 28 + i * 34, t(i % 2 ? 1 : 0));
      area(x, t(2), 'M0 170 Q25 160 50 170 T100 168 L100 196 L0 196Z');
      const stem = (path: string) => {
        x.strokeStyle = t(3);
        x.lineWidth = 3.4;
        x.stroke(new Path2D(path));
      };
      stem('M50 196 Q46 150 52 104');
      stem('M22 196 Q28 160 22 134');
      stem('M78 196 Q72 164 80 126');
      for (const [cx, cy, a, l] of [
        [49, 168, -1, 30],
        [49, 158, 1, 32],
        [50, 136, -0.9, 24],
        [51, 130, 0.9, 22],
        [25, 172, -0.8, 24],
        [25, 164, 0.7, 20],
        [75, 170, 0.8, 24],
        [75, 160, -0.6, 22],
      ])
        leaf(x, cx, cy, l, 11, a, t(4));
      // Three kinds of blossom.
      for (let i = 0; i < 8; i++) leaf(x, 52, 98, 25, 10, (i / 8) * Math.PI * 2, t(i % 2 ? 5 : 6));
      blob(x, 52, 98, 7, t(11));
      for (const a of [-0.75, 0.75, -0.36, 0.36, 0]) leaf(x, 22, 140, 27, 9, a, t(a ? 8 : 7));
      for (let i = 0; i < 6; i++) leaf(x, 80, 122, 18, 9, (i / 6) * Math.PI * 2, t(i % 2 ? 7 : 8));
      blob(x, 80, 122, 5, t(11));
      x.save();
      x.translate(50, 44);
      x.rotate(0.28);
      for (const s of [-1, 1]) {
        x.scale(s, 1);
        leaf(x, 1, 1, 30, 20, 0.95, t(9));
        leaf(x, 4, -2, 19, 11, 0.95, t(10));
        leaf(x, 1, 2, 20, 15, 2.2, t(10));
        leaf(x, 4, 5, 11, 8, 2.2, t(11));
        x.scale(s, 1);
      }
      x.fillStyle = t(3);
      x.fillRect(-1.4, -9, 2.8, 21);
      x.restore();
    },
  },
];

/** `motif` in lead and coloured glass; the picture stands upright on a pane of 100 to 196. */
export function stainedGlass(motif: Motif, w: number, seed: number, later: number) {
  const h = Math.round((w * H) / W),
    flat = document.createElement('canvas');
  flat.width = w;
  flat.height = h;
  const x = flat.getContext('2d', { willReadFrequently: true })!,
    random = dice(seed);
  x.scale(w / W, h / H);
  motif.draw(x, (i) => motif.tones[i]);
  const map = new THREE.CanvasTexture(flat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  // The lead takes a while; it is set when the page has nothing else to do.
  setTimeout(() => {
    setInLead(motif, x, w, h, random);
    map.needsUpdate = true;
  }, later);
  return map;
}

function setInLead(
  motif: Motif,
  x: CanvasRenderingContext2D,
  w: number,
  h: number,
  random: () => number,
) {
  const image = x.getImageData(0, 0, w, h),
    data = image.data,
    colors = motif.tones.map((hex) => {
      const n = parseInt(hex.slice(1), 16);
      return [n >> 16, (n >> 8) & 255, n & 255];
    }),
    which = new Uint8Array(w * h),
    cell = w / 6.2,
    across = Math.ceil(w / cell) + 2,
    down = Math.ceil(h / cell) + 2,
    seeds = Array.from({ length: across * down }, (_, k) => ({
      x: ((k % across) - 1 + 0.12 + random() * 0.76) * cell,
      y: (Math.floor(k / across) - 1 + 0.12 + random() * 0.76) * cell,
      light: 0.72 + random() * 0.5,
      warm: (random() - 0.5) * 26,
    }));
  for (let i = 0; i < w * h; i++) {
    let best = 1e9;
    for (let c = 0; c < colors.length; c++) {
      const [r, g, b] = colors[c],
        d = (data[i * 4] - r) ** 2 + (data[i * 4 + 1] - g) ** 2 + (data[i * 4 + 2] - b) ** 2;
      if (d < best) {
        best = d;
        which[i] = c;
      }
    }
  }
  const lead = w / 150;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i,
        ci = Math.floor(i / cell) + 1,
        cj = Math.floor(j / cell) + 1;
      let one = 1e9,
        two = 1e9,
        own = seeds[0];
      for (let b = cj - 1; b <= cj + 1; b++)
        for (let a = ci - 1; a <= ci + 1; a++) {
          const s = seeds[b * across + a];
          if (!s) continue;
          const d = Math.sqrt((s.x - i) ** 2 + (s.y - j) ** 2);
          if (d < one) {
            two = one;
            one = d;
            own = s;
          } else if (d < two) two = d;
        }
      // Lead between two pieces, and around everything the picture is made of.
      let edge = (two - one) / 2;
      const reach = Math.ceil(lead);
      for (let b = -reach; b <= reach; b++)
        for (let a = -reach; a <= reach; a++) {
          const near =
            which[Math.min(h - 1, Math.max(0, j + b)) * w + Math.min(w - 1, Math.max(0, i + a))];
          if (near !== which[k]) edge = Math.min(edge, Math.hypot(a, b) * 0.8);
        }
      const [r, g, b] = colors[which[k]],
        glass = THREE.MathUtils.smoothstep(edge, lead * 0.75, lead * 1.25),
        // Blown by hand: streaks, and brighter away from the lead.
        streak = 1 + 0.09 * Math.sin(i * 0.11 + own.x + Math.sin(j * 0.05 + own.y) * 3),
        light = own.light * streak * (0.8 + 0.2 * THREE.MathUtils.smoothstep(edge, 0, lead * 5));
      data[k * 4] = 12 + (r + own.warm) * light * glass;
      data[k * 4 + 1] = 11 + g * light * glass;
      data[k * 4 + 2] = 12 + (b - own.warm) * light * glass;
      data[k * 4 + 3] = 255;
    }
  x.putImageData(image, 0, 0);
}

/** The night above the tower: stars, the Milky Way and a young moon. */
export function starrySky(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d')!,
    random = dice(1609),
    k = size / 1024;
  x.fillStyle = '#081024';
  x.fillRect(0, 0, size, size);
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 150; i++) {
    const t = random() * 1.4 - 0.2,
      off = (random() + random() + random() - 1.5) * 190,
      cx = (t * 1024 + off * 0.6) * k,
      cy = ((1 - t) * 900 + off) * k,
      r = (50 + random() * 130) * k,
      g = x.createRadialGradient(cx, cy, 0, cx, cy, r),
      tone = random() > 0.4 ? '120,140,210' : '190,140,170';
    g.addColorStop(0, `rgba(${tone},.075)`);
    g.addColorStop(1, `rgba(${tone},0)`);
    x.fillStyle = g;
    x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5200; i++) {
    const big = random() ** 22,
      r = (0.32 + big * 1.7) * k;
    x.fillStyle = `rgba(${random() > 0.3 ? '225,235,255' : '255,228,190'},${0.3 + random() * 0.7})`;
    x.beginPath();
    x.arc(random() * size, random() * size, r, 0, 7);
    x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
