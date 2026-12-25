import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { finished, Kit, WOOD_X, type Finish } from './cameras';
import { pot as turnedPot } from './instruments';
import { BACK, HALF, HIGH, metres, NOISE, outward, picture } from './member-plan';
import { wob } from './wear';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// What makes the Member Room a flat late in the evening: a television nobody watches, a rail with
// shirts, books up to the ceiling, and two lamps like mushrooms, all against plain walls.

const WHITE: Finish = [0xcfc8bc, 0.55, 0],
  DARK: Finish = [0x15120f, 0.5, 0],
  STEEL: Finish = [0xa9a49a, 0.3, 0.9],
  TEAK: Finish = [0x8a5a36, 0.5, 0, WOOD_X];
/** A print of our own: a dancer in the wind, cut from one sheet of red paper. */
const print = (coarse: boolean) => {
  const w = coarse ? 384 : 768;
  return picture(w, w * 1.4, (x) => {
    x.scale(w / 100, w / 100);
    x.fillStyle = '#e6dac4';
    x.fillRect(0, 0, 100, 140);
    x.fillStyle = '#b2432a';
    const cut = (path: string) => x.fill(new Path2D(path));
    // Head, a body bent like a reed, one arm thrown up, one long leg, and leaves blown past.
    cut('M58 31a7.5 8 0 1 0 .1 0z');
    cut(
      'M48 47C57 42 66 48 65 58C64 66 58 70 58 77C70 80 79 92 77 108C76 113 70 113 69 108C69 98 61 92 51 92C44 100 36 107 22 109C16 109 16 103 21 101C33 97 40 87 42 76C43 68 38 62 40 54C41 50 44 48 48 47z',
    );
    cut('M44 51C34 48 27 39 25 28C25 24 30 23 31 27C34 36 40 42 50 45z');
    cut('M63 50C72 52 80 49 86 42C89 40 92 43 89 46C82 56 72 60 62 58z');
    for (const [a, b, t, k] of [
      [16, 52, 0.6, 1],
      [80, 30, -0.7, 0.9],
      [84, 74, 0.3, 0.7],
      [17, 80, -0.4, 0.75],
    ]) {
      x.save();
      x.translate(a, b);
      x.rotate(t);
      x.scale(k, k);
      cut('M0 -9C5 -4 5 4 0 9C-5 4 -5 -4 0 -9z');
      x.restore();
    }
    x.fillStyle = '#3a2a20';
    x.textAlign = 'center';
    x.font = '600 7.5px Georgia, serif';
    x.letterSpacing = '2px';
    x.fillText('WINDS SPACE', 51, 18);
    x.font = '3.6px Georgia, serif';
    x.letterSpacing = '1px';
    x.fillText('SPACE & TIME AS THE MEDIUM', 50.5, 127);
  });
};

/** A shirt laid flat and filled a little: `flat` seen from the front, 0.56 m from sleeve to sleeve. */
function shirt(coarse: boolean) {
  const half: [number, number][] = [
      [0.062, 0.3],
      [0.1, 0.295],
      [0.185, 0.262],
      [0.29, 0.14],
      [0.218, 0.085],
      [0.18, 0.125],
      [0.183, -0.1],
      [0.19, -0.36],
    ],
    inside = (x: number, y: number) => {
      const ax = Math.abs(x);
      let hit = false;
      const ring: [number, number][] = [[0, 0.255], [0.035, 0.263], ...half, [0, -0.36]];
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i],
          [xj, yj] = ring[j];
        if (yi > y !== yj > y && ax < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    },
    s = new THREE.Shape();
  s.moveTo(-0.19, -0.36);
  for (const [x, y] of [...half].reverse()) s.lineTo(x, y);
  // (From the hem up the right side, round the neck, and down the left.)
  s.quadraticCurveTo(0.045, 0.255, 0, 0.253);
  s.quadraticCurveTo(-0.045, 0.255, -0.062, 0.3);
  for (const [x, y] of half) s.lineTo(-x, y);
  // Cut into small squares, so it can be puffed out and creased.
  const step = 0.0125 * (coarse ? 2 : 1.4),
    front: number[] = [],
    grid = new Map<string, number>(),
    index: number[] = [],
    edge = s.getPoints(10),
    away = (x: number, y: number) => {
      let d = 1;
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i],
          b = edge[i + 1],
          dx = b.x - a.x,
          dy = b.y - a.y,
          t = THREE.MathUtils.clamp(
            ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1),
            0,
            1,
          );
        d = Math.min(d, Math.hypot(x - a.x - dx * t, y - a.y - dy * t));
      }
      return d;
    },
    snap = (x: number, y: number) => {
      let best = new THREE.Vector2(x, y),
        d = 1;
      for (let i = 0; i < edge.length - 1; i++) {
        const a = edge[i],
          b = edge[i + 1],
          dx = b.x - a.x,
          dy = b.y - a.y,
          t = THREE.MathUtils.clamp(
            ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1),
            0,
            1,
          ),
          q = new THREE.Vector2(a.x + dx * t, a.y + dy * t),
          e = q.distanceTo(new THREE.Vector2(x, y));
        if (e < d) [d, best] = [e, q];
      }
      return best;
    },
    filled = (i: number, j: number) => inside((i + 0.5) * step, (j + 0.5) * step),
    vertex = (i: number, j: number) => {
      const key = i + ',' + j,
        known = grid.get(key);
      if (known !== undefined) return known;
      let [x, y] = [i * step, j * step];
      const rim = !(filled(i, j) && filled(i - 1, j) && filled(i, j - 1) && filled(i - 1, j - 1));
      if (rim) ({ x, y } = snap(x, y));
      const d = rim ? 0 : away(x, y),
        full = Math.min(1, d / 0.075),
        drape =
          0.008 *
            Math.sin(x * 34 + 2 * wob(x * 3, y * 4)) *
            THREE.MathUtils.smoothstep(0.1 - y, 0, 0.4) +
          0.006 * wob(x * 17 + y * 9, y * 13);
      front.push(x, y, Math.sqrt(1 - (1 - full) ** 2) * (0.042 + drape));
      grid.set(key, front.length / 3 - 1);
      return front.length / 3 - 1;
    };
  for (let j = -30; j < 26; j++)
    for (let i = -25; i < 25; i++)
      if (filled(i, j)) {
        const [a, b, c, d] = [
          vertex(i, j),
          vertex(i + 1, j),
          vertex(i + 1, j + 1),
          vertex(i, j + 1),
        ];
        index.push(a, b, c, a, c, d);
      }
  const one = new THREE.BufferGeometry();
  one.setAttribute('position', new THREE.Float32BufferAttribute(front, 3));
  one.setIndex(index);
  const back = one.clone().scale(1, 1, -0.7),
    order = back.index!;
  for (let i = 0; i < order.count; i += 3) {
    const a = order.getX(i);
    order.setX(i, order.getX(i + 1));
    order.setX(i + 1, a);
  }
  const all = mergeVertices(mergeGeometries([one, back])!, 1e-4);
  all.computeVertexNormals();
  return all;
}

export function loft(plaster: THREE.Material, air: { value: number }, coarse: boolean) {
  const group = new THREE.Group(),
    kit = new Kit(coarse ? 24 : 44),
    roll = dice(405),
    add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      one.receiveShadow = true;
      group.add(one);
      return one;
    };

  // ---- the wall at the back, quite plain
  add(metres(new THREE.PlaneGeometry(HALF * 2, HIGH)), plaster, 0, HIGH / 2, BACK);

  // ---- the television on its white bench, showing hills under a moon
  const TV = { x: -1.55, z: BACK + 0.62, y: 0.5, w: 1.2, h: 0.68 };
  kit.box(WHITE, 1.34, 0.06, 0.4, TV.x, TV.y - 0.06, TV.z, 0.004);
  for (const side of [-1, 1]) {
    kit.box(WHITE, 0.06, TV.y - 0.06, 0.4, TV.x + side * 0.64, 0, TV.z, 0.004);
    kit.box(DARK, 0.03, 0.012, 0.24, TV.x + side * 0.4, TV.y, TV.z, 0.003);
    kit.box(DARK, 0.02, 0.06, 0.02, TV.x + side * 0.4, TV.y, TV.z, 0.003);
  }
  kit.box(DARK, TV.w + 0.024, TV.h + 0.026, 0.035, TV.x, TV.y + 0.05, TV.z, 0.006);
  const film = new THREE.ShaderMaterial({
    uniforms: { air },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float air; varying vec2 vUv; ${NOISE}
      void main(){
        vec2 p = vUv * vec2(1.76, 1.);
        vec3 c = mix(vec3(.16, .26, .36), vec3(.03, .07, .14), vUv.y);
        float moon = length(p - vec2(1.22, .72));
        c += vec3(.75, .86, .95) * smoothstep(.085, .078, moon) + vec3(.2, .3, .38) * exp(-moon * 5.);
        c += vec3(.25, .33, .4) * smoothstep(.45, .8, rough(p * vec2(2., 5.) + air * vec2(.03, 0.))) * .3 * vUv.y;
        for (int i = 0; i < 4; i++) {
          float f = float(i), top = .52 - f * .12 + (cloud(vec2(p.x * (1.4 + f * .5) + air * .012 * (1. + f) + f * 9., f)) - .5) * .3;
          c = mix(c, mix(vec3(.15, .24, .31), vec3(.008, .018, .028), f / 3.), smoothstep(top + .004, top, vUv.y));
        }
        gl_FragColor = vec4(c * 1.25, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  add(new THREE.PlaneGeometry(TV.w, TV.h), film, TV.x, TV.y + 0.063 + TV.h / 2, TV.z + 0.0185);

  // ---- light that falls on a wall or a floor, painted on
  const wash = (w: number, h: number, colour: number, power: number) =>
    new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { tint: { value: new THREE.Color(colour).multiplyScalar(power) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform vec3 tint; varying vec2 vUv; void main(){ float r = length(vUv - .5) * 2.; gl_FragColor = vec4(tint * pow(max(0., 1. - r), 2.2), 1.); }`,
      }),
    );
  const spill = wash(2.4, 1.7, 0x5f8fb8, 0.16);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(TV.x, 0.0125, TV.z + 0.95);
  group.add(spill);

  // ---- books
  const spines = [
      0x2a2724, 0x3a2a22, 0x6d3a26, 0xb7a888, 0x4a4e3d, 0x20242b, 0x8d7a5c, 0x57231d, 0xc9bda5,
      0x1b1a19,
    ],
    paper: Finish = [0xcfc3ab, 0.95, 0],
    row = (x0: number, x1: number, y: number, z: number, deep: number, high: number) => {
      let x = x0;
      while (x < x1 - 0.02) {
        const w = 0.014 + roll() * 0.03,
          h = high * (0.68 + roll() * 0.3);
        if (x + w > x1) break;
        kit.add(
          new THREE.BoxGeometry(w - 0.0015, h, deep * (0.75 + roll() * 0.2)),
          [spines[Math.floor(roll() * spines.length)], 0.7, 0],
          x + w / 2,
          y + h / 2,
          z,
        );
        x += w;
      }
    },
    pile = (x: number, y: number, z: number, n: number, k = 1) => {
      let up = y;
      for (let i = 0; i < n; i++) {
        const h = 0.018 + roll() * 0.02,
          [w, d] = [(0.2 + roll() * 0.05) * k, (0.15 + roll() * 0.03) * k],
          turn = (roll() - 0.5) * 0.3,
          lay = (f: Finish, a: number, b: number, c: number, at: number) =>
            kit.add(new THREE.BoxGeometry(a, b, c).rotateY(turn), f, x, at + b / 2, z);
        const skin: Finish = [spines[Math.floor(roll() * spines.length)], 0.65, 0];
        lay(skin, w, 0.003, d, up);
        lay(paper, w - 0.006, h - 0.006, d - 0.008, up + 0.003);
        lay(skin, w, 0.003, d, up + h - 0.003);
        up += h;
      }
      return up;
    };
  pile(TV.x - 0.3, 0, TV.z, 4, 1.15);
  row(TV.x + 0.05, TV.x + 0.42, 0, TV.z - 0.05, 0.2, 0.28);

  // ---- white shelves up the corner, a desk under them
  const SHELF = { x0: 1.62, x1: HALF - 0.02, deep: 0.3, top: 2.82 },
    column = (SHELF.x1 - SHELF.x0) / 3,
    z = BACK + SHELF.deep / 2,
    levels = [0.06, 0.5, 0.94, 1.4, 1.87, 2.34];
  for (let i = 0; i <= 3; i++) {
    const from = i < 2 ? 0 : 1.38;
    kit.box(
      WHITE,
      0.026,
      SHELF.top - from,
      SHELF.deep,
      SHELF.x0 + i * column + (i ? 0 : 0.013) - (i === 3 ? 0.013 : 0),
      from,
      z,
      0.002,
    );
  }
  kit.box(
    WHITE,
    SHELF.x1 - SHELF.x0,
    0.026,
    SHELF.deep,
    (SHELF.x0 + SHELF.x1) / 2,
    SHELF.top,
    z,
    0.002,
  );
  levels.forEach((y, k) => {
    for (let i = 0; i < 3; i++) {
      if (i && k < 3) continue;
      const a = SHELF.x0 + i * column + 0.02,
        b = a + column - 0.04;
      kit.box(WHITE, column, 0.022, SHELF.deep, (a + b) / 2, y - 0.022, z, 0.002);
      const kind = (i * 5 + k * 3) % 7;
      if (kind === 2) {
        // A row that ends in a pile.
        row(a, a + column * 0.5, y, z, 0.2, 0.3);
        pile(b - 0.12, y, z, 3, 0.85);
      } else if (kind === 4) {
        pile(a + 0.13, y, z, 5, 0.95);
        pot(
          kit,
          [0x4b3a2e, 0.6, 0],
          [
            [0, 0],
            [0.045, 0],
            [0.075, 0.06],
            [0.05, 0.15],
            [0.014, 0.22],
            [0.018, 0.25],
            [0, 0.25],
          ],
          b - 0.1,
          y,
          z,
        );
      } else row(a, b - roll() * 0.12, y, z, 0.2, 0.36);
    }
  });
  const DESK = { x: 2.72, y: 0.74 };
  kit.box(TEAK, 1.1, 0.035, 0.52, DESK.x, DESK.y - 0.035, BACK + 0.27, 0.004);
  kit.box(TEAK, 0.42, DESK.y - 0.035, 0.48, HALF - 0.25, 0, BACK + 0.26, 0.004);
  for (let i = 0; i < 3; i++)
    kit.box(
      [0x7c4f2e, 0.5, 0, WOOD_X],
      0.4,
      0.2,
      0.012,
      HALF - 0.25,
      0.04 + i * 0.22,
      BACK + 0.503,
      0.003,
    );
  for (const [a, b] of [
    [2.2, 0.05],
    [2.2, 0.49],
  ])
    kit.box(TEAK, 0.035, DESK.y - 0.035, 0.035, a, 0, BACK + b, 0.003);
  pile(DESK.x + 0.36, DESK.y, BACK + 0.28, 3);

  // ---- lamps like mushrooms: a blue one on the desk, an orange one beside the sofa
  const cap = (r: number) =>
      [
        [r * 0.3, 0],
        [r * 0.86, r * 0.02],
        [r, r * 0.2],
        [r * 0.97, r * 0.42],
        [r * 0.72, r * 0.68],
        [r * 0.34, r * 0.78],
        [0, r * 0.79],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
    smooth = (points: THREE.Vector2[]) =>
      new THREE.LatheGeometry(
        new THREE.SplineCurve(points).getPoints(coarse ? 18 : 30),
        coarse ? 36 : 64,
      ),
    glass = (colour: number, glow: number, power: number) => {
      const m = new THREE.MeshStandardMaterial({
        color: colour,
        emissive: glow,
        emissiveIntensity: power,
        roughness: 0.35,
      });
      // Brighter in the middle, where the bulb is behind it.
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .45 + .75 * pow(abs(dot(normalize(vViewPosition), normal)), 1.6);',
        );
      };
      return m;
    };
  const LAMP = { x: -1.62, z: -2.42, y: 0.52 },
    orange = glass(0xc23a14, 0xff3a10, 0.85),
    blue = glass(0x1c3f94, 0x1f52d8, 0.35);
  pot(
    kit,
    DARK,
    [
      [0, 0],
      [0.15, 0],
      [0.155, 0.01],
      [0.155, LAMP.y - 0.03],
      [0, LAMP.y - 0.03],
    ],
    LAMP.x,
    0,
    LAMP.z,
  );
  pot(
    kit,
    WHITE,
    [
      [0, 0],
      [0.27, 0],
      [0.28, 0.006],
      [0.28, 0.022],
      [0.272, 0.03],
      [0, 0.03],
    ],
    LAMP.x,
    LAMP.y - 0.03,
    LAMP.z,
  );
  const lantern = (m: THREE.Material, r: number, x: number, y: number, at: number) => {
    add(smooth(cap(r)), m, x, y + r * 0.62, at);
    add(
      new THREE.LatheGeometry(
        [
          [r * 0.4, 0],
          [r * 0.42, r * 0.04],
          [r * 0.34, r * 0.3],
          [r * 0.36, r * 0.66],
        ].map(([a, b]) => new THREE.Vector2(a, b)),
        coarse ? 32 : 48,
      ),
      m,
      x,
      y,
      at,
    );
    // The opening on top, through which one sees the light itself.
    add(
      new THREE.CircleGeometry(r * 0.24, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc48a).multiplyScalar(2.6) }),
      x,
      y + r * 0.62 + r * 0.797,
      at,
    );
  };
  lantern(orange, 0.22, LAMP.x, LAMP.y, LAMP.z);
  lantern(blue, 0.125, DESK.x - 0.22, DESK.y, BACK + 0.3);
  const behind = wash(1.5, 1.15, 0xff9a52, 0.75);
  behind.position.set(DESK.x - 0.2, DESK.y + 0.3, BACK + 0.012);
  const pool = wash(1.5, 1.5, 0xff6a2c, 0.22);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(LAMP.x, 0.0126, LAMP.z);
  group.add(behind, pool);

  // ---- the rail with shirts of the house, shoes underneath
  const RAIL = { x: 0.55, z: BACK + 0.72, w: 1.3, y: 1.62 };
  for (const side of [-1, 1]) {
    kit.add(
      new THREE.CylinderGeometry(0.012, 0.012, RAIL.y, 12),
      STEEL,
      RAIL.x + (side * RAIL.w) / 2,
      RAIL.y / 2 + 0.05,
      RAIL.z,
    );
    kit.box(STEEL, 0.022, 0.022, 0.46, RAIL.x + (side * RAIL.w) / 2, 0.05, RAIL.z, 0.004);
    for (const d of [-0.2, 0.2])
      kit.add(
        new THREE.CylinderGeometry(0.025, 0.025, 0.018, 16).rotateZ(Math.PI / 2),
        DARK,
        RAIL.x + (side * RAIL.w) / 2,
        0.026,
        RAIL.z + d,
      );
  }
  for (const [y, w] of [
    [RAIL.y + 0.05, RAIL.w + 0.1],
    [0.08, RAIL.w],
  ])
    kit.add(
      new THREE.CylinderGeometry(0.012, 0.012, w, 12).rotateZ(Math.PI / 2),
      STEEL,
      RAIL.x,
      y,
      RAIL.z,
    );
  kit.box(WHITE, RAIL.w - 0.03, 0.016, 0.34, RAIL.x, 0.092, RAIL.z, 0.003);
  const colours = [
      0x2b211c, 0x1a1a1b, 0x5a3420, 0xa77b4e, 0x15171b, 0x2f3329, 0xb9ab91, 0x1c1b1a, 0x6f2b17,
      0x8d4322,
    ],
    cloth = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }),
    clothes = new THREE.InstancedMesh(shirt(coarse), cloth, colours.length),
    o = new THREE.Object3D(),
    c = new THREE.Color();
  colours.forEach((colour, i) => {
    const x = RAIL.x + ((i + 0.5) / colours.length - 0.5) * (RAIL.w - 0.12),
      k = 1.35 + roll() * 0.12;
    o.position.set(x, RAIL.y - 0.06 - 0.3 * k, RAIL.z);
    o.rotation.set((roll() - 0.5) * 0.04, Math.PI / 2 - 0.62 + (roll() - 0.5) * 0.2, 0);
    o.scale.set(k, k * (1 + roll() * 0.14), k * 0.5);
    o.updateMatrix();
    clothes.setMatrixAt(i, o.matrix);
    clothes.setColorAt(i, c.setHex(colour));
    kit.add(
      new THREE.TorusGeometry(0.022, 0.0018, 6, 18, Math.PI * 1.3).rotateY(o.rotation.y),
      STEEL,
      x,
      RAIL.y + 0.045,
      RAIL.z,
    );
    kit.add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.085, 6), STEEL, x, RAIL.y - 0.015, RAIL.z);
  });
  clothes.castShadow = clothes.receiveShadow = true;
  group.add(clothes);
  for (let i = 0; i < 8; i++) {
    const g = new THREE.SphereGeometry(1, 18, 12),
      p = g.attributes.position,
      pair = Math.floor(i / 2);
    for (let q = 0; q < p.count; q++) {
      const [a, b, d] = [p.getX(q), Math.max(-0.35, p.getY(q)), p.getZ(q)],
        // High at the heel, low at the toes.
        rise = 0.055 + 0.045 * THREE.MathUtils.smoothstep(-d, -0.35, 0.55);
      p.setXYZ(q, a * 0.044, (b + 0.35) * rise, d * 0.135);
    }
    g.computeVertexNormals();
    const at = [RAIL.x - 0.45 + pair * 0.29 + (i % 2) * 0.105, 0.112, RAIL.z + 0.02] as const,
      turn = (roll() - 0.5) * 0.25;
    kit.add(g.rotateY(turn), [[0x2a1b13, 0x8e7f69, 0x17171a, 0x5d3a22][pair], 0.6, 0], ...at);
    kit.add(
      new THREE.CylinderGeometry(1, 1, 1, 20).scale(0.046, 0.014, 0.138).rotateY(turn),
      [pair % 2 ? 0xc4b9a4 : 0x1b1613, 0.7, 0],
      at[0],
      at[1] + 0.002,
      at[2],
    );
  }

  // ---- on the walls: our print over the table with gifts, a small one by the shelves
  const framed = (
    map: THREE.Texture,
    w: number,
    h: number,
    x: number,
    y: number,
    at: number,
    turn: number,
  ) => {
    const g = new THREE.Group(),
      wood = new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.4 }),
      sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ map, roughness: 0.75 }),
      ),
      bar = (a: number, b: number, px: number, py: number) => {
        const one = new THREE.Mesh(new THREE.BoxGeometry(a, b, 0.028), wood);
        one.position.set(px, py, 0.014);
        g.add(one);
      };
    sheet.position.z = 0.012;
    g.add(sheet);
    for (const side of [-1, 1]) {
      bar(0.018, h + 0.036, side * (w / 2 + 0.009), 0);
      bar(w, 0.018, 0, side * (h / 2 + 0.009));
    }
    g.position.set(x, y, at);
    g.rotation.y = turn;
    group.add(g);
  };
  framed(print(coarse), 0.8, 1.12, HALF - 0.004, 1.98, -3.2, -Math.PI / 2);
  const moon = picture(256, 330, (x) => {
    x.fillStyle = '#d8ccb6';
    x.fillRect(0, 0, 256, 330);
    x.fillStyle = '#1d1a19';
    x.fillRect(34, 40, 188, 250);
    x.fillStyle = '#d9cfbd';
    x.beginPath();
    x.arc(128, 130, 40, 0, 7);
    x.fill();
    x.fillStyle = '#1d1a19';
    x.beginPath();
    x.arc(143, 122, 36, 0, 7);
    x.fill();
    x.fillStyle = '#8d8272';
    x.beginPath();
    x.moveTo(34, 250);
    x.bezierCurveTo(90, 200, 130, 262, 222, 214);
    x.lineTo(222, 290);
    x.lineTo(34, 290);
    x.fill();
  });
  framed(moon, 0.36, 0.46, HALF - 0.004, 1.86, -2.25, -Math.PI / 2);

  // ---- a plain dome under the ceiling, switched off
  pot(
    kit,
    [0xb9ad9c, 0.35, 0],
    [
      [0.25, 0],
      [0.27, -0.012],
      [0.26, -0.05],
      [0.18, -0.1],
      [0.07, -0.122],
      [0, -0.124],
    ],
    0.1,
    HIGH,
    -5.5,
  );
  // A skirting all around.
  for (const side of [-1, 1])
    kit.box(WHITE, 0.016, 0.09, -BACK - 0.4, side * (HALF - 0.008), 0, BACK / 2 - 0.2, 0.002);
  kit.box(WHITE, HALF * 2, 0.09, 0.016, 0, 0, BACK + 0.008, 0.002);

  const goods = new THREE.Mesh(mergeGeometries(kit.parts)!, finished());
  goods.castShadow = goods.receiveShadow = true;
  group.add(goods);
  return {
    group,
    lamps: {
      orange: new THREE.Vector3(LAMP.x + 0.02, LAMP.y + 0.62, LAMP.z - 0.12),
      desk: new THREE.Vector3(DESK.x - 0.35, DESK.y + 0.62, BACK + 0.85),
    },
    shiny: [
      [goods.material as THREE.MeshStandardMaterial, 0.25],
      [orange, 0.4],
      [blue, 0.5],
    ] as [THREE.MeshStandardMaterial, number][],
  };
}
