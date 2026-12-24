import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './building';

// What lies outside the round door at night: panelling that grows out of its frame in waves,
// and in front of it bare earth, stones and grass.

const chance = (n: number) => {
  const v = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Four wavy boards on either side of the round frame, from the ground to half its height. */
export function wavePanel(frame: { y: number; r: number }, reach: number, wood: THREE.Material) {
  const group = new THREE.Group(),
    boards = 4,
    samples = 150,
    deep = 0.075,
    ease = 0.022;
  /** Height of the line under board `k` (or over the last) at a distance from the door. */
  const line = (k: number, x: number, side: number) => {
    const part = k / boards,
      swell =
        0.2 * Math.sin((x - frame.r) * 1.15 + 0.5) +
        0.075 * Math.sin((x - frame.r) * 2.3 + side * 0.9 + 1);
    // Calm on the ground, and a full wave along the top.
    return part * (frame.y + 0.02) + swell * part ** 1.4 + (k ? 0 : -0.15);
  };
  for (const side of [-1, 1])
    for (let k = 0; k < boards; k++) {
      const at: number[] = [],
        uv: number[] = [],
        index: number[] = [],
        rows = [
          [0, 0],
          [0, 1],
          [ease * 0.35, 2],
          [ease, 3],
          [0.5, 3],
          [1 - ease, 3],
          [1 - ease * 0.35, 2],
          [1, 1],
          [1, 0],
        ],
        out = deep - k * 0.006;
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        rows.forEach(([up, level], j) => {
          let x = frame.r,
            y = 0;
          // The end of every board disappears under the round frame.
          for (let n = 0; n < 4; n++) {
            const low = line(k, x, side) + 0.004,
              high = line(k + 1, x, side) - 0.004;
            y = up === 0.5 ? (low + high) / 2 : up < 0.5 ? low + up : high - (1 - up);
            const lift = Math.min(frame.r - 0.1, Math.abs(y - frame.y)),
              start = Math.sqrt((frame.r - 0.09) ** 2 - lift ** 2 * 0.98);
            x = start + (reach - start) * u ** 1.25;
          }
          at.push(x * side, y, [0, out - ease, out - ease * 0.35, out][level]);
          // The grain runs with the wave.
          uv.push(x + k * 0.9 + side * 0.4, k * 0.37 + j * 0.0001 + (y - line(k, x, side)));
        });
      }
      const n = rows.length;
      for (let i = 0; i < samples; i++)
        for (let j = 0; j < n - 1; j++) {
          const q = i * n + j;
          if (side > 0) index.push(q, q + n, q + 1, q + 1, q + n, q + n + 1);
          else index.push(q, q + 1, q + n, q + 1, q + n + 1, q + n);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      const board = new THREE.Mesh(toCreasedNormals(g, 0.5), wood);
      board.castShadow = board.receiveShadow = true;
      group.add(board);
    }
  return group;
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

export function yard(front: number, light: boolean) {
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
    color.set([1 - green * 0.4, 1 - green * 0.08, 1 - green * 0.45], i * 3);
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
    const count = 20,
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
  const steps = new THREE.InstancedMesh(stone(4.4, 0.2), rock, 6);
  for (let i = 0; i < 6; i++) {
    const z = front + 0.75 + i * 1.08,
      x = Math.sin(z * 0.55) * 0.35 + (i % 2 ? 0.17 : -0.17);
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

  // Grass in tufts: narrow blades that bend outwards and move in the same wind as the bulb.
  const at: number[] = [],
    index: number[] = [],
    normal: number[] = [];
  for (let b = 0; b < 8; b++) {
    const a = b * 2.4 + chance(b) * 0.8,
      tall = 0.62 + chance(b + 4) * 0.38,
      bend = 0.22 + chance(b + 8) * 0.38,
      w = 0.034,
      c = Math.cos(a),
      s = Math.sin(a),
      root = 0.09 * chance(b + 12),
      k = at.length / 3;
    for (let j = 0; j <= 3; j++) {
      const v = j / 3,
        off = root + bend * v * v,
        half = w * (1 - v) + 0.002;
      at.push(c * off - s * half, tall * v * (1 - 0.15 * v), s * off + c * half);
      at.push(c * off + s * half, tall * v * (1 - 0.15 * v), s * off - c * half);
      normal.push(c * 0.3, 1, s * 0.3, c * 0.3, 1, s * 0.3);
      if (j)
        index.push(
          k + j * 2 - 2,
          k + j * 2 - 1,
          k + j * 2,
          k + j * 2 - 1,
          k + j * 2 + 1,
          k + j * 2,
        );
    }
  }
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  tuft.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  tuft.setIndex(index);
  const blade = new THREE.MeshStandardMaterial({
    color: 0x7f9a4e,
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
        '#include <color_fragment>\ndiffuseColor.rgb *= mix(.28, 1.1, smoothstep(0., .6, vUp));',
      );
  };
  const spots: THREE.Vector3[] = [],
    wanted = light ? 1300 : 2600;
  for (let i = 0; spots.length < wanted && i < wanted * 6; i++) {
    const x = (chance(i * 1.3 + 0.2) - 0.5) * 24,
      z = front + 0.16 + chance(i * 2.7 + 5) ** 1.5 * 9,
      // In drifts, with bare earth between them; thickest at the foot of the wall.
      drift =
        0.5 + 0.5 * Math.sin(x * 1.1 + Math.sin(z * 1.4) * 1.6) * Math.cos(z * 0.9 + x * 0.35);
    if (chance(i + 0.5) < beside(x, z) * (drift * 0.75 + 0.7 * Math.exp((front - z) * 1.6)))
      spots.push(new THREE.Vector3(x, rise(x, z) - 0.015, z));
  }
  const grass = new THREE.InstancedMesh(tuft, blade, spots.length);
  spots.forEach((spot, i) => {
    const near = Math.exp((front - spot.z) * 1.1),
      s = (0.11 + chance(i + 31) ** 2 * 0.2) * (1 + near * 0.55);
    turn.setFromEuler(tilt.set(0, chance(i + 41) * 6.28, 0));
    m.compose(spot, turn, new THREE.Vector3(s * 1.15, s, s * 1.15));
    grass.setMatrixAt(i, m);
    grass.setColorAt(
      i,
      shade.setHSL(
        0.2 + chance(i + 51) * 0.07,
        0.3 + chance(i + 53) * 0.2,
        0.5 + chance(i + 57) * 0.25,
      ),
    );
  });
  grass.castShadow = !light;
  grass.receiveShadow = true;
  group.add(grass);
  return { group, clock };
}
