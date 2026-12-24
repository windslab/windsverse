import * as THREE from 'three';
import type { RoomId } from './rooms';

// The piece on show in each room, built from simple shapes: nothing to download.
type Tick = (time: number) => void;
export type Piece = { group: THREE.Group; tick?: Tick };

const mat = (color: number, roughness = 0.6, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const WHITE = 0xf1eee7,
  LEAF = 0x3f6b49,
  BLACK = 0x1b1c1a,
  BRASS = 0xb08d4f;

function add(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const lathe = (points: [number, number][]) =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    48,
  );

function cup(): Piece {
  const g = new THREE.Group(),
    china = mat(WHITE, 0.28, 0, { side: THREE.DoubleSide });
  add(
    g,
    lathe([
      [0, 0],
      [0.3, 0.01],
      [0.52, 0.07],
      [0.54, 0.09],
      [0.3, 0.05],
      [0, 0.04],
    ]),
    china,
    0,
    -0.4,
  );
  add(
    g,
    lathe([
      [0, 0],
      [0.17, 0],
      [0.19, 0.05],
      [0.3, 0.2],
      [0.36, 0.42],
      [0.37, 0.56],
      [0.345, 0.56],
      [0.33, 0.42],
      [0.27, 0.22],
      [0, 0.08],
    ]),
    china,
    0,
    -0.35,
  );
  const handle = add(g, new THREE.TorusGeometry(0.14, 0.032, 12, 32), china, 0.42, -0.02);
  handle.scale.set(0.9, 1.1, 1);
  add(g, new THREE.CircleGeometry(0.335, 40), mat(0x4a2c1a, 0.35), 0, 0.11).rotation.x =
    -Math.PI / 2;
  const foam = add(g, new THREE.TorusGeometry(0.16, 0.035, 8, 40), mat(0xd9b88c, 0.7), 0, 0.105);
  foam.rotation.x = Math.PI / 2;
  foam.scale.z = 0.2;
  // Three slow ribbons of steam.
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!,
    soft = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, '#fff');
  soft.addColorStop(1, '#fff0');
  x.fillStyle = soft;
  x.fillRect(0, 0, 64, 64);
  const wisp = new THREE.CanvasTexture(c);
  const steam = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.13, 0.7, 1, 12),
      new THREE.MeshBasicMaterial({
        map: wisp,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    m.position.set((i - 1) * 0.14, 0.55, 0);
    g.add(m);
    return m;
  });
  return {
    group: g,
    tick: (t) =>
      steam.forEach((m, i) => {
        const p = m.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const y = p.getY(k);
          p.setX(
            k,
            (k % 2 ? 0.09 : -0.09) * (1 - y * 0.8) +
              Math.sin(y * 7 - t * 1.3 + i * 2) * 0.05 * (y + 0.35),
          );
        }
        p.needsUpdate = true;
        m.material.opacity = 0.2 + 0.1 * Math.sin(t * 0.8 + i * 1.7);
      }),
  };
}

function books(): Piece {
  const g = new THREE.Group(),
    page = mat(0xe9dfc9, 0.9);
  const book = (w: number, h: number, d: number, color: number) => {
    const b = new THREE.Group(),
      cover = mat(color, 0.65);
    add(b, new THREE.BoxGeometry(w - 0.03, h - 0.03, d - 0.03), page, 0.012);
    add(b, new THREE.BoxGeometry(w, 0.018, d), cover, 0, h / 2);
    add(b, new THREE.BoxGeometry(w, 0.018, d), cover, 0, -h / 2);
    add(b, new THREE.BoxGeometry(0.018, h, d), cover, -w / 2);
    return b;
  };
  let y = -0.4;
  const pile: [number, number, number, number, number][] = [
    [0.86, 0.13, 0.6, LEAF, 0.1],
    [0.8, 0.1, 0.56, 0x8c3b2e, -0.16],
    [0.76, 0.15, 0.54, 0xd8cfbd, 0.24],
    [0.7, 0.09, 0.5, 0x22405a, -0.05],
  ];
  for (const [w, h, d, color, turn] of pile) {
    const b = book(w, h, d, color);
    b.position.y = y + h / 2;
    b.rotation.y = turn;
    y += h + 0.018;
    g.add(b);
  }
  // One left open on top.
  for (const side of [-1, 1]) {
    const leaf = add(g, new THREE.BoxGeometry(0.36, 0.035, 0.48), page, side * 0.175, y + 0.07);
    leaf.rotation.z = side * 0.2;
    const back = add(
      g,
      new THREE.BoxGeometry(0.38, 0.014, 0.51),
      mat(BLACK, 0.7),
      side * 0.18,
      y + 0.045,
    );
    back.rotation.z = side * 0.2;
  }
  return { group: g };
}

function photos(): Piece {
  const g = new THREE.Group();
  const scenes = [
    ['#e8b98a', '#7a4b3a'],
    ['#9fb79a', '#2f4a35'],
    ['#a9c1d4', '#33485c'],
    ['#e3cf9d', '#8a6a35'],
    ['#d9a7a0', '#5e3436'],
  ];
  const cards = scenes.map(([sky, land], i) => {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 190;
    const x = c.getContext('2d')!;
    x.fillStyle = '#f6f3ec';
    x.fillRect(0, 0, 160, 190);
    x.fillStyle = sky;
    x.fillRect(12, 12, 136, 136);
    x.fillStyle = '#fff6df';
    x.beginPath();
    x.arc(50 + i * 14, 58, 15, 0, 7);
    x.fill();
    x.fillStyle = land;
    x.beginPath();
    x.moveTo(12, 118 - i * 4);
    x.quadraticCurveTo(70, 78 + i * 6, 148, 112);
    x.lineTo(148, 148);
    x.lineTo(12, 148);
    x.fill();
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const face = mat(0xffffff, 0.7, 0, { map });
    const paper = mat(0xf6f3ec, 0.8);
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.012), [
      paper,
      paper,
      paper,
      paper,
      face,
      paper,
    ]);
    card.castShadow = true;
    const place = [
      [-0.5, 0.28],
      [0.02, 0.44],
      [0.52, 0.2],
      [-0.24, -0.26],
      [0.32, -0.34],
    ][i];
    card.position.set(place[0], place[1], (i % 2) * 0.16);
    card.rotation.z = [-0.09, 0.05, 0.1, 0.07, -0.08][i];
    g.add(card);
    add(
      g,
      new THREE.CylinderGeometry(0.003, 0.003, 3, 4),
      mat(0x777770),
      place[0],
      place[1] + 1.74,
      (i % 2) * 0.16,
    );
    return card;
  });
  return {
    group: g,
    tick: (t) => cards.forEach((c, i) => (c.rotation.y = Math.sin(t * 0.5 + i * 1.4) * 0.22)),
  };
}

function camera(): Piece {
  const g = new THREE.Group(),
    black = mat(BLACK, 0.55),
    metal = mat(0xc9c6bd, 0.3, 0.85),
    wood = mat(0x7a5232, 0.6);
  add(g, new THREE.BoxGeometry(0.78, 0.4, 0.26), black, 0, 0.3);
  add(g, new THREE.BoxGeometry(0.8, 0.1, 0.27), metal, 0, 0.53);
  add(g, new THREE.BoxGeometry(0.24, 0.13, 0.2), metal, 0, 0.63);
  const tube = (r: number, d: number, z: number, m: THREE.Material) =>
    (add(g, new THREE.CylinderGeometry(r, r, d, 40), m, 0, 0.29, z).rotation.x = Math.PI / 2);
  tube(0.185, 0.14, 0.18, metal);
  tube(0.165, 0.16, 0.28, black);
  add(g, new THREE.CircleGeometry(0.13, 32), mat(0x24405a, 0.08, 0.4), 0, 0.29, 0.362);
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.05, 24), metal, 0.28, 0.6);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 24), mat(0xa33a2c, 0.5), -0.27, 0.6);
  add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.08, 20), metal, 0, 0.06);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5,
      leg = add(
        g,
        new THREE.CylinderGeometry(0.02, 0.016, 1.62, 10),
        wood,
        Math.sin(a) * 0.3,
        -0.7,
        Math.cos(a) * 0.3,
      );
    leg.rotation.set(-Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36);
  }
  return { group: g };
}

function gramophone(): Piece {
  const g = new THREE.Group(),
    brass = mat(BRASS, 0.28, 0.9, { side: THREE.DoubleSide }),
    wood = mat(0x5a3a24, 0.5);
  add(g, new THREE.BoxGeometry(0.8, 0.22, 0.8), wood, 0, -0.29);
  add(g, new THREE.BoxGeometry(0.88, 0.04, 0.88), wood, 0, -0.39);
  const disc = add(
    g,
    new THREE.CylinderGeometry(0.34, 0.34, 0.018, 56),
    mat(0x111210, 0.32),
    0,
    -0.165,
  );
  for (const r of [0.31, 0.26, 0.21]) {
    const ring = add(disc, new THREE.TorusGeometry(r, 0.0025, 4, 56), mat(0x3a3b38, 0.4));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
  }
  add(disc, new THREE.CylinderGeometry(0.1, 0.1, 0.02, 32), mat(LEAF, 0.6), 0, 0.002);
  add(disc, new THREE.BoxGeometry(0.05, 0.004, 0.015), mat(WHITE), 0.055, 0.013);
  const neck = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, -0.13, 0.05),
    new THREE.Vector3(0.36, -0.06, -0.12),
    new THREE.Vector3(0.36, 0.2, -0.34),
    new THREE.Vector3(0.16, 0.34, -0.24),
  ]);
  add(g, new THREE.TubeGeometry(neck, 32, 0.026, 10), brass);
  const horn = add(
    g,
    lathe([
      [0.03, 0],
      [0.05, 0.15],
      [0.1, 0.32],
      [0.2, 0.48],
      [0.36, 0.6],
      [0.5, 0.66],
    ]),
    brass,
    0.17,
    0.33,
    -0.25,
  );
  horn.rotation.set(0.95, 0, 0.35);
  return { group: g, tick: (t) => (disc.rotation.y = -t * 1.5) };
}

function island(): Piece {
  const g = new THREE.Group(),
    rock = mat(0x8d7f6d, 0.95, 0, { flatShading: true }),
    grass = mat(0x5d8a55, 0.9, 0, { flatShading: true });
  const base = new THREE.CylinderGeometry(0.17, 0.66, 0.62, 11, 4),
    p = base.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = Math.sin(p.getX(i) * 21 + p.getY(i) * 13) * 0.035;
    p.setXYZ(i, p.getX(i) + s, p.getY(i), p.getZ(i) - s);
  }
  base.computeVertexNormals();
  add(g, base, rock, 0, -0.27).rotation.x = Math.PI;
  add(g, new THREE.CylinderGeometry(0.68, 0.63, 0.09, 11), mat(0xdcc99a, 0.95), 0, 0.07);
  add(
    g,
    new THREE.SphereGeometry(0.52, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    grass,
    0,
    0.1,
  ).scale.y = 0.3;
  // The island's only café.
  add(g, new THREE.BoxGeometry(0.26, 0.18, 0.2), mat(WHITE, 0.8), -0.08, 0.33, 0.04);
  const roof = add(g, new THREE.ConeGeometry(0.22, 0.14, 4), mat(0x9a4a38, 0.8), -0.08, 0.49, 0.04);
  roof.rotation.y = Math.PI / 4;
  add(
    g,
    new THREE.BoxGeometry(0.06, 0.1, 0.01),
    mat(0xffd58a, 0.6, 0, { emissive: 0xffb84d, emissiveIntensity: 1.6 }),
    -0.08,
    0.3,
    0.146,
  );
  for (const [x, z, h] of [
    [0.28, 0.1, 0.42],
    [0.36, -0.12, 0.32],
    [-0.36, -0.1, 0.36],
  ]) {
    const trunk = add(
      g,
      new THREE.CylinderGeometry(0.014, 0.022, h, 6),
      mat(0x7a5f45, 0.9),
      x,
      0.18 + h / 2,
      z,
    );
    trunk.rotation.z = -x * 0.4;
    for (let i = 0; i < 6; i++) {
      const leaf = add(g, new THREE.ConeGeometry(0.035, 0.24, 4), grass, 0, 0, 0),
        a = (i / 6) * Math.PI * 2;
      leaf.position.set(x + x * 0.4 * h * 0.5 + Math.cos(a) * 0.1, 0.18 + h, z + Math.sin(a) * 0.1);
      leaf.rotation.set(Math.sin(a) * 1.85, 0, -Math.cos(a) * 1.85);
    }
  }
  const cloud = mat(0xffffff, 1, 0, { transparent: true, opacity: 0.92 });
  const clouds = [0, 1].map((k) => {
    const c = new THREE.Group();
    for (const [x, y, r] of [
      [0, 0, 0.09],
      [0.1, -0.01, 0.07],
      [-0.1, -0.015, 0.06],
    ])
      add(c, new THREE.SphereGeometry(r, 12, 8), cloud, x, y);
    c.position.set(k ? -0.5 : 0.5, k ? 0.5 : 0.7, k ? 0.3 : -0.15);
    g.add(c);
    return c;
  });
  return {
    group: g,
    tick: (t) => {
      g.position.y = Math.sin(t * 0.7) * 0.035;
      clouds.forEach(
        (c, i) => (c.position.x = (i ? -0.45 : 0.45) + Math.sin(t * 0.25 + i * 2) * 0.16),
      );
    },
  };
}

function cards(): Piece {
  const g = new THREE.Group();
  const face = (back: boolean) => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 404;
    const x = c.getContext('2d')!;
    x.fillStyle = back ? '#f3efe4' : '#33513b';
    x.fillRect(0, 0, 640, 404);
    x.fillStyle = back ? '#33513b' : '#f6f3ea';
    x.font = "600 46px 'Hanken Grotesk', sans-serif";
    x.fillText('Winds Space', 40, 76);
    x.font = "400 25px 'Hanken Grotesk', sans-serif";
    x.fillText(back ? '10 stamp, 1 minuman gratis' : 'Kartu Member', 40, 114);
    if (back)
      for (let i = 0; i < 10; i++) {
        x.beginPath();
        x.arc(88 + (i % 5) * 116, 208 + Math.floor(i / 5) * 112, 42, 0, 7);
        x.lineWidth = 3;
        x.strokeStyle = '#33513b';
        if (i < 6) x.fill();
        else x.stroke();
      }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return mat(0xffffff, 0.35, 0.05, { map });
  };
  const edge = mat(0xe8e2d2, 0.5);
  const card = (back: boolean) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.645, 0.016), [
      edge,
      edge,
      edge,
      edge,
      face(back),
      edge,
    ]);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const a = card(false),
    b = card(true);
  a.position.set(-0.1, 0.24, -0.14);
  b.position.set(0.1, -0.2, 0.16);
  return {
    group: g,
    tick: (t) => {
      a.rotation.set(-0.08, 0.24 + Math.sin(t * 0.6) * 0.14, 0.1);
      b.rotation.set(-0.08, -0.16 + Math.sin(t * 0.6 + 1.4) * 0.14, -0.05);
    },
  };
}

function planet(): Piece {
  const g = new THREE.Group(),
    c = document.createElement('canvas');
  c.width = 8;
  c.height = 256;
  const x = c.getContext('2d')!;
  for (let y = 0; y < 256; y++) {
    const v = Math.sin(y * 0.11) * 0.5 + Math.sin(y * 0.31) * 0.3;
    x.fillStyle = `hsl(${36 + v * 8} ${46 + v * 10}% ${64 + v * 9}%)`;
    x.fillRect(0, y, 8, 1);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const tilt = new THREE.Group();
  tilt.rotation.set(0.38, 0, 0.34);
  g.add(tilt);
  add(tilt, new THREE.SphereGeometry(0.42, 48, 32), mat(0xffffff, 0.8, 0, { map }));
  for (const [r, w, o] of [
    [0.62, 0.1, 0.75],
    [0.75, 0.11, 0.45],
    [0.86, 0.04, 0.6],
  ]) {
    const ring = add(
      tilt,
      new THREE.RingGeometry(r - w / 2, r + w / 2, 96),
      mat(0xe2cfa6, 0.8, 0, { side: THREE.DoubleSide, transparent: true, opacity: o }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = false;
  }
  const moon = add(g, new THREE.SphereGeometry(0.075, 24, 16), mat(0xd9d8d3, 0.95));
  const stars = new THREE.BufferGeometry(),
    points: number[] = [];
  for (let i = 0; i < 260; i++) {
    const a = i * 2.39996,
      y = 1 - (i / 260) * 2,
      r = Math.sqrt(1 - y * y);
    points.push(Math.cos(a) * r * 2.1, y * 1.5 + 0.1, Math.sin(a) * r * 1.7);
  }
  stars.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.018 })));
  return {
    group: g,
    tick: (t) => {
      tilt.rotation.y = t * 0.12;
      moon.position.set(
        Math.cos(t * 0.35) * 1.0,
        Math.sin(t * 0.35) * 0.3,
        Math.sin(t * 0.35) * 0.8,
      );
    },
  };
}

function table(): Piece {
  const g = new THREE.Group(),
    wood = mat(0x8a5f3c, 0.55),
    black = mat(BLACK, 0.5);
  add(g, new THREE.CylinderGeometry(0.52, 0.52, 0.045, 48), wood, 0, -0.66);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.72, 16), black, 0, -1.04);
  add(g, new THREE.CylinderGeometry(0.27, 0.29, 0.03, 32), black, 0, -1.4);
  for (const side of [-1, 1]) {
    const chair = new THREE.Group();
    add(chair, new THREE.BoxGeometry(0.42, 0.04, 0.42), wood, 0, -0.96);
    add(chair, new THREE.BoxGeometry(0.03, 0.26, 0.4), wood, side * 0.2, -0.52);
    for (const x of [-0.18, 0.18])
      for (const z of [-0.18, 0.18])
        add(
          chair,
          new THREE.CylinderGeometry(0.013, 0.013, x * side > 0 ? 0.92 : 0.46, 8),
          black,
          x,
          x * side > 0 ? -0.95 : -1.18,
          z,
        );
    chair.position.x = side * 0.88;
    g.add(chair);
  }
  const small = cup();
  small.group.scale.setScalar(0.3);
  small.group.position.set(0.14, -0.515, 0.1);
  g.add(small.group);
  add(g, new THREE.CylinderGeometry(0.008, 0.008, 1.5, 6), black, 0, 1.25);
  add(
    g,
    new THREE.ConeGeometry(0.3, 0.24, 40, 1, true),
    mat(0x2f4a37, 0.5, 0.1, { side: THREE.DoubleSide }),
    0,
    0.42,
  );
  add(
    g,
    new THREE.SphereGeometry(0.075, 20, 14),
    mat(0xfff0cf, 0.5, 0, { emissive: 0xffd591, emissiveIntensity: 3 }),
    0,
    0.36,
  );
  return { group: g, tick: small.tick };
}

/** Which pieces stand on a plinth; the others hang or reach the floor by themselves. */
export const ON_PLINTH: RoomId[] = ['menu', 'library', 'radio'];
export function piece(id: RoomId): Piece {
  return {
    menu: cup,
    library: books,
    memoirs: photos,
    camera,
    radio: gramophone,
    windstopia: island,
    member: cards,
    telescope: planet,
    kafe: table,
  }[id]();
}
