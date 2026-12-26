import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// What the gallery is built of: hand-trowelled plaster, soft edges, and signs that are
// written on the wall by the shadow of a cut-out plate.

const canvas2d = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};

/**
 * Hangs where a picture will come later: a surface that starts without any gets a new shader once its
 * picture is there, and everything waits for that.
 */
export const BLANK = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.colorSpace = THREE.SRGBColorSpace;
BLANK.needsUpdate = true;

/** What `noise` has already worked out, for each seed. */
const grids: { period: number; across: number; at: Float64Array | null }[] = [];
/** Smooth noise that repeats every `period` cells (`across` of them along x), so its texture has no seams. */
export function noise(x: number, y: number, period: number, seed: number, across = period) {
  // Every point of the grid is asked for again and again: small grids are remembered.
  let kept = grids[seed];
  if (!kept || kept.period !== period || kept.across !== across) {
    const small = across * period <= 40000 && Number.isInteger(across) && Number.isInteger(period);
    kept = { period, across, at: small ? new Float64Array(across * period).fill(-1) : null };
    grids[seed] = kept;
  }
  const grid = kept.at;
  const at = (i: number, j: number) => {
    const p = (i + across) % across,
      q = (j + period) % period,
      k = grid && p >= 0 && q >= 0 ? q * across + p : -1;
    if (k >= 0 && grid![k] >= 0) return grid![k];
    const n = Math.sin(p * 127.1 + q * 311.7 + seed * 74.7) * 43758.5453,
      value = n - Math.floor(n);
    if (k >= 0) grid![k] = value;
    return value;
  };
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (
    (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
    (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  );
}

/** Plaster as a hand leaves it: broad cloudy tone, low waves, trowel sweeps and fine grain. */
export function plasterMaps(size: number) {
  const height = new Float32Array(size * size),
    [tone, t] = canvas2d(size, size),
    [bumps, b] = canvas2d(size, size),
    tint = t.createImageData(size, size),
    normal = b.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        broad = noise(u * 3, v * 3, 3, 1) * 0.6 + noise(u * 7, v * 7, 7, 2) * 0.4,
        sweep = noise(u * 5 + broad * 1.5, v * 22 + broad * 4, 1e6, 3),
        grain = noise(u * 90, v * 90, 90, 4),
        i = y * size + x;
      // The sweeps are not periodic: fade them out at the seam.
      const seam = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 9);
      height[i] = broad * 2.6 + (sweep - 0.5) * 0.5 * seam + grain * 0.05;
      const shade = 226 + broad * 29 + (sweep - 0.5) * 9 * seam;
      tint.data.set([shade, shade - 1.5 + broad, shade - 6 + broad * 5, 255], i * 4);
    }
  const n = new THREE.Vector3(),
    k = size / 512;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const h = (i: number, j: number) =>
        height[((j + size) % size) * size + ((i + size) % size)] * 5 * k;
      n.set(h(x - 1, y) - h(x + 1, y), h(x, y + 1) - h(x, y - 1), 1).normalize();
      normal.data.set([n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255], (y * size + x) * 4);
    }
  t.putImageData(tint, 0, 0);
  b.putImageData(normal, 0, 0);
  const map = new THREE.CanvasTexture(tone),
    normalMap = new THREE.CanvasTexture(bumps);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const one of [map, normalMap]) {
    one.wrapS = one.wrapT = THREE.RepeatWrapping;
    one.repeat.set(1 / 3.4, 1 / 3.4); // the walls carry their size in metres as uv
    one.anisotropy = 8;
  }
  return { map, normalMap };
}

/** An opening's outline: straight sides and generously rounded upper corners. */
export const RADIUS = 0.42;
type Hole = { at: number; w: number; h: number; r?: number };

/** A thick wall with its doorways cut out and every edge rounded. Faces +z, front at z = 0. */
export function wall(
  width: number,
  height: number,
  holes: Hole[],
  thickness = 0.34,
  round?: { x: number; y: number; r: number },
) {
  const s = new THREE.Shape().moveTo(0, -0.2);
  for (const { at, w, h, r: bend = RADIUS } of [...holes].sort((a, b) => a.at - b.at)) {
    const l = at - w / 2,
      r = at + w / 2;
    s.lineTo(l, -0.2)
      .lineTo(l, h - bend)
      .absarc(l + bend, h - bend, bend, Math.PI, Math.PI / 2, true)
      .lineTo(r - bend, h)
      .absarc(r - bend, h - bend, bend, Math.PI / 2, 0, true)
      .lineTo(r, -0.2);
  }
  s.lineTo(width, -0.2).lineTo(width, height).lineTo(0, height).closePath();
  if (round) s.holes.push(new THREE.Path().absarc(round.x, round.y, round.r, 0, Math.PI * 2, true));
  const bevel = 0.055,
    g = new THREE.ExtrudeGeometry(s, {
      depth: thickness - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 5,
      curveSegments: round ? 96 : holes.some((o) => o.r) ? 40 : 14,
    });
  g.translate(0, 0, bevel - thickness);
  return toCreasedNormals(g, 0.7);
}

/** A room without a hard corner: walls sweep round into each other and up into the ceiling. */
export function roomShell(width: number, depth: number, height: number) {
  const corner = 0.95,
    cove = 0.6,
    path: { x: number; z: number; nx: number; nz: number; d: number; c: number }[] = [];
  let d = 0;
  const add = (x: number, z: number, nx: number, nz: number, c: number) => {
    const last = path.at(-1);
    if (last) d += Math.hypot(x - last.x, z - last.z);
    path.push({ x, z, nx, nz, d, c });
  };
  const X = width / 2;
  for (let i = 0; i <= 10; i++) add(-X, (-(depth - corner) * i) / 10, 1, 0, 0);
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    add(
      -X + corner * (1 - Math.cos(a)),
      -(depth - corner) - corner * Math.sin(a),
      Math.cos(a),
      Math.sin(a),
      Math.sin(2 * a),
    );
  }
  for (let i = 0; i <= 10; i++) add(-X + corner + ((width - 2 * corner) * i) / 10, -depth, 0, 1, 0);
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    add(
      X - corner * (1 - Math.sin(a)),
      -depth + corner * (1 - Math.cos(a)),
      -Math.sin(a),
      Math.cos(a),
      Math.sin(2 * a),
    );
  }
  for (let i = 0; i <= 10; i++) add(X, -(depth - corner) * (1 - i / 10), -1, 0, 0);
  const rows: { y: number; off: number }[] = [0, 0.05, 0.14, 0.3, 0.6, 1, 1.6, 2.2, 2.8].map(
    (y) => ({ y, off: 0 }),
  );
  for (let i = 0; i <= 9; i++) {
    const a = (i / 9) * (Math.PI / 2);
    rows.push({ y: height - cove + cove * Math.sin(a), off: cove * (1 - Math.cos(a)) });
  }
  const at: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    index: number[] = [];
  for (const { y, off } of rows)
    for (const p of path) {
      // No plastered wall is perfectly flat.
      const wave = Math.sin(p.d * 1.7 + y * 1.1) * 0.008 + Math.sin(p.d * 0.6 - y * 2.3) * 0.008;
      at.push(p.x + p.nx * (off + wave), y, p.z + p.nz * (off + wave));
      uv.push(p.d, y + off);
      const floor = 0.52 + 0.48 * THREE.MathUtils.smoothstep(y, 0, 0.6),
        shade = floor * (1 - p.c * 0.1) * (1 - off * 0.3);
      color.push(shade, shade * 0.995, shade * 0.985);
    }
  const n = path.length;
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * Fills the hard inner corner between two walls with a hollow curve. Corner at the origin.
 * `from` and `to`: where the walls' own plaster picture stands at either end, so it runs on.
 * `sideFirst`: whether `from` is the hall's side wall rather than its end wall.
 */
export function fillet(height: number, r: number, from: number, to: number, sideFirst: boolean) {
  const g = new THREE.CylinderGeometry(r, r, height, 28, 1, true, 0, Math.PI / 2);
  g.translate(-r, height / 2, -r);
  const uv = g.attributes.uv,
    color = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    // Lit from down the hall, a curve would flare up between the two walls. Its own shade makes
    // the light pass evenly from the dimmer side wall to the brighter end wall.
    const t = sideFirst ? uv.getX(i) : 1 - uv.getX(i),
      a = (t * Math.PI) / 2,
      lit = 0.2 + 0.44 * Math.cos(a) + 0.9 * Math.sin(a),
      even = 0.64 + 0.46 * THREE.MathUtils.smoothstep(t, 0, 1);
    color.fill(even / lit, i * 3, i * 3 + 3);
    uv.setXY(i, from + (to - from) * uv.getX(i), uv.getY(i) * height);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

export const soft = (w: number, h: number, d: number, r = 0.03) =>
  new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** Letters as a stencil: the island inside an "o" or "a" is held by small bridges. */
function stencil(text: string) {
  const size = 150,
    font = `700 ${size}px 'Hanken Grotesk', sans-serif`,
    [, probe] = canvas2d(8, 8);
  probe.font = font;
  const h = 200,
    w = Math.ceil(probe.measureText(text).width) + 60,
    [c, x] = canvas2d(w, h);
  x.font = font;
  x.textBaseline = 'alphabetic';
  x.fillText(text, 30, 150);
  const alpha = x.getImageData(0, 0, w, h).data,
    seen = new Uint8Array(w * h),
    stack: number[] = [];
  const flood = (from: number) => {
    let left = w,
      right = 0;
    stack.push(from);
    seen[from] = 1;
    while (stack.length) {
      const i = stack.pop()!,
        px = i % w,
        py = (i / w) | 0;
      left = Math.min(left, px);
      right = Math.max(right, px);
      for (const j of [
        px > 0 ? i - 1 : -1,
        px < w - 1 ? i + 1 : -1,
        py > 0 ? i - w : -1,
        py < h - 1 ? i + w : -1,
      ])
        if (j >= 0 && !seen[j] && alpha[j * 4 + 3] < 128) {
          seen[j] = 1;
          stack.push(j);
        }
    }
    return (left + right) / 2;
  };
  flood(0);
  const bridges: number[] = [];
  for (let i = 0; i < w * h; i++) if (!seen[i] && alpha[i * 4 + 3] < 128) bridges.push(flood(i));
  for (const at of bridges) x.clearRect(at - 4.5, 0, 9, h);
  return c;
}

/** Light of one small lamp on the wall under it; the same for every sign. */
const VIEW = { w: 4.6, h: 2.1, px: 260 };
function lampPool(lampY: number) {
  const w = Math.round(VIEW.w * VIEW.px),
    h = Math.round(VIEW.h * VIEW.px),
    [c, x] = canvas2d(w / 2, h / 2),
    image = x.createImageData(w / 2, h / 2),
    out = 0.62;
  for (let j = 0; j < h / 2; j++)
    for (let i = 0; i < w / 2; i++) {
      const dx = (i / (w / 2) - 0.5) * VIEW.w,
        dy = (j / (h / 2)) * VIEW.h - lampY,
        r2 = dx * dx * 0.55 + (dy - 0.35) ** 2 * 0.6 + out * out,
        cone = THREE.MathUtils.smoothstep(dy + 0.16 - Math.abs(dx) * 0.16, 0, 0.42),
        // A bulb is never an even light: faint rings around its centre.
        ring = 1 + 0.035 * Math.sin(Math.sqrt(r2) * 19),
        // Gone before the edge of the picture, or the wall would show a rectangle of light.
        rim =
          THREE.MathUtils.smoothstep(VIEW.w / 2 - Math.abs(dx), 0, 1.3) *
          THREE.MathUtils.smoothstep(VIEW.h - (j / (h / 2)) * VIEW.h, 0, 1),
        v = Math.min(1, (out / r2 ** 1.5) * 0.42 * ring) * cone * rim;
      image.data.set([255, 255, 255, v * 255], (j * (w / 2) + i) * 4);
    }
  x.putImageData(image, 0, 0);
  return c;
}

export type Sign = { group: THREE.Group; light: THREE.MeshBasicMaterial };
/**
 * Signs over the doorways. A matt black aluminium plate with the name cut out of it stands off the
 * wall; a lamp above shines down through it, and what one reads on the wall is its shadow.
 */
export function signMaker(doorTop: number, doorWidth: number, glow: THREE.Texture, round = RADIUS) {
  // Metres above the doorway.
  const plateY = doorTop + 1.02,
    lampY = plateY + 0.5,
    top = lampY + 0.14,
    pool = lampPool(top - lampY),
    [brushed, bx] = canvas2d(256, 128);
  bx.fillStyle = '#c9cbcb';
  bx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 700; i++) {
    const s = 175 + ((i * 47) % 70);
    bx.fillStyle = `rgba(${s},${s},${s + 2},.28)`;
    bx.fillRect((i * 97) % 256, (i * 31) % 128, 40 + ((i * 13) % 150), 1);
  }
  const alu = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.82, metalness: 0.15 }),
    bulb = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });

  /** The name of a room, or a drawing (white is cut out) in its place. */
  return (text: string, emblem?: string): Sign => {
    const group = new THREE.Group(),
      letters = emblem ? canvas2d(1100, 453)[0] : stencil(text),
      ratio = letters.width / letters.height,
      depth = emblem ? 0.52 : 0.42,
      plateW = emblem ? 1.5 : Math.min(2.7, depth * ratio * 1.12 + 0.12);
    const put = (
      geometry: THREE.BufferGeometry,
      m: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const one = new THREE.Mesh(geometry, m);
      one.position.set(x, y, z);
      group.add(one);
      return one;
    };

    // The plate itself, holes and all.
    const pw = 1024,
      ph = Math.round((pw * depth) / plateW),
      [face, f] = canvas2d(pw, ph);
    const punch = () => {
      f.globalCompositeOperation = 'source-over';
      f.clearRect(0, 0, pw, ph);
      f.drawImage(brushed, 0, 0, pw, ph);
      f.globalCompositeOperation = 'destination-out';
      f.drawImage(letters, pw * 0.03, ph * 0.02, pw * 0.94, ph * 0.94);
      if (!emblem) return;
      // Thin bars hold the parts that would otherwise fall out of the plate.
      f.globalCompositeOperation = 'destination-over';
      f.fillStyle = '#c9cbcb';
      for (const y of [0.4, 0.64]) f.fillRect(0, ph * y, pw, ph * 0.012);
    };
    punch();
    const cut = new THREE.CanvasTexture(face);
    cut.colorSpace = THREE.SRGBColorSpace;
    cut.anisotropy = 8;
    const sheet = new THREE.MeshStandardMaterial({
      map: cut,
      color: 0x1c1c1c,
      alphaTest: 0.5,
      roughness: 0.82,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const plate = new THREE.Group();
    plate.position.set(0, plateY, 0.004);
    plate.rotation.x = -0.12;
    group.add(plate);
    for (const y of [0, 0.007]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(plateW, depth), sheet);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, y, depth / 2);
      plate.add(m);
    }
    const lip = new THREE.Mesh(soft(plateW + 0.02, 0.05, 0.016, 0.007), alu);
    lip.position.set(0, 0.004, depth);
    plate.add(lip);
    // Fixed to the wall by a rail with a screw at either end, never quite in the same position.
    put(soft(plateW + 0.02, 0.1, 0.022, 0.008), alu, 0, plateY + 0.03, 0.009);
    for (const side of [-1, 1]) {
      const screw = put(
        new THREE.CylinderGeometry(0.014, 0.016, 0.012, 14),
        alu,
        side * (plateW / 2 - 0.07),
        plateY + 0.045,
        0.028,
      );
      screw.rotation.set(Math.PI / 2, side * 0.7, 0);
    }
    // The lamp on its arm.
    put(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 24), alu, 0, lampY + 0.1, 0.012).rotation.x =
      Math.PI / 2;
    const bend = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, lampY + 0.1, 0),
      new THREE.Vector3(0, lampY + 0.13, 0.2),
      new THREE.Vector3(0, lampY + 0.12, 0.36),
      new THREE.Vector3(0, lampY + 0.05, 0.42),
    ]);
    put(new THREE.TubeGeometry(bend, 20, 0.011, 8), alu, 0, 0, 0);
    const head = new THREE.Group();
    head.position.set(0, lampY, 0.43);
    head.rotation.x = 0.28;
    group.add(head);
    const shade = new THREE.LatheGeometry(
      [
        [0.012, 0.075],
        [0.04, 0.07],
        [0.055, 0.05],
        [0.07, -0.05],
        [0.066, -0.05],
        [0.05, 0.045],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      28,
    );
    const metal = alu.clone();
    metal.side = THREE.DoubleSide;
    head.add(new THREE.Mesh(shade, metal));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 24), bulb);
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.035;
    head.add(lens);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffdfae,
        opacity: 0.4,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.scale.setScalar(0.5);
    halo.position.set(0, lampY - 0.05, 0.45);
    group.add(halo);

    // What arrives on the wall. Rays spread, so the shadow widens and softens on its way down.
    const w = Math.round(VIEW.w * VIEW.px),
      h = Math.round(VIEW.h * VIEW.px),
      px = VIEW.px,
      row = (y: number) => (top - y) * px,
      y0 = row(plateY - 0.09),
      y1 = row(doorTop + 0.3),
      wide = (t: number) => (1.06 + t * 0.2) * plateW * px,
      [wallLight, l] = canvas2d(w, h);
    const paint = () => {
      const [thrown, t] = canvas2d(w, h);
      for (let y = Math.floor(y0); y < y1; y++) {
        const v = (y - y0) / (y1 - y0),
          span = wide(v) * 0.94;
        t.drawImage(
          letters,
          0,
          Math.max(0, v) * (letters.height - 1),
          letters.width,
          1,
          w / 2 - span / 2,
          y,
          span,
          1.4,
        );
      }
      const [dark, s] = canvas2d(w, h);
      s.shadowColor = '#000';
      s.shadowOffsetX = w * 2;
      s.shadowBlur = 16;
      s.beginPath();
      s.moveTo(w / 2 - wide(0) / 2 - w * 2, y0 - 8);
      s.lineTo(w / 2 + wide(0) / 2 - w * 2, y0 - 8);
      s.lineTo(w / 2 + wide(1) / 2 - w * 2, y1 + 4);
      s.lineTo(w / 2 - wide(1) / 2 - w * 2, y1 + 4);
      s.fill();
      // Right behind the plate no light gets through at all: it sits tight against the wall.
      s.shadowBlur = 3;
      s.fillRect(w / 2 - (plateW * px) / 2 - w * 2, row(plateY + 0.07), plateW * px, 0.17 * px);
      s.globalCompositeOperation = 'destination-out';
      s.shadowBlur = 3.5;
      s.drawImage(thrown, -w * 2, 0);
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, w, h);
      l.drawImage(pool, 0, 0, w, h);
      l.globalCompositeOperation = 'destination-out';
      l.globalAlpha = 0.93;
      l.drawImage(dark, 0, 0);
      l.globalAlpha = 1;
      l.fillRect(w / 2 - (plateW * px) / 2, row(plateY + 0.07), plateW * px, 0.13 * px);
      // Nothing to shine on where the doorway is open.
      const sill = row(doorTop),
        dw = doorWidth * px + 20,
        r = round * px;
      l.beginPath();
      l.moveTo(w / 2 - dw / 2, h);
      l.lineTo(w / 2 - dw / 2, sill + r);
      l.arcTo(w / 2 - dw / 2, sill - 10, w / 2, sill - 10, r);
      l.arcTo(w / 2 + dw / 2, sill - 10, w / 2 + dw / 2, h, r);
      l.lineTo(w / 2 + dw / 2, h);
      l.fill();
    };
    paint();
    const map = new THREE.CanvasTexture(wallLight);
    map.anisotropy = 8;
    const light = new THREE.MeshBasicMaterial({
      map,
      color: 0xffe6c2,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    put(new THREE.PlaneGeometry(VIEW.w, VIEW.h), light, 0, top - VIEW.h / 2, 0.006);
    if (emblem) {
      const drawing = new Image();
      drawing.onload = () => {
        const x = letters.getContext('2d')!;
        x.drawImage(drawing, 60, 48, 980, 357);
        const image = x.getImageData(0, 0, letters.width, letters.height);
        for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = image.data[i];
        x.putImageData(image, 0, 0);
        punch();
        paint();
        cut.needsUpdate = map.needsUpdate = true;
      };
      drawing.src = emblem;
    }
    return { group, light };
  };
}
