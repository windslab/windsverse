import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';

// Two plants that hang from the ceiling: a spider plant, and a pothos with long trailing vines. Every
// leaf is a bent sheet with its veins drawn on; both share one picture and one material.

export type Kind = 'spider' | 'pothos';
const KINDS: Kind[] = ['spider', 'pothos'];

/** Half the width of a leaf along its length, both 0 to 1. */
const OUTLINE: Record<Kind, (t: number) => number> = {
  spider: (t) => Math.min(1, 0.55 + t * 2) * (1 - t ** 3),
  // A heart: broad at once, and pointed.
  pothos: (t) => Math.min(1, (t + 0.02) * 9) ** 0.5 * (1 - t) ** 0.62 * (1 + 0.35 * t),
};

/** The leaves side by side, each lying along the height of the picture with its tip on top. */
function leaves(size: number) {
  const c = document.createElement('canvas'),
    w = size / KINDS.length,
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
      pothos: ['#3f7a2c', '#a9c860'],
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
      // Splashed with yellow, more so on one half.
      for (let i = 0; i < 260; i++) {
        x.fillStyle = ['#b9cf6a', '#8fb548', '#dbe39a', '#2f6424'][Math.floor(roll() * 4)];
        x.globalAlpha = 0.34;
        x.beginPath();
        x.ellipse(
          w * (0.5 + (roll() - 0.35) * 0.9),
          roll() * h,
          w * (0.01 + roll() * 0.05),
          h * (0.004 + roll() * 0.02),
          (roll() - 0.5) * 1.6,
          0,
          7,
        );
        x.fill();
      }
      x.globalAlpha = 1;
      // Veins that leave the midrib and bend to the tip, a light and a dark side to each.
      const n = 9;
      for (let k = 0; k < n; k++)
        for (const s of [-1, 1])
          for (const [shift, color, alpha, wide] of [
            [0.006, '#04140a', 0.32, 0.012],
            [0, vein, 0.4, 0.014],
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
      uv.push((slot + 0.5 + u * 0.485) / KINDS.length, THREE.MathUtils.clamp(t, 0.004, 0.996));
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

/** A spider plant rooted at the origin. */
export function spiderPlant(seed: number, coarse: boolean) {
  const roll = dice(seed),
    all: THREE.BufferGeometry[] = [],
    n = coarse ? 44 : 78;
  for (let i = 0; i < n; i++) {
    // From the heart of the plant outwards: upright and young, then long and bent over.
    const age = (i + 0.5) / n,
      j = () => 0.82 + roll() * 0.36;
    all.push(
      leaf(
        'spider',
        0,
        (0.24 + age * 0.24) * j(),
        0.0085 * j(),
        1.45 - age * 0.95,
        (1.6 + age * 1.2) * j(),
        coarse ? 6 : 9,
      )
        .translate(0, 0, 0.02 * age)
        .rotateY(i * 2.4 + roll() * 0.5),
    );
  }
  return mergeGeometries(all)!;
}

/** A pothos in a pot with a rim of radius `r`: some leaves on top, and vines of all lengths. */
export function pothos(seed: number, r: number, coarse: boolean) {
  const roll = dice(seed),
    all: THREE.BufferGeometry[] = [],
    heart = (size: number, rise: number, droop: number) =>
      leaf('pothos', 0.035, size, size * 0.44, rise, droop, coarse ? 4 : 6);
  for (let i = 0; i < 20; i++)
    all.push(
      heart(0.075 + roll() * 0.05, 1.1 - (i / 20) * 1, 1 + roll())
        .translate(0, 0, 0.02 + (i / 20) * r * 0.8)
        .rotateY(i * 2.4),
    );
  const vines = coarse ? 8 : 13;
  for (let i = 0; i < vines; i++) {
    const a = (i / vines) * Math.PI * 2 + roll() * 0.4,
      long = 0.16 + roll() ** 1.4 * 0.72,
      out = r + 0.03 + roll() * 0.05,
      path = new THREE.CatmullRomCurve3(
        [
          [r * 0.5, 0.01],
          [r * 1.02, 0.03],
          [out + 0.015, -0.05],
          [out, -long * 0.5],
          [out - 0.02 + roll() * 0.05, -long],
        ].map(
          ([d, y], q) =>
            new THREE.Vector3(
              Math.cos(a) * d + (q > 2 ? (roll() - 0.5) * 0.07 : 0),
              y,
              Math.sin(a) * d + (q > 2 ? (roll() - 0.5) * 0.07 : 0),
            ),
        ),
      ),
      stem = new THREE.TubeGeometry(path, 16, 0.0019, 4),
      uv = stem.attributes.uv;
    // The stem takes the green of the middle of a leaf.
    for (let q = 0; q < uv.count; q++) uv.setXY(q, 0.62, 0.5);
    all.push(stem);
    const n = Math.round(long / 0.046) + 2;
    for (let q = 1; q <= n; q++) {
      const t = q / n,
        at = path.getPointAt(Math.min(1, 0.12 + t * 0.88)),
        size = (0.092 - t * 0.045) * (0.8 + roll() * 0.4);
      all.push(
        heart(size, 0.35 + roll() * 0.4, 1.5 + roll() * 0.8)
          .rotateY(Math.PI / 2 - a + (q % 2 ? 1 : -1) * (0.5 + roll() * 0.7))
          .translate(at.x, at.y, at.z),
      );
    }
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
        {
          vec3 where = modelMatrix[3].xyz;
          float far = length(position.xz);
          transformed.y += sin(air * 1.1 + where.x * 3. + position.x * 9.) * .012 * far;
          transformed.xz += sin(air * vec2(.8, .9) + where.zx * 2. + position.zx * 5.) * .012 * (far - min(0., position.y));
        }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, .9, .45) * .03;`,
    );
  };
  return material;
}
