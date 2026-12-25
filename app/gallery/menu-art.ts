import type { Motif } from './menu-pages';

// The drawings in the menu book, in the manner of old engravings: an outline, and hatching where
// the shadow falls. Everything is drawn in a box from -50 to 50, in one ink on the paper.

type Pen = {
  /** An outline, with the paper showing inside. */
  shape: (d: string, width?: number) => void;
  /** Only a line. */
  line: (d: string, width?: number) => void;
  /** Filled with ink. */
  ink: (d: string) => void;
  /** Fine parallel lines inside `d`, to the right of `from`. */
  shade: (d: string, from: number, slant?: number, step?: number) => void;
  star: (x: number, y: number, r: number) => void;
};

function pen(x: CanvasRenderingContext2D, ink: string, paper: string): Pen {
  const line = (d: string, width = 1) => {
    x.lineWidth = width;
    x.stroke(new Path2D(d));
  };
  x.strokeStyle = x.fillStyle = ink;
  x.lineCap = x.lineJoin = 'round';
  return {
    line,
    shape(d, width = 1.1) {
      x.fillStyle = paper;
      x.fill(new Path2D(d));
      x.fillStyle = ink;
      line(d, width);
    },
    ink: (d) => x.fill(new Path2D(d)),
    shade(d, from, slant = 0.5, step = 1.7) {
      x.save();
      x.clip(new Path2D(d));
      x.lineWidth = 0.45;
      x.beginPath();
      for (let k = -100; k < 100; k += step) {
        x.moveTo(from, k);
        x.lineTo(from + 60, k - 60 * slant);
      }
      x.stroke();
      x.restore();
    },
    star(cx, cy, r) {
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2,
          far = i % 2 ? r * 0.28 : r;
        x.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
      }
      x.closePath();
      x.fill();
    },
  };
}
const round = (cx: number, cy: number, rx: number, ry = rx) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const steam = (cx: number, top: number, foot: number) => {
  const h = (foot - top) / 3;
  return `M${cx} ${foot}c-4 ${-h * 0.5} -4 ${-h} 0 ${-h}s4 ${-h * 0.6} 0 ${-h}s-3 ${-h * 0.6} 1 ${-h}`;
};
const bean = (p: Pen, x: number, y: number) => {
  p.shape(`M${x - 4} ${y + 3}c-3 -5 3 -10 7 -7s1 11 -3 9.500c-2 0 -3 -1 -4 -2.500Z`, 0.9);
  p.line(`M${x - 3} ${y + 3}c4 -1 1 -5 6 -6`, 0.8);
};

const DRAW: Record<Motif, (p: Pen) => void> = {
  star(p) {
    p.star(0, 0, 26);
    p.line(round(0, 0, 31), 0.8);
  },
  iced(p) {
    const glass = 'M-16 -20L16 -20L12 32Q0 36 -12 32Z';
    p.line('M3 -20L12 -40L18 -41', 2);
    p.shape(glass);
    p.line('M-15 -10Q-7 -13 0 -10T15 -10', 0.9);
    p.shape('M-10 -8l8 -3l3 7l-8 3Z', 0.8);
    p.shape('M2 -5l8 1l-1 8l-8 -1Z', 0.8);
    p.shape('M-8 5l7 1l-1 7l-7 -1Z', 0.8);
    p.shade(glass, 3);
    p.shape('M-18 -24L18 -24L17 -19L-17 -19Z');
    bean(p, -26, 28);
    bean(p, 24, 29);
    bean(p, 31, 23);
  },
  cup(p) {
    const cup = 'M-22 -6L20 -6C20 14 12 24 4 26L-6 26C-14 24 -22 14 -22 -6Z';
    p.line(steam(-8, -36, -11), 1.1);
    p.line(steam(0, -40, -11), 1.1);
    p.line(steam(8, -36, -11), 1.1);
    p.shape(round(0, 29, 32, 5));
    p.shape('M19 -2C32 -5 33 13 14 14L16 10C27 9 26 1 19 3Z');
    p.shape(cup);
    p.shade(cup, 3);
    p.shape(round(-1, -6, 21, 4));
    p.ink(round(-1, -5.3, 18, 2.6));
    bean(p, -30, 22);
  },
  lemon(p) {
    p.shape('M10 -16C20 -38 38 -34 40 -32C38 -18 26 -10 12 -12Z');
    p.line('M12 -13L36 -30M20 -19l1 -8M26 -23l1 -8M22 -20l9 1M28 -25l8 0', 0.7);
    p.shape('M-8 -20C-14 -40 -32 -38 -34 -36C-32 -22 -22 -14 -10 -16Z');
    p.line('M-10 -17L-31 -34M-17 -23l-1 -8M-23 -28l-8 1', 0.7);
    p.shape(round(0, 6, 28));
    p.line(round(0, 6, 24.5), 0.8);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2,
        b = a + 0.58,
        at = (t: number, r: number) =>
          `${(Math.cos(t) * r).toFixed(1)} ${(6 + Math.sin(t) * r).toFixed(1)}`,
        slice = `M${at((a + b) / 2, 4)}L${at(a, 21)}Q${at((a + b) / 2, 25)} ${at(b, 21)}Z`;
      p.line(slice, 0.9);
      if (i < 3 || i > 7) p.shade(slice, -40, 0.3, 1.9);
      p.line(`M${at((a + b) / 2, 11)}L${at((a + b) / 2, 15)}`, 1);
    }
  },
  cocoa(p) {
    const pod = 'M6 -34C30 -30 36 4 18 34C2 26 -10 -14 6 -34Z';
    p.shape('M-34 -10L-6 -20L8 22L-20 32Z');
    p.line('M-20 -15L-6 27M-29.300 4L-1.300 -6M-24.700 18L3.300 8', 1);
    p.line('M-31 -8.500l8 -3l3 9l-8 3ZM-17 -13.500l8 -3l3 9l-8 3Z', 0.5);
    p.shape(pod);
    p.line('M7 -32C16 -10 20 14 18 32M7 -32C26 -16 28 10 18 32M7 -32C4 -8 10 18 17 32', 0.8);
    p.shade(pod, 17);
    p.line('M6 -34C4 -39 6 -42 10 -43', 2);
  },
  milk(p) {
    const bottle =
      'M-7 -34L7 -34L7 -22C7 -14 16 -12 16 -2L16 32Q16 36 12 36L-12 36Q-16 36 -16 32L-16 -2C-16 -12 -7 -14 -7 -22Z';
    p.shape(bottle);
    p.shade(bottle, 6);
    p.line('M-14 -5Q-6 -9 0 -6T14 -6', 0.9);
    p.shape(round(-1, 14, 11));
    p.ink('M3 5.500A9 9 0 1 0 3 22.500A11 11 0 0 1 3 5.500Z');
    p.star(3, 14, 3.5);
    p.shape('M-9 -40L9 -40L8 -33L-8 -33Z');
    p.line('M-6 -39.500l0 6M-2 -39.500l0 6M2 -39.500l0 6M6 -39.500l0 6', 0.6);
    p.line('M-30 30q4 -8 8 0M22 32q4 -8 8 0', 0.9);
  },
  kettle(p) {
    const pot = 'M-26 -8C-32 22 -16 30 0 30C16 30 32 22 26 -8Z';
    p.line(steam(-10, -40, -16), 1.1);
    p.line(steam(2, -44, -16), 1.1);
    p.line(steam(13, -38, -16), 1.1);
    p.line('M-18 26L-24 38M18 26L24 38M0 30L0 38', 2);
    p.shape(pot);
    p.shade(pot, 5);
    p.line('M-28 2C-40 2 -40 16 -27 14M28 2C40 2 40 16 27 14', 1.6);
    p.shape(round(0, -9, 29, 5));
    p.line('M-22 -9Q-12 -12 0 -9T22 -9', 0.8);
    p.star(-6, 11, 7);
    p.line('M-14 40c2 -5 5 -4 4 -9c5 3 5 6 3 9M4 40c2 -5 5 -4 4 -9c5 3 5 6 3 9', 0.9);
  },
  shake(p) {
    const glass =
      'M-15 -10L15 -10C13 8 8 16 4 22L4 32L14 37L-14 37L-4 32L-4 22C-8 16 -13 8 -15 -10Z';
    p.line('M7 -22L15 -44', 2.2);
    p.shape(glass);
    p.shade(glass, 3);
    p.line('M-7 -6L-3 14M0 -6L0 17', 0.7);
    p.shape('M-18 -10C-24 -18 -14 -24 -11 -22C-10 -32 4 -34 7 -26C16 -28 22 -18 17 -10Z');
    p.line('M-11 -22C-6 -18 2 -18 7 -26M-14 -13C-4 -9 8 -10 14 -15', 0.8);
    p.shape(round(-3, -34, 4.5));
    p.line('M-3 -38C-2 -43 2 -45 5 -45', 1);
  },
  berry(p) {
    const berry = (x: number, y: number, s: number) => {
      const d = `M${x} ${y - 14 * s}C${x + 18 * s} ${y - 20 * s} ${x + 22 * s} ${y + 6 * s} ${x} ${y + 22 * s}C${x - 22 * s} ${y + 6 * s} ${x - 18 * s} ${y - 20 * s} ${x} ${y - 14 * s}Z`;
      p.shape(d);
      p.shade(d, x + 4 * s);
      for (const [a, b] of [
        [-8, -6],
        [0, -4],
        [8, -6],
        [-9, 3],
        [-3, 6],
        [4, 5],
        [-2, 14],
      ])
        p.ink(round(x + a * s, y + b * s, 0.9, 1.3));
      p.shape(
        `M${x} ${y - 12 * s}l${-11 * s} ${3 * s}l${4 * s} ${-7 * s}l${-6 * s} ${-3 * s}l${9 * s} ${-1 * s}l${4 * s} ${-6 * s}l${4 * s} ${6 * s}l${9 * s} ${1 * s}l${-6 * s} ${3 * s}l${4 * s} ${7 * s}Z`,
        0.9,
      );
    };
    berry(16, 8, 0.95);
    berry(-13, 0, 1.25);
    p.line('M-13 -24C-13 -34 -6 -38 0 -38M16 -10C16 -20 8 -30 0 -38', 1.1);
    p.shape('M0 -38C8 -48 22 -44 24 -40C18 -32 8 -32 0 -38Z');
    p.line('M1 -38L21 -40', 0.7);
  },
  skewer(p) {
    const bowl = 'M-34 6L34 6C32 26 18 35 10 36L-10 36C-18 35 -32 26 -34 6Z',
      ball = (x: number, y: number, r: number) => {
        const d = round(x, y, r, r * 0.95);
        p.shape(d, 1.3);
        p.shade(d, x + 2);
        p.line(
          `M${x - r * 0.55} ${y - r * 0.35}q${r * 0.3} ${-r * 0.45} ${r * 0.8} ${-r * 0.35}`,
          0.9,
        );
      };
    p.line('M8 -8L34 -44', 2.2);
    ball(-1, -17, 13);
    ball(-18, -1, 13);
    ball(17, -1, 13);
    ball(0, 2, 12);
    p.shape(bowl, 1.4);
    p.shade(bowl, 5);
    p.shape('M-37 3L37 3L36 9L-36 9Z', 1.3);
    p.line('M-12 40L12 40', 2.4);
    p.star(-9, 22, 6);
  },
  telescope(p) {
    const tube = 'M-28 4L20 -22L26 -11L-22 15Z';
    p.line('M-2 6L-18 40M-2 6L16 40M-2 6L-1 38', 1.8);
    p.line('M-11 25L7 25', 1);
    p.shape(tube);
    p.shade(tube, -40, -0.54, 1.5);
    p.shape('M19 -25L25 -28L34 -11L28 -8Z');
    p.shape('M-33 8L-28 5L-23 15L-28 18Z');
    p.shape(round(-2, 5, 4));
    p.line('M-8 -4L-6 -9L6 -15L8 -12', 1.2);
    p.ink('M-20 -38A11 11 0 1 0 -9 -24A13 13 0 0 1 -20 -38Z');
    p.star(4, -36, 4.5);
    p.star(-34, -10, 3);
    p.star(33, 14, 3.5);
  },
  scorpion(p) {
    const legs = [-7, -1, 5, 11];
    for (const side of [0, 1]) {
      const m = (v: number) => (side ? -8 - v : v);
      for (const [i, y] of legs.entries())
        p.line(
          `M${m(-10)} ${y}L${m(-23 + i)} ${y - 7 + i * 3}L${m(-31 + i * 2)} ${y + 4 + i * 3}`,
          1.7,
        );
      p.line(`M${m(-9)} -13L${m(-21)} -18L${m(-21)} -28`, 3);
      const claw = `M${m(-25)} -27C${m(-33)} -37 ${m(-26)} -48 ${m(-15)} -47C${m(-21)} -43 ${m(-21)} -39 ${m(-18)} -36C${m(-15)} -38 ${m(-13)} -40 ${m(-12)} -44C${m(-8)} -35 ${m(-13)} -26 ${m(-20)} -25Z`;
      p.shape(claw, 1.3);
      p.shade(claw, side ? 12 : -20);
    }
    for (const [x, y, r] of [
      [24, 14, 3.7],
      [26, 22, 4.1],
      [21, 30, 4.4],
      [12, 34, 4.7],
      [3, 31, 5.1],
      [-3, 24, 5.6],
    ]) {
      const ring = round(x, y, r);
      p.shape(ring, 1.3);
      p.shade(ring, x);
    }
    p.shape('M20 12C18 4 23 -2 31 -5C28 0 30 7 27 12C25 14 22 14 20 12Z', 1.3);
    const belly = round(-4, 7, 10, 14),
      head = 'M-13 -8C-13 -17 -9 -19 -4 -19S5 -17 5 -8C3 -4 -11 -4 -13 -8Z';
    p.shape(belly, 1.4);
    p.shade(belly, -2);
    p.line('M-13 1Q-4 4 5 1M-14 6Q-4 9 6 6M-13 11Q-4 14 5 11M-11 16Q-4 18 3 16', 1);
    p.shape(head, 1.4);
    p.shade(head, -1);
    p.ink(round(-7, -13, 1.2));
    p.ink(round(-1, -13, 1.2));
  },
};

/** The constellation of Scorpius as it stands in the south, with its brightest star in red. */
export function scorpius(
  x: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  ink: string,
  font: (size: number) => string,
) {
  // Right ascension in hours, declination in degrees, and how large the star is drawn.
  const stars = [
      [16.09, -19.8, 9],
      [16.005, -22.6, 11],
      [15.98, -26.1, 9],
      [16.353, -25.6, 8],
      [16.49, -26.4, 19],
      [16.598, -28.2, 8],
      [16.836, -34.3, 11],
      [16.864, -38.05, 8],
      [16.91, -42.4, 8],
      [17.203, -43.2, 8],
      [17.622, -43, 12],
      [17.793, -40.1, 8],
      [17.708, -39, 10],
      [17.56, -37.1, 14],
      [17.513, -37.3, 8],
    ].map(([ra, dec, r]): [number, number, number] => [
      cx - (((ra - 16.88) * 15 * Math.cos((dec * Math.PI) / 180)) / 24) * size,
      cy - ((dec + 31.5) / 24) * size,
      r,
    ]),
    path = (order: number[]) => {
      x.beginPath();
      order.forEach((i) => x.lineTo(stars[i][0], stars[i][1]));
      x.stroke();
    };
  x.save();
  x.strokeStyle = x.fillStyle = ink;
  x.lineWidth = 3;
  x.setLineDash([12, 9]);
  path([0, 1, 2]);
  path([1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  x.setLineDash([]);
  const p = pen(x, ink, ink);
  // Small stars around it, always the same ones.
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996,
      far = Math.sqrt((i + 0.5) / 46) * size * 0.66;
    x.globalAlpha = 0.45;
    x.beginPath();
    x.arc(cx + Math.cos(a) * far, cy + Math.sin(a) * far, 1.8 + ((i * 7) % 3), 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  stars.forEach(([a, b, r], i) => {
    x.fillStyle = i === 4 ? '#a3341c' : ink;
    if (r > 10) p.star(a, b, r * 2.1);
    x.beginPath();
    x.arc(a, b, r * 0.62, 0, Math.PI * 2);
    x.fill();
  });
  x.fillStyle = ink;
  x.font = font(38);
  x.textAlign = 'left';
  x.fillText('Antares', stars[4][0] + 44, stars[4][1] + 34);
  x.textAlign = 'right';
  x.fillText('Shaula', stars[13][0] - 34, stars[13][1] - 22);
  x.restore();
}

/** A drawing `size` across, in a ring of rays and stars when it is large enough for one. */
export function drawMotif(
  x: CanvasRenderingContext2D,
  motif: Motif,
  cx: number,
  cy: number,
  size: number,
  ink: string,
  paper: string,
  ring = true,
) {
  x.save();
  x.translate(cx, cy);
  x.scale(size / 100, size / 100);
  const p = pen(x, ink, paper);
  if (ring) {
    p.line(round(0, 0, 41), 0.7);
    p.line(round(0, 0, 39.6), 0.35);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2,
        far = i % 4 ? (i % 2 ? 44 : 45.5) : 49.5;
      p.line(
        `M${Math.cos(a) * 42.6} ${Math.sin(a) * 42.6}L${Math.cos(a) * far} ${Math.sin(a) * far}`,
        i % 4 ? 0.45 : 0.9,
      );
    }
    x.scale(0.76, 0.76);
    x.translate(0, 1);
  }
  DRAW[motif](p);
  x.restore();
}

/** A line with a star in the middle, as under a title. */
export function rule(
  x: CanvasRenderingContext2D,
  cx: number,
  y: number,
  half: number,
  ink: string,
) {
  x.save();
  x.translate(cx, y);
  const p = pen(x, ink, ink);
  p.star(0, 0, 17);
  for (const s of [-1, 1]) {
    p.line(`M${s * 30} 0L${s * half} 0`, 3);
    p.line(`M${s * 48} 8L${s * (half - 40)} 8`, 1.5);
    p.ink(round(s * half, 0, 5));
  }
  x.restore();
}

/** A double frame whose corners are drawn in, with a small star in each. */
export function border(
  x: CanvasRenderingContext2D,
  [l, t, r, b]: [number, number, number, number],
  ink: string,
) {
  x.save();
  const p = pen(x, ink, ink);
  for (const [d, n, width] of [
    [0, 46, 3.5],
    [13, 46, 1.5],
  ]) {
    const [a, c, e, f] = [l + d, t + d, r - d, b - d];
    p.line(
      `M${a + n} ${c}L${e - n} ${c}A${n} ${n} 0 0 0 ${e} ${c + n}L${e} ${f - n}A${n} ${n} 0 0 0 ${e - n} ${f}L${a + n} ${f}A${n} ${n} 0 0 0 ${a} ${f - n}L${a} ${c + n}A${n} ${n} 0 0 0 ${a + n} ${c}Z`,
      width,
    );
  }
  for (const [a, c] of [
    [l + 12, t + 12],
    [r - 12, t + 12],
    [l + 12, b - 12],
    [r - 12, b - 12],
  ])
    p.star(a, c, 15);
  x.restore();
}
