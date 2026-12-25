import * as THREE from 'three';
import { dice } from './bookcase';

// Grown wood without a seam. Where limbs meet, their shapes flow into each other: trunk, roots,
// stubs and the first stretch of every branch are one skin, drawn around a field of distances.
// Further out a branch goes on as a plain tube of the same thickness.

type V = THREE.Vector3;
/** A limb as a string of points, each with its thickness. */
export type Chain = {
  points: V[];
  radii: number[];
  /** How softly it runs into the others. */
  blend: number;
  /** Sawn off flat here, at a right angle to this direction. */
  cut?: { at: V; along: V };
};

/** One skin around all chains within `low` and `high`; `cell` is how fine it is. */
export function skin(chains: Chain[], low: V, high: V, cell: number) {
  const N = 8,
    nx = Math.ceil((high.x - low.x) / cell / N) * N,
    ny = Math.ceil((high.y - low.y) / cell / N) * N,
    nz = Math.ceil((high.z - low.z) / cell / N) * N,
    sx = nx + 1,
    sy = ny + 1,
    field = new Float32Array(sx * sy * (nz + 1)).fill(1),
    reach = (N * cell * Math.sqrt(3)) / 2;
  type Part = [
    ax: number,
    ay: number,
    az: number,
    dx: number,
    dy: number,
    dz: number,
    square: number,
    from: number,
    to: number,
  ];
  const parts = chains.map((one) =>
    one.points.slice(1).map((b, i): Part => {
      const a = one.points[i],
        dx = b.x - a.x,
        dy = b.y - a.y,
        dz = b.z - a.z;
      const square = dx * dx + dy * dy + dz * dz || 1e-9;
      return [a.x, a.y, a.z, dx, dy, dz, square, one.radii[i], one.radii[i + 1]];
    }),
  );
  const to = (p: Part, x: number, y: number, z: number) => {
    const px = x - p[0],
      py = y - p[1],
      pz = z - p[2],
      t = Math.min(1, Math.max(0, (px * p[3] + py * p[4] + pz * p[5]) / p[6]));
    return Math.hypot(px - p[3] * t, py - p[4] * t, pz - p[5] * t) - (p[7] + (p[8] - p[7]) * t);
  };
  type Near = { list: Part[]; chain: Chain }[];
  const distance = (near: Near, x: number, y: number, z: number) => {
    let all = 1;
    for (const { list, chain } of near) {
      let d = 1;
      for (const p of list) d = Math.min(d, to(p, x, y, z));
      if (chain.cut) {
        const { at, along } = chain.cut;
        d = Math.max(d, (x - at.x) * along.x + (y - at.y) * along.y + (z - at.z) * along.z);
      }
      const h = Math.max(0, chain.blend - Math.abs(all - d)) / chain.blend;
      all = Math.min(all, d) - (h * h * h * chain.blend) / 6;
    }
    return all;
  };
  const blocks: { i: number; j: number; k: number; near: Near }[] = [];
  for (let k = 0; k < nz; k += N)
    for (let j = 0; j < ny; j += N)
      for (let i = 0; i < nx; i += N) {
        const x = low.x + (i + N / 2) * cell,
          y = low.y + (j + N / 2) * cell,
          z = low.z + (k + N / 2) * cell,
          near = chains
            .map((chain, n) => ({
              chain,
              list: parts[n].filter((p) => to(p, x, y, z) < reach + chain.blend),
            }))
            .filter((one) => one.list.length);
        if (!near.length) continue;
        const middle = distance(near, x, y, z),
          filled = middle < -reach - cell;
        for (let c = k; c <= k + N; c++)
          for (let b = j; b <= j + N; b++)
            for (let a = i; a <= i + N; a++)
              field[(c * sy + b) * sx + a] = filled
                ? -1
                : distance(near, low.x + a * cell, low.y + b * cell, low.z + c * cell);
        if (!filled) blocks.push({ i, j, k, near });
      }
  // One point in every cell the surface passes through, joined to its neighbours.
  const point = new Int32Array(field.length).fill(-1),
    at: number[] = [],
    normal: number[] = [],
    index: number[] = [],
    corner = [0, 1, sx, sx + 1, sx * sy, sx * sy + 1, sx * sy + sx, sx * sy + sx + 1],
    edges = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7],
    each = (visit: (a: number, b: number, c: number, n: number, near: Near) => void) => {
      for (const { i, j, k, near } of blocks)
        for (let c = k; c < k + N; c++)
          for (let b = j; b < j + N; b++)
            for (let a = i; a < i + N; a++) visit(a, b, c, (c * sy + b) * sx + a, near);
    };
  each((a, b, c, n, near) => {
    let signs = 0;
    for (let q = 0; q < 8; q++) if (field[n + corner[q]] < 0) signs++;
    if (!signs || signs === 8) return;
    let x = 0,
      y = 0,
      z = 0,
      count = 0;
    for (let e = 0; e < 24; e += 2) {
      const p = edges[e],
        q = edges[e + 1],
        u = field[n + corner[p]],
        v = field[n + corner[q]];
      if (u < 0 === v < 0) continue;
      const t = u / (u - v);
      x += (p & 1) + ((q & 1) - (p & 1)) * t;
      y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
      z += (p >> 2) + ((q >> 2) - (p >> 2)) * t;
      count++;
    }
    point[n] = at.length / 3;
    const X = low.x + (a + x / count) * cell,
      Y = low.y + (b + y / count) * cell,
      Z = low.z + (c + z / count) * cell,
      s = cell * 0.6;
    at.push(X, Y, Z);
    const gx = distance(near, X + s, Y, Z) - distance(near, X - s, Y, Z),
      gy = distance(near, X, Y + s, Z) - distance(near, X, Y - s, Z),
      gz = distance(near, X, Y, Z + s) - distance(near, X, Y, Z - s),
      long = Math.hypot(gx, gy, gz) || 1;
    normal.push(gx / long, gy / long, gz / long);
  });
  const steps = [1, sx, sx * sy];
  each((a, b, c, n) => {
    const here = field[n] < 0;
    for (let axis = 0; axis < 3; axis++) {
      if (here === field[n + steps[axis]] < 0) continue;
      const u = steps[(axis + 1) % 3],
        v = steps[(axis + 2) % 3];
      if ([a, b, c][(axis + 1) % 3] === 0 || [a, b, c][(axis + 2) % 3] === 0) continue;
      const q = [point[n - u - v], point[n - v], point[n], point[n - u]];
      if (q.some((one) => one < 0)) continue;
      if (here) index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      else index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** A tube along a curve, from `start` to its end; `thick` tells its radius at every distance. */
export function limb(
  curve: THREE.Curve<V>,
  start: number,
  thick: (along: number) => number,
  sides: number,
  steps: number,
) {
  const long = curve.getLength(),
    at: number[] = [],
    normal: number[] = [],
    index: number[] = [],
    p = new THREE.Vector3(),
    t = new THREE.Vector3(),
    before = new THREE.Vector3(),
    u = new THREE.Vector3(),
    w = new THREE.Vector3(),
    turn = new THREE.Quaternion();
  for (let i = 0; i <= steps; i++) {
    const s = start + ((long - start) * i) / steps;
    curve.getPointAt(Math.min(1, s / long), p);
    curve.getTangentAt(Math.min(1, s / long), t);
    if (!i) u.set(0.31, 0.9, -0.27).cross(t).normalize();
    else u.applyQuaternion(turn.setFromUnitVectors(before, t));
    before.copy(t);
    w.crossVectors(t, u);
    const r = thick(s);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2,
        c = Math.cos(a),
        d = Math.sin(a),
        x = u.x * c + w.x * d,
        y = u.y * c + w.y * d,
        z = u.z * c + w.z * d;
      at.push(p.x + x * r, p.y + y * r, p.z + z * r);
      normal.push(x, y, z);
      if (i) {
        const n = i * sides + k,
          m = i * sides + ((k + 1) % sides);
        index.push(n - sides, m - sides, n, m - sides, m, n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/**
 * Bark that belongs to the place it grows on, not to a wrapped picture: no seam anywhere, and the
 * same on trunk, joints and twigs.
 */
export function bark(foot: number) {
  // Chance values in a block that repeats: looking them up is far quicker than working them out.
  const roll = dice(2718),
    noise = new THREE.Data3DTexture(
      Uint8Array.from({ length: 48 ** 3 }, () => roll() * 256),
      48,
      48,
      48,
    );
  noise.format = THREE.RedFormat;
  noise.minFilter = noise.magFilter = THREE.LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping;
  noise.unpackAlignment = 1;
  noise.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.noise = { value: noise };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrown; varying mat3 vTurn;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGrown = position; vTurn = normalMatrix;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGrown; varying mat3 vTurn;
        uniform mediump sampler3D noise;
        float knit(vec3 p){ return texture(noise, p / 48.).r; }
        // On the trunk the grain runs upwards; out on the branches it has no direction.
        vec3 grain(vec3 p){ return p * mix(vec3(1., .06, 1.), vec3(.8, .8, .8), smoothstep(.14, .3, length(p.xz))); }
        float rough(vec3 p){
          vec3 q = grain(p) + (knit(p * 9.) - .5) * .035;
          float split = abs(knit(q * 78.) - .5) * 2.;
          return smoothstep(.0, .5, split) * .45 + knit(q * 190.) * .3 + knit(p * 26.) * .45;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float fine = 1. - smoothstep(.002, .009, length(fwidth(vGrown)));
        float worn = fine > .02 ? rough(vGrown) : .72;
        float skinAt = mix(.72, worn, fine);
        float patchy = knit(vGrown * vec3(11., 5., 11.) + 3.) * .6 + knit(vGrown * 29.) * .4;
        vec3 tone = mix(vec3(.15, .12, .092), vec3(.33, .285, .23), smoothstep(.2, 1.05, skinAt));
        tone = mix(tone, vec3(.47, .46, .41), smoothstep(.58, .74, patchy) * .55);
        tone = mix(tone, vec3(.16, .19, .09), smoothstep(.55, .75, knit(vGrown * 14. + 9.)) * smoothstep(.75, .0, vGrown.y - ${foot.toFixed(2)}) * .6);
        tone *= mix(.45, 1., smoothstep(-.03, .16, vGrown.y - ${foot.toFixed(2)}));
        diffuseColor.rgb *= tone;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (fine > .02) {
          const float e = .0022;
          vec3 slope = vec3(rough(vGrown + vec3(e,0,0)), rough(vGrown + vec3(0,e,0)), rough(vGrown + vec3(0,0,e))) - worn;
          slope = vTurn * slope;
          normal = normalize(normal - (slope - normal * dot(slope, normal)) * 1.1 * fine);
        }`,
      );
  };
  return material;
}

/** The sawn end of a pruned branch: growth rings, cracks from the heart, grey at the rim. */
export function sawn(roll: () => number) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!,
    ring = (r: number, color: string, wide: number) => {
      x.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2,
          k = r * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7 + r * 0.1));
        x.lineTo(122 + Math.cos(a) * k, 131 + Math.sin(a) * k);
      }
      x.strokeStyle = color;
      x.lineWidth = wide;
      x.stroke();
    };
  x.fillStyle = '#b08f66';
  x.fillRect(0, 0, 256, 256);
  for (let r = 6; r < 150; r += 5 + roll() * 7)
    ring(r, `rgba(96,62,34,${0.28 + roll() * 0.4})`, 1.5 + roll() * 2.5);
  ring(126, 'rgba(66,52,40,.75)', 16);
  x.fillStyle = 'rgba(70,42,24,.8)';
  x.beginPath();
  x.arc(122, 131, 6, 0, 7);
  x.fill();
  x.strokeStyle = 'rgba(44,28,18,.8)';
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + roll();
    x.lineWidth = 1 + roll() * 2;
    x.beginPath();
    x.moveTo(122, 131);
    x.lineTo(122 + Math.cos(a) * 45, 131 + Math.sin(a) * 45);
    x.lineTo(122 + Math.cos(a + 0.09) * (70 + roll() * 40), 131 + Math.sin(a + 0.09) * 90);
    x.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.9 });
}
