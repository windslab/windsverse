import * as THREE from 'three';
import { noise } from './building';
import { SHEETS, type BookPage } from './menu-pages';

// The menu book on its stand: a grimoire, bound in dark leather with brass on its corners. Every sheet is a drawing cut out along its skyline, a little above the
// next one, so that one looks over it at all the sheets behind, down to the yellow sky on the back
// cover: they shift against each other as one moves. In centimetres, like the table beside it.

const W = 14.85,
  H = 21,
  // From the fold to the sheets, from one sheet to the next, and the boards of the cover.
  GAP = 0.12,
  LAYER = 0.42,
  BOARD = 0.3,
  FRAME = 0.95,
  // How far the leather reaches past the sheets, and how high above the back they are sewn in.
  EDGE = 0.7,
  SEAM = 0.9,
  FOLDS = 36,
  /** Of the drawings, as they were made. */
  ART = { w: 1414, h: 2000 },
  SKY = 0xedd395;
/** The lamp is strong: printed colours are toned down so that they come out as they were drawn. */
const PRINT = 0.52;
/** Where the drawing ends and there is room to write, and whether its colour asks for dark ink. */
const PAPER = [
  { from: 650, dark: false },
  { from: 628, dark: false },
  { from: 628, dark: false },
  { from: 655, dark: true },
  { from: 560, dark: true },
  { from: 505, dark: false },
];
const FONT = "'Hanken Grotesk', system-ui, sans-serif";
const { clamp, lerp, smootherstep } = THREE.MathUtils;

/** The headings, drawn beforehand one under the other: their typeface is not on every device. */
const TITLES = ['Best Seller', 'Coffee', 'Non Coffee', 'Snack & Food'];
function tinted(titles: HTMLImageElement, line: number, ink: string) {
  const c = document.createElement('canvas');
  c.width = titles.naturalWidth;
  c.height = titles.naturalHeight / TITLES.length;
  const x = c.getContext('2d')!;
  x.drawImage(titles, 0, -line * c.height);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = ink;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

/** The grain of the first drawing, for the others. */
let speckle: HTMLCanvasElement | null = null;
function grain(x: CanvasRenderingContext2D, strength = 1) {
  if (!speckle) {
    speckle = document.createElement('canvas');
    speckle.width = speckle.height = 512;
    const s = speckle.getContext('2d')!,
      d = s.createImageData(512, 512);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() + Math.random() - 1;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0 ? 255 : 0;
      d.data[i + 3] = Math.abs(v) * 62;
    }
    s.putImageData(d, 0, 0);
  }
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  // Only on the paper, never in the parts cut away.
  x.globalCompositeOperation = 'source-atop';
  x.globalAlpha = strength;
  x.fillStyle = x.createPattern(speckle, 'repeat')!;
  x.fillRect(0, 0, x.canvas.width, x.canvas.height);
  x.restore();
}

/** Worn leather: a pebbled skin with creases, as colour and as relief. */
function hide() {
  const size = 256,
    c = document.createElement('canvas'),
    b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const x = c.getContext('2d')!,
    y = b.getContext('2d')!,
    skin = x.createImageData(size, size),
    bump = y.createImageData(size, size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = i / size,
        v = j / size,
        pores = noise(u * 46, v * 46, 11, 5, 46),
        crease = 1 - Math.abs(noise(u * 13, v * 13, 23, 7, 13) - 0.5) * 2,
        worn = noise(u * 4, v * 4, 31, 9, 4),
        high = pores * 0.65 + (1 - crease ** 5) * 0.35,
        k = (j * size + i) * 4,
        light = 0.62 + worn * 0.5 + (high - 0.5) * 0.35;
      skin.data.set([light * 190, light * 184, light * 176, 255], k);
      bump.data.set([high * 255, high * 255, high * 255, 255], k);
    }
  x.putImageData(skin, 0, 0);
  y.putImageData(bump, 0, 0);
  return [c, b].map((one, i) => {
    const map = new THREE.CanvasTexture(one);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    if (!i) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  });
}

/** The endpaper: a chart of the sky, drawn thinly on old paper. */
function chart() {
  const c = document.createElement('canvas');
  c.width = 724;
  c.height = 1024;
  const x = c.getContext('2d')!,
    ring = (r: number, w = 1.6) => {
      x.lineWidth = w;
      x.beginPath();
      x.arc(362, 512, r, 0, Math.PI * 2);
      x.stroke();
    };
  x.fillStyle = '#d3b483';
  x.fillRect(0, 0, 724, 1024);
  const old = x.createRadialGradient(362, 512, 200, 362, 512, 640);
  old.addColorStop(0, '#7a4e1e00');
  old.addColorStop(1, '#7a4e1e99');
  x.fillStyle = old;
  x.fillRect(0, 0, 724, 1024);
  x.strokeStyle = x.fillStyle = '#5a37178c';
  x.lineWidth = 2;
  x.strokeRect(38, 38, 648, 948);
  x.strokeRect(48, 48, 628, 928);
  for (const r of [262, 254, 196, 128, 60]) ring(r);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2,
      long = i % 6 ? 246 : 236;
    x.beginPath();
    x.moveTo(362 + Math.cos(a) * 254, 512 + Math.sin(a) * 254);
    x.lineTo(362 + Math.cos(a) * long, 512 + Math.sin(a) * long);
    x.stroke();
  }
  // The moon on its way round, from new to full and back.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2,
      mx = 362 + Math.cos(a) * 196,
      my = 512 + Math.sin(a) * 196,
      phase = Math.cos((i / 8) * Math.PI * 2);
    x.save();
    x.fillStyle = '#cdae7c';
    x.beginPath();
    x.arc(mx, my, 19, 0, Math.PI * 2);
    x.fill();
    x.stroke();
    x.fillStyle = '#5a37178c';
    x.beginPath();
    x.arc(mx, my, 19, -Math.PI / 2, Math.PI / 2, i > 4);
    x.ellipse(mx, my, Math.abs(phase) * 19, 19, 0, Math.PI / 2, -Math.PI / 2, phase > 0 !== i > 4);
    x.fill();
    x.restore();
  }
  // A few stars, joined.
  const stars = [
    [300, 448],
    [342, 470],
    [386, 452],
    [430, 492],
    [404, 548],
    [350, 566],
    [310, 530],
  ];
  x.beginPath();
  stars.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.stroke();
  for (const [a, b] of stars) {
    x.beginPath();
    x.arc(a, b, 5, 0, Math.PI * 2);
    x.fill();
  }
  grain(x);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Writes a page of the menu below its drawing, as large as the number of lines allows. */
function write(
  x: CanvasRenderingContext2D,
  page: BookPage,
  sheet: number,
  titles: HTMLImageElement | null,
) {
  const { from, dark } = PAPER[sheet],
    ink = dark ? '#0f262c' : '#fbf6e9',
    accent = dark ? '#0f262c' : '#edd395',
    left = 128,
    right = ART.w - 104,
    foot = ART.h - 84,
    best = sheet === 0,
    // A single group of the same name needs no heading of its own.
    headed = page.groups.filter((g) => g.name && g.name !== page.title),
    count = page.groups.reduce((n, g) => n + g.items.length, 0),
    text = (
      s: string,
      at: number,
      y: number,
      size: number,
      weight: number,
      color: string,
      align: CanvasTextAlign = 'left',
    ) => {
      x.font = `${weight} ${size}px ${FONT}`;
      x.fillStyle = color;
      x.textAlign = align;
      x.fillText(s, at, y);
      return x.measureText(s).width;
    };
  let y = from + 82;
  const line = TITLES.indexOf(page.title);
  if (titles && line >= 0) x.drawImage(tinted(titles, line, ink), left - 6, y - 108);
  else text(page.title, left, y, 104, 700, ink);
  y += best || headed.length ? 40 : 84;
  const row = Math.min(best ? 212 : 104, (foot - y) / (count + headed.length * 1.45)),
    size = Math.min(row * 0.7, best ? 60 : 54);
  for (const g of page.groups) {
    if (headed.includes(g)) {
      y += row * 1.45;
      text(g.name, left, y - row * 0.22, size * 0.86, 700, accent);
    }
    for (const one of g.items) {
      y += row;
      const at = best ? y - row * 0.42 : y - row * 0.24,
        price = one.out
          ? 'Habis'
          : one.price === null
            ? ''
            : new Intl.NumberFormat('id-ID').format(one.price);
      x.globalAlpha = one.out ? 0.55 : 1;
      const taken = price
        ? text(price, right, best ? y - 34 : at, size, 600, ink, 'right') + 36
        : 0;
      let fit = size;
      x.font = `600 ${fit}px ${FONT}`;
      const wide = x.measureText(one.name).width;
      if (wide > right - left - taken) fit *= (right - left - taken) / wide;
      text(one.name, left, at, fit, best ? 700 : 500, ink);
      if (one.note) {
        x.globalAlpha *= 0.85;
        // It stops well short of the price at the end of the line.
        x.font = `400 37px ${FONT}`;
        const long = x.measureText(one.note).width,
          space = right - left - Math.max(taken, 190) - 24;
        text(one.note, left, at + 52, 37 * Math.min(1, space / long), 400, ink);
      }
      x.globalAlpha = 1;
      if (best) {
        x.globalAlpha = 0.28;
        x.fillStyle = ink;
        x.fillRect(left, y + 4, right - left, 2);
        x.globalAlpha = 1;
      }
    }
  }
}

/** The four windows of the cover, as they are drawn in its frame. */
function windows() {
  const px = (x: number) => (x / ART.w) * W,
    py = (y: number) => H / 2 - (y / ART.h) * H,
    r = px(60),
    box = (l: number, t: number, rt: number, b: number, arch = false) => {
      const p = new THREE.Path(),
        [x0, y1, x1, y0] = [px(l), py(t), px(rt), py(b)],
        top = arch ? (x1 - x0) / 2 : r;
      p.moveTo(x0 + r, y0);
      p.lineTo(x1 - r, y0);
      p.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
      p.lineTo(x1, y1 - top);
      p.absarc(x1 - top, y1 - top, top, 0, Math.PI / 2, false);
      p.lineTo(x0 + top, y1);
      p.absarc(x0 + top, y1 - top, top, Math.PI / 2, Math.PI, false);
      p.lineTo(x0, y0 + r);
      p.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
      return p;
    };
  return [
    box(93, 80, 1320, 612),
    box(93, 706, 669, 1365, true),
    box(93, 1450, 669, 1922),
    box(757, 695, 1320, 1922),
  ];
}

/** A block with rounded upright corners, standing on y = 0. */
function block(w: number, h: number, d: number, round: number, bevel = 0.25) {
  const s = new THREE.Shape(),
    [a, b] = [w / 2 - bevel, d / 2 - bevel],
    r = round;
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false);
  s.lineTo(a, b - r);
  s.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
  s.lineTo(-a + r, b);
  s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-a, -b + r);
  s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false);
  return new THREE.ExtrudeGeometry(s, {
    depth: h - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  })
    .translate(0, 0, bevel)
    .rotateX(-Math.PI / 2);
}

export function menuBook(scale: number, wood: THREE.Material, plaster: THREE.Material) {
  const group = new THREE.Group(),
    add = <T extends THREE.Object3D>(to: THREE.Object3D, o: T, x = 0, y = 0, z = 0) => {
      o.position.set(x, y, z);
      to.add(o);
      o.traverse((one) => {
        one.castShadow = one.receiveShadow = true;
      });
      return o;
    };
  group.scale.setScalar(scale);

  // The stand: a plastered post on a walnut foot, and a slanting desk that draws out sideways.
  add(group, new THREE.Mesh(block(17, 1.2, 14, 2), wood));
  add(group, new THREE.Mesh(block(14, 30, 11, 2.4), plaster), 0, 1.2);
  add(group, new THREE.Mesh(block(7, 6.4, 3, 0.8), wood), 0, 31, -0.8);
  const desk = add(group, new THREE.Group(), 0, 39.2, 0.6);
  desk.rotation.x = -0.72;
  const board = (w: number, h: number, d: number) =>
    new THREE.Mesh(block(w, d, h, 0.8, 0.15).rotateX(Math.PI / 2), wood);
  add(desk, board(19, 23.4, 1), 0, 0, -1);
  add(desk, board(19, 1, 3.2), 0, -11.2, -0.2);
  const wings = [-1, 1].map((side) => {
    const one = add(desk, board(14, 21.6, 0.6), 0, 0, -1.7);
    return { one, side };
  });

  const book = new THREE.Group();
  desk.add(book);
  const paper = (color: THREE.ColorRepresentation) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.92 }),
    kraft = paper(0x6d4c26),
    [skin, pores] = hide(),
    leather = new THREE.MeshStandardMaterial({
      color: 0x4a2a1a,
      map: skin,
      bumpMap: pores,
      bumpScale: 1.6,
      roughness: 0.62,
    }),
    brass = new THREE.MeshStandardMaterial({ color: 0x68491f, roughness: 0.36, metalness: 0.85 }),
    /** A leather board with softened edges; its skin is as fine as on the spine. */
    bound = (w: number, h: number, d: number, r = 0.35) => {
      const g = block(w, d, h, r, 0.1).rotateX(Math.PI / 2),
        p = g.getAttribute('position'),
        t = g.getAttribute('uv');
      for (let k = 0; k < p.count; k++) t.setXY(k, p.getX(k) / 5.5, p.getY(k) / 5.5);
      return new THREE.Mesh(g, leather);
    };
  // The back cover, and on it the sky behind all the sheets.
  const wide = W + EDGE,
    high = H + EDGE * 2;
  add(book, bound(wide, high, BOARD), GAP + wide / 2, 0, 0);
  const heaven = paper(new THREE.Color(SKY).multiplyScalar(PRINT)),
    sky = add(book, new THREE.Mesh(new THREE.PlaneGeometry(W, H), heaven));
  sky.position.set(GAP + W / 2, 0, BOARD + 0.02);

  // The front cover: a painting in a thick frame, set into the leather.
  const cover = new THREE.Group(),
    painting = new THREE.MeshStandardMaterial({ color: 0x59655a, roughness: 0.92 }),
    framed = new THREE.MeshStandardMaterial({ color: 0x6d4c26, roughness: 0.92 }),
    lining = paper(new THREE.Color(PRINT, PRINT, PRINT));
  book.add(cover);
  add(cover, bound(wide, high, BOARD), GAP + wide / 2, 0, 0);
  const endpaper = add(cover, new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, H - 0.5), lining));
  endpaper.position.set(GAP + W / 2, 0, -0.02);
  endpaper.rotation.y = Math.PI;
  add(
    cover,
    new THREE.Mesh(new THREE.PlaneGeometry(W, H), painting),
    GAP + W / 2,
    0,
    BOARD + 0.01,
  ).castShadow = false;
  const outer = new THREE.Shape();
  outer.moveTo(0, -H / 2);
  outer.lineTo(W, -H / 2);
  outer.lineTo(W, H / 2);
  outer.lineTo(0, H / 2);
  outer.holes = windows();
  const rim = new THREE.ExtrudeGeometry(outer, {
      depth: FRAME,
      bevelEnabled: false,
      curveSegments: 28,
    }),
    at = rim.getAttribute('position'),
    uv = rim.getAttribute('uv');
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / W, at.getY(i) / H + 0.5);
  add(cover, new THREE.Mesh(rim, [framed, kraft]), GAP, 0, BOARD);
  // Brass on the corners, with a curved inner edge and a stud, folded over the side of the book.
  const plate = new THREE.Shape(),
    leg = 2.7;
  plate.moveTo(0, 0);
  plate.lineTo(leg, 0);
  plate.quadraticCurveTo(leg * 0.92, 0.55, leg * 0.62, 0.55);
  plate.quadraticCurveTo(leg * 0.55, leg * 0.55, 0.55, leg * 0.62);
  plate.quadraticCurveTo(0.55, leg * 0.92, 0, leg);
  plate.lineTo(0, 0);
  const tip = new THREE.ExtrudeGeometry(plate, {
      depth: 0.05,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
      curveSegments: 10,
    }),
    stud = new THREE.SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(1, 0.6, 1)
      .rotateX(Math.PI / 2);
  for (const [cx, cy, turn] of [
    [0, -1, 0],
    [1, -1, 1],
    [1, 1, 2],
    [0, 1, 3],
  ]) {
    const corner = new THREE.Group();
    corner.rotation.z = (turn * Math.PI) / 2;
    add(corner, new THREE.Mesh(tip, brass), 0, 0, 0);
    add(corner, new THREE.Mesh(stud, brass), 0.78, 0.78, 0.1);
    // (Not along the spine, where they would show in the fold.)
    if (cx) {
      add(
        corner,
        new THREE.Mesh(new THREE.BoxGeometry(leg, 0.08, FRAME), brass),
        leg / 2,
        -0.05,
        -FRAME / 2,
      );
      add(
        corner,
        new THREE.Mesh(new THREE.BoxGeometry(0.08, leg, FRAME), brass),
        -0.05,
        leg / 2,
        -FRAME / 2,
      );
    }
    corner.position.set(GAP + cx * W, (cy * H) / 2, BOARD + FRAME + 0.05);
    cover.add(corner);
  }
  // Two clasps, which fold away from the book when it is opened.
  const clasps = [-5.2, 5.2].map((y) => {
    const strap = new THREE.Group(),
      down = BOARD + LAYER * (SHEETS + 1);
    add(strap, bound(0.22, 1.5, down + 0.6, 0.05), 0.1, 0, -(down + 0.6) + BOARD);
    add(strap, new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.8, 1.1), brass), 0.16, 0, -down + 0.35);
    strap.position.set(GAP + wide, y, 0);
    cover.add(strap);
    const catcher = new THREE.Mesh(block(1.5, 0.14, 1.5, 0.6, 0.06).rotateX(Math.PI / 2), brass);
    add(cover, catcher, GAP + W - 0.62, y, BOARD + FRAME);
    add(cover, new THREE.Mesh(stud, brass), GAP + W - 0.62, y, BOARD + FRAME + 0.14);
    add(strap, bound(0.22, 1.1, FRAME + 0.5, 0.05), 0.1, 0, BOARD);
    add(cover, bound(EDGE + 1, 1.1, 0.16, 0.1), GAP + wide - 0.72, y, BOARD + FRAME - 0.06);
    return strap;
  });

  // The spine: round, with raised bands where the sheets are sewn in.
  const spine = new THREE.Group(),
    thick = BOARD * 2 + LAYER * (SHEETS + 1) + FRAME,
    arch = (r: number, h: number) => {
      const g = new THREE.CylinderGeometry(r, r, h, 28, 1, false, 0, Math.PI),
        t = g.getAttribute('uv');
      for (let k = 0; k < t.count; k++) t.setXY(k, t.getX(k), (t.getY(k) * h) / 7);
      return new THREE.Mesh(g, leather);
    };
  // (Half a cylinder bulging towards +x: turned to the left, and to the desk once the book is open.)
  add(spine, arch(1, high)).scale.set(1.05, 1, thick / 2);
  for (const y of [-8.4, -4.2, 0, 4.2, 8.4])
    add(spine, arch(1, 0.62), 0, y).scale.set(1.3, 1, thick / 2 + 0.16);
  book.add(spine);
  // Between the two pages one looks down onto the lining.
  const fold = add(
    book,
    new THREE.Mesh(new THREE.PlaneGeometry(1.6, H), leather),
    0,
    0,
    SEAM - 0.25,
  );

  // The sheets.
  const sheets = Array.from({ length: SHEETS }, () => {
    const geometry = new THREE.PlaneGeometry(W, H, FOLDS, 1),
      look = { roughness: 0.92, alphaTest: 0.5, alphaToCoverage: true },
      front = new THREE.MeshStandardMaterial({ ...look, shadowSide: THREE.DoubleSide }),
      back = new THREE.MeshStandardMaterial({ ...look, side: THREE.BackSide }),
      one = add(book, new THREE.Group()),
      face = new THREE.Mesh(geometry, front),
      rear = new THREE.Mesh(geometry, back);
    face.castShadow = face.receiveShadow = rear.receiveShadow = true;
    face.frustumCulled = rear.frustumCulled = false;
    one.add(face, rear);
    one.visible = false;
    return { one, geometry, front, back, art: null as HTMLImageElement | null };
  });
  const reach = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 2 + 2, H + 1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  reach.position.z = 3;
  book.add(reach);

  // How far every leaf has been turned, the cover first.
  const turned: number[] = Array(SHEETS + 1).fill(0);
  let leaf = 0,
    held: number | null = null,
    pull = 0,
    dirty = true,
    asked = false,
    titles: HTMLImageElement | null = null,
    pages: BookPage[] = [];

  const lay = () => {
    const e = turned.map((t) => smootherstep(t, 0, 1));
    // The cover lies face down once it is open: its frame at the bottom, the sheets on its back.
    const closed = BOARD + LAYER * (SHEETS + 1);
    cover.position.z = lerp(closed, BOARD + FRAME, e[0]) + Math.sin(e[0] * Math.PI) * 0.8;
    cover.rotation.y = -Math.PI * e[0];
    sheets.forEach(({ geometry }, i) => {
      const t = e[i + 1],
        p = geometry.getAttribute('position'),
        n = geometry.getAttribute('normal'),
        base = lerp(BOARD + LAYER * (SHEETS - i), BOARD + FRAME + LAYER * (i + 1), t),
        // All are sewn in at one height and rise from there to their own.
        rise = base - SEAM,
        lag = Math.sin(t * Math.PI) * 0.55,
        xs: number[] = [],
        zs: number[] = [];
      let x = GAP * Math.cos(t * Math.PI),
        z = 0;
      for (let k = 0; k <= FOLDS; k++) {
        const far = k / FOLDS,
          angle = clamp(t * Math.PI + lag * (0.3 - far), 0, Math.PI);
        if (k) {
          x += (Math.cos(angle) * W) / FOLDS;
          z += (Math.sin(angle) * W) / FOLDS;
        }
        xs.push(x);
        zs.push(
          SEAM +
            (i + 1) * 0.012 * (t * 2 - 1) +
            z +
            rise * (1 - (1 - Math.min(1, far / 0.13)) ** 2),
        );
      }
      for (let k = 0; k <= FOLDS; k++) {
        const a = Math.max(0, k - 1),
          b = Math.min(FOLDS, k + 1),
          size = Math.hypot(xs[b] - xs[a], zs[b] - zs[a]);
        for (const v of [k, k + FOLDS + 1]) {
          p.setX(v, xs[k]);
          p.setZ(v, zs[k]);
          n.setXYZ(v, -(zs[b] - zs[a]) / size, 0, (xs[b] - xs[a]) / size);
        }
      }
      p.needsUpdate = n.needsUpdate = true;
    });
    spine.rotation.y = Math.PI - (Math.PI / 2) * e[0];
    spine.position.set(0, 0, lerp(thick / 2, 0.5, e[0]));
    fold.visible = e[0] > 0.02;
    for (const one of clasps) one.rotation.y = -Math.PI * smootherstep(turned[0], 0, 0.6);
    book.position.x = (-(W + GAP) / 2) * (1 - e[0]);
    for (const { one, side } of wings) one.position.x = side * lerp(2, 8.6, e[0]);
  };

  const print = (i: number) => {
    const { art, front } = sheets[i];
    if (!art) return;
    const c = (front.map?.image as HTMLCanvasElement) ?? document.createElement('canvas');
    c.width = art.naturalWidth;
    c.height = art.naturalHeight;
    const x = c.getContext('2d')!;
    x.drawImage(art, 0, 0);
    x.scale(c.width / ART.w, c.height / ART.h);
    if (i) grain(x, 0.75);
    if (pages[i]) write(x, pages[i], i, titles);
    if (!front.map) {
      front.map = new THREE.CanvasTexture(c);
      front.map.colorSpace = THREE.SRGBColorSpace;
      front.map.anisotropy = 8;
      front.color.setScalar(PRINT);
      front.needsUpdate = true;
    } else front.map.needsUpdate = true;
  };
  const picture = async (name: string) => {
      const image = new Image();
      image.src = `/gallery/book/${name}.webp?v=1`;
      await image.decode();
      return image;
    },
    cloth = (image: HTMLImageElement) => {
      const map = new THREE.Texture(image);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      map.needsUpdate = true;
      return map;
    },
    dress = (m: THREE.MeshStandardMaterial, map: THREE.Texture, shade = PRINT) => {
      m.map = map;
      m.color.setScalar(shade);
      m.needsUpdate = true;
      dirty = true;
    };
  lay();

  return {
    group,
    brass,
    reach,
    /** The leaf on top at the right: 0 is the closed cover. */
    get leaf() {
      return leaf;
    },
    /** 0 closed, 1 open. */
    get open() {
      return smootherstep(turned[0], 0, 1);
    },
    /** Fetches the drawings, once, when the guest comes near. */
    prepare() {
      if (asked) return;
      asked = true;
      const quiet = () => {};
      void picture('cover').then((i) => dress(painting, cloth(i), 0.4), quiet);
      void picture('frame').then((i) => dress(framed, cloth(i), 0.3), quiet);
      lining.map = chart();
      lining.needsUpdate = true;
      const plain = document.createElement('canvas');
      plain.width = plain.height = 1024;
      const p = plain.getContext('2d')!;
      p.fillStyle = '#edd395';
      p.fillRect(0, 0, 1024, 1024);
      grain(p);
      heaven.map = new THREE.CanvasTexture(plain);
      heaven.map.colorSpace = THREE.SRGBColorSpace;
      heaven.color.setScalar(PRINT);
      heaven.needsUpdate = true;
      void picture('titles').then((image) => {
        titles = image;
        sheets.forEach((_, i) => print(i));
      }, quiet);
      sheets.forEach((sheet, i) => {
        void picture(`page-${i + 1}`).then((image) => {
          sheet.art = image;
          print(i);
          // The back shows only the drawing, half as fine.
          const c = document.createElement('canvas');
          c.width = image.naturalWidth / 2;
          c.height = image.naturalHeight / 2;
          const x = c.getContext('2d')!;
          x.drawImage(image, 0, 0, c.width, c.height);
          if (i) grain(x, 0.6);
          const map = new THREE.CanvasTexture(c);
          map.colorSpace = THREE.SRGBColorSpace;
          dress(sheet.back, map);
          sheet.one.visible = true;
        }, quiet);
      });
    },
    fill(next: BookPage[]) {
      if (JSON.stringify(next) === JSON.stringify(pages)) return;
      pages = next;
      sheets.forEach((_, i) => print(i));
    },
    turn(to: number) {
      leaf = clamp(to, 0, SHEETS);
      held = null;
    },
    /** A leaf follows the finger: `by` from -1 (forward) to 1 (back). */
    drag(by: number) {
      const i = by < 0 ? leaf : leaf - 1;
      held = i >= 0 && i < SHEETS ? i : null;
      pull = by < 0 ? -by : 1 - by;
    },
    /** Lets go of it; returns the leaf that is then on top. */
    drop(by: number) {
      held = null;
      if (Math.abs(by) > 0.18) leaf = clamp(leaf - Math.sign(by), 0, SHEETS);
      return leaf;
    },
    /** Moves the leaves; true while anything still moves. */
    move(dt: number, atOnce: boolean) {
      let moving = dirty;
      dirty = false;
      turned.forEach((t, i) => {
        const to = held === i ? clamp(pull, 0.02, 0.98) : leaf > i ? 1 : 0;
        if (t === to) return;
        // One after the other when several turn at once.
        if (!atOnce && held !== i) {
          if (to > t && i > 0 && turned[i - 1] < 0.22) return;
          if (to < t && i < SHEETS && turned[i + 1] > 0.78) return;
        }
        const by = to - t,
          far = held === i ? Math.abs(by) * (1 - Math.exp(-dt * 16)) : dt / 0.95;
        turned[i] = atOnce || Math.abs(by) <= Math.max(far, 0.0005) ? to : t + Math.sign(by) * far;
        moving = true;
      });
      if (moving) lay();
      return moving;
    },
    size: { w: W * scale, h: H * scale },
    /** The middle of what is read and the way it faces, in the world. */
    place(page: number, look: THREE.Vector3, facing: THREE.Vector3) {
      group.updateMatrixWorld();
      look.set(page * (GAP + W / 2), 0, 2.2).applyMatrix4(desk.matrixWorld);
      facing.set(0, 0, 1).transformDirection(desk.matrixWorld);
    },
  };
}
