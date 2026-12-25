import assert from 'node:assert/strict';
import test from 'node:test';
import { FILMS, lookOf } from '../lib/film';
import { BUILTIN_FILM_IDS, filmName } from '../lib/film-ids';
import { render, SIMULATIONS } from '../lib/film-sims';

test('server and camera know the same films by the same names', () => {
  assert.deepEqual(
    FILMS.map((f) => f.id),
    BUILTIN_FILM_IDS,
  );
  for (const f of FILMS) assert.equal(filmName(f.id), f.name);
});
test('every simulation keeps greys in order, from dark to light', () => {
  for (const { id } of SIMULATIONS) {
    let before = -1;
    for (let i = 0; i <= 32; i++) {
      const [r, g, b] = render(id, i / 32, i / 32, i / 32),
        y = 0.299 * r + 0.587 * g + 0.114 * b;
      assert.ok(y >= before - 1e-6, `${id} at ${i}`);
      before = y;
    }
  }
});
test('the looks differ the way their films do', () => {
  const vivid = (id: string) => {
    const c = render(id, 0.3, 0.55, 0.75);
    return Math.max(...c) - Math.min(...c);
  };
  assert.ok(vivid('velvia') > vivid('provia'));
  assert.ok(vivid('provia') > vivid('classic-chrome'));
  assert.ok(vivid('classic-chrome') > vivid('bleach-bypass'));
  const grey = render('acros', 0.8, 0.3, 0.1);
  assert.ok(Math.abs(grey[0] - grey[2]) < 1e-9);
  const warm = render('nostalgic-neg', 0.8, 0.8, 0.8);
  assert.ok(warm[0] > warm[2] + 0.05);
});
test('the live picture uses the same colours as the print', () => {
  for (const film of FILMS) {
    const { size, data } = lookOf(film);
    assert.equal(data.length, size ** 3 * 3);
  }
  const { data, size } = lookOf(SIMULATIONS[1]),
    [r, g, b] = [18, 6, 12],
    want = render('velvia', r / (size - 1), g / (size - 1), b / (size - 1)),
    at = ((b * size + g) * size + r) * 3;
  want.forEach((v, i) => assert.ok(Math.abs(v * 255 - data[at + i]) < 3));
});
