import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { bar, CLOTH, finished, Kit, LEATHER, WOOD_X, WOOD_Y, WOOD_Z, type Finish } from './cameras';
import { SIGN } from './front-door';
import {
  acoustic,
  bow,
  cajon,
  CHROME,
  controller,
  cord,
  cushion,
  djembe,
  djTable,
  drumKit,
  electric,
  GOLD,
  grandPiano,
  INK,
  IVORY,
  MATT,
  pot,
  STEEL,
  tripodStand,
  violin,
} from './instruments';

// NOT IN USE, kept as a design: the room now holds the acoustic stage (acoustic-stage.ts). The git tag
// `noisegasm-studio` has this studio wired up.

// Noisegasm: the control room of a recording studio, and behind its great round window the room
// where the instruments are recorded. The window is the door between them: it rolls aside into the
// wall. Seen from the doorway (z = 0) both rooms lie along -z.

const HALF = 3.5,
  HIGH = 3.7,
  FRONT = -0.36,
  /** The wall between the rooms, hollow for the window to roll into. */
  WALL = { near: -6.2, far: -6.62 },
  /** The room for recording. */
  LIVE = { half: 4.15, back: -13.4 },
  ROUND_WINDOW = { y: 1.7, open: 1.58, frame: 1.74, leaf: 1.65 };
/** The middle of the control room, where the desk stands. */
export const DESK = { z: -3.3, round: 2.12 };
/** Where one stands in the recording room, and the way through the window. */
export const STAND_LIVE = { x: 0, y: 1.6, z: WALL.far - 1.05 };
export const PASSAGE = [
  [0, 1.6, WALL.near + 0.75],
  [0, 1.6, (WALL.near + WALL.far) / 2],
  [0, 1.6, WALL.far - 0.75],
];

const WALNUT: Finish = [0x4b2817, 0.42, 0, WOOD_X],
  UPRIGHT: Finish = [0x4b2817, 0.42, 0, WOOD_Y],
  OAK: Finish = [0x96683d, 0.5, 0, WOOD_Y],
  SOOT: Finish = [0x24231f, 0.92, 0],
  FELT: Finish = [0x191917, 0.98, 0, CLOTH],
  CREAM: Finish = [0xa39c8d, 0.97, 0, CLOTH],
  MOSS: Finish = [0x24452f, 0.97, 0, CLOTH],
  ALU: Finish = [0xa9acae, 0.3, 0.92];

const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/** The session on the computer screen: tracks with their sound waves. */
function session() {
  const roll = dice(808);
  return paint(1536, 640, (x) => {
    const W = 1536,
      H = 640;
    x.beginPath();
    x.roundRect(0, 0, W, H, 34);
    x.clip();
    x.fillStyle = '#12151a';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#1b2026';
    x.fillRect(0, 0, W, 58);
    x.fillRect(0, 58, 232, H);
    x.fillStyle = '#e9ece8';
    x.font = "600 25px 'Hanken Grotesk', sans-serif";
    x.fillText('NOISEGASM', 28, 38);
    x.font = '500 25px ui-monospace, Menlo, monospace';
    x.fillStyle = '#7fd0a0';
    x.fillText('00:03:42.18', 690, 38);
    x.fillStyle = '#98a19c';
    x.fillText('92 BPM   4/4', 1296, 38);
    for (const [i, color] of ['#7fd0a0', '#98a19c', '#d8644f'].entries()) {
      x.fillStyle = color;
      x.beginPath();
      if (!i) {
        x.moveTo(566, 18);
        x.lineTo(588, 30);
        x.lineTo(566, 42);
      } else if (i === 1) x.rect(608, 20, 20, 20);
      else x.arc(658, 30, 11, 0, 7);
      x.fill();
    }
    const names = ['Drum', 'Bass', 'Piano', 'Cello', 'Gitar', 'Biola', 'Cajon', 'Vokal'],
      tones = [
        '#3f8f63',
        '#c9a45a',
        '#d9ddd6',
        '#a9573d',
        '#5b93a8',
        '#b98bb0',
        '#7c9c4a',
        '#e0c9a0',
      ],
      row = (H - 78) / names.length;
    names.forEach((name, i) => {
      const y = 70 + i * row;
      x.fillStyle = tones[i];
      x.fillRect(0, y, 7, row - 6);
      x.fillStyle = '#c5cbc6';
      x.font = "500 22px 'Hanken Grotesk', sans-serif";
      x.fillText(name, 26, y + 30);
      x.fillStyle = '#0d1013';
      x.fillRect(26, y + 42, 178, 9);
      x.fillStyle = '#5fc08a';
      x.fillRect(26, y + 42, 70 + roll() * 96, 9);
      x.fillStyle = 'rgba(255,255,255,.035)';
      x.fillRect(240, y, W, row - 6);
      for (let at = 244 + (roll() < 0.4 ? 90 + roll() * 170 : 0); at < W - 60; ) {
        const long = Math.min(W - 14 - at, 150 + roll() * 390);
        x.globalAlpha = 0.24;
        x.fillStyle = tones[i];
        x.beginPath();
        x.roundRect(at, y + 1, long, row - 8, 6);
        x.fill();
        x.globalAlpha = 0.95;
        const beat = 18 + roll() * 40;
        for (let q = 4; q < long - 4; q += 3) {
          const loud =
            (0.18 + 0.82 * Math.abs(Math.sin(q / beat)) ** 3) * (0.35 + roll() * 0.65) * (row - 16);
          x.fillRect(at + q, y + (row - 6 - loud) / 2, 1.8, loud);
        }
        at += long + (roll() < 0.35 ? 60 + roll() * 150 : 5);
      }
    });
    x.globalAlpha = 1;
    x.strokeStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 17; i++) x.strokeRect(240 + i * 81, 58, 81, H);
  });
}

/** One loudspeaker, its front at z = 0 and standing on y = 0. Drivers: height and radius. */
function speaker(
  k: Kit,
  w: number,
  h: number,
  d: number,
  body: Finish,
  drivers: number[][],
  cone = 0x17171a,
) {
  // The front board has a hole for every cone; the box begins behind the deepest of them.
  const deep = Math.max(...drivers.map(([, r]) => r)) * 0.28 + 0.004,
    front = new THREE.Shape(
      [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => new THREE.Vector2((x * w) / 2, y * h)),
    );
  for (const [y, r, x = 0] of drivers)
    if (r > 0.03)
      front.holes.push(new THREE.Path().absarc(x, y, r * 0.99, 0, 7, true) as THREE.Path);
  k.add(
    new THREE.ExtrudeGeometry(front, {
      depth: deep - 0.004,
      bevelSize: 0.004,
      bevelOffset: -0.004,
      bevelThickness: 0.004,
      bevelSegments: 2,
      curveSegments: k.round + 8,
    }),
    body,
    0,
    0,
    -deep,
  );
  k.box(body, w, h, d - deep, 0, 0, -deep - (d - deep) / 2, 0.004);
  for (const [y, r, x = 0] of drivers) {
    const g = new Kit(k.round + 8, 1);
    if (r > 0.03) {
      pot(g, ALU, [
        [r * 1.16, 0],
        [r * 1.14, 0.006],
        [r * 1.02, 0.007],
        [r * 0.98, 0.002],
      ]);
      pot(
        g,
        [0x0b0b0c, 0.75, 0],
        [
          [r * 0.98, 0.001],
          [r * 0.93, 0.0065],
          [r * 0.86, 0.002],
        ],
      );
      pot(
        g,
        [cone, 0.7, 0, cone > 0x808080 ? CLOTH : 0],
        [
          [r * 0.86, 0.002],
          [r * 0.55, -r * 0.16],
          [r * 0.3, -r * 0.27],
        ],
      );
      pot(
        g,
        [0x101011, 0.45, 0.1],
        [
          [r * 0.32, -r * 0.27],
          [r * 0.24, -r * 0.13],
          [r * 0.12, -r * 0.075],
          [0, -r * 0.06],
        ],
      );
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.add(
          new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 8),
          STEEL,
          Math.cos(a) * r * 1.09,
          0.0075,
          Math.sin(a) * r * 1.09,
        );
      }
    } else {
      // A tweeter in its waveguide.
      pot(
        g,
        [0x1a1a1c, 0.5, 0.1],
        [
          [r * 2.6, 0.001],
          [r * 2.5, 0.004],
          [r * 1.2, 0.0015],
          [r, 0.001],
        ],
      );
      g.add(new THREE.SphereGeometry(r, 20, 10, 0, 7, 0, 1.4).scale(1, 0.55, 1), ALU, 0, 0.0005, 0);
    }
    k.parts.push(
      g
        .make()
        .rotateX(Math.PI / 2)
        .translate(x, y, r > 0.03 ? 0.002 : 0),
    );
  }
}
const placed = (k: Kit, g: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0) =>
  k.parts.push(g.rotateY(turn).translate(x, y, z));

/** Pyramids or wedges of foam, blocks of wood, slats: everything that stops an echo. */
function slats(
  k: Kit,
  f: Finish,
  x: number,
  turn: number,
  from: number,
  to: number,
  low: number,
  high: number,
  step = 0.078,
) {
  // Along z on a side wall: `turn` 1 faces +x, -1 faces -x.
  const n = Math.floor((to - from) / step);
  for (let i = 0; i < n; i++)
    k.box(f, 0.034, high - low, 0.046, x + turn * 0.03, low, from + (i + 0.5) * step, 0);
}

export function musicStudio(wood: THREE.MeshStandardMaterial, coarse: boolean, still: boolean) {
  const group = new THREE.Group(),
    live = new THREE.Group(),
    metal = finished(),
    fine = coarse ? 14 : 22,
    roll = dice(4433),
    k = new Kit(fine, 1),
    l = new Kit(fine, 1);
  group.add(live);
  const middle = (WALL.near + WALL.far) / 2;

  // ——— The shells of both rooms.
  const face = (half: number, hole: 'round' | 'door' | null) => {
    const s = new THREE.Shape([
      new THREE.Vector2(-half, 0),
      new THREE.Vector2(half, 0),
      new THREE.Vector2(half, HIGH),
      new THREE.Vector2(-half, HIGH),
    ]);
    if (hole === 'round') {
      const p = new THREE.Path();
      p.absarc(0, ROUND_WINDOW.y, ROUND_WINDOW.open + 0.04, 0, Math.PI * 2, true);
      s.holes.push(p);
    } else if (hole)
      s.holes.push(
        new THREE.Path([
          new THREE.Vector2(-1.2, 0),
          new THREE.Vector2(-1.2, 2.72),
          new THREE.Vector2(1.2, 2.72),
          new THREE.Vector2(1.2, 0),
        ]),
      );
    return new THREE.ShapeGeometry(s, 48);
  };
  const PLASTER: Finish = [0x37352f, 0.95, 0],
    PALE: Finish = [0x8f8778, 0.95, 0];
  k.add(face(HALF, 'round'), PLASTER, 0, 0, WALL.near);
  k.add(face(HALF, 'door').rotateY(Math.PI), PLASTER, 0, 0, FRONT);
  l.add(face(LIVE.half, 'round').rotateY(Math.PI), PALE, 0, 0, WALL.far);
  l.add(face(LIVE.half, null), SOOT, 0, 0, LIVE.back);
  for (const [kit, half, from, to, f, roof] of [
    [k, HALF, FRONT, WALL.near, PLASTER, SOOT],
    [l, LIVE.half, WALL.far, LIVE.back, PALE, [0x4a463e, 0.95, 0]],
  ] as [Kit, number, number, number, Finish, Finish][]) {
    const long = from - to,
      at = (from + to) / 2;
    for (const side of [-1, 1])
      kit.add(
        new THREE.PlaneGeometry(long, HIGH).rotateY((-side * Math.PI) / 2),
        f,
        side * half,
        HIGH / 2,
        at,
      );
    kit.add(new THREE.PlaneGeometry(half * 2, long).rotateX(Math.PI / 2), roof, 0, HIGH, at);
    // Skirting.
    for (const side of [-1, 1])
      kit.box(
        kit === k ? WALNUT : [0x5c3a20, 0.5, 0, WOOD_Z],
        0.03,
        0.12,
        long,
        side * (half - 0.015),
        0,
        at,
        0,
      );
  }
  // Floors of boards, every one with a grain of its own.
  const boards = (half: number, from: number, to: number, tint: number, wide: number) => {
    const spots: number[] = [],
      uvs: number[] = [],
      gap = 0.0016;
    for (let x = -half; x < half; x += wide)
      for (let z = from + roll() * 1.4; z > to; ) {
        const long = 1.3 + roll() * 0.9,
          [z0, z1] = [Math.min(from, z), Math.max(to, z - long)],
          [x0, x1] = [x + gap, Math.min(half, x + wide) - gap],
          [u, v] = [roll() * 2.6, roll() * 1.1];
        for (const [px, pz] of [
          [x0, z0],
          [x1, z0],
          [x0, z1 + gap],
          [x0, z1 + gap],
          [x1, z0],
          [x1, z1 + gap],
        ]) {
          spots.push(px, 0, pz);
          uvs.push(u + pz, v + px);
        }
        z -= long;
      }
    const g = new THREE.BufferGeometry(),
      m = wood.clone();
    g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        spots.map((_, i) => +(i % 3 === 1)),
        3,
      ),
    );
    m.color.setHex(tint);
    m.roughness = 0.42;
    const one = new THREE.Mesh(g, m),
      under = new THREE.Mesh(
        new THREE.PlaneGeometry(half * 2, from - to).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x0d0a08, roughness: 0.9 }),
      );
    one.position.y = 0.021;
    under.position.set(0, 0.0195, (from + to) / 2);
    one.receiveShadow = under.receiveShadow = true;
    return [one, under];
  };
  group.add(...boards(HALF, FRONT + 0.05, WALL.near, 0x8d8078, 0.145));
  live.add(...boards(LIVE.half, WALL.far, LIVE.back, 0xe2cfb4, 0.12));
  const FLOOR = 0.021;

  // ——— The window. Its frame lines the wall; the leaf stands in the hollow behind it.
  const ring = (kit: Kit, f: Finish, points: number[][], z: number) =>
    kit.add(
      new THREE.LatheGeometry(
        points.map(([r, y]) => new THREE.Vector2(r, y)),
        coarse ? 72 : 128,
      ).rotateX(Math.PI / 2),
      f,
      0,
      ROUND_WINDOW.y,
      z,
    );
  const { open, frame } = ROUND_WINDOW,
    cheek = 0.13;
  // Seen from the front: out from the wall, over the rim and into the opening.
  const profile = [
    [open, -cheek],
    [open, 0.022],
    [open + 0.012, 0.034],
    [frame - 0.012, 0.034],
    [frame, 0.022],
    [frame, -0.01],
  ];
  ring(k, ALU, [...profile].reverse(), WALL.near);
  ring(
    l,
    ALU,
    profile.map(([r, y]) => [r, -y]),
    WALL.far,
  );
  for (const [kit, z, s] of [
    [k, WALL.near + 0.034, 1],
    [l, WALL.far - 0.034, -1],
  ] as [Kit, number, number][])
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) / 24) * Math.PI * 2;
      kit.add(
        new THREE.SphereGeometry(0.011, 10, 6).scale(1, 1, 0.45),
        STEEL,
        Math.cos(a) * (open + 0.08),
        ROUND_WINDOW.y + Math.sin(a) * (open + 0.08),
        z + s * 0.001,
      );
    }
  const leafKit = new Kit(fine, 1),
    { leaf: R } = ROUND_WINDOW,
    rim = (f: Finish, points: number[][]) =>
      leafKit.add(
        new THREE.LatheGeometry(
          points.map(([r, y]) => new THREE.Vector2(r, y)),
          coarse ? 72 : 128,
        ).rotateX(Math.PI / 2),
        f,
      );
  rim(ALU, [
    [R - 0.13, -0.05],
    [R, -0.05],
    [R, 0.05],
    [R - 0.13, 0.05],
    [R - 0.145, 0.034],
    [R - 0.145, -0.034],
    [R - 0.13, -0.05],
  ]);
  rim(MATT, [
    [R - 0.142, -0.036],
    [R - 0.142, 0.036],
    [R - 0.162, 0.03],
    [R - 0.162, -0.03],
    [R - 0.142, -0.036],
  ]);
  // The sign of Winds Space, bent from a flat bar of aluminium and held between the panes.
  const way = new THREE.Path(),
    steps = SIGN.match(/[MLQC][^MLQC]*/g)!;
  for (const step of steps) {
    const n = (step.slice(1).match(/-?[\d.]+/g) || []).map(Number);
    if (step[0] === 'M') way.moveTo(n[0], n[1]);
    else if (step[0] === 'L') way.lineTo(n[0], n[1]);
    else if (step[0] === 'Q') way.quadraticCurveTo(n[0], n[1], n[2], n[3]);
    else way.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
  }
  const size = 0.92,
    line = way
      .getSpacedPoints(190)
      .map(({ x, y }) => new THREE.Vector3(x * size, (y - 0.02) * size, 0)),
    sign = new Kit(20, 1);
  sign.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 380, 0.034, 14), ALU);
  for (const end of [line[0], line.at(-1)!])
    sign.add(new THREE.SphereGeometry(0.034, 16, 12), ALU, end.x, end.y, 0);
  leafKit.parts.push(sign.make().scale(1, 1, 0.8));
  const leaf = new THREE.Group(),
    disc = new THREE.Mesh(leafKit.make(), metal),
    glass = new THREE.MeshStandardMaterial({
      color: 0x9fb8ae,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    });
  disc.castShadow = true;
  for (const z of [0.031, -0.031]) {
    const pane = new THREE.Mesh(new THREE.CircleGeometry(R - 0.15, 72), glass);
    pane.position.z = z;
    if (z < 0) pane.rotation.y = Math.PI;
    pane.renderOrder = 3;
    leaf.add(pane);
  }
  // Light sliding over the glass; it stays where it is while the leaf turns.
  const gleam = new THREE.Mesh(
    new THREE.CircleGeometry(R - 0.16, 72),
    new THREE.MeshBasicMaterial({
      map: paint(256, 256, (x) => {
        const g = x.createLinearGradient(0, 30, 256, 226);
        for (const [at, a] of [
          [0, 0],
          [0.16, 0.02],
          [0.2, 0.11],
          [0.3, 0.09],
          [0.33, 0],
          [0.4, 0],
          [0.42, 0.06],
          [0.46, 0.05],
          [0.48, 0],
          [1, 0],
        ])
          g.addColorStop(at, `rgba(225,238,232,${a})`);
        x.fillStyle = g;
        x.fillRect(0, 0, 256, 256);
      }),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  gleam.renderOrder = 3;
  const turning = new THREE.Group();
  turning.add(disc);
  leaf.add(turning, gleam);
  gleam.position.z = 0.034;
  leaf.position.set(0, ROUND_WINDOW.y, middle);
  group.add(leaf);

  // ——— The control room.
  // Light coming from behind things: painted on the wall, brightest at the edge it comes from.
  const fade = paint(8, 128, (x) => {
      const g = x.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,.34)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 8, 128);
    }),
    glows: THREE.BufferGeometry[][] = [[], []],
    strips: THREE.BufferGeometry[][] = [[], []];
  /** A glow that falls from its upper edge at `y`; negative `h` rises from its lower edge. */
  const glow = (
    room: number,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    turn: number,
  ) => {
    const g = new THREE.PlaneGeometry(w, Math.abs(h));
    if (h < 0) g.rotateZ(Math.PI);
    glows[room].push(
      g
        .translate(0, -h / 2, 0.004)
        .rotateY(turn)
        .translate(x, y, z),
    );
  };
  const strip = (room: number, w: number, h: number, d: number, x: number, y: number, z: number) =>
    strips[room].push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));

  // Either side of the window: the main monitors built into the wall, and the subwoofers below.
  for (const side of [-1, 1]) {
    const x = side * 2.63;
    k.box(UPRIGHT, 1.14, 2.42, 0.1, x, 0.78, WALL.near + 0.05, 0.01);
    const main = new Kit(fine, 1);
    speaker(
      main,
      0.66,
      1.16,
      0.14,
      [0x151516, 0.55, 0.05],
      [
        [0.36, 0.2],
        [0.785, 0.082],
        [1.0, 0.024],
      ],
    );
    placed(main, main.make(), 0, 0, 0);
    main.parts.splice(0, main.parts.length - 1);
    placed(k, main.make(), x, 1.52, WALL.near + 0.2);
    k.box(ALU, 0.7, 0.012, 0.13, x, 2.69, WALL.near + 0.13, 0);
    k.box(ALU, 0.7, 0.012, 0.13, x, 1.5, WALL.near + 0.13, 0);
    const sub = new Kit(fine, 1);
    speaker(sub, 0.56, 0.6, 0.56, [0x151516, 0.6, 0.05], [[0.31, 0.2]]);
    placed(k, sub.make(), x, FLOOR + 0.03, WALL.near + 0.7, -side * 0.1);
    for (const [a, b] of [
      [-0.2, -0.5],
      [0.2, -0.5],
      [-0.2, -0.08],
      [0.2, -0.08],
    ])
      k.add(
        new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12),
        MATT,
        x + a,
        FLOOR + 0.015,
        WALL.near + 0.7 + b,
      );
    glow(0, 1.14, 0.6, x, 0.78, WALL.near, 0);
    glow(0, 1.14, -0.45, x, 3.2, WALL.near, 0);
  }
  // The side walls: cloth panels between posts of walnut, a rail for the instruments.
  for (const side of [-1, 1]) {
    const x = side * HALF,
      turn = (-side * Math.PI) / 2;
    for (let i = 0; i < 4; i++) {
      const z = -1.12 - i * 1.4;
      k.box(i % 3 ? CREAM : FELT, 0.05, 2.66, 1.28, x - side * 0.025, 0.42, z, 0.012);
      if (i < 3)
        k.box(
          [0x4b2817, 0.42, 0, WOOD_Y],
          0.07,
          2.74,
          0.05,
          x - side * 0.035,
          0.38,
          z - 0.7,
          0.004,
        );
    }
    k.box([0x4b2817, 0.42, 0, WOOD_Z], 0.1, 0.05, 5.6, x - side * 0.05, 3.1, -3.24, 0.004);
    k.box([0x4b2817, 0.42, 0, WOOD_Z], 0.08, 0.05, 5.6, x - side * 0.04, 0.36, -3.24, 0.004);
    strip(0, 0.008, 0.008, 5.5, x - side * 0.085, 3.155, -3.24);
    glow(0, 5.6, -0.55, x, 3.15, -3.24, turn);
    strip(0, 0.008, 0.008, 5.5, x - side * 0.09, 3.096, -3.24);
    const lit = new THREE.PlaneGeometry(5.6, 0.95).translate(0, -0.475, 0.056).rotateY(turn);
    glows[0].push(lit.translate(x, 3.09, -3.24));
  }
  const hook = (x: number, y: number, z: number, side: number, wide: number) => {
    k.box(UPRIGHT, 0.02, 0.1, 0.055, x - side * 0.06, y - 0.05, z, 0.004);
    for (const s of [-1, 1]) {
      bar(k, INK, [x - side * 0.06, y, z], [x - side * 0.1, y, z + s * wide], 0.0055);
      bar(
        k,
        INK,
        [x - side * 0.1, y, z + s * wide],
        [x - side * 0.15, y + 0.012, z + s * wide],
        0.0065,
      );
    }
  };
  const hang = (
    g: THREE.BufferGeometry,
    side: number,
    z: number,
    y: number,
    neck: number,
    wide = 0.03,
  ) => {
    placed(k, g, side * (HALF - 0.075), y, z, (-side * Math.PI) / 2);
    hook(side * HALF, y + neck, z, side, wide);
  };
  const SUNSET: Finish = [0x7c1f16, 0.13, 0.05],
    PEARL: Finish = [0xddd6c4, 0.32, 0];
  hang(acoustic(fine), -1, -1.55, 1.28, 0.835);
  hang(electric(fine, SUNSET, PEARL), -1, -2.4, 1.32, 0.785);
  hang(electric(fine, [0xc9c3b4, 0.13, 0.05], [0x141312, 0.3, 0]), -1, -3.2, 1.32, 0.785);
  hang(electric(fine, [0x1d3f2b, 0.13, 0.1], [0x15120f, 0.3, 0], true), -1, -4.05, 1.18, 1.01);
  hang(acoustic(fine, true), 1, -2.35, 1.55, 0.49, 0.026);
  hang(violin(fine), 1, -3.0, 1.57, 0.5, 0.018);
  placed(k, bow(fine, 0.74), HALF - 0.09, 1.5, -3.32, -Math.PI / 2);
  k.box(UPRIGHT, 0.03, 0.03, 0.05, HALF - 0.062, 2.2, -3.32, 0.004);
  hang(acoustic(fine), 1, -4.0, 1.28, 0.835);

  placed(k, djTable(fine), HALF - 0.38, FLOOR, -3.05, -Math.PI / 2);
  placed(k, controller(fine), -HALF + 0.5, FLOOR, -2.75, Math.PI / 2);
  // A pair of headphones on the DJ mixer's side of the table.
  const headphones = (kit: Kit, x: number, y: number, z: number, turn: number, flat = false) => {
    const p = new Kit(fine, 1);
    cord(
      p,
      MATT,
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * Math.PI;
        return [Math.cos(a) * 0.088, Math.sin(a) * 0.098, 0];
      }),
      0.007,
    );
    for (const s of [-1, 1]) {
      p.add(
        new THREE.CylinderGeometry(0.041, 0.044, 0.024, 28).rotateZ(Math.PI / 2),
        [0x1c1c1e, 0.35, 0.2],
        s * 0.097,
        -0.018,
        0,
      );
      p.add(
        new THREE.TorusGeometry(0.031, 0.013, 10, 28).rotateY(Math.PI / 2),
        [0x111112, 0.7, 0, LEATHER],
        s * 0.077,
        -0.018,
        0,
      );
    }
    const g = p.make();
    if (flat) g.rotateX(-Math.PI / 2 + 0.05).translate(0, 0.045, 0);
    placed(kit, g, x, y, z, turn);
  };
  headphones(k, HALF - 0.36, FLOOR + 0.92, -3.42, 0.4, true);

  // By the door: blocks of wood that scatter the sound, and a rack of outboard gear.
  for (const side of [-1, 1])
    for (let i = 0; i < 17; i++)
      for (let j = 0; j < 23; j++) {
        const deep = 0.03 + Math.floor(roll() * 5) * 0.024;
        k.box(
          roll() < 0.5 ? [0x4b2817, 0.5, 0, WOOD_Y] : [0x5e3520, 0.5, 0, WOOD_Y],
          0.112,
          0.112,
          deep,
          side * (1.53 + i * 0.114),
          0.5 + j * 0.114,
          FRONT - deep / 2,
          0,
        );
      }
  /** The front of one unit of gear, 48 cm wide. */
  const gear = (kit: Kit, y: number, u: number, kind: number) => {
    const tall = u * 0.0445 - 0.002,
      black = kind % 3 !== 1;
    kit.box(
      black ? [0x1a1a1c, 0.45, 0.2] : [0x8d8f90, 0.4, 0.6],
      0.482,
      tall,
      0.004,
      0,
      y,
      0.002,
      0,
    );
    for (const s of [-1, 1])
      for (const q of u > 1 ? [0.12, 0.88] : [0.5])
        kit.add(
          new THREE.SphereGeometry(0.004, 8, 5).scale(1, 1, 0.5),
          STEEL,
          s * 0.232,
          y + tall * q,
          0.004,
        );
    const knob = (x: number, at: number, r: number) => {
      kit.add(
        new THREE.CylinderGeometry(r * 0.86, r, 0.014, 16).rotateX(Math.PI / 2),
        black ? [0x77797b, 0.35, 0.6] : INK,
        x,
        y + at,
        0.011,
      );
      kit.box(IVORY, 0.0014, r * 0.8, 0.001, x, y + at + r * 0.1, 0.0185, 0);
    };
    if (kind === 0 || kind === 4)
      for (let i = 0; i < 9; i++) knob(-0.19 + i * 0.043, tall / 2, u > 1 ? 0.012 : 0.0095);
    if (kind === 1 || kind === 3) {
      for (const x of [-0.1, 0.14]) {
        kit.box([0xf0d79c, 0.5, 0], 0.075, tall * 0.62, 0.003, x, y + tall * 0.2, 0.004, 0.002);
        bar(kit, INK, [x, y + tall * 0.24, 0.0062], [x + 0.018, y + tall * 0.7, 0.0062], 0.0009);
      }
      for (const x of [-0.19, 0.03]) knob(x, tall / 2, 0.015);
    }
    if (kind === 2) {
      kit.box([0x5fd0a0, 0.4, 0], 0.1, tall * 0.5, 0.002, -0.14, y + tall * 0.25, 0.004, 0);
      for (let i = 0; i < 14; i++)
        kit.box(
          i % 5 ? [0x3a3b3d, 0.5, 0] : [0xd8a13a, 0.5, 0],
          0.012,
          0.012,
          0.004,
          -0.05 + i * 0.018,
          y + tall / 2 - 0.006,
          0.005,
          0.001,
        );
    }
    if (kind === 5)
      for (let r = 0; r < 2; r++)
        for (let i = 0; i < 24; i++)
          kit.add(
            new THREE.CylinderGeometry(0.0042, 0.0042, 0.003, 10).rotateX(Math.PI / 2),
            GOLD,
            -0.207 + i * 0.018,
            y + tall * (0.28 + r * 0.44),
            0.005,
          );
  };
  const rack = new Kit(fine, 1);
  rack
    .box(UPRIGHT, 0.024, 1.12, 0.46, -0.256, 0.06, -0.2, 0.004)
    .box(UPRIGHT, 0.024, 1.12, 0.46, 0.256, 0.06, -0.2, 0.004);
  rack
    .box(WALNUT, 0.54, 0.024, 0.47, 0, 1.18, -0.2, 0.005)
    .box(WALNUT, 0.5, 0.024, 0.46, 0, 0.06, -0.2, 0.003);
  rack.box([0x0e0e0f, 0.8, 0], 0.49, 1.1, 0.42, 0, 0.08, -0.22, 0);
  for (const x of [-0.22, 0.22])
    for (const z of [-0.38, -0.02])
      rack.add(
        new THREE.CylinderGeometry(0.028, 0.028, 0.03, 16).rotateZ(Math.PI / 2),
        MATT,
        x,
        0.03,
        z,
      );
  let up = 0.09;
  for (const [u, kind] of [
    [3, 0],
    [2, 1],
    [1, 5],
    [2, 3],
    [1, 2],
    [2, 4],
    [1, 5],
    [3, 1],
    [1, 2],
    [2, 0],
    [2, 3],
    [2, 4],
    [1, 2],
  ]) {
    gear(rack, up, u, kind);
    up += u * 0.0445 + 0.0012;
  }
  placed(k, rack.make(), -HALF + 0.42, FLOOR, -1.42, Math.PI / 2 - 0.15);

  // Overhead: a panel of cloth with light behind it, spots on a rail.
  const cloud = (
    kit: Kit,
    room: number,
    w: number,
    d: number,
    x: number,
    y: number,
    z: number,
    lean = 0,
  ) => {
    const p = new Kit(12, 1)
      .box(room ? CREAM : [0x8a8374, 0.97, 0, CLOTH], w, 0.07, d, 0, 0, 0, 0.012)
      .box(room ? OAK : WALNUT, w + 0.05, 0.05, 0.022, 0, 0.012, d / 2 + 0.014, 0)
      .box(room ? OAK : WALNUT, w + 0.05, 0.05, 0.022, 0, 0.012, -d / 2 - 0.014, 0)
      .box(room ? OAK : WALNUT, 0.022, 0.05, d, w / 2 + 0.014, 0.012, 0, 0)
      .box(room ? OAK : WALNUT, 0.022, 0.05, d, -w / 2 - 0.014, 0.012, 0, 0);
    kit.parts.push(p.make().rotateX(lean).translate(x, y, z));
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        bar(
          kit,
          STEEL,
          [x + a * w * 0.42, y + 0.05 - b * Math.sin(lean) * d * 0.42, z + b * d * 0.42],
          [x + a * w * 0.42, HIGH, z + b * d * 0.42],
          0.0025,
        );
    const g = new THREE.PlaneGeometry(w + 1.3, d + 1.3)
      .rotateX(Math.PI / 2)
      .translate(x, HIGH - 0.006, z);
    halos[room].push(g);
  };
  const halos: THREE.BufferGeometry[][] = [[], []];
  cloud(k, 0, 2.7, 1.9, 0, 3.3, DESK.z + 0.2);
  for (const side of [-1, 1]) {
    k.box(MATT, 0.03, 0.025, 4.6, side * 2.35, HIGH - 0.03, -3.2, 0.003);
    for (let i = 0; i < 4; i++) {
      const can = new Kit(18, 1);
      can.add(new THREE.CylinderGeometry(0.036, 0.036, 0.13, 20).rotateZ(Math.PI / 2), MATT);
      can.add(new THREE.CircleGeometry(0.029, 20).rotateY(Math.PI / 2), [0xffe2b0, 0.3, 0], 0.0655);
      const g = can.make().rotateZ(-0.85);
      if (side < 0) g.rotateY(Math.PI);
      const z = -1.5 - i * 1.15;
      k.parts.push(g.translate(side * 2.35, HIGH - 0.13, z));
      bar(k, MATT, [side * 2.35, HIGH - 0.02, z], [side * 2.35, HIGH - 0.13, z], 0.007);
    }
  }
  // The rug under the desk.
  const rug = (
    kit: Kit,
    w: number,
    d: number,
    x: number,
    z: number,
    turn: number,
    f: Finish,
    edge: Finish,
  ) => {
    const p = new Kit(20, 1)
      .slab(edge, w, 0.012, d, 0, 0.05)
      .slab(f, w - 0.1, 0.0125, d - 0.1, 0.0004, 0.04);
    placed(kit, p.make(), x, FLOOR, z, turn);
  };
  rug(k, 3.1, 2.6, 0, DESK.z + 0.35, 0, [0x3c3d38, 0.98, 0, CLOTH], [0x8f8877, 0.98, 0, CLOTH]);

  // The desk: a ledge for keyboard and trackball, the mixing console, a bridge with gear below it.
  const d = new Kit(fine, 1),
    W = 2.36;
  for (const s of [-1, 1]) {
    const side = new THREE.Shape(
      [
        [0.58, 0],
        [0.58, 0.05],
        [0.42, 0.62],
        [0.6, 0.7],
        [0.6, 0.79],
        [0.3, 0.82],
        [-0.27, 0.99],
        [-0.62, 0.99],
        [-0.62, 0],
      ].map(([z, y]) => new THREE.Vector2(-z, y)),
    );
    d.add(
      new THREE.ExtrudeGeometry(side, {
        depth: 0.036,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        bevelSegments: 2,
      })
        .rotateY(Math.PI / 2)
        .translate(s * (W / 2) - 0.018, 0, 0),
      UPRIGHT,
    );
  }
  d.box(WALNUT, W, 0.036, 0.42, 0, 0.72, 0.41, 0.008);
  d.box([0x0f0f10, 0.8, 0], W - 0.04, 0.18, 0.62, 0, 0.6, -0.02, 0);
  d.box(WALNUT, W + 0.06, 0.03, 0.4, 0, 0.975, -0.45, 0.006);
  d.box([0x0f0f10, 0.8, 0], W - 0.04, 0.24, 0.3, 0, 0.74, -0.46, 0);
  d.box(WALNUT, W - 0.04, 0.5, 0.02, 0, 0.1, -0.56, 0);
  // Gear in the bridge, on either side and in the middle.
  for (const [i, x] of [-0.76, 0, 0.76].entries()) {
    const g = new Kit(fine, 1);
    gear(g, 0, 2, [3, 5, 1][i]);
    gear(g, 0.092, 1, [2, 0, 5][i]);
    placed(d, g.make(), x, 0.835, -0.307);
  }
  // The console itself: 24 channels, a master section, meters along the top.
  const m = new Kit(coarse ? 8 : 12, 1),
    MW = 1.86,
    CH = 26,
    pitch = MW / CH;
  m.box([0x2b2c2e, 0.5, 0.25], MW + 0.03, 0.07, 0.6, 0, -0.07, 0, 0.006);
  for (const s of [-1, 1])
    m.box([0x1c1c1d, 0.5, 0.1], 0.2, 0.066, 0.6, s * (MW / 2 + 0.118), -0.07, 0, 0.006);
  const caps = [0x2f8a5c, 0xb9bab6, 0x3a6f94, 0xb8452f, 0xc79a3c];
  for (let i = 0; i < CH; i++) {
    const x = -MW / 2 + (i + 0.5) * pitch,
      main = i === 12 || i === 13;
    m.box([0x101011, 0.6, 0], 0.0012, 0.0006, 0.58, x + pitch / 2, 0, 0, 0);
    for (let r = 0; r < 7; r++) {
      const z = -0.255 + r * 0.036;
      m.add(
        new THREE.CylinderGeometry(0.0072, 0.0086, 0.015, coarse ? 8 : 12),
        [caps[r < 1 ? 3 : r < 4 ? 2 : r < 6 ? 0 : 1], 0.45, 0.05],
        x,
        0.0075,
        z,
      );
      m.box(IVORY, 0.0014, 0.001, 0.007, x, 0.015, z - 0.002, 0);
    }
    for (let q = 0; q < 2; q++)
      m.box(
        [0xd8a13a, 0xc0452f, 0x4e5052][(i * 3 + q * 5) % 3] === 0x4e5052
          ? [0x4e5052, 0.5, 0]
          : [q ? 0xc0452f : 0xd8a13a, 0.4, 0],
        0.016,
        0.005,
        0.009,
        x,
        0,
        0.018 + q * 0.019,
        0.001,
      );
    m.box([0x050506, 0.7, 0], 0.004, 0.0006, 0.17, x, 0.0002, 0.165, 0);
    const at = 0.13 + 0.09 * (0.5 + 0.5 * Math.sin(i * 1.3) * Math.cos(i * 0.37));
    m.box(main ? [0xb8452f, 0.4, 0] : [0xd9d6cc, 0.4, 0], 0.017, 0.013, 0.031, x, 0.001, at, 0.003);
    m.box(INK, 0.017, 0.0008, 0.0018, x, 0.0138, at, 0);
    // The meter: green, with a little amber on the loud ones.
    const loud = 3 + Math.floor(roll() * 6);
    for (let q = 0; q < 9; q++)
      m.box(
        q >= loud ? [0x1a2a20, 0.6, 0] : q > 6 ? [0xffb347, 0.5, 0] : [0x59e08f, 0.5, 0],
        0.007,
        0.001,
        0.0022,
        x + 0.018,
        0,
        0.24 - q * 0.0042 - 0.02,
        0,
      );
  }
  d.parts.push(m.make().rotateX(0.285).translate(0, 0.905, 0.0));
  // Keyboard, trackball, notebook, cup.
  const kb = new Kit(12, 1);
  kb.box([0xb9bab8, 0.35, 0.5], 0.43, 0.012, 0.125, 0, 0, 0, 0.005);
  for (let r = 0; r < 5; r++) {
    const keys =
        r === 4
          ? [1.2, 1.2, 1.2, 5.6, 1.2, 1.2, 1.2]
          : r === 0
            ? Array(14).fill(1)
            : r === 1
              ? [1.5, ...Array(11).fill(1), 1.5]
              : r === 2
                ? [1.8, ...Array(10).fill(1), 2.2]
                : [2.3, ...Array(9).fill(1), 2.7],
      unit = (0.415 - keys.length * 0.0025) / keys.reduce((a, b) => a + b, 0);
    let x = -0.2075;
    for (const one of keys) {
      kb.box(
        [0xf0efeb, 0.5, 0],
        one * unit,
        0.006,
        0.0185,
        x + (one * unit) / 2,
        0.011,
        -0.046 + r * 0.0225,
        0.0014,
      );
      x += one * unit + 0.0025;
    }
  }
  placed(d, kb.make(), -0.08, 0.7575, 0.49);
  const ball = new Kit(24, 1);
  ball.add(cushion(0.105, 0.036, 0.14, 0.017, 0.008), [0x1c1d1f, 0.55, 0.05], 0, 0.02, 0);
  ball.add(new THREE.SphereGeometry(0.0265, 28, 20), [0x7c1f16, 0.08, 0.15], -0.012, 0.037, -0.012);
  ball.add(
    new THREE.TorusGeometry(0.0265, 0.0026, 8, 32).rotateX(Math.PI / 2),
    STEEL,
    -0.012,
    0.042,
    -0.012,
  );
  ball.box([0x2b2c2e, 0.5, 0.05], 0.032, 0.004, 0.05, 0.032, 0.042, -0.03, 0.002);
  placed(d, ball.make(), 0.29, 0.756, 0.49, -0.1);
  d.box([0x24452f, 0.8, 0], 0.15, 0.014, 0.21, 0, 0, 0, 0.002);
  d.parts.push(d.parts.pop()!.rotateY(0.18).translate(0.62, 0.757, 0.47));
  bar(d, INK, [0.56, 0.776, 0.52], [0.66, 0.776, 0.42], 0.004);
  pot(
    d,
    [0xe6e1d3, 0.25, 0],
    [
      [0, 0],
      [0.028, 0],
      [0.036, 0.012],
      [0.04, 0.078],
      [0.037, 0.078],
      [0.033, 0.014],
      [0, 0.012],
    ],
    -0.62,
    0.757,
    0.47,
  );
  pot(
    d,
    [0x2a130a, 0.2, 0],
    [
      [0.0372, 0.06],
      [0, 0.06],
    ],
    -0.62,
    0.757,
    0.47,
  );
  d.add(new THREE.TorusGeometry(0.02, 0.005, 8, 20), [0xe6e1d3, 0.25, 0], -0.665, 0.797, 0.47);
  // Near-field monitors on the ends of the bridge, turned to the chair.
  for (const s of [-1, 1]) {
    const near = new Kit(fine, 1);
    speaker(
      near,
      0.225,
      0.37,
      0.27,
      [0x19191b, 0.5, 0.05],
      [
        [0.135, 0.076],
        [0.295, 0.0145],
      ],
      0xd8d3c6,
    );
    near.box([0x7fd0a0, 0.4, 0], 0.012, 0.004, 0.002, 0.08, 0.022, 0.001, 0);
    placed(d, near.make(), s * 0.94, 1.035, -0.3, -s * 0.42);
    d.box([0x2a2a2b, 0.95, 0], 0.22, 0.032, 0.25, 0, 0, -0.13, 0.004);
    d.parts.push(
      d.parts
        .pop()!
        .rotateY(-s * 0.42)
        .translate(s * 0.94, 1.004, -0.3),
    );
  }
  // The screen: gently bent, with round corners.
  const SW = 0.92,
    SH = 0.385,
    bend = 1.35,
    curved = (g: THREE.BufferGeometry) => {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i) / bend,
          r = bend - p.getZ(i);
        p.setX(i, Math.sin(a) * r);
        p.setZ(i, bend - Math.cos(a) * r);
      }
      g.computeVertexNormals();
      return g;
    },
    corner = 0.022,
    // Half its height at `x`, less towards the round corners.
    half = (x: number) => {
      const over = Math.max(0, Math.abs(x) - (SW / 2 - corner));
      return SH / 2 - corner + Math.sqrt(Math.max(0, corner ** 2 - over ** 2));
    },
    columns = [...Array(41)]
      .map((_, i) => (i / 40 - 0.5) * SW)
      .concat(
        [0.25, 0.5, 0.75].flatMap((q) =>
          [q, -q].map((e) => Math.sign(e) * (SW / 2 - corner * Math.abs(e))),
        ),
        [SW / 2 - corner, corner - SW / 2],
      );
  columns.sort((a, b) => a - b);
  const casing = new Kit(8, 1);
  for (let i = 1; i < columns.length; i++) {
    const [p, q] = [columns[i - 1], columns[i]];
    casing.add(
      new THREE.ExtrudeGeometry(
        new THREE.Shape([
          new THREE.Vector2(p, -half(p)),
          new THREE.Vector2(q, -half(q)),
          new THREE.Vector2(q, half(q)),
          new THREE.Vector2(p, half(p)),
        ]),
        { depth: 0.022, bevelEnabled: false },
      ),
      [0x0c0c0d, 0.4, 0.2],
      0,
      0,
      -0.024,
    );
  }
  const SCREEN = { y: 1.235, z: -0.4 };
  d.parts.push(curved(casing.make()).translate(0, SCREEN.y, SCREEN.z));
  bar(d, ALU, [0, 1.0, SCREEN.z - 0.1], [0, 1.25, SCREEN.z - 0.1], 0.018);
  bar(d, ALU, [0, 1.235, SCREEN.z - 0.1], [0, 1.235, SCREEN.z - 0.02], 0.03);
  d.box(ALU, 0.24, 0.01, 0.17, 0, 1.004, SCREEN.z - 0.07, 0.004);
  placed(k, d.make(), 0, FLOOR, DESK.z);
  const picture = session(),
    screen = new THREE.Mesh(
      curved(new THREE.PlaneGeometry(SW - 0.006, SH - 0.006, 40, 1)),
      new THREE.MeshBasicMaterial({ map: picture, transparent: true, color: 0xd5d5d5 }),
    );
  screen.position.set(0, SCREEN.y + FLOOR, DESK.z + SCREEN.z + 0.0012);
  const head = new THREE.Mesh(
    new THREE.PlaneGeometry(0.0016, SH * 0.88),
    new THREE.MeshBasicMaterial({ color: 0xf2f4f0 }),
  );
  head.position.set(0, -SH * 0.045, 0.002);
  screen.add(head);
  group.add(screen);

  // The chair: thick cushions of leather on a star of five wheels.
  const seat = new Kit(fine, 1),
    HIDE: Finish = [0x2b1d15, 0.48, 0, LEATHER];
  seat.add(cushion(0.54, 0.13, 0.52, 0.055, 0.022), HIDE, 0, 0.5, 0);
  const rest = cushion(0.52, 0.56, 0.13, 0.055, 0.02),
    rp = rest.attributes.position;
  for (let i = 0; i < rp.count; i++)
    rp.setZ(i, rp.getZ(i) - Math.abs(rp.getX(i)) ** 2 * 0.75 - 0.03 * Math.cos(rp.getY(i) * 7));
  rest.computeVertexNormals();
  seat.add(rest.rotateX(0.16), HIDE, 0, 0.9, 0.315);
  for (const s of [-1, 1]) {
    seat.add(cushion(0.085, 0.05, 0.33, 0.022, 0.005), HIDE, s * 0.335, 0.72, 0.03);
    bar(seat, ALU, [s * 0.335, 0.7, 0.05], [s * 0.3, 0.46, 0.08], 0.036, 0.014);
    bar(seat, ALU, [s * 0.3, 0.46, 0.08], [0, 0.42, 0.08], 0.036, 0.014);
  }
  bar(seat, ALU, [0, 0.42, 0.2], [0, 0.8, 0.4], 0.07, 0.016);
  bar(seat, STEEL, [0, 0.1, 0], [0, 0.44, 0], 0.028);
  seat.add(new THREE.CylinderGeometry(0.042, 0.05, 0.16, 24), MATT, 0, 0.17, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3,
      [x, z] = [Math.cos(a), Math.sin(a)];
    bar(seat, ALU, [x * 0.03, 0.115, z * 0.03], [x * 0.31, 0.075, z * 0.31], 0.038, 0.024);
    seat.add(
      new THREE.CylinderGeometry(0.029, 0.029, 0.04, 20).rotateZ(Math.PI / 2).rotateY(-a + 0.5),
      MATT,
      x * 0.31,
      0.03,
      z * 0.31,
    );
  }
  placed(k, seat.make(), 0.42, FLOOR + 0.012, DESK.z + 1.02, 0.55);

  // ——— The recording room.
  const from = LIVE.back,
    // Wedges of foam over the whole wall at the back, each tile turned against the next.
    tile = 0.461,
    foam = [
      [0x26282a, 0.98, 0],
      [0x1f3a29, 0.98, 0],
    ] as Finish[];
  for (let i = 0; i < 18; i++)
    for (let j = 0; j < 7; j++) {
      const lying = (i + j) % 2,
        f = foam[(i * 5 + j * 3) % 7 < 2 ? 1 : 0],
        n = 5,
        s = tile / n;
      for (let q = 0; q < n; q++) {
        const a = -tile / 2 + q * s,
          g = new THREE.BufferGeometry(),
          t = tile / 2,
          e = 0.066;
        // Two sloping sides; the ends meet the next tile.
        const v = [
            [a, -t, 0.012],
            [a + s / 2, -t, e],
            [a + s / 2, t, e],
            [a, t, 0.012],
            [a + s, -t, 0.012],
            [a + s, t, 0.012],
          ],
          tri = [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 0, 4, 1, 3, 2, 5];
        g.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(
            tri.flatMap((c) => v[c]),
            3,
          ),
        );
        g.computeVertexNormals();
        if (lying) g.rotateZ(Math.PI / 2);
        l.add(g, f, (i - 8.5) * tile, 0.32 + tile / 2 + j * tile, from);
      }
    }
  for (const side of [-1, 1]) {
    const x = side * LIVE.half,
      turn = (-side * Math.PI) / 2;
    // Slats of oak over black felt, and panels of cloth in between.
    for (const [a, b, slatted] of [
      [from + 0.55, from + 2.35, 1],
      [from + 2.4, from + 3.7, 0],
      [from + 3.75, from + 5.05, 1],
      [from + 5.1, WALL.far - 0.08, 0],
    ]) {
      if (slatted) {
        l.box(FELT, 0.012, 3.0, b - a, x - side * 0.006, 0.2, (a + b) / 2, 0);
        slats(l, OAK, x, -side, a, b, 0.2, 3.2);
      } else l.box(CREAM, 0.075, 2.98, b - a - 0.03, x - side * 0.038, 0.21, (a + b) / 2, 0.018);
    }
    // Round traps for the low notes in the far corners.
    l.add(
      new THREE.CylinderGeometry(
        0.42,
        0.42,
        3.3,
        40,
        1,
        false,
        side < 0 ? 0 : -Math.PI / 2,
        Math.PI / 2,
      ),
      FELT,
      x,
      1.67,
      from,
    );
    for (const y of [0.2, 3.2])
      l.add(
        new THREE.TorusGeometry(0.424, 0.012, 8, 24, Math.PI / 2)
          .rotateX(Math.PI / 2)
          .rotateY(side < 0 ? 0 : Math.PI * 1.0),
        OAK,
        x,
        y,
        from,
      );
    strip(
      1,
      0.008,
      0.008,
      from * -1 + WALL.far - 0.2,
      x - side * 0.09,
      3.27,
      (from + WALL.far) / 2,
    );
    glow(1, -from + WALL.far, -0.44, x, 3.26, (from + WALL.far) / 2, turn);
    const lit = new THREE.PlaneGeometry(-from + WALL.far, 1.2)
      .translate(0, -0.6, 0.082)
      .rotateY(turn);
    glows[1].push(lit.translate(x, 3.25, (from + WALL.far) / 2));
    // Panels of cloth beside the window.
    l.box(CREAM, 1.9, 2.98, 0.06, side * 3.1, 0.21, WALL.far - 0.03, 0.016);
  }
  cloud(l, 1, 2.2, 1.7, -2.1, 3.18, from + 2.2, 0.1);
  cloud(l, 1, 2.2, 1.7, 2.1, 3.18, from + 2.2, 0.1);
  cloud(l, 1, 3.4, 1.4, 0, 3.24, from + 4.6, -0.08);

  // The sofa, as long as the window and close against it.
  const sofa = new Kit(fine, 1),
    LONG = 3.5;
  sofa.box([0x3f2414, 0.45, 0, WOOD_X], LONG, 0.06, 0.74, 0, 0.09, 0, 0.012);
  for (const s of [-1, 1])
    for (const z of [-0.3, 0.3])
      sofa.add(
        new THREE.CylinderGeometry(0.022, 0.016, 0.09, 14),
        INK,
        s * (LONG / 2 - 0.12),
        0.045,
        z,
      );
  for (const i of [-1, 0, 1])
    sofa.add(cushion(LONG / 3 - 0.008, 0.25, 0.76, 0.075, 0.02), MOSS, (i * LONG) / 3, 0.272, 0);
  for (const [x, w, tilt, f] of [
    [-1.38, 0.44, 0.12, CREAM],
    [-1.02, 0.38, -0.1, [0x6b3a22, 0.95, 0, CLOTH]],
    [1.36, 0.44, -0.1, CREAM],
  ] as [number, number, number, Finish][])
    sofa.add(
      cushion(w, w * 0.86, 0.13, 0.05, 0.04)
        .rotateX(0.32)
        .rotateZ(tilt * 0.4),
      f,
      x,
      0.42 + w * 0.42,
      0.24,
    );
  placed(l, sofa.make(), 0, FLOOR, WALL.far - 0.45);

  /** A microphone on a boom, its head at `to` and looking at `aim`. */
  const mic = (
    foot: number[],
    high: number,
    to: number[],
    aim: number[],
    kind: 'big' | 'pencil' | 'hand' | 'kick',
  ) => {
    const s = new Kit(fine, 1);
    tripodStand(s, foot[0], foot[1], high, 0.27, foot[0], MATT);
    const top = [foot[0], high + FLOOR, foot[1]],
      dir = new THREE.Vector3(to[0] - top[0], to[1] - top[1], to[2] - top[2]).normalize(),
      tail = [top[0] - dir.x * 0.32, top[1] - dir.y * 0.32, top[2] - dir.z * 0.32];
    l.parts.push(s.make().translate(0, FLOOR, 0));
    bar(l, MATT, tail, to, 0.0085);
    bar(
      l,
      MATT,
      tail,
      [tail[0] + dir.x * 0.09, tail[1] + dir.y * 0.09, tail[2] + dir.z * 0.09],
      0.02,
    );
    l.add(new THREE.SphereGeometry(0.022, 12, 8), MATT, top[0], top[1], top[2]);
    const h = new Kit(fine, 1);
    if (kind === 'big') {
      // Upright, looking to +z: body, cage, and the elastic cradle around it.
      pot(
        h,
        [0xa7a59d, 0.35, 0.75],
        [
          [0, -0.1],
          [0.022, -0.1],
          [0.026, -0.092],
          [0.026, 0.01],
          [0, 0.01],
        ],
      );
      pot(
        h,
        [0x77767a, 0.5, 0.8, CLOTH],
        [
          [0.0275, 0.01],
          [0.0285, 0.03],
          [0.0285, 0.062],
          [0.018, 0.08],
          [0, 0.084],
        ],
      );
      h.add(
        new THREE.TorusGeometry(0.0285, 0.0022, 6, 28).rotateX(Math.PI / 2),
        CHROME,
        0,
        0.012,
        0,
      );
      for (const y of [-0.075, -0.015])
        h.add(new THREE.TorusGeometry(0.047, 0.003, 8, 30).rotateX(Math.PI / 2), INK, 0, y, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2,
          b = a + 0.39;
        bar(
          h,
          INK,
          [Math.cos(a) * 0.047, -0.075, Math.sin(a) * 0.047],
          [Math.cos(b) * 0.027, -0.045, Math.sin(b) * 0.027],
          0.0012,
        );
        bar(
          h,
          INK,
          [Math.cos(b) * 0.027, -0.045, Math.sin(b) * 0.027],
          [Math.cos(a) * 0.047, -0.015, Math.sin(a) * 0.047],
          0.0012,
        );
      }
    } else {
      // Lying along +z.
      const body = new Kit(fine, 1);
      if (kind === 'pencil')
        pot(
          body,
          [0x9c9b96, 0.35, 0.8],
          [
            [0, 0.075],
            [0.0095, 0.075],
            [0.0105, 0.07],
            [0.0105, -0.08],
            [0, -0.08],
          ].reverse(),
        );
      else {
        const r = kind === 'kick' ? 0.034 : 0.025;
        pot(body, MATT, [
          [0, -0.12],
          [0.011, -0.12],
          [0.015, 0],
          [r * 0.9, 0.022],
          [r, 0.03],
        ]);
        pot(
          body,
          [0x8b8c8e, 0.5, 0.8, CLOTH],
          [
            [r, 0.03],
            [r * 1.02, 0.05],
            [r * 0.7, 0.07],
            [0, 0.077],
          ],
        );
      }
      h.parts.push(body.make().rotateX(Math.PI / 2));
    }
    const g = h.make(),
      look = new THREE.Vector3(
        aim[0] - to[0],
        kind === 'big' ? 0 : aim[1] - to[1],
        aim[2] - to[2],
      ).normalize(),
      q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), look);
    l.parts.push(g.applyQuaternion(q).translate(to[0], to[1] + (kind === 'big' ? 0.05 : 0), to[2]));
    // The cable: down the stand and over the floor to the box on the wall.
    const end = [LIVE.half - 0.14, 0.34, from + 5.55 + cables++ * 0.05],
      r = Math.sin(foot[0] * 5) * 0.25;
    cord(
      l,
      INK,
      [
        [to[0], to[1] - 0.02, to[2]],
        [(to[0] + top[0]) / 2, (to[1] + top[1]) / 2 - 0.035, (to[2] + top[2]) / 2],
        [top[0] + 0.02, high * 0.75, top[2] + 0.015],
        [top[0] + 0.02, 0.24, top[2] + 0.02],
        [top[0] + 0.12, FLOOR + 0.006, top[2] + 0.12],
        [top[0] + (end[0] - top[0]) * 0.35, FLOOR + 0.006, top[2] + (end[2] - top[2]) * 0.55 + r],
        [top[0] + (end[0] - top[0]) * 0.75, FLOOR + 0.006, end[2] - r * 0.5],
        [end[0] - 0.12, FLOOR + 0.006, end[2]],
        [end[0], 0.16, end[2]],
        end,
      ],
      0.0045,
    );
  };
  let cables = 0;
  l.box([0x2a2b2d, 0.5, 0.3], 0.06, 0.13, 0.62, LIVE.half - 0.105, 0.33, from + 5.78, 0.006);

  // In the corner the grand piano, its tail towards the wall.
  const piano = { x: -2.05, z: from + 2.95, turn: 0.62 },
    ofPiano = (x: number, y: number, z: number) => {
      const [c, s] = [Math.cos(piano.turn), Math.sin(piano.turn)];
      return [piano.x + x * c + z * s, y, piano.z - x * s + z * c];
    };
  placed(l, grandPiano(fine), piano.x, FLOOR, piano.z, piano.turn);
  for (const [fx, fz, tx, tz] of [
    [1.25, -0.72, 0.42, -0.72],
    [1.02, -1.62, 0.12, -1.25],
  ]) {
    const f = ofPiano(fx, 0, fz);
    mic([f[0], f[2]], 1.42, ofPiano(tx, 1.33, tz), ofPiano(tx - 0.25, 0.9, tz), 'pencil');
  }

  // The drums on a carpet of their own.
  const drums = { x: 2.15, z: from + 2.05, turn: Math.PI - 0.42 },
    ofDrums = (x: number, y: number, z: number) => {
      const [c, s] = [Math.cos(drums.turn), Math.sin(drums.turn)];
      return [drums.x + x * c + z * s, y, drums.z - x * s + z * c];
    };
  rug(
    l,
    2.5,
    2.1,
    drums.x - 0.05,
    drums.z,
    drums.turn,
    [0x4c2018, 0.98, 0, CLOTH],
    [0x9b8c70, 0.98, 0, CLOTH],
  );
  placed(
    l,
    drumKit(coarse ? 14 : 20, [0x8a3c1a, 0.18, 0, WOOD_Y]),
    drums.x,
    FLOOR + 0.012,
    drums.z,
    drums.turn,
  );
  for (const [fx, fz, tx, ty, tz, ax, ay, az, kind, h] of [
    [-1.0, -0.5, -0.3, 1.78, 0.0, -0.3, 0.6, 0.1, 'pencil', 1.62],
    [1.12, -0.45, 0.45, 1.82, 0.05, 0.4, 0.6, 0.15, 'pencil', 1.62],
    [0.42, -0.98, 0.14, 0.3, -0.62, 0.1, 0.28, 0, 'kick', 0.32],
  ] as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    'pencil' | 'kick',
    number,
  ][]) {
    const f = ofDrums(fx, 0, fz);
    mic([f[0], f[2]], h, ofDrums(tx, ty, tz), ofDrums(ax, ay, az), kind);
  }

  // Between them the cello on its stand, with a chair and a music stand.
  const cx = 0.12,
    cz = from + 1.35;
  l.parts.push(
    violin(fine, 2.12)
      .rotateX(-0.13)
      .translate(0, 0.31, 0.02)
      .rotateY(0.12)
      .translate(cx, FLOOR, cz),
  );
  tripodStand(l, cx, cz - 0.14, 0.78, 0.3, 0.52, MATT);
  for (const s of [-1, 1])
    bar(l, MATT, [cx, 0.72, cz - 0.14], [cx + s * 0.13, 0.7, cz - 0.02], 0.009);
  mic([cx + 0.72, cz + 0.62], 0.98, [cx + 0.2, 0.86, cz + 0.52], [cx, 0.75, cz], 'big');
  const chair = new Kit(fine, 1);
  chair.add(cushion(0.44, 0.06, 0.42, 0.026, 0.008), [0x1a1816, 0.55, 0, LEATHER], 0, 0.455, 0);
  chair.box([0x5c3a20, 0.45, 0, WOOD_X], 0.4, 0.17, 0.016, 0, 0.7, 0.225, 0.007);
  for (const s of [-1, 1]) {
    bar(chair, INK, [s * 0.19, 0, 0.22], [s * 0.18, 0.86, 0.235], 0.01);
    bar(chair, INK, [s * 0.19, 0, -0.19], [s * 0.18, 0.43, -0.17], 0.01);
    bar(chair, INK, [s * 0.18, 0.42, -0.18], [s * 0.18, 0.42, 0.22], 0.01);
  }
  placed(l, chair.make(), cx - 0.72, FLOOR, cz + 0.12, -2.6);

  // To the right of the window: cajon and djembes, each with its microphone.
  placed(l, cajon(fine), 2.55, FLOOR, from + 4.35, -0.55);
  mic([1.72, from + 4.85], 0.5, [2.18, 0.36, from + 4.78], [2.55, 0.28, from + 4.35], 'hand');
  placed(l, djembe(fine), 3.25, FLOOR, from + 4.15);
  placed(l, djembe(fine, 0.84, 0x7a4a22), 3.5, FLOOR, from + 4.72, 0.5);
  mic([3.62, from + 3.55], 1.02, [3.3, 0.86, from + 3.92], [3.25, 0.6, from + 4.15], 'pencil');
  // To the left: a voice, with its screen, headphones over the boom.
  const vx = -2.95,
    vz = from + 5.1;
  mic([vx - 0.42, vz - 0.3], 1.5, [vx, 1.52, vz], [vx + 0.6, 1.52, vz - 0.7], 'big');
  l.add(
    new THREE.TorusGeometry(0.075, 0.004, 8, 40).rotateY(0.7 + Math.PI / 2 + Math.PI / 4),
    MATT,
    vx + 0.1,
    1.61,
    vz - 0.12,
  );
  l.add(
    new THREE.CircleGeometry(0.074, 32).rotateY(2.43),
    [0x1b1b1c, 0.9, 0, CLOTH],
    vx + 0.1,
    1.61,
    vz - 0.12,
  );
  l.add(
    new THREE.CircleGeometry(0.074, 32).rotateY(2.43 - Math.PI),
    [0x1b1b1c, 0.9, 0, CLOTH],
    vx + 0.1,
    1.61,
    vz - 0.12,
  );
  cord(
    l,
    MATT,
    [
      [vx + 0.1, 1.535, vz - 0.12],
      [vx + 0.07, 1.42, vz - 0.06],
      [vx - 0.1, 1.4, vz - 0.05],
      [vx - 0.4, 1.3, vz - 0.3],
    ],
    0.004,
  );
  headphones(l, vx - 0.42, 1.42, vz - 0.22, 0.6);

  // ——— Meshes: everything in a quarter of a room in one, so that what is out of sight costs nothing.
  const players: THREE.Mesh[] = [];
  for (const [kit, room] of [
    [k, group],
    [l, live],
  ] as [Kit, THREE.Group][]) {
    const middle = room === live ? (WALL.far + LIVE.back) / 2 : DESK.z,
      corners: THREE.BufferGeometry[][] = [[], [], [], []];
    for (const part of kit.parts) {
      part.computeBoundingBox();
      const { min, max } = part.boundingBox!;
      corners[(min.x + max.x > 0 ? 1 : 0) + (min.z + max.z > middle * 2 ? 2 : 0)].push(part);
    }
    for (const parts of corners) {
      kit.parts = parts;
      const one = new THREE.Mesh(kit.make(), metal);
      one.castShadow = one.receiveShadow = true;
      if (room === live) players.push(one);
      room.add(one);
    }
  }
  const wash = (opacity: number) =>
      new THREE.MeshBasicMaterial({
        map: fade,
        color: 0xffc98a,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a4).multiplyScalar(1.7) }),
    soft = paint(128, 128, (x) => {
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
    });
  [group, live].forEach((room, i) => {
    const falls = new THREE.Mesh(mergeGeometries(glows[i])!, wash(i ? 0.2 : 0.16)),
      lines = new THREE.Mesh(mergeGeometries(strips[i])!, bulb),
      over = new THREE.Mesh(
        mergeGeometries(halos[i])!,
        new THREE.MeshBasicMaterial({
          map: soft,
          color: 0xffcf96,
          transparent: true,
          opacity: i ? 0.42 : 0.36,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
    falls.renderOrder = over.renderOrder = 1;
    room.add(falls, lines, over);
  });
  // The soft dark under everything that stands on the floor.
  const shades: THREE.BufferGeometry[][] = [[], []];
  const shade = (room: number, w: number, d: number, x: number, z: number, turn = 0) =>
    shades[room].push(
      new THREE.PlaneGeometry(w, d)
        .rotateX(-Math.PI / 2)
        .rotateY(turn)
        .translate(x, FLOOR + 0.0145, z),
    );
  shade(0, 3, 1.9, 0, DESK.z);
  shade(0, 1.1, 1.1, 0.42, DESK.z + 1.02);
  shade(0, 1.1, 2.6, HALF - 0.38, -3.05);
  shade(0, 0.9, 1.3, -HALF + 0.5, -2.75);
  shade(0, 0.9, 0.9, -HALF + 0.42, -1.42);
  for (const s of [-1, 1]) shade(0, 0.95, 1, s * 2.63, WALL.near + 0.42);
  {
    const [x, , z] = ofPiano(-0.05, 0, -0.95);
    shade(1, 2.1, 2.9, x, z, piano.turn);
    const [bx, , bz] = ofPiano(0, 0, 0.36);
    shade(1, 1.1, 0.7, bx, bz, piano.turn);
  }
  shade(1, 2.4, 1.9, drums.x, drums.z, drums.turn);
  shade(1, 4.1, 1.25, 0, WALL.far - 0.45);
  shade(1, 0.75, 0.75, 2.55, from + 4.35);
  shade(1, 0.6, 0.6, 3.25, from + 4.15);
  shade(1, 0.5, 0.5, 3.5, from + 4.72);
  shade(1, 0.9, 0.9, cx, cz);
  shade(1, 0.8, 0.8, cx - 0.72, cz + 0.12);
  [group, live].forEach((room, i) => {
    const dark = new THREE.Mesh(
      mergeGeometries(shades[i])!,
      new THREE.MeshBasicMaterial({
        map: soft,
        color: 0x000000,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    room.add(dark);
  });
  // Mirrors in other rooms and the polished floor of the hall leave the far room out.
  live.traverse((o) => o.layers.set(1));

  // What can be pressed: the window, and the desk.
  const none = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
    gate = new THREE.Mesh(new THREE.CircleGeometry(ROUND_WINDOW.frame, 32), none),
    work = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 1.2), none);
  gate.position.set(0, ROUND_WINDOW.y, middle);
  work.position.set(0, 0.95, DESK.z);
  group.add(gate, work);

  let rolled = 0;
  return {
    group,
    live,
    metal,
    glass,
    gate,
    work,
    /** Where the lamps hang: over the desk, by the window, over the instruments. */
    lamps: {
      desk: [
        new THREE.Vector3(1.1, 3.55, DESK.z + 1.3),
        new THREE.Vector3(-0.1, 0.6, DESK.z - 0.3),
      ],
      stage: [
        new THREE.Vector3(0.3, 3.6, WALL.far - 2.2),
        new THREE.Vector3(-0.1, 0.3, from + 2.5),
      ],
      fill: new THREE.Vector3(-0.5, 2.9, DESK.z + 0.5),
      room: new THREE.Vector3(0.1, 2.75, from + 3.6),
    },
    /** The middle of the screen, for a look from close by. */
    screen: new THREE.Vector3(0, SCREEN.y + FLOOR - 0.03, DESK.z + SCREEN.z),
    /** The window: shut at 0, out of the way at 1. */
    roll(to: number) {
      if (to === rolled) return;
      rolled = to;
      const x = to * (R * 2 + 0.08);
      leaf.position.x = x;
      turning.rotation.z = -x / R;
    },
    /** Only under the lamp that hangs over them do the instruments throw shadows. */
    shade(on: boolean) {
      for (const one of players) one.castShadow = on;
    },
    run(time: number) {
      if (still) return;
      const x = -SW * 0.34 + ((time * 0.012) % 1) * SW * 0.82;
      head.position.set(
        Math.sin(x / bend) * bend,
        -SH * 0.045,
        bend - Math.cos(x / bend) * bend + 0.002,
      );
    },
    dispose() {
      for (const map of [picture, fade, soft]) map.dispose();
      gleam.material.map?.dispose();
    },
  };
}
