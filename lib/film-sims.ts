// Looks in the spirit of Fujifilm's film simulations, worked out as colour tables. They are our own
// approximations: every look is a tone curve, a strength for each family of colours, and a tint for
// shadows and highlights.
import type { CurvePoint, Film, Lut } from './film';

/** Hue shift in degrees, strength, and how much lighter or darker this family of colours gets. */
type Band = [turn: number, strength: number, light: number];
type Family = 'magenta' | 'red' | 'orange' | 'yellow' | 'green' | 'cyan' | 'blue';
type Recipe = {
  id: string;
  name: string;
  /** What the camera shows for it in the corner of its screen. */
  code: string;
  note: string;
  color: string;
  preview: string;
  tone: CurvePoint[];
  strength: number;
  bands?: Partial<Record<Family, Band>>;
  shadows?: [number, number, number];
  lights?: [number, number, number];
  /** Black and white: how much of red, green and blue goes in. */
  mono?: [number, number, number];
  grain: number;
};

const RECIPES: Recipe[] = [
  {
    id: 'provia',
    name: 'Provia',
    code: 'STD',
    note: 'Standar. Warna alami untuk segala suasana.',
    color: '#4c7fb0',
    preview: 'saturate(1.06) contrast(1.04)',
    tone: [
      [0, 0],
      [64, 58],
      [128, 131],
      [192, 200],
      [255, 255],
    ],
    strength: 1.07,
    grain: 0.012,
  },
  {
    id: 'velvia',
    name: 'Velvia',
    code: 'V',
    note: 'Vivid. Warna pekat dan kontras untuk pemandangan.',
    color: '#1f8a4c',
    preview: 'saturate(1.45) contrast(1.14)',
    tone: [
      [0, 0],
      [48, 34],
      [128, 129],
      [200, 216],
      [255, 255],
    ],
    strength: 1.4,
    bands: { green: [4, 1.08, -0.06], blue: [2, 1.1, -0.1], orange: [-2, 0.94, 0] },
    grain: 0.012,
  },
  {
    id: 'astia',
    name: 'Astia',
    code: 'S',
    note: 'Soft. Lembut di kulit, tetap cerah di langit dan daun.',
    color: '#e3a18f',
    preview: 'saturate(1.08) contrast(0.95) brightness(1.03)',
    tone: [
      [0, 6],
      [64, 67],
      [128, 137],
      [200, 208],
      [255, 253],
    ],
    strength: 1.03,
    bands: {
      orange: [-3, 0.92, 0.06],
      red: [0, 0.96, 0.03],
      green: [0, 1.12, 0],
      blue: [0, 1.14, 0],
    },
    grain: 0.012,
  },
  {
    id: 'classic-chrome',
    name: 'Classic Chrome',
    code: 'CC',
    note: 'Redup dan tenang, seperti foto majalah lama.',
    color: '#7c8a8c',
    preview: 'saturate(0.72) contrast(1.08) sepia(0.06)',
    tone: [
      [0, 6],
      [52, 40],
      [128, 123],
      [200, 199],
      [255, 246],
    ],
    strength: 0.75,
    bands: {
      red: [3, 0.92, -0.05],
      orange: [2, 0.88, 0],
      yellow: [-6, 0.86, -0.04],
      green: [-8, 0.78, -0.08],
      cyan: [-4, 0.95, -0.1],
      blue: [-16, 0.92, -0.14],
    },
    shadows: [-0.006, 0.004, 0.01],
    lights: [0.012, 0.006, -0.012],
    grain: 0.03,
  },
  {
    id: 'reala-ace',
    name: 'Reala Ace',
    code: 'RA',
    note: 'Warna setia pada aslinya dengan kontras tegas.',
    color: '#3f9d8f',
    preview: 'contrast(1.07)',
    tone: [
      [0, 1],
      [64, 54],
      [128, 128],
      [196, 205],
      [255, 254],
    ],
    strength: 0.98,
    bands: { orange: [0, 0.97, 0.02], green: [3, 0.95, 0] },
    grain: 0.02,
  },
  {
    id: 'pro-neg',
    name: 'Pro Neg. Std',
    code: 'NS',
    note: 'Halus dan datar, cocok untuk potret wajah.',
    color: '#c9b39d',
    preview: 'saturate(0.86) contrast(0.92) brightness(1.02)',
    tone: [
      [0, 9],
      [64, 71],
      [128, 134],
      [200, 200],
      [255, 249],
    ],
    strength: 0.85,
    bands: { orange: [-1, 0.95, 0.04] },
    grain: 0.014,
  },
  {
    id: 'classic-neg',
    name: 'Classic Neg.',
    code: 'NC',
    note: 'Seperti rol film swalayan: bayangan kehijauan, merah menonjol.',
    color: '#b5533c',
    preview: 'saturate(0.95) contrast(1.12) sepia(0.12) hue-rotate(-4deg)',
    tone: [
      [0, 11],
      [48, 38],
      [128, 127],
      [196, 209],
      [255, 249],
    ],
    strength: 0.93,
    bands: {
      red: [-5, 1.14, -0.04],
      orange: [-3, 0.96, 0.02],
      yellow: [-5, 0.82, 0],
      green: [18, 0.7, -0.12],
      cyan: [-6, 0.9, -0.06],
      blue: [-14, 0.84, -0.06],
    },
    shadows: [-0.022, 0.014, 0.012],
    lights: [0.026, 0.002, -0.016],
    grain: 0.05,
  },
  {
    id: 'nostalgic-neg',
    name: 'Nostalgic Neg.',
    code: 'NN',
    note: 'Cahaya kekuningan, seperti album foto tahun 70-an.',
    color: '#d9973f',
    preview: 'sepia(0.28) saturate(1.1) contrast(0.96) brightness(1.03)',
    tone: [
      [0, 12],
      [64, 69],
      [128, 135],
      [200, 206],
      [255, 249],
    ],
    strength: 1,
    bands: {
      blue: [-14, 0.78, 0],
      cyan: [-8, 0.82, 0],
      green: [-10, 0.88, -0.03],
      red: [3, 1.08, 0],
    },
    shadows: [0.018, 0.002, -0.008],
    lights: [0.045, 0.012, -0.075],
    grain: 0.04,
  },
  {
    id: 'eterna',
    name: 'Eterna',
    code: 'E',
    note: 'Cinema. Warna lembut dan bayangan dalam seperti film layar lebar.',
    color: '#536a75',
    preview: 'saturate(0.68) contrast(0.86)',
    tone: [
      [0, 17],
      [64, 73],
      [128, 126],
      [200, 186],
      [255, 234],
    ],
    strength: 0.68,
    bands: { green: [8, 0.88, -0.04], blue: [-8, 0.92, 0] },
    shadows: [-0.012, 0.004, 0.014],
    grain: 0.024,
  },
  {
    id: 'bleach-bypass',
    name: 'Eterna Bleach Bypass',
    code: 'EB',
    note: 'Hampir tanpa warna, sangat kontras dan dramatis.',
    color: '#8d8f8b',
    preview: 'saturate(0.35) contrast(1.3)',
    tone: [
      [0, 0],
      [64, 38],
      [128, 122],
      [192, 211],
      [255, 251],
    ],
    strength: 0.26,
    shadows: [-0.006, 0.002, 0.008],
    grain: 0.05,
  },
  {
    id: 'acros',
    name: 'Acros',
    code: 'A',
    note: 'Hitam putih tajam dengan butiran halus.',
    color: '#2f3130',
    preview: 'grayscale(1) contrast(1.14)',
    tone: [
      [0, 2],
      [56, 43],
      [128, 128],
      [200, 213],
      [255, 254],
    ],
    strength: 0,
    mono: [0.33, 0.55, 0.12],
    grain: 0.06,
  },
  {
    id: 'sepia',
    name: 'Sepia',
    code: 'SEP',
    note: 'Cokelat hangat, seperti foto zaman kakek nenek.',
    color: '#8a6238',
    preview: 'grayscale(1) sepia(0.7)',
    tone: [
      [0, 10],
      [64, 62],
      [128, 132],
      [200, 206],
      [255, 248],
    ],
    strength: 0,
    mono: [0.3, 0.59, 0.11],
    shadows: [0.035, 0.004, -0.03],
    lights: [0.03, -0.004, -0.085],
    grain: 0.05,
  },
];

/** Where each family lies on the wheel of (blue − light, red − light), in degrees. */
const WHEEL: [Family, number][] = [
  ['magenta', 45],
  ['red', 113],
  ['orange', 145],
  ['yellow', 173],
  ['green', 225],
  ['cyan', 293],
  ['blue', 353],
];
const light = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b,
  within = (v: number) => Math.min(1, Math.max(0, v));

/** One colour (0–1) as this look renders it. */
export function render(id: string, r: number, g: number, b: number): [number, number, number] {
  const look = RECIPES.find((one) => one.id === id)!;
  let out: [number, number, number];
  if (look.mono) {
    const y = r * look.mono[0] + g * look.mono[1] + b * look.mono[2];
    out = [y, y, y];
  } else {
    let y = light(r, g, b);
    const u = b - y,
      v = r - y,
      chroma = Math.hypot(u, v);
    let angle = (Math.atan2(v, u) * 180) / Math.PI,
      strength = look.strength;
    if (look.bands && chroma > 1e-4) {
      const at = (angle + 360) % 360,
        next = WHEEL.findIndex(([, a]) => a > at),
        [to, end] = WHEEL[next < 0 ? 0 : next],
        [from, begin] = WHEEL[(next <= 0 ? WHEEL.length : next) - 1],
        whole = (end - begin + 360) % 360,
        t = ((at - begin + 360) % 360) / whole,
        k = t * t * (3 - 2 * t),
        p = look.bands[from] ?? [0, 1, 0],
        q = look.bands[to] ?? [0, 1, 0],
        mix = (i: 0 | 1 | 2) => p[i] + (q[i] - p[i]) * k;
      angle += mix(0);
      strength *= mix(1);
      y *= 1 + mix(2) * Math.min(1, chroma * 2);
    }
    // Colours that are strong already are pushed less, so that nothing breaks into flat patches.
    if (strength > 1) strength = 1 + (strength - 1) * (1 - Math.min(1, chroma) * 0.55);
    const a = (angle * Math.PI) / 180,
      blue = Math.cos(a) * chroma * strength,
      red = Math.sin(a) * chroma * strength;
    out = [y + red, y - (0.299 * red + 0.114 * blue) / 0.587, y + blue];
  }
  const curve = tones(look);
  out = out.map((c) => {
    const x = within(c) * 255,
      i = Math.min(254, Math.floor(x));
    return (curve[i] + (curve[i + 1] - curve[i]) * (x - i)) / 255;
  }) as typeof out;
  const y = light(...out);
  return out.map((c, i) =>
    within(c + (look.shadows?.[i] ?? 0) * (1 - y) ** 2 + (look.lights?.[i] ?? 0) * y ** 1.5),
  ) as typeof out;
}

const curves = new Map<string, Float64Array>();
/** The tone curve through its points: smooth, and never overshooting (Fritsch and Carlson). */
function tones({ id, tone }: Recipe) {
  let table = curves.get(id);
  if (table) return table;
  table = new Float64Array(256);
  const n = tone.length,
    slope = tone.slice(1).map(([x, y], i) => (y - tone[i][1]) / (x - tone[i][0])),
    bend = tone.map((_, i) =>
      !i || i === n - 1
        ? slope[i ? n - 2 : 0]
        : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i] || 1),
    );
  for (let x = 0, k = 0; x < 256; x++) {
    while (k < n - 2 && x > tone[k + 1][0]) k++;
    const h = tone[k + 1][0] - tone[k][0],
      s = (x - tone[k][0]) / h;
    table[x] =
      (2 * s ** 3 - 3 * s ** 2 + 1) * tone[k][1] +
      (s ** 3 - 2 * s ** 2 + s) * h * bend[k] +
      (3 * s ** 2 - 2 * s ** 3) * tone[k + 1][1] +
      (s ** 3 - s ** 2) * h * bend[k + 1];
  }
  curves.set(id, table);
  return table;
}

const SIZE = 25,
  tables = new Map<string, Lut>();
function table(id: string): Lut {
  let lut = tables.get(id);
  if (!lut) {
    const data = new Uint8Array(SIZE ** 3 * 3),
      m = SIZE - 1;
    for (let b = 0, i = 0; b < SIZE; b++)
      for (let g = 0; g < SIZE; g++)
        for (let r = 0; r < SIZE; r++)
          for (const c of render(id, r / m, g / m, b / m)) data[i++] = Math.round(c * 255);
    tables.set(id, (lut = { size: SIZE, data }));
  }
  return lut;
}

/** As films for the camera. Their colour table is made the first time it is needed. */
export const SIMULATIONS: Film[] = RECIPES.map(
  ({ id, name, code, note, color, preview, grain }) => ({
    id,
    name,
    code,
    note,
    color,
    preview,
    // The table does everything; at 0.8 the grade that follows leaves the contrast alone.
    grade: { gain: [1, 1, 1], lift: [0, 0, 0], contrast: 0.8, saturation: 1 },
    grain,
    vignette: 0,
    get lut() {
      return table(id);
    },
  }),
);
