// What the musicians of Noisegasm hear in an uploaded song: where its beats fall, how loud it is, and
// roughly when somebody sings. It is worked out once, in the browser of the admin who uploads it, and
// kept beside the song; a visitor fetches only these notes, not the song a second time.

export type Rhythm = {
  /** When every beat falls, in seconds; the first of them opens a bar of four. */
  beats: Float32Array;
  /** Beats in a second, over the whole song. */
  tempo: number;
  /** Pictures in a second of the two that follow. */
  rate: number;
  /** How loud it is, from 0 to 1. */
  loud: Float32Array;
  /** How much of a voice there is, from 0 to 1: a guess, by what lies in the middle and moves. */
  voice: Float32Array;
};

const RATE = 11025,
  SIZE = 512,
  HOP = 128;

/** The strengths of the frequencies in `re`; both arrays are used up. */
function transform(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len,
      half = len >> 1;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(a * k),
        s = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const j = i + half,
          x = re[j] * c - im[j] * s,
          y = re[j] * s + im[j] * c;
        re[j] = re[i] - x;
        im[j] = im[i] - y;
        re[i] += x;
        im[i] += y;
      }
    }
  }
}
/** The mean of what lies within `by` places on either side. */
function smooth(v: Float32Array, by: number) {
  const out = new Float32Array(v.length);
  let sum = 0;
  for (let i = 0; i < Math.min(by, v.length); i++) sum += v[i];
  for (let i = 0; i < v.length; i++) {
    if (i + by < v.length) sum += v[i + by];
    if (i - by - 1 >= 0) sum -= v[i - by - 1];
    out[i] = Math.max(0, sum) / (Math.min(v.length - 1, i + by) - Math.max(0, i - by) + 1);
  }
  return out;
}
/** The value that `part` of all values lie below. */
const share = (v: Float32Array, part: number) =>
  Float32Array.from(v).sort()[Math.floor((v.length - 1) * part)] || 0;

/** Beats in a second: how far the onsets have to be moved to fall on themselves again. */
function pace(onset: Float32Array, rate: number) {
  const like = (lag: number) => {
    const n = onset.length - Math.ceil(lag) - 1,
      whole = Math.floor(lag),
      part = lag - whole;
    let sum = 0;
    for (let i = 0; i < n; i++)
      sum += onset[i] * (onset[i + whole] * (1 - part) + onset[i + whole + 1] * part);
    return n > 0 ? sum / n : 0;
  };
  let best = 0,
    tempo = 82 / 60;
  // A calm beat is preferred: the players nod and tap to it.
  for (let bpm = 62; bpm <= 124; bpm += 0.5) {
    const lag = (rate * 60) / bpm,
      score =
        (like(lag) + 0.6 * like(lag * 2) + 0.5 * like(lag * 4) + 0.35 * like(lag / 2)) *
        Math.exp(-0.5 * (Math.log2(bpm / 86) / 0.65) ** 2);
    if (score > best) {
      best = score;
      tempo = bpm / 60;
    }
  }
  return tempo;
}
/** The row of onsets that is strongest and yet evenly spaced (after Daniel Ellis). */
function follow(onset: Float32Array, period: number) {
  const n = onset.length,
    score = new Float32Array(n),
    from = new Int32Array(n).fill(-1),
    [near, far] = [Math.round(period * 0.6), Math.round(period * 1.6)];
  for (let i = 0; i < n; i++) {
    let best = 0;
    for (let d = near; d <= far && d <= i; d++) {
      const s = score[i - d] - 60 * Math.log(d / period) ** 2;
      if (from[i] < 0 ? s > 0 : s > best) {
        best = s;
        from[i] = i - d;
      }
    }
    score[i] = onset[i] + best;
  }
  let at = Math.max(0, n - Math.round(period));
  for (let i = at; i < n; i++) if (score[i] > score[at]) at = i;
  const out: number[] = [];
  for (; at >= 0; at = from[at]) out.push(at);
  return out.reverse();
}

/** `left` and `right` are the same for a song in one channel. */
export async function hearSamples(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  /** Lets the page breathe in between. */
  rest: () => Promise<void> = async () => {},
): Promise<Rhythm | null> {
  const count = Math.floor((left.length - SIZE) / HOP),
    rate = sampleRate / HOP;
  if (count < rate * 8) return null;
  const window_ = Float32Array.from(
      { length: SIZE },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE),
    ),
    half = SIZE / 2,
    bin = (hz: number) => Math.min(half - 1, Math.round((hz * SIZE) / sampleRate)),
    [v0, v1, low] = [bin(260), bin(3200), bin(160)],
    [mr, mi, sr, si] = [0, 1, 2, 3].map(() => new Float32Array(SIZE)),
    before = new Float32Array(half),
    [flux, bass, power, middle] = [0, 1, 2, 3].map(() => new Float32Array(count));
  for (let f = 0; f < count; f++) {
    for (let i = 0; i < SIZE; i++) {
      const [l, r] = [left[f * HOP + i], right[f * HOP + i]];
      mr[i] = (l + r) * 0.5 * window_[i];
      sr[i] = (l - r) * 0.5 * window_[i];
    }
    mi.fill(0);
    si.fill(0);
    transform(mr, mi);
    transform(sr, si);
    for (let k = 1; k < half; k++) {
      const m = Math.hypot(mr[k], mi[k]),
        s = Math.hypot(sr[k], si[k]),
        now = Math.log1p(6 * (m + s)),
        up = Math.max(0, now - before[k]);
      before[k] = now;
      flux[f] += up;
      if (k <= low) bass[f] += up;
      power[f] += m * m + s * s;
      // A voice stands in the middle: what both sides share, less what they do not.
      if (k >= v0 && k <= v1) middle[f] += Math.max(0, m - 1.6 * s) ** 2;
    }
    if (f % 500 === 499) await rest();
  }
  // ---- the beats
  const mean = smooth(flux, Math.round(rate * 0.6)),
    onset = flux.map((x, i) => Math.max(0, x - mean[i])),
    top = share(onset, 0.98) || 1;
  for (let i = 0; i < count; i++) onset[i] = Math.min(1.5, onset[i] / top);
  const soft = smooth(onset, 1);
  await rest();
  const tempo = pace(soft, rate);
  await rest();
  const rows = follow(soft, rate / tempo);
  if (rows.length < 8) return null;
  // The beat that the bass falls on most is the first of the bar.
  const heavy = [0, 0, 0, 0];
  rows.forEach((at, i) => {
    for (let k = -2; k <= 3; k++) heavy[i % 4] += bass[at + k] ?? 0;
  });
  const first = heavy.indexOf(Math.max(...heavy)),
    // A frame is heard at its middle.
    beats = Float32Array.from(rows.slice(first), (at) => (at * HOP + half) / sampleRate);

  // ---- how loud, and whether somebody sings
  const strong = smooth(power.map(Math.sqrt), Math.round(rate * 0.12)),
    most = share(strong, 0.95) || 1,
    loud = strong.map((x) => Math.min(1, x / most)),
    voiced = smooth(middle.map(Math.sqrt), 3),
    ground = smooth(voiced, Math.round(rate * 1.2)),
    crest = share(voiced, 0.93) || 1,
    voice = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const part = voiced[i] / (Math.sqrt(power[i]) + most * 0.05),
      // Syllables rise out of what lasts; long notes stay as they are.
      rise = 0.5 + 0.5 * Math.min(1.4, voiced[i] / (ground[i] || 1));
    voice[i] = (voiced[i] / crest) * rise * Math.min(1, part * 1.5);
  }
  const quiet = share(voice, 0.3),
    full = Math.max(share(voice, 0.94), quiet + 1e-4);
  for (let i = 0; i < count; i++)
    voice[i] = Math.min(1, Math.max(0, (voice[i] - quiet * 1.15) / (full - quiet)));
  return { beats, tempo, rate, loud, voice: smooth(voice, 2) };
}

/** Where the song is at `time`, counted in beats from the first bar, and how fast it goes there. */
export function beatAt({ beats, tempo }: Rhythm, time: number) {
  const last = beats.length - 1;
  if (time <= beats[0]) return { beat: (time - beats[0]) * tempo, tempo };
  if (time >= beats[last]) return { beat: last + (time - beats[last]) * tempo, tempo };
  let [a, b] = [0, last];
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    if (beats[mid] <= time) a = mid;
    else b = mid;
  }
  const long = beats[b] - beats[a];
  return { beat: a + (time - beats[a]) / long, tempo: 1 / long };
}
export const valueAt = (v: Float32Array, rate: number, time: number) =>
  v[Math.min(v.length - 1, Math.max(0, Math.floor(time * rate)))] ?? 0;

/** Raised when the listening changes, so that songs are listened to again. */
export const HEARING = 1;
/** Small enough to send: beats in milliseconds, the rest at some twenty pictures a second, as text. */
export type Notes = { beats: number[]; tempo: number; rate: number; loud: string; voice: string };
export function pack({ beats, tempo, rate, loud, voice }: Rhythm): Notes {
  const every = Math.max(1, Math.round(rate / 20)),
    text = (v: Float32Array) => {
      let out = '';
      for (let i = 0; i < v.length; i += every) {
        let most = 0;
        for (let k = i; k < Math.min(v.length, i + every); k++) most = Math.max(most, v[k]);
        out += Math.round(Math.min(1, most) * 35).toString(36);
      }
      return out;
    };
  return {
    beats: Array.from(beats, (b) => Math.round(b * 1000)),
    tempo: Math.round(tempo * 1e4) / 1e4,
    rate: rate / every,
    loud: text(loud),
    voice: text(voice),
  };
}
export function unpack(n: Notes): Rhythm {
  const read = (s: string) => Float32Array.from(s, (c) => parseInt(c, 36) / 35);
  return {
    beats: Float32Array.from(n.beats, (b) => b / 1000),
    tempo: n.tempo,
    rate: n.rate,
    loud: read(n.loud),
    voice: read(n.voice),
  };
}

/** Listens to the song at `src`; null when it has no beat to follow, or this browser cannot read it. */
export async function hear(src: string) {
  const file = await fetch(src);
  if (!file.ok) return null;
  const bytes = await file.arrayBuffer();
  let song: AudioBuffer | null = null;
  // A low rate is enough and saves a phone much memory; not every browser goes that low.
  for (const rate of [RATE, 22050, 44100]) {
    try {
      song = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes.slice(0));
      break;
    } catch {
      /* The next rate. */
    }
  }
  if (!song) return null;
  const by = Math.max(1, Math.round(song.sampleRate / RATE)),
    thin = (v: Float32Array) =>
      by === 1
        ? v
        : Float32Array.from({ length: Math.floor(v.length / by) }, (_, i) => {
            let sum = 0;
            for (let k = 0; k < by; k++) sum += v[i * by + k];
            return sum / by;
          }),
    left = thin(song.getChannelData(0)),
    right = song.numberOfChannels > 1 ? thin(song.getChannelData(1)) : left;
  return hearSamples(left, right, song.sampleRate / by, () => new Promise((r) => setTimeout(r)));
}
