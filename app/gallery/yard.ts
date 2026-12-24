import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './building';

// What lies outside the round door at night: an old brick wall, grass with stones in it, and a few
// fireflies.

const chance = (n: number) => {
  const v = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Fired clay: mottled, pitted and rough. Its colour is left to each brick. */
function clayMaps(size: number) {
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
  soil: THREE.Texture,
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
    face = front + 0.07,
    step = 0.12,
    pier = { at: [3.75, 7.6], half: 0.466, out: 0.2 },
    maps = clayMaps(light ? 256 : 512),
    colors = [
      0xb0553f, 0xa34a38, 0xc06a52, 0x96432f, 0xb96350, 0xc98a76, 0x8a5344, 0x5f5350, 0x74605a,
    ],
    odds = [0.2, 0.38, 0.54, 0.66, 0.76, 0.83, 0.9, 0.95, 1],
    shade = new THREE.Color(),
    warm = new THREE.Color(0xc9a08a),
    tone = (n: number) => {
      const pick = chance(n);
      return shade
        .set(colors[odds.findIndex((o) => pick <= o)])
        .lerp(warm, 0.16)
        .multiplyScalar(1.9 + chance(n + 1) * 0.7);
    },
    clay = () => {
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
    },
    mortar = new THREE.MeshStandardMaterial({
      color: 0xe6d2b4,
      roughness: 1,
      normalMap: soil,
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

  const ends = colors.slice(0, 6).map((_, i) => {
    const one = clay();
    one.color.copy(tone(i * 13 + 2));
    return one;
  });
  for (const side of [-1, 1]) {
    for (const [y1, z, r] of [
      [top, face - 0.024, frame.r - 0.06],
      [foot, face + step - 0.024, frame.r + 0.012],
    ]) {
      const bed = new THREE.Mesh(cut(side, base, y1, r, reach, 0.1), mortar);
      bed.position.z = z - 0.1;
      bed.receiveShadow = true;
      group.add(bed);
    }
    for (let k = 0; k < rows; k++) {
      const low = k < footRows,
        out = low ? step : 0,
        r = low ? frame.r + 0.012 : frame.r - 0.06,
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
      side * (edge(foot + 0.05, frame.r) + 0.03),
      side * reach,
      foot,
      foot + 0.06,
      face + step,
      0.17,
    );
    slope.position.set(slope.position.x, foot + 0.018, face + step / 2 - 0.012);
    slope.rotation.x = Math.PI / 4;
    for (let x = edge(foot + 0.05, frame.r) + 0.02; x < reach; x += wide + JOINT)
      if (!pier.at.some((at) => Math.abs(x + wide / 2 - at) < pier.half))
        lay(
          side * (x + wide / 2),
          foot + 0.036,
          face + step / 2,
          [wide, 0.07, 0.185],
          true,
          [Math.PI / 4, 0, 0],
          0.8,
        );
    for (let x = edge(top, frame.r) + 0.012; x < reach; x += wide + JOINT)
      lay(
        side * (x + wide / 2),
        top + HIGH / 2 - 0.004,
        face - 0.03,
        [wide, HIGH, 0.16],
        true,
        [0.05, 0, 0],
        1.3,
      );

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
          foot + 0.036,
          face + pier.out + step / 2,
          [w - JOINT, 0.07, 0.185],
          true,
          [Math.PI / 4, 0, 0],
          0.8,
        );
        lay(x, top + HIGH / 2, face + pier.out - 0.09, [w - JOINT, HIGH, 0.26], true);
      }
      for (const end of [-1, 1])
        lay(
          side * at + end * (pier.half + step * 0.45),
          foot + 0.034,
          face + pier.out / 2 + 0.02,
          [0.17, 0.07, 0.15],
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
      some.setColorAt(k, tone(k * 3.7 + i * 101));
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
        front + 0.5 + Math.random() * 5.5,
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

/** How far a spot is from the trodden path to the door: 0 on it, 1 well beside it. */
const beside = (x: number, z: number) =>
  THREE.MathUtils.smoothstep(Math.abs(x - Math.sin(z * 0.55) * 0.35), 0.75, 2.1);
const rise = (x: number, z: number) =>
  0.03 +
  beside(x, z) * (0.07 + 0.05 * Math.sin(x * 1.3 + z * 0.7) + 0.035 * Math.sin(x * 3.1 - z * 2.3)) +
  0.008 * Math.sin(x * 9 + z * 5) * Math.sin(z * 8);

function earthMaps(size: number) {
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
        big = noise(u * 5, v * 5, 5, 31),
        clod = noise(u * 22, v * 22, 22, 32),
        grit = noise(u * 90, v * 90, 90, 33),
        // Pebbles pressed into the soil.
        stone = THREE.MathUtils.smoothstep(noise(u * 44, v * 44, 44, 34), 0.8, 0.9),
        h = big * 0.4 + clod * 0.42 + grit * 0.18,
        i = y * size + x,
        f = 0.35 + h * 0.85;
      height[i] = h + stone * 0.5;
      color.data.set(
        [
          (78 + stone * 62) * f + stone * 12,
          (56 + stone * 70) * f + stone * 12,
          (38 + stone * 74) * f + stone * 12,
          255,
        ],
        i * 4,
      );
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = height[y * size + ((x + 1) % size)] - height[y * size + ((x + size - 1) % size)],
        dy = height[((y + size - 1) % size) * size + x] - height[((y + 1) % size) * size + x],
        s = 1 / Math.hypot(dx * 2.6, dy * 2.6, 1);
      normal.data.set(
        [128 - dx * 2.6 * s * 127, 128 - dy * 2.6 * s * 127, 128 + s * 127, 255],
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

/** One stone: a ball knocked out of shape. */
function stone(seed: number, flat: number) {
  const g = new THREE.IcosahedronGeometry(1, 3),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r =
      1 +
      0.16 * Math.sin(v.x * 2.3 + seed) * Math.cos(v.z * 2.9 - seed * 2) +
      0.09 * Math.sin(v.y * 5.1 + v.x * 3.7 + seed * 3) +
      0.03 * Math.sin(v.x * 13 + v.z * 11 + seed);
    v.multiplyScalar(r);
    // Worn flat on top, like stones people step on.
    p.setXYZ(i, v.x, Math.min(v.y * flat, flat * 0.72 + v.y * flat * 0.1), v.z);
  }
  g.computeVertexNormals();
  return toCreasedNormals(g, 0.9);
}

export function yard(
  front: number,
  frame: { y: number; r: number },
  glow: THREE.Texture,
  light: boolean,
) {
  const group = new THREE.Group(),
    clock = { value: 0 };
  const wide = 44,
    long = 18,
    g = new THREE.PlaneGeometry(wide, long, light ? 110 : 180, light ? 46 : 80);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, long / 2 + front);
  const p = g.attributes.position,
    uv = g.attributes.uv,
    color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      green = beside(x, z) * (0.55 + 0.45 * Math.sin(x * 1.7 + z * 2.1));
    p.setY(i, rise(x, z));
    uv.setXY(i, x / 2.6, z / 2.6);
    color.set([0.5 - green * 0.12, 0.9, 0.4 - green * 0.12], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.computeVertexNormals();
  const soil = earthMaps(light ? 256 : 512);
  const earth = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({
      ...soil,
      vertexColors: true,
      roughness: 1,
      dithering: true,
    }),
  );
  earth.receiveShadow = true;
  group.add(earth);

  const m = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    tilt = new THREE.Euler(),
    shade = new THREE.Color(),
    rock = new THREE.MeshStandardMaterial({
      color: 0x77736c,
      roughness: 0.95,
      normalMap: soil.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
    });
  // Three shapes of stone, each used many times over, never at the same size or angle.
  for (let kind = 0; kind < 3; kind++) {
    const count = 13,
      stones = new THREE.InstancedMesh(stone(kind * 1.9 + 1, 0.62), rock, count);
    for (let i = 0; i < count; i++) {
      const n = kind * 50 + i,
        side = chance(n) < 0.5 ? -1 : 1,
        large = i < 3,
        x = side * (1.75 + chance(n + 7) ** 1.3 * (large ? 5 : 8)),
        z = front + (large ? 0.35 : 0.2) + chance(n + 13) ** 1.5 * (large ? 2.4 : 8),
        s = large ? 0.2 + chance(n + 17) * 0.2 : 0.035 + chance(n + 17) ** 2 * 0.12;
      turn.setFromEuler(tilt.set(chance(n + 3) * 0.4, chance(n + 5) * 6, chance(n + 9) * 0.4));
      m.compose(
        new THREE.Vector3(x, rise(x, z) + s * 0.18, z),
        turn,
        new THREE.Vector3(s * (1 + chance(n + 21) * 0.5), s, s),
      );
      stones.setMatrixAt(i, m);
      stones.setColorAt(i, shade.setScalar(0.62 + chance(n + 23) * 0.5));
    }
    stones.castShadow = stones.receiveShadow = true;
    group.add(stones);
  }
  // Flat stones lead to the door.
  const steps = new THREE.InstancedMesh(stone(4.4, 0.2), rock, 6),
    flags: THREE.Vector2[] = [];
  for (let i = 0; i < 6; i++) {
    const z = front + 0.75 + i * 1.08,
      x = Math.sin(z * 0.55) * 0.35 + (i % 2 ? 0.17 : -0.17);
    flags.push(new THREE.Vector2(x, z));
    turn.setFromEuler(tilt.set(0.02, chance(i + 60) * 6, -0.02));
    m.compose(
      new THREE.Vector3(x, 0.015, z),
      turn,
      new THREE.Vector3(0.5 + chance(i + 70) * 0.12, 0.4, 0.38 + chance(i + 80) * 0.08),
    );
    steps.setMatrixAt(i, m);
    steps.setColorAt(i, shade.setScalar(0.8 + chance(i + 90) * 0.25));
  }
  steps.castShadow = steps.receiveShadow = true;
  group.add(steps);

  // Grass: tufts of long thin blades, each leaning, curling over and ending where it likes.
  const tuft = (seed: number, blades: number, spread: number) => {
    const at: number[] = [],
      index: number[] = [],
      normal: number[] = [],
      joints = 3;
    for (let b = 0; b < blades; b++) {
      const n = seed + b * 5.3,
        a = b * 2.4 + chance(n) * 1.4,
        // Most blades are middling; a few shoot up.
        tall = 0.42 + chance(n + 1) ** 1.7 * 0.62,
        lean = 0.1 + chance(n + 2) * 0.3,
        curl = chance(n + 3) ** 2 * 0.55,
        w = 0.017 + chance(n + 4) * 0.016,
        away = spread * Math.sqrt(chance(n + 5)),
        from = chance(n + 6) * 6.28,
        c = Math.cos(a),
        s = Math.sin(a),
        k = at.length / 3;
      for (let j = 0; j <= joints; j++) {
        const v = j / joints,
          off = lean * v + curl * v ** 2.6,
          up = tall * (v - curl * 0.55 * v ** 3),
          half = w * (1 - v ** 2.2) + 0.0012,
          x = Math.cos(from) * away + c * off,
          z = Math.sin(from) * away + s * off;
        at.push(x - s * half, up, z + c * half, x + s * half, up, z - c * half);
        for (let e = 0; e < 2; e++) normal.push(c * 0.35, 0.9, s * 0.35 + 0.25);
        if (j) {
          const q = k + j * 2;
          index.push(q - 2, q - 1, q, q - 1, q + 1, q);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setIndex(index);
    return g;
  };
  const blade = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  blade.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float clock; varying float vUp;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vUp = position.y;
        vec2 spot = instanceMatrix[3].xz;
        float gust = sin(clock * 1.05 - spot.x * .5) * .6 + sin(clock * 2.3 + spot.x * 1.7 + spot.y * 2.1) * .25 + .25;
        transformed.x += gust * .16 * position.y * position.y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      // Dark between the blades, close to the ground.
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(.2, .22, .16), vec3(1.12, 1.08, .92), smoothstep(0., .6, vUp));',
      );
  };
  // It grows everywhere: tall in drifts and at the foot of the wall, short where people walk.
  const kinds = 3,
    wanted = light ? 4200 : 8200,
    lawn = Array.from(
      { length: kinds },
      () => [] as { at: THREE.Vector3; tall: number; n: number }[],
    );
  for (let i = 0; i < wanted; i++) {
    const n = i * 1.37,
      u = chance(n + 0.2) * 2 - 1,
      x = Math.sign(u) * Math.abs(u) ** (light ? 1.9 : 1.45) * 10,
      z = front + 0.18 + chance(n + 5.1) ** 1.35 * 8,
      drift =
        noise(x * 0.8 + 40, z * 0.8 + 40, 97, 71) * 0.65 +
        noise(x * 2.6 + 90, z * 2.6, 97, 72) * 0.35,
      wild = beside(x, z);
    if (flags.some((f) => Math.hypot((x - f.x) / 1.25, z - f.y) < 0.33)) continue;
    if (chance(n + 9) > 0.75 + drift * 0.4 + wild * 0.3) continue;
    const near = Math.exp((front + 0.2 - z) * 1.5) * Math.min(1, wild * 1.5),
      tall =
        (0.085 + drift * 0.13 + chance(n + 31) ** 3 * 0.1) *
        (0.62 + wild * 0.38) *
        (1 + near * 0.5);
    lawn[i % kinds].push({ at: new THREE.Vector3(x, rise(x, z) - 0.012, z), tall, n });
  }
  lawn.forEach((spots, kind) => {
    const grass = new THREE.InstancedMesh(
      tuft(kind * 71 + 3, light ? 8 : 10, 0.3 + kind * 0.1),
      blade,
      spots.length,
    );
    spots.forEach(({ at, tall, n }, i) => {
      turn.setFromEuler(
        tilt.set((chance(n + 43) - 0.5) * 0.2, chance(n + 41) * 6.28, (chance(n + 47) - 0.5) * 0.2),
      );
      m.compose(at, turn, new THREE.Vector3(0.16 + tall * 0.5, tall * 1.35, 0.16 + tall * 0.5));
      grass.setMatrixAt(i, m);
      // Fresh green, olive, and now and then a dry straw-coloured tuft.
      const dry = chance(n + 51) > 0.955,
        patch = noise(at.x * 0.6 + 20, at.z * 0.6 + 20, 97, 73);
      grass.setColorAt(
        i,
        dry
          ? shade.setHSL(0.13, 0.32, 0.42)
          : shade.setHSL(
              0.225 + patch * 0.06 + chance(n + 53) * 0.03,
              0.42 + chance(n + 55) * 0.14,
              0.33 + chance(n + 57) * 0.13 + patch * 0.06,
            ),
      );
    });
    grass.receiveShadow = true;
    group.add(grass);
  });
  const flies = fireflies(light ? 6 : 9, front, glow);
  group.add(flies.points, bricks(frame, front - 0.02, soil.normalMap, light));
  return { group, clock, fly: flies.move };
}
