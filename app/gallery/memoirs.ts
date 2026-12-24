import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Memoir } from '@/lib/memoir-types';
import { FRAMES } from './album';
import { dice } from './bookcase';
import { antenna, DEEP, models, screenMaterial, SHEET, SHOW, tube } from './televisions';
import { ketapang, leafColor, leafMaterial, leafShape } from './tree';
import { clayCoat, clayMaps, clayTone } from './yard';

// The Memoirs room: a plain square room whose walls are stacked with old televisions, and in the
// middle, in a ring of brick, a ketapang kencana whose leaves cover the ceiling. Seen from the
// doorway (z = 0) the room lies along -z.

const HALF = 3.6,
  FRONT = -0.36,
  HIGH = 4.15,
  RING = { r: 1.12, h: 0.33 };
/** The middle of the room, where the tree stands. */
export const MIDDLE = FRONT - HALF;
/** How far from the tree one walks around it. */
export const STROLL = 2.5;

/** Cement tiles as in an old house: cream and grey-green, worn by many feet. */
function tiles() {
  const size = 1024,
    one = size / 8,
    c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d')!,
    roll = dice(515);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const k = 0.9 + roll() * 0.16,
        base = (i + j) % 2 ? [104, 116, 96] : [201, 186, 153];
      x.fillStyle = `rgb(${base.map((v) => v * k).join()})`;
      x.fillRect(i * one, j * one, one, one);
      for (let n = 0; n < 60; n++) {
        const v = roll() < 0.5 ? 255 : 30;
        x.fillStyle = `rgba(${v},${v},${v * 0.9},${roll() * 0.07})`;
        x.beginPath();
        x.ellipse(
          (i + roll()) * one,
          (j + roll()) * one,
          2 + roll() * 16,
          1 + roll() * 9,
          roll() * 3,
          0,
          7,
        );
        x.fill();
      }
      x.strokeStyle = 'rgba(40,36,28,.75)';
      x.lineWidth = 2.5;
      x.strokeRect(i * one, j * one, one, one);
    }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / 2.4, 1 / 2.4);
  map.anisotropy = 8;
  return map;
}

/** The test card in the last cell of the sheet. */
function testCard(x: CanvasRenderingContext2D, w: number, h: number) {
  x.fillStyle = '#5d6a66';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = '#d9d3c2';
  x.lineWidth = w / 200;
  for (let i = 1; i < 12; i++) {
    x.beginPath();
    x.moveTo((i * w) / 12, 0);
    x.lineTo((i * w) / 12, h);
    x.moveTo(0, (i * h) / 9);
    x.lineTo(w, (i * h) / 9);
    x.stroke();
  }
  x.save();
  x.beginPath();
  x.arc(w / 2, h / 2, h * 0.42, 0, 7);
  x.clip();
  x.fillStyle = '#e9e2cf';
  x.fillRect(0, 0, w, h);
  ['#c9b83e', '#4fa7a8', '#4d9a4a', '#a6509a', '#b8402f', '#3a4c9c'].forEach((color, i) => {
    x.fillStyle = color;
    x.fillRect(w / 2 + (i - 3) * h * 0.14, h * 0.2, h * 0.14, h * 0.2);
  });
  x.fillStyle = '#1b1d1a';
  x.fillRect(0, h * 0.42, w, h * 0.17);
  x.fillStyle = '#f3f0e8';
  x.font = `600 ${h * 0.085}px 'Hanken Grotesk', sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('WINDS SPACE', w / 2, h * 0.51);
  x.restore();
}

type Spot = {
  at: THREE.Vector3;
  /** Which way it faces. */
  turn: number;
  w: number;
  h: number;
};
const picture = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = fail;
    image.src = src;
  });

export function memoirs(
  timber: THREE.MeshStandardMaterial,
  coat: THREE.MeshStandardMaterial,
  coarse: boolean,
  still: boolean,
) {
  const group = new THREE.Group(),
    air = { value: 0 },
    o = new THREE.Object3D(),
    c = new THREE.Color();
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Four walls, a ceiling, and the tiles.
  const plain = (w: number, h: number) => {
    const g = new THREE.PlaneGeometry(w, h),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    return g;
  };
  for (const [turn, x, z] of [
    [0, 0, MIDDLE - HALF],
    [Math.PI / 2, -HALF, MIDDLE],
    [-Math.PI / 2, HALF, MIDDLE],
  ])
    put(plain(HALF * 2, HIGH), coat, x, HIGH / 2, z).rotation.y = turn;
  const door = new THREE.Shape()
    .moveTo(-HALF, 0)
    .lineTo(-1.25, 0)
    .lineTo(-1.25, 2.34)
    .quadraticCurveTo(-1.25, 2.78, -0.81, 2.78)
    .lineTo(0.81, 2.78)
    .quadraticCurveTo(1.25, 2.78, 1.25, 2.34)
    .lineTo(1.25, 0)
    .lineTo(HALF, 0)
    .lineTo(HALF, HIGH)
    .lineTo(-HALF, HIGH);
  put(new THREE.ShapeGeometry(door), coat, 0, 0, FRONT);
  put(
    plain(HALF * 2, HALF * 2),
    new THREE.MeshStandardMaterial({ color: 0x24301a, roughness: 1 }),
    0,
    HIGH,
    MIDDLE,
  ).rotation.x = Math.PI / 2;
  const floor = put(
    plain(HALF * 2, HALF * 2 + 0.2),
    // Polished: a little of the mirror underneath still shows.
    new THREE.MeshStandardMaterial({
      map: tiles(),
      roughness: 0.5,
      transparent: true,
      opacity: 0.86,
    }),
    0,
    0.006,
    MIDDLE + 0.1,
  );
  floor.rotation.x = -Math.PI / 2;

  // The televisions, stacked in columns along every wall.
  const kinds = models(),
    roll = dice(1987),
    screens: Spot[] = [],
    // Those that make room when a painting comes to hang there.
    behind: number[] = [],
    bodies = kinds.map(() => [] as { m: THREE.Matrix4; color: number; frame: number }[]),
    ears: { m: THREE.Matrix4; frame: number }[] = [],
    frames: (Spot & { max: { w: number; h: number } })[] = [];
  const plastics = [
    0xc4552f, 0xd9a03c, 0x4f8a86, 0xe2d6bd, 0xe2d6bd, 0x8f2f26, 0x3c3a37, 0x3c3a37, 0x9aa08f,
  ];
  const woods = [0xffffff, 0xe8c9a8, 0xb98f70, 0xffdcb4];
  const stack = (
    // The middle of a wall, which way it faces, and from where to where it is filled.
    x: number,
    z: number,
    turn: number,
    from: number,
    to: number,
    columns: number,
    arty: number[],
  ) => {
    const widths = Array.from({ length: columns }, (_, i) =>
        arty.includes(i) ? 1.32 : 0.86 + roll() * 0.34,
      ),
      sum = widths.reduce((a, b) => a + b, 0);
    let along = from;
    widths.forEach((share, i) => {
      const wide = (share / sum) * (to - from),
        mid = along + wide / 2,
        spot = (off: number, side = 0) =>
          new THREE.Vector3(
            x + Math.cos(turn) * (mid + side) + Math.sin(turn) * off,
            0,
            z - Math.sin(turn) * (mid + side) + Math.cos(turn) * off,
          );
      along += wide;
      const frame = arty.includes(i) ? frames.length : -1,
        top = 2.8 + roll() * 0.45;
      let y = 0,
        before = -1,
        hung = false;
      while (y < top - 0.35) {
        let k = Math.floor(roll() * kinds.length);
        if (k === before) k = (k + 1) % kinds.length;
        before = k;
        const kind = kinds[k],
          size = Math.min(1.12, wide) * (0.9 + roll() * 0.085),
          off = DEEP * size + 0.03 + roll() * 0.09,
          skew = (roll() - 0.5) * 0.09,
          at = spot(off, (roll() - 0.5) * Math.max(0, wide - size) * 0.7).setY(y);
        if (y + kind.high * size > 3.42) break;
        const mine = frame >= 0 && hung ? frame : -1;
        o.position.copy(at);
        o.rotation.set(0, turn + skew, 0);
        o.scale.setScalar(size);
        o.updateMatrix();
        bodies[k].push({
          m: o.matrix.clone(),
          color: kind.wooden
            ? woods[Math.floor(roll() * woods.length)]
            : plastics[Math.floor(roll() * plastics.length)],
          frame: mine,
        });
        const s = kind.screen;
        screens.push({
          at: new THREE.Vector3(s.x, s.y, -0.004).applyMatrix4(o.matrix),
          turn: turn + skew,
          w: s.w * size,
          h: s.h * size,
        });
        behind.push(mine);
        y += kind.high * size;
        if (frame >= 0 && !hung) {
          hung = true;
          frames.push({
            at: spot(0.03).setY((y + 0.1 + 2.85) / 2),
            turn,
            w: 0,
            h: 0,
            max: { w: wide - 0.2, h: 2.85 - y - 0.22 },
          });
        }
        if (y >= top - 0.35 && roll() < 0.6) {
          o.position.copy(at).setY(y);
          o.position.addScaledVector(
            new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)),
            -DEEP * size * 0.5,
          );
          o.rotation.y = turn + (roll() - 0.5) * 0.8;
          o.updateMatrix();
          ears.push({ m: o.matrix.clone(), frame: mine });
        }
      }
    });
  };
  const near = HALF - 0.62;
  stack(0, MIDDLE - HALF, 0, -HALF + 0.04, HALF - 0.04, 7, [1, 5]);
  stack(-HALF, MIDDLE, Math.PI / 2, -HALF + 0.06, near, 6, [1, 4]);
  stack(HALF, MIDDLE, -Math.PI / 2, -near, HALF - 0.06, 6, [1, 4]);
  stack(0, FRONT, Math.PI, -near, -1.4, 2, []);
  stack(0, FRONT, Math.PI, 1.4, near, 2, []);

  const metal: THREE.MeshStandardMaterial[] = [],
    trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.1 }),
    plastic = new THREE.MeshStandardMaterial({ roughness: 0.45 }),
    cabinet = timber.clone();
  cabinet.roughness = 0.42;
  metal.push(trim, plastic, cabinet);
  // What stands where a painting hangs is sunk into the ground.
  const sunk = new THREE.Matrix4().makeTranslation(0, -60, 0);
  const sets: { mesh: THREE.InstancedMesh; all: { m: THREE.Matrix4; frame: number }[] }[] = [];
  const crowd = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    all: { m: THREE.Matrix4; frame: number; color?: number }[],
    tinted = false,
  ) => {
    const mesh = new THREE.InstancedMesh(geometry, material, all.length);
    all.forEach((one, i) => {
      mesh.setMatrixAt(i, one.m);
      if (tinted) mesh.setColorAt(i, c.setHex(one.color!));
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    sets.push({ mesh, all });
    return mesh;
  };
  kinds.forEach((kind, k) => {
    crowd(kind.body, kind.wooden ? cabinet : plastic, bodies[k], true);
    crowd(kind.trim, trim, bodies[k]);
  });
  crowd(antenna(), trim, ears);

  // One sheet with every small picture, and one mesh for all the glass.
  const sheet = document.createElement('canvas');
  sheet.width = coarse ? 1024 : 2048;
  sheet.height = (sheet.width / SHEET.across) * 0.75 * SHEET.down;
  const pen = sheet.getContext('2d')!,
    cell = { w: sheet.width / SHEET.across, h: sheet.height / SHEET.down },
    room = SHEET.across * SHEET.down - 1,
    prints = new THREE.CanvasTexture(sheet);
  prints.colorSpace = THREE.SRGBColorSpace;
  prints.anisotropy = 4;
  pen.fillStyle = '#0a0b0a';
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.save();
  pen.translate((SHEET.across - 1) * cell.w, (SHEET.down - 1) * cell.h);
  testCard(pen, cell.w, cell.h);
  pen.restore();
  const glass = screenMaterial(prints),
    blank = new THREE.DataTexture(new Uint8Array([8, 9, 8, 255]), 1, 1);
  blank.needsUpdate = true;
  glass.uniforms.film.value = glass.uniforms.close.value = blank;
  const show = new THREE.InstancedBufferAttribute(new Float32Array(screens.length * 4), 4),
    pane = tube();
  pane.setAttribute('show', show);
  const panes = new THREE.InstancedMesh(pane, glass, screens.length);
  const placed = screens.map(({ at, turn, w, h }, i) => {
    o.position.copy(at);
    o.rotation.set(0, turn, 0);
    o.scale.set(w, h, w);
    o.updateMatrix();
    panes.setMatrixAt(i, o.matrix);
    // Every fourth set or so shows no picture: snow, colour bars, the test card, or nothing.
    const idle = [SHOW.off, SHOW.snow, SHOW.off, room, SHOW.bars, SHOW.off, SHOW.snow];
    const mute = i % 4 === 2;
    show.setXYZW(i, mute ? idle[((i - 2) / 4) % idle.length] : SHOW.snow, -9, roll(), 0);
    return { m: o.matrix.clone(), frame: behind[i], mute, next: 0 };
  });
  panes.computeBoundingSphere();
  group.add(panes);
  sets.push({ mesh: panes, all: placed });

  // The paintings, each in a frame made to its size.
  const canvases = frames.map((one) => {
    const g = new THREE.Group();
    g.position.copy(one.at);
    g.rotation.y = one.turn;
    g.visible = false;
    group.add(g);
    return g;
  });

  // Earth, bricks around it, and the tree.
  const clay = clayMaps(coarse ? 256 : 512);
  {
    const g = new THREE.RingGeometry(0.001, RING.r - 0.03, 48, 12),
      p = g.attributes.position,
      uv = g.attributes.uv,
      color = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        lump = Math.sin(x * 17 + y * 5) * Math.sin(y * 19 - x * 3) * 0.012;
      p.setZ(i, 0.09 * (1 - (x * x + y * y) / RING.r ** 2) + lump);
      uv.setXY(i, x * 1.6, y * 1.6);
      c.setHex(0x5a3d28).multiplyScalar(0.8 + lump * 14 + (Math.sin(x * 7 - y * 11) + 1) * 0.08);
      c.toArray(color, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.computeVertexNormals();
    put(
      g,
      new THREE.MeshStandardMaterial({
        ...clay,
        normalScale: new THREE.Vector2(1.6, 1.6),
        vertexColors: true,
        roughness: 1,
      }),
      0,
      RING.h - 0.075,
      MIDDLE,
    ).rotation.x = -Math.PI / 2;
  }
  {
    const long = 0.215,
      high = 0.058,
      gap = 0.012,
      rows = 4,
      count = Math.floor((Math.PI * 2 * RING.r) / (long + gap)),
      heads = Math.floor((Math.PI * 2 * RING.r) / 0.1),
      coatOf = clayCoat(clay),
      // Its uv in metres of clay, as on the front of the house: (across, along) the face on show.
      course = (many: number, u: number, v: number) => {
        const g = new RoundedBoxGeometry(1, 1, 1, 2, 0.05),
          uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
        const mesh = new THREE.InstancedMesh(g, coatOf, many);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
      },
      lying = course(rows * count, 0.35, 0.1),
      across = course(heads, 0.15, 0.33);
    const lay = (
      to: THREE.InstancedMesh,
      n: number,
      a: number,
      y: number,
      w: number,
      h: number,
      d: number,
    ) => {
      o.position.set(Math.sin(a) * RING.r, y, MIDDLE + Math.cos(a) * RING.r);
      o.rotation.set((roll() - 0.5) * 0.02, a + (roll() - 0.5) * 0.03, (roll() - 0.5) * 0.02);
      o.scale.set(w, h, d);
      o.updateMatrix();
      to.setMatrixAt(n, o.matrix);
      to.setColorAt(n, clayTone((to === across ? 500 : 0) + n * 3.1 + 40));
    };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < count; i++)
        lay(
          lying,
          j * count + i,
          ((i + (j % 2) / 2) / count) * Math.PI * 2,
          (j + 0.5) * (high + gap),
          long,
          high,
          0.105,
        );
    // The last course lies across, its short ends outwards.
    const cap = rows * (high + gap);
    for (let i = 0; i < heads; i++)
      lay(across, i, (i / heads) * Math.PI * 2, cap + 0.027, 0.09, 0.056, 0.2);
    put(
      new THREE.LatheGeometry(
        [
          [RING.r - 0.06, 0.01],
          [RING.r + 0.042, 0.01],
          [RING.r + 0.042, cap + 0.005],
          [RING.r + 0.08, cap + 0.045],
          [RING.r - 0.08, cap + 0.045],
          [RING.r - 0.08, 0.01],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        64,
      ),
      new THREE.MeshStandardMaterial({ color: 0xb7a58a, roughness: 1, side: THREE.DoubleSide }),
      0,
      0,
      MIDDLE,
    );
  }
  const tree = ketapang(HALF - 0.03, HIGH, RING.h, air, coarse);
  tree.position.z = MIDDLE;
  group.add(tree);
  // A few plants at its foot, pebbles, and leaves that have come down.
  // Grass and young shoots: blades that bend outwards from one root.
  const tuft = mergeGeometries(
      Array.from({ length: 22 }, (_, i) =>
        leafShape(0.2 + roll() * 0.16, 0.5 + roll() * 1.6)
          .scale(i % 4 ? 0.26 : 0.42, 1, 0.8)
          .rotateY(i * 2.4 + roll()),
      ),
    ),
    plants = new THREE.InstancedMesh(tuft, leafMaterial(air), 15);
  tuft.computeVertexNormals();
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + roll(),
      r = 0.4 + Math.sqrt(roll()) * 0.55;
    o.position.set(Math.sin(a) * r, RING.h - 0.07 + 0.09 * (1 - r * r), MIDDLE + Math.cos(a) * r);
    o.rotation.set(0, roll() * 7, 0);
    o.scale.setScalar(0.45 + roll() * 0.6);
    o.updateMatrix();
    plants.setMatrixAt(i, o.matrix);
    plants.setColorAt(i, leafColor(roll, 0, c));
  }
  plants.castShadow = plants.receiveShadow = true;
  const pebbles = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    70,
  );
  for (let i = 0; i < 70; i++) {
    const a = roll() * 7,
      r = 0.25 + Math.sqrt(roll()) * 0.72,
      s = 0.012 + roll() * 0.022;
    o.position.set(Math.sin(a) * r, RING.h - 0.07 + 0.09 * (1 - r * r), MIDDLE + Math.cos(a) * r);
    o.rotation.set(roll() * 3, roll() * 3, 0);
    o.scale.set(s, s * 0.6, s * 0.8);
    o.updateMatrix();
    pebbles.setMatrixAt(i, o.matrix);
    pebbles.setColorAt(i, c.setHex(0x9c9484).multiplyScalar(0.6 + roll() * 0.6));
  }
  pebbles.receiveShadow = true;
  const FALLEN = 46,
    FALLING = still ? 0 : 9,
    one = leafShape(0.1, 0.25).translate(0, 0, -0.05);
  one.computeVertexNormals();
  const litter = new THREE.InstancedMesh(one, leafMaterial({ value: 0 }), FALLEN + FALLING);
  for (let i = 0; i < FALLEN + FALLING; i++) {
    const a = roll() * 7,
      inside = i % 2 === 0,
      r = inside ? 0.25 + roll() * 0.7 : 1.35 + roll() * 1.1;
    o.position.set(
      Math.sin(a) * r,
      inside ? RING.h - 0.055 + 0.09 * (1 - r * r) : 0.012,
      MIDDLE + Math.cos(a) * r,
    );
    o.rotation.set((roll() - 0.5) * 0.4, roll() * 7, (roll() - 0.5) * 0.4);
    o.scale.setScalar(0.8 + roll() * 0.5);
    o.updateMatrix();
    litter.setMatrixAt(i, o.matrix);
    litter.setColorAt(i, leafColor(roll, 0.7, c));
  }
  litter.frustumCulled = false;
  group.add(plants, pebbles, litter);
  const drops = Array.from({ length: FALLING }, () => ({
    a: roll() * 7,
    r: 0.5 + roll() * 2,
    t: roll() * 14,
    long: 9 + roll() * 7,
  }));

  // What is on.
  let reel: Memoir[] = [],
    art: Memoir[] = [],
    turnOf = 0,
    clock = 0,
    asked = false,
    close: { spot: number; item: number } | null = null,
    call = 0;
  const cells = new Map<number, number>(),
    tuned = new Array<number>(screens.length).fill(-1);
  const set = (i: number, kind: number, flash = true) => {
    show.setX(i, kind);
    show.setY(i, still || !flash ? -9 : clock);
    show.needsUpdate = true;
  };
  const wanted = () =>
    reel.map((one, i) => ({ one, i })).filter(({ one, i }) => one.type === 'video' || cells.has(i));
  /** Puts the next item on a television; films only where a film is already running. */
  const change = (i: number) => {
    const all = wanted();
    if (!all.length) return;
    // Not what a neighbour is showing, as long as there is something else.
    const around = placed
      .map((_, k) => k)
      .filter((k) => k !== i && screens[k].at.distanceTo(screens[i].at) < 1.7)
      .map((k) => tuned[k]);
    around.push(tuned[i]);
    let tries = 0;
    while (tries++ < all.length && around.includes(all[turnOf % all.length].i)) turnOf++;
    const { one, i: item } = all[turnOf++ % all.length];
    tuned[i] = item;
    if (one.type === 'video') {
      if (film.item !== item && (film.item < 0 || clock - film.since > 14)) film.play(item);
      if (film.item === item) return set(i, SHOW.film);
      const small = cells.get(item);
      return set(i, small ?? SHOW.snow);
    }
    set(i, cells.get(item)!);
  };
  // A single film plays on the wall at a time, however many sets show it.
  const player = () => {
    const video = document.createElement('video');
    video.muted = video.loop = video.playsInline = true;
    video.preload = 'auto';
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.NoColorSpace;
    return { video, texture };
  };
  const film = {
    item: -1,
    since: 0,
    made: null as ReturnType<typeof player> | null,
    play(item: number) {
      const { video, texture } = (this.made ??= player());
      this.item = item;
      this.since = clock;
      video.onloadeddata = () => {
        glass.uniforms.film.value = texture;
        glass.uniforms.wide.value.x = video.videoWidth / video.videoHeight || 1.33;
      };
      video.src = reel[item].src;
      void video.play().catch(() => {});
    },
  };
  let near_: ReturnType<typeof player> | null = null,
    print: THREE.Texture | null = null;
  const drop = () => {
    call++;
    near_?.video.pause();
    print?.dispose();
    print = null;
    glass.uniforms.close.value = blank;
  };
  /** Shows an item in full on the television one stands in front of. */
  const tune = (item: number) => {
    if (!close || !reel.length) return;
    const at = (item + reel.length) % reel.length,
      { spot } = close,
      one = reel[at];
    drop();
    const mine = call;
    close.item = tuned[spot] = at;
    set(spot, SHOW.snow);
    const begin = clock,
      go = (texture: THREE.Texture, wide: number, moving: number) => {
        const wait = still ? 0 : Math.max(0, 0.35 - (clock - begin)) * 1000;
        setTimeout(() => {
          if (mine !== call || !close) return;
          glass.uniforms.close.value = texture;
          glass.uniforms.wide.value.y = wide || 1.33;
          glass.uniforms.moving.value = moving;
          set(spot, SHOW.close);
        }, wait);
      };
    if (one.type === 'video') {
      const { video, texture } = (near_ ??= player());
      video.onloadeddata = () => go(texture, video.videoWidth / video.videoHeight, 1);
      video.src = one.src;
      void video.play().catch(() => {});
    } else
      void picture(one.src)
        .then((image) => {
          if (mine !== call) return;
          print = new THREE.Texture(image);
          print.colorSpace = THREE.SRGBColorSpace;
          print.anisotropy = 4;
          print.needsUpdate = true;
          go(print, image.naturalWidth / image.naturalHeight, 0);
        })
        .catch(() => {});
  };

  const hang = () => {
    for (const { mesh, all } of sets) {
      all.forEach((one, i) => mesh.setMatrixAt(i, art[one.frame] ? sunk : one.m));
      mesh.instanceMatrix.needsUpdate = true;
    }
    canvases.forEach((g, i) => {
      g.visible = false;
      g.clear();
      const one = art[i];
      if (!one) return;
      const { max } = frames[i];
      void picture(one.src)
        .then((image) => {
          if (art[i] !== one) return;
          const ratio = image.naturalWidth / image.naturalHeight,
            edge = 0.075,
            w = Math.min(max.w - edge * 2, (max.h - edge * 2) * ratio),
            h = w / ratio,
            map = new THREE.Texture(image);
          map.colorSpace = THREE.SRGBColorSpace;
          map.anisotropy = 8;
          map.needsUpdate = true;
          Object.assign(frames[i], { w: w + edge * 2, h: h + edge * 2 });
          const canvas = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            // Lit a little by itself: the lamp is behind the leaves.
            new THREE.MeshStandardMaterial({
              map,
              roughness: 0.75,
              emissive: 0xffffff,
              emissiveMap: map,
              emissiveIntensity: 0.6,
            }),
          );
          canvas.position.z = 0.012;
          canvas.userData.frame = i;
          const s = new THREE.Shape()
            .moveTo(-w / 2 - edge, -h / 2 - edge)
            .lineTo(w / 2 + edge, -h / 2 - edge)
            .lineTo(w / 2 + edge, h / 2 + edge)
            .lineTo(-w / 2 - edge, h / 2 + edge);
          s.holes.push(
            new THREE.Path()
              .moveTo(-w / 2, -h / 2)
              .lineTo(-w / 2, h / 2)
              .lineTo(w / 2, h / 2)
              .lineTo(w / 2, -h / 2),
          );
          const frame = new THREE.Mesh(
            new THREE.ExtrudeGeometry(s, {
              depth: 0.025,
              bevelThickness: 0.014,
              bevelSize: 0.014,
              bevelOffset: -0.014,
              bevelSegments: 3,
            }),
            new THREE.MeshStandardMaterial({ color: 0x8c6a34, roughness: 0.45, metalness: 0.35 }),
          );
          frame.position.z = -0.01;
          frame.receiveShadow = canvas.receiveShadow = true;
          g.add(canvas, frame);
          g.visible = true;
        })
        .catch(() => {});
    });
  };
  const fetchPrints = () => {
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const mine = reel,
      done = () => {
        prints.needsUpdate = true;
        // The first pictures come on one after the other.
        placed.forEach((one, i) => {
          if (!one.mute && tuned[i] < 0) one.next = Math.min(one.next || 1e9, clock + roll() * 1.6);
        });
      };
    reel.slice(0, room).forEach((one, i) => {
      void picture(one.thumb)
        .then((image) => {
          if (reel !== mine) return;
          const k = Math.max(cell.w / image.naturalWidth, cell.h / image.naturalHeight),
            w = cell.w / k,
            h = cell.h / k;
          pen.drawImage(
            image,
            (image.naturalWidth - w) / 2,
            (image.naturalHeight - h) / 2,
            w,
            h,
            (i % SHEET.across) * cell.w,
            Math.floor(i / SHEET.across) * cell.h,
            cell.w,
            cell.h,
          );
          cells.set(i, i);
          clearTimeout(waiting);
          waiting = setTimeout(done, 120);
        })
        .catch(() => {});
    });
  };

  return {
    group,
    metal,
    /** The programme: what the televisions play, and what hangs between them. */
    fill(next: { reel: Memoir[]; art: Memoir[] }) {
      reel = next.reel;
      art = next.art.slice(0, FRAMES);
      cells.clear();
      tuned.fill(-1);
      film.item = -1;
      if (asked) {
        fetchPrints();
        hang();
      }
    },
    /** `power` runs from 0 to 1 as the guest comes near; the pictures are fetched on the way. */
    run(dt: number, power: number) {
      if (!asked && power > 0 && reel.length) {
        asked = true;
        fetchPrints();
        hang();
      }
      glass.uniforms.power.value = power;
      if (film.made && power < 0.05 !== film.made.video.paused && film.item >= 0) {
        if (power < 0.05) film.made.video.pause();
        else void film.made.video.play().catch(() => {});
      }
      if (still) {
        clock += dt;
        placed.forEach((one, i) => {
          if (one.next && clock > one.next) {
            one.next = 0;
            change(i);
          }
        });
        return;
      }
      clock += dt;
      glass.uniforms.time.value = clock;
      air.value = clock;
      placed.forEach((one, i) => {
        if (!one.next || clock < one.next || close?.spot === i) return;
        one.next = clock + 9 + Math.random() * 16;
        change(i);
      });
      drops.forEach((one, i) => {
        one.t = (one.t + dt) % one.long;
        const t = one.t / one.long,
          low = one.r < 1.05 ? RING.h : 0.02,
          down = Math.min(1, t * 1.35),
          wave = (1 - down) * 0.3;
        o.position.set(
          Math.sin(one.a) * one.r + Math.sin(one.t * 1.7 + i) * wave,
          2.7 + (low - 2.7) * down,
          MIDDLE + Math.cos(one.a) * one.r + Math.cos(one.t * 1.3 + i) * wave,
        );
        o.rotation.set(Math.sin(one.t * 2.1) * 0.8 * (1 - down), i + one.t * 0.6 * (1 - down), 0);
        o.scale.setScalar(Math.min(1, (1 - t) * 8, t * 12));
        o.updateMatrix();
        litter.setMatrixAt(FALLEN + i, o.matrix);
      });
      if (drops.length) litter.instanceMatrix.needsUpdate = true;
    },
    /** What the ray hits: a television, a painting (counted from `screens` on), or nothing. */
    seen(ray: THREE.Raycaster) {
      const hit = ray.intersectObjects([panes, ...canvases], true)[0];
      if (!hit) return null;
      if (hit.object === panes) return hit.instanceId ?? null;
      const frame = hit.object.userData.frame as number | undefined;
      return frame === undefined ? null : screens.length + frame;
    },
    screens: screens.length,
    /** The set to begin with: at eye level, opposite the door, and not behind a painting. */
    first() {
      let best = 0,
        least = 1e9;
      screens.forEach(({ at }, i) => {
        const off =
          Math.abs(at.x - 0.6) + Math.abs(at.y - 1.5) * 1.4 + (at.z - (MIDDLE - HALF)) * 2;
        if (off < least && !art[behind[i]]) {
          least = off;
          best = i;
        }
      });
      return best;
    },
    spot: (i: number): Spot | undefined =>
      i < screens.length ? screens[i] : frames[i - screens.length],
    /** Steps up to a television, or away from it; tells which item it shows. */
    approach(i: number | null): number | null {
      if (close) {
        const { spot, item } = close;
        close = null;
        drop();
        if (i !== spot) {
          set(spot, cells.get(item) ?? SHOW.snow);
          placed[spot].next = clock + 6;
          placed[spot].mute = false;
        }
      }
      if (i === null || i >= screens.length || !reel.length) return null;
      close = { spot: i, item: Math.max(0, tuned[i]) };
      tune(close.item);
      return close.item;
    },
    /** Another channel. */
    tune(item: number) {
      if (!close) return null;
      tune(item);
      return close.item;
    },
    dispose() {
      drop();
      film.made?.video.removeAttribute('src');
      near_?.video.removeAttribute('src');
      prints.dispose();
      blank.dispose();
    },
  };
}
