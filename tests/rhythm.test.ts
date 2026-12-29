import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatAt, hearSamples, pack, unpack, valueAt } from '../lib/rhythm';

const RATE = 11025;
/** A small song: a plucked note on every beat, a low one on the first of the bar, a voice in the middle. */
function song(bpm: number, seconds: number, start: number) {
  const left = new Float32Array(RATE * seconds),
    right = new Float32Array(RATE * seconds),
    long = 60 / bpm;
  for (let b = 0; start + b * long < seconds - 1; b++) {
    const from = Math.round((start + b * long) * RATE);
    for (let i = 0; i < RATE * 0.35; i++) {
      const t = i / RATE,
        x = Math.exp(-t * 9) * Math.sin(2 * Math.PI * (b % 4 ? 330 : 440) * t),
        low = b % 4 ? 0 : 1.2 * Math.exp(-t * 7) * Math.sin(2 * Math.PI * 82 * t);
      left[from + i] += 0.5 * x + low * 0.5;
      right[from + i] += 0.2 * x + low * 0.5;
    }
  }
  // Somebody sings from second 10 to 20.
  for (let i = RATE * 10; i < RATE * 20; i++) {
    const t = i / RATE,
      v =
        0.3 *
        Math.sin(2 * Math.PI * 520 * t + 3 * Math.sin(t * 30)) *
        (0.6 + 0.4 * Math.sin(t * 14));
    left[i] += v;
    right[i] += v;
  }
  return [left, right] as const;
}

for (const bpm of [72, 97, 118])
  test(`beats of a song at ${bpm} are found, with the first of the bar`, async () => {
    const [l, r] = song(bpm, 40, 1.3),
      one = await hearSamples(l, r, RATE);
    assert.ok(one);
    assert.ok(Math.abs(one.tempo * 60 - bpm) < 1.5, `${one.tempo * 60}`);
    const long = 60 / bpm;
    let worst = 0;
    for (const at of one.beats.slice(2, -3)) {
      const off = ((((at - 1.3) / long) % 1) + 1) % 1;
      worst = Math.max(worst, Math.min(off, 1 - off) * long);
    }
    assert.ok(worst < 0.05, `${worst}`);
    // Counted from the first bar, a bar begins where the low note is.
    const { beat } = beatAt(one, 1.3 + long * 16);
    assert.ok(Math.abs(beat - Math.round(beat / 4) * 4) < 0.15, `${beat}`);
  });

test('a voice in the middle is told from the playing', async () => {
  const [l, r] = song(90, 40, 1),
    one = (await hearSamples(l, r, RATE))!;
  const mean = (a: number, b: number) => {
    let s = 0;
    for (let t = a; t < b; t += 0.05) s += valueAt(one.voice, one.rate, t);
    return s / ((b - a) / 0.05);
  };
  assert.ok(mean(11, 19) > 0.4 && mean(23, 37) < 0.15, `${mean(11, 19)} ${mean(23, 37)}`);
});

test('packed for sending it stays the same, and small', async () => {
  const [l, r] = song(90, 40, 1),
    one = (await hearSamples(l, r, RATE))!,
    sent = JSON.stringify(pack(one)),
    back = unpack(JSON.parse(sent));
  assert.ok(sent.length < 4000, `${sent.length}`);
  for (let t = 2; t < 38; t += 0.37) {
    assert.ok(Math.abs(beatAt(back, t).beat - beatAt(one, t).beat) < 0.01);
    assert.ok(Math.abs(valueAt(back.voice, back.rate, t) - valueAt(one.voice, one.rate, t)) < 0.35);
  }
});

test('time goes on evenly between beats, and a very short sound has none', async () => {
  const [l, r] = song(80, 30, 1),
    one = (await hearSamples(l, r, RATE))!;
  let last = -Infinity;
  for (let t = 0; t < 32; t += 0.1) {
    const { beat } = beatAt(one, t);
    assert.ok(beat > last);
    last = beat;
  }
  assert.equal(await hearSamples(l.slice(0, RATE), r.slice(0, RATE), RATE), null);
});
