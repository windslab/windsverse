import * as THREE from 'three';

// The bare walls of a workshop: concrete as it came out of its moulds, and old brick. Each is a
// picture and its relief, which can be laid side by side.

// Drawn by lot once: the sheets ask for it a few million times.
const lots = new Float32Array(65536).map((_, i) => {
    const k = Math.sin((i & 255) * 127.1 + (i >> 8) * 311.7) * 43758.5453;
    return k - Math.floor(k);
  }),
  lot = (i: number, j: number) => lots[(i & 255) | ((j & 255) << 8)],
  /** Smooth noise that repeats after 1, `f` waves across. */
  noise = (u: number, v: number, f: number) => {
    const x = u * f,
      y = v * f,
      i = Math.floor(x),
      j = Math.floor(y),
      p = x - i,
      q = y - j,
      a = p * p * (3 - 2 * p),
      b = q * q * (3 - 2 * q),
      at = (m: number, n: number) => lot((((m % f) + f) % f) + f * 5, (((n % f) + f) % f) + f * 3);
    return (
      (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
      (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    );
  };

function sheets(
  n: number,
  size: [number, number],
  steep: number,
  /** Height, then the colour of a place, `u` to the right and `v` upwards. */
  at: (u: number, v: number, out: number[]) => void,
) {
  const high = new Float32Array(n * n),
    one = [0, 0, 0, 0],
    sheet = () => {
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const x = c.getContext('2d')!;
      return { c, x, image: x.createImageData(n, n) };
    },
    [skin, relief] = [sheet(), sheet()],
    finish = ({ c, x, image }: ReturnType<typeof sheet>, colour: boolean) => {
      x.putImageData(image, 0, 0);
      const map = new THREE.CanvasTexture(c);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(1 / size[0], 1 / size[1]);
      map.anisotropy = 8;
      if (colour) map.colorSpace = THREE.SRGBColorSpace;
      return map;
    };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      at((i + 0.5) / n, 1 - (j + 0.5) / n, one);
      const q = j * n + i;
      high[q] = one[0];
      skin.image.data[q * 4] = one[1];
      skin.image.data[q * 4 + 1] = one[2];
      skin.image.data[q * 4 + 2] = one[3];
      skin.image.data[q * 4 + 3] = 255;
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const h = (a: number, b: number) => high[((j + b + n) % n) * n + ((i + a + n) % n)],
        a = (h(-1, 0) - h(1, 0)) * steep * n,
        b = (h(0, 1) - h(0, -1)) * steep * n,
        l = Math.hypot(a, b, 1),
        q = (j * n + i) * 4;
      relief.image.data[q] = 128 + (127 * a) / l;
      relief.image.data[q + 1] = 128 + (127 * b) / l;
      relief.image.data[q + 2] = 128 + 127 / l;
      relief.image.data[q + 3] = 255;
    }
  return { map: finish(skin, true), normalMap: finish(relief, false) };
}
const step = THREE.MathUtils.smoothstep;

/** Slabs of 1.2 by 1.575 m, four holes in each where the mould was tied, bubbles and water stains. */
export const concrete = (n: number) =>
  sheets(n, [2.4, 3.15], 0.0022, (u, v, out) => {
    const slab = Math.floor(u * 2) + 2 * Math.floor(v * 2),
      [x, y] = [(u * 2) % 1, (v * 2) % 1],
      [mx, my] = [Math.min(x, 1 - x) * 1.2, Math.min(y, 1 - y) * 1.575],
      joint = step(Math.min(mx, my), 0.002, 0.0065),
      hole = Math.hypot(mx - 0.2, my - 0.26),
      cloud = noise(u, v, 4) * 0.5 + noise(u, v, 11) * 0.3 + noise(u, v, 29) * 0.2,
      fine = noise(u, v, 90),
      grit = noise(u, v, 210),
      bubble = step(noise(u + 0.3, v, 190), 0.9, 0.97) * step(noise(u, v + 0.4, 9), 0.4, 0.7),
      drip = noise(u, v * 0.12, 60) * step(y, 0.35, 1),
      sunk = step(hole, 0.014, 0.017),
      ring = 1 - step(Math.abs(hole - 0.02), 0.001, 0.004),
      k =
        (0.8 +
          0.34 * (cloud - 0.5) +
          0.09 * (lot(slab, 9) - 0.5) +
          0.07 * (fine - 0.5) -
          0.1 * drip) *
        (0.45 + 0.55 * joint) *
        (0.3 + 0.7 * sunk) *
        (1 - 0.22 * bubble) *
        (1 - 0.08 * ring);
    out[0] = joint * 1.6 + sunk * 2.4 + 0.5 * cloud + 0.12 * fine + 0.1 * grit - 0.35 * bubble;
    out[1] = 246 * k;
    out[2] = 240 * k;
    out[3] = 230 * k;
  });

/** Old brick in running bond, 26 courses to 1.95 m, its edges knocked off and its joints sandy. */
export const brick = (n: number) =>
  sheets(n, [2, 1.95], 0.0026, (u, v, out) => {
    const row = Math.floor(v * 26),
      across = u * 8 + (row % 2) * 0.5,
      own = Math.floor(across) % 8,
      wander = 0.0035 * (noise(u, v, 40) - 0.5),
      x = Math.min(across % 1, 1 - (across % 1)) * 0.25,
      y = Math.min((v * 26) % 1, 1 - ((v * 26) % 1)) * 0.075,
      // Corners are round.
      r = 0.009,
      d =
        Math.min(x, y) +
        wander -
        (x < r && y < r ? Math.max(0, Math.hypot(r - x, r - y) - r * 0.75) : 0),
      body = step(d, 0.004, 0.0085),
      fine = noise(u, v, 110),
      grit = noise(u, v, 230),
      patch = noise(u, v, 17),
      tone = lot(own + 11, row + 40),
      burnt = step(lot(own + 60, row + 7), 0.74, 0.95),
      lime = step(noise(u + 0.5, v, 7) * 0.6 + patch * 0.4, 0.6, 0.78) * 0.32,
      k = 0.72 + 0.42 * tone + 0.24 * (patch - 0.5) + 0.3 * (fine - 0.5),
      m = 0.78 + 0.3 * (grit - 0.5) + 0.2 * (patch - 0.5),
      mix = (a: number, b: number, t: number) => a + (b - a) * t;
    out[0] =
      body * (2.2 + 0.7 * lot(own + 3, row + 90)) + 0.7 * fine + 0.35 * grit + 0.5 * patch * body;
    [
      [160, 86, 54],
      [100, 58, 48],
      [72, 52, 48],
    ].forEach((c, i) => {
      out[i + 1] = mix(
        150 * m * [1, 0.94, 0.85][i],
        mix(mix(c[0], c[1], burnt) * k, 190, lime),
        body,
      );
    });
  });

/**
 * A ceiling as it was cast, never plastered: the print of sheets of 1.2 by 2.4 m, the milk of the
 * cement that ran out between them, bubbles, clouds, and a few places where one sees the stones.
 */
export const poured = (n: number) =>
  sheets(n, [2.4, 2.4], 0.0022, (u, v, out) => {
    const row = Math.floor(u * 2),
      x = Math.min((u * 2) % 1, 1 - ((u * 2) % 1)) * 1.2,
      y = Math.min((v + row * 0.5) % 1, 1 - ((v + row * 0.5) % 1)) * 2.4,
      wander = 0.004 * (noise(u, v, 60) - 0.5),
      own = lot(row + 20, 5),
      cloud = noise(u, v, 3) * 0.45 + noise(u, v, 9) * 0.32 + noise(u, v, 27) * 0.23,
      fine = noise(u, v, 130),
      grit = noise(u, v, 240),
      fin = 1 - step(Math.min(x, y) + wander, 0.003, 0.009),
      milk = 1 - step(Math.min(x, y) + wander * 6, 0.01, 0.07),
      bubble = step(noise(u + 0.3, v, 170), 0.86, 0.95),
      nest = step(noise(u + 0.2, v, 5), 0.86, 0.94) * step(noise(u, v, 100), 0.45, 0.62),
      damp = step(noise(u, v + 0.6, 4), 0.55, 0.85),
      crack =
        1 - step(Math.abs(noise(u, v + 0.2, 6) - 0.5 + 0.03 * (noise(u, v, 40) - 0.5)), 0, 0.0016),
      k =
        (0.8 + 0.1 * (own - 0.5) + 0.46 * (cloud - 0.5) + 0.13 * (fine - 0.5) + 0.1 * milk) *
        (1 - 0.22 * nest) *
        (1 - 0.14 * damp) *
        (1 - 0.15 * bubble) *
        (1 - 0.25 * crack) *
        (1 + 0.1 * fin);
    out[0] =
      0.5 * cloud + 0.2 * fine + 0.12 * grit + 1.6 * fin - 0.7 * nest - 0.35 * bubble - 0.4 * crack;
    out[1] = 226 * k;
    out[2] = 236 * k;
    out[3] = 240 * k;
  });

/** Steel tread plate for the floor of a factory: 1.2 m square, held by a screw in every corner. */
export const tread = (n: number) =>
  sheets(n, [1.2, 1.2], 0.0016, (u, v, out) => {
    const CELL = 26,
      [i, j] = [Math.floor(u * CELL), Math.floor(v * CELL)],
      size = 1200 / CELL,
      // Millimetres from the middle of the cell, turned along the lug that lies in it.
      [a, b] = [(u * CELL - i - 0.5) * size, (v * CELL - j - 0.5) * size],
      s = (i + j) % 2 ? 1 : -1,
      [p, q] = [(a + s * b) * 0.7071, (b - s * a) * 0.7071],
      lug = step(5.4 * (1 - (p / 20) ** 2) - Math.abs(q), 0, 2.4),
      [mx, my] = [Math.min(u, 1 - u) * 1200, Math.min(v, 1 - v) * 1200],
      edge = Math.min(mx, my),
      joint = step(edge, 1.2, 3.2),
      rim = step(edge, 11, 13),
      d = Math.hypot(mx - 27, my - 27),
      near = step(d, 21, 24),
      screw = 1 - step(d, 9.5, 11),
      slot =
        screw *
        (1 -
          step(
            Math.min(Math.abs(mx - 27 + (my - 27) * 0.4), Math.abs(my - 27 - (mx - 27) * 0.4)),
            1,
            2,
          )) *
        (d < 6 ? 1 : 0),
      up = lug * rim * near,
      grime = noise(u, v, 4) * 0.5 + noise(u, v, 13) * 0.3 + noise(u, v, 37) * 0.2,
      fine = noise(u, v, 180),
      scratch =
        step(noise(u * 0.2 + v * 0.05, v + u * 0.3, 160), 0.86, 0.97) *
        step(noise(u, v, 7), 0.5, 0.7),
      rust = 0.45 * step(noise(u + 0.4, v, 9), 0.72, 0.92) * (1 - 0.8 * up),
      k =
        (0.62 +
          0.5 * (grime - 0.5) +
          0.12 * (fine - 0.5) +
          0.42 * up +
          0.25 * screw +
          0.18 * scratch) *
        (0.25 + 0.75 * joint) *
        (1 - 0.5 * slot);
    out[0] = up * 1.15 + joint * 1.1 + screw * 0.9 - slot * 0.8 + 0.05 * fine;
    out[1] = Math.min(255, (150 + 12 * rust) * k);
    out[2] = Math.min(255, (152 - 22 * rust) * k);
    out[3] = Math.min(255, (156 - 52 * rust) * k);
  });
