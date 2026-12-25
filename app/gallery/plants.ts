import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';

// The pot plants of the café: spider plants, peace lilies, aglaonemas and anthuriums. Every leaf is
// a bent sheet with its veins drawn on; all kinds share one picture and one material.

export type Kind = 'spider' | 'lily' | 'aglaonema' | 'anthurium';
const KINDS: Kind[] = ['spider', 'lily', 'aglaonema', 'anthurium'];

/** Half the width of a leaf along its length, both 0 to 1. */
const OUTLINE: Record<Kind, (t: number) => number> = {
  spider: (t) => Math.min(1, 0.55 + t * 2) * (1 - t ** 3),
  lily: (t) => Math.sin(Math.PI * t ** 0.82) ** 0.8 * (1 - 0.25 * t),
  aglaonema: (t) => Math.sin(Math.PI * t ** 0.78) ** 0.75 * (1 - 0.18 * t),
  // A heart: broad at once, and pointed.
  anthurium: (t) => Math.min(1, (t + 0.02) * 9) ** 0.5 * (1 - t) ** 0.62 * (1 + 0.35 * t),
};

/** The four leaves side by side, each lying along the height of the picture with its tip on top. */
function leaves(size: number) {
  const c = document.createElement('canvas'),
    w = size / 4,
    h = size;
  c.width = size;
  c.height = h;
  const x = c.getContext('2d')!,
    roll = dice(77);
  KINDS.forEach((kind, i) => {
    x.save();
    x.beginPath();
    x.rect(i * w, 0, w, h);
    x.clip();
    x.translate(i * w, 0);
    const [base, vein] = {
      spider: ['#4f8a34', '#dfe6b4'],
      lily: ['#2c6a2b', '#5d9a4c'],
      aglaonema: ['#2b5a2c', '#e07a62'],
      anthurium: ['#173f22', '#cfe0bd'],
    }[kind];
    x.fillStyle = base;
    x.fillRect(0, 0, w, h);
    if (kind === 'spider') {
      // Pale along the edges, green in the middle.
      const g = x.createLinearGradient(0, 0, w, 0);
      for (const [at, color] of [
        [0, '#e3e8bd'],
        [0.17, '#dbe3ac'],
        [0.27, '#5b9540'],
        [0.5, '#447a2d'],
        [0.73, '#5b9540'],
        [0.83, '#dbe3ac'],
        [1, '#e3e8bd'],
      ] as [number, string][])
        g.addColorStop(at, color);
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      for (let k = 0; k < 26; k++) {
        x.fillStyle = `rgba(${roll() < 0.5 ? '20,50,15' : '240,250,200'},.09)`;
        x.fillRect(roll() * w, 0, w * 0.012, h);
      }
    } else {
      if (kind === 'aglaonema') {
        // Red between the veins, spreading from the middle, and speckled.
        for (let k = 0; k < 420; k++) {
          const y = roll() * h,
            off = roll() ** 1.4 * 0.44;
          x.fillStyle = ['#c0392f', '#d85a48', '#a82a2a', '#e58a72'][Math.floor(roll() * 4)];
          x.globalAlpha = 0.5 * (1 - off * 1.6);
          x.beginPath();
          x.ellipse(w / 2 + (roll() < 0.5 ? -1 : 1) * off * w, y, w * 0.05, h * 0.006, 0.5, 0, 7);
          x.fill();
        }
        x.globalAlpha = 1;
      }
      // Veins that leave the midrib and bend to the tip, a light and a dark side to each.
      const n = kind === 'anthurium' ? 9 : 17;
      for (let k = 0; k < n; k++)
        for (const s of [-1, 1])
          for (const [shift, color, alpha, wide] of [
            [0.006, '#04140a', 0.32, 0.012],
            [0, vein, kind === 'lily' ? 0.42 : 0.85, kind === 'anthurium' ? 0.026 : 0.011],
          ] as [number, string, number, number][]) {
            const y = h * (1.02 - ((k + 0.4) / n) * 0.98 + shift);
            x.globalAlpha = alpha;
            x.strokeStyle = color;
            x.lineWidth = w * wide;
            x.beginPath();
            x.moveTo(w / 2, y);
            x.quadraticCurveTo(
              w * (0.5 + s * 0.26),
              y - h * 0.035,
              w * (0.5 + s * 0.52),
              y - h * 0.15,
            );
            x.stroke();
          }
      x.globalAlpha = 1;
      const g = x.createLinearGradient(w * 0.46, 0, w * 0.54, 0);
      g.addColorStop(0, 'rgba(0,0,0,.3)');
      g.addColorStop(0.35, vein);
      g.addColorStop(0.65, vein);
      g.addColorStop(1, 'rgba(0,0,0,.3)');
      x.fillStyle = g;
      x.fillRect(w * 0.46, 0, w * 0.08, h);
    }
    x.restore();
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/**
 * A leaf on its stalk, growing from the origin along +z: it sets out at the angle `rise` and has bent
 * down by `droop` at its tip.
 */
function leaf(
  kind: Kind,
  stalk: number,
  long: number,
  wide: number,
  rise: number,
  droop: number,
  steps: number,
) {
  const at: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    slot = KINDS.indexOf(kind),
    across = kind === 'spider' ? 2 : 4,
    fold = kind === 'spider' ? 0.55 : 0.28,
    whole = stalk + long;
  let y = 0,
    z = 0,
    row = 0;
  const line = (s: number, half: number, t: number, a: number) => {
    for (let i = 0; i <= across; i++) {
      const u = (i / across) * 2 - 1,
        // The two halves stand up from the midrib, and the rim waves a little.
        lift =
          Math.abs(u) * half * fold +
          (t > 0 ? Math.sin(t * 13 + u * 2) * half * 0.07 * Math.abs(u) : 0);
      at.push(u * half, y + Math.cos(a) * lift, z - Math.sin(a) * lift);
      uv.push((slot + 0.5 + u * 0.485) / 4, THREE.MathUtils.clamp(t, 0.004, 0.996));
    }
    if (row)
      for (let i = 0; i < across; i++) {
        const p = (row - 1) * (across + 1) + i,
          q = p + across + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    row++;
  };
  const walk = (s: number, by: number) => {
    const a = rise - droop * (s / whole) ** 1.5;
    y += Math.sin(a) * by;
    z += Math.cos(a) * by;
    return a;
  };
  const stem = stalk ? 3 : 0;
  for (let i = 0; i < stem; i++) {
    const a = walk((stalk * i) / stem, i ? stalk / stem : 0);
    line(0, 0.0032, 0.004, a);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      a = walk(stalk + long * t, i ? long / steps : stem ? stalk / stem : 0);
    line(stalk + long * t, Math.max(0.0008, OUTLINE[kind](t) * wide), t, a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A whole plant rooted at the origin. */
export function plant(kind: Kind, seed: number, coarse: boolean) {
  const roll = dice(seed),
    all: THREE.BufferGeometry[] = [],
    n = { spider: coarse ? 44 : 74, lily: 24, aglaonema: 21, anthurium: 13 }[kind],
    steps = kind === 'spider' ? (coarse ? 6 : 9) : coarse ? 5 : 8;
  for (let i = 0; i < n; i++) {
    // From the heart of the plant outwards: upright and young, then long and bent over.
    const age = (i + 0.5) / n,
      turn = i * 2.4 + roll() * 0.5,
      j = () => 0.82 + roll() * 0.36;
    const one = {
      spider: () =>
        leaf(
          'spider',
          0,
          (0.26 + age * 0.22) * j(),
          0.0085 * j(),
          1.45 - age * 0.75,
          (1.7 + age * 0.9) * j(),
          steps,
        ),
      lily: () =>
        leaf(
          'lily',
          (0.17 + age * 0.13) * j(),
          0.27 * j(),
          0.062 * j(),
          1.5 - age * 0.75,
          (0.85 + age * 0.75) * j(),
          steps,
        ),
      aglaonema: () =>
        leaf(
          'aglaonema',
          (0.08 + age * 0.08) * j(),
          0.23 * j(),
          0.056 * j(),
          1.35 - age * 0.95,
          (0.7 + age * 0.55) * j(),
          steps,
        ),
      anthurium: () =>
        leaf(
          'anthurium',
          (0.22 + age * 0.1) * j(),
          0.24 * j(),
          0.108 * j(),
          1.4 - age * 0.6,
          (2 + age * 0.4) * j(),
          steps,
        ),
    }[kind]();
    const out = (kind === 'spider' ? 0.02 : 0.035) * age;
    all.push(one.translate(0, 0, out).rotateY(turn));
  }
  return mergeGeometries(all)!;
}

/** Leaves that let some light through and stir in the air. */
export function foliage(time: { value: number }, coarse: boolean) {
  const material = new THREE.MeshStandardMaterial({
    map: leaves(coarse ? 512 : 1024),
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.air = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float air;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 where = instanceMatrix[3].xyz;
          float far = length(position.xz);
          transformed.y += sin(air * 1.1 + where.x * 3. + position.x * 9.) * .03 * far * far;
          transformed.xz += sin(air * vec2(.8, .9) + where.zx * 2. + position.zx * 5.) * .02 * far;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 1., .55) * .1;`,
    );
  };
  return material;
}
