// Makes public/gallery/member/shirt.bin: the long-sleeved T-shirt on the mannequin of the Member Room.
// Body, sleeves and collar are one solid described by a distance, so there is no joint between them;
// the mesh is a net over that solid whose knots are then pulled exactly onto it.
// Run: node scripts/member-shirt/make.mjs   (and raise ?v= in app/gallery/member-gifts.ts)
import { mkdirSync, writeFileSync } from 'node:fs';

// Sizes in the units of the model of Luna, whose mannequin swings its arms out by SWING.
const SWING = 0.13,
  STEP = 0.0068,
  HEM = 0.376;
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  join = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - (h * h * h * k) / 6;
  },
  meet = (a, b, k) => -join(-a, -b, k);
const swung = (x, y) => {
  const [dx, dy, c, s] = [x - 0.086, y - 0.763, Math.cos(SWING), Math.sin(SWING)];
  return [0.086 + dx * c - dy * s, 0.763 + dx * s + dy * c];
};
const SHOULDER = [0.076, 0.7475],
  ELBOW = swung(0.136, 0.605),
  WRIST = swung(0.1605, 0.492);

const bit = (x, y, z) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  },
  noise = (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)],
      f = [x - i, y - j, z - k].map((v) => v * v * v * (v * (v * 6 - 15) + 10));
    let sum = 0;
    for (let c = 0; c < 8; c++) {
      const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
      sum +=
        bit(i + a, j + b, k + d) *
        (a ? f[0] : 1 - f[0]) *
        (b ? f[1] : 1 - f[1]) *
        (d ? f[2] : 1 - f[2]);
    }
    return sum - 0.5;
  };

// Half the width and half the depth of the body from the hem up to the neck.
const CUT = [
  [0.36, 0.1225, 0.0885],
  [0.42, 0.1225, 0.0875],
  [0.5, 0.119, 0.0835],
  [0.6, 0.112, 0.0785],
  [0.68, 0.1055, 0.0735],
  [0.735, 0.0995, 0.0675],
  [0.765, 0.0915, 0.0635],
  [0.785, 0.081, 0.0612],
  [0.8, 0.0635, 0.0575],
  [0.825, 0.049, 0.05],
];
const cut = (y) => {
  // A smooth curve through the sizes above.
  let i = 0;
  while (i < CUT.length - 2 && y > CUT[i + 1][0]) i++;
  const at = (n) => CUT[clamp(n, 0, CUT.length - 1)],
    [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
    t = clamp((y - a[0]) / (b[0] - a[0])),
    wide = b[0] - a[0];
  return [1, 2].map((n) => {
    const m0 = ((b[n] - p[n]) / (b[0] - p[0])) * wide,
      m1 = ((q[n] - a[n]) / (q[0] - a[0])) * wide,
      [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a[n] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[n] + (t3 - t2) * m1;
  });
};

/** Where a point lies along the arm: 0 at the shoulder, 1 at the elbow, 2 at the wrist. */
const alongArm = (x, y, z) => {
  const one = ([ax, ay], [bx, by]) => {
      const [dx, dy] = [bx - ax, by - ay],
        t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
      return { t, dx, dy, ax, ay };
    },
    up = one(SHOULDER, ELBOW),
    low = one(ELBOW, WRIST),
    // The bend at the elbow is round.
    w = smooth(-0.35, 0.35, low.t),
    axis = (s) => {
      const t = clamp(s.t, -0.2, 1.2);
      return [s.ax + s.dx * t, s.ay + s.dy * t];
    },
    [a, b] = [axis(up), axis(low)],
    cx = mix(a[0], b[0], w),
    cy = mix(a[1], b[1], w),
    dx = mix(up.dx, low.dx * 1.35, w),
    dy = mix(up.dy, low.dy * 1.35, w),
    long = Math.hypot(dx, dy),
    side = ((x - cx) * -dy + (y - cy) * dx) / long;
  return { s: mix(clamp(up.t, -0.2, 1.2), 1 + low.t, w), side, z };
};

function shirt(x, y, z) {
  const right = x < 0 ? 1 : 0,
    ax = Math.abs(x);
  // ---- the body
  const [a, b] = cut(y),
    n = 2.45,
    r = (Math.pow(ax / a, n) + Math.pow(Math.abs(z) / b, n)) ** (1 / n) || 1e-6,
    gx = (Math.pow(ax / a, n - 1) / a) * r ** (1 - n),
    gz = (Math.pow(Math.abs(z) / b, n - 1) / b) * r ** (1 - n);
  let body = (r - 1) / Math.max(8, Math.hypot(gx, gz));
  const angle = Math.atan2(x, z),
    loose = smooth(0.7, 0.42, y);
  // Cloth hangs from the chest in long soft folds, and is drawn towards the armpits.
  body -=
    0.0062 * loose * noise(Math.cos(angle) * 2.6 + 5, y * 3.4, Math.sin(angle) * 2.6) +
    0.0026 * loose * Math.sin(angle * 5 + 1.2 + 9 * noise(y * 5, right * 3 + 2, 1));
  const drawn = Math.hypot(ax - 0.1, (y - 0.705) * 0.8);
  body -=
    0.0017 *
    Math.exp(-(((drawn - 0.045) / 0.035) ** 2)) *
    Math.sin((y - 0.705 + (ax - 0.1) * 0.75) * 115 + right * 2 + 9 * noise(x * 22, y * 16, z * 22));
  body = meet(body, HEM - y, 0.012);
  body = meet(body, y + z * 0.24 - 0.8115, 0.006);
  // ---- the sleeves
  const arm = alongArm(ax, y, z),
    s = arm.s,
    size = [
      [-0.2, 0.03],
      [0, 0.037],
      [0.35, 0.0405],
      [0.7, 0.0365],
      [1, 0.034],
      [1.5, 0.0305],
      [1.82, 0.0275],
      [2.05, 0.0245],
    ];
  let i = 0;
  while (i < size.length - 2 && s > size[i + 1][0]) i++;
  const wide = mix(size[i][1], size[i + 1][1], smooth(size[i][0], size[i + 1][0], s)),
    around = Math.atan2(arm.side, z),
    seed = right * 7.3;
  let sleeve = Math.hypot(arm.side, z * 0.97) - wide;
  // Creases at the bend, slanting around the arm, and cloth resting on the cuff.
  const bend = Math.exp(-(((s - 0.98) / 0.34) ** 2)),
    rest = smooth(1.35, 1.72, s) * smooth(1.9, 1.8, s);
  sleeve -=
    0.0027 * bend * Math.sin(s * 19 + Math.sin(around + 0.6 + seed) * 2.1 + seed) * (0.6 + 0.4 * Math.sin(around)) +
    0.0009 * rest * Math.sin(s * 27 + Math.sin(around * 2 + seed) * 0.9) +
    0.0052 * noise(Math.cos(around) * 1.5 + seed, s * 3.6, Math.sin(around) * 1.5) * smooth(0.15, 0.5, s);
  // The cuff: a band of ribbing that holds the wrist.
  const band = smooth(1.79, 1.87, s);
  sleeve = mix(sleeve, Math.hypot(arm.side, z * 0.95) - 0.0235, band);
  sleeve = meet(sleeve, (s - 2.03) * 0.115, 0.006);
  sleeve = meet(sleeve, (-0.15 - s) * 0.15, 0.02);
  // Sleeve and body run into each other at the shoulder and part below the armpit.
  let all = join(body, sleeve, mix(0.008, 0.05, smooth(0.61, 0.735, y)));
  // ---- the round collar, a ribbed band around the neck, a little lower in front
  const lean = y + z * 0.24 - 0.8155,
    ring = Math.hypot(x, (z - 0.003) * 1.03) - 0.0532 + lean * 0.45,
    collar = Math.hypot(Math.max(Math.abs(ring) - 0.0012, 0), Math.max(Math.abs(lean) - 0.0064, 0)) - 0.0033;
  // The neck comes out of a hollow, not out of a lid.
  all = meet(all, -Math.max(Math.hypot(x, z * 1.03) - 0.0475, 0.796 - y), 0.004);
  all = join(all, collar, 0.009);
  return {
    d: all,
    rib:
      collar < 0.0016
        ? [Math.sin(angle), Math.cos(angle), 1]
        : band > 0.5 && sleeve < body
          ? [Math.sin(around), Math.cos(around), 0.55]
          : [0, 0, 0],
  };
}

// ---- a net of cells over the solid
const low = [-0.27, HEM - 0.02, -0.11],
  high = [0.27, 0.86, 0.11],
  size = low.map((v, i) => Math.ceil((high[i] - v) / STEP) + 1),
  [nx, ny, nz] = size,
  field = new Float32Array(nx * ny * nz),
  id = (i, j, k) => i + nx * (j + ny * k);
for (let k = 0; k < nz; k++)
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      field[id(i, j, k)] = shirt(low[0] + i * STEP, low[1] + j * STEP, low[2] + k * STEP).d;
const knot = new Map(),
  points = [];
for (let k = 0; k < nz - 1; k++)
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const corner = [];
      for (let c = 0; c < 8; c++) corner.push(field[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
      if (corner.every((v) => v < 0) || corner.every((v) => v >= 0)) continue;
      const sum = [0, 0, 0];
      let n = 0;
      for (let c = 0; c < 8; c++)
        for (const bitOf of [1, 2, 4]) {
          if (c & bitOf) continue;
          const [p, q] = [corner[c], corner[c | bitOf]];
          if (p < 0 === q < 0) continue;
          const t = p / (p - q);
          sum[0] += (c & 1) + (bitOf === 1 ? t : 0);
          sum[1] += ((c >> 1) & 1) + (bitOf === 2 ? t : 0);
          sum[2] += (c >> 2) + (bitOf === 4 ? t : 0);
          n++;
        }
      knot.set(id(i, j, k), points.length);
      points.push([i, j, k].map((v, a) => low[a] + (v + sum[a] / n) * STEP));
    }
const faces = [];
for (let k = 1; k < nz - 1; k++)
  for (let j = 1; j < ny - 1; j++)
    for (let i = 1; i < nx - 1; i++) {
      const here = field[id(i, j, k)] < 0;
      for (const [d, u, v] of [
        [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
        [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
        [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
      ]) {
        if (here === field[id(i + d[0], j + d[1], k + d[2])] < 0) continue;
        const at = (a, b) => knot.get(id(i - a * u[0] - b * v[0], j - a * u[1] - b * v[1], k - a * u[2] - b * v[2])),
          four = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
        if (!here) four.reverse();
        faces.push([four[0], four[1], four[2]], [four[0], four[2], four[3]]);
      }
    }
// ---- every knot pulled onto the solid; the slope of the distance there is its normal
const slope = (p, e) => {
  const g = [0, 1, 2].map((a) => {
      const [m, q] = [[...p], [...p]];
      m[a] -= e;
      q[a] += e;
      return (shirt(...q).d - shirt(...m).d) / (2 * e);
    }),
    long = Math.hypot(...g) || 1;
  return { way: g.map((v) => v / long), long };
};
const pull = (p) => {
    for (let n = 0; n < 5; n++) {
      const { way, long } = slope(p, 0.0006),
        go = clamp(shirt(...p).d / Math.max(0.4, long), -0.003, 0.003);
      for (let a = 0; a < 3; a++) p[a] -= way[a] * go * 0.8;
    }
  },
  facing = (p) => slope(p, 0.0018).way;
points.forEach(pull);
const normals = points.map(facing);
const ribs = points.map((p) => shirt(...p).rib);
if (points.length > 65535) throw Error('Too many knots for short indices');
// ---- packed: two counts, places in steps of 1/32000, normals and ribs in bytes, then the faces
const n = points.length,
  out = Buffer.alloc(8 + n * 6 + n * 6 + faces.length * 6);
let at = 8;
out.writeUInt32LE(n, 0);
out.writeUInt32LE(faces.length * 3, 4);
for (const p of points) for (const v of p) at = out.writeInt16LE(Math.round(v * 32000), at);
for (const list of [normals, ribs]) for (const p of list) for (const v of p) at = out.writeInt8(Math.round(v * 127), at);
for (const f of faces) for (const v of f) at = out.writeUInt16LE(v, at);
mkdirSync('public/gallery/member', { recursive: true });
writeFileSync('public/gallery/member/shirt.bin', out);
console.log(n, 'knots', faces.length, 'faces', out.length, 'bytes');
