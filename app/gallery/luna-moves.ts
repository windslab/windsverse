import * as THREE from 'three';
import { wakeFace, type Face } from './luna-face';
import { loosen } from './luna-loose';

// How Luna moves: standing, walking, going up and down stairs, sitting down on a chair, and lying back on
// the carpet of the planetarium. Nothing is recorded: every pose is worked out from where her feet and
// hands have to be, so that her shoes stand on the very steps she climbs.
// She looks along +z, her left is +x; lengths are metres.

const { clamp, lerp, smoothstep, euclideanModulo } = THREE.MathUtils;
const RAD = Math.PI / 180;
type V3 = [number, number, number];
export type Ground = (x: number, z: number) => number;

/** A value that passes smoothly through its keys: [time, value]. */
const track = (...keys: [number, number][]) => {
  const n = keys.length,
    d = keys.slice(1).map(([t, v], i) => (v - keys[i][1]) / (t - keys[i][0])),
    m = keys.map((_, i) =>
      i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0
        ? 0
        : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    const i = keys.findIndex(([at]) => at > t) - 1,
      h = keys[i + 1][0] - keys[i][0],
      u = (t - keys[i][0]) / h,
      w = 1 - u;
    return (
      keys[i][1] * (1 + 2 * u) * w * w +
      m[i] * h * u * w * w +
      keys[i + 1][1] * u * u * (3 - 2 * u) -
      m[i + 1] * h * u * u * w
    );
  };
};
/** The same for what comes round again, times from 0 to 1, and without any corner: not even its speed
 *  changes at once. */
const loop = (...keys: [number, number][]) => {
  const rough = track(
      ...keys.slice(-2).map(([t, v]): [number, number] => [t - 1, v]),
      ...keys,
      ...keys.slice(0, 2).map(([t, v]): [number, number] => [t + 1, v]),
    ),
    N = 128,
    FAR = 9,
    soft = Array.from({ length: N }, (_, i) => {
      let sum = 0,
        all = 0;
      for (let k = -FAR; k <= FAR; k++) {
        const w = Math.exp(-0.5 * (k / 3.6) ** 2);
        sum += w * rough(euclideanModulo(i + k, N) / N);
        all += w;
      }
      return sum / all;
    });
  return (t: number) => {
    const x = euclideanModulo(t, 1) * N,
      i = Math.floor(x),
      u = x - i,
      [a, b, c, d] = [-1, 0, 1, 2].map((k) => soft[euclideanModulo(i + k, N)]);
    return (
      ((1 - u) ** 3 * a +
        (3 * u ** 3 - 6 * u * u + 4) * b +
        (-3 * u ** 3 + 3 * u * u + 3 * u + 1) * c +
        u ** 3 * d) /
      6
    );
  };
};
const track3 = (...keys: [number, V3][]) => {
  const all = [0, 1, 2].map((k) => track(...keys.map(([t, v]): [number, number] => [t, v[k]])));
  return (t: number) => new THREE.Vector3(all[0](t), all[1](t), all[2](t));
};

/** The short way round, in degrees. */
const turnOf = (by: number) => euclideanModulo(by + 180, 360) - 180;
/** Turned about her own axes, in degrees: forward, to her left, tilted to her right. */
export const turn = (x: number, y = 0, z = 0) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(x * RAD, y * RAD, z * RAD, 'YXZ'));
/** The turn that sets y along one direction and z as near as can be to another. */
export const facing = (y: THREE.Vector3, z: THREE.Vector3) => {
  const a = y.clone().normalize(),
    b = z.clone().addScaledVector(a, -z.dot(a)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(a, b), a, b),
  );
};
export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** The smaller of two heights, without a corner where one takes over from the other. */
const soft = (a: number, b: number, wide: number) =>
  (a + b - Math.hypot(a - b, wide)) / 2 + wide / 6;
/** How far the ankle moves when the foot tips onto its ball or its heel. */
const tipped = (tip: number, yaw: number) => {
  const pivot = tip > 0 ? BALL : HEEL;
  return pivot
    .clone()
    .applyQuaternion(turn(0, yaw))
    .sub(pivot.clone().applyQuaternion(turn(tip, yaw)));
};
/** The same in the air, where it goes over from the ball to the heel without a corner. */
const rolled = (tip: number, yaw: number) => {
  const k = smoothstep(tip, -16, 16),
    q = turn(tip, yaw),
    flat_ = turn(0, yaw),
    by = (pivot: THREE.Vector3) =>
      pivot.clone().applyQuaternion(flat_).sub(pivot.clone().applyQuaternion(q));
  return by(BALL)
    .multiplyScalar(k)
    .addScaledVector(by(HEEL), 1 - k);
};
/** Two links of given lengths from one point to another: the directions of both, bent towards `pole`. */
const reach = (
  from: THREE.Vector3,
  to: THREE.Vector3,
  pole: THREE.Vector3,
  a: number,
  b: number,
) => {
  const way = to.clone().sub(from),
    far = clamp(way.length(), Math.abs(a - b) + 0.01, (a + b) * 0.9985);
  way.normalize();
  const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(),
    c = (a * a + far * far - b * b) / (2 * a * far),
    one = way
      .clone()
      .multiplyScalar(c)
      .addScaledVector(side, Math.sqrt(Math.max(0, 1 - c * c))),
    two = way.clone().multiplyScalar(far).addScaledVector(one, -a).normalize();
  return { one, two, axis: way.cross(side) };
};

const SIDES = ['Left', 'Right'] as const,
  /** The ankle over the ground, the ball of the foot before it, the heel behind it. */
  ANKLE = 0.078,
  BALL = vec(0, 0.028 - ANKLE, 0.1),
  HEEL = vec(0, -ANKLE, -0.075),
  THIGH = 0.318,
  SHIN = 0.408,
  UPPER = 0.275,
  LOWER = 0.197,
  /** How much of the upper arm's way out the forearm keeps: the rest hangs down. */
  HANG = 0.5,
  /** How far apart her feet stand. */
  WIDE = 0.105;

export type Foot = {
  /** Where the ankle is (without its height over the sole), which way the toes point, how the foot tips. */
  at: THREE.Vector3;
  yaw: number;
  /** More than 0: the heel is up, on the ball of the foot. Less: the toes are up, on the heel. */
  tip: number;
  /** In the air the foot tips about the ankle. */
  free?: boolean;
  /** How far the toes are still bent as it leaves the ground. */
  bent?: number;
  /** How far the knee falls to the outside. */
  splay?: number;
};
export type Arm = {
  /** Hanging: how far it swings forward, how far out, how much the elbow bends. */
  swing: number;
  out: number;
  bend: number;
  /** Or a place for the hand, which way the fingers and the palm look, where the elbow goes. */
  to?: THREE.Vector3;
  fingers?: THREE.Vector3;
  palm?: THREE.Vector3;
  elbow?: THREE.Vector3;
  /** Between two ways to hold the hand. */
  held?: THREE.Quaternion;
  /** How much it reaches rather than hangs. */
  much?: number;
  curl?: number;
  /** How far the hand trails behind the forearm, and the shoulder goes with the arm: forward. */
  wrist?: number;
  shrug?: number;
  /** How far the bent forearm turns in, across her. */
  cross?: number;
};
export type Pose = {
  hips: THREE.Vector3;
  pelvis: THREE.Quaternion;
  spine: THREE.Quaternion;
  chest: THREE.Quaternion;
  neck: THREE.Quaternion;
  head: THREE.Quaternion;
  feet: [Foot, Foot];
  arms: [Arm, Arm];
};

/** Her bones, and how to set them. */
export function skeleton(scene: THREE.Object3D) {
  let skin: THREE.SkinnedMesh | undefined;
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skin ??= o as THREE.SkinnedMesh;
  });
  const bones = new Map(skin!.skeleton.bones.map((b) => [b.name, b]));
  skin!.skeleton.pose();
  const rest = new Map<string, THREE.Quaternion>(),
    now = new Map<string, THREE.Quaternion>();
  for (const [name, b] of bones) {
    // Inverse binds hold where each bone rests, whatever pose the file came in.
    const i = skin!.skeleton.bones.indexOf(b),
      q = new THREE.Quaternion();
    skin!.skeleton.boneInverses[i]
      .clone()
      .invert()
      .decompose(vec(0, 0, 0), q, vec(0, 0, 0));
    rest.set(name, q);
  }
  const start = new Map([...bones].map(([name, b]) => [name, b.position.clone()])),
    set = (name: string, q: THREE.Quaternion) => {
      const b = bones.get(name)!,
        up = now.get(b.parent!.name);
      now.set(name, q);
      b.quaternion.copy(up ? up.clone().invert().multiply(q) : q);
    },
    /** Turned as a whole from how it rests. */
    by = (name: string, q: THREE.Quaternion) => set(name, q.clone().multiply(rest.get(name)!)),
    /** Where the start of a bone is, once what it hangs on is set. */
    where = (name: string): THREE.Vector3 => {
      const b = bones.get(name)!,
        up = b.parent!.name;
      return bones.has(up)
        ? start.get(name)!.clone().applyQuaternion(now.get(up)!).add(where(up))
        : b.position.clone();
    },
    ahead = vec(0, 0, 1);
  const dir = (name: string) => vec(0, 1, 0).applyQuaternion(rest.get(name)!),
    limb = (name: string, way: THREE.Vector3, front: THREE.Vector3) =>
      by(name, facing(way, front).multiply(facing(dir(name), ahead).invert()));
  return {
    /** The head held in space, whatever the back beneath it does: by 1 wholly, by 0 not at all. */
    steady(way: THREE.Quaternion, by_: number) {
      const under = new THREE.Quaternion(),
        head = bones.get('Head')!;
      for (const name of ['Hips', 'Spine', 'Chest', 'Neck'])
        under.multiply(bones.get(name)!.quaternion);
      const own = under.clone().multiply(head.quaternion);
      own.slerp(way.clone().multiply(rest.get('Head')!), by_);
      head.quaternion.copy(under.invert().multiply(own));
    },
    /** Where her head is, once she is set. */
    head: () => where('Head'),
    bones: [...bones.values()],
    hips: bones.get('Hips')!,
    set(p: Pose) {
      bones.get('Hips')!.position.copy(p.hips);
      const g = p.pelvis.clone();
      by('Hips', g);
      by('Spine', g.multiply(p.spine));
      by('Chest', g.multiply(p.chest));
      const chest = g.clone();
      by('Neck', g.multiply(p.neck));
      by('Head', g.multiply(p.head));
      SIDES.forEach((side, i) => {
        const w = i ? -1 : 1,
          { at, yaw, tip, free, splay = 0, bent = 0 } = p.feet[i],
          whole = turn(tip, yaw),
          ankle = at.clone().setY(at.y + ANKLE);
        if (!free && tip) ankle.add(tipped(tip, yaw));
        const hip = where(side + 'UpperLeg'),
          // The knee bends to the front of a leg that stands, and upwards on one that lies.
          across = vec(1, 0, 0).applyQuaternion(turn(0, yaw * 0.6)),
          pole = ankle
            .clone()
            .sub(hip)
            .normalize()
            .cross(across)
            .addScaledVector(across, w * splay),
          { one, two, axis } = reach(hip, ankle, pole, THIGH, SHIN);
        limb(side + 'UpperLeg', one, axis.clone().cross(one));
        limb(side + 'LowerLeg', two, axis.clone().cross(two));
        by(side + 'Foot', whole);
        by(side + 'Toes', free ? whole.multiply(turn(-bent)) : turn(Math.min(tip, 0), yaw));

        const {
          swing,
          out,
          bend,
          to,
          much = 1,
          curl = 14,
          wrist = 0,
          shrug = 0,
          cross = 0,
        } = p.arms[i];
        by(side + 'Shoulder', chest.clone().multiply(turn(0, -w * shrug)));
        const start_ = where(side + 'UpperArm'),
          up = vec(w * Math.sin(out * RAD), -Math.cos(out * RAD), 0)
            .applyQuaternion(turn(-swing))
            .applyQuaternion(chest),
          low = vec(w * Math.sin(out * RAD * HANG), -Math.cos(out * RAD * HANG), 0)
            .applyQuaternion(turn(-swing - bend))
            .applyQuaternion(turn(0, -w * cross))
            .applyQuaternion(chest),
          front = vec(-w * 0.35, 0, 1).applyQuaternion(chest);
        const pose = (u: THREE.Vector3, l: THREE.Vector3, f: THREE.Vector3) => {
          limb(side + 'UpperArm', u, f);
          limb(side + 'LowerArm', l, f);
        };
        let hand = facing(
          wrist
            ? vec(w * Math.sin(out * RAD * HANG), -Math.cos(out * RAD * HANG), 0)
                .applyQuaternion(turn(-swing - bend - wrist))
                .applyQuaternion(turn(0, -w * cross))
                .applyQuaternion(chest)
            : low,
          vec(-w, 0, 0.1).applyQuaternion(chest),
        );
        if (to && much > 0) {
          const { one: u, two: l } = reach(
            start_,
            to,
            p.arms[i].elbow ?? vec(w, -0.3, -0.6),
            UPPER,
            LOWER,
          );
          up.lerp(u, much).normalize();
          low.lerp(l, much).normalize();
          // The bend of the elbow says which way its inside looks.
          front.lerp(l.clone().sub(u), much).normalize();
          hand = hand.slerp(
            p.arms[i].held ?? facing(p.arms[i].fingers ?? l, p.arms[i].palm ?? vec(0, -1, 0)),
            much,
          );
        }
        pose(up, low, front);
        set(side + 'Hand', hand);
        for (const [finger, more] of [
          ['Index', 0.7],
          ['Middle', 1],
          ['Ring', 1.2],
          ['Little', 1.35],
        ] as const)
          for (const k of [1, 2, 3])
            bones.get(side + finger + k)!.quaternion.copy(turn(curl * more));
      });
    },
  };
}

const still = (): Arm => ({ swing: 3, out: 24, bend: 14 }),
  flat = (x: number, z = 0, y = 0): Foot => ({ at: vec(x, y, z), yaw: x > 0 ? 7 : -7, tip: 0 });

/** Standing: her weight rests on one leg and moves to the other now and then; no two parts in step. */
function standing(t: number, feet: [Foot, Foot] = [flat(WIDE), flat(-WIDE)]): Pose {
  const air = Math.sin(t * 1.7),
    later = Math.sin(t * 1.7 - 0.7),
    // Lingers on either side, and passes quickly over the middle.
    side = Math.tanh(Math.sin(t * 0.42 + 0.9) * 2.6),
    gaze = Math.tanh(Math.sin(t * 0.31) * 3) * 8 + Math.sin(t * 0.83) * 2;
  return {
    hips: vec(side * 0.026, 0.804 + air * 0.0012, 0.002),
    pelvis: turn(1, side * 2, side * 1.2),
    spine: turn(-1.5, -side, side * -1.3),
    chest: turn(later * 1.3 - 0.5, -side * 1.5, side * -1.4),
    neck: turn(1, gaze * 0.3, side * 0.8),
    head: turn(1 - later * 0.8, gaze * 0.7, side * 2),
    feet,
    arms: [1, -1].map(
      (w): Arm => ({
        swing: 2 + later * 1.2 + side * w * 2,
        out: 31 + later * 0.8 - side * w,
        bend: 15 + side * w * 4 + air,
        curl: 16 + later * 2,
      }),
    ) as [Arm, Arm],
  };
}

/** A seat behind her: how high its top is, how far back its front edge, how deep she sits on it, and how
 *  far it reaches to either side of her. */
export type Seat = { y: number; edge: number; deep: number; half: number };
/** From the top of a seat to her hips. */
export const LAP = 0.112;
/** Sitting down. On a high seat her feet do not reach the floor: they hang and dangle. Lasts SIT seconds. */
export const SIT = 2.3;
function sitting(t: number, clock: number, seat: Seat): Pose {
  const k = t / SIT,
    low = seat.y + LAP,
    behind = seat.edge + seat.deep,
    // How far her heels are off the floor; a little, and she stands on her toes.
    lift = Math.max(0, low - 0.045 - SHIN - ANKLE),
    hangs = lift > 0.075,
    swung = smoothstep(k, 0.56, 0.86),
    // First a little up, as one does before going down; then soft into the seat, and back up a touch.
    drop = track(
      [0, 0],
      [0.1, -0.022],
      [0.2, 0.03],
      [0.58, 0.98],
      [0.65, 1.045],
      [0.76, 0.985],
      [0.88, 1.004],
      [1, 1],
    )(k),
    back = track([0, 0], [0.11, -0.05], [0.2, 0.02], [0.57, 0.96], [0.7, 1.02], [1, 1])(k),
    bow = track([0, 0], [0.1, -5], [0.44, 42], [0.62, 26], [0.8, -7], [0.92, -2], [1, -3])(k),
    done = smoothstep(k, 0.8, 1),
    air = Math.sin(clock * 1.7),
    // First back to find the edge, then onto the lap.
    lapped = track([0, 0], [0.62, 0], [0.88, 1], [1, 1]),
    finds = track([0, 0], [0.12, 0], [0.42, 1], [1, 1]);
  const arm = (w: 1 | -1): Arm => {
    // The left hand follows the right one.
    const late = Math.max(0, k - (w > 0 ? 0.07 : 0)),
      lap = lapped(late),
      find = finds(late);
    return {
      ...still(),
      swing: 3 - 18 * track([0, 0], [0.2, 0.2], [0.4, 1], [1, 1])(k),
      to: vec(w * Math.min(0.31, seat.half - 0.03), seat.y + 0.035, -behind + 0.03).lerp(
        vec(w * 0.09, low + 0.115 + air * 0.001, -behind + 0.235),
        lap,
      ),
      held: facing(vec(w * 0.25, -0.35, 1), vec(0, -1, -0.1)).slerp(
        facing(vec(-w * 0.55, -0.18, 0.8), vec(0, -1, -0.1)),
        lap,
      ),
      elbow: vec(w, 0.1, -0.7),
      much: seat.half < 0.2 ? lap : find,
      curl: lerp(14, 8, find),
    };
  };
  return {
    hips: vec(0, lerp(0.803, low, drop), -behind * back),
    pelvis: turn(bow * 0.62),
    spine: turn(bow * 0.3 + done * (2 + air * 0.4)),
    chest: turn(bow * 0.18 + done * air * 0.8),
    neck: turn(-bow * 0.2, track([0, 0], [0.16, 16], [0.4, 12], [0.72, 0], [1, 0])(k)),
    head: turn(
      -bow * 0.5 + track([0, 0], [0.2, 16], [0.5, 10], [0.8, 0], [1, 0])(k),
      track([0, 0], [0.16, 20], [0.4, 14], [0.75, 0], [1, 0])(k) + done * Math.sin(clock * 0.4) * 6,
    ),
    feet: [WIDE, -WIDE].map((x, i): Foot => {
      const swing = hangs ? Math.sin(clock * 1.5 + i * 2.4) * 0.035 * done : 0,
        z = (-behind + THIGH + 0.012 + (hangs ? 0.03 : 0) + swing) * swung,
        tip = hangs ? 16 - swing * 160 : Math.asin(lift / 0.1) / RAD;
      return {
        at: vec(x, hangs ? (lift + swing * swing * 2) * swung : 0, z),
        yaw: x > 0 ? 7 : -7,
        tip: tip * swung,
        splay: -0.05 * drop,
        free: hangs && swung > 0,
      };
    }) as [Foot, Foot],
    arms: [arm(1), arm(-1)],
  };
}

/**
 * Getting up is not lying down backwards. She gathers herself first, rocks back a little, swings up on
 * that, sits for a moment, gathers herself again and pushes off. This says where in the way down she is
 * at each moment of the way up: [seconds, where].
 */
type Way = { at: (t: number) => number; long: number; push: number; much: number };
const way = (much: number, push: number, ...keys: [number, number][]): Way => ({
  at: track(...keys),
  long: keys[keys.length - 1][0],
  push,
  much,
});
/** What her body does on top of that: `push` is the moment she pushes herself up onto her feet. */
function heave(p: Pose, t: number, { push, much }: Way) {
  const bump = (from: number, to: number) => Math.sin(Math.PI * smoothstep(t, from, to)) * much,
    // Back first,
    back = bump(0, 0.62),
    // then up, with her chin in and her arms before her;
    swing = bump(0.36, 1.1),
    // once more back and down,
    wind = bump(push - 0.5, push + 0.1),
    // and off, over her feet.
    drive = bump(push - 0.05, push + 0.95);
  p.pelvis.multiply(turn(-3 * back - 6 * wind + 7 * drive));
  p.spine.multiply(turn(-3 * back + 12 * swing + 5 * wind + 5 * drive));
  p.chest.multiply(turn(-6 * back + 9 * swing + 5 * wind + 3 * drive));
  p.neck.multiply(turn(5 * swing + 6 * wind - 7 * drive));
  p.head.multiply(turn(-6 * back + 11 * swing + 8 * wind - 9 * drive));
  p.feet.forEach((f, i) => {
    f.at.y += (0.13 - i * 0.03) * back;
    f.at.z -= 0.05 * back;
  });
  p.arms.forEach((a) => {
    a.to?.add(vec(0, 0.05 * back + 0.09 * swing, 0.2 * swing));
    a.swing += 14 * drive;
    a.bend += 10 * drive;
  });
  return p;
}

/** Lying back against the slope behind a row of the planetarium. Lasts LIE seconds. */
export const LIE = 5.4;
const DOWN = {
  // (One leg goes out before her as she lets herself down on her hands, and the other as she lands: so
  // that no knee comes up against her chest. As she leans back she moves forward, with her head before
  // the head rest.)
  hips: track3(
    [0, [0, 0.8, 0]],
    [0.3, [0.02, 0.776, 0]],
    [0.85, [-0.04, 0.6, -0.05]],
    [1.35, [-0.03, 0.36, -0.14]],
    [1.75, [0, 0.127, -0.165]],
    [1.95, [0, 0.12, -0.17]],
    [2.5, [0, 0.12, -0.165]],
    [3.8, [0, 0.125, 0.06]],
    [4.5, [0, 0.125, 0.09]],
    [LIE, [0, 0.125, 0.092]],
  ),
  /** Forward first, then back: the pelvis, the back, the head. */
  pelvis: track(
    [0, 0],
    [0.3, 5],
    [0.8, 14],
    [1.35, -8],
    [1.75, -17],
    [2.4, -21],
    [3.8, -73],
    [4.6, -78],
    [LIE, -78],
  ),
  spine: track([0, 0], [0.8, 8], [1.4, 3], [2.4, 4], [3.6, 16], [LIE, 12]),
  chest: track([0, 0], [0.8, 4], [1.4, 3], [2.4, 6], [3.6, 18], [LIE, 16]),
  neck: track([0, 0], [1.1, -8], [1.7, 2], [2.6, 8], [3.6, 15], [LIE, 8]),
  head: track([0, 0], [0.35, 14], [1.1, -4], [1.7, 6], [2.6, 8], [3.7, 9], [4.7, 1], [LIE, 1]),
  look: track([0, 0], [0.35, -26], [1.1, -20], [1.8, -6], [2.5, 0], [LIE, 0]),
  /** The right hand finds the floor, then the left one; both hold her as she leans back. */
  right: track([0, 0], [0.3, 0], [0.95, 1], [LIE, 1]),
  left: track([0, 0], [0.7, 0], [1.35, 1], [LIE, 1]),
  belly: track([0, 0], [3.4, 0], [4.4, 1], [LIE, 1]),
  /** The legs go out one after the other, and the ankles cross. */
  far: [
    track([0, 0], [0.3, 0], [0.85, 0.42], [1.75, 0.47], [2.5, 0.47], [3.8, 0.66], [LIE, 0.69]),
    track([0, 0], [0.75, 0], [1.4, 0.46], [2.5, 0.49], [3.9, 0.66], [4.6, 0.715], [LIE, 0.72]),
  ],
  lift: [
    track([0, 0], [0.3, 0], [0.58, 0.06], [0.88, 0], [LIE, 0]),
    track(
      [0, 0],
      [0.75, 0],
      [1.08, 0.05],
      [1.42, 0],
      [3.9, 0],
      [4.25, 0.15],
      [4.6, 0.085],
      [LIE, 0.085],
    ),
  ],
  cross: track([0, 0], [3.9, 0], [4.6, 1], [LIE, 1]),
};
function lying(t: number, clock: number): Pose {
  const air = Math.sin(clock * 1.5) * smoothstep(t, 3.6, LIE),
    hips = DOWN.hips(t),
    belly = DOWN.belly(t),
    cross = DOWN.cross(t);
  const foot = (i: 0 | 1): Foot => {
    const w = i ? -1 : 1,
      out = DOWN.far[i](t),
      up = DOWN.lift[i](t),
      // Once the leg is out the foot rests on its heel.
      tip = -62 * smoothstep(out, 0.08, 0.36);
    return {
      at: vec(lerp(w * WIDE, i ? 0.05 : 0.07, i ? cross : cross * 0.6), up, out + 0.01),
      yaw: lerp(w * 7, w * (i ? -4 : 18), smoothstep(out, 0, 0.4)),
      tip: tip + (i ? 0 : 0) + Math.sin(clock * 0.8 + i) * 2 * cross,
      splay:
        lerp(0.05, 0.12, smoothstep(t, 0.7, 1.6)) +
        0.45 * Math.sin(Math.PI * smoothstep(t, i ? 0.7 : 0.3, i ? 2.3 : 1.7)),
    };
  };
  const arm = (w: 1 | -1): Arm => ({
    ...still(),
    to: vec(w * 0.36, 0.045, hips.z + 0.01).lerp(
      vec(w * 0.045, 0.322 + air * 0.006, hips.z - 0.085 + (w > 0 ? 0.03 : -0.025)),
      belly,
    ),
    held: facing(vec(w * 0.7, -0.05, 0.2), vec(0, -1, 0)).slerp(
      facing(vec(-w, 0.1, 0.05), vec(0, -0.91, -0.41)),
      belly,
    ),
    elbow: vec(w, 0.35, -0.5).lerp(vec(w, 0.25, 0), belly),
    much: w > 0 ? DOWN.left(t) : DOWN.right(t),
    curl: lerp(12, 9, belly),
  });
  const look = DOWN.look(t);
  return {
    hips,
    pelvis: turn(DOWN.pelvis(t), look * 0.25),
    spine: turn(DOWN.spine(t), look * 0.15),
    chest: turn(DOWN.chest(t) - air * 1.1, look * 0.1),
    neck: turn(DOWN.neck(t), look * 0.4),
    head: turn(
      DOWN.head(t) + air * 0.6,
      look * 0.7 + Math.sin(clock * 0.33) * 7 * smoothstep(t, 4, LIE),
    ),
    feet: [foot(0), foot(1)],
    arms: [arm(1), arm(-1)],
  };
}

/**
 * A ladder up to a window seat (library.ts), from where she stands before it: how high the cushion is, how
 * many rungs there are, on which side of the window the pillow lies (1 for her left), and half its width.
 */
export type Ladder = { seat: number; rungs: number; side: 1 | -1; half: number };
const RUNG = (k: number) => (k ? 0.02 + 0.25 * k : 0),
  /** When the first foot goes up, and how long each rung takes. */
  UP_ = 0.4,
  BEAT = 0.5;
/** How long the way up, in and down onto the seat takes. */
const climbs = (on: Ladder) => UP_ + BEAT * on.rungs + 3.6;
/** Goes from place to place: [from, to, where, how far it draws back on the way, how high it lifts]. */
const moves =
  (start: V3, ...list: [number, number, V3, number?, number?][]) =>
  (t: number) => {
    const p = vec(...start);
    let busy = 0;
    for (const [from, to, where_, back = 0, lift = 0] of list) {
      if (t <= from) break;
      const u = Math.min(1, (t - from) / (to - from)),
        s = u * u * u * (u * (u * 6 - 15) + 10),
        hop = Math.sin(Math.PI * u) ** 1.5,
        old = p.clone();
      p.lerp(vec(...where_), s);
      // Up first and then in, over the edge.
      if (where_[1] - old.y > 0.03) p.y = lerp(old.y, where_[1], smoothstep(u, 0, 0.8));
      // And out over the edge first, and then down.
      else if (old.y - where_[1] > 0.03) p.y = lerp(old.y, where_[1], smoothstep(u, 0.35, 1));
      p.y += lift * hop;
      p.z -= back * hop;
      busy = u < 1 ? hop : 0;
    }
    return { p, busy };
  };
/** Told as one sees it standing before the ladder: x to her left, z into the window. */
function climbing(t: number, clock: number, on: Ladder) {
  const { seat, rungs, side: s, half } = on,
    /** Where she sits, how far to the side: before the pillow. */
    x = half - 0.35,
    top = UP_ + BEAT * rungs,
    // The foot that goes first, so that the last rung is stepped on by the right one.
    first = rungs % 2 ? 1 : 0,
    rail = seat + 0.2;
  const feet = [0, 1].map((i) => {
    const w = i ? -1 : 1,
      way: [number, number, V3, number?, number?][] = [];
    for (let k = 1; k <= rungs; k++)
      if ((k + (first ? 0 : 1)) % 2 === i)
        way.push([
          UP_ + BEAT * (k - 1),
          UP_ + BEAT * (k - 1) + 0.46,
          [w * 0.085, RUNG(k), 0.15],
          k > 2 ? 0.14 : 0.03,
          0.03,
        ]);
    // Onto the seat, round, and out in front of her as she sits.
    const late = i ? 0.42 : 0;
    way.push(
      [top + late, top + late + 0.5, [w * 0.09, seat, i ? 0.62 : 0.56], 0.08, 0.05],
      [
        top + 0.9 + late * 0.9,
        top + 1.3 + late * 0.9,
        [s * (x - 0.22), seat, 0.84 + s * w * 0.09],
        0,
        0.05,
      ],
      [
        // Out before her already as she goes down, so that her knees stay off her chest.
        top + 1.66 + late * 0.75,
        top + 2.08 + late * 0.75,
        [s * (x - 0.63), seat, 0.84 + s * w * 0.085],
        0,
        0.03,
      ],
    );
    return moves([w * WIDE, 0, 0], ...way)(t);
  });
  const hands = [0, 1].map((i) => {
    const w = i ? -1 : 1,
      way: [number, number, V3, number?][] = [];
    for (let k = 1; k <= rungs; k++)
      // Always with the foot of the other side.
      if ((k + (first ? 0 : 1)) % 2 !== i)
        way.push([
          UP_ + BEAT * (k - 1),
          UP_ + BEAT * (k - 1) + 0.42,
          [w * 0.212, Math.min(rail, RUNG(k) + 0.98), 0.165],
          0.04,
        ]);
    return moves([w * 0.212, 0.98, 0.165], ...way)(t);
  });
  const hip: [number, V3][] = [
    [0, [0, 0.8, 0]],
    [UP_, [0, 0.79, -0.01]],
  ];
  for (let k = 1; k <= rungs; k++) hip.push([UP_ + BEAT * k, [0, RUNG(k - 1) + 0.755, -0.04]]);
  hip.push(
    [top + 0.45, [0, RUNG(rungs) + 0.68, 0.24]],
    [top + 0.95, [0, seat + 0.62, 0.53]],
    [top + 1.45, [s * (x - 0.22), seat + 0.68, 0.78]],
    [top + 1.7, [s * (x - 0.2), seat + 0.67, 0.83]],
    [top + 2.15, [s * (x - 0.08), seat + 0.46, 0.84]],
    [top + 2.6, [s * (x - 0.02), seat + 0.13, 0.84]],
    [top + 2.8, [s * x, seat + 0.108, 0.84]],
    [top + 3.4, [s * x, seat + 0.11, 0.84]],
  );
  const hips = track3(...hip)(t),
    /** From the ladder to the seat, round to the side, and down. */
    in_ = smoothstep(t, top + 0.2, top + 1),
    round = track([0, 0], [top + 0.75, 0], [top + 1.75, 1], [top + 3, 1])(t),
    down = track([0, 0], [top + 1.6, 0], [top + 2.65, 1], [top + 3, 1])(t),
    done = smoothstep(t, top + 2.5, top + 3.5),
    lean = smoothstep(t, top + 1.8, top + 2.4),
    climb = smoothstep(t, 0.1, 0.7) * (1 - in_),
    beat = Math.sin(((t - UP_) / BEAT) * Math.PI) * climb * (first ? 1 : -1),
    bow = Math.sin(Math.PI * smoothstep(t, top + 1.5, top + 2.6)),
    air = Math.sin(clock * 1.6) * done,
    // Out of the window for a while, and back into the room.
    gaze = lerp(-12, 40, 0.5 + 0.5 * Math.tanh(Math.sin(clock * 0.33 + 1.2) * 3)) * done * s,
    face = -s * 90 * round,
    base = lerp(hips.y - 0.8, seat, down),
    out = turn(0, -face),
    /** From before the ladder to her own frame. */
    own = (p: THREE.Vector3) => p.sub(vec(hips.x, base, hips.z)).applyQuaternion(out);
  hips.x += beat * -0.018;
  const pose: Pose = {
    hips: vec(0, hips.y - base, 0),
    pelvis: turn(9 * climb + 16 * in_ * (1 - down) + bow * 5 - 17 * lean, beat * 5, beat * 4),
    spine: turn(3 * climb + 8 * in_ * (1 - down) + bow * 3 + 6 * done, beat * -4, beat * -5),
    chest: turn(
      2 * climb + 4 * in_ * (1 - down) + 7 * done + air * 0.8,
      beat * -5 + gaze * 0.1,
      beat * -2,
    ),
    neck: turn(-4 * climb - bow * 6 + 2 * done, gaze * 0.35, 0),
    head: turn(
      -16 * climb - 14 * in_ * (1 - down) - bow * 10 - 1 * done - air * 0.6,
      gaze * 0.6,
      0,
    ),
    feet: feet.map(({ p, busy }, i): Foot => {
      const w = i ? -1 : 1,
        on_ = smoothstep(t, top + 0.75, top + 1.75);
      return {
        at: own(p),
        yaw: lerp(w * 5, -s * 90 + w * 6, on_) - face,
        tip: 14 * busy + 4 * climb,
        free: busy > 0,
        splay:
          0.22 * climb * (0.4 + busy) +
          0.05 * done +
          0.45 * Math.sin(Math.PI * smoothstep(t, top + 1.6, top + 2.9)),
      };
    }) as [Foot, Foot],
    arms: hands.map(({ p }, i): Arm => {
      const w = i ? -1 : 1,
        /** Lets go of the ladder, and lays her hands on her knees. */
        free = smoothstep(t, top + 0.25 + i * 0.25, top + 0.75 + i * 0.25),
        lap = smoothstep(t, top + 2.3 + i * 0.12, top + 3.1 + i * 0.12),
        hold = smoothstep(t, 0.02 + i * 0.12, 0.42 + i * 0.12) * (1 - free),
        // On the way down one hand feels for the seat behind her.
        prop = smoothstep(t, top + 1.6, top + 2.1) * (1 - lap);
      return {
        swing: 6 + 10 * in_ * (1 - down),
        out: 31,
        bend: 22,
        to:
          lap || prop
            ? vec(w * 0.24, Math.max(0.05, hips.y - base - 0.09), -0.02).lerp(
                vec(w * 0.1, 0.4 + air * 0.002, 0.24),
                lap,
              )
            : own(p),
        held:
          lap || prop
            ? facing(vec(w * 0.4, -0.3, 1), vec(0, -1, -0.1)).slerp(
                facing(vec(-w * 0.3, 0.1, 1), vec(0, -1, 0.1)),
                lap,
              )
            : out.clone().multiply(facing(vec(-w * 0.2, 0.3, 1), vec(-w, 0, 0.1))),
        elbow: vec(w, -0.5, -0.4),
        much: Math.max(hold, lap, prop),
        curl: lerp(14, 52, hold) - 2 * lap,
      };
    }) as [Arm, Arm],
  };
  return {
    pose,
    at: vec(hips.x, base, hips.z),
    face: face * RAD,
    sits: (down > 0.05 ? { y: seat - base, edge: -9, deep: 0.4, half: 0.6 } : null) as Seat | null,
  };
}

/**
 * The edge of the library's gallery, from where she stands behind it: a flat cushion between `near` and
 * `edge`, and a ledge so far below it that her feet hang over that.
 */
export type Brink = { near: number; edge: number; top: number; drop: number };
/** When she stands on the ledge, and when she sits. */
const DOWN_ON = 2.15,
  PERCH = DOWN_ON + SIT;
/** Over the cushion and down onto the ledge, one foot after the other; there she sits down as on a chair. */
function perching(t: number, clock: number, on: Brink) {
  const { near, edge, top, drop } = on,
    low = top - drop,
    end = edge + 0.16,
    seat: Seat = { y: drop, edge: 0.16, deep: 0.2, half: 0.4 };
  if (t >= DOWN_ON)
    return {
      pose: sitting(t - DOWN_ON, clock, seat),
      at: vec(0, low, end),
      face: 0,
      sits: seat as Seat | null,
    };
  const hips = track3(
      [0, [0, 0.8, 0]],
      [0.3, [0.025, 0.785, 0.02]],
      [0.72, [-0.02, 0.81, near + 0.08]],
      [1.05, [0.03, 0.79, edge - 0.17]],
      [1.55, [0.02, low + 0.79, end - 0.09]],
      [1.9, [-0.01, low + 0.775, end - 0.01]],
      [DOWN_ON, [0, low + 0.803, end]],
    )(t),
    sinks = Math.sin(Math.PI * smoothstep(t, 0.95, 1.95)),
    look = track([0, 0], [0.3, 20], [1.3, 26], [1.9, 8], [DOWN_ON, 0])(t),
    base = track([0, 0], [0.9, 0], [1.6, low], [DOWN_ON, low])(t),
    at = vec(hips.x, base, hips.z);
  const pose: Pose = {
    hips: vec(0, hips.y - base, 0),
    pelvis: turn(sinks * 4),
    spine: turn(sinks * 3),
    chest: turn(sinks * 2),
    neck: turn(look * 0.3),
    head: turn(look * 0.7 - sinks * 6),
    feet: [0, 1].map((i): Foot => {
      const w = i ? -1 : 1,
        // Her right foot goes first.
        { p, busy } = moves(
          [w * WIDE, 0, 0],
          ...((i
            ? [
                [0.25, 0.68, [w * 0.1, top, near + 0.16], 0, 0.05],
                [1.0, 1.5, [w * WIDE, low, end], 0, 0.05],
              ]
            : [
                [0.6, 1.02, [w * 0.1, top, edge - 0.14], 0, 0.05],
                [1.5, 1.98, [w * WIDE, low, end], 0, 0.06],
              ]) as [number, number, V3, number, number][]),
        )(t);
      return {
        at: p.sub(at),
        yaw: w * 7,
        tip: 14 * busy,
        splay: 0.15 * sinks,
        free: busy > 0,
      };
    }) as [Foot, Foot],
    // Her arms go out to the sides to keep her balance.
    arms: [0, 1].map(
      (): Arm => ({
        ...still(),
        swing: 3 - 10 * sinks,
        out: still().out + 16 * sinks,
        bend: 16 + 14 * sinks,
      }),
    ) as [Arm, Arm],
  };
  return { pose, at, face: 0, sits: null };
}

// ---- The walk. The four poses it goes through, told for one step from the moment a heel lands: contact,
// down, passing, up. Everything else is a wave that comes a little later the further out it hangs.
/** How high her hips are: low while both feet are on the ground, high as she passes over one, and always
 *  on the way from one to the other. */
const HEIGHT = (t: number) => 0.0065 * Math.cos((t - 0.5) * Math.PI * 2),
  /** Down a step: she gives as she lands, comes up again on that leg, and lets herself down to the next. */
  LAND = loop([0, -0.004], [0.2, -0.016], [0.5, 0], [0.8, 0]),
  BOUNCE = loop([0.1, 0], [0.42, 0], [0.62, -0.003], [0.86, -0.017]),
  /** When she goes over from one step of the stairs to the next, in steps from the moment a foot lands. */
  CARRY = { up: [-0.18, 0.42], down: [-0.45, 0.14] } as const,
  /** The body gives as she drops, and stretches as she rises. */
  GIVE = loop([0, 0.1], [0.24, -1], [0.54, 0.2], [0.8, 1]),
  /** How a foot tips, from the moment its heel lands to the next time: over the heel, flat, up onto the
   *  ball, still further as it leaves the ground, and through to the heel again, all in one movement. */
  PITCH = loop(
    [0, -19],
    [0.09, -2],
    [0.15, 0],
    [0.29, 1],
    [0.41, 10],
    [0.51, 23],
    [0.6, 41],
    [0.67, 54],
    [0.77, 25],
    [0.86, -2],
    [0.94, -18],
  ),
  /** Through the air it starts and ends at rest: the toes leave the floor last, the heel comes first. */
  ALONG = (u: number) => lerp(u * u * u * (u * (u * 6 - 15) + 10), u * u * (3 - 2 * u), 0.55),
  LIFT = (u: number) => 0.034 * Math.sin(Math.PI * u ** 0.62) ** 1.6;

type Step = {
  from: Foot;
  to: Foot;
  u: number;
  time: number;
  /** How much of it is one movement; a step that is under way when she stops ends as it began. */
  flow: number;
  /** 1 up a step, -1 down one, 0 on the flat. */
  climb: number;
};
export type Doing = 'stand' | 'sit' | 'lie' | 'climb';

/** Luna, ready to be sent about. `root` is what one moves her by: the floor between her feet. */
export function luna(scene: THREE.Object3D, face?: Face) {
  const body = skeleton(scene),
    root = new THREE.Group(),
    at = root.position;
  root.add(scene);
  let blink: ReturnType<typeof wakeFace> | undefined;
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || (o.material as THREE.Material).name !== 'Kulit') return;
    // Her own skin: the mannequin in the Member Room stays white.
    o.material = (o.material as THREE.MeshStandardMaterial).clone();
    blink = wakeFace(o.material as THREE.MeshStandardMaterial, face);
  });
  const loose_ = loosen(scene),
    size = scene.scale.clone();
  const look = new THREE.Quaternion();
  /** How far she gives in her knees as she sets off or stops: down first, then up again. */
  let dip = 0,
    dipping = 0,
    /** Which way her head is held as she walks, and how firmly. */
    steadied = 0,
    /** How much her body is pressed together or stretched. */
    give = 0,
    yaw = 0,
    clock = 0,
    phase = 0,
    going = false,
    speed = 0,
    /** Whether she is to walk on. */
    wanted = false,
    bank = 0,
    /** How fast she turns. */
    spin = 0,
    /** How fast she gains or loses speed; she leans into it. */
    push = 0,
    lean = 0,
    leaning = 0,
    /** The floor under her as it would be without steps, and how steep it is. */
    floor: number | null = null,
    slope = 0,
    /** How deep the steps of these stairs are, and how far her stride is out of step with them. */
    tread = 0.3,
    drift = 0,
    /** How far her hips sink because a leg does not reach further, and whether that goes softly. */
    sunk = 0,
    /** How much she goes from one straight leg to the next, as on stairs. */
    carry = 0,
    sinks = 0,
    doing: Doing = 'stand',
    /** What she is getting up from. */
    was: Doing = 'stand',
    /** How far through what she does she is, in seconds. */
    along = 0,
    ladder: Ladder | Brink = { seat: 1.9, rungs: 7, side: 1, half: 0.7 },
    seat: Seat = { y: 0.45, edge: 0.16, deep: 0.2, half: 0.3 },
    blend = 1,
    /** How she gets up, and for how long already. */
    up_ = way(1, 1, [0, 1], [1, 0]),
    risen = 0;
  /** Where she stood, and which way she looked, before she went up. */
  const foot = { at: vec(0, 0, 0), yaw: 0 };
  const lasts = (what: Doing) =>
    what === 'sit' ? SIT : what === 'lie' ? LIE : 'rungs' in ladder ? climbs(ladder) : PERCH;
  const planted: (Foot | null)[] = [null, null],
    steps: (Step | null)[] = [null, null],
    old = body.bones.map(() => new THREE.Quaternion()),
    oldHips = new THREE.Vector3(),
    /** How far each foot is tipped as it stands. */
    tips = [0, 0];
  const remember = () => {
    body.bones.forEach((b, i) => old[i].copy(b.quaternion));
    oldHips.copy(body.hips.position);
    blend = 0;
  };
  // What hangs loosely comes after, swings a little past and settles: back, neck, head, arms, hands,
  // each slower than the one it hangs on.
  const loose = body.bones.flatMap((bone, i) => {
    const name = bone.name.replace(/^(Left|Right)/, ''),
      firm = { Spine: 26, Chest: 21, Neck: 17, Head: 13, UpperArm: 19, LowerArm: 14, Hand: 11 }[
        name
      ];
    return firm
      ? [{ bone, i, firm, at: null as THREE.Quaternion | null, by: new THREE.Vector4() }]
      : [];
  });
  const trail = (dt: number) => {
    for (const one of loose) {
      const to = one.bone.quaternion;
      if (!one.at) {
        one.at = to.clone();
        continue;
      }
      const q = one.at,
        v = one.by,
        flip = q.dot(to) < 0 ? -1 : 1,
        parts = 3,
        h = Math.min(dt, 0.05) / parts;
      for (let k = 0; k < parts; k++) {
        const pull = one.firm * one.firm * 1.6,
          brake = 2 * 0.72 * Math.sqrt(pull);
        v.x += ((to.x * flip - q.x) * pull - v.x * brake) * h;
        v.y += ((to.y * flip - q.y) * pull - v.y * brake) * h;
        v.z += ((to.z * flip - q.z) * pull - v.z * brake) * h;
        v.w += ((to.w * flip - q.w) * pull - v.w * brake) * h;
        q.set(q.x + v.x * h, q.y + v.y * h, q.z + v.z * h, q.w + v.w * h).normalize();
      }
      to.copy(q);
    }
  };
  /** The step of the stairs that lies `from` along a way: where it begins and where it ends. */
  const ledge = (y: (along: number) => number, from: number): [number, number] => {
    const own = y(from),
      edge = (way: number) => {
        let d = 0;
        while (d < 0.64 && Math.abs(y(from + way * (d + 0.02)) - own) < 0.05) d += 0.02;
        return from + way * (d + 0.01);
      };
    return [edge(-1), edge(1)];
  };
  /** Where a foot belongs under her, so far ahead. */
  const home = (i: number, ground: Ground, ahead = 0, turned = 0, climb = 0): Foot => {
    const w = i ? -1 : 1,
      wide = lerp(WIDE, 0.06, smoothstep(speed, 0, 0.7)),
      // In a bend the way ahead curves, and the foot already points along it.
      [s, c] = [Math.sin(yaw + turned / 2), Math.cos(yaw + turned / 2)],
      [s2, c2] = [Math.sin(yaw + turned), Math.cos(yaw + turned)],
      spot = (along_: number) => {
        const z = ahead + along_;
        return [at.x + c2 * w * wide + s * z, at.z - s2 * w * wide + c * z] as const;
      },
      level = (z: number, spread: number[]) => {
        const y = spread.map((d) => ground(...spot(z + d)));
        return Math.max(...y) - Math.min(...y) < 0.03;
      };
    // On stairs the whole shoe goes on the step; if that is too narrow, most of it.
    let off = 0;
    search: for (const spread of [
      [-0.11, 0, 0.1, 0.21],
      [-0.07, 0.04, 0.14],
    ])
      for (let k = 0; k < 50; k++) {
        const z = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.01;
        if (level(z, spread)) {
          off = z;
          break search;
        }
      }
    if (climb) {
      // One foot to a step, in its middle: the next one after that of the other foot.
      const y = (d: number) => ground(...spot(d)),
        other = planted[1 - i]?.at.y;
      let [a, b] = ledge(y, 0);
      if (other !== undefined && b - a < 0.62) {
        const up = (y((a + b) / 2) - other) * climb;
        if (up < 0.05) [a, b] = ledge(y, b + 0.03);
        else if (up > 0.24) [a, b] = ledge(y, a - 0.03);
      }
      // (The shoe reaches further to the front of the ankle than behind it.)
      if (b - a < 0.62) {
        off =
          climb > 0
            ? Math.min((a + b) / 2 - 0.05, b - 0.215)
            : Math.max((a + b) / 2 - 0.05, a + 0.115);
        drift = clamp(off / tread, -0.5, 0.5);
      }
    }
    const [x, z] = spot(off);
    return { at: vec(x, ground(x, z), z), yaw: (yaw + turned) / RAD + w * 6, tip: 0 };
  };
  const walking = (dt: number, ground: Ground): Pose => {
    const steep = smoothstep(Math.abs(slope), 0.08, 0.2),
      // Two steps to a round: on stairs one step of the stairs for each.
      // Faster than a walk she trots: longer steps, and for a moment both feet off the ground.
      trot = smoothstep(speed, 1.65, 2.5) * (1 - steep),
      // Her legs are short: with longer steps than these she would have to sink into her knees.
      long = lerp(
        lerp(0.5, 1, smoothstep(speed, 0.1, 1.12)) + trot * 0.4,
        clamp(tread * 2, 0.5, 0.96),
        steep,
      ),
      // Turning on the spot, too, she sets one foot after the other.
      round = Math.max(0, Math.abs(spin) - 0.35) * 0.17,
      pace = speed + round,
      // Coming to a stop she does not hang in the middle of a step: she sets her feet together.
      go = pace > (wanted ? 0.04 : 0.45),
      stand = lerp(lerp(0.58, 0.38, trot), slope > 0 ? 0.52 : 0.54, steep);
    // From rest her right foot goes first, at once.
    if (go && !going) phase = stand - 0.5;
    if (go !== going) dipping -= go ? 0.3 : 0.24;
    going = go;
    // A little slower or quicker, until her feet come down where the steps are.
    drift *= Math.exp(-dt * 3) * smoothstep(steep, 0, 0.5);
    if (go)
      phase = euclideanModulo(
        phase + Math.min((pace / long) * (1 - drift * 0.5), lerp(9, 1.3, steep)) * dt,
        1,
      );
    // On the flat, at a walk, a foot rolls and swings in one movement; on stairs it goes step by step.
    const flow = go ? (1 - steep) * (1 - trot) * smoothstep(speed, 0.2, 0.7) : 0;
    const feet = SIDES.map((_, i): Foot => {
      const q = euclideanModulo(phase + i * 0.5, 1);
      planted[i] ??= home(i, ground);
      // (Slowing down she stands longer on each foot: one that is in the air already still flies on.)
      if (go && (q >= stand || (steps[i] && q > 0.2))) {
        const before = steps[i]?.u ?? 0,
          u = clamp((q - stand) / (1 - stand), before, before + dt * 9);
        steps[i] ??= {
          from: { ...planted[i]!, tip: tips[i] },
          to: planted[i]!,
          u,
          time: 0,
          flow,
          climb: 0,
        };
        if (!steps[i]!.climb) steps[i]!.flow = flow;
        steps[i]!.u = u;
        // Where it will come down, if she goes on like this.
        const one = steps[i]!;
        if (u < 0.12) {
          // Whether there is a step before her, or she is on the stairs still.
          const reach_ = (long * (1 - q + stand * 0.5) * speed) / pace,
            [fx, fz] = [Math.sin(yaw), Math.cos(yaw)],
            on = ground(at.x + fx * (reach_ + 0.16), at.z + fz * (reach_ + 0.16)),
            off = ground(one.from.at.x, one.from.at.z);
          one.climb = Math.abs(on - off) > 0.05 ? Math.sign(on - off) : 0;
          if (one.climb) one.flow = 0;
        }
        if (u < (one.climb ? 0.4 : 1)) {
          // Nearer before her than behind: she pushes herself on.
          const left = 1 - q + stand * lerp(0.37, 0.5, steep);
          steps[i]!.to = home(
            i,
            ground,
            (long * left * speed) / pace,
            clamp((spin * long * left) / pace, -0.6, 0.6),
            one.climb,
          );
        }
      } else if (steps[i] && go) {
        planted[i] = steps[i]!.to;
        steps[i] = null;
      } else if (!go) {
        // Coming to rest: whichever foot is out of place is set beside the other.
        const want = home(i, ground),
          one = steps[i];
        if (one) {
          // It was on its way elsewhere: it bends its path, without a jerk.
          const by = 1 - Math.exp(-dt * 16);
          one.to = {
            ...want,
            at: one.to.at.clone().lerp(want.at, by),
            yaw: one.to.yaw + turnOf(want.yaw - one.to.yaw) * by,
          };
          one.u += dt / 0.29;
          if (one.u >= 1) {
            planted[i] = one.to;
            steps[i] = null;
          }
        } else if (
          !steps[1 - i] &&
          (planted[i]!.at.distanceTo(want.at) > 0.035 ||
            Math.abs(Math.sin((planted[i]!.yaw - want.yaw) * RAD)) > 0.2)
        )
          steps[i] = {
            from: { ...planted[i]!, tip: tips[i] },
            to: want,
            u: 0,
            time: 0.42,
            flow: 0,
            climb: 0,
          };
      }
      const one = steps[i];
      if (!one) {
        const f = planted[i]!;
        // It lands on the heel, rolls over, and leaves from the ball.
        const land =
            (1 - smoothstep(q, 0, lerp(0.11, slope < 0 ? 0.24 : 0.11, steep))) *
            lerp(-21, slope < 0 ? 22 : 0, steep),
          leave =
            // (Up the stairs the foot stays flat until her body goes over to the next step, so the leg she
            // stands on stays straight; then she pushes off her toes.)
            smoothstep(
              q,
              stand * lerp(0.52, slope > 0 ? 0.78 : 0.62, steep),
              stand * lerp(1.04, slope > 0 ? 1 : 1.04, steep),
            ) * lerp(44, slope > 0 ? 58 : 30, steep);
        const tip = go
          ? lerp((land + leave) * smoothstep(speed, 0.1, 0.6), PITCH((q / stand) * 0.6), flow)
          : 0;
        // Whatever it was before, it gets there without a jerk.
        tips[i] += clamp(tip - tips[i], -dt * lerp(420, 900, flow), dt * lerp(420, 900, flow));
        return { ...f, tip: tips[i] };
      }
      const u = Math.min(1, one.u),
        s = lerp(smoothstep(u, 0, 1), ALONG(u), one.flow),
        rise = one.to.at.y - one.from.at.y,
        // Up it rises first, down it falls last.
        sy = rise > 0.03 ? smoothstep(u, 0, 0.55) : rise < -0.03 ? smoothstep(u, 0.32, 1) : s,
        place = one.from.at
          .clone()
          .lerp(
            one.to.at,
            rise > 0.03 ? smoothstep(u, 0.14, 1) : rise < -0.03 ? smoothstep(u, 0, 0.84) : s,
          );
      const last = go ? lerp(-21, slope < 0 ? 22 : 0, steep) * smoothstep(speed, 0.1, 0.6) : 0,
        even = lerp(one.from.tip, last, smoothstep(u, 0.12, 0.95)),
        tip = lerp(even, PITCH(0.6 + 0.4 * u), one.flow);
      place.y =
        lerp(one.from.at.y, one.to.at.y, sy) +
        lerp(
          Math.sin(Math.PI * u) ** 1.5 *
            lerp(
              go ? 0.035 + trot * 0.09 : 0.03,
              rise < -0.03 ? 0.03 : 0.06,
              one.climb ? 1 : steep,
            ),
          LIFT(u),
          one.flow,
        );
      if (Math.abs(rise) > 0.03) {
        // Neither toe nor heel through the edge of a step.
        const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
        let most = -9;
        for (let d = -0.33; d < 0.42; d += 0.03) {
          const beyond = Math.max(0, -0.1 - d, d - 0.17);
          most = Math.max(most, ground(place.x + fx * d, place.z + fz * d) - beyond * 1.5);
        }
        place.y = Math.max(
          place.y,
          Math.min(
            most + 0.015,
            one.from.at.y + 0.5 * smoothstep(u, 0, 0.45),
            one.to.at.y + 0.5 * smoothstep(1 - u, 0, 0.45),
          ),
        );
      }
      place
        .addScaledVector(
          tipped(one.from.tip, one.from.yaw),
          (1 - smoothstep(u, 0, 0.6)) * (1 - one.flow),
        )
        .addScaledVector(tipped(last, one.to.yaw), smoothstep(u, 0.5, 1) * (1 - one.flow))
        // Turning over the point it stands on until the very moment it leaves, and from the moment it lands.
        .addScaledVector(rolled(tip, lerp(one.from.yaw, one.to.yaw, s)), one.flow);
      tips[i] = lerp(last, tip, one.flow);
      return {
        at: place,
        yaw:
          one.from.yaw +
          (Math.atan2(
            Math.sin((one.to.yaw - one.from.yaw) * RAD),
            Math.cos((one.to.yaw - one.from.yaw) * RAD),
          ) /
            RAD) *
            s,
        tip:
          tip +
          Math.sin(Math.PI * Math.min(1, u * 1.6)) ** 1.5 *
            (go ? 14 * (1 - one.flow) + trot * 34 : 6),
        // (The toes stay behind, near the floor, while the heel is still going up.)
        bent: lerp(
          Math.max(0, one.from.tip) * (1 - smoothstep(u, 0, 0.4)),
          Math.max(0, tip) * (1 - 0.4 * smoothstep(u, 0, 0.5)),
          one.flow,
        ),
        free: true,
      };
    });
    // From the world to her own frame. A foot that is left behind in a turn swivels on its ball and slips
    // after her, before her legs could cross or slide apart.
    const own = feet.map((f, i): Foot => {
        const w = i ? -1 : 1,
          local = f.at
            .clone()
            .sub(at)
            .applyAxisAngle(vec(0, 1, 0), -yaw),
          far = 0.37 + trot * 0.08,
          x = w * clamp(local.x * w, 0.04, 0.17),
          z = clamp(local.z, -far, far),
          turned = Math.atan2(Math.sin(f.yaw * RAD - yaw), Math.cos(f.yaw * RAD - yaw)) / RAD,
          held = w * clamp(turned * w, -12, 30);
        if (!steps[i] && (x !== local.x || z !== local.z || held !== turned)) {
          const moved = vec(x, 0, z).applyAxisAngle(vec(0, 1, 0), yaw);
          planted[i]!.at.x = at.x + moved.x;
          planted[i]!.at.z = at.z + moved.z;
          planted[i]!.yaw = held + yaw / RAD;
        }
        return { ...f, at: vec(x, local.y, z), yaw: held };
      }) as [Foot, Foot],
      p = standing(clock, own),
      much = smoothstep(pace, 0.05, 0.7),
      a = phase * Math.PI * 2,
      c = Math.cos(a),
      w = lerp(1, 0.55, steep),
      upward = steep * Math.sign(slope);
    const beat = 2 * phase,
      wave = (late: number) => Math.cos(2 * a - late),
      // No two steps are quite the same, and no two sides.
      odd = Math.sin(clock * 0.9) * 0.5 + Math.sin(clock * 0.37 + 1) * 0.5,
      flat_ = 1 - steep,
      // Up the stairs she bends into the push and straightens as she comes up, not the other way round.
      rising = Math.max(0, upward),
      walk: Pose = {
        // Over whichever foot she stands on: the hips lead, and what hangs on what follows a little later:
        // back, chest, neck, head.
        // (As people do: hips and shoulders turn against each other by a few degrees, the back takes up
        // what the hips tilt, and the head travels almost level.)
        hips: vec(
          0.027 * Math.sin(a - 0.35) * (1 - 0.5 * trot),
          0.787 +
            0.007 * flat_ * (1 - trot) +
            lerp(HEIGHT(beat), 0.026 * wave(0.2), trot) * (1 - steep) -
            // (Down a step she goes with softer knees.)
            0.024 * Math.max(0, -upward),
          0.012 + 0.006 * wave(2.6) + 0.012 * Math.max(0, upward),
        ),
        pelvis: turn(
          2.5 + (1.3 + rising) * wave(1.6 - 2.7 * rising) + 2 * Math.max(0, upward) + trot * 3,
          -8 * c * w,
          4.4 * Math.sin(a + 0.1) * w,
        ),
        spine: turn(
          1 + 8 * Math.max(0, upward) + trot * 2 + (1.8 + rising) * wave(1.9 - 2.7 * rising),
          7.5 * Math.cos(a + 0.1) * w,
          -4.4 * Math.sin(a + 0.1) * w - bank * 4,
        ),
        chest: turn(
          0.5 + 6 * Math.max(0, upward) + (1.6 + rising) * wave(2.5 - 2.7 * rising),
          (9 + odd * 0.8) * Math.cos(a + 0.05) * w,
          -1.4 * Math.sin(a) * w - bank * 3,
        ),
        neck: turn(-2 - trot * 4, -3 * Math.cos(a) * w + bank * 5, 0.7 * Math.sin(a) * w),
        head: turn(-3 + (upward < 0 ? 11 : -4) * steep - trot * 4, bank * 10, -bank * 3),
        feet: own,
        arms: [0, 1].map((i): Arm => {
          // A pendulum, never held: each arm goes with the other leg, the elbow comes after the shoulder and
          // the hand after the elbow. (Early here: the springs in `trail` hold them back once more.)
          const on = a + (i ? Math.PI : 0) + Math.PI,
            [f, g, k] = [0.45, 0.05, -0.45].map((early) => Math.cos(on + early)),
            much_ = (i ? 0.92 : 1) * (1 + 0.07 * odd * (i ? -1 : 1)) * lerp(1, 0.75, steep);
          return {
            // (Around where a relaxed arm hangs, a little behind her: so the hand goes as far back as forward.)
            swing: -8 + 31 * f * much_ + 8 * Math.max(0, upward) + trot * 3,
            // Far enough out for the wide sleeves to pass the wide shirt, and the hands the trousers; a
            // little closer as they come forward, in a curve.
            out: (i ? 35.5 : 34.5) - 2.5 * f,
            cross: 12,
            bend: lerp(21 + 19 * g * much_, 78 + 14 * g, trot) + 9 * steep,
            wrist: 12 * (k - g) * much_ * (1 - trot),
            shrug: 4 * f * much_,
            curl: lerp(20 + 5 * k, 46, trot),
          };
        }) as [Arm, Arm],
      };
    const mixed: Pose = {
      ...walk,
      hips: p.hips.lerp(walk.hips, much),
      pelvis: p.pelvis.slerp(walk.pelvis, much),
      spine: p.spine.slerp(walk.spine, much),
      chest: p.chest.slerp(walk.chest, much),
      neck: p.neck.slerp(walk.neck, much),
      head: p.head.slerp(walk.head, much),
      arms: [0, 1].map((i): Arm => {
        const [m, n] = [p.arms[i], walk.arms[i]];
        return {
          swing: lerp(m.swing, n.swing, much),
          out: lerp(m.out, n.out, much),
          bend: lerp(m.bend, n.bend, much),
          curl: lerp(m.curl!, n.curl!, much),
          wrist: n.wrist! * much,
          shrug: n.shrug! * much,
          cross: n.cross! * much,
        };
      }) as [Arm, Arm],
    };
    // Where she looks while she walks: ahead, into a bend before the rest of her, now and then a little aside.
    look.copy(
      turn(
        -1 + (upward < 0 ? 12 : -5) * steep + 0.7 * wave(2.9),
        bank * 16 + odd * 4 * flat_,
        -bank * 3 + 0.8 * Math.sin(a - 0.6) + odd * 0.8,
      ),
    );
    steadied = much * 0.88;
    // Setting off she leans forward, stopping she leans back, and her head stays up.
    mixed.pelvis.multiply(turn(clamp(lean * 1.3, -5, 6)));
    mixed.spine.multiply(turn(clamp(lean * 1.2, -5, 6)));
    mixed.head.multiply(turn(clamp(-lean * 1.6, -8, 7)));
    mixed.hips.y += dip;
    // She bows into it as she gives in her knees, and straightens again.
    mixed.spine.multiply(turn(-dip * 220));
    mixed.neck.multiply(turn(dip * 120));
    give =
      GIVE(beat + 0.22 * Math.max(0, upward)) * much * (flat_ + 1.3 * steep) * 0.006 + dip * 0.5;
    // On stairs she stands on a straight leg and goes over to the next one in a single movement, about the
    // moment it lands: only the leg in the air is bent.
    const lands = euclideanModulo(beat, 1),
      moves = (carry += ((go ? Math.abs(upward) : 0) - carry) * (1 - Math.exp(-dt * 9)));
    const b_ = lands < 0.5 ? lands : lands - 1,
      [s0, s1] = upward > 0 ? CARRY.up : CARRY.down,
      // (Up as anything goes that is pushed: quickest just after the push, and slower and slower to the top.)
      carried =
        upward > 0
          ? 1 - (1 - clamp((b_ - s0) / (s1 - s0), 0, 1) ** 1.4) ** 2.2
          : THREE.MathUtils.smootherstep(b_, s0, s1);
    // (The foot that lands about now, and the one she leaves.)
    const lead = (() => {
      const q0 = euclideanModulo(phase, 1);
      return q0 < 0.25 || q0 >= 0.75 ? 0 : 1;
    })();
    if (moves > 0.001) {
      const to_ = steps[lead] ? steps[lead]!.to.at.y : planted[lead]!.at.y,
        from_ = steps[1 - lead] ? steps[1 - lead]!.from.at.y : planted[1 - lead]!.at.y;
      mixed.hips.y = lerp(
        mixed.hips.y,
        lerp(from_, to_, carried) - at.y + 0.802 + (upward > 0 ? BOUNCE(beat) : LAND(beat)) + dip,
        moves,
      );
    }
    // Never higher than both legs can reach.
    const free = mixed.hips.y;
    sinks = steps.some((one) => one?.climb)
      ? Math.min(1, sinks + dt * 8)
      : Math.max(steep, sinks - dt * 2);
    const stairs = sinks;
    own.forEach((f, i) => {
      // (Where her ankle really is, once the foot is tipped onto its heel or its ball.)
      const off = f.free || !f.tip ? vec(0, 0, 0) : tipped(f.tip, f.yaw),
        x = f.at.x + off.x - (i ? -0.1 : 0.1),
        z = f.at.z + off.z - mixed.hips.z,
        long_ = (THIGH + SHIN) * lerp(lerp(0.9992, 0.996, much), 0.992, stairs),
        up = Math.sqrt(Math.max(0.05, long_ ** 2 - x * x - z * z));
      mixed.hips.y = lerp(
        mixed.hips.y,
        soft(mixed.hips.y, f.at.y + off.y + ANKLE + up, lerp(0.002, 0.009, much)),
        // She sinks towards a lower step while the foot is on its way there.
        lerp(
          steps[i]
            ? Math.max(
                1 - smoothstep(steps[i]!.u, 0, lerp(0.3, 0.6, steep)),
                smoothstep(steps[i]!.u, 0.25, 1),
              )
            : 1,
          i === lead ? smoothstep(carried, 0.55, 1) : 1 - smoothstep(carried, 0, 0.35),
          moves,
        ),
      );
    });
    // On stairs a leg lets go of her, and takes her weight, softly.
    const need = free - mixed.hips.y;
    sunk = lerp(
      need,
      moves > 0.5
        ? sunk + (need - sunk) * (1 - Math.exp(-dt * 30))
        : clamp(need, sunk - dt * 0.7, sunk + dt * 0.8),
      sinks,
    );
    mixed.hips.y = free - sunk;
    return mixed;
  };
  return {
    root,
    get doing() {
      return doing;
    },
    get speed() {
      return speed;
    },
    /** Whether she has finished sitting or lying down, or getting up again. */
    get settled() {
      return doing === 'stand' ? along <= 0 : along >= lasts(doing);
    },
    place(x: number, y: number, z: number, way: number) {
      at.set(x, y, z);
      yaw = way;
      floor = null;
      doing = was = 'stand';
      along = speed = push = lean = leaning = spin = 0;
      dip = dipping = give = sunk = carry = sinks = drift = 0;
      loose_.rest();
      for (const one of loose) {
        one.at = null;
        one.by.set(0, 0, 0, 0);
      }
      planted.fill(null);
      steps.fill(null);
      tips.fill(0);
    },
    /** She stands with her back to it. */
    sit(on: Seat) {
      seat = on;
      doing = 'sit';
      was = 'sit';
      along = 0;
      remember();
    },
    /** Whether she is on a ladder or in the window above it, and which way she faced before it. */
    get high() {
      return was === 'climb' && 'rungs' in ladder && (doing === 'climb' || along > 0);
    },
    get faced() {
      return foot.yaw;
    },
    /** Which side of the window she looks at from the other: 1 when she leans on her left. */
    get turned() {
      return this.niche && 'rungs' in ladder ? ladder.side : 0;
    },
    /** Whether she has sat down in the window. */
    get niche() {
      return this.high && 'rungs' in ladder && along > climbs(ladder) - 1.6;
    },
    /** She stands before a ladder, or behind the edge of the gallery, and looks at it. */
    climb(on: Ladder | Brink) {
      ladder = on;
      foot.at.copy(at);
      foot.yaw = yaw;
      doing = was = 'climb';
      along = 0;
      remember();
    },
    lie() {
      doing = was = 'lie';
      along = 0;
      remember();
    },
    up() {
      if (doing === 'stand') return;
      doing = 'stand';
      const all = lasts(was),
        top = 'rungs' in ladder ? UP_ + BEAT * ladder.rungs : 0;
      up_ =
        was === 'lie'
          ? way(1, 1.72, [0, LIE], [0.42, LIE], [1.2, 2.5], [1.62, 2.2], [2.45, 0.85], [3.05, 0])
          : was === 'sit'
            ? way(0.5, 0.5, [0, SIT], [0.38, SIT], [0.9, 1.35], [1.75, 0])
            : top
              ? way(
                  0.8,
                  1.6,
                  [0, all],
                  [0.42, all],
                  [1.1, top + 2.75],
                  [1.5, top + 2.6],
                  [2.35, top + 1.6],
                  [3.5, top + 0.2],
                  [3.7, top],
                  [3.7 + top * 0.86, 0],
                )
              : way(
                  0.5,
                  0.5,
                  [0, PERCH],
                  [0.38, PERCH],
                  [0.95, DOWN_ON + 1.3],
                  [1.75, DOWN_ON],
                  [3.75, 0],
                );
      // Called back half-way she turns round where she is.
      risen = 0;
      while (along < all && risen < up_.long && up_.at(risen) > along) risen += 1 / 60;
    },
    /** `pace` in metres a second, `way` the direction she is to walk in. */
    run(dt: number, ground: Ground, pace = 0, way = yaw) {
      clock += dt;
      wanted = pace > 0 || Math.abs(Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw))) > 0.12;
      blink?.(dt);
      if (doing !== 'stand') along = Math.min(along + dt, lasts(doing));
      else if (along > 0) {
        risen += dt;
        along = risen >= up_.long ? 0 : Math.max(1e-4, up_.at(risen));
        if (!along) {
          // She lands on her feet and gives in her knees a little, before she stands.
          if (was !== 'climb') dipping -= 0.2;
          remember();
          planted.fill(null);
          steps.fill(null);
        }
      }
      const busy = along > 0 || doing !== 'stand';
      if (!busy) {
        const by = Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw)),
          // As fast as feet can follow, and gently in and out of it.
          most = pace > 1.6 || speed > 1.6 ? 2.9 : 3.6;
        spin += (clamp(by * 6, -most, most) - spin) * (1 - Math.exp(-dt * 13));
        yaw += spin * dt;
        bank +=
          (clamp(spin / 3, -1, 1) * smoothstep(speed, 0.2, 1) - bank) * (1 - Math.exp(-dt * 6));
        // On stairs she takes it slower.
        const steep = Math.max(smoothstep(Math.abs(slope), 0.08, 0.2), sinks * 0.9);
        const goal =
            pace *
            // An easy beat, the same on deep steps and on short ones.
            lerp(1, clamp((1.55 * tread) / Math.max(pace, 0.3), 0.36, 0.66), steep) *
            // Round first, then on: never sideways.
            clamp(Math.cos(by) * 1.25 - 0.2, 0, 1),
          before_ = speed;
        // Slowly at first, then quicker, and slowly again: never at full speed at once.
        push += ((goal - speed) * (pace ? 5 : 9) - push) * (1 - Math.exp(-dt * 11));
        speed = Math.max(0, speed + push * dt);
        leaning += ((speed - before_) / Math.max(dt, 1e-3) - leaning) * (1 - Math.exp(-dt * 8));
        if (!pace && speed < 0.05) speed = push = 0;
        at.x += Math.sin(yaw) * speed * dt;
        at.z += Math.cos(yaw) * speed * dt;
        const [s, c] = [Math.sin(yaw), Math.cos(yaw)],
          // Over one whole step of the stairs the way up is an even slope.
          wide = lerp(0.03, lerp(0.29, tread / 2, steep), smoothstep(speed, 0, 0.4)),
          // (A little ahead: her feet stand before the middle of a step, and the floor under her comes late.)
          ahead_ = 0.32 * tread * steep * smoothstep(speed, 0.1, 0.5),
          high = Array.from({ length: 25 }, (_, k) => {
            const d = (k / 12 - 1) * wide + ahead_;
            return ground(at.x + s * d, at.z + c * d);
          }),
          mean = high.reduce((n, y) => n + y, 0) / 25,
          rise =
            (high.slice(17).reduce((n, y) => n + y, 0) -
              high.slice(0, 8).reduce((n, y) => n + y, 0)) /
            8 /
            (wide * 1.42);
        slope += ((speed > 0.05 ? rise : 0) - slope) * (1 - Math.exp(-dt * 7));
        if (Math.abs(slope) > 0.1 && speed > 0.05) {
          const [a, b] = ledge((d) => ground(at.x + s * d, at.z + c * d), 0);
          if (b - a < 0.62) tread += (clamp(b - a, 0.25, 0.48) - tread) * (1 - Math.exp(-dt * 6));
        }
        floor = floor === null ? mean : floor + (mean - floor) * (1 - Math.exp(-dt * 14));
        at.y = floor;
      } else speed = push = leaning = spin = 0;
      lean += (leaning - lean) * (1 - Math.exp(-dt * 10));
      {
        const h = Math.min(dt, 0.05) / 2;
        for (let k = 0; k < 2; k++) {
          dipping += (-dip * 190 - dipping * 13) * h;
          dip += dipping * h;
        }
      }
      give = steadied = 0;
      let perch: Seat | null = null;
      if (busy && was === 'climb') {
        const now =
          'rungs' in ladder ? climbing(along, clock, ladder) : perching(along, clock, ladder);
        body.set(doing === 'stand' ? heave(now.pose, risen, up_) : now.pose);
        yaw = foot.yaw + now.face;
        at.copy(now.at.applyAxisAngle(vec(0, 1, 0), foot.yaw)).add(foot.at);
        perch = now.sits;
      } else {
        const pose = !busy
          ? walking(dt, ground)
          : was === 'sit'
            ? sitting(along, clock, seat)
            : lying(along, clock);
        body.set(busy && doing === 'stand' ? heave(pose, risen, up_) : pose);
      }
      if (blend < 1) {
        blend = Math.min(1, blend + dt / 0.45);
        const s = blend * blend * blend * (blend * (blend * 6 - 15) + 10);
        body.bones.forEach((b, i) => b.quaternion.copy(old[i].clone().slerp(b.quaternion, s)));
        body.hips.position.copy(oldHips.clone().lerp(body.hips.position, s));
      }
      trail(dt);
      if (steadied) body.steady(look, steadied);
      root.rotation.y = yaw;
      // Pressed together she is a little wider, stretched a little slimmer: there is as much of her.
      const thin = 1 / Math.sqrt(1 + give);
      scene.scale.set(size.x * thin, size.y * (1 + give), size.z * thin);
      const world = (p: THREE.Vector3) => p.applyAxisAngle(vec(0, 1, 0), yaw).add(at);
      loose_.sits(perch ?? (was === 'sit' && busy ? seat : null), size);
      loose_.leans(was === 'lie' && busy ? smoothstep(along, 0.6, 1.2) : 0, size);
      loose_.run(dt, world(body.head()), world(body.hips.position.clone()), yaw, spin);
    },
  };
}
