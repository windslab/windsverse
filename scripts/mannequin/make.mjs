// Makes public/gallery/member/shirt.bin: the T-shirt, a grown-up's size S, on the mannequin of Luna in
// the Member Room. The mannequin is Luna as in the game, 1.47 times as large and with wider shoulders.
// The shirt starts as a solid described by a distance, in metres; a net is laid over it, cut open and
// let go as cloth: it falls on the body, and the folds are those it comes to rest in.
//   node scripts/mannequin/make.mjs     (then raise ?v= in app/gallery/mannequin.ts)
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';

// ---- small tools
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
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  unit = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((v) => v / l);
  };
/** A smooth curve through rows of numbers, the first of each row being where it stands. */
const curve = (rows) => (at) => {
  let i = 0;
  while (i < rows.length - 2 && at > rows[i + 1][0]) i++;
  const get = (n) => rows[clamp(n, 0, rows.length - 1)],
    [p, a, b, q] = [get(i - 1), get(i), get(i + 1), get(i + 2)],
    wide = b[0] - a[0],
    t = clamp((at - a[0]) / wide),
    [t2, t3] = [t * t, t * t * t];
  return a.slice(1).map((_, n) => {
    const c = n + 1,
      m0 = ((b[c] - p[c]) / (b[0] - p[0])) * wide,
      m1 = ((q[c] - a[c]) / (q[0] - a[0])) * wide;
    return (
      (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * m1
    );
  });
};
/** Distance to a rounded stick from `a` to `b`, thick `ra` and `rb` at its ends. */
const stick = (p, a, b, ra, rb) => {
  const d = sub(b, a),
    q = sub(p, a),
    t = clamp(dot(q, d) / dot(d, d));
  return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - mix(ra, rb, t);
};
/** A level cut through a body: half its width and depth, a little squarer than an ellipse. */
const slab = (x, z, a, b, n = 2.3) => {
  const r = ((Math.abs(x) / a) ** n + (Math.abs(z) / b) ** n) ** (1 / n);
  if (r < 1e-5) return -Math.min(a, b);
  const gx = ((Math.abs(x) / a) ** (n - 1) / a) * r ** (1 - n),
    gz = ((Math.abs(z) / b) ** (n - 1) / b) * r ** (1 - n);
  return (r - 1) / Math.max(1 / Math.max(a, b), Math.hypot(gx, gz));
};
let seed = 11;
const lot = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// ---- the body under it; +z is where she looks
const SHOULDER = [0.158, 1.08, -0.004],
  ELBOW = [0.29, 0.872, -0.008],
  WRIST = [0.366, 0.7, 0.012],
  // Round, as she is drawn; the shirt hangs over it like one that is a size too large.
  torso = curve([
    [0.45, 0.232, 0.167, 0.013],
    [0.6, 0.224, 0.163, 0.012],
    [0.7, 0.213, 0.15, 0.009],
    [0.85, 0.201, 0.138, 0.005],
    [0.96, 0.188, 0.126, 0.003],
    [1.03, 0.172, 0.115, 0.001],
    [1.08, 0.15, 0.102, 0],
    [1.12, 0.114, 0.088, -0.002],
    [1.17, 0.06, 0.052, -0.004],
  ]),
  /** The shoulders: full from the neck outwards, then falling into the arm. */
  yoke = (p, end, a, b) =>
    join(
      stick(p, [0.03, 1.122, -0.004], [0.106, 1.119, -0.004], a, a),
      stick(p, [0.106, 1.119, -0.004], end, a, b),
      0.012,
    ),
  body = ([x, y, z]) => {
    const p = [Math.abs(x), y, z],
      [a, b, c] = torso(y);
    let d = Math.max(slab(p[0], z - c, a, b, 2.2), y - 1.175, 0.42 - y);
    d = join(d, yoke(p, SHOULDER, 0.045, 0.044), 0.045);
    d = join(d, stick(p, [0, 1.12, -0.004], [0, 1.26, 0], 0.052, 0.05), 0.03);
    d = join(d, stick(p, SHOULDER, ELBOW, 0.042, 0.036), 0.02);
    d = join(d, stick(p, ELBOW, WRIST, 0.036, 0.027), 0.01);
    return d;
  };

// ---- the net
/** Lays a net over the solid `f` between `low` and `high`, its knots pulled onto it. */
function net(f, low, high, step) {
  const size = low.map((v, i) => Math.ceil((high[i] - v) / step) + 1),
    [nx, ny, nz] = size,
    id = (i, j, k) => i + nx * (j + ny * k),
    field = new Float32Array(nx * ny * nz),
    knot = new Map(),
    points = [],
    faces = [];
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        field[id(i, j, k)] = f([low[0] + i * step, low[1] + j * step, low[2] + k * step]);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const at = (c) => field[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))],
          sum = [0, 0, 0];
        let n = 0;
        for (let c = 0; c < 8; c++)
          for (const way of [1, 2, 4]) {
            if (c & way) continue;
            const [p, q] = [at(c), at(c | way)];
            if (p < 0 === q < 0) continue;
            const t = p / (p - q);
            sum[0] += (c & 1) + (way === 1 ? t : 0);
            sum[1] += ((c >> 1) & 1) + (way === 2 ? t : 0);
            sum[2] += (c >> 2) + (way === 4 ? t : 0);
            n++;
          }
        if (!n) continue;
        knot.set(id(i, j, k), points.length);
        points.push([i, j, k].map((v, a) => low[a] + (v + sum[a] / n) * step));
      }
  const AXES = [
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  ];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const here = field[id(i, j, k)] < 0;
        for (const [d, u, v] of AXES) {
          if (here === field[id(i + d[0], j + d[1], k + d[2])] < 0) continue;
          const at = (a, b) =>
              knot.get(id(i - a * u[0] - b * v[0], j - a * u[1] - b * v[1], k - a * u[2] - b * v[2])),
            four = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
          if (!here) four.reverse();
          // Cut along the shorter diagonal, now this way and now that, so the cloth has no grain of its own.
          if ((i + j + k) & 1) four.push(four.shift());
          faces.push([four[0], four[1], four[2]], [four[0], four[2], four[3]]);
        }
      }
  for (const p of points)
    for (let n = 0; n < 4; n++) {
      const g = [0, 1, 2].map((a) => {
          const [m, q] = [[...p], [...p]];
          m[a] -= 0.001;
          q[a] += 0.001;
          return (f(q) - f(m)) / 0.002;
        }),
        s = dot(g, g) || 1,
        d = clamp(f(p), -step, step);
      for (let a = 0; a < 3; a++) p[a] -= (g[a] * d) / s;
    }
  return { points, faces };
}
/**
 * Cuts a mesh along the line where `f` is nought, so that knots lie on it. `f` sees where a knot was
 * when the cloth was cut out. Gives back which faces lie where it is positive.
 */
function cutAlong(mesh, f) {
  const { points, faces } = mesh,
    value = points.map((p) => {
      const v = f(p);
      return Math.abs(v) < 0.0007 ? 0 : v;
    }),
    fresh = new Map(),
    out = [],
    side = [],
    split = (a, b) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (!fresh.has(key)) {
        const t = value[a] / (value[a] - value[b]);
        fresh.set(key, points.length);
        points.push(points[a].map((v, i) => mix(v, points[b][i], t)));
        value.push(0);
      }
      return fresh.get(key);
    };
  faces.forEach((face, n) => {
    const signs = face.map((v) => Math.sign(value[v])),
      add = (list, s) => {
        for (let i = 2; i < list.length; i++) {
          out.push([list[0], list[i - 1], list[i]]);
          side.push([n, s]);
        }
      };
    if (!signs.includes(1) || !signs.includes(-1)) return add(face, signs.includes(1) ? 1 : -1);
    const over = [],
      under = [];
    face.forEach((v, i) => {
      const w = face[(i + 1) % 3];
      if (value[v] >= 0) over.push(v);
      if (value[v] <= 0) under.push(v);
      if (value[v] * value[w] < 0) {
        const m = split(v, w);
        over.push(m);
        under.push(m);
      }
    });
    add(over, 1);
    add(under, -1);
  });
  mesh.faces = out;
  if (mesh.part) mesh.part = side.map(([n]) => mesh.part[n]);
  return side.map(([, s]) => s > 0);
}
/** Drops the faces `gone` says, and the knots nobody uses any more. */
function trim(mesh, gone) {
  const kept = mesh.faces.map((_, i) => !gone(i));
  mesh.part = mesh.part?.filter((_, i) => kept[i]);
  mesh.faces = mesh.faces.filter((_, i) => kept[i]);
  const now = new Map(),
    points = [];
  mesh.faces = mesh.faces.map((f) =>
    f.map((v) => {
      if (!now.has(v)) {
        now.set(v, points.length);
        points.push(mesh.points[v]);
      }
      return now.get(v);
    }),
  );
  mesh.points = points;
}

/**
 * Lets the cloth fall. `rest` is its pattern: the same knots as they would lie without any pull, so a
 * longer pattern than the shape it hangs on makes folds. Knots with `held` 1 stay where they are.
 */
function drape(mesh, { rest, held, solid, steps, gap, bend }) {
  const n = mesh.points.length,
    x = new Float64Array(n * 3),
    was = new Float64Array(n * 3),
    edges = new Map(),
    links = [];
  mesh.points.forEach((p, i) =>
    p.forEach((v, a) => (x[i * 3 + a] = v + (held[i] ? 0 : (lot() - 0.5) * 0.0012))),
  );
  was.set(x);
  const length = (a, b) => Math.hypot(...sub(rest[a], rest[b]));
  for (const f of mesh.faces)
    for (let i = 0; i < 3; i++) {
      const [a, b, c] = [f[i], f[(i + 1) % 3], f[(i + 2) % 3]],
        key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (!edges.has(key)) {
        edges.set(key, c);
        links.push([a, b, length(a, b), 0.9]);
      } else {
        const o = edges.get(key);
        links.push([c, o, length(c, o), bend]);
      }
    }
  for (let i = links.length - 1; i > 0; i--) {
    const j = Math.floor(lot() * (i + 1));
    [links[i], links[j]] = [links[j], links[i]];
  }
  const free = Float64Array.from(held, (h) => 1 - h),
    [A, B] = [0, 1].map((k) => Int32Array.from(links, (l) => l[k] * 3)),
    [L, K] = [2, 3].map((k) => Float64Array.from(links, (l) => l[k]));
  for (let step = 0; step < steps; step++) {
    const calm = step > steps * 0.75 ? 0.9 : 0.975,
      fall = 9.8 * 0.005 ** 2;
    for (let i = 0; i < n * 3; i++) {
      const v = (x[i] - was[i]) * calm * free[(i / 3) | 0];
      was[i] = x[i];
      x[i] += v - (i % 3 === 1 ? fall * free[(i / 3) | 0] : 0);
    }
    for (let round = 0; round < 14; round++)
      for (let l = 0; l < A.length; l++) {
        const [a, b] = [A[l], B[l]],
          [fa, fb] = [free[a / 3], free[b / 3]];
        if (!(fa + fb)) continue;
        const dx = x[b] - x[a],
          dy = x[b + 1] - x[a + 1],
          dz = x[b + 2] - x[a + 2],
          d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9,
          // A fold may bring two knots across an edge closer with less effort than it takes to part them.
          pull = ((d - L[l]) / d / (fa + fb)) * (d < L[l] ? K[l] * 0.75 : K[l]);
        x[a] += dx * pull * fa;
        x[a + 1] += dy * pull * fa;
        x[a + 2] += dz * pull * fa;
        x[b] -= dx * pull * fb;
        x[b + 1] -= dy * pull * fb;
        x[b + 2] -= dz * pull * fb;
      }
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue;
      const p = [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]],
        d = solid(p) - gap;
      if (d > 0) continue;
      const e = 0.0015,
        g = unit([
          solid([p[0] + e, p[1], p[2]]) - d - gap,
          solid([p[0], p[1] + e, p[2]]) - d - gap,
          solid([p[0], p[1], p[2] + e]) - d - gap,
        ]);
      for (let a = 0; a < 3; a++) {
        x[i * 3 + a] -= g[a] * d;
        // Cloth on the body hardly slides.
        was[i * 3 + a] = mix(was[i * 3 + a], x[i * 3 + a], 0.55);
      }
    }
  }
  mesh.points = mesh.points.map((_, i) => [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]]);
}
/** Takes the last roughness of the net out of the cloth, without shrinking it. */
function iron(mesh, rounds, held) {
  const beside = mesh.points.map(() => new Set());
  for (const f of mesh.faces) for (const a of f) for (const b of f) if (a !== b) beside[a].add(b);
  for (let n = 0; n < rounds * 2; n++) {
    const k = n % 2 ? -0.34 : 0.33;
    mesh.points = mesh.points.map((p, i) => {
      if (held?.[i]) return p;
      const sum = [0, 0, 0];
      for (const o of beside[i]) for (let a = 0; a < 3; a++) sum[a] += mesh.points[o][a];
      return p.map((v, a) => v + (sum[a] / beside[i].size - v) * k);
    });
  }
}
const normalsOf = ({ points, faces }) => {
  const out = points.map(() => [0, 0, 0]);
  for (const [a, b, c] of faces) {
    const w = cross(sub(points[b], points[a]), sub(points[c], points[a]));
    for (const v of [a, b, c]) for (let i = 0; i < 3; i++) out[v][i] += w[i];
  }
  return out.map(unit);
};
/** Turns open edges inwards, so that hems have the thickness of cloth. */
function hemmed(mesh, thick) {
  const way = normalsOf(mesh),
    seen = new Map();
  for (const f of mesh.faces)
    for (let i = 0; i < 3; i++) {
      const [a, b] = [f[i], f[(i + 1) % 3]];
      if (seen.has(b * 1e6 + a)) seen.delete(b * 1e6 + a);
      else seen.set(a * 1e6 + b, [a, b]);
    }
  // Inwards along the cloth, from the middle of the faces at the edge.
  const inner = new Map();
  for (const [a, b] of seen.values())
    for (const v of [a, b]) if (!inner.has(v)) inner.set(v, null);
  const back = new Map([...inner.keys()].map((v) => [v, [0, 0, 0]]));
  for (const f of mesh.faces)
    for (const v of f)
      if (back.has(v)) for (const o of f) for (let i = 0; i < 3; i++) back.get(v)[i] += mesh.points[o][i] - mesh.points[v][i];
  const rows = [
    [0.45, -0.0004],
    [1, 0.001],
    [1.1, 0.016],
  ];
  const made = rows.map(() => new Map());
  for (const [v, sum] of back) {
    const nrm = way[v],
      flat = unit(sub(sum, nrm.map((q) => q * dot(sum, nrm))));
    rows.forEach(([deep, up], r) => {
      made[r].set(v, mesh.points.length);
      mesh.points.push(mesh.points[v].map((p, i) => p - nrm[i] * thick * deep + flat[i] * up));
      mesh.from?.push(v);
    });
  }
  const start = mesh.faces.length;
  for (const [a, b] of seen.values()) {
    let [p, q] = [a, b];
    for (const row of made) {
      const [r, s] = [row.get(a), row.get(b)];
      mesh.faces.push([q, p, r], [q, r, s]);
      [p, q] = [r, s];
    }
  }
  return start;
}

// ---- the shirt: wide and straight, a round ribbed collar, sleeves set in at the shoulder
const TIP = [0.164, 1.072, -0.003],
  BEND = [0.3, 0.87, -0.008],
  END = [0.375, 0.69, 0.014],
  shirtCut = curve([
    [0.5, 0.241, 0.178, 0.013],
    [0.6, 0.235, 0.174, 0.012],
    [0.7, 0.224, 0.161, 0.009],
    [0.85, 0.212, 0.149, 0.005],
    [0.94, 0.202, 0.141, 0.003],
    [0.98, 0.196, 0.135, 0.002],
    [1.03, 0.184, 0.127, 0.001],
    [1.08, 0.163, 0.115, 0],
    [1.12, 0.136, 0.1, -0.002],
    [1.15, 0.103, 0.088, -0.004],
    [1.18, 0.077, 0.07, -0.004],
    [1.26, 0.066, 0.061, -0.004],
  ]),
  sleeveSize = curve([
    [-0.2, 0.028],
    [0, 0.046],
    [0.3, 0.06],
    [0.6, 0.066],
    [1, 0.068],
    [1.45, 0.066],
    [1.74, 0.049],
    [1.8, 0.0365],
    [2.2, 0.0345],
  ]),
  /** Along the arm: 0 at the shoulder, 1 at the elbow, 2 at the wrist; and the way around it. */
  alongArm = (p) => {
    const one = (a, b) => {
        const d = sub(b, a),
          t = dot(sub(p, a), d) / dot(d, d);
        return { d, t, c: a.map((v, i) => v + d[i] * clamp(t, -0.4, 1.4)) };
      },
      [u, l] = [one(TIP, BEND), one(BEND, END)],
      w = smooth(-0.3, 0.3, l.t),
      c = u.c.map((v, i) => mix(v, l.c[i], w)),
      q = sub(p, c),
      long = unit(u.d.map((v, i) => mix(v, l.d[i], w))),
      out = unit(cross(long, [0, 0, 1])),
      front = cross(out, long);
    return { s: mix(clamp(u.t, -0.4, 1.2), 1 + l.t, w), r: Math.hypot(...sub(q, long.map((v) => v * dot(q, long)))), turn: Math.atan2(dot(q, out), dot(q, front)) };
  },
  sleeveOf = (p) => {
    const { s, r } = alongArm(p);
    return Math.max(r - sleeveSize(s)[0], (s - 2.12) * 0.25, (-0.25 - s) * 0.26);
  },
  bodyOf = (p) => {
    const [a, b, c] = shirtCut(p[1]);
    return join(
      Math.max(slab(p[0], p[2] - c, a, b, 2.35), 0.47 - p[1], p[1] - 1.26),
      yoke([Math.abs(p[0]), p[1], p[2]], TIP, 0.052, 0.05),
      0.04,
    );
  },
  // Scooped: low in front, up the sides of the neck and level behind.
  neckLine = (p) => p[1] + 0.33 * p[2] + 0.18 * Math.hypot(p[2], 0.02) - 1.198,
  /** Where the cloth has too much width it stands out in folds: how far, in metres. */
  folds = (p) => {
    const [x, y, z] = p,
      side = Math.sign(x) || 1,
      q = [Math.abs(x), y, z],
      arm = alongArm(q),
      inSleeve = smooth(-0.012, 0.012, intoSleeve(p)),
      // One wide fold hangs from side to side above the hem, like a bow, with a softer one over it.
      bow = y - 0.572 - 0.17 * (q[0] / 0.2) ** 2.6 - 0.012 * Math.sin(x * 14 + (z > 0 ? 0 : 2)),
      bell = (at, wide) => Math.exp(-(((bow - at) / wide) ** 2)),
      hang =
        (z > 0 ? 1 : 0.6) *
        smooth(0.235, 0.18, q[0]) *
        smooth(0.012, 0.07, Math.abs(z)) *
        (0.0044 * bell(0.034, 0.024) - 0.0062 * bell(0, 0.016) + 0.0036 * bell(0.1, 0.03) - 0.0034 * bell(0.072, 0.017)),
      // A soft crease from under each arm, and hardly any on the chest.
      [dx, dy] = [0.2 - q[0], 0.98 - y],
      far = Math.hypot(dx, dy),
      pull =
        0.0042 *
          smooth(0.02, 0.07, far) *
          smooth(0.24, 0.1, far) *
          Math.cos(Math.atan2(dy, dx) * 4 + (z > 0 ? 0.4 : 1.7) + side * 0.5) +
        0.0014 * smooth(0.8, 0.88, y) * smooth(1.06, 0.98, y) * smooth(0.13, 0.06, q[0]) * Math.cos(x * 62 + 1),
      // Sleeves too long for the arm lie in rings, closer together towards the cuff.
      ring =
        0.0055 *
        smooth(0.35, 1.1, arm.s) *
        smooth(1.72, 1.55, arm.s) *
        Math.cos(Math.max(0, arm.s + 0.35 * Math.sin(arm.turn + side * 0.8)) ** 1.4 * 5.4 + 0.6 * Math.sin(arm.turn * 2 + side * 1.3));
    return mix(hang + pull, ring, inSleeve);
  },
  shirtShape = (p) => {
    const q = [Math.abs(p[0]), p[1], p[2]];
    let d = join(bodyOf(q), sleeveOf(q), mix(0.008, 0.045, smooth(0.9, 1.03, p[1])));
    // The collar is a doubled band, standing a little proud of the cloth.
    d -= folds(p);
    d -= 0.0022 * smooth(-0.017, -0.0148, neckLine(p));
    return d;
  },
  HEM = 0.527,
  CUFF = 1.985,
  armhole = curve([
    [0.46, 0.33],
    [0.7, 0.285],
    [0.79, 0.258],
    [0.84, 0.242],
    [0.9, 0.222],
    [0.94, 0.203],
    [0.99, 0.185],
    [1.05, 0.18],
    [1.11, 0.188],
    [1.2, 0.2],
  ]),
  intoSleeve = (p) => Math.abs(p[0]) - armhole(p[1])[0];
console.time('shirt');
const shirt = net(shirtShape, [-0.45, 0.46, -0.22], [0.45, 1.28, 0.22], 0.0086);
let over = cutAlong(shirt, (p) => neckLine(p));
trim(shirt, (i) => over[i]);
over = cutAlong(shirt, (p) => HEM - p[1] - (intoSleeve(p) > 0 ? 1 : 0));
trim(shirt, (i) => over[i]);
const sOf = (p) => (intoSleeve(p) > 0 && p[1] < 1 ? alongArm([Math.abs(p[0]), p[1], p[2]]).s : 0);
over = cutAlong(shirt, (p) => (sOf(p) - CUFF) * 0.25);
trim(shirt, (i) => over[i]);
// The parts it is sewn from: body 0, sleeves 1, collar 2, cuffs 3, the band at the hem 4.
const COLLAR = -0.0157,
  CUFFED = 1.785,
  BAND = 0.036;
// Knots along the middle, where the ribs of both halves meet.
cutAlong(shirt, (p) => p[0]);
shirt.part = shirt.faces.map(() => 0);
over = cutAlong(shirt, intoSleeve);
shirt.part = shirt.part.map((p, i) => (over[i] ? 1 : p));
over = cutAlong(shirt, (p) => neckLine(p) - COLLAR);
shirt.part = shirt.part.map((p, i) => (over[i] ? 2 : p));
over = cutAlong(shirt, (p) => (sOf(p) - CUFFED) * 0.25);
shirt.part = shirt.part.map((p, i) => (over[i] && p === 1 ? 3 : p));
over = cutAlong(shirt, (p) => (intoSleeve(p) > 0 ? -1 : HEM + BAND - p[1]));
shirt.part = shirt.part.map((p, i) => (over[i] && p === 0 ? 4 : p));
const cutShirt = shirt.points.map((p) => [...p]);
console.log('knots', shirt.points.length);
console.time('drape');
drape(shirt, {
  rest: cutShirt.map((p) => {
    const right = Math.sign(p[0]) || 1;
    if (intoSleeve(p) > 0) {
      // Sleeves cut a little short, for the cloth gives by its own weight.
      const { s } = alongArm([Math.abs(p[0]), p[1], p[2]]),
        far = -0.01 * smooth(0.3, 1.5, s);
      return [p[0] + right * far * 0.27, p[1] - far * 0.96, p[2] + far * 0.1];
    }
    return [p[0], p[1] - 0.012 * smooth(1.12, 0.64, p[1]), p[2]];
  }),
  held: cutShirt.map((p) => (neckLine(p) > COLLAR - 0.004 || sOf(p) > CUFFED - 0.01 ? 1 : 0)),
  solid: body,
  steps: 190,
  gap: 0.0045,
  bend: 0.5,
});
iron(shirt, 3);
// The body keeps the shape it was given; only the sleeves lie as they fell.
shirt.points = shirt.points.map((p, i) => {
  const q = cutShirt[i],
    w = smooth(0.006, -0.03, intoSleeve(q));
  return p.map((v, a) => mix(v, q[a], w));
});
iron(shirt, 3);
/** Her arms, held away while the cloth fell, come to hang at her sides, a little bent. */
const hang = (p, s) => {
  const side = Math.sign(p[0]) || 1,
    turn = (q, at, a, i, j, w) => {
      const [c, d] = [Math.cos(a * w), Math.sin(a * w)],
        [x, y] = [q[i] - at[i], q[j] - at[j]],
        r = [...q];
      r[i] = at[i] + x * c - y * d;
      r[j] = at[j] + x * d + y * c;
      return r;
    };
  let q = [Math.abs(p[0]), p[1], p[2]];
  q = turn(q, ELBOW, -0.18, 1, 2, smooth(0.6, 1.4, s));
  q = turn(q, SHOULDER, -0.15, 0, 1, smooth(0.05, 0.9, s));
  return [side * q[0], q[1], q[2]];
};
shirt.points = shirt.points.map((p, i) =>
  intoSleeve(cutShirt[i]) > 0 ? hang(p, alongArm([Math.abs(cutShirt[i][0]), cutShirt[i][1], cutShirt[i][2]]).s) : p,
);
// The last word on her outline, measured on the pictures: how far the sleeves stand out at each height.
const flare = curve([
    [0.69, 0],
    [0.715, 0.006],
    [0.75, 0.036],
    [0.781, 0.041],
    [0.812, 0.028],
    [0.844, 0.023],
    [0.875, 0.0155],
    [0.907, 0.01],
    [0.938, 0.003],
    [0.969, -0.004],
    [1.0, -0.005],
    [1.03, -0.003],
    [1.06, 0],
  ]),
  armAt = curve([
    [0.68, 0.308, 0.042],
    [0.87, 0.25, 0],
    [1.08, 0.158, -0.004],
  ]);
shirt.points = shirt.points.map((p, i) => {
  if (intoSleeve(cutShirt[i]) <= 0) return p;
  const side = Math.sign(p[0]) || 1,
    [mx, mz] = armAt(p[1]),
    out = Math.abs(p[0]) - mx,
    full = 0.36 * smooth(1.04, 0.95, p[1]) * smooth(0.725, 0.77, p[1]);
  return [p[0] + side * flare(p[1])[0] * smooth(-0.045, 0.045, out), p[1], mz + (p[2] - mz) * (1 + full)];
});
console.log('wrist', hang(WRIST, 2).map((q) => q.toFixed(3)).join(' '));
console.timeEnd('drape');

// ---- how the cloth runs, and how far the nearest seam is, for the picture of the knit
const seams = [
    (p) => (neckLine(p) < COLLAR - 0.03 && p[1] > 0.88 ? intoSleeve(p) : 1),
    (p) => neckLine(p) - COLLAR,
    (p) => (intoSleeve(p) > 0 ? (sOf(p) - CUFFED) * 0.25 : 1),
    (p) => (intoSleeve(p) > 0 ? 1 : HEM + BAND - p[1]),
  ],
  near = cutShirt.map((p) => Math.min(...seams.map((f) => Math.abs(f(p)))));
/** Splits the knots between the parts and gives each its own place in the knit, in metres. */
function pieces(mesh, normal) {
  const out = { points: [], normals: [], uv: [], seam: [], high: [], faces: [] },
    known = new Map();
  mesh.faces.forEach((f, i) => {
    const part = mesh.part[i];
    out.faces.push(
      f.map((v) => {
        const key = v * 8 + part;
        if (known.has(key)) return known.get(key);
        const from = mesh.from[v],
          p = cutShirt[from],
          q = [Math.abs(p[0]), p[1], p[2]];
        let uv;
        if (part === 1 || part === 3) {
          const a = alongArm(q);
          uv = [a.turn * (part === 3 ? 0.037 : 0.062), a.s * 0.22];
        } else if (part === 2) uv = [Math.atan2(p[0], p[2] + 0.004) * 0.074, neckLine(p)];
        else uv = [Math.atan2(q[0] / 0.21, p[2] / 0.16) * 0.186, p[1]];
        known.set(key, out.points.length);
        out.points.push(mesh.points[v]);
        out.normals.push(normal[v]);
        out.uv.push(uv);
        out.high.push(mesh.high[v]);
        // Behind the hem there is no seam to see.
        out.seam.push(from === v ? near[v] : 0.025);
        return known.get(key);
      }),
    );
  });
  return out;
}
shirt.from = shirt.points.map((_, i) => i);
{
  const count = shirt.faces.length,
    parts = [...shirt.part],
    of = new Map();
  shirt.faces.forEach((f, i) => f.forEach((v) => of.set(v, Math.max(of.get(v) ?? 0, parts[i]))));
  hemmed(shirt, 0.0034);
  for (let i = count; i < shirt.faces.length; i++) shirt.part.push(of.get(shirt.from[shirt.faces[i][0]]) ?? 0);
}
// How deep each knot lies in a fold: its height over the cloth smoothed far around it.
{
  const { points, faces } = shirt,
    beside = points.map(() => new Set());
  for (const f of faces) for (const a of f) for (const b of f) if (a !== b) beside[a].add(b);
  let far = points;
  for (let n = 0; n < 22; n++)
    far = far.map((_, i) => {
      const sum = [0, 0, 0];
      for (const o of beside[i]) for (let a = 0; a < 3; a++) sum[a] += far[o][a];
      return sum.map((v) => v / beside[i].size);
    });
  const way = normalsOf(shirt),
    high = points.map((p, i) => (shirt.from[i] === i ? clamp(dot(sub(p, far[i]), way[i]) / 0.0095 + 0.5) : 0.5));
  shirt.high = high.map((h, i) => {
    let [sum, n] = [h * 2, 2];
    for (const o of beside[i]) [sum, n] = [sum + high[o], n + 1];
    return sum / n;
  });
}
const shirtMade = pieces(shirt, normalsOf(shirt));
console.timeEnd('shirt');

// ---- packed: counts, then knots and faces squeezed by meshopt
await MeshoptEncoder.ready;
// Bytes 0–5 the place in steps of 1/16000 m, 6 the distance to a seam in 1/10 mm, 7 how far out of a fold, 8–10 the normal,
// 12–15 the place in the knit in steps of 1/16000 m.
const count = shirtMade.points.length,
  v = Buffer.alloc(count * 16);
if (count > 65535) throw Error('Too many knots');
if (shirtMade.points.flat().some(Number.isNaN)) throw Error('A knot without a place');
shirtMade.points.forEach((p, i) => {
  p.forEach((q, a) => v.writeInt16LE(Math.round(q * 16000), i * 16 + a * 2));
  v.writeUInt8(Math.round(clamp(shirtMade.seam[i] * 10000, 0, 255)), i * 16 + 6);
  v.writeUInt8(Math.round(shirtMade.high[i] * 255), i * 16 + 7);
  shirtMade.normals[i].forEach((q, a) => v.writeInt8(Math.round(clamp(q, -1, 1) * 127), i * 16 + 8 + a));
  shirtMade.uv[i].forEach((q, a) => v.writeInt16LE(Math.round(q * 16000), i * 16 + 12 + a * 2));
});
const index = Uint32Array.from(shirtMade.faces.flat()),
  [order, unique] = MeshoptEncoder.reorderMesh(index, true, true),
  sorted = Buffer.alloc(unique * 16);
for (let i = 0; i < count; i++) if (order[i] !== 0xffffffff) v.copy(sorted, order[i] * 16, i * 16, i * 16 + 16);
const knots = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(sorted), unique, 16),
  faces = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(Uint16Array.from(index).buffer), index.length, 2),
  table = [unique, index.length, knots.length, faces.length];
console.log(unique, 'knots', index.length / 3, 'faces', knots.length + faces.length, 'bytes');
mkdirSync('public/gallery/member', { recursive: true });
writeFileSync(
  'public/gallery/member/shirt.bin',
  Buffer.concat([Buffer.from(Uint32Array.from(table).buffer), Buffer.from(knots), Buffer.from(faces)]),
);
