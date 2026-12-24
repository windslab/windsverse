// How the leaves of the menu book move, seen from its foot: x to the right, z up from the desk, the
// fold at x = 0. Kept apart from the drawing, so that a test can look for leaves that touch.

export const W = 14.85,
  SHEETS = 6,
  /** From the fold to the sheets, from one sheet to the next, the boards, the frame of the cover. */
  GAP = 0.12,
  LAYER = 0.42,
  BOARD = 0.3,
  FRAME = 0.95,
  /** How far the leather reaches past the sheets. */
  EDGE = 0.7,
  FOLDS = 36;

const mix = (a: number, b: number, t: number) => a + (b - a) * t,
  part = (t: number, from: number, to: number) => {
    const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
    return u * u * u * (u * (u * 6 - 15) + 10);
  };
export const ease = (t: number) => part(t, 0, 1);

/** The front cover: where its hinge is and how far it has swung over, from 0 to pi. */
export function coverAt(turned: number) {
  const t = ease(turned);
  return {
    z: mix(BOARD + LAYER * (SHEETS + 1), BOARD + FRAME, t) + Math.sin(t * Math.PI) * 0.5,
    angle: t * Math.PI,
  };
}
/** The height at which the sheets are sewn in: it rises with the cover that lies under them. */
export const seamAt = (cover: number) => mix(0.9, 1.62, ease(cover));

/**
 * A sheet, turned from 0 (right) to 1 (left). One lifts it by its outer edge, which goes ahead; on
 * the other side the fold comes down first, and the outer edge settles last.
 */
export function sheetAt(i: number, turned: number, cover: number, xs: number[], zs: number[]) {
  const t = ease(turned),
    seam = seamAt(cover) + mix(SHEETS - 1 - i, i, t) * 0.03,
    base = mix(BOARD + LAYER * (SHEETS - i), BOARD + FRAME + LAYER * (i + 1), part(t, 0.2, 0.8)),
    bend = Math.sin(t * Math.PI * 2) * 0.8;
  let x = GAP * Math.cos(t * Math.PI),
    z = 0;
  for (let k = 0; k <= FOLDS; k++) {
    const far = k / FOLDS,
      angle = Math.min(Math.PI, Math.max(0, t * Math.PI + bend * (far - 0.35))),
      // From the seam every sheet rises or falls to its own height in the stack.
      up = 1 - (1 - Math.min(1, far / 0.16)) ** 2;
    if (k) {
      x += (Math.cos(angle) * W) / FOLDS;
      z += (Math.sin(angle) * W) / FOLDS;
    }
    xs[k] = x;
    zs[k] = seam + z + (base - seam) * up;
  }
}

/** Moves every leaf a little on its way to where it belongs; `held` follows a finger instead. */
export function advance(
  turned: number[],
  leaf: number,
  held: number | null,
  pull: number,
  dt: number,
) {
  let moving = false;
  const before = [...turned];
  before.forEach((t, i) => {
    const to = held === i ? Math.min(0.98, Math.max(0.02, pull)) : leaf > i ? 1 : 0;
    if (t === to) return;
    const by = to - t,
      far = held === i ? Math.abs(by) * (1 - Math.exp(-dt * 16)) : dt / 1.1;
    let next = Math.abs(by) <= Math.max(far, 0.0005) ? to : t + Math.sign(by) * far;
    // When several turn, each keeps its distance from the one before it.
    if (to > t && i > 0) next = Math.max(t, Math.min(next, clear(before[i - 1], -1)));
    if (to < t && i < SHEETS) next = Math.min(t, Math.max(next, clear(before[i + 1], 1)));
    if (next !== t) turned[i] = next;
    moving = true;
  });
  return moving;
}
const clear = (other: number, side: 1 | -1) =>
  side < 0 ? (other >= 1 ? 1 : other - 0.26) : other <= 0 ? 0 : other + 0.26;
