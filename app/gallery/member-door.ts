import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RADIUS } from './building';
import { MAROON } from './member-lounge';
import { rough } from './member-plan';

// The door of the Member Room: two leaves of teak, carved the old way and painted red from top to foot.

/** The grain of `wood` under maroon paint that has worn thin on every edge. */
export function redTeak(wood: THREE.MeshStandardMaterial, relief?: THREE.Texture) {
  const red = wood.clone();
  red.onBeforeCompile = (shader) => {
    shader.uniforms.paint = { value: new THREE.Color(MAROON).multiplyScalar(1.35) };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 paint;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float grey = dot(diffuseColor.rgb, vec3(.4, .4, .2));
        diffuseColor.rgb = paint * (.42 + grey * 4.6);
        ${relief ? 'diffuseColor.rgb *= texture2D(normalMap, vNormalMapUv).a * 1.4;' : ''}`,
      );
  };
  red.roughness = 0.42;
  if (relief) {
    red.normalMap = relief;
    red.normalScale.set(1, 1);
  }
  red.customProgramCacheKey = () => (relief ? 'carved' : 'painted');
  return red;
}

/** Height of the carving at a place on a leaf: `x` from its hinge, `y` from the floor. */
type Panel = { x0: number; x1: number; y0: number; y1: number; arch: number; kind: number };

export function redDoor(
  w: number,
  h: number,
  wood: THREE.MeshStandardMaterial,
  coarse: boolean,
  lap = 0.05,
) {
  const group = new THREE.Group(),
    wide = w / 2 - lap - 0.004,
    high = h - lap - 0.006,
    r = RADIUS - lap,
    deep = 0.055,
    red = redTeak(wood),
    brass = new THREE.MeshStandardMaterial({ color: 0xa27b3a, roughness: 0.32, metalness: 0.9 }),
    s = THREE.MathUtils.smoothstep;
  const rim = 0.13,
    panels: Panel[] = [
      { x0: rim, x1: wide - rim, y0: 0.2, y1: 0.86, arch: 0, kind: 0 },
      { x0: rim, x1: wide - rim, y0: 1.24, y1: high - 0.17, arch: 0.27, kind: 1 },
    ],
    /** The distance to the edge of a panel, positive inside it. */
    inside = (p: Panel, x: number, y: number) => {
      let d = Math.min(x - p.x0, p.x1 - x, y - p.y0, p.y1 - y);
      if (p.arch) {
        const mid = (p.x0 + p.x1) / 2,
          half = (p.x1 - p.x0) / 2,
          cy = p.y1 - p.arch,
          t = Math.min(1, Math.abs(x - mid) / half),
          top = cy + p.arch * (1 - t ** 2.2) ** 0.55;
        d = Math.min(d + (y > cy ? 0.03 * 0 : 0), (top - y) * 0.75, x - p.x0, p.x1 - x, y - p.y0);
      }
      return d;
    };
  // A flower with leaves around it, and a stem winding on either side of its axis.
  const petal = (a: number, d: number, n: number, size: number) => {
      const k = size * (0.62 + 0.38 * Math.abs(Math.cos((a * n) / 2)));
      return (
        s(k - d, 0, size * 0.2) *
        (0.55 + 0.45 * Math.abs(Math.cos((a * n) / 2)) ** 0.6 - 0.35 * s(d, size * 0.2, 0))
      );
    },
    bloom = (x: number, y: number, size: number, n: number) => {
      const d = Math.hypot(x, y),
        a = Math.atan2(y, x);
      return Math.max(
        petal(a, d, n, size),
        petal(a + Math.PI / n, d, n, size * 0.62) * 1.25,
        1.35 * Math.sqrt(Math.max(0, 1 - (d / (size * 0.2)) ** 2)),
      );
    },
    blade = (
      x: number,
      y: number,
      ax: number,
      ay: number,
      turn: number,
      long: number,
      thick: number,
    ) => {
      const dx = x - ax,
        dy = y - ay,
        u = (dx * Math.cos(turn) + dy * Math.sin(turn)) / long,
        v = (-dx * Math.sin(turn) + dy * Math.cos(turn)) / thick;
      if (u < 0 || u > 1) return 0;
      const half = Math.sin(Math.PI * u ** 0.72);
      return s(half - Math.abs(v), 0, 0.4) * (0.55 + 0.45 * Math.min(1, Math.abs(v) * 2.4));
    };
  const carving = (x: number, y: number) => {
    let z = 0;
    for (const p of panels) {
      const d = inside(p, x, y);
      if (d < -0.03) continue;
      // A bead around the opening, a hollow, and the field rising again.
      z += 0.009 * Math.exp(-(((d + 0.008) / 0.0085) ** 2));
      if (d > 0) z -= 0.021 * s(d, 0, 0.016);
      if (d > 0.026) z += 0.008 * s(d, 0.026, 0.05);
      if (d < 0.055) continue;
      const mx = x - (p.x0 + p.x1) / 2,
        ax = Math.abs(mx),
        my = y - (p.y0 + p.y1) / 2;
      let c = 0;
      if (p.kind) {
        // The tree of life: a stem that swings out and back, leaves in every bend, flowers on its axis.
        const low = p.y0 + 0.1,
          up = y - low,
          bend = 0.125 * Math.abs(Math.sin((up / 0.36) * Math.PI)) ** 0.8;
        c = Math.max(
          c,
          0.75 *
            s(0.011 - Math.abs(ax - bend) * 0.8, 0, 0.007) *
            s(up, 0, 0.02) *
            s(p.y1 - 0.2 - y, 0, 0.06),
        );
        for (let k = 0; k < 4; k++) {
          const by = low + k * 0.36;
          if (by > p.y1 - 0.2) break;
          c = Math.max(
            c,
            bloom(mx, y - by - (k ? 0 : 0.03), k ? 0.062 : 0.075, k % 2 ? 6 : 8),
            blade(ax, y, 0.13, by + 0.17, 0.85, 0.14, 0.032),
            blade(ax, y, 0.13, by + 0.2, -0.55, 0.12, 0.028),
            blade(ax, y, 0.1, by + 0.1, 2.4, 0.1, 0.022),
            blade(ax, y, 0.08, by + 0.27, 1.9, 0.09, 0.02),
          );
        }
      } else {
        const d2 = Math.hypot(mx, my);
        c = Math.max(
          bloom(mx, my, 0.13, 8),
          0.7 * s(0.008 - Math.abs(d2 - 0.165), 0, 0.005),
          ...[0.5, 1.07].map((a) =>
            blade(ax, Math.abs(my), Math.cos(a) * 0.18, Math.sin(a) * 0.18, a, 0.13, 0.036),
          ),
          bloom(ax - (p.x1 - p.x0) / 2 + 0.115, Math.abs(my) - (p.y1 - p.y0) / 2 + 0.115, 0.045, 6),
        );
      }
      z += 0.013 * c;
    }
    // Pearls along the rail between the panels.
    if (y > 0.98 && y < 1.12) {
      const k = ((x + 0.02) / 0.052) % 1,
        d = Math.hypot((k - 0.5) * 0.052, y - 1.05);
      z +=
        0.011 * Math.sqrt(Math.max(0, 1 - (d / 0.021) ** 2)) +
        0.005 * s(0.007 - Math.abs(Math.abs(y - 1.05) - 0.042), 0, 0.004);
    }
    return z;
  };
  const U = coarse ? 30 : 48,
    V = coarse ? 64 : 104,
    /** The leaf ends in the rounded corner of the frame. */
    top = (x: number) => (x < r ? high - r + Math.sqrt(Math.max(0, r * r - (r - x) ** 2)) : high),
    at: number[] = [],
    uv: number[] = [],
    own: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= V; j++)
    for (let i = 0; i <= U; i++) {
      const x = (i / U) * wide,
        y = 0.012 + (j / V) * (Math.max(0.05, top(x)) - 0.012);
      at.push(x, y, deep / 2 + carving(x, y));
      uv.push(y, x);
      own.push(x / wide, y / high);
      if (i < U && j < V) {
        const q = j * (U + 1) + i;
        index.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1);
      }
    }
  // The carving itself is a picture of its slopes; its fourth part is the dirt in the hollows.
  const mw = coarse ? 256 : 512,
    mh = mw * 2,
    relief = new Uint8Array(mw * mh * 4),
    heights = new Float32Array((mw + 2) * (mh + 2)),
    [dx, dy] = [wide / mw, high / mh];
  for (let b = 0; b < mh + 2; b++)
    for (let a = 0; a < mw + 2; a++)
      heights[b * (mw + 2) + a] = carving((a - 0.5) * dx, (b - 0.5) * dy);
  const slope = new THREE.Vector3();
  for (let b = 0; b < mh; b++)
    for (let a = 0; a < mw; a++) {
      const h = (i: number, j: number) => heights[(b + 1 + j) * (mw + 2) + a + 1 + i],
        [x, y] = [(a + 0.5) * dx, (b + 0.5) * dy],
        bend =
          (h(1, 0) + h(-1, 0) - 2 * h(0, 0)) / dx ** 2 +
          (h(0, 1) + h(0, -1) - 2 * h(0, 0)) / dy ** 2,
        k = THREE.MathUtils.clamp(
          0.92 - bend * 0.0022 - s(-h(0, 0), 0, 0.02) * 0.2 + (rough(x * 6, y * 3, 2) - 0.5) * 0.12,
          0.3,
          1.4,
        );
      slope.set((h(-1, 0) - h(1, 0)) / (2 * dx), (h(0, -1) - h(0, 1)) / (2 * dy), 1).normalize();
      relief.set(
        [slope.x * 127 + 128, slope.y * 127 + 128, slope.z * 127 + 128, (k / 1.4) * 255],
        (b * mw + a) * 4,
      );
    }
  const cut = new THREE.DataTexture(relief, mw, mh);
  cut.channel = 1;
  cut.magFilter = THREE.LinearFilter;
  cut.minFilter = THREE.LinearMipmapLinearFilter;
  cut.generateMipmaps = true;
  cut.anisotropy = 8;
  cut.needsUpdate = true;
  const carved = redTeak(wood, cut);
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  face.setAttribute('uv1', new THREE.Float32BufferAttribute(own, 2));
  face.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      at.map((_, i) => (i % 3 === 2 ? 1 : 0)),
      3,
    ),
  );
  face.setIndex(index);
  const outline = new THREE.Shape();
  outline.moveTo(0, 0.012);
  outline.lineTo(wide, 0.012);
  outline.lineTo(wide, high);
  outline.lineTo(r, high);
  outline.absarc(r, high - r, r, Math.PI / 2, Math.PI, false);
  outline.closePath();
  const slab = new THREE.ExtrudeGeometry(outline, {
    depth: deep - 0.03,
    bevelEnabled: false,
    curveSegments: 20,
  }).translate(0, 0, -(deep - 0.03) / 2);
  // The edges of the leaf, from the slab out to both carved faces.
  const lip = (x: number, tall: number) => {
      const g = new THREE.BoxGeometry(0.006, tall - 0.012, deep).translate(
        x,
        (tall + 0.012) / 2,
        0,
      );
      return g;
    },
    behind = face.clone().rotateY(Math.PI).translate(wide, 0, 0);
  // Seen from behind the leaf is mirrored: turned round, its hinge has changed sides.
  {
    const p = behind.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, wide - p.getX(i));
    const order = behind.index!;
    for (let i = 0; i < order.count; i += 3) {
      const a = order.getX(i);
      order.setX(i, order.getX(i + 1));
      order.setX(i + 1, a);
    }
  }
  const flat = (all: THREE.BufferGeometry[]) =>
      mergeGeometries(all.map((g) => (g.index ? g.toNonIndexed() : g)))!,
    made = flat([face, behind]),
    edges = flat([slab, lip(0.003, high - r), lip(wide - 0.003, high)]),
    plate = new THREE.Shape();
  plate.absellipse(0, 0, 0.026, 0.1, 0, Math.PI * 2, false, 0);
  const shield = new THREE.ExtrudeGeometry(plate, {
      depth: 0.003,
      bevelSize: 0.003,
      bevelThickness: 0.003,
      bevelSegments: 2,
      curveSegments: 24,
    }),
    knob = new THREE.LatheGeometry(
      [
        [0.02, 0],
        [0.02, 0.003],
        [0.01, 0.01],
        [0.012, 0.03],
        [0.027, 0.04],
        [0.029, 0.054],
        [0.017, 0.068],
        [0, 0.07],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      28,
    ).rotateX(Math.PI / 2),
    fittings = mergeGeometries(
      [1, -1].flatMap((side) =>
        [shield, knob].map((g) => {
          const one = g.clone().translate(0, 0, deep / 2 + 0.002);
          if (side < 0) one.rotateY(Math.PI);
          one.translate(wide - 0.062, 1.05, 0);
          return one.index ? one.toNonIndexed() : one;
        }),
      ),
    )!;
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group(),
      parts = [made, fittings, edges].map((g) => {
        if (side < 0) return g;
        const other = g.clone().scale(-1, 1, 1),
          names = Object.keys(other.attributes);
        // Mirrored, every triangle has to be read the other way round.
        for (const name of names) {
          const a = other.attributes[name],
            size = a.itemSize,
            data = a.array as Float32Array;
          for (let i = 0; i < a.count; i += 3)
            for (let k = 0; k < size; k++) {
              const q = data[i * size + k];
              data[i * size + k] = data[(i + 1) * size + k];
              data[(i + 1) * size + k] = q;
            }
        }
        return other;
      });
    leaf.position.x = side * wide;
    parts.forEach((g, i) => {
      const m = new THREE.Mesh(g, [carved, brass, red][i]);
      m.castShadow = m.receiveShadow = true;
      leaf.add(m);
    });
    group.add(leaf);
    return leaf;
  });
  return {
    group,
    red,
    shiny: [
      [red, 0.3],
      [carved, 0.3],
      [brass, 0.9],
    ] as [THREE.MeshStandardMaterial, number][],
    /** 0: shut, 1: as wide open as they go. */
    open(t: number) {
      leaves[0].rotation.y = t * 1.75;
      leaves[1].rotation.y = -t * 1.75;
    },
  };
}
