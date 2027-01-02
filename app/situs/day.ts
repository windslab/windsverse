// The light over the café at an hour of the day. Shared by the sky behind the café, the lights on
// it and the words on the page, so that they always agree.

export type Rgb = [number, number, number];
const hex = (s: string): Rgb => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as Rgb;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The first and last hour one can slide to. */
export const FIRST = 6,
  LAST = 24;
/** From here on the lamps are on and the page is dark. */
export const DUSK = 18;
export const isNight = (at: number) => at >= DUSK || at < FIRST - 0.5;

/** Hour, colour overhead, colour behind the roof. */
const SKY: [number, Rgb, Rgb][] = [
  [5, hex('1b2440'), hex('5a4a63')],
  [6, hex('7fa9ad'), hex('ffdcae')],
  [7.5, hex('6fb0b4'), hex('fbe9c4')],
  [10, hex('4fa0b0'), hex('cfe6d2')],
  [14, hex('459bae'), hex('d6e8cf')],
  [16, hex('74a9aa'), hex('f6e0b0')],
  [17.2, hex('b9a099'), hex('ffc27c')],
  [17.9, hex('b58a9c'), hex('ffa867')],
  [18.15, hex('4c4268'), hex('c9705c')],
  [18.8, hex('252b4f'), hex('6b4a69')],
  [20, hex('10162c'), hex('2b3253')],
  [24, hex('0a0e1d'), hex('1a2039')],
];

export function dayAt(hour: number) {
  const at = hour < 5 ? 24 : hour;
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] <= at) i++;
  const [from, topA, lowA] = SKY[i],
    [to, topB, lowB] = SKY[i + 1],
    t = clamp01((at - from) / (to - from)),
    blend = (a: Rgb, b: Rgb) => a.map((v, k) => mix(v, b[k], t)) as Rgb,
    lamps = at < 12 ? 1 - smooth(5.5, 6.6, at) : smooth(17, 18.6, at),
    // The sun goes from one side of the street front over the roof to the back.
    round = ((at - 6) / 12) * Math.PI;
  return {
    top: blend(topA, topB),
    low: blend(lowA, lowB),
    lamps,
    night: at < 12 ? 0 : smooth(17.8, 19.6, at),
    warm: at < 12 ? 1 - smooth(6, 8.5, at) : smooth(15, 17.4, at) * (1 - smooth(17.9, 18.8, at)),
    sun: at < 12 ? smooth(5.6, 7, at) : 1 - smooth(17.3, 18.3, at),
    /** Height over the horizon, 0 to 1, and how far round: 0 rising, 1 set. */
    height: Math.max(0, Math.sin(round)),
    round: clamp01((at - 6) / 12),
  };
}

export const clockText = (at: number) => {
  const minutes = Math.round(at * 60);
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') + '.' + String(minutes % 60).padStart(2, '0')
  );
};
export const mood = (at: number) =>
  at < 5.5 || at >= 22
    ? 'Malam sudah larut.'
    : at < 8.5
      ? 'Matahari baru naik.'
      : at < 15
        ? 'Halaman terang.'
        : at < 17.25
          ? 'Matahari mulai turun.'
          : at < 18.5
            ? 'Lampu-lampu mulai menyala.'
            : 'Di luar gelap, bar masih terang.';
