// Guests in Luna's own art style: a copy of her model without the barista's vest, name tag,
// pens and bow, with grown-up proportions (smaller head, longer legs and torso). Each guest gets
// a hairstyle, a face drawn in Luna's own style, and colours, all following their name, so the
// same regular always looks the same. Men and women have their own hairstyles.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { lunaCafeRig } from './cafe-rig';
import { regularNamed } from '@/lib/regulars';

const MALE_HAIR = ['crop', 'spiky', 'sidepart', 'buzz', 'cap', 'curly'] as const;
const FEMALE_HAIR = ['long', 'ponytail', 'bun', 'bob', 'hijab', 'pigtails'] as const;
type HairStyle = (typeof MALE_HAIR)[number] | (typeof FEMALE_HAIR)[number];
const EYES = ['oval', 'dot', 'round', 'happy', 'narrow', 'sleepy'] as const;
const MOUTHS = ['smile', 'grin', 'flat', 'o', 'smirk'] as const;

export type GuestLook = {
  male: boolean;
  skin: number;
  hair: number;
  shirt: number;
  pants: number;
  shoes: number;
  /** Cap, hijab and hair ties. */
  accent: number;
  style: HairStyle;
  /** Overall size around the base guest height (men a little taller on average). */
  size: number;
  face: {
    eyes: (typeof EYES)[number];
    eyeColor: string;
    brows: 0 | 1 | 2;
    mouth: (typeof MOUTHS)[number];
    blush: boolean;
    freckles: boolean;
    glasses: boolean;
    beard: 'none' | 'mustache' | 'goatee' | 'stubble' | 'full';
  };
};

const SKIN = [0xf6d2b0, 0xeec19a, 0xe0ad84, 0xcf9a6e, 0xb98257, 0x9c6a45];
const HAIR = [0x1b1412, 0x2a1d17, 0x3b2619, 0x553522, 0x6e4128, 0x8a5a36, 0x2c2b33];
const SHIRT = [
  0x7fa6c9, 0xe8b4b8, 0x9cc59a, 0xf2d48c, 0xb9a3d6, 0xf3efe7, 0x6c7fa0, 0xd98b6a, 0x4f6d5a,
  0xc0504d, 0x3e4a61, 0xe9e2d0,
];
const PANTS = [0x3a4256, 0x6b5b4a, 0x2f2f33, 0x8a7a62, 0x5d6b55, 0xd8ccb4, 0x45506e];
const SHOES = [0xf4f1ea, 0x2b2b2b, 0x9a6b4a, 0x6f86a8, 0xc94f4f];
const ACCENT = [0xd9c2a3, 0x8c6f9e, 0x5f7f99, 0xc98a8a, 0x3f3a3a, 0x9fb59a, 0xe6dccb, 0x7a4e3a];
const EYE_COLORS = ['#2a1810', '#3a2217', '#1d1a1a', '#4a3020'];
// Barista-only pieces, by mesh or material name (the vest's meshes are only called mesh_2…).
// Careful: "Elbow" contains "bow", so the bow is matched by its full names.
const STAFF_ONLY = /vest|name ?tag|(?:^|[_\s])pens?(?:$|[_\s])|pen caps|Body_bow|vest bow/i;

type Tinted = 'skin' | 'hair' | 'shirt' | 'pants' | 'shoes' | 'accent';
const PARTS: [Tinted, RegExp][] = [
  ['skin', /skin|ears/i],
  ['hair', /hair/i],
  ['shirt', /shirt|sleeve/i],
  ['pants', /cargo/i],
  ['shoes', /sneakers$/i],
  ['accent', /guest accent/i],
];

/** A small seeded generator, so a name always gives the same picks. */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stable look for a guest (by name when known); `male` from the guest's name when known. The
 * café's regulars look the way their friends describe them.
 */
export function lookFor(seed: string, male?: boolean): GuestLook {
  const look = randomLook(seed, male),
    regular = regularNamed(seed);
  if (!regular) return look;
  const { glasses, beard, ...body } = regular.look;
  return {
    ...look,
    ...body,
    male: regular.male,
    face: {
      ...look.face,
      ...(glasses !== undefined ? { glasses } : {}),
      beard: beard ?? (regular.male ? look.face.beard : 'none'),
    },
  };
}
function randomLook(seed: string, male?: boolean): GuestLook {
  const r = seeded(seed);
  const pick = <T>(list: readonly T[]) => list[Math.floor(r() * list.length)];
  const man = male ?? r() < 0.5;
  return {
    male: man,
    skin: pick(SKIN),
    hair: pick(HAIR),
    shirt: pick(SHIRT),
    pants: pick(PANTS),
    shoes: pick(SHOES),
    accent: pick(ACCENT),
    style: man ? pick(MALE_HAIR) : pick(FEMALE_HAIR),
    size: man ? 1 + r() * 0.08 : 0.92 + r() * 0.07,
    face: {
      eyes: pick(EYES),
      eyeColor: pick(EYE_COLORS),
      brows: man ? (r() < 0.6 ? 2 : 1) : r() < 0.5 ? 1 : 0,
      mouth: pick(MOUTHS),
      blush: r() < (man ? 0.15 : 0.6),
      freckles: r() < 0.18,
      glasses: r() < 0.25,
      beard: man ? pick(['none', 'none', 'mustache', 'goatee', 'stubble'] as const) : 'none',
    },
  };
}

// ---------- hair shapes (head-joint space: skull 0.23 wide, z -0.13 … 0.14, y -0.01 … 0.29) ----------
type Box = {
  size: [number, number, number];
  at: [number, number, number];
  rot?: [number, number, number];
  round?: number;
  taperTop?: number;
  taperBottom?: number;
  /** Hang from the top face, so a rotation swings it from its root. */
  top?: boolean;
  accent?: boolean;
  /** Instead of a block: a layer that follows the skull, from `from` down to `to` at each angle. */
  wrap?: { thick: number; from?: (a: number) => number; to: (a: number) => number };
};
/** Radii of the skull at a height, `thick` outside of it. */
function skullAt(y: number, thick: number) {
  const up = (y - 0.14) / (y > 0.14 ? 0.152 + thick : 0.2),
    k = Math.sqrt(Math.max(y > 0.14 ? 0 : 0.6, 1 - up * up));
  return { x: (0.116 + thick) * k, front: (0.144 + thick) * k, back: (0.134 + thick) * k };
}
/** Hair or cloth lying on the skull. Angle 0 is the face; the seam is at the nape. */
function wrapGeometry({ thick, from, to }: NonNullable<Box['wrap']>, accent: boolean) {
  const AROUND = 72,
    DOWN = 12,
    ROWS = DOWN + 2,
    top = 0.292 + thick,
    spots: number[] = [],
    uv: number[] = [],
    tone: number[] = [],
    index: number[] = [];
  for (let r = 0; r <= ROWS; r++)
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2 - Math.PI,
        start = from ? from(a) : top,
        end = to(a),
        s = Math.min(1, r / DOWN),
        y = from
          ? start + (end - start) * s
          : start + (end - start) * (1 - Math.cos((s * Math.PI) / 2)),
        // The last rows turn in under the edge, so it reads as a thick layer.
        lip = r > DOWN ? (r - DOWN) * 0.6 * (thick + 0.006) : 0,
        size = skullAt(y, thick),
        groove = accent ? 1 : 1 + (Math.sin(a * 23) * 0.012 + Math.sin(a * 41 + 1) * 0.007) * s,
        sin = Math.sin(a),
        cos = Math.cos(a);
      spots.push(
        sin * (size.x * groove - lip),
        y + (r > DOWN ? 0.004 : 0),
        cos * ((cos > 0 ? size.front : size.back) * groove - lip),
      );
      uv.push((a / Math.PI) * 2.5, y * 2);
      const shine = accent ? 0 : 0.3 * Math.exp(-(((y - 0.262) / 0.02) ** 2)),
        k = THREE.MathUtils.lerp(0.72, 1, THREE.MathUtils.smoothstep(y, 0, 0.2)) + shine;
      tone.push(k, k, k);
      if (r < ROWS && i < AROUND) {
        const q = r * (AROUND + 1) + i,
          below = q + AROUND + 1;
        index.push(q, below, q + 1, q + 1, below, below + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const n = g.attributes.normal,
    v = new THREE.Vector3(),
    w = new THREE.Vector3();
  for (let r = 0; r <= ROWS; r++) {
    const first = r * (AROUND + 1),
      last = first + AROUND;
    v.fromBufferAttribute(n, first).add(w.fromBufferAttribute(n, last)).normalize();
    n.setXYZ(first, v.x, v.y, v.z);
    n.setXYZ(last, v.x, v.y, v.z);
  }
  if (!from) for (let i = 0; i <= AROUND; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
/** One piece of hair or cloth: a well-rounded block, with strands along it when it is hair. */
function boxGeometry(b: Box) {
  if (b.wrap) return wrapGeometry(b.wrap, !!b.accent);
  const [w, h, d] = b.size,
    // Big pieces are cut more finely than small ones.
    cuts = (l: number) => Math.max(3, Math.min(9, Math.round(l / 0.035)));
  const g = new THREE.BoxGeometry(w, h, d, cuts(w), cuts(h), cuts(d));
  const p = g.attributes.position,
    v = new THREE.Vector3(),
    n = new THREE.Vector3(),
    half = new THREE.Vector3(w / 2, h / 2, d / 2),
    round = Math.max(b.round ?? 0, 0.42);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = (v.y + h / 2) / h,
      s = (b.taperBottom ?? 1) + ((b.taperTop ?? 1) - (b.taperBottom ?? 1)) * t;
    n.set(v.x / half.x, v.y / half.y, v.z / half.z);
    // The outside of a ball that fills the block: soft edges, no corners.
    const reach = Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)) / (n.length() || 1);
    v.multiplyScalar(1 + (reach - 1) * round);
    v.x *= s;
    v.z *= s;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  if (b.top) g.translate(0, -h / 2, 0);
  // One skin over all six sides, so light runs smoothly round the edges.
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const whole = mergeVertices(g, 1e-5);
  g.dispose();
  whole.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...b.at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(b.rot ?? [0, 0, 0]), 'YXZ')),
      new THREE.Vector3(1, 1, 1),
    ),
  );
  const q = whole.attributes.position,
    uv = new Float32Array(q.count * 2),
    tone = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i),
      y = q.getY(i),
      z = q.getZ(i),
      turn = Math.atan2(x, z + 0.012);
    if (!b.accent) {
      // Shallow grooves from the crown down.
      const k = 1 + Math.sin(turn * 23 + y * 6) * 0.012 + Math.sin(turn * 41) * 0.006;
      q.setXYZ(i, x * k, y, z * k);
    }
    uv.set([(turn / Math.PI) * 2.5, y * 2], i * 2);
    // Light rests in a band below the crown; lower down it gets deeper.
    const shine = b.accent ? 0 : 0.3 * Math.exp(-(((y - 0.27) / 0.022) ** 2));
    tone.fill(
      THREE.MathUtils.lerp(0.72, 1, THREE.MathUtils.smoothstep(y, 0, 0.2)) + shine,
      i * 3,
      i * 3 + 3,
    );
  }
  whole.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  whole.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  whole.computeVertexNormals();
  return whole;
}
const PLAIN: Pick<Box, 'size' | 'at'> = { size: [0, 0, 0], at: [0, 0, 0] };
type Cut = {
  thick?: number;
  /** How low the hair comes: on the forehead, before the ears and at the nape. */
  front?: number;
  side?: number;
  back?: number;
  /** Locks of the fringe, their length, and which way it is combed (-1 … 1). */
  locks?: number;
  jag?: number;
  sweep?: number;
};
/** A head of hair: hairline over the brows, down past the temples, round the ears to the nape. */
const hair = ({
  thick = 0.022,
  front = 0.215,
  side = 0.15,
  back = 0.045,
  locks = 6,
  jag = 0.022,
  sweep = 0,
}: Cut = {}): Box => ({
  ...PLAIN,
  wrap: {
    thick,
    to: (a) => {
      const w = Math.abs(a),
        fall = (from: number, to: number) => THREE.MathUtils.smoothstep(w, from, to);
      const lock = ((a * locks) / 1.9 + 50 + sweep * 0.35) % 1,
        tooth = 1 - Math.abs(lock * 2 - 1) ** 0.8,
        fringe = front - jag * tooth + sweep * a * 0.022;
      const edge = THREE.MathUtils.lerp(fringe, side, fall(0.85, 1.15));
      return (
        THREE.MathUtils.lerp(edge, back, fall(1.75, 2.15)) +
        Math.sin(a * 17) * 0.004 * fall(1.9, 2.3)
      );
    },
  },
});

const STYLES: Record<HairStyle, () => Box[]> = {
  crop: () => [hair()],
  buzz: () => [hair({ thick: 0.009, front: 0.232, side: 0.16, back: 0.065, jag: 0.004 })],
  sidepart: () => [
    hair({ thick: 0.024, front: 0.222, locks: 3, jag: 0.02, sweep: 1 }),
    { size: [0.15, 0.05, 0.1], at: [0.025, 0.287, 0.075], rot: [0.5, 0, -0.2], round: 0.9 },
  ],
  spiky: () => [
    hair({ thick: 0.018, front: 0.225, locks: 8, jag: 0.03 }),
    ...Array.from({ length: 13 }, (_, i): Box => {
      const a = i * 2.4,
        r = 0.03 + 0.0068 * i;
      return {
        size: [0.056, 0.07, 0.056],
        at: [Math.sin(a) * r * 0.8, 0.326 - r * r * 4.2, Math.cos(a) * r],
        rot: [Math.cos(a) * r * 7, 0, -Math.sin(a) * r * 7],
        taperTop: 0.12,
      };
    }),
  ],
  curly: () => [
    hair({ thick: 0.02, front: 0.225, back: 0.06 }),
    ...Array.from({ length: 34 }, (_, i): Box => {
      const up = 1 - ((i + 0.5) / 34) * 0.95,
        a = i * 2.399963,
        out = Math.sqrt(1 - up * up),
        cos = Math.cos(a);
      // Lower down only at the back and sides: the face stays clear.
      const y = 0.14 + up * 0.175;
      return {
        size: [0.066, 0.062, 0.066],
        at: [Math.sin(a) * out * 0.133, y, cos * out * (cos > 0 ? 0.155 : 0.15)],
        round: 0.95,
      };
    }).filter((b) => b.at[2] < 0.05 || b.at[1] > 0.245),
  ],
  cap: () => [
    hair({ thick: 0.012, front: 0.235, side: 0.14, back: 0.05, jag: 0 }),
    {
      ...PLAIN,
      accent: true,
      wrap: { thick: 0.024, to: (a) => 0.212 - 0.014 * (1 - Math.cos(a)) },
    },
    {
      size: [0.19, 0.012, 0.12],
      at: [0, 0.214, 0.175],
      rot: [0.16, 0, 0],
      round: 0.75,
      accent: true,
    },
    { size: [0.022, 0.012, 0.022], at: [0, 0.318, 0], round: 0.9, accent: true },
  ],
  long: () => [
    hair({ thick: 0.03, front: 0.212, side: -0.03, back: -0.09, locks: 4, jag: 0.02, sweep: -0.6 }),
  ],
  bob: () => [hair({ thick: 0.034, front: 0.2, side: 0.03, back: 0.012, locks: 7, jag: 0.014 })],
  ponytail: () => [
    hair({ thick: 0.018, back: 0.07, locks: 3, jag: 0.026, sweep: 1 }),
    { size: [0.05, 0.05, 0.05], at: [0, 0.225, -0.155], round: 0.9, accent: true },
    {
      size: [0.085, 0.25, 0.075],
      at: [0, 0.245, -0.18],
      rot: [0.3, 0, 0],
      taperBottom: 0.4,
      round: 0.6,
      top: true,
    },
  ],
  bun: () => [
    hair({ thick: 0.018, back: 0.075, locks: 3, jag: 0.022, sweep: -1 }),
    { size: [0.12, 0.11, 0.12], at: [0, 0.335, -0.065], round: 0.95 },
  ],
  pigtails: () => [
    hair({ thick: 0.022, back: 0.06, locks: 7 }),
    ...[-1, 1].flatMap((s): Box[] => [
      { size: [0.045, 0.045, 0.045], at: [s * 0.138, 0.175, -0.055], round: 0.9, accent: true },
      {
        size: [0.075, 0.2, 0.075],
        at: [s * 0.15, 0.185, -0.06],
        rot: [0.1, 0, s * 0.35],
        taperBottom: 0.45,
        round: 0.6,
        top: true,
      },
    ]),
  ],
  // Hijab: over the head and ears with an oval left for the face, under the chin, and falling
  // over the shoulders.
  hijab: () => {
    const WIDE = 0.98,
      oval = (a: number) => Math.sqrt(Math.max(0, 1 - (a / WIDE) ** 2)),
      under = (a: number) => 0.105 - 0.108 * oval(a);
    return [
      {
        ...PLAIN,
        accent: true,
        wrap: { thick: 0.03, to: (a) => (Math.abs(a) < WIDE ? 0.105 + 0.12 * oval(a) : -0.05) },
      },
      { ...PLAIN, accent: true, wrap: { thick: 0.03, from: under, to: () => -0.05 } },
      {
        size: [0.27, 0.15, 0.27],
        at: [0, -0.045, 0],
        round: 0.75,
        taperBottom: 1.3,
        accent: true,
      },
    ];
  },
};

// ---------- faces (the skull's front, in the measures of Luna's own face: 512 × 512) ----------
const FACE = 256;
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const shade = (n: number, k: number) => hex(new THREE.Color(n).multiplyScalar(k).getHex());
const mix = (a: string, b: string, k: number) =>
  '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
function drawFace(ctx: CanvasRenderingContext2D, look: GuestLook) {
  const f = look.face,
    skin = hex(look.skin),
    warm = mix(skin, '#c4512f', 0.32),
    line = mix(shade(look.skin, 0.4), '#3a1a10', 0.6),
    hair = shade(look.hair, 0.9),
    TAU = Math.PI * 2;
  ctx.setTransform(FACE / 512, 0, 0, FACE / 512, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 512, 512);
  ctx.lineCap = ctx.lineJoin = 'round';
  const glow = (x: number, y: number, rx: number, ry: number, colour: string, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, colour);
      g.addColorStop(1, colour + '00');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    },
    stroke = (colour: string, width: number, path: () => void) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      path();
      ctx.stroke();
    };
  glow(256, 190, 260, 120, warm, 0.5);
  if (f.blush) for (const s of [-1, 1]) glow(256 + s * 126, 382, 72, 42, '#ee6a55', 0.5);
  if (f.beard === 'stubble') glow(256, 470, 170, 70, hair, 0.28);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(256 + s * 93, 314);
    ctx.scale(s, 1);
    if (f.eyes === 'happy')
      stroke(line, 8, () => {
        ctx.moveTo(-32, 8);
        ctx.quadraticCurveTo(4, -34, 38, 4);
      });
    else if (f.eyes === 'dot') {
      ctx.fillStyle = line;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 18, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(s * 4, -7, 4.4, 5.4, 0, 0, TAU);
      ctx.fill();
      stroke(line, 5, () => {
        ctx.moveTo(-20, -18);
        ctx.quadraticCurveTo(4, -32, 28, -14);
      });
    } else {
      // How wide open, and how tall the iris is.
      const open = { oval: 0.94, round: 1.06, narrow: 0.62, sleepy: 0.72 }[f.eyes as 'oval'] ?? 0.9,
        lid = f.eyes === 'sleepy' ? -14 : -38 * open;
      ctx.beginPath();
      ctx.moveTo(-36, 4);
      ctx.bezierCurveTo(-26, lid, 24, lid - 6, 42, -4);
      ctx.bezierCurveTo(42, 16 * open, 28, 36 * open, 6, 37 * open);
      ctx.bezierCurveTo(-18, 38 * open, -32, 24 * open, -36, 4);
      ctx.closePath();
      ctx.fillStyle = '#fcf4ec';
      ctx.fill();
      ctx.save();
      ctx.clip();
      const iris = ctx.createLinearGradient(0, -34, 0, 36);
      iris.addColorStop(0, f.eyeColor);
      iris.addColorStop(0.5, mix(f.eyeColor, '#8a5128', 0.45));
      iris.addColorStop(1, mix(f.eyeColor, '#d99a55', 0.75));
      ctx.fillStyle = iris;
      ctx.beginPath();
      ctx.ellipse(0, 0, 25, 33 * Math.max(0.86, open), 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1c0d08';
      ctx.beginPath();
      ctx.ellipse(0, 1, 10, 13, 0, 0, TAU);
      ctx.fill();
      glow(0, -34 * open, 60, 24, '#1c0d08', 0.6);
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(s * 8, -12 * open, 7.5, 8, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      stroke(line, look.male ? 7 : 9, () => {
        ctx.moveTo(-38, 5);
        ctx.bezierCurveTo(-27, lid - 2, 24, lid - 9, 44, -5);
        if (!look.male) ctx.lineTo(55, -13);
      });
      if (f.eyes === 'sleepy')
        stroke(warm, 3, () => {
          ctx.moveTo(-28, -24);
          ctx.quadraticCurveTo(6, -40, 38, -20);
        });
    }
    if (f.brows)
      stroke(hair, f.brows === 2 ? 11 : 6, () => {
        ctx.moveTo(-30, -68);
        ctx.quadraticCurveTo(8, f.brows === 2 ? -82 : -88, 46, -64);
      });
    if (f.freckles) {
      ctx.fillStyle = warm;
      for (const [x, y] of [
        [6, 54],
        [20, 60],
        [34, 52],
        [-6, 62],
        [12, 70],
      ]) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, TAU);
        ctx.fill();
      }
    }
    if (f.glasses) {
      ctx.fillStyle = '#ffffff1c';
      ctx.beginPath();
      ctx.ellipse(3, 2, 58, 52, 0, 0, TAU);
      ctx.fill();
      stroke('#2b2522', 7, () => {
        ctx.ellipse(3, 2, 58, 52, 0, 0, TAU);
        ctx.moveTo(61, -8);
        ctx.lineTo(160, -22);
      });
    }
    ctx.restore();
  }
  if (f.glasses)
    stroke('#2b2522', 7, () => {
      ctx.moveTo(226, 312);
      ctx.quadraticCurveTo(256, 298, 286, 312);
    });
  glow(256, 376, 17, 10, warm, 0.9);
  ctx.save();
  ctx.translate(0, -20);
  if (f.beard === 'full') {
    // Moustache joined to a beard along the jaw and chin.
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(108, 372);
    ctx.bezierCurveTo(120, 440, 160, 430, 196, 426);
    ctx.quadraticCurveTo(256, 402, 316, 426);
    ctx.bezierCurveTo(352, 430, 392, 440, 404, 372);
    ctx.lineTo(430, 540);
    ctx.lineTo(82, 540);
    ctx.closePath();
    ctx.fill();
  }
  const lips = mix(shade(look.skin, 0.62), '#a03a2c', 0.55),
    smile = (w: number, deep: number) => {
      ctx.beginPath();
      ctx.moveTo(256 - w, 438);
      ctx.quadraticCurveTo(256, 446, 256 + w, 438);
      ctx.quadraticCurveTo(256 + w * 0.7, 438 + deep, 256, 438 + deep);
      ctx.quadraticCurveTo(256 - w * 0.7, 438 + deep, 256 - w, 438);
      ctx.closePath();
    };
  if (f.mouth === 'grin') {
    smile(38, 34);
    ctx.fillStyle = '#7c2c25';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fff8f0';
    ctx.fillRect(200, 430, 112, 18);
    ctx.fillStyle = '#ec8576';
    ctx.beginPath();
    ctx.ellipse(256, 474, 26, 14, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    smile(38, 34);
    ctx.strokeStyle = lips;
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (f.mouth === 'o') {
    ctx.fillStyle = '#7c2c25';
    ctx.beginPath();
    ctx.ellipse(256, 448, 11, 13, 0, 0, TAU);
    ctx.fill();
  } else
    stroke(lips, 6, () => {
      if (f.mouth === 'smile') {
        ctx.moveTo(224, 440);
        ctx.quadraticCurveTo(256, 464, 288, 440);
      } else if (f.mouth === 'flat') {
        ctx.moveTo(234, 447);
        ctx.quadraticCurveTo(256, 451, 278, 447);
      } else {
        ctx.moveTo(230, 450);
        ctx.quadraticCurveTo(262, 458, 286, 438);
      }
    });
  if (f.beard === 'mustache')
    stroke(hair, 11, () => {
      ctx.moveTo(214, 430);
      ctx.quadraticCurveTo(238, 416, 256, 424);
      ctx.quadraticCurveTo(274, 416, 298, 430);
    });
  ctx.restore();
  if (f.beard === 'goatee') {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(256, 488, 28, 20, 0, 0, TAU);
    ctx.fill();
  }
}

// Luna's cloth, turned grey (brightness kept, average lifted to ~0.85) so a colour tints it
// cleanly while the weave and folds stay. One grey copy per source texture.
const greys = new WeakMap<THREE.Texture, THREE.Texture>();
function greyOf(source: THREE.Texture) {
  const known = greys.get(source);
  if (known) return known;
  const image = source.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.width) return source;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
  const mean = Math.max(1, sum / (px.length / 4));
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.min(255, ((px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / mean) * 217);
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(data, 0, 0);
  const grey = sameSettings(new THREE.CanvasTexture(canvas), source);
  greys.set(source, grey);
  return grey;
}
function sameSettings<T extends THREE.Texture>(texture: T, source: THREE.Texture): T {
  texture.flipY = source.flipY;
  texture.magFilter = source.magFilter;
  texture.minFilter = source.minFilter;
  texture.wrapS = source.wrapS;
  texture.wrapT = source.wrapT;
  texture.colorSpace = source.colorSpace;
  texture.generateMipmaps = source.generateMipmaps;
  return texture;
}

/** Grown-up proportions: legs, torso and arms longer, head a little smaller. */
function growUp(model: THREE.Object3D) {
  const LEGS = 1.34,
    TORSO = 1.16;
  const node = (name: string) => model.getObjectByName(name);
  const body = node('Luna_Body');
  if (body) body.position.y *= LEGS;
  for (const side of ['L', 'R']) {
    const leg = node('Luna_Leg_' + side);
    if (leg) {
      leg.position.y *= LEGS;
      leg.scale.y = LEGS;
    }
    const arm = node('Luna_Arm_' + side);
    if (arm) {
      arm.position.y *= TORSO;
      arm.scale.y = 1.18;
    }
  }
  // The shoes keep their height (the ground is 0.255 below the knee in Luna's measures).
  model.traverse((n) => {
    if (!/_(sole|sneaker|sneaker_laces)$/.test(n.name)) return;
    n.scale.y = 1 / LEGS;
    n.position.y = -0.255 * (1 - 1 / LEGS);
  });
  // The shirt (merged with the collar) stretches up from the waist; the neck and head ride on it.
  node('Luna_Body_shirt')?.scale.setY(TORSO);
  const neck = node('Luna_Body_neck'),
    head = node('Luna_Head');
  if (neck) neck.position.y += 0.4 * (TORSO - 1);
  if (head) head.position.y *= TORSO;
  node('Luna_Head')?.scale.setScalar(0.84);
}

export function guestRig(luna: THREE.Group, height: number) {
  const model = luna.clone(true);
  const own = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const geometries: THREE.BufferGeometry[] = [];
  // Luna's own hair goes; each guest gets the hairstyles below instead.
  const lunaHair = model.getObjectByName('Luna_Head_hair');
  let hairSource: THREE.MeshStandardMaterial | null = null;
  lunaHair?.traverse((n) => {
    if (n instanceof THREE.Mesh) hairSource = n.material as THREE.MeshStandardMaterial;
  });
  lunaHair?.removeFromParent();
  model.getObjectByName('Luna_Body_bow')?.removeFromParent();
  // Fewer draw calls: under each joint, pieces sharing a material become one mesh. The
  // barista-only pieces are dropped.
  const parents = new Set<THREE.Object3D>();
  model.traverse((node) => {
    if (node instanceof THREE.Mesh && node.parent) parents.add(node.parent);
  });
  for (const parent of parents) {
    const batches = new Map<THREE.Material, THREE.Mesh[]>();
    for (const child of [...parent.children]) {
      if (!(child instanceof THREE.Mesh)) continue;
      if (STAFF_ONLY.test(child.name) || STAFF_ONLY.test((child.material as THREE.Material).name)) {
        parent.remove(child);
        continue;
      }
      const list = batches.get(child.material as THREE.Material) ?? [];
      list.push(child);
      batches.set(child.material as THREE.Material, list);
    }
    for (const [material, parts] of batches) {
      if (parts.length < 2) continue;
      const sources = parts.map((part) => {
        part.updateMatrix();
        return part.geometry.clone().applyMatrix4(part.matrix);
      });
      const merged = mergeGeometries(sources);
      sources.forEach((g) => g.dispose());
      if (!merged) continue;
      geometries.push(merged);
      parts.forEach((part) => parent.remove(part));
      const one = new THREE.Mesh(merged, material);
      one.name = parts[0].name;
      parent.add(one);
    }
  }
  growUp(model);
  // Upper arms and forearms get a skin of their own: shirt-coloured long sleeves with a hijab.
  let armSkin: THREE.Material | null = null;
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !/Arm_[LR]_upper|Elbow_[LR]_forearm/.test(node.name))
      return;
    if (!armSkin) {
      armSkin = (node.material as THREE.Material).clone();
      armSkin.name = 'Guest arm skin';
    }
    node.material = armSkin;
  });
  // The ears in a group of their own, so their outline hides with them under a hijab.
  const ears = new THREE.Group();
  const earMesh = model.getObjectByName('Luna_Head_ear');
  if (earMesh?.parent) {
    earMesh.parent.add(ears);
    ears.add(earMesh);
  }
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    // Each guest gets its own materials so it can be recoloured alone.
    const source = node.material as THREE.MeshStandardMaterial;
    let copy = own.get(source);
    if (!copy) {
      copy = source.clone();
      own.set(source, copy);
    }
    node.material = copy;
  });
  const rig = lunaCafeRig(model, height);

  // Hairstyles, built once and switched with the look (guests are reused for new visitors).
  const head = model.getObjectByName('Luna_Head');
  const hairMat =
    (hairSource as THREE.MeshStandardMaterial | null)?.clone() ??
    new THREE.MeshStandardMaterial({ name: 'Luna hair', roughness: 0.95, vertexColors: true });
  const accentMat = new THREE.MeshStandardMaterial({
    name: 'Guest accent',
    roughness: 0.9,
    vertexColors: true,
  });
  const styles = new Map<HairStyle, THREE.Group>();
  for (const [style, build] of Object.entries(STYLES) as [HairStyle, () => Box[]][]) {
    const group = new THREE.Group();
    group.name = 'Guest_hair_' + style;
    group.visible = false;
    const boxes = build();
    for (const accent of [false, true]) {
      const parts = boxes.filter((b) => !!b.accent === accent).map(boxGeometry);
      if (!parts.length) continue;
      const merged = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      if (!merged) continue;
      geometries.push(merged);
      const mesh = new THREE.Mesh(merged, accent ? accentMat : hairMat);
      mesh.name = group.name + (accent ? '_accent' : '');
      group.add(mesh);
    }
    head?.add(group);
    styles.set(style, group);
  }

  // Each guest's own face, redrawn for every new look.
  let faceCanvas: HTMLCanvasElement | null = null,
    faceCtx: CanvasRenderingContext2D | null = null,
    faceTexture: THREE.CanvasTexture | null = null;

  let size = 1;
  return {
    rig,
    /** Luna's rig (knees included). */
    update(age: number, stride: number, task: string, reduced: boolean, climb = 0, phase = 0) {
      rig.update(age, stride, task, reduced, climb, { phase, run: false });
    },
    materials: [...own.values(), hairMat, accentMat],
    geometries,
    /** Hip height above the soles, and half the leg's thickness, at this guest's size. */
    hip: () => rig.hip * size,
    legHalf: () => rig.legHalf * size,
    setLook(look: GuestLook) {
      size = look.size;
      rig.root.scale.setScalar(size);
      styles.forEach((group, style) => (group.visible = style === look.style));
      ears.visible = look.style !== 'hijab';
      if (!faceCanvas && typeof document !== 'undefined') {
        faceCanvas = document.createElement('canvas');
        faceCanvas.width = faceCanvas.height = FACE;
        faceCtx = faceCanvas.getContext('2d');
      }
      if (faceCtx) drawFace(faceCtx, look);
      // Looked up on each call: the scene swaps in toon copies of these materials after loading.
      model.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const m = node.material as THREE.MeshStandardMaterial;
        if (/face/i.test(m.name)) {
          if (!faceTexture && m.map && faceCanvas) {
            faceTexture = sameSettings(new THREE.CanvasTexture(faceCanvas), m.map);
            // The model's own texture is stored flipped (glTF); this canvas is drawn upright.
            faceTexture.flipY = !m.map.flipY;
          }
          if (faceTexture && m.map !== faceTexture) {
            m.map = faceTexture;
            m.needsUpdate = true;
          }
          if (faceTexture) faceTexture.needsUpdate = true;
          m.color.setHex(0xffffff);
          return;
        }
        const key =
          m.name === 'Guest arm skin'
            ? look.style === 'hijab'
              ? 'shirt'
              : 'skin'
            : PARTS.find(([, pattern]) => pattern.test(m.name))?.[0];
        if (!key) return;
        if (m.map && !m.userData.grey) {
          m.map = greyOf(m.map);
          m.userData.grey = true;
          m.needsUpdate = true;
        }
        m.color.setHex(look[key]);
      });
    },
  };
}
