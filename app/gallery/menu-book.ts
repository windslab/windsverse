import * as THREE from 'three';
import { SHEETS, type BookPage } from './menu-pages';

// The menu book on its stand. Every sheet is a drawing cut out along its skyline, a little above the
// next one, so that one looks over it at all the sheets behind, down to the yellow sky on the back
// cover: they shift against each other as one moves. In centimetres, like the table beside it.

const W = 14.85,
  H = 21,
  // Between the rings and the sheets, from one sheet to the next, and the boards of the cover.
  GAP = 0.35,
  LAYER = 0.42,
  BOARD = 0.3,
  FRAME = 0.95,
  FOLDS = 24,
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

/** Writes a page of the menu below its drawing, as large as the number of lines allows. */
function write(x: CanvasRenderingContext2D, page: BookPage, sheet: number) {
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
  text(page.title, left, y, 92, 700, ink);
  y += 34;
  const row = Math.min(best ? 212 : 104, (foot - y) / (count + headed.length * 1.45)),
    size = Math.min(row * 0.7, best ? 60 : 54);
  for (const g of page.groups) {
    if (headed.includes(g)) {
      y += row * 1.45;
      text(g.name, left, y - row * 0.22, size * 0.86, 700, accent);
    }
    for (const one of g.items) {
      y += row;
      const line = best ? y - row * 0.38 : y - row * 0.24,
        price = one.out
          ? 'Habis'
          : one.price === null
            ? ''
            : new Intl.NumberFormat('id-ID').format(one.price);
      x.globalAlpha = one.out ? 0.55 : 1;
      const taken = price ? text(price, right, line, size, 600, ink, 'right') + 36 : 0;
      let fit = size;
      x.font = `600 ${fit}px ${FONT}`;
      const wide = x.measureText(one.name).width;
      if (wide > right - left - taken) fit *= (right - left - taken) / wide;
      text(one.name, left, line, fit, best ? 700 : 500, ink);
      if (one.note) {
        x.globalAlpha *= 0.85;
        text(one.note, left, line + 52, 40, 400, ink);
      }
      x.globalAlpha = 1;
      if (best && one !== g.items[g.items.length - 1]) {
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
    kraft = paper(0xa8783f),
    inside = paper(0x9a7446);
  // The back cover: the sky behind all the sheets.
  const sky = add(
    book,
    new THREE.Mesh(
      new THREE.BoxGeometry(W, H, BOARD),
      paper(new THREE.Color(SKY).multiplyScalar(PRINT)),
    ),
  );
  sky.position.set(GAP + W / 2, 0, BOARD / 2);

  // The front cover: a painting in a thick frame.
  const cover = new THREE.Group(),
    painting = new THREE.MeshStandardMaterial({ color: 0x59655a, roughness: 0.92 }),
    framed = new THREE.MeshStandardMaterial({ color: 0xa8783f, roughness: 0.92 });
  book.add(cover);
  add(cover, new THREE.Mesh(new THREE.BoxGeometry(W, H, BOARD), inside), GAP + W / 2, 0, BOARD / 2);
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
  const steel = new THREE.MeshStandardMaterial({ color: 0x1b1b1a, roughness: 0.4, metalness: 0.7 });
  for (const y of [-8.6, -7.2, -0.7, 0.7, 7.2, 8.6]) {
    const ring = add(book, new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 10, 40), steel));
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(0.95, 2.5, 1);
    ring.position.set(0, y, 1.95);
  }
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
        lag = Math.sin(t * Math.PI) * 0.55;
      let x = GAP * Math.cos(t * Math.PI),
        z = base;
      for (let k = 0; k <= FOLDS; k++) {
        const angle = clamp(t * Math.PI + lag * (0.3 - k / FOLDS), 0, Math.PI);
        if (k) {
          x += (Math.cos(angle) * W) / FOLDS;
          z += (Math.sin(angle) * W) / FOLDS;
        }
        for (const v of [k, k + FOLDS + 1]) {
          p.setX(v, x);
          p.setZ(v, z);
          n.setXYZ(v, -Math.sin(angle), 0, Math.cos(angle));
        }
      }
      p.needsUpdate = n.needsUpdate = true;
    });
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
    if (pages[i]) write(x, pages[i], i);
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
      void picture('frame').then((i) => dress(framed, cloth(i), 0.4), quiet);
      sheets.forEach((sheet, i) => {
        void picture(`page-${i + 1}`).then((image) => {
          sheet.art = image;
          print(i);
          // The back shows only the drawing, half as fine.
          const c = document.createElement('canvas');
          c.width = image.naturalWidth / 2;
          c.height = image.naturalHeight / 2;
          c.getContext('2d')!.drawImage(image, 0, 0, c.width, c.height);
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
