// The light over the café at an hour of the day. Shared by the lights on it
// and the words on the page, so that they always agree.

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

export function dayAt(hour: number) {
  const at = hour < 5 ? 24 : hour;
  const lamps = at < 12 ? 1 - smooth(5.5, 6.6, at) : smooth(17, 18.6, at),
    // The sun goes from one side of the street front over the roof to the back.
    round = ((at - 6) / 12) * Math.PI;
  return {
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
