import assert from 'node:assert/strict';
import test from 'node:test';
import { FRAMES, programme } from '../app/gallery/album';
import { ALBUM, ART, pieceAt, pieceId, TUBE } from '../app/gallery/pieces';
import type { Memoir, MemoirType } from '../lib/memoir-types';

const some = (type: MemoirType, count: number): Memoir[] =>
  Array.from({ length: count }, (_, i) => ({
    id: type + i,
    type,
    title: '',
    src: '',
    thumb: '',
  }));

test('the televisions are never empty, and uploads come first', () => {
  assert.ok(programme([]).reel.length >= 10);
  const { reel, art } = programme([...some('painting', 2), ...some('video', 3)]);
  assert.equal(reel[0].type, 'video');
  assert.equal(art.length, 2);
  assert.ok(reel.every((one) => one.type !== 'painting'));
  assert.equal(programme(some('photo', 25)).reel.length, 25);
});

test('paintings the wall has no room for play on the televisions', () => {
  const { reel, art } = programme(some('painting', FRAMES + 2));
  assert.equal(art.length, FRAMES);
  assert.equal(reel.filter((one) => one.type === 'painting').length, 2);
});

test('every television and painting has an address of its own', () => {
  for (const i of [ALBUM, TUBE, TUBE + 71, ART, ART + 5])
    assert.equal(pieceAt('memoirs', pieceId(i)), i);
  assert.equal(pieceAt('memoirs', 'lukisan-0'), null);
  assert.equal(pieceAt('memoirs', 'buka'), null);
  assert.equal(pieceAt('library', 'tv-1'), null);
});
