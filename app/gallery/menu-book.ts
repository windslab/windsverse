import * as THREE from 'three';
import { BLANK, noise } from './building';
import {
  advance,
  BOARD,
  coverAt,
  ease,
  EDGE,
  FOLDS,
  FRAME,
  GAP,
  LAYER,
  seamAt,
  SHEETS,
  sheetAt,
  W,
} from './menu-leaf';
import { border, drawMotif, rule, scorpius } from './menu-art';
import type { BookPage } from './menu-pages';

// The menu book on its stand: a grimoire, bound in dark leather with brass on its corners. Every sheet is a drawing cut out along its skyline, a little above the
// next one, so that one looks over it at all the sheets behind, down to the yellow sky on the back
// cover: they shift against each other as one moves. In centimetres, like the table beside it.

const H = 21,
  /** The height of the middle of the desk. */
  DESK = 21,
  /** Of the drawings, as they were made. */
  ART = { w: 1414, h: 2000 },
  SKY = 0xedd395;
/** The lamp is strong: printed colours are toned down so that they come out as they were drawn. */
const PRINT = 0.52;
/** Where the drawing ends and there is room to write, and whether its colour asks for dark ink. */
const PAPER = [
  { from: 596, dark: false, color: '#17292e' },
  { from: 584, dark: false, color: '#28444b' },
  { from: 584, dark: false, color: '#476f78' },
  { from: 612, dark: true, color: '#6297a0' },
  { from: 512, dark: true, color: '#7ab1ba' },
  { from: 466, dark: false, color: '#185b66' },
];
/** Old book faces: a heavy one for titles, a sturdy one for the menu, an italic for the notes. */
const FACE = {
    Gloock: 'Gloock-Regular',
    YoungSerif: 'YoungSerif-Regular',
    Crimson: 'CrimsonPro-Italic',
  },
  FONT = (name: keyof typeof FACE) => `'${name}', Georgia, serif`;
const { lerp, clamp } = THREE.MathUtils;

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

/** Prints a page of the menu below its drawing; what the list leaves free goes to an engraving. */
function write(x: CanvasRenderingContext2D, page: BookPage, sheet: number, rear: boolean) {
  const { from, dark, color: paper } = PAPER[sheet],
    ink = dark ? '#0f262c' : '#fbf3df',
    accent = dark ? '#0f262c' : sheet === 2 ? '#fbe3a8' : '#e9c987',
    // A little more room on the side of the fold.
    [l, r] = rear ? [44, ART.w - 72] : [72, ART.w - 44],
    [left, right] = [l + 76, r - 76],
    cx = (l + r) / 2,
    foot = ART.h - 92,
    set = (font: keyof typeof FACE, size: number, color: string, align: CanvasTextAlign) => {
      x.font = `400 ${size}px ${FONT(font)}`;
      x.fillStyle = color;
      x.textAlign = align;
    },
    /** One line of text, made smaller when it does not fit; returns its width. */
    text = (
      line: string,
      at: number,
      y: number,
      font: keyof typeof FACE,
      size: number,
      color: string,
      align: CanvasTextAlign = 'left',
      space = right - left,
    ) => {
      set(font, size, color, align);
      const wide = x.measureText(line).width;
      if (wide > space) set(font, (size * space) / wide, color, align);
      x.fillText(line, at, y);
      return Math.min(wide, space);
    };
  x.globalAlpha = 0.75;
  border(x, [l, from + 22, r, ART.h - 44], accent);
  x.globalAlpha = 1;

  if (!page.items.length) {
    // A plate: only a drawing, the name of the house and its motto.
    const size = Math.min(right - left, foot - from - 330);
    drawMotif(x, page.motif, cx, from + 80 + size / 2, size, accent, paper);
    text(page.title, cx, from + size + 200, 'Gloock', 112, ink, 'center');
    if (page.over) text(page.over, cx, from + size + 268, 'Crimson', 52, accent, 'center');
    return;
  }

  let y = from + 98;
  x.letterSpacing = '9px';
  const over = text(page.over.toUpperCase(), cx, y, 'YoungSerif', 32, accent, 'center');
  x.letterSpacing = '0px';
  for (const s of [-1, 1])
    drawMotif(x, 'star', cx + s * (over / 2 + 40), y - 11, 38, accent, paper, false);
  y += 126;
  text(page.title, cx, y, 'Gloock', 122, ink, 'center');
  y += 50;
  rule(x, cx, y, 330, accent);
  y += 26;

  const count = page.items.length,
    noted = page.items.some((one) => one.note),
    room = foot - y,
    // A short list leaves room for a large engraving, a long one takes the whole page.
    art = noted || count > 8 ? 0 : count > 5 ? 340 : 440,
    row = Math.min(noted ? 212 : 122, (room - art) / count),
    size = noted ? 62 : Math.min(60, row * 0.62);
  for (const one of page.items) {
    y += row;
    const at = noted ? y - row * 0.44 : y - row * 0.26,
      price = one.out
        ? 'Habis'
        : one.price === null
          ? ''
          : new Intl.NumberFormat('id-ID').format(one.price);
    x.globalAlpha = one.out ? 0.55 : 1;
    const taken = price ? text(price, right, at, 'YoungSerif', size, accent, 'right') : 0,
      name = text(one.name, left, at, 'YoungSerif', size, ink, 'left', right - left - taken - 60);
    // Dots lead the eye from the name to its price.
    if (price) {
      x.fillStyle = accent;
      x.globalAlpha *= 0.6;
      for (let d = right - taken - 22; d > left + name + 18; d -= 17) {
        x.beginPath();
        x.arc(d, at - 4, 2.6, 0, Math.PI * 2);
        x.fill();
      }
      x.globalAlpha = one.out ? 0.55 : 1;
    }
    if (one.note) {
      text(one.note, left, at + 54, 'Crimson', 46, ink);
      x.globalAlpha = 0.35;
      x.fillStyle = accent;
      x.fillRect(left, y - 2, right - left, 2.5);
    }
    x.globalAlpha = 1;
  }
  const free = foot - y;
  if (!noted && free > 200)
    drawMotif(x, page.motif, cx, y + free / 2 + 8, Math.min(free - 16, 620), accent, paper);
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

export function menuBook(
  scale: number,
  wood: THREE.Material,
  plaster: THREE.Material,
  coarse: boolean,
) {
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

  // The stand, as wide as the open book and lower than the table behind it: a plastered body on a
  // walnut foot, and a slanting desk with a ledge that the book rests on.
  /** The grain of the wood runs along the board, as large as in the frames of the doors. */
  const planed = (g: THREE.BufferGeometry) => {
    const p = g.getAttribute('position'),
      t = g.getAttribute('uv');
    for (let k = 0; k < p.count; k++)
      t.setXY(k, (p.getY(k) + p.getZ(k)) / 34, p.getX(k) / 62 + 0.13);
    return new THREE.Mesh(g, wood);
  };
  add(group, planed(block(15, 1.2, 13, 2)));
  add(group, new THREE.Mesh(block(10.5, 13.4, 8.5, 2.4), plaster), 0, 1.2);
  add(group, planed(block(8.5, 5, 5, 0.8)), 0, 14.2, -0.4);
  const desk = add(group, new THREE.Group(), 0, DESK, 0.4);
  desk.rotation.x = -0.92;
  const board = (w: number, h: number, d: number) =>
    planed(block(w, d, h, 0.8, 0.15).rotateX(Math.PI / 2));
  add(desk, board(35.4, 24.6, 1.1), 0, -0.4, -1.1);
  add(desk, planed(block(35.4, 1, 3.4, 0.4, 0.12)), 0, -12.3, 0.9);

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
  // Inside the back cover: the sign the house was born under. It only comes out as the last sheet is
  // turned, for all the sheets before it look through onto a clear sky.
  const omen = document.createElement('canvas');
  omen.width = ART.w;
  omen.height = ART.h;
  const signs = new THREE.MeshStandardMaterial({
    map: new THREE.CanvasTexture(omen),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    roughness: 0.92,
  });
  signs.map!.colorSpace = THREE.SRGBColorSpace;
  signs.map!.anisotropy = 8;
  const birth = new THREE.Mesh(new THREE.PlaneGeometry(W, H), signs);
  birth.position.set(GAP + W / 2, 0, BOARD + 0.05);
  birth.receiveShadow = true;
  book.add(birth);
  const foretell = () => {
    const x = omen.getContext('2d')!,
      ink = '#4a2c10',
      cx = ART.w / 2,
      cy = ART.h * 0.4,
      big = ART.w * 0.385;
    x.clearRect(0, 0, ART.w, ART.h);
    border(x, [60, 60, ART.w - 60, ART.h - 60], ink);
    x.save();
    x.strokeStyle = ink;
    x.globalAlpha = 0.55;
    for (const [rad, width] of [
      [big, 3],
      [big - 13, 1.4],
      [big * 0.62, 1.4],
    ]) {
      x.lineWidth = width;
      x.beginPath();
      x.arc(cx, cy, rad, 0, Math.PI * 2);
      x.stroke();
    }
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2,
        far = big + (i % 6 ? 13 : 28);
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * big, cy + Math.sin(a) * big);
      x.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
      x.stroke();
    }
    x.restore();
    scorpius(x, cx, cy, big * 1.36, ink, (size) => `400 ${size}px ${FONT('Crimson')}`);
    x.fillStyle = ink;
    x.textAlign = 'center';
    x.font = `400 150px ${FONT('Gloock')}`;
    x.fillText('Scorpio', cx, ART.h * 0.76);
    rule(x, cx, ART.h * 0.79, 330, ink);
    x.font = `400 58px ${FONT('Crimson')}`;
    x.fillText('Rasi bintang kelahiran Winds Space', cx, ART.h * 0.838);
    signs.map!.needsUpdate = true;
    dirty = true;
  };

  // The front cover: a painting in a thick frame, set into the leather.
  const cover = new THREE.Group(),
    painting = new THREE.MeshStandardMaterial({ map: BLANK, color: 0x59655a, roughness: 0.92 }),
    framed = new THREE.MeshStandardMaterial({ map: BLANK, color: 0x6d4c26, roughness: 0.92 }),
    lining = paper(new THREE.Color(PRINT, PRINT, PRINT));
  lining.map = heaven.map = BLANK;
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
  // Two clasps, which are laid down on the inside of the cover once the book is open.
  const clasps = [-5.2, 5.2].map((y) => {
    const strap = new THREE.Group(),
      down = BOARD + LAYER * (SHEETS + 1);
    add(strap, bound(0.22, 1.5, down + 0.6, 0.05), 0.12, 0, -(down + 0.6) + 0.12);
    add(strap, new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.8, 1.1), brass), 0.16, 0, -down + 0.35);
    strap.position.set(GAP + wide, y, 0);
    cover.add(strap);
    const catcher = new THREE.Mesh(block(1.5, 0.14, 1.5, 0.6, 0.06).rotateX(Math.PI / 2), brass);
    add(cover, catcher, GAP + W - 0.62, y, BOARD + FRAME);
    add(cover, new THREE.Mesh(stud, brass), GAP + W - 0.62, y, BOARD + FRAME + 0.14);
    add(cover, bound(0.22, 1.1, BOARD + FRAME, 0.05), GAP + wide + 0.12, y, 0);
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
  const fold = add(book, new THREE.Mesh(new THREE.PlaneGeometry(1.6, H), leather));

  // The sheets.
  const sheets = Array.from({ length: SHEETS }, () => {
    const geometry = new THREE.PlaneGeometry(W, H, FOLDS, 1),
      look = { roughness: 0.92, alphaTest: 0.5, alphaToCoverage: true },
      front = new THREE.MeshStandardMaterial({ ...look, map: BLANK, shadowSide: THREE.DoubleSide }),
      back = new THREE.MeshStandardMaterial({ ...look, map: BLANK, side: THREE.BackSide }),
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
    lettered = false,
    pages: BookPage[] = [];
  /** Pages still to be printed: one at a time, so that the room keeps moving. */
  const stale = new Set<number>();

  const xs: number[] = [],
    zs: number[] = [];
  const lay = () => {
    const open = ease(turned[0]),
      { z, angle } = coverAt(turned[0]);
    // The cover lies face down once it is open: its frame at the bottom, the sheets on its back.
    cover.position.z = z;
    cover.rotation.y = -angle;
    sheets.forEach(({ geometry }, i) => {
      const p = geometry.getAttribute('position'),
        n = geometry.getAttribute('normal');
      sheetAt(i, turned[i + 1], turned[0], xs, zs);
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
    spine.rotation.y = Math.PI - (Math.PI / 2) * open;
    spine.position.set(0, 0, lerp(thick / 2, 0.2, open));
    fold.visible = open > 0.02;
    fold.position.z = seamAt(turned[0]) - 0.3;
    const shown = ease(clamp((turned[SHEETS] - 0.25) / 0.75, 0, 1));
    signs.opacity = shown;
    birth.visible = shown > 0;
    for (const one of clasps)
      one.rotation.y = (Math.PI / 2) * ease(clamp((turned[0] - 0.4) / 0.5, 0, 1));
  };

  /** Prints one side of a sheet: 0 is the front of the first, 1 its back, 2 the front of the next. */
  const print = (page: number) => {
    const i = page >> 1,
      rear = page % 2 === 1,
      { art, front, back } = sheets[i],
      side = rear ? back : front;
    if (!art) return;
    const c =
      side.map === BLANK
        ? document.createElement('canvas')
        : (side.map!.image as HTMLCanvasElement);
    c.width = coarse ? 820 : art.naturalWidth;
    c.height = Math.round((c.width * ART.h) / ART.w);
    const x = c.getContext('2d')!;
    if (rear) x.setTransform(-1, 0, 0, 1, c.width, 0);
    x.drawImage(art, 0, 0, c.width, c.height);
    if (i) grain(x, 0.75);
    x.setTransform(c.width / ART.w, 0, 0, c.height / ART.h, 0, 0);
    if (lettered && pages[page]) write(x, pages[page], i, rear);
    if (side.map === BLANK) {
      side.map = new THREE.CanvasTexture(c);
      side.map.colorSpace = THREE.SRGBColorSpace;
      side.map.anisotropy = 8;
      if (rear) {
        // Seen from behind the sheet is the other way round, its print is not.
        side.map.wrapS = THREE.RepeatWrapping;
        side.map.repeat.x = -1;
        side.map.offset.x = 1;
      }
      side.color.setScalar(PRINT);
      side.needsUpdate = true;
    } else side.map!.needsUpdate = true;
    sheets[i].one.visible = front.map !== BLANK && back.map !== BLANK;
    dirty = true;
  };
  const again = () => sheets.forEach((_, i) => stale.add(i * 2).add(i * 2 + 1));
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
      return ease(turned[0]);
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
      void Promise.allSettled(
        Object.entries(FACE).map(async ([name, file]) => {
          const face = new FontFace(name, `url(/gallery/fonts/${file}.ttf?v=1)`);
          document.fonts.add(await face.load());
        }),
      ).then(() => {
        lettered = true;
        foretell();
        again();
      });
      sheets.forEach((sheet, i) => {
        void picture(`page-${i + 1}`).then((image) => {
          sheet.art = image;
          stale.add(i * 2).add(i * 2 + 1);
        }, quiet);
      });
    },
    fill(next: BookPage[]) {
      if (JSON.stringify(next) === JSON.stringify(pages)) return;
      pages = next;
      again();
    },
    turn(to: number) {
      leaf = clamp(to, 0, SHEETS + 1);
      held = null;
    },
    /** A leaf follows the finger: `by` from -1 (forward) to 1 (back). */
    drag(by: number) {
      const i = by < 0 ? leaf : leaf - 1;
      held = i >= 0 && i <= SHEETS ? i : null;
      pull = by < 0 ? -by : 1 - by;
    },
    /** Lets go of it: it falls to the side where it belongs. */
    drop() {
      held = null;
    },
    /** Moves the leaves; true while anything still moves. */
    move(dt: number, atOnce: boolean) {
      for (const page of stale) {
        stale.delete(page);
        if (!sheets[page >> 1].art) continue;
        print(page);
        break;
      }
      let moving = dirty;
      dirty = false;
      if (atOnce)
        turned.forEach((t, i) => {
          const to = leaf > i ? 1 : 0;
          if (t !== to) moving = true;
          turned[i] = to;
        });
      else moving = advance(turned, leaf, held, pull, dt) || moving;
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
