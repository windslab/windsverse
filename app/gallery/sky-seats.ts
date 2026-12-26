// The places on the carpet of the planetarium. Metres from the middle; the door lies at the bottom (+z).

/** Half the width of the stairs up from the door, and of the two stairs between the rows. */
export const AISLE = 1.25,
  STAIR = 0.45;
/** `seats`: how many between the door and the stairs on either side, and how many behind those. */
const ROWS = [
  { name: 'A', r: 2.05, seats: [1, 5] },
  { name: 'B', r: 3.63, seats: [3, 7] },
  { name: 'C', r: 5.08, seats: [4, 10] },
];
export type Seat = { id: string; row: number; x: number; z: number; name: string };
export const SEATS: Seat[] = ROWS.flatMap(({ name, r, seats: [front, back] }, row) => {
  const door = Math.asin((AISLE + 0.4) / r),
    stair = Math.asin((STAIR + 0.35) / r),
    right = Math.PI / 2,
    arcs = [
      [door, right - stair, front],
      [right + stair, 3 * right - stair, back],
      [3 * right + stair, Math.PI * 2 - door, front],
    ];
  return arcs
    .flatMap(([from, to, n]) =>
      Array.from({ length: n }, (_, i) => from + ((i + 0.5) / n) * (to - from)),
    )
    .map((a, i) => ({
      id: name + (i + 1),
      row,
      x: Math.sin(a) * r,
      z: Math.cos(a) * r,
      name: `Baris ${name} nomor ${i + 1}`,
    }));
});
/** Where one lies if one does not choose: in the middle row, a little beside the door. */
export const FIRST_SEAT = SEATS.findIndex(({ id }) => id === 'B1');
