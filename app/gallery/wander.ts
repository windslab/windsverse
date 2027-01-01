import * as THREE from 'three';
import { AFLOAT, HILLS } from './afield';
import { FLOORS, footing, PLANS } from './footing';
import { luna as awaken, type Doing, type Seat, type Ladder, type Brink } from './luna-moves';
import { fetchLuna } from './mannequin';
import { SEATS } from './sky-seats';

// Exploring with Luna: she walks through the hall and into every room, and the eye follows behind her.
// Keys, a stick on the screen or a tap on the floor say where to; dragging looks around her.

const { clamp, lerp, smoothstep } = THREE.MathUtils;
/** How wide she is, and how fast she walks: briskly, she never runs. */
const GIRTH = 0.24,
  /** On the stairs of the library, where there is hardly more room than she needs. */
  SLIM = 0.12,
  WALK = 1.12,
  /** What the eye looks at, over her feet, and how far behind her it stays. */
  CHEST = 1.18,
  AWAY = 3.6,
  /** Up on the stairs of the library the whole tower is to be seen, not only the shelf beside her. */
  TOWER = 4.8,
  /** How the guest may zoom: beyond the nearest place the eye stays there and only looks closer. */
  ZOOM = { least: 0.16, near: 0.4, most: 1.9 };
/** Somewhere to sit or lie: where she stands before it, in the room, and which way she faces then. */
type Spot = {
  x: number;
  z: number;
  way: number;
  on?: Seat;
  lie?: number;
  round?: boolean;
  up?: Ladder | Brink;
};
/** How far from the edge of a seat she stands before she sits down. */
const BEFORE = 0.16;
/**
 * A seat by the middle of its front edge, as measured on the furniture itself: `y` is how high its top is
 * over the floor before it. When furniture moves, this has to follow.
 */
const sits = (x: number, z: number, way: number, y: number, half: number, deep = 0.2): Spot => ({
  x: x + Math.sin(way) * BEFORE,
  z: z + Math.cos(way) * BEFORE,
  way,
  on: { y, edge: BEFORE, deep, half },
});
/** The stool in the photo studio: she sits down on it from whichever side she comes. */
const STOOL = { x: 1.5, z: -5.5, r: 0.17 };
/** A place in the tower of the library, so many degrees round it, looking out (1) or in (-1). */
const round = (degrees: number, r: number, out: 1 | -1) => {
  const a = (degrees * Math.PI) / 180,
    [c, s] = [Math.cos(a), Math.sin(a)];
  return { x: c * r, z: -3.6 - s * r, way: Math.atan2(out * c, -out * s) };
};
const REST: Record<string, Spot[]> = {
  library: [
    // Up the ladders on the stairs to the seats in the windows.
    ...[3, 8, 13].map((k, i) => ({
      ...round(8 + ((k + 0.5) * 120) / 18, 3.72, 1),
      up: { seat: [1.895, 1.917, 1.939][i], rungs: 7, side: i % 2 ? -1 : 1, half: 0.7 } as Ladder,
    })),
    // The cushions along the edge of the gallery, with one's feet over the ledge.
    ...Array.from({ length: 6 }, (_, k) => ({
      ...round(150.92 + ((k + 0.5) * 62.45) / 6, 3.74, -1),
      up: { near: 0.13, edge: 0.55, top: 0.075, drop: 0.495 } as Brink,
    })),
    sits(-0.056, -3.2, -0.14, 0.545, 0.27),
    // The long bench along the wall, a place on each of its cushions.
    ...Array.from({ length: 7 }, (_, k) => {
      const a = ((128 + (k + 0.5) * (90 / 7)) * Math.PI) / 180,
        [c, s] = [Math.cos(a), Math.sin(a)];
      return sits(c * 3.33, -3.6 - s * 3.33, Math.atan2(-c, s), 0.49, 0.32);
    }),
  ],
  camera: [
    { ...STOOL, way: 0, on: { y: 0.605, edge: BEFORE, deep: STOOL.r, half: STOOL.r }, round: true },
  ],
  radio: [sits(0.72, -4.5, 0, 0.482, 0.3)],
  member: [
    ...[-5.05, -4.65, -3.75, -3.35].map((z) => sits(-2.44, z, Math.PI / 2, 0.51, 0.3)),
    sits(1.02, -5.45, -0.75, 0.5, 0.27),
  ],
  telescope: SEATS.map(({ x, z, row }, i) => {
    const a = Math.atan2(x, z),
      r = [1.93, 3.53, 5.03][row];
    return {
      x: Math.sin(a) * r,
      z: -6.35 + Math.cos(a) * r,
      way: a + Math.PI,
      lie: i,
    };
  }),
};
export type LunaState = {
  /** Whether she is there and listens. */
  ready: boolean;
  room: number | null;
  /** Whether there is somewhere to rest beside her. */
  rest: 'sit' | 'lie' | 'climb' | null;
  doing: Doing;
  /** Whether it is a ladder she went up. */
  high: boolean;
  /** The place she lies on in the planetarium. */
  seat: number | null;
};
type Way = { side: number; z: number };
const turnBy = (by: number) => Math.atan2(Math.sin(by), Math.cos(by));

/** Some of a material's own colour shows by itself, as much as `glow` says. */
function lit(m: THREE.Material, glow: { value: number }) {
  const before = m.onBeforeCompile,
    key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.uniforms.glow = glow;
    shader.fragmentShader =
      'uniform float glow;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight += diffuseColor.rgb * glow;\n#include <opaque_fragment>',
      );
  };
  m.customProgramCacheKey = () => key + ' lit';
}
/** Where there is little light, or only behind her, she would be a dark shape. */
const GLOW: Record<string, number> = { windstopia: 0.42, telescope: 0, radio: 0.1 };

export function wander(world: {
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  glow: THREE.Texture;
  /** Half the width of the hall and its length; the rooms along it. */
  half: number;
  end: number;
  first: number;
  step: number;
  ids: string[];
  places: Way[];
  prepare: (o: THREE.Object3D) => Promise<unknown>;
  tell: (state: LunaState) => void;
}) {
  const { half, end, ids, places, scene } = world;
  const grounds = new Map<number, ReturnType<typeof footing>>(),
    groundOf = (i: number) => {
      const plan = PLANS[ids[i]];
      if (plan && !grounds.has(i)) grounds.set(i, footing(plan));
      return grounds.get(i);
    };
  let her: ReturnType<typeof awaken> | null = null,
    gone = false,
    active = false,
    held = false,
    room: number | null = null,
    /** How far the round door is open, how the bookcase stands, and the hills once they are there. */
    gate = 0,
    shelf = 0,
    hill: ((x: number, z: number) => number) | null = null,
    /** What she walks to by herself; at the last of them she rests, or is handed to the guest. */
    route: { x: number; z: number; near?: number; wait?: boolean }[] = [],
    then: Spot | null = null,
    /** A place on the floor that was tapped. */
    mark: THREE.Vector2 | null = null,
    stuck = 0,
    seat: number | null = null,
    entering = false,
    told = '';
  // Around her: which way the eye looks, how far up or down, how far away.
  let yaw = Math.PI,
    pitch = 0.16,
    away = AWAY,
    idle = 9,
    /** How far away the guest wants the eye, as a share of its own distance; `zoom` follows `zoomTo`. */
    zoom = 1,
    zoomTo = 1,
    /** How far to the side of her back there is more room for the eye. */
    side = 0,
    /** Whether the guest has turned the eye since she last walked: then it stays there. */
    minded = false,
    beat = 0,
    /** Past which of her shoulders the eye looks: 1 is the right one. */
    shoulder = 1,
    shoulderTo = 1,
    /** Which way round the tower she is going, and where the guest pointed for it. */
    sense = 0,
    aimed = 0,
    /** From where the eye was to behind her: 0 to 1. */
    mix = 1;
  const from = { at: new THREE.Vector3(), look: new THREE.Vector3() },
    eye = { at: new THREE.Vector3(), look: new THREE.Vector3() },
    focus = new THREE.Vector3(),
    probe = new THREE.Vector3(),
    stick = new THREE.Vector2(),
    glow = { value: 0 },
    keys = new Set<string>();
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.7),
    new THREE.MeshBasicMaterial({
      map: world.glow,
      color: 0,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  shade.rotation.x = -Math.PI / 2;

  /** From the building to a room and back: `z` runs out through its door. */
  const into = (i: number, x: number, z: number): [number, number] => {
      const { side, z: at } = places[i],
        dx = x - side * half,
        dz = z - at;
      return side ? [side * dz, -side * dx] : [dx, dz];
    },
    outOf = (i: number, x: number, z: number): [number, number] => {
      const { side, z: at } = places[i];
      return side ? [side * half - side * z, at + side * x] : [x, at + z];
    },
    turnOf = (i: number) => (-places[i].side * Math.PI) / 2,
    box = (x: number, z: number, w: number, near: number, far: number) =>
      Math.min(w - Math.abs(x), near - z, z - far),
    beside = (z: number) => clamp(Math.round((-z - world.first) / world.step), 0, ids.length - 1),
    /** The room she is in, or the one whose door is nearest. */
    about = () => {
      if (room !== null) return room;
      const z = her!.root.position.z,
        last = ids.length - 1;
      return z < -end + 3 ? last : Math.min(last - 1, beside(z));
    };
  const meadow = (x: number, z: number) => {
    const r = Math.hypot(x, z - HILLS);
    return Math.max(Math.min(r - 1.7, 8.8 - r, -0.1 - z), box(x, z, 1.15, 0.8, -1.2));
  };
  /** How far it is to the nearest thing in her way. */
  const clear = (x: number, z: number) => {
    const i = about(),
      [u, v] = into(i, x, z);
    let best = ids[i] === 'windstopia' ? meadow(u, v) : (groundOf(i)?.clear(u, v) ?? -1);
    if (ids[i] === 'library') {
      // The bookcase turns about its middle, right in the doorway.
      const along = clamp(u * Math.cos(shelf) - (v + 0.17) * Math.sin(shelf), -1.16, 1.16),
        off = Math.hypot(u - along * Math.cos(shelf), v + 0.17 + along * Math.sin(shelf)) - 0.19;
      best = Math.min(best, off);
      if (room === null && Math.abs(v) < 0.75 && best < off)
        return Math.min(off, Math.max(best, v));
    }
    if (room !== null && v < -0.8) return best;
    best = Math.max(best, box(x, z, half - 0.03, -0.02, -end));
    if (gate > 0.7) best = Math.max(best, box(x, z, 0.7, 1.9, -1));
    if (z > 0) best = Math.max(best, box(x, z, 3.2, 6.6, 0.95));
    return best;
  };
  const height = (x: number, z: number) => {
    const i = about(),
      [u, v] = into(i, x, z);
    if (v < 0.05 && Math.abs(u) < 14 && (room !== null || Math.abs(u) < 1.6)) {
      if (ids[i] === 'windstopia') return hill?.(u, v) ?? 0.012;
      return FLOORS[ids[i]]?.(u, v, her?.root.position.y ?? 0) ?? 0;
    }
    return z > 0.86 ? 0.05 : z > 0.02 ? 0.09 : 0;
  };
  /** Whether the eye can be there. */
  const airy = (p: THREE.Vector3) => {
    if (Math.abs(p.x) < half - 0.2 && p.z < -0.25 && p.z > -end + 0.2) return true;
    if (p.z > 1.15) return Math.abs(p.x) < 9 && p.z < 13;
    if (p.z > -0.3) return gate > 0.7 && Math.hypot(p.x, p.y - 2.02) < 1.68;
    const i = about(),
      [u, v] = into(i, p.x, p.z);
    if (ids[i] === 'windstopia') {
      if (v > -0.5) return Math.abs(u) < 1.02 && p.y < 2.5;
      return (
        p.y > (hill?.(u, v) ?? 0) + 0.25 &&
        Math.hypot(u, (p.y - AFLOAT) * 1.4, v - HILLS) > 1.9 &&
        Math.hypot(u, v - HILLS) < 15
      );
    }
    if (v > -0.45 && p.y > 2.5) return false;
    // On the stairs and the gallery of the library there is only the open tower round her.
    if (ids[i] === 'library' && (her?.root.position.y ?? 0) > 0.3 && v < -0.5) {
      const r = Math.hypot(u, v + 3.6);
      return r < 3.75 && (r < 3 || p.y > FLOORS.library(u, v, 9) + 0.35);
    }
    return !!groundOf(i)?.open(u, v);
  };

  const tell = () => {
    const near = active && !held && her?.doing === 'stand' && !route.length ? nearest() : null,
      state: LunaState = {
        ready: !!her && active && !entering,
        room,
        rest: near
          ? near.up && 'rungs' in near.up
            ? 'climb'
            : near.lie === undefined
              ? 'sit'
              : 'lie'
          : null,
        high: !!her && her.doing === 'climb' && her.high,
        doing: her?.doing ?? 'stand',
        seat,
      },
      now = JSON.stringify(state);
    if (now !== told) {
      told = now;
      world.tell(state);
    }
  };
  /** Somewhere to rest within a step or two. */
  const nearest = () => {
    if (room === null || !her) return null;
    const [u, v] = into(room, her.root.position.x, her.root.position.z),
      floor = her.root.position.y;
    let best: Spot | null = null,
      least = 1.15;
    for (const spot of REST[ids[room]] ?? []) {
      let one = spot;
      if (spot.round) {
        const way = Math.atan2(u - spot.x, v - spot.z),
          far = STOOL.r + BEFORE;
        one = { ...spot, way, x: spot.x + Math.sin(way) * far, z: spot.z + Math.cos(way) * far };
      }
      const d = Math.hypot(one.x - u, one.z - v);
      // A ladder can be reached from the steps beside it.
      const reach_ = one.up && 'rungs' in one.up ? 0.36 : 0.1;
      if (d >= least || Math.abs(height(...outOf(room, one.x, one.z)) - floor) > reach_) continue;
      // Nothing may stand between her and the seat.
      let free = true;
      for (let k = 0.35; k < d && free; k += 0.1)
        free =
          clear(...outOf(room, one.x + ((u - one.x) * k) / d, one.z + ((v - one.z) * k) / d)) > 0.1;
      if (free) [best, least] = [one, d];
    }
    return best;
  };
  let coming: Promise<boolean> | null = null;
  /** Fetches her, once; false when she could not come. */
  const load = () =>
    (coming ??= fetchLuna()
      .then(async (figure) => {
        if (gone) return false;
        const one = awaken(figure);
        one.root.traverse((o) => {
          o.frustumCulled = false;
          if (o instanceof THREE.Mesh) lit(o.material as THREE.Material, glow);
        });
        await world.prepare(one.root).catch(() => {});
        if (gone) return false;
        her = one;
        her.root.visible = shade.visible = false;
        scene.add(her.root, shade);
        return true;
      })
      .catch(() => {
        coming = null;
        return false;
      }));
  /**
   * She comes along the pavement, turns to the door, and waits until it has rolled away; or, for a guest
   * who is in the hall already, stands there at `z`.
   */
  const appear = (z: number | null) => {
    if (!her) return;
    room = null;
    then = mark = seat = null;
    stuck = 0;
    her.root.visible = shade.visible = true;
    yaw = Math.PI;
    pitch = 0.16;
    away = AWAY;
    zoom = zoomTo = 1;
    side = 0;
    minded = false;
    entering = z === null;
    if (z !== null) {
      route = [];
      her.place(0, 0, z, Math.PI);
      focus.set(0, CHEST, z);
      return;
    }
    her.place(-2.9, 0.05, 3.7, Math.PI / 2);
    route = [
      { x: -0.35, z: 3.3, near: 0.5 },
      { x: 0, z: 2.1, near: 0.3, wait: true },
      { x: 0, z: -2.4, near: 0.35 },
    ];
    focus.set(0, 1.3, 2.6);
  };
  const release = () => {
    keys.clear();
    stick.set(0, 0);
    mark = null;
  };
  const NAMES: Record<string, string> = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
  };
  const listening = () => active && !held,
    press = (e: KeyboardEvent) => {
      if (!listening() || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        (e.target as HTMLElement)?.closest?.(
          'input, textarea, select, [role="dialog"], [contenteditable]',
        )
      )
        return;
      const name = NAMES[e.code];
      if (name) {
        keys.add(name);
        e.preventDefault();
      } else if (e.code === 'KeyE') {
        rest();
        e.preventDefault();
      }
    },
    lift = (e: KeyboardEvent) => void (NAMES[e.code] && keys.delete(NAMES[e.code]));
  addEventListener('keydown', press);
  addEventListener('keyup', lift);
  addEventListener('blur', release);

  /** Sits or lies down beside her, or gets up again. */
  const rest = () => {
    if (!her || entering || !listening()) return;
    if (her.doing !== 'stand') {
      her.up();
      seat = null;
      return;
    }
    const spot = her.settled ? nearest() : null;
    if (!spot || room === null) return;
    const [x, z] = outOf(room, spot.x, spot.z);
    release();
    route = [{ x, z, near: 0.06 }];
    then = spot;
    stuck = 0;
  };
  const dir = new THREE.Vector2(),
    slope = new THREE.Vector2();
  const lean = (x: number, z: number) => {
    const e = 0.06;
    slope.set(clear(x + e, z) - clear(x - e, z), clear(x, z + e) - clear(x, z - e));
    return slope.length() > 1e-4 ? slope.normalize() : slope.set(0, 0);
  };

  return {
    load,
    get active() {
      return active;
    },
    /** She is there, and the guest is not looking at something closely. */
    get leads() {
      return active && !held && !!her;
    },
    get room() {
      return room;
    },
    /** Whether the eye itself has gone into the room, and stands so far before its door. */
    get within() {
      if (room === null) return null;
      return into(room, eye.at.x, eye.at.z)[1] < 0.02 ? room : null;
    },
    eye,
    get root() {
      return her?.root ?? null;
    },
    /** How far down the hall she is, in rooms. */
    get along() {
      return (
        room ?? clamp((-(her?.root.position.z ?? 0) - world.first) / world.step, -1, ids.length - 1)
      );
    },
    /** Which way she would have to walk to a door: how far she is from it. */
    before(i: number) {
      if (!her) return 9;
      const [u, v] = into(i, her.root.position.x, her.root.position.z);
      return Math.hypot(Math.max(0, Math.abs(u) - 0.6), v);
    },
    /** Whether the round door has to be open for her. */
    get leaving() {
      const z = her?.root.position.z ?? -9;
      return entering || (room === null && z > -2.3 && z < 3.4);
    },
    begin(pose: { at: THREE.Vector3; look: THREE.Vector3 }, z: number | null) {
      active = true;
      held = false;
      told = '';
      mix = 0;
      from.at.copy(pose.at);
      from.look.copy(pose.look);
      release();
      appear(z);
      tell();
    },
    end() {
      active = held = entering = false;
      if (her) her.root.visible = shade.visible = false;
      release();
    },
    /** The guest looks at something in the room; she waits out of the picture. */
    hold() {
      held = true;
      release();
      route = [];
      then = null;
      if (her) her.root.visible = shade.visible = false;
    },
    resume(pose: { at: THREE.Vector3; look: THREE.Vector3 }) {
      held = false;
      mix = 0;
      from.at.copy(pose.at);
      from.look.copy(pose.look);
      told = '';
      if (her) her.root.visible = shade.visible = true;
      if (her && her.doing !== 'stand') her.up();
      seat = null;
    },
    stick(x: number, y: number) {
      stick.set(x, y);
    },
    rest,
    drag(dx: number, dy: number) {
      yaw = turnBy(yaw - dx);
      pitch = clamp(pitch + dy, -0.32, 0.95);
      idle = 0;
      minded = true;
    },
    /** Closer (more than 0) or further away: with the wheel, or two fingers. */
    zoomBy(by: number) {
      zoomTo = clamp(zoomTo * Math.exp(-by), ZOOM.least, ZOOM.most);
    },
    /** How much closer the eye looks when it cannot go any nearer: 1 is as always. */
    get lens() {
      return active && !held ? Math.min(1, zoom / ZOOM.near) : 1;
    },
    /** Walks to a tapped place on the floor. */
    tap(ray: THREE.Ray) {
      if (!her || entering || !listening()) return;
      const y = her.root.position.y;
      if (ray.direction.y > -0.02) return;
      const t = (y - ray.origin.y) / ray.direction.y;
      if (t > 14) return;
      mark = new THREE.Vector2(
        ray.origin.x + ray.direction.x * t,
        ray.origin.z + ray.direction.z * t,
      );
      stuck = 0;
    },
    run(
      dt: number,
      now: {
        gate: number;
        shelf: number;
        hill: typeof hill;
        portrait: boolean;
        still: boolean;
      },
    ) {
      ({ gate, shelf, hill } = now);
      if (!active || !her) return;
      if (held) return;
      const { root } = her,
        at = root.position;
      // ---- where to
      let pace = 0,
        way: number | undefined;
      const x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + stick.x,
        y = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) + stick.y,
        much = Math.min(1, Math.hypot(x, y));
      if (much > 0.12 && !entering) {
        mark = null;
        route = [];
        then = null;
        if (her.doing !== 'stand') {
          her.up();
          seat = null;
        }
        way = yaw - Math.atan2(x, y);
        pace = WALK * clamp(much * 1.15, 0.4, 1);
      }
      let last = false;
      const goal = route[0] ?? (mark ? { x: mark.x, z: mark.y, near: 0.12 } : null);
      if (goal && way === undefined && her.settled) {
        if (her.doing !== 'stand') her.up();
        else {
          const dx = goal.x - at.x,
            dz = goal.z - at.z,
            d = Math.hypot(dx, dz);
          last = !!then && route.length === 1;
          if (d < (goal.near ?? 0.1) || (last && stuck > 1.2)) {
            if ('wait' in goal && goal.wait && gate < 0.8) way = Math.PI;
            else {
              if (route.length) route.shift();
              else mark = null;
              stuck = 0;
              if (entering && !route.length) entering = false;
            }
          } else {
            way = Math.atan2(dx, dz);
            pace = Math.min(WALK, 0.3 + d * 1.6);
            if (!last && !entering) stuck = her.speed < 0.25 ? stuck + dt : 0;
            if (last) stuck += d < 0.35 ? dt : 0;
            if (!last && stuck > 1.7) {
              mark = null;
              route = [];
              then = null;
              stuck = 0;
            }
          }
        }
      }
      // At the seat she turns her back to it before she sits down.
      if (then && !route.length && room !== null) {
        const to = then.way + turnOf(room);
        way = to;
        pace = 0;
        const [sx, sz] = outOf(room, then.x, then.z);
        at.x += (sx - at.x) * (1 - Math.exp(-dt * 6));
        at.z += (sz - at.z) * (1 - Math.exp(-dt * 6));
        if (Math.abs(turnBy(root.rotation.y - to)) < 0.06 && her.speed < 0.05) {
          if (then.up) her.climb(then.up);
          else if (then.on) her.sit(then.on);
          else {
            her.lie();
            seat = then.lie ?? null;
          }
          then = null;
        }
      }
      // ---- up and down the stairs of the library and along its gallery she keeps to the middle of them
      if (
        much > 0.12 &&
        way !== undefined &&
        room !== null &&
        ids[room] === 'library' &&
        at.y > 0.3
      ) {
        const [cx, cz] = outOf(room, 0, -3.6),
          r = Math.hypot(at.x - cx, at.z - cz) || 1,
          ox = (at.x - cx) / r,
          oz = (at.z - cz) / r,
          along = Math.sin(way) * oz - Math.cos(way) * ox;
        // Once on her way she goes on, wherever the eye swings, until the guest points elsewhere.
        const aim = Math.atan2(x, y);
        if (!sense || Math.abs(turnBy(aim - aimed)) > 0.6) {
          sense = Math.abs(along) > 0.15 ? Math.sign(along) : 0;
          aimed = aim;
        }
        // Straight at the shelves or the railing she only turns.
        if (!sense) pace = 0;
        else {
          const back = clamp((3.62 - r) * 2.5, -0.6, 0.6),
            on = sense;
          way = Math.atan2(on * oz + back * ox, -on * ox + back * oz);
        }
      }
      if (much <= 0.12) sense = 0;
      // ---- along what stands in the way instead of into it
      const girth = room !== null && ids[room] === 'library' && at.y > 0.1 ? SLIM : GIRTH;
      if (pace && way !== undefined && !last) {
        dir.set(Math.sin(way), Math.cos(way));
        const d = clear(at.x, at.z);
        if (d < girth + 0.16) {
          const g = lean(at.x, at.z),
            against = -dir.dot(g);
          if (against > 0) {
            const k = smoothstep(girth + 0.16 - d, 0, 0.16);
            dir.addScaledVector(g, against * k);
            const left = dir.length();
            if (left > 0.12) way = Math.atan2(dir.x, dir.y);
            pace *= left > 0.12 ? Math.max(0.3, left) : 0;
          }
        }
      }
      const [px, pz] = [at.x, at.z];
      her.run(dt, height, pace, way);
      if (her.doing === 'stand' && her.settled && !last && !(then && !route.length)) {
        for (let k = 0; k < 3; k++) {
          const d = clear(at.x, at.z);
          if (d >= girth) break;
          const g = lean(at.x, at.z);
          at.x += g.x * (girth - d);
          at.z += g.y * (girth - d);
        }
        if (clear(at.x, at.z) < 0.06 && clear(px, pz) >= 0.06) at.set(px, at.y, pz);
      }
      // ---- in through a door, or out again
      if (room === null) {
        for (let i = 0; i < ids.length; i++) {
          const [u, v] = into(i, at.x, at.z);
          if (v < -0.02 && v > -2 && Math.abs(u) < 2) room = i;
        }
      } else if (into(room, at.x, at.z)[1] > 0.02) room = null;

      const floor = height(at.x, at.z);
      shade.position.set(at.x, floor + 0.016, at.z);
      shade.material.opacity =
        0.55 *
        (her.doing === 'lie' ? 0.4 : 1) *
        (her.settled && her.doing === 'stand'
          ? 1
          : 1 - smoothstep(Math.abs(at.y - floor), 0.1, 0.4));

      glow.value +=
        ((room === null ? 0.05 : (GLOW[ids[room]] ?? 0.04)) - glow.value) * (1 - Math.exp(-dt * 3));

      // ---- the eye
      idle += dt;
      const lying = her.doing === 'lie',
        perched = her.doing === 'climb' && !her.high,
        low = her.doing === 'sit' || perched ? 0.82 : lying ? 0.5 : her.niche ? 0.5 : CHEST;
      // On the edge of the gallery she is seen from over the ledge, and not from inside the shelves.
      if (perched) {
        const off = turnBy(yaw - her.faced - Math.PI);
        yaw = turnBy(yaw - (off - clamp(off, -1, 1)) * (1 - Math.exp(-dt * 2)));
      }
      // On a ladder and in a window the eye stays behind her, over the open tower.
      if (her.high) {
        const off = turnBy(yaw - her.faced - her.turned * 0.5);
        yaw = turnBy(yaw - (off - clamp(off, -0.35, 0.35)) * (1 - Math.exp(-dt * 4)));
      }
      const soft = now.still ? 1 : 1 - Math.exp(-dt * 9);
      if (entering && at.z > 1.6) {
        // On the street the eye waits before the door, and lets her come into the picture.
        focus.x += (at.x * 0.45 - focus.x) * (1 - Math.exp(-dt * 2));
        focus.z += (at.z - 0.4 - focus.z) * (1 - Math.exp(-dt * 2));
        focus.y += (1.3 - focus.y) * (1 - Math.exp(-dt * 2));
      } else {
        focus.x += (at.x - focus.x) * soft;
        focus.z += (at.z - focus.z) * soft;
        focus.y += (at.y + low - focus.y) * (1 - Math.exp(-dt * 5));
      }
      zoom += (zoomTo - zoom) * (now.still ? 1 : 1 - Math.exp(-dt * 8));
      const upstairs = room !== null && ids[room] === 'library' && at.y > 0.3,
        far = (upstairs ? TOWER : AWAY) + (now.portrait ? 0.5 : 0) + (entering ? 0.6 : 0),
        wish = far * Math.max(zoom, ZOOM.near),
        // Up close it looks past her shoulder, or there would be nothing to see but her hair.
        beside_ = shoulder * 0.5 * (1 - smoothstep(zoom, ZOOM.near * 0.7, ZOOM.near * 1.3)),
        up = Math.sin(pitch),
        flat = Math.cos(pitch),
        reach = (d: number, p: THREE.Vector3, way = yaw) => {
          p.set(
            focus.x - Math.sin(way) * flat * d - Math.cos(way) * beside_,
            Math.max(at.y + 0.25, focus.y + 0.12 + up * d),
            focus.z - Math.cos(way) * flat * d + Math.sin(way) * beside_,
          );
          // Back out through the door it goes under the lintel.
          if (room !== null) {
            const v = into(room, p.x, p.z)[1];
            p.y = Math.min(p.y, 2.35 + 1.5 * Math.max(0, -0.5 - v));
          }
          return p;
        };
      // Where a wall is close behind her the eye does not come closer: it looks for a side with more room.
      const walks = !entering && her.doing === 'stand' && her.speed > 0.3 && idle > 1.1,
        waits =
          !walks && !pace && !entering && !minded && !perched && !her.high && !lying && idle > 1.1;
      if (walks) minded = false;
      if (zoom < 0.6) {
        const open = (by: number) =>
          airy(probe.set(focus.x - Math.cos(yaw) * by, focus.y, focus.z + Math.sin(yaw) * by));
        if (!open(shoulderTo * 0.75) && open(shoulderTo * -0.75)) shoulderTo *= -1;
      }
      shoulder += (shoulderTo - shoulder) * (1 - Math.exp(-dt * 4));
      if ((walks || waits) && ++beat % 6 === 0) {
        const base = walks ? root.rotation.y : yaw,
          want = Math.max(wish, far * 0.7),
          roomy = (way: number) => {
            let d = 0.35;
            while (d < want && airy(reach(d + 0.2, probe, way))) d += 0.2;
            return Math.min(d, want);
          };
        let best = -Infinity,
          to = 0;
        // While she walks it never looks across her way, or `forward` would lead her into the wall.
        const most = walks ? 4 : 6;
        for (let k = -most; k <= most; k++) {
          const off = k * 0.25,
            good = roomy(base + off) - Math.abs(off) - 0.4 * Math.abs(off - side);
          if (good > best) [best, to] = [good, off];
        }
        side = to;
      }
      if (walks) {
        const by = turnBy(root.rotation.y - yaw);
        // Not when she walks towards the eye: it would swing round her.
        if (Math.abs(by) < 2.5) yaw = turnBy(yaw + turnBy(by + side) * (1 - Math.exp(-dt * 1.25)));
        pitch += ((upstairs ? 0.3 : 0.16) - pitch) * (1 - Math.exp(-dt * 0.7));
      } else if (waits) {
        // It is found anew from where the eye has come to, so it only leans that way.
        const by = side * (1 - Math.exp(-dt * 1.1));
        yaw = turnBy(yaw + by);
        side -= by;
      }
      let free = her.high ? 1.75 : 0.35;
      while (free < wish && airy(reach(free + 0.18, eye.at))) free += 0.08;
      away += (Math.min(free, wish) - away) * (1 - Math.exp(-dt * (free < away ? 16 : 2.4)));
      reach(away, eye.at);
      eye.look.set(
        focus.x - Math.cos(yaw) * beside_,
        focus.y + 0.3,
        focus.z + Math.sin(yaw) * beside_,
      );
      root.visible = away > 0.85;
      if (mix < 1) {
        mix = now.still ? 1 : Math.min(1, mix + dt / (entering ? 3.2 : 1.8));
        const s = THREE.MathUtils.smootherstep(mix, 0, 1);
        eye.at.lerpVectors(from.at, eye.at, s);
        eye.look.lerpVectors(from.look, eye.look, lerp(s, 1, 0.1 * s));
      }
      tell();
    },
    /** Where she belongs: out in the meadow, or in the gallery. */
    dwell(home: THREE.Object3D) {
      if (her && her.root.parent !== home) home.add(her.root, shade);
    },
    dispose() {
      gone = true;
      removeEventListener('keydown', press);
      removeEventListener('keyup', lift);
      removeEventListener('blur', release);
    },
  };
}
