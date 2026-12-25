import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finished, Kit, WOOD_X, WOOD_Y, type Finish } from './cameras';
import { pot as turnedPot } from './instruments';
import { clothes } from './member-clothes';
import { figure, sprout } from './member-figures';
import { workshop } from './member-props';
import { backlit, watching } from './member-signs';
import { BACK, HALF, HIGH, metres, outward, picture } from './member-plan';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// What makes the Member Room a flat late in the evening: a television nobody watches, a rail with
// clothes, shelves full of figures, and a round lamp under the ceiling.

const WHITE: Finish = [0xcfc8bc, 0.55, 0],
  DARK: Finish = [0x15120f, 0.5, 0],
  STEEL: Finish = [0xa9a49a, 0.3, 0.9],
  IRON: Finish = [0x1b1a19, 0.45, 0.55],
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

export function loft(
  /** Old brick. */
  plaster: THREE.Material,
  air: { value: number },
  coarse: boolean,
) {
  const group = new THREE.Group(),
    kit = new Kit(coarse ? 24 : 44),
    // The figures are small and many: coarser rounds do for them.
    small = new Kit(coarse ? 12 : 20),
    add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      one.receiveShadow = true;
      group.add(one);
      return one;
    };

  // ---- the wall at the back, quite plain
  add(metres(new THREE.PlaneGeometry(HALF * 2, HIGH)), plaster, 0, HIGH / 2, BACK);

  // ---- the television on the wall, showing the recordings of every room, over a long low cabinet
  const TV = { x: -1.62, z: BACK + 0.062, y: 1.0, w: 1.94, h: 1.09 },
    BENCH = { w: 2.1, y: 0.2, h: 0.3, d: 0.38 };
  kit.box(DARK, 0.7, 0.5, 0.03, TV.x, TV.y + 0.3, BACK + 0.015, 0.002);
  kit.box(DARK, TV.w + 0.022, TV.h + 0.026, 0.03, TV.x, TV.y - 0.013, TV.z - 0.016, 0.005);
  kit.box(
    [0x4a4641, 0.3, 0.8],
    TV.w + 0.024,
    0.004,
    0.032,
    TV.x,
    TV.y - 0.018,
    TV.z - 0.016,
    0.001,
  );
  // Its cables go up the wall in a pipe, and a small box beside it records everything.
  {
    const w = workshop(kit);
    w.pipe(
      IRON,
      [
        [TV.x + 0.5, TV.y + TV.h - 0.1, BACK + 0.02],
        [TV.x + 0.5, HIGH, BACK + 0.02],
      ],
      0.011,
    );
    for (const x of [-1, 1])
      for (const y of [0.08, 0.98])
        w.box(IRON, 0.05, 0.03, 0.03, TV.x + x * (TV.w / 2 + 0.012), TV.y + y, BACK + 0.022, 0.003);
    w.box([0x3c6b3a, 0.3, 0], 0.012, 0.004, 0.004, TV.x + TV.w / 2 - 0.06, TV.y - 0.012, TV.z, 0);
  }
  // It hangs on the wall too: a teak body, and doors of narrow slats.
  kit.box(
    TEAK,
    BENCH.w,
    0.026,
    BENCH.d,
    TV.x,
    BENCH.y + BENCH.h - 0.026,
    BACK + BENCH.d / 2,
    0.004,
  );
  kit.box(TEAK, BENCH.w, 0.026, BENCH.d, TV.x, BENCH.y, BACK + BENCH.d / 2, 0.004);
  kit.box(
    DARK,
    BENCH.w - 0.05,
    BENCH.h - 0.04,
    BENCH.d - 0.03,
    TV.x,
    BENCH.y + 0.02,
    BACK + BENCH.d / 2 - 0.012,
    0,
  );
  for (const side of [-1, 1])
    kit.box(
      TEAK,
      0.026,
      BENCH.h,
      BENCH.d,
      TV.x + side * (BENCH.w / 2 - 0.013),
      BENCH.y,
      BACK + BENCH.d / 2,
      0.004,
    );
  for (let i = 0, n = coarse ? 44 : 66; i < n; i++)
    kit.box(
      [0x8a5a36, 0.55, 0, WOOD_Y],
      ((BENCH.w - 0.06) / n) * 0.62,
      BENCH.h - 0.056,
      0.012,
      TV.x + ((i + 0.5) / n - 0.5) * (BENCH.w - 0.06),
      BENCH.y + 0.028,
      BACK + BENCH.d - 0.008,
      0,
    );
  // A sound bar, a game console with its controller, and a plant.
  {
    const y = BENCH.y + BENCH.h,
      at = BACK + 0.2;
    kit.box([0x24211f, 0.85, 0, 6], 0.92, 0.062, 0.085, TV.x - 0.12, y + 0.004, at, 0.02);
    kit.box([0xd8d2c6, 0.35, 0], 0.27, 0.05, 0.2, TV.x + 0.62, y, at - 0.02, 0.012);
    kit.box(DARK, 0.272, 0.006, 0.2, TV.x + 0.62, y + 0.022, at - 0.019, 0);
    for (const side of [-1, 1]) {
      kit.box(
        [0xd8d2c6, 0.4, 0],
        0.035,
        0.022,
        0.062,
        TV.x + 0.42 + side * 0.042,
        y,
        at + 0.07,
        0.01,
      );
      kit.add(
        new THREE.CylinderGeometry(0.007, 0.006, 0.012, 14),
        DARK,
        TV.x + 0.42 + side * 0.024,
        y + 0.03,
        at + 0.074,
      );
    }
    kit.box([0xd8d2c6, 0.4, 0], 0.09, 0.022, 0.036, TV.x + 0.42, y, at + 0.06, 0.01);
    sprout(small, TV.x - 0.86, y, at, 1.7);
  }
  const monitor = watching(air, coarse);
  const pane = add(new THREE.PlaneGeometry(TV.w, TV.h), monitor.film, TV.x, TV.y + TV.h / 2, TV.z);
  pane.name = 'cctv';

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
  const spill = wash(3.2, 2.2, 0x5f8fb8, 0.15);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(TV.x, 0.0125, TV.z + 1.25);
  const halo = wash(3.5, 2.5, 0x6f9fc8, 0.2);
  halo.position.set(TV.x, TV.y + TV.h / 2, BACK + 0.012);
  group.add(spill, halo);

  // ---- white shelves up the corner with panels of teak at the back, a lamp under every board, and
  // the figures we collect; a desk under them
  const SHELF = { x0: 1.62, x1: HALF - 0.02, deep: 0.3, top: 2.82 },
    column = (SHELF.x1 - SHELF.x0) / 3,
    z = BACK + SHELF.deep / 2,
    levels = [0.06, 0.5, 0.94, 1.4, 1.87, 2.34],
    lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a4).multiplyScalar(2) }),
    strips: THREE.BufferGeometry[] = [];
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
      0.004,
    );
  }
  kit.box(
    WHITE,
    SHELF.x1 - SHELF.x0 + 0.02,
    0.03,
    SHELF.deep + 0.014,
    (SHELF.x0 + SHELF.x1) / 2,
    SHELF.top,
    z + 0.007,
    0.005,
  );
  // What stands where: figure, place across (-1 to 1), size.
  const cast: [number, number, number][][] = [
    [[8, 0, 1.55]],
    [[0, 0, 1.5]],
    [
      [1, -0.52, 1.05],
      [5, 0.48, 1.15],
    ],
    [[3, 0, 1.4]],
    [
      [4, -0.46, 1.4],
      [9, 0.46, 1],
    ],
    [[6, 0, 1.5]],
    [
      [2, -0.42, 1.4],
      [1, 0.52, 0.85],
    ],
    [[7, 0, 1.4]],
    [
      [0, -0.48, 1.1],
      [5, 0.42, 1.3],
    ],
    [[9, 0, 1.3]],
    [
      [8, -0.44, 1.3],
      [6, 0.46, 1.1],
    ],
    [
      [4, 0.42, 1.35],
      [3, -0.44, 1],
    ],
  ];
  let place = 0;
  levels.forEach((y, k) => {
    for (let i = 0; i < 3; i++) {
      if (i && k < 3) continue;
      const a = SHELF.x0 + i * column + 0.02,
        b = a + column - 0.04,
        middle = (a + b) / 2,
        up = (levels[k + 1] ?? SHELF.top + 0.022) - 0.022;
      kit.box(WHITE, column - 0.004, 0.022, SHELF.deep, middle, y - 0.022, z, 0.004);
      kit.box(
        [0x7a5233, 0.55, 0, WOOD_X],
        column - 0.02,
        up - y,
        0.008,
        middle,
        y,
        BACK + 0.006,
        0,
      );
      kit.box(STEEL, column - 0.09, 0.008, 0.014, middle, up - 0.008, z + 0.1, 0);
      strips.push(
        new THREE.BoxGeometry(column - 0.1, 0.003, 0.009).translate(middle, up - 0.0095, z + 0.1),
      );
      const glow = wash(column * 1.02, (up - y) * 1.5, 0xffb872, 0.42);
      glow.position.set(middle, up - 0.07, BACK + 0.013);
      group.add(glow);
      const stage = cast[place++ % cast.length];
      for (const [who, across, size] of stage)
        figure(
          small,
          who,
          middle + across * (column / 2 - 0.07),
          y,
          z + 0.02,
          size,
          -0.3 - across * 0.12,
        );
      if (stage.length === 1 && place % 2) sprout(small, b - 0.05, y, z - 0.04, 0.95);
    }
  });
  add(mergeGeometries(strips)!, lit);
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
  sprout(small, DESK.x + 0.38, DESK.y, BACK + 0.26, 1.5);

  // ---- a lamp like a mushroom on the desk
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
  const blue = glass(0x1c3f94, 0x1f52d8, 0.35);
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
  lantern(blue, 0.125, DESK.x - 0.22, DESK.y, BACK + 0.3);
  const behind = wash(1.5, 1.15, 0xff9a52, 0.75);
  behind.position.set(DESK.x - 0.2, DESK.y + 0.3, BACK + 0.012);
  group.add(behind);

  // ---- the rail with the clothes of the house: black pipe screwed together, boards for the shoes
  const RAIL = { x: 0.51, z: BACK + 0.62, w: 1.92, y: 1.66 };
  {
    const r = 0.0165,
      tube = (long: number, x: number, y: number, z: number, along: 'x' | 'y' | 'z') => {
        const turned = (g: THREE.BufferGeometry) =>
          along === 'x' ? g.rotateZ(Math.PI / 2) : along === 'z' ? g.rotateX(Math.PI / 2) : g;
        kit.add(turned(new THREE.CylinderGeometry(r, r, long, 18)), IRON, x, y, z);
        for (const s of [-1, 1]) {
          const at = s * (long / 2 - 0.022),
            [dx, dy, dz] = along === 'x' ? [at, 0, 0] : along === 'y' ? [0, at, 0] : [0, 0, at];
          kit.add(
            turned(new THREE.CylinderGeometry(r * 1.38, r * 1.38, 0.036, 18)),
            IRON,
            x + dx,
            y + dy,
            z + dz,
          );
        }
      };
    for (const s of [-1, 1]) {
      const x = RAIL.x + (s * RAIL.w) / 2;
      tube(RAIL.y - 0.15, x, RAIL.y / 2 + 0.1, RAIL.z, 'y');
      tube(0.44, x, 0.17, RAIL.z, 'z');
      for (const d of [-0.2, 0.2]) {
        tube(0.14, x, 0.09, RAIL.z + d, 'y');
        kit.add(new THREE.CylinderGeometry(0.042, 0.045, 0.012, 24), IRON, x, 0.02, RAIL.z + d);
      }
      for (const [y, d] of [
        [RAIL.y + 0.025, 0],
        [0.17, 0],
        [0.17, 0.2],
        [0.17, -0.2],
      ])
        kit.add(new THREE.SphereGeometry(r * 1.5, 18, 12), IRON, x, y, RAIL.z + d);
    }
    tube(RAIL.w, RAIL.x, RAIL.y + 0.025, RAIL.z, 'x');
    for (const d of [-0.12, 0, 0.12])
      kit.box(TEAK, RAIL.w - 0.05, 0.022, 0.112, RAIL.x, 0.186, RAIL.z + d, 0.003);
  }
  // Over it, in light: the name of the studio that prints them.
  const name = backlit('WINDS LABORATORY', 1.94, coarse);
  name.group.position.set(RAIL.x - 0.02, 2.17, BACK + 0.002);
  group.add(name.group);
  const wardrobe = clothes(RAIL, coarse),
    HANGER: Finish = [0xa9794e, 0.45, 0, WOOD_X];
  group.add(wardrobe.mesh);
  // Wooden hangers: a bow under the shoulders, and the hook over the rail.
  for (const { x, z: at, turn } of wardrobe.hooks) {
    const bow = new THREE.CatmullRomCurve3(
      [
        [-0.2, -0.105],
        [-0.1, -0.05],
        [0, -0.028],
        [0.1, -0.05],
        [0.2, -0.105],
      ].map(([a, b]) => new THREE.Vector3(a, b, 0)),
    );
    kit.add(new THREE.TubeGeometry(bow, 16, 0.009, 8).rotateY(turn), HANGER, x, RAIL.y - 0.02, at);
    kit.add(
      new THREE.TorusGeometry(0.0195, 0.0018, 6, 18, Math.PI * 1.35).rotateY(turn),
      STEEL,
      x,
      RAIL.y + 0.026,
      RAIL.z,
    );
    kit.add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.08, 6), STEEL, x, RAIL.y - 0.012, at);
  }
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
    const at = [RAIL.x - 0.45 + pair * 0.29 + (i % 2) * 0.105, 0.209, RAIL.z + 0.02] as const,
      turn = 0.14 * Math.sin(i * 3.7);
    kit.add(g.rotateY(turn), [[0x2a1b13, 0x8e7f69, 0x17171a, 0x5d3a22][pair], 0.6, 0], ...at);
    kit.add(
      new THREE.CylinderGeometry(1, 1, 1, 20).scale(0.046, 0.014, 0.138).rotateY(turn),
      [pair % 2 ? 0xc4b9a4 : 0x1b1613, 0.7, 0],
      at[0],
      at[1] + 0.002,
      at[2],
    );
  }

  // ---- on the walls: our print between the mannequin and the desk, a small one beside it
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
  framed(print(coarse), 0.72, 1.008, HALF - 0.004, 1.72, -5.72, -Math.PI / 2);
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
  framed(moon, 0.36, 0.46, HALF - 0.004, 1.62, -6.52, -Math.PI / 2);

  // ---- the round lamp under the ceiling: opal glass in a ring of brass
  const DOME = { x: 0.1, z: -5.3 },
    opal = glass(0xf4ead8, 0xffdcae, 1.5);
  add(
    new THREE.LatheGeometry(
      outward([
        [0.262, -0.012],
        [0.256, -0.05],
        [0.225, -0.085],
        [0.16, -0.113],
        [0.08, -0.126],
        [0, -0.129],
      ]).map(([a, b]) => new THREE.Vector2(a, b)),
      coarse ? 40 : 72,
    ),
    opal,
    DOME.x,
    HIGH,
    DOME.z,
  );
  pot(
    kit,
    [0xa98548, 0.35, 0.85],
    [
      [0.262, 0],
      [0.28, 0],
      [0.282, -0.012],
      [0.276, -0.024],
      [0.258, -0.024],
    ],
    DOME.x,
    HIGH,
    DOME.z,
  );
  const above = wash(3.4, 3.4, 0xffb676, 0.26);
  above.rotation.x = Math.PI / 2;
  above.position.set(DOME.x, HIGH - 0.006, DOME.z);
  group.add(above);
  // A skirting all around.
  for (const side of [-1, 1])
    kit.box(IRON, 0.014, 0.08, -BACK - 0.4, side * (HALF - 0.007), 0, BACK / 2 - 0.2, 0.002);
  kit.box(IRON, HALF * 2, 0.08, 0.014, 0, 0, BACK + 0.007, 0.002);

  // ---- what a workshop leaves in sight: an air duct of folded steel along the back wall, and black
  // pipes with their clamps that run down beside the television
  {
    const w = workshop(kit),
      DUCT: Finish = [0x8f9190, 0.42, 0.75],
      r = 0.115,
      [y, z] = [HIGH - 0.142, BACK + 0.15],
      seams = coarse ? 22 : 34;
    kit.add(
      new THREE.CylinderGeometry(r, r, HALF * 2, coarse ? 24 : 40, 1, true).rotateZ(Math.PI / 2),
      DUCT,
      0,
      y,
      z,
    );
    for (let i = 0; i < seams; i++)
      kit.add(
        new THREE.TorusGeometry(r, 0.0035, 5, coarse ? 20 : 32).rotateY(Math.PI / 2).rotateZ(0.09),
        DUCT,
        ((i + 0.5) / seams - 0.5) * HALF * 2,
        y,
        z,
      );
    // Flanges where its lengths are bolted together, straps on threaded rods that carry it.
    for (const x of [-2.62, -1.05, 1.98]) {
      for (const s of [-1, 1])
        w.turned(
          DUCT,
          [
            [r, 0],
            [r + 0.026, 0],
            [r + 0.026, 0.006],
            [r, 0.006],
          ],
          x + s * 0.005 - 0.003,
          y,
          z,
          [1, 0, 0],
        );
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        for (const s of [-1, 1])
          w.bolt(
            x + s * 0.008,
            y + Math.cos(a) * (r + 0.014),
            z + Math.sin(a) * (r + 0.014),
            [s, 0, 0],
            0.0055,
          );
      }
    }
    for (const x of [-2.1, -0.4, 1.5, 2.75]) {
      w.turned(
        IRON,
        [
          [r + 0.004, 0],
          [r + 0.009, 0],
          [r + 0.009, 0.034],
          [r + 0.004, 0.034],
        ],
        x - 0.017,
        y,
        z,
        [1, 0, 0],
      );
      for (const s of [-1, 1]) {
        const at = z + s * (r + 0.022);
        w.box(IRON, 0.034, 0.004, 0.034, x, y - 0.002, at, 0);
        w.rod(STEEL, [x, y - 0.025, at], [x, HIGH, at], 0.004, 8);
        w.bolt(x, y - 0.002, at, [0, -1, 0], 0.007);
        w.bolt(x, y + 0.002, at, [0, 1, 0], 0.007);
      }
    }
    // The seam along it, with its rivets; a hatch to clean it; the lever of the valve inside.
    w.box(
      DUCT,
      HALF * 2,
      0.012,
      0.006,
      0,
      y - 0.05,
      z + Math.sqrt(r * r - 0.044 ** 2) + 0.001,
      0.001,
    );
    for (let i = 0; i < (coarse ? 30 : 60); i++)
      kit.add(
        new THREE.SphereGeometry(0.0032, 8, 5),
        STEEL,
        ((i + 0.5) / (coarse ? 30 : 60) - 0.5) * HALF * 2,
        y - 0.044,
        z + Math.sqrt(r * r - 0.044 ** 2) + 0.005,
      );
    {
      const x = -1.6,
        hatch = new THREE.CylinderGeometry(r + 0.005, r + 0.005, 0.24, 20, 1, false, -0.5, 1.15);
      w.add(
        hatch
          .rotateZ(Math.PI / 2)
          .rotateX(-0.35)
          .translate(x, y, z),
        [0x7b7d7c, 0.38, 0.75],
      );
      for (const s of [-1, 1]) {
        w.box(IRON, 0.012, 0.05, 0.012, x + s * 0.085, y - 0.02, z + r + 0.008, 0.003);
        w.bolt(x + s * 0.085, y + 0.005, z + r + 0.013, [0, 0, 1], 0.006);
      }
      w.turned(
        STEEL,
        [
          [0, 0],
          [0.026, 0],
          [0.026, 0.008],
          [0, 0.01],
        ],
        -0.72,
        y,
        z + r,
        [0, 0, 1],
      );
      w.box([0x8c241b, 0.4, 0.1], 0.016, 0.11, 0.007, -0.72, y - 0.09, z + r + 0.013, 0.003);
      w.turned(
        [0x8c241b, 0.4, 0.1],
        [
          [0, 0],
          [0.011, 0],
          [0.011, 0.02],
          [0, 0.022],
        ],
        -0.72,
        y - 0.082,
        z + r + 0.014,
        [0, 0, 1],
      );
    }
    // Two outlets: a neck, a square hood, and blades that send the air down and forward.
    for (const x of [-1.86, 0.53]) {
      const [W, D] = [0.46, 0.2];
      w.box(DUCT, W - 0.09, 0.07, D - 0.05, x, y - r - 0.03, z, 0.002);
      w.box(DUCT, W, 0.045, D, x, y - r - 0.072, z, 0.003);
      w.box([0x0d0d0d, 0.9, 0], W - 0.03, 0.002, D - 0.03, x, y - r - 0.0735, z, 0);
      for (let i = 0; i < 7; i++)
        w.add(
          new THREE.BoxGeometry(W - 0.03, 0.003, 0.026)
            .rotateX(0.7)
            .translate(x, y - r - 0.077, z + (i / 6 - 0.5) * (D - 0.045)),
          DUCT,
        );
      for (const sx of [-1, 0, 1])
        w.box(DUCT, 0.005, 0.02, D - 0.02, x + sx * (W / 2 - 0.012), y - r - 0.086, z, 0);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          w.bolt(
            x + sx * (W / 2 - 0.02),
            y - r - 0.027,
            z + sz * (D / 2 - 0.018),
            [0, 1, 0],
            0.005,
          );
    }
    // A thinner one leaves it for the wall on the right.
    w.turned(
      DUCT,
      [
        [0.085, 0],
        [0.075, 0.03],
        [0.07, 0.05],
        [0.07, 0.16],
      ],
      2.4,
      y,
      z + r - 0.03,
      [0, 0, 1],
    );
    const pipe = (points: number[][], thick: number) => {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]].map((p) => new THREE.Vector3(...p)),
          way = b.clone().sub(a),
          long = way.length(),
          turn = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            way.normalize(),
          ),
          middle = a.clone().add(b).multiplyScalar(0.5);
        kit.add(
          new THREE.CylinderGeometry(thick, thick, long, 14).applyQuaternion(turn),
          IRON,
          middle.x,
          middle.y,
          middle.z,
        );
        for (const end of [
          a.clone().addScaledVector(way, thick * 1.4),
          b.clone().addScaledVector(way, -thick * 1.4),
        ])
          kit.add(
            new THREE.CylinderGeometry(thick * 1.35, thick * 1.35, thick * 2, 16).applyQuaternion(
              turn,
            ),
            IRON,
            end.x,
            end.y,
            end.z,
          );
        kit.add(new THREE.SphereGeometry(thick * 1.3, 14, 10), IRON, b.x, b.y, b.z);
      }
    };
    const at = BACK + 0.035;
    pipe(
      [
        [-2.86, 0, at],
        [-2.86, 2.62, at],
        [HALF - 1.72, 2.62, at],
      ],
      0.017,
    );
    pipe(
      [
        [-2.94, 0, at],
        [-2.94, 2.72, at],
        [HALF - 1.72, 2.72, at],
      ],
      0.012,
    );
    for (const [x, h] of [
      [-2.9, 0.6],
      [-2.9, 1.7],
    ])
      kit.box(IRON, 0.16, 0.022, 0.012, x, h, at + 0.013, 0.002);
    for (const x of [-1.7, 0, 1.3]) kit.box(IRON, 0.022, 0.16, 0.012, x, 2.59, at + 0.013, 0.002);
    // The right-hand wall has one for its lamps, with a box for the switches.
    const side = HALF - 0.025;
    pipe(
      [
        [side, 1.16, -0.72],
        [side, 2.86, -0.72],
        [side, 2.86, BACK + 0.32],
      ],
      0.012,
    );
    kit.box(IRON, 0.05, 0.13, 0.09, side, 1.06, -0.72, 0.006);
    kit.box([0xb8b2a6, 0.4, 0.6], 0.006, 0.03, 0.012, side - 0.028, 1.11, -0.72, 0.001);
  }

  const goods = new THREE.Mesh(mergeGeometries([...kit.parts, ...small.parts])!, finished());
  goods.castShadow = goods.receiveShadow = true;
  group.add(goods);
  return {
    group,
    lamps: {
      dome: new THREE.Vector3(DOME.x, HIGH - 0.42, DOME.z),
      desk: new THREE.Vector3(DESK.x - 0.35, DESK.y + 0.62, BACK + 0.85),
    },
    shiny: [
      [goods.material as THREE.MeshStandardMaterial, 0.25],
      [opal, 0.3],
      [blue, 0.5],
    ] as [THREE.MeshStandardMaterial, number][],
    wake() {
      wardrobe.wake();
      monitor.wake();
    },
    screen: pane,
    show: monitor.show,
    run: monitor.run,
    /** Turns the lamp under the ceiling down while the projector runs. */
    dim(on: number) {
      opal.emissiveIntensity = 1.5 * on;
      (above.material as THREE.ShaderMaterial).uniforms.tint.value
        .setHex(0xffb676)
        .multiplyScalar(0.26 * on);
    },
  };
}
