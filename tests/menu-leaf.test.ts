import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, coverAt, EDGE, GAP, sheetAt, SHEETS, W } from '../app/gallery/menu-leaf';

type Point = [number, number];
const turn = (p: Point, q: Point, r: Point) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]),
  crossing = (a: Point[], b: Point[]) =>
    a.some((q, i) => {
      const p = a[i - 1];
      return (
        i > 0 &&
        b.some((s, j) => {
          const r = b[j - 1];
          return j > 0 && turn(p, q, r) * turn(p, q, s) < 0 && turn(r, s, p) * turn(r, s, q) < 0;
        })
      );
    });
/** Fails when a sheet of the menu book cuts through another, the cover or the back board. */
function check(turned: number[]) {
  const sheets = Array.from({ length: SHEETS }, (_, i) => {
      const xs: number[] = [],
        zs: number[] = [];
      sheetAt(i, turned[i + 1], turned[0], xs, zs);
      return xs.map((x, k): Point => [x, zs[k]]);
    }),
    { z, angle } = coverAt(turned[0]),
    at = (s: number, h: number): Point => [
      s * Math.cos(angle) - h * Math.sin(angle),
      z + s * Math.sin(angle) + h * Math.cos(angle),
    ],
    far = GAP + W + EDGE,
    cover = [at(GAP, 0), at(far, 0), at(far, 1.25), at(GAP, 1.25), at(GAP, 0)],
    back: Point[] = [
      [GAP, 0],
      [GAP, 0.3],
      [far, 0.3],
    ];
  sheets.forEach((one, i) => {
    for (const other of [...sheets.slice(i + 1), cover, back])
      assert.ok(!crossing(one, other), `sheet ${i} touches something at ${turned.join(' ')}`);
  });
  assert.ok(Math.min(...cover.map((p) => p[1])) > -0.02, 'the cover sinks into the desk');
}
const at = (leaf: number) => Array.from({ length: SHEETS + 1 }, (_, i) => (leaf > i ? 1 : 0));

test('no leaf of the menu book passes through another while turning', () => {
  for (let from = 0; from <= SHEETS + 1; from++)
    for (let to = 0; to <= SHEETS + 1; to++) {
      const turned = at(from);
      let steps = 0;
      while (advance(turned, to, null, 0, 1 / 30) && ++steps < 600) check(turned);
      assert.deepEqual(turned, at(to));
    }
});

test('nor when a finger holds it or the guest changes their mind', () => {
  for (let leaf = 0; leaf <= SHEETS; leaf++) {
    const turned = at(leaf);
    for (let i = 0; i < 60; i++) {
      advance(turned, leaf, leaf, Math.abs(Math.sin(i / 10)), 1 / 30);
      check(turned);
    }
  }
  const turned = at(0);
  for (let i = 0; i < 400; i++) {
    advance(turned, i < 20 ? 7 : i < 45 ? 2 : i < 65 ? 5 : i < 100 ? 0 : 3, null, 0, 1 / 30);
    check(turned);
  }
});
