// Lets a blanket fall over the armchair of the library and keeps where it comes to rest.
// Run once by hand: node scripts/drape-blanket.mjs → public/gallery/library/blanket.bin
// (x, y, z of every knot as Int16, 1/10 mm). The chair is the one in app/gallery/reading-chair.ts.
import { writeFileSync } from 'node:fs';

const NX = 63,
  NY = 91,
  GAP = 0.0262,
  SKIN = 0.014;
const parts = [
  { at: [0, 0.3, 0.05], half: [0.34, 0.16, 0.37], r: 0.08, tilt: 0 },
  { at: [0, 0.7, -0.37], half: [0.44, 0.5, 0.11], r: 0.1, tilt: -0.17 },
  { at: [-0.41, 0.36, 0.02], half: [0.095, 0.27, 0.4], r: 0.09, tilt: 0 },
  { at: [0.41, 0.36, 0.02], half: [0.095, 0.27, 0.4], r: 0.09, tilt: 0 },
];
const distance = (x, y, z) => {
  let d = y;
  for (const { at, half, r, tilt } of parts) {
    const c = Math.cos(-tilt),
      s = Math.sin(-tilt),
      py = y - at[1],
      pz = z - at[2],
      q = [
        Math.abs(x - at[0]) - half[0] + r,
        Math.abs(py * c - pz * s) - half[1] + r,
        Math.abs(py * s + pz * c) - half[2] + r,
      ];
    const out = Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - r;
    d = Math.min(d, out);
  }
  return d;
};
// Where it is laid first: up behind the back, over it, down onto the seat and over the front.
const line = [
    [0.55, -0.62],
    [1.26, -0.64],
    [1.28, -0.46],
    [0.72, -0.2],
    [0.52, -0.12],
    [0.52, 0.46],
    [0.1, 0.52],
    [0.06, 1.2],
  ],
  along = (s) => {
    for (let i = 0; i < line.length - 1; i++) {
      const [y, z] = line[i],
        [v, w] = line[i + 1],
        l = Math.hypot(v - y, w - z);
      if (s <= l || i === line.length - 2) return [y + ((v - y) * s) / l, z + ((w - z) * s) / l];
      s -= l;
    }
  };
const n = NX * NY,
  p = new Float64Array(n * 3),
  q = new Float64Array(n * 3);
// Across the chair it is tucked in: flat on the seat, up the arms, over them and down outside.
const tucked = (t) =>
  t < 0.29 ? [t, 0] : t < 0.47 ? [0.3, t - 0.29] : t < 0.7 ? [t - 0.17, 0.2] : [0.54, 0.9 - t];
const over = (t) => (t < 0.43 ? [t, 0] : [0.46, 0.43 - t]);
for (let j = 0; j < NY; j++)
  for (let i = 0; i < NX; i++) {
    const u = (i - (NX - 1) / 2) * GAP,
      v = j * GAP,
      turn = 0.045,
      x = u * Math.cos(turn) + (v - 1.1) * Math.sin(turn) + 0.47,
      s = (v - 1.1) * Math.cos(turn) - u * Math.sin(turn) + 1.2,
      [y, z] = along(Math.max(0, s)),
      seat = Math.max(0, Math.min(1, (z + 0.3) / 0.12, (0.62 - z) / 0.12)),
      a = tucked(Math.abs(x)),
      b = over(Math.abs(x)),
      k = (j * NX + i) * 3;
    p[k] = Math.sign(x) * (a[0] * seat + b[0] * (1 - seat));
    p[k + 1] = y + a[1] * seat + b[1] * (1 - seat) + Math.sin(i * 1.7 + j * 0.9) * 0.002;
    p[k + 2] = z + Math.sin(i * 0.37 + j * 0.21) * 0.006;
  }
q.set(p);
const from = [],
  to = [],
  rests = [],
  stiff = [];
const link = (i, j, a, b, k) => {
  if (a < 0 || a >= NX || b >= NY) return;
  from.push((j * NX + i) * 3);
  to.push((b * NX + a) * 3);
  rests.push(Math.hypot(a - i, b - j) * GAP);
  stiff.push(k);
};
for (let j = 0; j < NY; j++)
  for (let i = 0; i < NX; i++) {
    link(i, j, i + 1, j, 1);
    link(i, j, i, j + 1, 1);
    link(i, j, i + 1, j + 1, 0.35);
    link(i, j, i - 1, j + 1, 0.35);
    link(i, j, i + 3, j, 0.05);
    link(i, j, i, j + 3, 0.05);
  }
const A = Int32Array.from(from),
  B = Int32Array.from(to),
  L = Float64Array.from(rests),
  K = Float64Array.from(stiff),
  STEPS = 800;
const e = 0.002,
  held = new Uint8Array(n),
  keep = new Float64Array(n * 3);
for (let step = 0; step < STEPS; step++) {
  // It is tucked behind the back of the chair: that part stays where it has come to lie.
  if (step === 70)
    for (let k = 0; k < n * 3; k += 3) held[k / 3] = p[k + 1] > 1.12 && Math.abs(p[k]) < 0.4 ? 1 : 0;
  if (step >= 70)
    for (let k = 0; k < n * 3; k++) if (held[(k / 3) | 0]) keep[k] = p[k];
  for (let k = 0; k < n * 3; k++) {
    const v = (p[k] - q[k]) * 0.975;
    q[k] = p[k];
    p[k] += v - (k % 3 === 1 ? 0.00022 : 0);
  }
  for (let r = 0; r < 12; r++)
    for (let m = 0; m < A.length; m++) {
      const a = A[m],
        b = B[m],
        rest = L[m],
        k = K[m],
        x = p[b] - p[a],
        y = p[b + 1] - p[a + 1],
        z = p[b + 2] - p[a + 2],
        l = Math.sqrt(x * x + y * y + z * z) || 1e-6,
        f = ((l - rest) / l) * 0.5 * (k < 0.1 && l > rest ? 0 : k);
      p[a] += x * f;
      p[a + 1] += y * f;
      p[a + 2] += z * f;
      p[b] -= x * f;
      p[b + 1] -= y * f;
      p[b + 2] -= z * f;
    }
  // A hand presses it into the seat, and lets go before the end.
  if (step < STEPS * 0.93)
    for (let k = 0; k < n * 3; k += 3)
      if (Math.abs(p[k]) < 0.27 && p[k + 2] > -0.2 && p[k + 2] < 0.36 && p[k + 1] > 0.4)
        p[k + 1] -= 0.003;
  for (let k = 0; k < n * 3; k++) if (held[(k / 3) | 0]) p[k] = q[k] = keep[k];
  for (let k = 0; k < n * 3; k += 3) {
    const [x, y, z] = [p[k], p[k + 1], p[k + 2]],
      d = distance(x, y, z) - SKIN;
    if (d >= 0) continue;
    const g = [
        distance(x + e, y, z) - distance(x - e, y, z),
        distance(x, y + e, z) - distance(x, y - e, z),
        distance(x, y, z + e) - distance(x, y, z - e),
      ],
      l = Math.hypot(...g) || 1;
    for (let m = 0; m < 3; m++) {
      p[k + m] -= (g[m] / l) * d;
      // Wool holds on to what it lies on.
      q[k + m] += (p[k + m] - q[k + m]) * 0.75;
    }
  }
}
let speed = 0,
  low = 9,
  high = 0;
for (let k = 0; k < n * 3; k++) speed = Math.max(speed, Math.abs(p[k] - q[k]));
for (let k = 1; k < n * 3; k += 3) {
  low = Math.min(low, p[k]);
  high = Math.max(high, p[k]);
}
console.log({ knots: n, speed, low, high });
writeFileSync(
  new URL('../public/gallery/library/blanket.bin', import.meta.url),
  Buffer.from(Int16Array.from(p, (v) => Math.round(v * 1e4)).buffer),
);
