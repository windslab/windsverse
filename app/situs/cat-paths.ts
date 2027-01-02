// Where the cat can go, worked out beforehand from the café model (scripts/situs/jalur.py): spots
// ten centimetres apart on every floor, table, wall and roof, and the leaps between them.
import * as THREE from 'three';

const STEP = 0.1,
  X0 = -6.55,
  Y0 = -5.6,
  WIDE = 128;

/** A stretch on foot, or a leap from the first point to the second. */
export type Leg = { jump: boolean; points: THREE.Vector3[]; long: number; lengths: number[] };
export type Paths = Awaited<ReturnType<typeof loadPaths>>;

export async function loadPaths(url: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const all = new Int16Array(await answer.arrayBuffer()),
    count = all[0],
    links = all[1],
    col = (n: number) => all[2 + n * 4],
    row = (n: number) => all[3 + n * 4],
    high = (n: number) => all[4 + n * 4] / 1000,
    room = (n: number) => all[5 + n * 4],
    cells = new Map<number, number[]>(),
    leaps = new Map<number, number[]>();
  for (let n = 0; n < count; n++) {
    const key = col(n) * WIDE + row(n),
      there = cells.get(key);
    if (there) there.push(n);
    else cells.set(key, [n]);
  }
  for (let k = 0; k < links; k++) {
    const a = all[2 + count * 4 + k * 2],
      b = all[3 + count * 4 + k * 2];
    for (const [p, q] of [[a, b], [b, a]]) leaps.set(p, [...(leaps.get(p) ?? []), q]); // prettier-ignore
  }
  const point = (n: number) =>
      new THREE.Vector3(X0 + col(n) * STEP, high(n), -(Y0 + row(n) * STEP)),
    beside = (n: number, a: number, b: number) => {
      const slack = high(n) > 2.4 ? 2 : 1;
      return (cells.get((col(n) + a) * WIDE + row(n) + b) ?? []).find(
        (m) => Math.abs(high(m) - high(n)) < (a && b ? 0.075 : 0.06) * slack,
      );
    },
    /** One can walk straight from a to b. */
    clear = (a: number, b: number) => {
      const dx = col(b) - col(a),
        dy = row(b) - row(a),
        steps = Math.max(Math.abs(dx), Math.abs(dy)),
        enough = Math.min(1, room(a), room(b));
      let here = a;
      for (let k = 1; k <= steps; k++) {
        const x = Math.round((dx * k) / steps) + col(a) - col(here),
          y = Math.round((dy * k) / steps) + row(a) - row(here),
          next = beside(here, x, y);
        if (next === undefined || room(next) < enough) return false;
        here = next;
      }
      return here === b;
    };
  const makeLeg = (jump: boolean, points: THREE.Vector3[]): Leg => {
    const lengths = [0];
    for (let k = 1; k < points.length; k++)
      lengths.push(
        lengths[k - 1] + Math.hypot(points[k].x - points[k - 1].x, points[k].z - points[k - 1].z),
      );
    return { jump, points, lengths, long: lengths[lengths.length - 1] };
  };
  /** From spot to spot: as straight as it goes, corners cut, heights kept. */
  const onFoot = (spots: number[]): Leg => {
    const kept = [spots[0]];
    for (let k = 0; k < spots.length - 1; ) {
      let far = Math.min(spots.length - 1, k + 40);
      while (far > k + 1 && !clear(spots[k], spots[far])) far--;
      // The ground between two corners may rise and fall: keep it every 30 centimetres.
      const a = point(spots[k]),
        b = point(spots[far]);
      if (Math.abs(a.y - b.y) > 0.02)
        for (let m = k + 3; m < far - 1; m += 3) kept.push(-spots[m] - 1);
      kept.push(spots[far]);
      k = far;
    }
    let line: THREE.Vector3[] = [];
    kept.forEach((n, i) => {
      if (n >= 0) return void line.push(point(n));
      // Height only: on the straight line between its neighbours.
      const before = line[line.length - 1],
        after = point(kept.slice(i).find((m) => m >= 0)!),
        own = point(-n - 1),
        whole = Math.hypot(after.x - before.x, after.z - before.z),
        k = Math.min(0.9, Math.hypot(own.x - before.x, own.z - before.z) / Math.max(whole, 0.01));
      line.push(
        new THREE.Vector3(
          before.x + (after.x - before.x) * k,
          own.y,
          before.z + (after.z - before.z) * k,
        ),
      );
    });
    for (let round = 0; round < 3; round++) {
      const next = [line[0]];
      for (let k = 0; k < line.length - 1; k++) {
        const d = line[k].distanceTo(line[k + 1]),
          cut = Math.min(0.25, 0.14 / Math.max(d, 0.01));
        if (k) next.push(line[k].clone().lerp(line[k + 1], cut));
        if (k < line.length - 2) next.push(line[k + 1].clone().lerp(line[k], cut));
      }
      next.push(line[line.length - 1]);
      line = next;
    }
    return makeLeg(false, line);
  };
  const nearest = (p: THREE.Vector3) => {
    let best = 0,
      least = Infinity;
    for (let n = 0; n < count; n++) {
      const d =
        (X0 + col(n) * STEP - p.x) ** 2 +
        (Y0 + row(n) * STEP + p.z) ** 2 +
        4 * (high(n) - p.y) ** 2 +
        (room(n) ? 0 : 0.05);
      if (d < least) [best, least] = [n, d];
    }
    return best;
  };
  // Mostly where one can see it: the courtyard, the terrace, the walls and the pavement.
  const seen: number[][] = [[], [], [], []];
  for (let n = 0; n < count; n++) {
    if (room(n) < 1) continue;
    const x = X0 + col(n) * STEP,
      y = Y0 + row(n) * STEP,
      z = high(n);
    const inside = x > -1 && y < -1.9 && z < 2.3;
    seen[inside ? 3 : x < -5.2 ? 2 : z > 0.3 ? 1 : x < 1.3 ? 0 : 3].push(n);
  }
  return {
    point,
    nearest,
    room,
    roomAt: (p: THREE.Vector3) => {
      const there = cells.get(
        Math.round((p.x - X0) / STEP) * WIDE + Math.round((-p.z - Y0) / STEP),
      );
      return there
        ? Math.max(0, ...there.filter((n) => Math.abs(high(n) - p.y) < 0.15).map(room))
        : 0;
    },
    /** How high the ground is under a foot, if there is any close to `y`. */
    under(x: number, z: number, y: number) {
      const there =
        cells.get(Math.round((x - X0) / STEP) * WIDE + Math.round((-z - Y0) / STEP)) ?? [];
      const n = there.find((m) => Math.abs(high(m) - y) < 0.09);
      return n === undefined ? undefined : high(n);
    },
    /** A spot at random: on something, on the ground, on the pavement or, seldom, indoors. */
    somewhere(near?: number, far = 4) {
      for (let k = 0; ; k++) {
        const r = Math.random(),
          kind = seen[r < 0.34 ? 0 : r < 0.8 ? 1 : r < 0.92 ? 2 : 3],
          n = kind[Math.floor(Math.random() * kind.length)];
        if (n === undefined) continue;
        if (near === undefined || k > 60) return n;
        const d = point(n).distanceTo(point(near));
        if (d < far && d > 1.2 && high(n) < 0.7) return n;
      }
    },
    /** A free spot for a short spring from n, or -1. */
    ahead(n: number) {
      const turn = Math.random() * Math.PI * 2;
      for (let k = 0; k < 10; k++) {
        const a = turn + k * 0.63,
          b = (
            cells.get(
              (col(n) + Math.round(Math.cos(a) * 6)) * WIDE + row(n) + Math.round(Math.sin(a) * 6),
            ) ?? []
          ).find((m) => Math.abs(high(m) - high(n)) < 0.06);
        if (b !== undefined && room(b) > 1 && clear(n, b)) return b;
      }
      return -1;
    },
    /** The way from a to b, or nothing. Shortest first (A*), keeping off edges, leaps costing extra. */
    route(a: number, b: number): Leg[] | undefined {
      if (a === b) return undefined;
      const cost = new Float32Array(count).fill(Infinity),
        from = new Int32Array(count).fill(-1),
        heap: [number, number][] = [[0, a]],
        rest = (n: number) => Math.hypot(col(n) - col(b), row(n) - row(b)) * STEP;
      const push = (item: [number, number]) => {
        let k = heap.push(item) - 1;
        while (k && heap[(k - 1) >> 1][0] > item[0]) {
          heap[k] = heap[(k - 1) >> 1];
          k = (k - 1) >> 1;
        }
        heap[k] = item;
      };
      const pop = () => {
        const top = heap[0],
          last = heap.pop()!;
        if (heap.length) {
          let k = 0;
          for (;;) {
            let c = 2 * k + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[c][0] >= last[0]) break;
            heap[k] = heap[c];
            k = c;
          }
          heap[k] = last;
        }
        return top;
      };
      const closed = new Uint8Array(count);
      cost[a] = 0;
      while (heap.length) {
        const [, n] = pop();
        if (closed[n]) continue;
        closed[n] = 1;
        if (n === b) break;
        const go = (m: number | undefined, price: number) => {
          if (m === undefined || cost[n] + price >= cost[m]) return;
          cost[m] = cost[n] + price;
          from[m] = n;
          push([cost[m] + rest(m), m]);
        };
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++) {
            if (!x && !y) continue;
            const m = beside(n, x, y);
            if (m !== undefined)
              go(m, Math.hypot(x, y) * STEP * (room(m) ? (room(m) < 2 ? 1.35 : 1) : 3));
          }
        for (const m of leaps.get(n) ?? [])
          go(
            m,
            0.5 +
              Math.hypot(col(m) - col(n), row(m) - row(n)) * STEP +
              Math.abs(high(m) - high(n)) * 0.6,
          );
      }
      if (from[b] < 0) return undefined;
      const spots = [b];
      while (spots[0] !== a) spots.unshift(from[spots[0]]);
      const legs: Leg[] = [];
      let run = [a];
      const walked = () => {
        if (run.length > 1) legs.push(onFoot(run));
      };
      for (let k = 1; k < spots.length; k++) {
        const near =
          Math.abs(col(spots[k]) - col(spots[k - 1])) < 2 &&
          Math.abs(row(spots[k]) - row(spots[k - 1])) < 2;
        if (near) run.push(spots[k]);
        else {
          walked();
          legs.push(makeLeg(true, [point(spots[k - 1]), point(spots[k])]));
          run = [spots[k]];
        }
      }
      walked();
      return legs;
    },
    /** The point `far` metres along a stretch. */
    along({ points, lengths }: Leg, far: number, to: THREE.Vector3) {
      let k = 1;
      while (k < points.length - 1 && lengths[k] < far) k++;
      const part = lengths[k] - lengths[k - 1];
      return to.lerpVectors(
        points[k - 1],
        points[k],
        part > 1e-6 ? Math.min(1, Math.max(0, (far - lengths[k - 1]) / part)) : 1,
      );
    },
  };
}
