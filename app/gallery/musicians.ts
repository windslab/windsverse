import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLACES } from './acoustic-stage';
import { acoustic } from './instruments';
import { LUNA, wakeFace, type Face } from './luna-face';
import { loosen } from './luna-loose';
import { facing, LAP, skeleton, turn, vec, type Arm, type Foot, type Pose } from './luna-moves';
import { glow, MAN_SKIN, PEMUDA, type Pen } from './man-face';
import { fetchLuna } from './mannequin';
import { lit } from './wander';
import { beatAt, valueAt, type Rhythm } from '@/lib/rhythm';

// The three who play on the acoustic stage: she sings and he beside her plays the guitar, both on the
// bench, and the third plays the cello on the bench of the piano. Nothing is recorded: the hands go
// where the strings are, and all three follow the same beat.

const { clamp, euclideanModulo, lerp, smoothstep } = THREE.MathUtils;
const /** Beats in a second: slow and easy. */
  TEMPO = 82 / 60,
  MAN = '/gallery/radio/man.glb?v=1';
const ease = (t: number) => smoothstep(t, 0, 1);

// ---- faces

const patch = (g: Pen, skin: string) => {
  // Skin over the mouth that is painted there already.
  const c = new THREE.Color(skin).getStyle().slice(4, -1);
  for (let i = 0; i < 3; i++) glow(g, 256, 426, 46, 22, c, 1);
};
const SINGER: Face = {
  ...LUNA,
  still(g) {
    LUNA.still(g);
    // A little colour on the lids.
    for (const s of [-1, 1]) glow(g, 256 + s * 96, 262, 52, 22, '176,82,70', 0.4);
  },
  mouth(g, open) {
    patch(g, '#fbd9bf');
    const w = 17 + 4 * open - 3 * open * open,
      h = 2 + 21 * open,
      y = 424 - 4 * open;
    glow(g, 256, y + h + 7, 22, 7, '200,104,84', 0.5);
    if (open < 0.08) {
      g.strokeStyle = '#a8423c';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(238, 421);
      g.bezierCurveTo(247, 427, 265, 427, 274, 421);
      g.stroke();
      return;
    }
    const hole = () => {
      g.beginPath();
      g.moveTo(256 - w, y);
      g.bezierCurveTo(256 - w * 0.6, y - h * 0.5, 256 + w * 0.6, y - h * 0.5, 256 + w, y);
      g.bezierCurveTo(256 + w * 1.05, y + h * 1.2, 256 - w * 1.05, y + h * 1.2, 256 - w, y);
      g.closePath();
    };
    hole();
    g.fillStyle = '#4a1518';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#fff6ee';
    g.fillRect(256 - w * 0.72, y - h, w * 1.44, h * 0.92);
    glow(g, 256, y + h * 0.92, w * 0.9, h * 0.5, '216,96,92', 1);
    g.restore();
    hole();
    g.strokeStyle = '#b84a45';
    g.lineWidth = 4.4;
    g.stroke();
  },
};
const GUITARIST: Face = {
  ...PEMUDA,
  still(g) {
    PEMUDA.still(g);
    // A day or two without a razor.
    glow(g, 256, 470, 84, 40, '70,44,38', 0.3);
    glow(g, 256, 408, 30, 9, '70,44,38', 0.34);
  },
};
const CELLIST: Face = { ...PEMUDA, skin: MAN_SKIN };

// ---- what they look like

type Look = {
  face: Face;
  /** The colours of shirt, trousers, pockets, shoes and hair, over what is painted there. */
  shirt: string;
  trousers: string;
  shoes: string;
  hair: string;
  shine: number;
  /** Things that are not worn. */
  without?: RegExp;
  /** Another shape for the hair: from a point as it is made to where it goes. */
  shape?: (p: THREE.Vector3) => void;
  head?: number;
  /** Cut down to a few millimetres, in so many coats. */
  buzz?: number;
};
/** Luna's bob cut shorter, so that it swings free above the shoulders and never reaches into them. */
const short = (p: THREE.Vector3) => {
  if (p.y < 1.42) p.y = 1.42 - (1.42 - p.y) * 0.6;
};

/** Where the hair begins, by how far round the head one is from the middle of the forehead, in degrees. */
const HAIRLINE = [
  [0, 1.492],
  [30, 1.5],
  [46, 1.482],
  [60, 1.425],
  [73, 1.405],
  [80, 1.432],
  [106, 1.432],
  [120, 1.35],
  [142, 1.285],
  [180, 1.27],
];
/** Hair cut very short all round: thin coats over the scalp, each with fewer and thinner hairs left. */
function buzzcut(skin: THREE.SkinnedMesh, coats: number) {
  const g = skin.geometry,
    at = g.getAttribute('position'),
    up = g.getAttribute('normal'),
    bones = g.getAttribute('skinIndex'),
    weights = g.getAttribute('skinWeight'),
    index = g.getIndex()!,
    out: Record<string, number[]> = {
      position: [],
      normal: [],
      base: [],
      coat: [],
      bone: [],
      weight: [],
    },
    faces: number[] = [],
    lineAt = (x: number, z: number) => {
      const a = (Math.abs(Math.atan2(x, z)) * 180) / Math.PI,
        i = HAIRLINE.findIndex(([d]) => d >= a),
        [[a0, y0], [a1, y1]] = [HAIRLINE[Math.max(0, i - 1)], HAIRLINE[Math.max(1, i)]];
      return lerp(y0, y1, smoothstep(a, a0, a1));
    };
  for (let c = 0; c < coats; c++) {
    const of = new Map<number, number>();
    for (let f = 0; f < index.count; f += 3) {
      const three = [0, 1, 2].map((k) => index.getX(f + k));
      if (
        three.some((i) => at.getY(i) < 1.24) ||
        three.every((i) => at.getY(i) < lineAt(at.getX(i), at.getZ(i)) - 0.02)
      )
        continue;
      for (const i of three) {
        let n = of.get(i);
        if (n === undefined) {
          of.set(i, (n = out.coat.length));
          const p = vec(at.getX(i), at.getY(i), at.getZ(i)),
            d = vec(up.getX(i), up.getY(i), up.getZ(i)).normalize(),
            deep = lerp(0.011, 0.024, smoothstep(p.y, 1.45, 1.6));
          out.base.push(p.x, p.y, p.z, lineAt(p.x, p.z));
          p.addScaledVector(d, 0.0015 + (deep * c) / (coats - 1));
          out.position.push(p.x, p.y, p.z);
          out.normal.push(d.x, d.y, d.z);
          out.coat.push(c / (coats - 1));
          for (let k = 0; k < 4; k++) {
            out.bone.push(bones.getComponent(i, k));
            out.weight.push(weights.getComponent(i, k));
          }
        }
        faces.push(n);
      }
    }
  }
  const hair = new THREE.BufferGeometry(),
    set = (name: string, from: string, size: number) =>
      hair.setAttribute(name, new THREE.Float32BufferAttribute(out[from], size));
  set('position', 'position', 3);
  set('normal', 'normal', 3);
  set('aBase', 'base', 4);
  set('aCoat', 'coat', 1);
  set('skinWeight', 'weight', 4);
  hair.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.bone, 4));
  hair.setIndex(faces);
  const m = new THREE.MeshStandardMaterial({ color: '#1d1512', roughness: 0.95 });
  m.name = 'Cepak';
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aBase;\nattribute float aCoat;\nvarying vec4 vBase;\nvarying float vCoat;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvBase = aBase;\nvCoat = aCoat;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec4 vBase;
        varying float vCoat;
        float hairAt(vec3 c) {
          c = fract(c * vec3(.1031, .1030, .0973));
          c += dot(c, c.yxz + 33.33);
          return fract((c.x + c.y) * c.z);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 cell = vBase.xyz * vec3(330., 240., 330.);
        float tall = hairAt(floor(cell) + 71.),
          // It thins out towards the hairline.
          thick = smoothstep(-.002, .016, vBase.y - vBase.w + (hairAt(floor(cell * .5) + 9.) - .5) * .012);
        if (tall > thick * 1.02 || (vCoat > 0. && (tall < vCoat * .82 || length(fract(cell).xz - .5) > .72 - vCoat * .34)))
          discard;
        diffuseColor.rgb *= .62 + .75 * vCoat + .2 * tall;`,
      );
  };
  m.customProgramCacheKey = () => 'buzzcut';
  const one = new THREE.SkinnedMesh(hair, m);
  one.bind(skin.skeleton, skin.bindMatrix);
  one.position.copy(skin.position);
  one.quaternion.copy(skin.quaternion);
  one.scale.copy(skin.scale);
  one.frustumCulled = false;
  skin.parent!.add(one);
}

/** The hands end just inside the cuffs; when a wrist bends, that end has to stay in the sleeve. */
function wrists(skin: THREE.SkinnedMesh) {
  const g = (skin.geometry = skin.geometry.clone()),
    p = g.getAttribute('position'),
    bones = g.getAttribute('skinIndex'),
    weights = g.getAttribute('skinWeight'),
    all = skin.skeleton.bones,
    index = new Uint16Array(p.count * 4),
    weight = new Float32Array(p.count * 4),
    place = new Float32Array(p.count * 3),
    rest = (name: string) => {
      const i = all.findIndex((b) => b.name === name);
      return { i, at: vec(0, 0, 0).applyMatrix4(skin.skeleton.boneInverses[i].clone().invert()) };
    },
    arms = ['Left', 'Right'].map((side) => {
      const hand = rest(side + 'Hand'),
        arm = rest(side + 'LowerArm');
      return { hand, arm, back: arm.at.clone().sub(hand.at).normalize() };
    }),
    v = new THREE.Vector3(),
    d = new THREE.Vector3();
  // The rim where the skin ends: edges that belong to one face only.
  const id = Array.from({ length: p.count }, (_, i) =>
      [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1e4)).join(),
    ),
    edges = new Map<string, number>(),
    rim = new Set<string>(),
    order = g.getIndex()!;
  for (let f = 0; f < order.count; f += 3)
    for (let k = 0; k < 3; k++) {
      const e = [id[order.getX(f + k)], id[order.getX(f + ((k + 1) % 3))]].sort().join('|');
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
  for (const [e, n] of edges) if (n === 1) e.split('|').forEach((x) => rim.add(x));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (let k = 0; k < 4; k++) {
      index[i * 4 + k] = bones.getComponent(i, k);
      weight[i * 4 + k] = weights.getComponent(i, k);
    }
    for (const { hand, arm, back } of arms) {
      const t = d.copy(v).sub(hand.at).dot(back);
      const last = rim.has(id[i]) && t > -0.03;
      if (d.length() > 0.12 || (t < -0.012 && !last)) continue;
      const w = last ? 1 : smoothstep(t, -0.012, 0.012);
      for (let k = 0; k < 4; k++) weight[i * 4 + k] *= 1 - w;
      // The least of the four makes room for the forearm.
      let least = 0;
      for (let k = 1; k < 4; k++) if (weight[i * 4 + k] < weight[i * 4 + least]) least = k;
      index[i * 4 + least] = arm.i;
      weight[i * 4 + least] = w;
      const sum = weight.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0) || 1;
      for (let k = 0; k < 4; k++) weight[i * 4 + k] /= sum;
      // The rim goes well up into the sleeve, and a little thinner, the rest follows it.
      v.addScaledVector(d.addScaledVector(back, -t), -0.3 * w).addScaledVector(
        back,
        last ? 0.09 - t : 0.01 * w,
      );
    }
    v.toArray(place, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(place, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
}

/** The cuffs were made to lie over the heel of the hand, beyond the joint; they are drawn back to it. */
function cuffs(cloth: THREE.SkinnedMesh) {
  const g = (cloth.geometry = cloth.geometry.clone()),
    p = g.getAttribute('position'),
    place = new Float32Array(p.count * 3),
    { bones, boneInverses } = cloth.skeleton,
    rest = (name: string) =>
      vec(0, 0, 0).applyMatrix4(
        boneInverses[bones.findIndex((b) => b.name === name)].clone().invert(),
      ),
    arms = ['Left', 'Right'].map((side) => {
      const hand = rest(side + 'Hand');
      return {
        hand,
        back: rest(side + 'LowerArm')
          .sub(hand)
          .normalize(),
      };
    }),
    v = new THREE.Vector3(),
    d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const { hand, back } of arms) {
      const t = d.copy(v).sub(hand).dot(back);
      if (t < 0.14 && d.addScaledVector(back, -t).length() < 0.11)
        v.addScaledVector(back, 0.042 * (1 - smoothstep(t, 0, 0.14)));
    }
    v.toArray(place, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(place, 3));
}

/** Dresses one of them, and gives back their bones and their face. */
function person(scene: THREE.Object3D, look: Look, glows: { value: number }) {
  const gone: THREE.Object3D[] = [];
  let skull: THREE.SkinnedMesh | undefined;
  const sleeves: THREE.SkinnedMesh[] = [];
  let wake: ReturnType<typeof wakeFace> | undefined;
  scene.traverse((o) => {
    const one = o as THREE.SkinnedMesh;
    if (!one.isMesh) return;
    const m = one.material as THREE.MeshStandardMaterial,
      from = m.name;
    one.frustumCulled = false;
    if (look.without?.test(from)) {
      gone.push(one);
      return;
    }
    if (/Kaos|Rib/.test(from)) sleeves.push(one);
    if (/Kaos|Rib|Kerah/.test(from)) {
      m.map = null;
      m.color.set(look.shirt);
      if (from !== 'Kaos') m.color.multiplyScalar(0.86);
    }
    if (/Celana|Saku/.test(from)) m.color.set(look.trousers);
    if (from === 'Sepatu') m.color.set(look.shoes);
    if (from === 'Rambut') {
      m.color.set(look.hair).multiplyScalar(look.shine);
      if (look.shape) {
        const g = one.geometry.clone(),
          p = g.getAttribute('position') as THREE.BufferAttribute,
          v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
          look.shape(v.fromBufferAttribute(p, i));
          p.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals();
        one.geometry = g;
      }
    }
    if (from === 'Kulit') {
      wake = wakeFace(m, look.face);
      skull = one;
      // The root of the neck spreads out under the shirt; bent over an instrument it would show through.
      const p = one.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
          r = Math.hypot(x, z);
        if (y > 1.1 && y < 1.212 && r > 0.056 && r < 0.2)
          p.setXYZ(i, (x * 0.056) / r, y, (z * 0.056) / r);
      }
    }
  });
  gone.forEach((o) => o.removeFromParent());
  if (look.buzz) buzzcut(skull!, look.buzz);
  wrists(skull!);
  sleeves.forEach(cuffs);
  const loose = loosen(scene),
    body = skeleton(scene),
    root = new THREE.Group(),
    bone = new Map(body.bones.map((b) => [b.name, b])),
    rest = new Map(body.bones.map((b) => [b.name, b.quaternion.clone()]));
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) lit(o.material as THREE.Material, glows);
  });
  root.add(scene);
  bone.get('Head')!.scale.setScalar(look.head ?? 1);
  return {
    root,
    body,
    bone,
    loose,
    wake: wake!,
    /** Hangs something on the head that was made for the body at rest. */
    wear(o: THREE.Object3D) {
      let skin: THREE.SkinnedMesh | undefined;
      scene.traverse((x) => {
        if ((x as THREE.SkinnedMesh).isSkinnedMesh) skin ??= x as THREE.SkinnedMesh;
      });
      const head = bone.get('Head')!,
        i = skin!.skeleton.bones.indexOf(head);
      o.applyMatrix4(skin!.skeleton.boneInverses[i]);
      head.add(o);
    },
    /**
     * An arm that turns the hand over does so along its whole length: here the turn is shared out
     * between shoulder, elbow and wrist. Where the joints are does not change.
     */
    arms() {
      const q = () => new THREE.Quaternion(),
        whole = (name: string) => {
          const out = q();
          for (let o: THREE.Object3D | null = bone.get(name)!; o && bone.has(o.name); o = o.parent)
            out.premultiply(o.quaternion);
          return out;
        },
        axis = (of: THREE.Quaternion) => vec(0, 1, 0).applyQuaternion(of),
        /** `from` swung, without any turn of its own, until it lies like `to`; and the turn left over. */
        swung = (from: THREE.Quaternion, to: THREE.Quaternion) => {
          const way = axis(to),
            now = q().setFromUnitVectors(axis(from), way).multiply(from),
            left = now.clone().invert().multiply(to);
          return { now, way, left: 2 * Math.atan2(left.y, left.w) };
        },
        round = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
      for (const side of ['Left', 'Right'] as const) {
        const [upper, lower, hand] = ['UpperArm', 'LowerArm', 'Hand'].map((n) => side + n),
          base = whole(side + 'Shoulder'),
          was = [upper, lower, hand].map(whole),
          chain = (twist: number) => {
            const u = swung(base.clone().multiply(rest.get(upper)!), was[0]),
              top = q().setFromAxisAngle(u.way, twist).multiply(u.now),
              l = swung(top.clone().multiply(rest.get(lower)!), was[1]),
              h = swung(l.now.clone().multiply(rest.get(hand)!), was[2]);
            return { top, l, left: round(h.left) };
          },
          total = chain(0).left,
          { top, l, left } = chain(total * 0.2),
          fore = q()
            .setFromAxisAngle(l.way, left * 0.6)
            .multiply(l.now);
        bone.get(upper)!.quaternion.copy(base.invert().multiply(top));
        bone.get(lower)!.quaternion.copy(top.clone().invert().multiply(fore));
        bone.get(hand)!.quaternion.copy(fore.clone().invert().multiply(was[2]));
      }
    },
    /**
     * Each finger by itself, from the first to the little one: how far its three joints are bent, and how
     * far it is spread; the thumb is the fifth.
     */
    fingers(side: 'Left' | 'Right', bent: Bent[]) {
      (['Index', 'Middle', 'Ring', 'Little', 'Thumb'] as const).forEach((name, i) => {
        const [a, b, c, apart = 0] = bent[i];
        [a, b, c].forEach((x, k) => {
          const id = side + name + (k + 1);
          bone
            .get(id)!
            .quaternion.copy(rest.get(id)!)
            .multiply(turn(x, 0, k ? 0 : apart));
        });
      });
    },
    dispose() {
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    },
  };
}
type Person = ReturnType<typeof person>;
type Bent = [number, number, number, number?];
const bend = (a: Bent, b: Bent, k: number) =>
  [0, 1, 2, 3].map((i) => lerp(a[i] ?? 0, b[i] ?? 0, k)) as Bent;

/** A knitted cap with a turned-up edge, for a head at rest. */
function beanie() {
  const N = 96,
    profile = [
      [0.2, 1.505],
      [0.221, 1.502],
      [0.23, 1.515],
      [0.231, 1.548],
      [0.225, 1.572],
      [0.214, 1.576],
      [0.213, 1.6],
      [0.2, 1.65],
      [0.17, 1.7],
      [0.12, 1.742],
      [0.06, 1.765],
      [0, 1.77],
    ],
    curve = new THREE.CatmullRomCurve3(
      profile.map(([r, y]) => vec(r, y, 0)),
      false,
      'centripetal',
    ),
    g = new THREE.LatheGeometry(
      curve.getPoints(44).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)),
      N * 2,
    ),
    p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      a = Math.atan2(x, z),
      r = Math.hypot(x, z),
      rib = 1 + (0.003 * Math.cos(a * (y < 1.576 ? 48 : 40))) / Math.max(r, 0.05),
      // Pulled down at the back, and never quite even.
      slack = 0.05 * smoothstep(y, 1.58, 1.77) * (z < 0 ? 1 : 0.3);
    p.setXYZ(
      i,
      x * rib,
      y + 0.07 * z + 0.004 * Math.sin(a * 3) - 0.006,
      z * rib * 1.09 - slack - 0.004,
    );
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#7a3b22', roughness: 1 }));
}
/** Round spectacles of thin wire. */
function spectacles() {
  const parts: THREE.BufferGeometry[] = [],
    wire = (points: number[][]) =>
      parts.push(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points.map(([x, y, z]) => vec(x, y, z))),
          16,
          0.0028,
          8,
        ),
      ),
    [y, z] = [1.386, 0.208];
  for (const s of [-1, 1]) {
    parts.push(
      new THREE.TorusGeometry(0.056, 0.0032, 10, 48)
        .rotateY(s * 0.2)
        .translate(s * 0.082, y, z - 0.008),
    );
    wire([
      [s * 0.137, y + 0.006, z - 0.02],
      [s * 0.17, y + 0.012, z - 0.075],
      [s * 0.196, y + 0.012, 0.05],
      [s * 0.198, y - 0.01, 0],
    ]);
  }
  wire([
    [-0.027, y + 0.008, z + 0.001],
    [0, y + 0.018, z + 0.007],
    [0.027, y + 0.008, z + 0.001],
  ]);
  return new THREE.Mesh(
    mergeGeometries(parts)!,
    new THREE.MeshStandardMaterial({ color: '#c9a45c', roughness: 0.3, metalness: 0.6 }),
  );
}

// ---- how they play

/** A frame of its own for an instrument: where it starts, along which way it goes on, where it faces. */
const framed = (
  o: THREE.Object3D,
  at: THREE.Vector3,
  along: THREE.Vector3,
  front: THREE.Vector3,
) => {
  o.position.copy(at);
  o.quaternion.copy(facing(along, front));
  o.updateMatrix();
};
const on = (o: THREE.Object3D, x: number, y: number, z: number) =>
    vec(x, y, z).multiply(o.scale).applyQuaternion(o.quaternion).add(o.position),
  along = (o: THREE.Object3D, x: number, y: number, z: number) =>
    vec(x, y, z).applyQuaternion(o.quaternion);
/** Something that goes from one value to the next at every whole number, quickly and softly. */
const steps = (values: number[], t: number, quick: number) => {
  const i = Math.floor(t),
    at = (k: number) => values[euclideanModulo(k, values.length)];
  return lerp(at(i - 1), at(i), ease((t - i) / quick));
};
const feet = (wide: number, z: number, taps = 0, open = 7): [Foot, Foot] => [
  { at: vec(wide, 0, z), yaw: open, tip: 0, splay: (open - 7) / 60 },
  { at: vec(-wide, 0, z - 0.02), yaw: -open, tip: -taps, splay: (open - 7) / 60 },
];
type Play = (t: number, dt: number) => Pose;
/** What all of them share: whether they play, how loud the song is, and its voice when it is known. */
type Mood = {
  /** 0 while there is no music: they hold their instruments and rest. 1 while they play. */
  life: number;
  loud: number;
  /** How wide the voice in the song opens her mouth; null when nobody has listened to it. */
  voice: number | null;
  /** She is about to sing. */
  soon: boolean;
  /** Seconds, for all that goes on without music. */
  clock: number;
};
/** At rest they breathe, and look about: `to` is where the others sit. */
const resting = (
  pose: Pose,
  { life, clock }: Mood,
  to: number,
  other: number,
  own: number,
): Pose => {
  if (life > 0.999) return pose;
  const k = 1 - life,
    air = Math.sin(clock * 1.5 + own) * k,
    wave = Math.sin(clock * 0.31 + own * 2.1),
    glance =
      smoothstep(wave, 0.35, 0.6) * to +
      smoothstep(-wave, 0.45, 0.7) * other +
      Math.sin(clock * 0.47 + own) * 2,
    still = turn(
      5 + Math.sin(clock * 0.23 + own) * 3,
      glance * 0.62,
      Math.sin(clock * 0.37 + own) * 2,
    );
  return {
    ...pose,
    chest: pose.chest.clone().multiply(turn(-0.9 * air, 0, 0)),
    neck: pose.neck.clone().slerp(turn(3, glance * 0.38, 0), k * 0.9),
    head: pose.head.clone().slerp(still, k * 0.9),
  };
};

/** The guitar: bars of four beats, a chord in each, picked note by note. */
function guitarist(one: Person, seat: number, mood: Mood) {
  const SIZE = 0.78,
    guitar = new THREE.Group();
  guitar.scale.setScalar(SIZE);
  one.root.add(guitar);
  /** Which finger plucks in every quaver: the thumb (4) has the bass, the first three the rest. */
  const PICK = [4, 0, 1, 2, 4, 1, 0, 1, 4, 0, 2, 1, 4, 2, 1, 0],
    /** Along the neck for every chord. */
    NECK = [0.665, 0.62, 0.69, 0.59],
    /** Which strings the left hand holds down: per chord and finger, quaver by quaver. */
    HOLD = [
      ['xxxxxxxx', 'xxxxxxxx', 'xxx..xxx', '...xx...'],
      ['xxxxx.xx', 'xxxxxxxx', '..xx...x', 'x...x.x.'],
      ['xxxxxxxx', 'xx.xxx.x', 'xxxxxxxx', '..x...x.'],
      ['xxxxxxxx', '.xx..xx.', 'x..xxxxx', '...x...x'],
    ],
    DOWN: Bent = [46, 62, 38],
    UP: Bent = [18, 52, 30];
  /** Just before its note a finger opens; then it pulls the string in towards the palm and lets go. */
  const pluck = (finger: number, half: number) => {
    let most = 0;
    for (let q = Math.floor(half) - 1; q <= Math.floor(half) + 1; q++) {
      if (PICK[euclideanModulo(q, PICK.length)] !== finger) continue;
      const x = half - q;
      most += -0.55 * smoothstep(x, -0.75, -0.2) * (1 - smoothstep(x, -0.16, 0.02));
      most += smoothstep(x, -0.16, 0.08) * (1 - smoothstep(x, 0.12, 0.95));
    }
    return most * mood.life * (0.62 + 0.5 * mood.loud);
  };
  const play: Play = (t) => {
    const bar = t / 4,
      half = t * 2,
      nod = Math.cos(t * Math.PI - 0.5) * (0.4 + 1.1 * mood.loud) * mood.life,
      sway = Math.sin((t / 8) * Math.PI * 2),
      air = Math.sin(t * 0.7),
      // Now and then he looks at his hand on the neck, else down or over to her.
      looks = smoothstep(Math.sin((t / 16) * Math.PI * 2 + 0.8), 0.1, 0.5),
      over = smoothstep(Math.sin((t / 32) * Math.PI * 2 + 3.6), 0.55, 0.8);
    framed(
      guitar,
      vec(-0.129 + sway * 0.006, 0.749 + air * 0.002, 0.135),
      vec(0.92, 0.345 + sway * 0.01, 0.527),
      vec(-0.1, 0.482, 1),
    );
    const at = steps(NECK, bar, 0.09),
      lifts = Math.sin(Math.PI * clamp((bar - Math.floor(bar)) / 0.09, 0, 1)),
      body = (x: number, y: number, z: number) => along(guitar, x, y, z),
      // The hand hardly moves; it only gives a little with thumb and fingers.
      gives = pluck(4, half) * 0.004 - (pluck(0, half) + pluck(1, half) + pluck(2, half)) * 0.003;
    const left: Arm = {
        ...ARM,
        to: on(guitar, 0, at * 1.08, 0.09).add(body(0.045, -0.093, -0.049 + 0.016 * lifts)),
        held: facing(body(0.034, 0.186, 1.68), body(-1.071, -0.062, -0.272)),
        elbow: vec(1.477, -0.899, 0.563),
      },
      right: Arm = {
        ...ARM,
        to: on(guitar, -0.026, 0.168, 0.108).add(body(gives, 0, 0.093 + Math.abs(gives) * 0.6)),
        held: facing(body(0.534, 0.926, -0.365), body(-0.798, -2.168, -1.17)),
        elbow: vec(-1.659, -0.513, -0.385),
      };
    return {
      hips: vec(sway * 0.008, seat + LAP, 0),
      pelvis: turn(-2, 0, sway * 1.4),
      spine: turn(5 + nod * 0.4, -2, -sway * 0.8),
      chest: turn(5 + nod * 0.6 + air, -3 + sway, sway * 0.6),
      neck: turn(5 + nod, lerp(lerp(2, 16, looks), 14, over), sway * 2),
      head: turn(
        lerp(lerp(7, 13, looks), 0, over) + nod * 1.6,
        lerp(lerp(0, 16, looks), 22, over),
        lerp(sway * 3, 7, looks),
      ),
      feet: feet(0.115, 0.36, 11 * mood.life * Math.max(0, Math.cos(t * Math.PI * 2))),
      arms: [left, right],
    };
  };
  return {
    play,
    guitar,
    after(t: number) {
      const half = t * 2,
        bar = t / 4,
        lifts = Math.sin(Math.PI * clamp((bar - Math.floor(bar)) / 0.09, 0, 1)),
        press = (finger: number) => {
          const down = (q: number) =>
              HOLD[euclideanModulo(Math.floor(q / 8), 4)][finger][euclideanModulo(q, 8)] === 'x'
                ? 1
                : 0,
            q = Math.floor(half + 0.3);
          return lerp(down(q - 1), down(q), ease((half + 0.3 - q) / 0.35)) * (1 - 0.8 * lifts);
        };
      one.fingers('Left', [...[0, 1, 2, 3].map((f) => bend(UP, DOWN, press(f))), [6, 26, 22]]);
      one.fingers('Right', [
        ...[0, 1, 2].map((f): Bent => {
          const k = pluck(f, half);
          return [34 + f * 4 + k * 15, 34 + k * 24, 20 + k * 12];
        }),
        [36, 40, 26],
        [4 + pluck(4, half) * 12, 8 + pluck(4, half) * 22, 8],
      ]);
    },
  };
}
const ARM: Arm = { swing: 3, out: 24, bend: 14 };

/** What she sings: when each note begins, how long it lasts (in beats) and how wide it opens her mouth. */
const SONG = [
  [0, 0.9, 0.55],
  [1, 0.45, 0.4],
  [1.5, 0.45, 0.65],
  [2, 2.2, 0.9],
  [5, 0.45, 0.45],
  [5.5, 0.45, 0.6],
  [6, 1.6, 0.75],
  [8.5, 0.45, 0.5],
  [9, 0.9, 0.7],
  [10, 0.45, 0.45],
  [10.5, 0.95, 0.65],
  [11.5, 3, 1],
  [16, 0.45, 0.4],
  [16.5, 0.45, 0.55],
  [17, 0.95, 0.7],
  [18, 2, 0.8],
  [21, 0.7, 0.5],
  [21.75, 0.7, 0.6],
  [22.5, 1, 0.55],
  [24, 0.45, 0.5],
  [24.5, 0.95, 0.75],
  [25.5, 0.45, 0.5],
  [26, 3.6, 0.95],
];
const LENGTH = 32;
function singer(one: Person, seat: number, mood: Mood) {
  let open = 0,
    /** How much she puts into it: rises with the long notes, and sinks as she breathes. */
    soul = 0;
  const sung = (t: number) => {
    const now = euclideanModulo(t, LENGTH),
      note = SONG.find(([from, long_]) => now >= from && now < from + long_);
    if (!note) return { wide: 0, long: 0 };
    const u = (now - note[0]) / note[1];
    return {
      wide: note[2] * smoothstep(u, 0, 0.12) * (1 - 0.65 * smoothstep(u, 0.7, 1)),
      long: note[1] > 1.4 ? smoothstep(now - note[0], 0.1, 0.9) : 0,
    };
  };
  const play: Play = (t, dt) => {
    const heard = mood.voice,
      { wide, long: held } =
        mood.life < 0.5
          ? { wide: 0, long: 0 }
          : heard === null
            ? sung(t)
            : { wide: heard, long: heard > 0.35 ? smoothstep(mood.loud, 0.35, 0.8) : 0 },
      shake = held * Math.sin(t * 27) * 0.05;
    open += (wide + shake - open) * (1 - Math.exp(-dt * 20));
    soul += (held - soul) * (1 - Math.exp(-dt * 2.6));
    // Before the next words she draws breath.
    const breath =
        mood.life < 0.5 || heard !== null
          ? mood.soon
            ? 1
            : 0
          : smoothstep(
              Math.min(
                ...SONG.map(([from]) => euclideanModulo(from - t, LENGTH)).filter((d) => d > 0.02),
                1,
              ),
              0.7,
              0.1,
            ) * (wide ? 0 : 1),
      sway = Math.sin((t / 4) * Math.PI * 2),
      late = Math.sin((t / 4) * Math.PI * 2 - 0.7),
      slow = Math.sin((t / 16) * Math.PI * 2);
    const hand = vec(
      -0.17 - 0.1 * soul,
      seat + 0.2 + 0.3 * soul + 0.012 * late,
      0.25 + 0.04 * soul,
    );
    return {
      hips: vec(sway * 0.012, seat + LAP, 0.015),
      pelvis: turn(2, sway * 1.5, sway * 2.4),
      spine: turn(3 - soul * 4 - breath * 2, sway, -sway * 1.4),
      chest: turn(3 - soul * 5 - breath * 4, late * 2, -late * 1.6),
      neck: turn(2 + soul * -3, late * 3 + slow * 3, late * 2),
      head: turn(3 - soul * 9 + open * -3, late * 4 + slow * 4, late * 3.5 + slow * 2),
      feet: feet(0.1, 0.35, 8 * mood.life * Math.max(0, Math.cos(t * Math.PI))),
      arms: [
        // The left one holds the stand.
        {
          ...ARM,
          to: vec(0.225, 0.79, 0.375),
          held: facing(vec(-0.05, 0.1, 1), vec(-1, 0, -0.1)),
          elbow: vec(0.8, -0.9, 0),
        },
        // The right one lies in her lap and goes up with the long notes.
        {
          ...ARM,
          to: hand,
          held: facing(vec(0.5, -0.25, 0.85), vec(0.1, -1, -0.15)).slerp(
            facing(vec(-0.35, 0.55, 0.8), vec(0.35, 0.75, -0.4)),
            ease(soul),
          ),
          elbow: vec(-0.8, -0.7, -0.3),
          curl: lerp(12, 20, soul),
        },
      ],
    };
  };
  /** A loose hand: every finger bent a little more than the one before, and none like the other. */
  const lie = (x: number, apart: number): Bent => [x * 0.7, x * 1.2, x * 0.8, apart];
  return {
    play,
    after() {
      one.fingers('Left', [
        [50, 66, 48],
        [53, 70, 50],
        [56, 74, 52],
        [60, 76, 52],
        [16, 34, 28],
      ]);
      one.fingers('Right', [lie(12, 6), lie(17, 2), lie(21, -2), lie(25, -6), [4, 14, 10]]);
    },
    face: () => ({ shut: soul > 0.5 ? 1 : 0, open: clamp(open, 0, 1) }),
  };
}

/** The cello: long strokes to and fro, each its own length, over the strings; the left hand up and down. */
const BOWS = [
  [0, 2],
  [2, 1],
  [3, 1],
  [4, 3],
  [7, 1],
  [8, 2],
  [10, 2],
  [12, 1],
  [13, 1],
  [14, 2],
];
/** The finger that sounds, beat by beat; -1 is the open string. */
const STOPS = [0, 2, 3, 1, -1, 0, 1, 3, 2, -1, 3, 0, 2, 3, -1, 2];
function cellist(
  one: Person,
  seat: number,
  cello: THREE.Object3D,
  bow: THREE.Object3D,
  mood: Mood,
) {
  const SIZE = 0.76,
    /** How high the body of the cello hangs, and the pin it stands on. */
    FOOT = 0.31,
    pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0035, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: '#8d8f92', roughness: 0.3, metalness: 0.7 }),
    ),
    holder = new THREE.Group();
  holder.scale.setScalar(SIZE);
  pin.position.set(0, -FOOT / 0.95 / SIZE + 0.1, 0.069);
  pin.castShadow = true;
  holder.add(cello, pin);
  bow.scale.setScalar(0.92);
  one.root.add(holder, bow);
  const play: Play = (t) => {
    const now = euclideanModulo(t, 16),
      i = BOWS.findIndex(([from, long_]) => now < from + long_),
      [from, long_] = BOWS[i],
      u = (now - from) / long_,
      // The bow runs evenly and only slows where it turns.
      run = lerp(u, ease(u), 0.7),
      stroke = i % 2 ? 1 - run : run,
      way = i % 2 ? -1 : 1,
      moving = Math.sin(Math.PI * u) ** 0.6 * mood.life,
      cord = steps([-1, 0.2, 0.2, 1, 0.4, -0.4, -1, 0.3], t / 2, 0.16),
      // Loud music takes long strokes, quiet music short ones.
      long = 0.62 + 0.38 * mood.loud,
      lean = (stroke - 0.5) * 2 * long,
      slow = Math.sin((t / 16) * Math.PI * 2),
      air = Math.sin(t * 0.8);
    framed(
      holder,
      vec(-0.05 + slow * 0.004, FOOT, 0.325),
      vec(0.31 + slow * 0.012, 0.93, -0.17),
      vec(-0.05, 0.2, 1),
    );
    const n = along(holder, 0, 0, 1),
      across = along(holder, 1, 0, 0)
        .applyAxisAngle(along(holder, 0, 1, 0), -cord * 0.2)
        .normalize(),
      touch = on(holder, cord * 0.018, 0.215 * 2.12, 0.1125 * 2.12),
      reach = lerp(0.13, 0.37, 0.5 + (stroke - 0.5) * long),
      up = across.clone().cross(n).negate().normalize(),
      front = across.clone().cross(up).normalize();
    // The hair of the bow lies on the string: its stick looks away from the cello.
    const out = front.dot(n) > 0 ? front : front.negate();
    bow.position
      .copy(touch)
      .addScaledVector(across, -reach)
      .addScaledVector(out, 0.019 + 0.02 * (1 - mood.life));
    bow.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(out, across, out.clone().cross(across)),
    );
    const neck = steps([0.45, 0.43, 0.39, 0.44, 0.455, 0.405, 0.375, 0.42], t / 2, 0.2),
      // Long notes tremble under the finger.
      shake = Math.sin(t * 25) * 0.0045 * moving,
      fret = on(holder, 0, (neck + shake) * 2.12, 0.105 * 2.12),
      ch = (x: number, y: number, z: number) => along(holder, x, y, z),
      // The hand lies over the stick at its heel, knuckles up and turned in towards the tip: four
      // fingers hang down in front of it, and the thumb is bent against it from behind.
      grip = across
        .clone()
        .multiplyScalar(0.6)
        .addScaledVector(ch(0, 1, 0), -1)
        .addScaledVector(out, 0.354)
        .normalize();
    return {
      hips: vec(slow * 0.006, seat + LAP, 0.02),
      pelvis: turn(4, -lean * 1.2, lean * 1.4),
      spine: turn(8 + air * 0.4, 3 - lean * 3, lean * 1.2),
      chest: turn(7 + air * 0.6, 4 - lean * 5, lean * 0.8),
      neck: turn(0, -9 + lean * 1.5, -4),
      head: turn(4 + moving * 1.5, -13 + lean * 3 + slow * 4, -8 + slow * 3),
      feet: feet(0.27, 0.3, 0, 24),
      arms: [
        {
          ...ARM,
          to: fret.clone().add(ch(0.076, 0.063, -0.051)),
          held: facing(ch(-0.46, 0.003, 1.106), ch(-1.989, -0.182, -1.736)),
          elbow: vec(8.32, -1.581, 1.241),
        },
        {
          ...ARM,
          to: bow.position
            .clone()
            .addScaledVector(across, 0.05)
            .addScaledVector(out, 0.02)
            .addScaledVector(grip, -0.09),
          // The wrist goes ahead of the hand as the bow turns.
          held: facing(grip, out.clone().negate()).multiply(turn(0, 0, way * moving * 7)),
          elbow: vec(-0.704, 1.808, -2.504),
          curl: 26,
        },
      ],
    };
  };
  return {
    play,
    after(t: number) {
      const q = Math.floor(t + 0.15),
        note = (n: number) => STOPS[euclideanModulo(n, STOPS.length)],
        now = ease((t + 0.15 - q) / 0.3),
        // All fingers up to the one that sounds stand on the string, the others wait above it.
        down = (f: number) => lerp(f <= note(q - 1) ? 1 : 0, f <= note(q) ? 1 : 0, now),
        shake = Math.sin(t * 25) * 3;
      one.fingers('Left', [
        ...[0, 1, 2, 3].map((f): Bent => {
          const [a, b, c] = bend([16, 50, 28], [42, 58, 34], down(f));
          return [a, b + shake * down(f), c, (1.5 - f) * 5];
        }),
        [6, 26, 22],
      ]);
      // On the bow: round and loose, the first a little ahead, the thumb bent against them.
      one.fingers('Right', [
        [14, 34, 22, 7],
        [22, 36, 24, 1],
        [25, 36, 24, -2],
        [20, 34, 24, -7],
        [14, 38, 34],
      ]);
    },
  };
}

// ---- together

export function musicians(
  stage: {
    metal: THREE.Material;
    floor: number;
    cello: THREE.Object3D;
    bow: THREE.Object3D;
  },
  still: boolean,
  coarse: boolean,
) {
  const group = new THREE.Group(),
    glows = { value: 0.12 },
    band: { one: Person; run(t: number, dt: number): void }[] = [],
    mood: Mood = { life: 0, loud: 0.6, voice: null, soon: false, clock: 0 };
  let song = { playing: false, time: () => 0 },
    rhythm: Rhythm | null = null,
    /** From the beats of the song to their own count: whole bars, so that a song joins in anywhere. */
    ahead: number | null = null;
  let asked = false,
    gone = false,
    t = 3.1;
  const load = async (prepare: (o: THREE.Object3D) => Promise<unknown>) => {
    const [woman, man, other] = await Promise.all([fetchLuna(), fetchLuna(MAN), fetchLuna(MAN)]);
    if (gone) return;
    const seated = (one: Person, { x, z, way }: (typeof PLACES)['cello']) => {
        one.root.position.set(x, stage.floor, z);
        one.root.rotation.y = way;
        group.add(one.root);
      },
      add = (
        one: Person,
        place: (typeof PLACES)['cello'],
        how: { play: Play; after(t: number): void; face?(): { shut: number; open: number } },
        /** Which way each of the other two sits. */
        eyes: [number, number],
        shut: (t: number) => number = () => 0,
      ) => {
        seated(one, place);
        const seat = { y: place.y, edge: -0.23, half: 0.3 },
          unit = vec(1, 1, 1),
          up = vec(0, 1, 0),
          world = (p: THREE.Vector3) => p.applyAxisAngle(up, place.way).add(one.root.position);
        band.push({
          one,
          run(t, dt) {
            one.body.set(resting(how.play(t, dt), mood, eyes[0], eyes[1], place.x * 5));
            one.arms();
            how.after(t);
            const face = how.face?.() ?? { shut: shut(t), open: 0 };
            one.wake(dt, face.shut, face.open);
            one.loose.sits(seat, unit);
            one.loose.run(
              dt,
              world(one.body.head()),
              world(one.body.hips.position.clone()),
              place.way,
              0,
            );
          },
        });
      };
    const she = person(
        woman,
        {
          face: SINGER,
          shirt: '#d9c7a6',
          trousers: '#e6dcd2',
          shoes: '#ffffff',
          hair: '#ffcfae',
          shine: 2,
          without: /Bingkai|Lensa|Jepit/,
          shape: short,
        },
        glows,
      ),
      he = person(
        man,
        {
          face: GUITARIST,
          shirt: '#65784c',
          trousers: '#ffffff',
          shoes: '#c9a27c',
          hair: '#ffe9d8',
          shine: 2.6,
          head: 0.92,
          // Under the cap it lies flat.
          shape: (p) => {
            if (p.y < 1.5 + 0.07 * p.z) return;
            const c = vec(0, 1.47, 0),
              d = p.clone().sub(c),
              most = 0.2;
            if (d.length() > most) p.copy(c).add(d.setLength(most));
          },
        },
        glows,
      ),
      third = person(
        other,
        {
          face: CELLIST,
          shirt: '#7d93a8',
          trousers: '#fff0dc',
          shoes: '#6a5a50',
          hair: '#ffffff',
          shine: 1,
          head: 0.92,
          without: /Rambut/,
          buzz: coarse ? 5 : 7,
        },
        glows,
      ),
      cap = beanie(),
      glasses = spectacles();
    lit(cap.material, glows);
    he.wear(cap);
    third.wear(glasses);
    add(she, PLACES.sings, singer(she, PLACES.sings.y, mood), [-32, 38]);
    const strums = guitarist(he, PLACES.guitar.y, mood),
      wood = new THREE.Mesh(acoustic(coarse ? 14 : 22), stage.metal);
    wood.castShadow = true;
    strums.guitar.add(wood);
    add(he, PLACES.guitar, strums, [30, 40], (t) => (Math.sin(t / 7) > 0.2 ? 0.33 : 0));
    add(
      third,
      PLACES.cello,
      cellist(third, PLACES.cello.y, stage.cello, stage.bow, mood),
      [-38, -28],
      (t) => (Math.sin(t / 5 + 1) > 0.35 ? 1 : 0.33),
    );
    for (const { run } of band) run(t, 0.016);
    await prepare(group).catch(() => {});
  };
  return {
    group,
    /** Fetches them, once; without them the stage stays empty. */
    wake(prepare: (o: THREE.Object3D) => Promise<unknown>) {
      if (asked) return;
      asked = true;
      load(prepare).catch(() => {});
    },
    get here() {
      return band.length > 0;
    },
    run(dt: number) {
      if (still) return;
      const step = Math.min(dt, 0.1),
        soft = (now: number, to: number, quick: number) =>
          now + (to - now) * (1 - Math.exp(-step * quick));
      mood.clock += step;
      mood.life = soft(mood.life, song.playing ? 1 : 0, song.playing ? 4 : 3);
      if (mood.life > 0.9995) mood.life = 1;
      if (rhythm && song.playing) {
        const time = song.time(),
          { beat, tempo } = beatAt(rhythm, time);
        // A song that has just begun, or was wound on: they fall in at the nearest place of the bar.
        if (ahead === null || Math.abs(beat + ahead - t) > 2.5)
          ahead = Math.round((t - beat) / 4) * 4;
        const off = beat + ahead - t;
        t += Math.max(0.15 * tempo * step, tempo * step + off * (1 - Math.exp(-step * 7)));
        mood.loud = soft(mood.loud, valueAt(rhythm.loud, rhythm.rate, time), 3);
        mood.voice = valueAt(rhythm.voice, rhythm.rate, time + 0.04);
        mood.soon = mood.voice < 0.12 && valueAt(rhythm.voice, rhythm.rate, time + 0.4) > 0.3;
      } else {
        ahead = null;
        t += step * TEMPO * mood.life;
        mood.loud = soft(mood.loud, 0.6, 2);
        mood.voice = null;
        mood.soon = false;
      }
      for (const { run } of band) run(t, Math.max(dt, 1e-3));
    },
    /** Whether a song is on, and how far it is. */
    along(now: { playing: boolean; time: () => number }) {
      song = now;
    },
    /** Its beats; null while nobody knows them. */
    hears(now: Rhythm | null) {
      rhythm = now;
      ahead = null;
    },
    /** For looking at them at one moment. */
    at(now: number) {
      t = now;
      for (const { run } of band) run(t, 0.016);
    },
    dispose() {
      gone = true;
      for (const { one } of band) one.dispose();
    },
  };
}
