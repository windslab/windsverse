// Draws the relief of the café's surfaces, seamless and our own: node scripts/situs/pbr.mjs
// Red and green: how steep it is along x and y. Blue: how high it lies (pores and joints are dark),
// from which the page takes roughness and the shade in the hollows.
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const N = 512,
  out = 'public/situs/pbr';
mkdirSync(out, { recursive: true });
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647 - 61);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (a, n) => ((a % n) + n) % n,
  ease = (t) => t * t * (3 - 2 * t),
  step = (a, b, x) => ease(Math.min(1, Math.max(0, (x - a) / (b - a))));
/** Noise with `px` by `py` cells on the tile, 0 to 1. x and y run from 0 to 1. */
const noise = (x, y, px, py, s) => {
  x *= px;
  y *= py;
  const i = Math.floor(x),
    j = Math.floor(y),
    u = ease(x - i),
    v = ease(y - j),
    at = (a, b) => hash(mod(a, px), mod(b, py), s);
  return (
    (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
    (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  );
};
const many = (x, y, px, py, s, n) => {
  let sum = 0,
    all = 0;
  for (let k = 0, a = 1; k < n; k++, a *= 0.55) {
    sum += a * noise(x, y, px << k, py << k, s + k);
    all += a;
  }
  return sum / all;
};
/** Round holes, `n` by `n` on the tile at most, each in its own place. */
const holes = (x, y, n, s, share) => {
  let deep = 0;
  const i = Math.floor(x * n),
    j = Math.floor(y * n);
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const p = mod(i + a, n),
        q = mod(j + b, n);
      if (hash(p, q, s) > share) continue;
      const d = Math.hypot(
          x * n - (i + a + 0.2 + 0.6 * hash(p, q, s + 1)),
          y * n - (j + b + 0.2 + 0.6 * hash(p, q, s + 2)),
        ),
        r = 0.12 + 0.28 * hash(p, q, s + 3);
      deep = Math.max(deep, 1 - step(r * 0.5, r, d));
    }
  return deep;
};
const kinds = {
  // Plaster laid on with a trowel: flat sweeps that end in a low ridge, and sand.
  plester: (x, y) => {
    const wx = x + 0.06 * (noise(x, y, 4, 4, 1) - 0.5),
      wy = y + 0.1 * (noise(x, y, 3, 3, 2) - 0.5),
      sweep = Math.abs(many(wx, wy, 4, 9, 3, 3) - 0.5) * 2;
    return 0.5 * sweep + 0.32 * many(x, y, 12, 12, 9, 3) + 0.14 * noise(x, y, 190, 190, 15) - 0.3 * holes(x, y, 26, 20, 0.12);
  },
  beton: (x, y) =>
    0.45 * many(x, y, 6, 6, 31, 5) + 0.22 * noise(x, y, 170, 170, 40) + 0.12 * noise(x, y, 90, 90, 41) - 0.5 * holes(x, y, 34, 42, 0.22) - 0.3 * holes(x, y, 70, 46, 0.14),
  // Grain along x: soft wood worn down between the hard lines, and open pores.
  kayu: (x, y) => {
    const wy = y + 0.05 * (many(x, y, 2, 4, 51, 2) - 0.5),
      line = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (wy * 14 + 2.2 * noise(x, wy, 2, 5, 53)));
    return 0.42 * line ** 1.6 + 0.4 * many(x, wy, 3, 46, 55, 3) - 0.35 * step(0.74, 0.86, noise(x, wy, 14, 210, 60)) - 0.4 * step(0.8, 0.9, noise(x, wy, 3, 70, 61));
  },
  // Ridges that split and meet again, running along x.
  kulit: (x, y) => {
    const wy = y + 0.12 * (many(x, y, 3, 4, 71, 3) - 0.5),
      ridge = 1 - Math.abs(many(x, wy, 3, 11, 73, 2) * 2 - 1);
    return 0.75 * (1 - ridge ** 4) + 0.3 * many(x, wy, 9, 30, 77, 3);
  },
  // Wool, over and under.
  kain: (x, y) => {
    const n = 28,
      i = Math.floor(x * n),
      j = Math.floor(y * n),
      u = x * n - i - 0.5,
      v = y * n - j - 0.5,
      over = (i + j) % 2;
    return Math.cos(Math.PI * (over ? v : u)) * (0.6 + 0.4 * Math.cos(Math.PI * (over ? u : v))) + 0.35 * noise(x, y, over ? 60 : 230, over ? 230 : 60, 91);
  },
};
await Promise.all(
  Object.entries(kinds).map(async ([name, height]) => {
    const h = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = height(i / N, j / N);
    const sorted = Float32Array.from(h).sort(),
      low = sorted[(N * N * 0.01) | 0],
      high = sorted[(N * N * 0.99) | 0],
      at = (i, j) => h[mod(j, N) * N + mod(i, N)],
      gx = h.map((_, k) => at((k % N) + 1, (k / N) | 0) - at((k % N) - 1, (k / N) | 0)),
      gy = h.map((_, k) => at(k % N, ((k / N) | 0) + 1) - at(k % N, ((k / N) | 0) - 1)),
      steep = Float32Array.from([...gx, ...gy], Math.abs).sort()[(N * N * 2 * 0.97) | 0],
      px = Buffer.alloc(N * N * 3),
      byte = (v) => Math.round(255 * Math.min(1, Math.max(0, v)));
    for (let k = 0; k < N * N; k++) {
      px[k * 3] = byte(0.5 + (0.4 * gx[k]) / steep);
      px[k * 3 + 1] = byte(0.5 + (0.4 * gy[k]) / steep);
      px[k * 3 + 2] = byte((h[k] - low) / (high - low));
    }
    const { size } = await sharp(px, { raw: { width: N, height: N, channels: 3 } })
      .webp({ quality: 84, smartSubsample: true })
      .toFile(`${out}/${name}.webp`);
    console.log(name, size);
  }),
);
