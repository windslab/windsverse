import * as THREE from 'three';

// Shelves and the books on them, for the library and for the secret door that leads into it.
// Every board goes into one geometry and every book into one set of instances.

/** The same shelves for every guest. */
export const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

type P = [number, number, number];

/** Collects boards of any six-sided shape; the grain follows their longest side. */
export class Joinery {
  private at: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  constructor(private random: () => number) {}

  /** Corners: 0-3 around the bottom, 4-7 above them, counter-clockwise seen from above. */
  solid(p: P[], shade = 1) {
    const tone = shade * (0.78 + this.random() * 0.3),
      shift = this.random() * 5,
      v = p.map((q) => new THREE.Vector3(...q)),
      n = new THREE.Vector3(),
      a = new THREE.Vector3(),
      b = new THREE.Vector3();
    const sides = [v[0].distanceTo(v[1]), v[0].distanceTo(v[4]), v[1].distanceTo(v[2])],
      along = sides.indexOf(Math.max(...sides));
    // For every face, which of the board's three directions its own two sides follow.
    for (const [i, j, k, l, across, up] of [
      [0, 1, 5, 4, 0, 1],
      [1, 2, 6, 5, 2, 1],
      [2, 3, 7, 6, 0, 1],
      [3, 0, 4, 7, 2, 1],
      [4, 5, 6, 7, 0, 2],
      [3, 2, 1, 0, 0, 2],
    ]) {
      a.subVectors(v[j], v[i]);
      b.subVectors(v[l], v[i]);
      n.crossVectors(a, b).normalize();
      const w = a.length(),
        h = b.length(),
        turned = up === along || (across !== along && up !== along && h > w),
        place = (x: number, y: number) =>
          turned ? [y + shift, x + shift] : [x + shift, y + shift];
      const uv = [place(0, 0), place(w, 0), place(w, h), place(0, h)];
      for (const m of [0, 1, 2, 0, 2, 3]) {
        const q = v[[i, j, k, l][m]];
        this.at.push(q.x, q.y, q.z);
        this.normal.push(n.x, n.y, n.z);
        this.uv.push(...uv[m]);
        this.color.push(tone, tone, tone);
      }
    }
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, shade = 1) {
    const l = x - w / 2,
      r = x + w / 2,
      f = z + d / 2,
      b = z - d / 2;
    this.solid(
      [
        [l, y, f],
        [r, y, f],
        [r, y, b],
        [l, y, b],
        [l, y + h, f],
        [r, y + h, f],
        [r, y + h, b],
        [l, y + h, b],
      ],
      shade,
    );
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    return g;
  }
}

const LEATHER = [
  0x6b2320, 0x7f3324, 0x4a1a1c, 0x274332, 0x35553f, 0x1f3040, 0x34495e, 0x9a7638, 0x7a5230,
  0x4a3323, 0xb7a27c, 0x8f7d5c, 0x25211e, 0x5d4a2f, 0x3f4a3a, 0x7a4a3a,
];

/** One book, one unit wide, high and deep: its rounded back at z = 0, no back or underside. */
function bookShape() {
  const at: number[] = [],
    normal: number[] = [],
    skin: number[] = [],
    ribs = 4;
  const put = (p: number[], n: number[], s: number[]) => {
    at.push(...p);
    normal.push(...n);
    skin.push(...s);
  };
  const quad = (p: number[][], n: number[][], s: number[][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) put(p[i], n[i], s[i]);
  };
  const round = (u: number) => -0.07 * (2 * u - 1) ** 2,
    lean = (u: number) => new THREE.Vector3((2 * u - 1) * 0.8, 0, 1).normalize().toArray();
  // skin: across and up the spine, and whether it is paper (1), a cover (0.5) or the spine (0).
  for (let i = 0; i < ribs; i++) {
    const u = i / ribs,
      v = (i + 1) / ribs;
    quad(
      [
        [u - 0.5, 0, round(u)],
        [v - 0.5, 0, round(v)],
        [v - 0.5, 1, round(v)],
        [u - 0.5, 1, round(u)],
      ],
      [lean(u), lean(v), lean(v), lean(u)],
      [
        [u, 0, 0],
        [v, 0, 0],
        [v, 1, 0],
        [u, 1, 0],
      ],
    );
  }
  for (const x of [-0.5, 0.5]) {
    const n = [Math.sign(x), 0, 0],
      p = [
        [x, 0, -0.07],
        [x, 0, -1],
        [x, 1, -1],
        [x, 1, -0.07],
      ],
      s = [
        [0, 0, 0.5],
        [0, 0, 0.5],
        [0, 1, 0.5],
        [0, 1, 0.5],
      ];
    if (x < 0) {
      p.reverse();
      s.reverse();
    }
    quad(p, [n, n, n, n], s);
  }
  const up = [0, 1, 0];
  quad(
    [
      [-0.5, 0.985, -0.05],
      [0.5, 0.985, -0.05],
      [0.5, 0.985, -1],
      [-0.5, 0.985, -1],
    ],
    [up, up, up, up],
    [
      [0, 1, 1],
      [0, 1, 1],
      [0, 1, 1],
      [0, 1, 1],
    ],
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 3));
  return g;
}

const CELLS = 8;
/** Gilding for the backs of the books: bands, frames and titles too small to read. */
function gilding() {
  const c = document.createElement('canvas'),
    w = 64,
    h = 256;
  c.width = w * CELLS;
  c.height = h;
  const x = c.getContext('2d')!,
    random = dice(77);
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, h);
  x.fillStyle = x.strokeStyle = '#fff';
  for (let i = 0; i < CELLS; i++) {
    const l = i * w,
      band = (y: number, t = 4) => x.fillRect(l, y, w, t);
    if (i === 6) continue;
    for (const y of i % 2 ? [18, 28, 222, 232] : [22, 74, 80, 196, 202, 234]) band(y, 3);
    if (i % 3 === 0) {
      x.lineWidth = 3;
      x.strokeRect(l + 10, 92, w - 20, 92);
    }
    // A title, set along the spine.
    const lines = 1 + (i % 2);
    for (let k = 0; k < lines; k++)
      for (let y = 100; y < 172; y += 9 + random() * 5)
        x.fillRect(l + w / 2 - (lines === 1 ? 7 : 15) + k * 18, y, 12, 4 + random() * 4);
    if (i % 4 === 2) {
      x.beginPath();
      x.arc(l + w / 2, 50, 9, 0, Math.PI * 2);
      x.fill();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 8;
  return map;
}

export function bookSkin() {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.66, dithering: true }),
    gilt = gilding();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.gilt = { value: gilt };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 skin; attribute float cell; varying vec3 vSkin; varying float vCell;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = skin; vCell = cell;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D gilt; varying vec3 vSkin; varying float vCell;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float paper = step(.75, vSkin.z), spine = step(vSkin.z, .25);
        float gold = texture2D(gilt, vec2((floor(vCell + .5) + clamp(vSkin.x, .03, .97)) / ${CELLS}., vSkin.y)).r * spine;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .43, .17), gold * .8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .58, .43), paper);
        // The board above keeps the light off the top of a book, its neighbours off the edges.
        diffuseColor.rgb *= mix(1., .5, smoothstep(.5, 1.1, vSkin.y)) * mix(1., .55, spine * pow(abs(vSkin.x * 2. - 1.), 4.));`,
      );
  };
  material.userData.gilt = gilt;
  return material;
}

/** Books put on shelves one by one. `stout`: fewer and thicker ones, for a phone. */
export class Books {
  private matrices: THREE.Matrix4[] = [];
  private colors: number[] = [];
  private cells: number[] = [];
  constructor(
    private random: () => number,
    private stout: boolean,
  ) {}

  get count() {
    return this.matrices.length;
  }

  private put(m: THREE.Matrix4) {
    const color = new THREE.Color(LEATHER[Math.floor(this.random() * LEATHER.length)]);
    color.multiplyScalar(0.75 + this.random() * 0.5);
    this.matrices.push(m);
    this.colors.push(color.r, color.g, color.b);
    this.cells.push(Math.floor(this.random() * CELLS));
  }

  /**
   * Fills a shelf. `left`: where its left end stands, seen from the front; `way`: along it;
   * `out`: towards the reader. Both of length one.
   */
  row(left: THREE.Vector3, way: THREE.Vector3, out: THREE.Vector3, long: number, high: number) {
    const random = this.random,
      up = new THREE.Vector3(0, 1, 0),
      turn = new THREE.Matrix4(),
      size = new THREE.Vector3();
    let s = 0.012,
      // Books of a set stand together and share their height.
      run = 0,
      tall = 0,
      color = -1;
    while (s < long - 0.02) {
      const dicey = random();
      if (dicey < 0.045 && long - s > 0.2) {
        // Two or three lying on their side.
        const wide = Math.min(long - s - 0.01, 0.19 + random() * 0.05);
        let y = 0;
        for (let i = 0; i < 2 + random() * 2; i++) {
          const thick = 0.03 + random() * 0.025;
          turn.makeBasis(up.clone().negate(), way, out);
          turn.scale(size.set(thick, wide * (1 - i * 0.06), 0.16));
          turn.setPosition(
            left
              .clone()
              .addScaledVector(way, s)
              .addScaledVector(out, -0.01 - random() * 0.02)
              .setY(left.y + y + thick / 2),
          );
          this.put(turn.clone());
          y += thick;
        }
        s += wide + 0.012;
        continue;
      }
      if (dicey < 0.085) s += 0.03 + random() * 0.07;
      const thick = (this.stout ? 0.036 : 0.022) + random() ** 1.6 * 0.036;
      if (s + thick > long) break;
      if (run-- <= 0) {
        run = random() < 0.3 ? 2 + Math.floor(random() * 5) : 0;
        tall = high * (0.66 + random() * 0.27);
        color = -1;
      }
      turn.makeBasis(way, up, out);
      turn.scale(size.set(thick * 0.97, tall, 0.14 + random() * 0.045));
      turn.setPosition(
        left
          .clone()
          .addScaledVector(way, s + thick / 2)
          .addScaledVector(out, -0.006 - random() * 0.022),
      );
      this.put(turn.clone());
      const last = this.colors.length - 3;
      if (color >= 0) {
        for (let k = 0; k < 3; k++) this.colors[last + k] = this.colors[color + k];
        this.cells[this.cells.length - 1] = this.cells[color / 3];
      } else if (run > 0) color = last;
      s += thick + 0.0008;
    }
  }

  /**
   * `count` books from `from` on, within `room` metres; the last may lean against the others.
   * Gives back where they end.
   */
  some(
    left: THREE.Vector3,
    way: THREE.Vector3,
    out: THREE.Vector3,
    from: number,
    count: number,
    room: number,
    high: number,
    lean: boolean,
  ) {
    const random = this.random,
      up = new THREE.Vector3(0, 1, 0),
      thick = Array.from({ length: count }, () => 0.026 + random() ** 1.5 * 0.036),
      sum = thick.reduce((a, b) => a + b, 0),
      fit = Math.min(1, room / sum);
    let s = from;
    thick.forEach((full, i) => {
      const t = full * fit,
        tall = high * (0.62 + random() * 0.3),
        a = lean && i === count - 1 && i ? 0.2 + random() * 0.12 : 0,
        x = s + (a ? tall * Math.sin(a) : 0) + t / 2,
        m = new THREE.Matrix4().makeBasis(
          way.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)),
          up.clone().multiplyScalar(Math.cos(a)).addScaledVector(way, -Math.sin(a)),
          out,
        );
      m.scale(new THREE.Vector3(t * 0.97, tall, 0.14 + random() * 0.05));
      m.setPosition(
        left
          .clone()
          .addScaledVector(way, x)
          .addScaledVector(out, -0.004 - random() * 0.03)
          .addScaledVector(up, (t / 2) * Math.sin(a)),
      );
      this.put(m);
      s = x + t / 2 + 0.0008;
    });
    return s;
  }

  build(skin: THREE.Material) {
    const g = bookShape();
    g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(this.cells), 1));
    const m = new THREE.InstancedMesh(g, skin, this.matrices.length);
    this.matrices.forEach((one, i) => m.setMatrixAt(i, one));
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.colors), 3);
    m.computeBoundingSphere();
    return m;
  }
}

const LEAF = { w: 2.32, h: 2.64, d: 0.36 };
/**
 * The way into the library: a bookcase that turns about its own middle. It looks the same from
 * either side, so that half a turn shuts it again. Its axis stands at the origin.
 */
export function secretDoor(wood: THREE.Material, skin: THREE.Material, stout: boolean) {
  const group = new THREE.Group(),
    random = dice(4711),
    boards = new Joinery(random),
    books = new Books(random, stout),
    { w, h, d } = LEAF,
    foot = 0.03,
    plinth = 0.13,
    rows = 7,
    step = (h - foot - plinth - 0.05) / rows,
    columns = 3,
    wide = (w - 0.05) / columns,
    out = new THREE.Vector3(0, 0, 1),
    way = new THREE.Vector3(1, 0, 0);
  boards.box(0, foot, 0, w - 0.04, h - foot, 0.02, 0.4);
  boards.box(0, foot, 0, w, plinth, d);
  boards.box(0, h - 0.05, 0, w, 0.05, d);
  for (let i = 0; i <= columns; i++)
    boards.box(
      -w / 2 + 0.025 + i * wide,
      foot + plinth,
      0,
      0.05,
      h - foot - plinth - 0.05,
      d - 0.004,
    );
  for (let j = 0; j < rows; j++) {
    const y = foot + plinth + j * step;
    if (j) boards.box(0, y - 0.024, 0, w - 0.06, 0.024, d - 0.03);
    for (let i = 0; i < columns; i++)
      books.row(
        new THREE.Vector3(-w / 2 + 0.052 + i * wide, y, d / 2 - 0.035),
        way,
        out,
        wide - 0.054,
        step - 0.03,
      );
  }
  const front = books.build(skin),
    back = new THREE.InstancedMesh(front.geometry, skin, front.count);
  back.instanceMatrix = front.instanceMatrix;
  back.instanceColor = front.instanceColor;
  back.rotation.y = Math.PI;
  back.computeBoundingSphere();
  const frame = new THREE.Mesh(boards.build(), wood);
  frame.castShadow = frame.receiveShadow = true;
  front.receiveShadow = back.receiveShadow = true;
  group.add(frame, front, back);
  return group;
}

/** The part of the bookcase that stays where it is: posts, a head and a cornice. Front at z = 0. */
export function caseFrame(w: number, h: number, thick: number, wood: THREE.Material) {
  const boards = new Joinery(dice(9)),
    post = 0.17,
    proud = 0.07,
    deep = thick + proud * 2,
    z = -thick / 2;
  for (const side of [-1, 1]) {
    boards.box(side * (w / 2 + post / 2 - 0.02), 0, z, post, h, deep);
    boards.box(side * (w / 2 + post / 2 - 0.02), 0, z, post + 0.04, 0.17, deep + 0.04);
    for (const x of [-0.035, 0, 0.035])
      boards.box(side * (w / 2 + post / 2 - 0.02) + x, 0.24, z, 0.014, h - 0.36, deep + 0.012, 0.7);
  }
  boards.box(0, h - 0.03, z, w + post * 2, 0.12, deep + 0.012);
  boards.box(0, h + 0.09, z, w + post * 2 + 0.06, 0.035, deep + 0.07);
  boards.box(0, h + 0.125, z, w + post * 2 + 0.13, 0.04, deep + 0.14);
  const m = new THREE.Mesh(boards.build(), wood);
  m.castShadow = m.receiveShadow = true;
  return m;
}
