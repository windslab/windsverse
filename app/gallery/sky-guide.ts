// The Sun, the Moon and the planets, and the hours of Pangkep. Only words and numbers, no drawing.

export type Body =
  | 'Sun'
  | 'Moon'
  | 'Mercury'
  | 'Venus'
  | 'Mars'
  | 'Jupiter'
  | 'Saturn'
  | 'Uranus'
  | 'Neptune';
export const BODIES: {
  id: Body;
  name: string;
  kind: string;
  tint: number;
  map: string;
  /** The same in greater detail, for large screens. */
  fine?: string;
}[] = [
  {
    id: 'Moon',
    name: 'Bulan',
    kind: 'Satelit Bumi',
    tint: 0xf3eee2,
    map: '/sky/moon-lroc-2k.jpg',
    fine: '/sky/moon-lroc-8k.webp',
  },
  {
    id: 'Venus',
    name: 'Venus',
    kind: 'Planet',
    tint: 0xfff4ce,
    map: '/sky/planets/2k_venus_atmosphere.jpg',
    fine: '/sky/planets/4k_venus_atmosphere.webp',
  },
  {
    id: 'Jupiter',
    name: 'Jupiter',
    kind: 'Planet',
    tint: 0xffe6c4,
    map: '/sky/planets/2k_jupiter.jpg',
    fine: '/sky/planets/4k_jupiter.webp',
  },
  {
    id: 'Saturn',
    name: 'Saturnus',
    kind: 'Planet',
    tint: 0xf4dfae,
    map: '/sky/planets/2k_saturn.jpg',
    fine: '/sky/planets/4k_saturn.webp',
  },
  {
    id: 'Mars',
    name: 'Mars',
    kind: 'Planet',
    tint: 0xffa67c,
    map: '/sky/planets/2k_mars.jpg',
    fine: '/sky/planets/4k_mars.webp',
  },
  {
    id: 'Mercury',
    name: 'Merkurius',
    kind: 'Planet',
    tint: 0xe2d3bc,
    map: '/sky/planets/2k_mercury.jpg',
    fine: '/sky/planets/4k_mercury.webp',
  },
  {
    id: 'Uranus',
    name: 'Uranus',
    kind: 'Planet',
    tint: 0xb9e4e2,
    map: '/sky/planets/2k_uranus.jpg',
  },
  {
    id: 'Neptune',
    name: 'Neptunus',
    kind: 'Planet',
    tint: 0x8fb0ff,
    map: '/sky/planets/2k_neptune.jpg',
  },
  {
    id: 'Sun',
    name: 'Matahari',
    kind: 'Bintang kita',
    tint: 0xffe9b0,
    map: '/sky/planets/2k_sun.jpg',
  },
];

const WINDS = [
  'utara',
  'timur laut',
  'timur',
  'tenggara',
  'selatan',
  'barat daya',
  'barat',
  'barat laut',
];
export const heading = (degrees: number) =>
  WINDS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];

const HOUR = 3600000,
  DAY = 24 * HOUR,
  /** Pangkep keeps WITA, eight hours ahead of UTC. */
  AHEAD = 8 * HOUR;
/** Noon in Pangkep, before the night that `time` belongs to. */
export const noon = (time: number) =>
  Math.floor((time + AHEAD - DAY / 2) / DAY) * DAY + DAY / 2 - AHEAD;
/** Nine o'clock in the evening of today in Pangkep. */
export const evening = (now: number) => Math.floor((now + AHEAD) / DAY) * DAY + 21 * HOUR - AHEAD;
/** Whether it is dark in Pangkep: from half past six to a quarter past five. */
export const dark = (time: number) => {
  const h = (((time + AHEAD) % DAY) + DAY) % DAY;
  return h > 18.5 * HOUR || h < 5.25 * HOUR;
};

/** The showers of meteors one can see from Pangkep, in the order of the year. */
export const SHOWERS = [
  [
    'quadrantid',
    'Quadrantid',
    0,
    3,
    230,
    49,
    1.4,
    1,
    '3 Januari',
    'Puncaknya hanya beberapa jam. Asalnya diduga dari asteroid 2003 EH1, sisa komet yang sudah padam. Dari Pangkep titik asalnya rendah di utara menjelang subuh.',
  ],
  [
    'lyrid',
    'Lyrid',
    3,
    22,
    272,
    34,
    1,
    1.1,
    '22 April',
    'Debu komet Thatcher. Orang Tiongkok sudah mencatatnya pada 687 SM, jadi ini salah satu hujan meteor tertua yang tertulis.',
  ],
  [
    'aquariid',
    'Eta Aquariid',
    4,
    6,
    338,
    -1,
    1.3,
    1.35,
    '6 Mei',
    'Debu komet Halley. Meteornya cepat, sekitar 66 km per detik, dan sering meninggalkan jejak yang bertahan beberapa detik. Langit selatan melihatnya lebih baik daripada langit utara.',
  ],
  [
    'perseid',
    'Perseid',
    7,
    12,
    48,
    58,
    1.6,
    1.25,
    '12 Agustus',
    'Debu komet Swift-Tuttle, dan paling terkenal di belahan bumi utara. Dari Pangkep titik asalnya rendah di utara menjelang subuh.',
  ],
  [
    'orionid',
    'Orionid',
    9,
    21,
    95,
    16,
    1.1,
    1.35,
    '21 Oktober',
    'Juga debu komet Halley, yang dilewati Bumi untuk kedua kalinya dalam setahun. Meteornya tampak datang dari dekat rasi Orion.',
  ],
  [
    'leonid',
    'Leonid',
    10,
    17,
    152,
    22,
    1,
    1.45,
    '17 November',
    'Debu komet Tempel-Tuttle, yang tercepat dari semuanya: sekitar 71 km per detik. Pada 1833 meteornya jatuh begitu banyak sampai orang mengira langit runtuh.',
  ],
  [
    'geminid',
    'Geminid',
    11,
    14,
    112,
    33,
    2.2,
    0.8,
    '14 Desember',
    'Yang paling ramai setiap tahun. Asalnya bukan komet, melainkan asteroid 3200 Phaethon. Meteornya agak lambat, terang, dan sering kekuningan.',
  ],
].map(([id, name, month, date, ra, dec, many, swift, when, story]) => ({
  id: id as string,
  name: name as string,
  month: month as number,
  date: date as number,
  ra: ra as number,
  dec: dec as number,
  /** How many fall, and how fast, against the others. */
  many: many as number,
  swift: swift as number,
  line: `Hujan meteor, puncaknya sekitar ${when}`,
  when: when as string,
  story: story as string,
}));
/** Midnight of the next night on which a shower is at its best: the morning that belongs to its date. */
export const nextPeak = ({ month, date }: { month: number; date: number }, now: number) => {
  const year = new Date(now + AHEAD).getUTCFullYear(),
    night = (y: number) => Date.UTC(y, month, date) - AHEAD;
  return night(year) + DAY > now ? night(year) : night(year + 1);
};
