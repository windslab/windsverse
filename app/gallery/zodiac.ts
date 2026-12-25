import * as THREE from 'three';

/** The twelve constellations of the zodiac: right ascension (hours) and declination, and the lines. */
const SIGNS: [string, number[], string][] = [
  ['Aries', [2.12, 23.5, 1.91, 20.8, 1.89, 19.3, 2.83, 27.3], '2-1-0-3'],
  [
    'Taurus',
    [
      4.6, 16.5, 4.48, 15.9, 4.33, 15.6, 4.38, 17.5, 4.48, 19.2, 5.63, 21.1, 5.44, 28.6, 4.01, 12.5,
      3.41, 9,
    ],
    '5-0-1-2-3-4-6 2-7-8',
  ],
  [
    'Gemini',
    [
      7.58, 31.9, 7.76, 28, 6.73, 25.1, 7.19, 30.2, 6.38, 22.5, 6.25, 22.5, 7.34, 22, 7.07, 20.6,
      6.63, 16.4, 7.3, 16.5, 7.74, 24.4, 7.6, 26.9, 6.76, 12.9,
    ],
    '0-3-2-4-5 3-11-1 10-11-6-7-8 6-9-12',
  ],
  ['Cancer', [8.98, 11.9, 8.75, 18.2, 8.72, 21.5, 8.78, 28.8, 8.28, 9.2], '3-2-1-0 1-4'],
  [
    'Leo',
    [
      10.14, 12, 10.12, 16.8, 10.33, 19.8, 10.28, 23.4, 9.88, 26, 9.76, 23.8, 11.24, 20.5, 11.82,
      14.6, 11.24, 15.4,
    ],
    '5-4-3-2-1-0-8-7-6-2 6-8',
  ],
  [
    'Virgo',
    [
      13.42, -11.2, 12.69, -1.5, 13.04, 11, 12.93, 3.4, 12.33, -0.7, 11.85, 1.8, 13.58, -0.6, 14.03,
      1.5, 13.17, -5.5, 14.27, -6, 14.77, 1.9,
    ],
    '5-4-1-3-2 1-8-0-9 3-6-7-10',
  ],
  [
    'Libra',
    [14.85, -16, 15.28, -9.4, 15.59, -14.8, 15.07, -25.3, 15.62, -28.1, 15.64, -29.8],
    '0-1-2-0-3 2-4-5',
  ],
  [
    'Scorpius',
    [
      16.49, -26.4, 16.09, -19.8, 16, -22.6, 15.98, -26.1, 16.35, -25.6, 16.6, -28.2, 16.84, -34.3,
      16.86, -38, 16.91, -42.4, 17.2, -43.2, 17.62, -43, 17.79, -40.1, 17.71, -39, 17.56, -37.1,
    ],
    '1-2-3 2-4-0-5-6-7-8-9-10-11-12-13',
  ],
  [
    'Sagittarius',
    [
      18.4, -34.4, 18.1, -30.4, 18.35, -29.8, 18.47, -25.4, 18.76, -27, 18.92, -26.3, 19.12, -27.7,
      19.04, -29.9, 18.29, -36.8, 18.23, -21.1,
    ],
    '1-2-0-1 2-3-4-2 4-5-6-7-4 7-0-8 3-9',
  ],
  [
    'Capricornus',
    [
      21.78, -16.1, 20.3, -12.5, 20.35, -14.8, 20.77, -25.3, 20.86, -26.9, 21.44, -22.4, 21.67,
      -16.7, 21.37, -16.8, 21.1, -17.2,
    ],
    '1-2-3-4-5-0-6-7-8-2',
  ],
  [
    'Aquarius',
    [
      21.53, -5.6, 20.8, -9.5, 22.1, -0.3, 22.36, -1.4, 22.48, 0, 22.59, -0.1, 23.24, -6, 23.27,
      -9.1, 23.38, -20.1, 22.28, -7.8, 22.91, -15.8,
    ],
    '1-0-2-3-4-5-6-7-8 2-9-10',
  ],
  [
    'Pisces',
    [
      2.03, 2.8, 1.76, 9.2, 1.53, 15.4, 1.19, 30.1, 1.32, 27.3, 1.23, 24.6, 1.69, 5.5, 1.05, 7.9,
      0.81, 7.6, -0.01, 6.9, -0.33, 5.6, -0.53, 6.4, -0.71, 3.3, -0.55, 1.3, -0.3, 1.8,
    ],
    '3-4-5-2-1-0-6-7-8-9-10-11-12-13-14-10',
  ],
];

/**
 * The mural on the ceiling: in every panel between two beams a constellation in gold leaf. `from` is
 * the edge of the round window, `to` the wall and `front` the flat wall, all from the middle.
 */
export function zodiac(from: number, to: number, front: number, size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d')!,
    scale = size / (to * 2),
    gold = '#f1c874';
  x.lineCap = x.lineJoin = 'round';
  SIGNS.forEach(([name, at, lines], i) => {
    const a = (i / 12) * Math.PI * 2,
      end = Math.min(to, Math.sin(a) < 0 ? front / -Math.sin(a) : to) - 0.13,
      deep = end - from,
      middle = (end + from) / 2,
      // The beams are straight and 18 cm wide.
      side = (r: number) => r * Math.tan(Math.PI / 12) - 0.16;
    x.save();
    // Seen from below: outwards along the panel is down, as one stands in the middle.
    const sin = Math.sin(a) * scale,
      cos = Math.cos(a) * scale;
    x.setTransform(sin, -cos, cos, sin, size / 2, size / 2);
    x.translate(0, middle);
    // Now one unit is a metre, x to the right and y down, the origin in the middle of the panel.
    x.strokeStyle = x.fillStyle = gold;
    const panel = (inset: number) => {
      const near = -deep / 2 + inset,
        far = deep / 2 - inset;
      x.beginPath();
      x.moveTo(-side(from) + inset, near);
      x.lineTo(side(from) - inset, near);
      x.lineTo(side(end) - inset, far);
      x.lineTo(-side(end) + inset, far);
      x.closePath();
      x.stroke();
    };
    x.lineWidth = 0.014;
    panel(0);
    x.lineWidth = 0.006;
    panel(0.04);

    const stars: [number, number][] = [],
      mean = at.filter((_, k) => k % 2).reduce((s, d) => s + d, 0) / (at.length / 2);
    for (let k = 0; k < at.length; k += 2)
      stars.push([-at[k] * 15 * Math.cos((mean * Math.PI) / 180), -at[k + 1]]);
    const xs = stars.map((s) => s[0]),
      ys = stars.map((s) => s[1]),
      wide = Math.max(...xs) - Math.min(...xs),
      high = Math.max(...ys) - Math.min(...ys),
      label = 0.075,
      room = [side(middle) * 2 - 0.3, deep - 0.34 - label],
      // Lying down it fills the panel better when it is taller than it is wide.
      k = Math.min(room[0] / wide, room[1] / high, 0.11),
      put = ([sx, sy]: [number, number]): [number, number] => [
        (sx - (Math.max(...xs) + Math.min(...xs)) / 2) * k,
        (sy - (Math.max(...ys) + Math.min(...ys)) / 2) * k - label * 0.9,
      ];
    x.lineWidth = 0.011;
    for (const line of lines.split(' ')) {
      x.beginPath();
      line.split('-').forEach((n) => x.lineTo(...put(stars[+n])));
      x.stroke();
    }
    stars.forEach((star, n) => {
      const [px, py] = put(star),
        r = n ? 0.028 + ((n * 7) % 5) * 0.004 : 0.07;
      // The line stops short of the star; the star has four points.
      x.globalCompositeOperation = 'destination-out';
      x.beginPath();
      x.arc(px, py, r * 0.95, 0, 7);
      x.fill();
      x.globalCompositeOperation = 'source-over';
      x.beginPath();
      for (let p = 0; p < 8; p++) {
        const q = (p / 8) * Math.PI * 2,
          l = p % 2 ? r * 0.36 : r;
        x.lineTo(px + Math.sin(q) * l, py + Math.cos(q) * l);
      }
      x.fill();
    });
    // Dust of gold in between.
    for (let n = 0; n < 34; n++) {
      const v = ((n * 0.618) % 1) - 0.5,
        u = ((n * 0.381 + i * 0.13) % 1) - 0.5;
      x.beginPath();
      x.arc(
        u * 1.7 * side(middle + v * deep * 0.8),
        v * (deep - 0.2),
        0.005 + (n % 3) * 0.0025,
        0,
        7,
      );
      x.fill();
    }
    x.textAlign = 'center';
    x.font = `400 ${label}px 'Crimson Upright', Georgia, serif`;
    x.fillText(name.toUpperCase().split('').join('\u2009'), 0, deep / 2 - 0.1);
    x.restore();
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
