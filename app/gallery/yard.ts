import * as THREE from 'three';
import { noise } from './building';

// What lies outside the round door at night: an old brick wall, a floor of poured concrete, and a few
// fireflies.

const chance = (n: number) => {
  const v = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Fired clay: mottled, pitted and rough. Its colour is left to each brick. */
export function clayMaps(size: number) {
  return (baked ??= bake(size));
}
let baked: ReturnType<typeof bake> | undefined;
function bake(size: number) {
  const make = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      return [c, c.getContext('2d')!] as const;
    },
    [tone, t] = make(),
    [bump, b] = make(),
    color = t.createImageData(size, size),
    normal = b.createImageData(size, size),
    height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        big = noise(u * 5, v * 7, 7, 61, 5),
        mid = noise(u * 17, v * 23, 23, 62, 17),
        grit = noise(u * 110, v * 110, 110, 63),
        pit = THREE.MathUtils.smoothstep(noise(u * 38, v * 46, 46, 64, 38), 0.76, 0.9),
        i = y * size + x,
        f = 0.6 + big * 0.24 + mid * 0.2 + grit * 0.14 - pit * 0.34;
      height[i] = big * 0.5 + mid * 0.55 + grit * 0.28 - pit * 0.9;
      // Green tells the shader where old lime clings to the brick.
      color.data.set([f * 215, f * 215, f * 215, 255], i * 4);
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = height[y * size + ((x + 1) % size)] - height[y * size + ((x + size - 1) % size)],
        dy = height[((y + size - 1) % size) * size + x] - height[((y + 1) % size) * size + x],
        s = 1 / Math.hypot(dx * 2.2, dy * 2.2, 1);
      normal.data.set(
        [128 - dx * 2.2 * s * 127, 128 - dy * 2.2 * s * 127, 128 + s * 127, 255],
        (y * size + x) * 4,
      );
    }
  t.putImageData(color, 0, 0);
  b.putImageData(normal, 0, 0);
  const map = new THREE.CanvasTexture(tone),
    normalMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const one of [map, normalMap]) {
    one.wrapS = one.wrapT = THREE.RepeatWrapping;
    one.anisotropy = 8;
  }
  return { map, normalMap };
}

const COLORS = [
    0xb0553f, 0xa34a38, 0xc06a52, 0x96432f, 0xb96350, 0xc98a76, 0x8a5344, 0x5f5350, 0x74605a,
  ],
  ODDS = [0.2, 0.38, 0.54, 0.66, 0.76, 0.83, 0.9, 0.95, 1],
  shade = new THREE.Color(),
  WARM = new THREE.Color(0xc9a08a);
/** The colour of the `n`th brick. */
export function clayTone(n: number) {
  const pick = chance(n);
  return shade
    .set(COLORS[ODDS.findIndex((o) => pick <= o)])
    .lerp(WARM, 0.16)
    .multiplyScalar(1.9 + chance(n + 1) * 0.7);
}
export function clayCoat(maps: ReturnType<typeof clayMaps>) {
  const one = new THREE.MeshStandardMaterial({
    ...maps,
    roughness: 0.94,
    normalScale: new THREE.Vector2(1.1, 1.1),
  });
  one.onBeforeCompile = (shader) => {
    // Every brick shows another piece of the clay, and some keep a bloom of old lime.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
          #ifdef USE_INSTANCING
            vec2 other = fract(instanceMatrix[3].xy * vec2(3.71, 7.93));
            vMapUv += other; vNormalMapUv += other;
          #endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
          float lime = texture2D(map, vMapUv * .43 + .31).g * .6 + texture2D(map, vMapUv * 1.7).g * .4;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.05, .82, .68), smoothstep(.5, .74, lime) * .5);`,
    );
  };
  return one;
}

const LONG = 0.3,
  HIGH = 0.092,
  DEEP = 0.1,
  JOINT = 0.017,
  // How many metres of brick one repeat of the clay covers.
  CLAY = 0.62;

/** One brick with worn edges and knocked-off corners, no two shapes alike. */
function brick(seed: number, light: boolean) {
  const nx = light ? 5 : 9,
    ny = light ? 3 : 4,
    nz = 3,
    g = new THREE.BoxGeometry(1, 1, 1, nx, ny, nz),
    p = g.attributes.position,
    normal = g.attributes.normal,
    uv = g.attributes.uv,
    half = [LONG / 2, HIGH / 2, DEEP / 2],
    steps = [nx, ny, nz],
    r = 0.011;
  for (let i = 0; i < p.count; i++) {
    const out = [0, 0, 0],
      at = [p.getX(i), p.getY(i), p.getZ(i)].map((v, axis) => {
        // The outermost cells are the rounded edge, the others share what is left.
        const cell = Math.round((v + 0.5) * steps[axis]),
          flat = half[axis] - r;
        if (cell === 0 || cell === steps[axis]) {
          out[axis] = cell ? 1 : -1;
          return cell ? flat : -flat;
        }
        return -flat + ((cell - 1) / Math.max(1, steps[axis] - 2)) * flat * 2;
      }),
      length = Math.hypot(...out) || 1,
      [x, y, z] = at,
      // Edges are chipped deeper than faces.
      worn =
        Math.max(0, Math.sin(x * 41 + seed * 5) * Math.sin(y * 57 + z * 33 + seed * 3) - 0.1) *
        (length > 1.1 ? 0.013 : 0.002),
      wave = 0.0022 * Math.sin(x * 27 + seed * 7) * Math.cos(y * 35 + seed),
      push = r - worn + wave;
    p.setXYZ(
      i,
      x + (out[0] / length) * push,
      y + (out[1] / length) * push,
      z + (out[2] / length) * push,
    );
    const face = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    if (Math.abs(face[2]) > 0.5) uv.setXY(i, x / CLAY, y / CLAY);
    else if (Math.abs(face[1]) > 0.5) uv.setXY(i, x / CLAY, z / CLAY);
    else uv.setXY(i, z / CLAY, y / CLAY);
    normal.setXYZ(i, out[0] / length, out[1] / length, out[2] / length);
  }
  return g;
}

/**
 * An old brick wall on either side of the round frame, as high as the middle of the door. Its foot
 * stands forward under a sloping course, piers break its length, and no brick sits quite straight.
 */
function bricks(
  frame: { y: number; r: number },
  front: number,
  rough: THREE.Texture,
  light: boolean,
) {
  const group = new THREE.Group(),
    row = HIGH + JOINT,
    base = -0.07,
    rows = 18,
    footRows = 8,
    reach = 11,
    top = base + rows * row,
    foot = base + footRows * row,
    // Where the face of the plain wall is, and how far foot and piers stand out from it.
    face = front + 0.53,
    step = 0.15,
    pier = { at: [3.75, 7.6], half: 0.466, out: 0.2 },
    maps = clayMaps(light ? 256 : 512),
    clay = () => clayCoat(maps),
    // The opening in the wall, and the bricks set on edge around it.
    // A touch narrower than the frame, which disappears behind it.
    hole = frame.r - 0.1,
    rim = 0.2,
    round = hole + rim + JOINT,
    mortar = new THREE.MeshStandardMaterial({
      color: 0xe6d2b4,
      roughness: 1,
      normalMap: rough,
      normalScale: new THREE.Vector2(0.7, 0.7),
    }),
    edge = (y: number, r: number) => Math.sqrt(Math.max(0, r * r - (y - frame.y) ** 2));

  /** A flat piece whose inner end follows the frame. */
  const cut = (side: number, y0: number, y1: number, r: number, end: number, depth: number) => {
    const s = new THREE.Shape(),
      steps = Math.max(5, Math.round((y1 - y0) / 0.03));
    for (let i = 0; i <= steps; i++) {
      const y = y0 + ((y1 - y0) * i) / steps;
      if (i) s.lineTo(edge(y, r) * side, y);
      else s.moveTo(edge(y, r) * side, y);
    }
    s.lineTo(end * side, y1)
      .lineTo(end * side, y0)
      .closePath();
    return new THREE.ExtrudeGeometry(s, {
      depth: depth - 0.009,
      bevelThickness: 0.009,
      bevelSize: 0.008,
      bevelOffset: -0.008,
      bevelSegments: 2,
    });
  };

  // Bricks that stand out throw a shadow; those in the flat of the wall need none.
  const kinds = 3,
    lists = Array.from({ length: kinds * 2 }, () => [] as THREE.Matrix4[]),
    turn = new THREE.Quaternion(),
    tilt = new THREE.Euler();
  let laid = 0;
  const lay = (
    x: number,
    y: number,
    z: number,
    size: [number, number, number],
    proud: boolean,
    lean = [0, 0, 0],
    loose = 1,
  ) => {
    const n = ++laid * 3.3,
      off = (k: number, by: number) => (chance(n + k) - 0.5) * by * loose;
    turn.setFromEuler(
      tilt.set(lean[0] + off(1, 0.05), lean[1] + off(2, 0.05), lean[2] + off(3, 0.034)),
    );
    lists[Math.floor(chance(n + 4) * kinds) + (proud ? kinds : 0)].push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x + off(5, 0.008), y + off(6, 0.009), z + off(7, 0.02)),
        turn,
        new THREE.Vector3(
          (size[0] / LONG) * (1 + off(8, 0.045)),
          (size[1] / HIGH) * (1 + off(9, 0.09)),
          size[2] / DEEP,
        ),
      ),
    );
  };
  const slab = (x0: number, x1: number, y0: number, y1: number, z: number, depth: number) => {
    const w = Math.abs(x1 - x0),
      g = new THREE.BoxGeometry(w, y1 - y0, depth),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * (y1 - y0));
    const one = new THREE.Mesh(g, mortar);
    one.position.set((x0 + x1) / 2, (y0 + y1) / 2, z - depth / 2);
    one.receiveShadow = true;
    group.add(one);
    return one;
  };

  const ends = COLORS.slice(0, 6).map((_, i) => {
    const one = clay();
    one.color.copy(clayTone(i * 13 + 2));
    return one;
  });
  for (const side of [-1, 1]) {
    for (const [y1, z, r] of [
      [top, face - 0.024, round - 0.02],
      [foot, face + step - 0.024, round - 0.02],
    ]) {
      const bed = new THREE.Mesh(cut(side, base, y1, r, reach, 0.24), mortar);
      bed.position.z = z - 0.24;
      bed.receiveShadow = true;
      group.add(bed);
    }
    for (let k = 0; k < rows; k++) {
      const low = k < footRows,
        out = low ? step : 0,
        r = round,
        y0 = base + k * row,
        y1 = y0 + HIGH,
        start = Math.max(edge(y0, r), edge(y1, r));
      let x = (k % 2) * 0.5 * (LONG + JOINT) + (chance(k + side * 9) - 0.5) * 0.03;
      while (x < start + 0.07) x += LONG + JOINT;
      const g = cut(side, y0, y1, r, x - JOINT, DEEP),
        uv = g.attributes.uv,
        shift = chance(k * 5 + side);
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, uv.getX(i) / CLAY + shift, uv.getY(i) / CLAY + shift * 3);
      const first = new THREE.Mesh(g, ends[Math.floor(chance(k * 3.7 + side * 2) * ends.length)]);
      first.position.z = face + out - DEEP + (chance(k + 77) - 0.5) * 0.012;
      first.receiveShadow = true;
      group.add(first);
      for (; x < reach; x += LONG + JOINT) {
        const mid = x + LONG / 2;
        if (pier.at.some((at) => Math.abs(mid - at) < pier.half - LONG / 2)) continue;
        // Here and there one was laid too far forward, or has sunk in.
        const odd = chance(k * 31 + x * 17 + side),
          slip = odd > 0.95 ? 0.026 : odd < 0.05 ? -0.006 : 0;
        lay(
          side * mid,
          (y0 + y1) / 2 + 0.005 * Math.sin(x * 1.3 + side),
          face + out - DEEP / 2 + slip,
          [LONG, HIGH, DEEP],
          slip > 0,
        );
      }
    }
    // The sloping course on the foot, and the last one on top of the wall.
    const wide = 0.142;
    const slope = slab(
      side * (edge(foot + 0.05, round) + 0.03),
      side * reach,
      foot,
      foot + 0.06,
      face + step,
      0.21,
    );
    slope.position.set(slope.position.x, foot + step / 2 - 0.04, face + step / 2 - 0.012);
    slope.rotation.x = Math.PI / 4;
    for (let x = edge(foot + 0.05, round) + 0.02; x < reach; x += wide + JOINT)
      if (!pier.at.some((at) => Math.abs(x + wide / 2 - at) < pier.half))
        lay(
          side * (x + wide / 2),
          foot + step / 2 - 0.022,
          face + step / 2,
          [wide, 0.07, 0.225],
          true,
          [Math.PI / 4, 0, 0],
          0.8,
        );
    for (let x = edge(top, round) + 0.02; x < reach; x += wide + JOINT)
      for (const z of [face - 0.09, face - 0.38])
        lay(
          side * (x + wide / 2),
          top + HIGH / 2 - 0.004,
          z,
          [wide, HIGH, 0.28],
          true,
          [0.05, 0, 0],
          1.3,
        );

    // A course of bricks on edge lines the round opening, from the floor to the top of the wall. It
    // is as deep as the wall is thick, so the door lies well behind it.
    const low = Math.asin((0 - frame.y) / (hole + rim / 2)),
      high = Math.asin((top + HIGH - 0.03 - frame.y) / (hole + rim / 2)),
      many = Math.round(((high - low) * hole) / (HIGH + JOINT)),
      bow = new THREE.Shape();
    bow.absarc(0, 0, hole + rim - 0.01, low, high, false);
    bow.absarc(0, 0, hole + 0.014, high, low, true);
    const back = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bow, { depth: 0.6, bevelEnabled: false, curveSegments: 48 }),
      mortar,
    );
    back.position.set(0, frame.y, face + step + 0.016 - 0.6);
    if (side < 0) back.rotation.set(0, Math.PI, 0);
    if (side < 0) back.position.z += 0.6;
    back.receiveShadow = true;
    group.add(back);
    for (let i = 0; i < many; i++) {
      const a = low + ((i + 0.5) / many) * (high - low),
        d = hole + rim / 2;
      // Two bricks behind each other make up the depth.
      for (const [z, deep] of [
        [face + step + 0.04 - 0.15, 0.3],
        [face + step + 0.04 - 0.46, 0.3],
      ])
        lay(
          side * Math.cos(a) * d,
          frame.y + Math.sin(a) * d,
          z,
          [rim, ((high - low) * hole) / many - JOINT * 0.8, deep],
          true,
          [0, 0, side * a],
          0.6,
        );
    }
    for (const at of pier.at) {
      const post = (half: number, out: number, from: number, to: number) => {
        slab(
          side * at - half + 0.014,
          side * at + half - 0.014,
          base,
          base + to * row,
          face + out - 0.028,
          0.3,
        );
        const s = half / 0.466;
        for (let k = from; k < to; k++) {
          const y = base + k * row + HIGH / 2,
            sizes = k % 2 ? [0.142, 0.3, 0.3, 0.142] : [0.3, 0.3, 0.3],
            gap = (half * 2 - sizes.reduce((a, b) => a + b, 0) * s) / (sizes.length - 1);
          let x = side * at - half;
          for (const w of sizes) {
            lay(x + (w * s) / 2, y, face + out - 0.15, [w * s, HIGH, 0.3], true, [0, 0, 0], 0.7);
            x += w * s + gap;
          }
        }
      };
      post(pier.half + step * 0.9, pier.out + step, 0, footRows);
      post(pier.half, pier.out, footRows, rows);
      // Its own sloping course runs round three sides.
      const count = 7,
        w = (pier.half * 2 + step * 1.8) / count;
      for (let i = 0; i < count; i++) {
        const x = side * at - pier.half - step * 0.9 + w * (i + 0.5);
        lay(
          x,
          foot + step / 2 - 0.022,
          face + pier.out + step / 2,
          [w - JOINT, 0.07, 0.225],
          true,
          [Math.PI / 4, 0, 0],
          0.8,
        );
        lay(x, top + HIGH / 2, face + pier.out - 0.09, [w - JOINT, HIGH, 0.26], true);
      }
      for (const end of [-1, 1])
        lay(
          side * at + end * (pier.half + step * 0.45),
          foot + step / 2 - 0.024,
          face + pier.out / 2 + 0.02,
          [0.19, 0.07, 0.15],
          true,
          [0, 0, (-end * Math.PI) / 4],
          0.8,
        );
    }
  }
  const one = clay();
  lists.forEach((list, i) => {
    const some = new THREE.InstancedMesh(brick(i * 2.3 + 1, light), one, list.length);
    list.forEach((at, k) => {
      some.setMatrixAt(k, at);
      some.setColorAt(k, clayTone(k * 3.7 + i * 101));
    });
    some.castShadow = i >= kinds;
    some.receiveShadow = true;
    group.add(some);
  });
  return group;
}

/** Fireflies: each flies towards a spot of its own choosing, changes its mind, and glows in turns. */
function fireflies(count: number, front: number, glow: THREE.Texture) {
  const at = new Float32Array(count * 3),
    color = new Float32Array(count * 3),
    spot = () =>
      new THREE.Vector3(
        (Math.random() - 0.5) * 13,
        0.25 + Math.random() ** 1.4 * 3,
        front + 1.4 + Math.random() * 5.2,
      ),
    flies = Array.from({ length: count }, () => ({
      p: spot(),
      v: new THREE.Vector3(),
      goal: spot(),
      rest: Math.random() * 4,
      beat: 0.5 + Math.random() * 0.8,
      phase: Math.random() * 9,
    })),
    g = new THREE.BufferGeometry(),
    pull = new THREE.Vector3();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const points = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      size: 0.13,
      map: glow,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  const move = (dt: number, time: number) => {
    flies.forEach((f, i) => {
      f.rest -= dt;
      if (f.rest < 0 || f.p.distanceTo(f.goal) < 0.3) {
        f.goal.copy(spot());
        f.rest = 1.5 + Math.random() * 4;
      }
      pull.copy(f.goal).sub(f.p).normalize().multiplyScalar(0.55);
      pull.x += (Math.random() - 0.5) * 5;
      pull.y += (Math.random() - 0.5) * 5;
      pull.z += (Math.random() - 0.5) * 3;
      f.v.addScaledVector(pull, dt).multiplyScalar(1 - Math.min(1, dt * 0.9));
      f.p.addScaledVector(f.v, dt);
      f.p.toArray(at, i * 3);
      // A slow glow, dark for more than half of the time.
      const lit = Math.max(0, Math.sin(time * f.beat + f.phase)) ** 2.4 * 0.7;
      color.set([lit * 0.72, lit, lit * 0.1], i * 3);
    });
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  };
  move(0, 0);
  return { points, move };
}

// One poured slab is this many metres square; the picture of it repeats with every slab.
const SLAB = 3.2;

/** Poured concrete: cloudy, trowelled by hand, with a few pores, a hairline crack and cut joints. */
function concreteMaps(size: number) {
  const make = () => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      return [c, c.getContext('2d')!] as const;
    },
    [tone, t] = make(),
    [bump, b] = make(),
    color = t.createImageData(size, size),
    normal = b.createImageData(size, size),
    height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        cloud = noise(u * 3, v * 3, 3, 81) * 0.6 + noise(u * 8, v * 8, 8, 82) * 0.4,
        // Long sweeps of the trowel.
        bend = noise(u * 4, v * 4, 4, 83),
        sweep = noise(u * 6 + bend * 1.5, v * 40 + bend * 6, 40, 84, 6),
        grit = noise(u * 150, v * 150, 150, 85),
        pore = THREE.MathUtils.smoothstep(noise(u * 70, v * 70, 70, 86), 0.86, 0.95),
        // A crack wanders where two slow waves meet.
        path = Math.abs(v - 0.3 - 0.16 * noise(u * 5, 2, 5, 87) - 0.03 * noise(u * 31, 5, 31, 88)),
        crack = path < 0.0016 && u > 0.12 && u < 0.62 ? 1 : 0,
        // Distance to the joint between two slabs, in metres.
        side = Math.min(u, 1 - u, v, 1 - v) * SLAB,
        joint = 1 - THREE.MathUtils.smoothstep(side, 0.007, 0.016),
        grime = Math.exp(-side * 9) * 0.12,
        i = y * size + x,
        f =
          (0.66 + cloud * 0.3 + sweep * 0.09 + grit * 0.07 - grime - pore * 0.2 - crack * 0.3) *
          (1 - joint * 0.72);
      height[i] = cloud * 0.5 + sweep * 0.22 + grit * 0.12 - pore * 0.4 - crack * 0.5 - joint * 1.6;
      color.data.set([f * 178, f * 174, f * 166, 255], i * 4);
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = height[y * size + ((x + 1) % size)] - height[y * size + ((x + size - 1) % size)],
        dy = height[((y + size - 1) % size) * size + x] - height[((y + 1) % size) * size + x],
        s = 1 / Math.hypot(dx * 1.6, dy * 1.6, 1);
      normal.data.set(
        [128 - dx * 1.6 * s * 127, 128 - dy * 1.6 * s * 127, 128 + s * 127, 255],
        (y * size + x) * 4,
      );
    }
  t.putImageData(color, 0, 0);
  b.putImageData(normal, 0, 0);
  const map = new THREE.CanvasTexture(tone),
    normalMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const one of [map, normalMap]) {
    one.wrapS = one.wrapT = THREE.RepeatWrapping;
    one.anisotropy = 8;
  }
  return { map, normalMap };
}

export function yard(
  front: number,
  frame: { y: number; r: number },
  glow: THREE.Texture,
  light: boolean,
) {
  const group = new THREE.Group(),
    wide = 44,
    long = 18,
    concrete = concreteMaps(light ? 512 : 1024),
    g = new THREE.PlaneGeometry(wide, long, 88, 36);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.03, long / 2 + front);
  const p = g.attributes.position,
    uv = g.attributes.uv,
    color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      // Old water stains across the slabs, and dirt gathered at the foot of the wall.
      stain = 0.82 + 0.3 * noise(x * 0.45 + 60, z * 0.45 + 60, 97, 91),
      dirt = 1 - 0.45 * Math.min(1, Math.exp((front + 0.75 - z) * 3));
    // The door faces the middle of a slab.
    uv.setXY(i, x / SLAB + 0.5, (z - front - 0.2) / SLAB);
    color.fill(stain * dirt, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const ground = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({
      ...concrete,
      vertexColors: true,
      roughness: 0.88,
      dithering: true,
    }),
  );
  ground.receiveShadow = true;
  const flies = fireflies(light ? 6 : 9, front, glow);
  group.add(ground, flies.points, bricks(frame, front - 0.02, concrete.normalMap, light));
  return { group, fly: flies.move };
}
