import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { dice } from './bookcase';
import { finished, Kit, WOOD_X, type Finish } from './cameras';
import { cord, pot as turnedPot } from './instruments';
import { GOODS, HALF, outward } from './member-plan';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// What members can earn, laid out on a plain table along the right-hand wall, and a mannequin of Luna
// in the T-shirt beside it. Blank mock-ups for now, until the drawings for them are ready. In its own
// frame the table stands against z = 0 and faces +z.

const PALETTE = {
  cream: 0xe9e3d5,
  black: 0x2a2826,
  green: 0x5d6b4a,
  maroon: 0x541a1d,
  sand: 0xc2a276,
  clay: 0xa85c3a,
};
const OAK: Finish = [0x8f6240, 0.5, 0, WOOD_X],
  PINE: Finish = [0xb08c63, 0.65, 0, WOOD_X];

export type Spot = { at: THREE.Vector3; w: number; h: number; from: THREE.Vector3 };

export function giftTable(coarse: boolean) {
  const group = new THREE.Group(),
    roll = dice(77),
    { long, high, deep } = GOODS,
    kit = new Kit(coarse ? 20 : 36),
    round = coarse ? 12 : 18,
    BRASS: Finish = [0xa98548, 0.3, 0.9],
    STEEL: Finish = [0xb9babb, 0.28, 0.92],
    matt = (color: number, rough = 0.55): Finish => [color, rough, 0],
    add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      group.add(one);
      return one;
    };
  group.position.set(HALF - 0.06, 0, GOODS.z);
  group.rotation.y = -Math.PI / 2;

  // ---- the table: a thick top on round legs, a shelf of slats underneath
  kit.box(OAK, long, 0.045, deep, 0, high - 0.045, deep / 2, 0.012);
  for (const x of [-1, 1])
    for (const z of [0.07, deep - 0.07])
      kit.add(
        new THREE.CylinderGeometry(0.024, 0.017, high - 0.045, 20),
        OAK,
        x * (long / 2 - 0.1),
        (high - 0.045) / 2,
        z,
      );
  for (let i = 0; i < 6; i++)
    kit.box(OAK, long - 0.18, 0.016, 0.05, 0, 0.2, 0.09 + i * 0.076, 0.004);

  const spots: Record<string, Spot> = {},
    spot = (id: string, x: number, y: number, z: number, w: number, h: number, steep = 0.45) =>
      (spots[id] = {
        at: new THREE.Vector3(x, y, z),
        w,
        h,
        from: new THREE.Vector3(0, steep, 1).normalize(),
      });
  /** An open box of thin boards, tilted towards the guest; `parts` compartments side by side. */
  const box = (x: number, w: number, d: number, h: number, parts: number, tilt: number) => {
    const at = new THREE.Matrix4()
        .makeTranslation(x, high + 0.004, deep * 0.52 + d / 2)
        .multiply(new THREE.Matrix4().makeRotationX(tilt)),
      board = (a: number, b: number, c: number, px: number, py: number, pz: number) =>
        kit.add(new THREE.BoxGeometry(a, b, c).translate(px, py, pz).applyMatrix4(at), PINE);
    board(w, 0.008, d, 0, 0.004, -d / 2);
    for (const z of [-0.004, -d + 0.004]) board(w, h, 0.008, 0, h / 2, z);
    for (let i = 0; i <= parts; i++)
      board(0.008, h, d - 0.016, (i / parts - 0.5) * (w - 0.008), h / 2, -d / 2);
    // What holds up its back.
    kit.box(PINE, w * 0.8, Math.sin(tilt) * d * 0.8, 0.02, x, high, deep * 0.52 - d * 0.3, 0.002);
    return at;
  };

  // ---- tumblers
  {
    const y = high + 0.022,
      colours = [PALETTE.black, PALETTE.cream, 0, PALETTE.green, PALETTE.maroon];
    colours.forEach((color, i) => {
      const x = 0.77 + (i - 2) * 0.132,
        z = deep * (i % 2 ? 0.36 : 0.6),
        paint: Finish = color ? matt(color, 0.42) : STEEL;
      pot(
        kit,
        paint,
        [
          [0, 0.002],
          [0.031, 0.002],
          [0.033, 0.006],
          [0.0335, 0.012],
          [0.0375, 0.12],
          [0.0425, 0.215],
          [0.043, 0.222],
        ],
        x,
        y,
        z,
      );
      pot(
        kit,
        STEEL,
        [
          [0.0432, 0.221],
          [0.0445, 0.224],
          [0.0445, 0.232],
          [0.043, 0.235],
        ],
        x,
        y,
        z,
      );
      pot(
        kit,
        matt(0x151614, 0.35),
        [
          [0.0425, 0.234],
          [0.0445, 0.237],
          [0.044, 0.251],
          [0.039, 0.256],
          [0.036, 0.252],
          [0, 0.252],
        ],
        x,
        y,
        z,
      );
      kit.box(matt(0x0c0d0c, 0.3), 0.03, 0.006, 0.014, x, y + 0.252, z + 0.018, 0.003);
      kit.add(
        new THREE.CylinderGeometry(0.0034, 0.0034, 0.34, 12).rotateZ(-0.09),
        i % 2 ? STEEL : BRASS,
        x + 0.006,
        y + 0.17 + 0.012,
        z - 0.014,
      );
    });
    // They stand on a low board of their own.
    kit.box(PINE, 0.74, 0.02, 0.36, 0.77, high, deep * 0.48, 0.006);
    spot('tumbler', 0.77, y + 0.14, deep * 0.48, 0.8, 0.42, 0.25);
  }

  // ---- stickers: four piles of blanks in a box
  {
    const forms: ((s: THREE.Shape, k: number) => void)[] = [
        (s, k) => void s.absarc(0, 0, 0.066 * k, 0, Math.PI * 2),
        (s, k) => {
          const [a, b, r] = [0.075 * k, 0.052 * k, 0.014 * k];
          s.absarc(a - r, b - r, r, 0, 1.571);
          s.absarc(-a + r, b - r, r, 1.571, 3.142);
          s.absarc(-a + r, -b + r, r, 3.142, 4.712);
          s.absarc(a - r, -b + r, r, 4.712, 6.283);
        },
        (s, k) => {
          for (let i = 0; i <= 60; i++) {
            const t = (i / 60) * Math.PI * 2,
              r = 0.066 * k * (1 + 0.13 * Math.sin(t * 3 + 0.5) + 0.05 * Math.sin(t * 5));
            s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r);
          }
        },
        (s, k) => {
          for (let i = 0; i <= 90; i++) {
            const t = (i / 90) * Math.PI * 2,
              r = 0.064 * k * (1 + 0.09 * Math.abs(Math.cos(t * 5)));
            s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r);
          }
        },
        (s, k) => {
          const [a, b, r] = [0.045 * k, 0.074 * k, 0.045 * k];
          s.absarc(0, b - r, a, 0, Math.PI);
          s.lineTo(-a, -b);
          s.lineTo(a, -b);
        },
      ],
      shades = [PALETTE.green, PALETTE.sand, PALETTE.clay, PALETTE.maroon],
      x0 = -0.32,
      at = box(x0, 0.6, 0.19, 0.06, 4, 0.42),
      pile = coarse ? 9 : 16;
    for (let i = 0; i < 4; i++)
      for (let n = 0; n < pile; n++) {
        const cut = (k: number, thick: number, finish: Finish, up: number, turn: number) => {
          const s = new THREE.Shape();
          forms[i](s, k);
          kit.add(
            new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 14 })
              .rotateZ(turn)
              .rotateX(-Math.PI / 2)
              .translate((i - 1.5) * 0.149, 0.01 + n * 0.0036 + up, -0.095)
              .applyMatrix4(at),
            finish,
          );
        };
        const turn = (roll() - 0.5) * (n === pile - 1 ? 0.1 : 0.5);
        cut(0.88, 0.0018, matt(0xf4f1ea, 0.4), 0, turn);
        if (n === pile - 1) cut(0.78, 0.0008, matt(shades[i], 0.4), 0.0018, turn);
      }
    spot('stiker', x0, high + 0.06, deep * 0.5, 0.72, 0.36, 0.95);
  }

  // ---- bookmarks: piles in a long box, their tassels hanging over its edge
  {
    const x0 = -0.87,
      at = box(x0, 0.34, 0.215, 0.05, 4, 0.42),
      shades = [PALETTE.cream, PALETTE.green, PALETTE.clay, PALETTE.sand],
      silks = [PALETTE.clay, PALETTE.sand, PALETTE.cream, PALETTE.maroon],
      pile = coarse ? 10 : 18,
      to = (x: number, y: number, z: number) =>
        new THREE.Vector3(x, y, z).applyMatrix4(at).toArray();
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.0835;
      for (let n = 0; n < pile; n++) {
        const s = new THREE.Shape(),
          hole = new THREE.Path(),
          [w, h, r] = [0.0275, 0.19, 0.007];
        s.absarc(w - r, h - r, r, 0, 1.571);
        s.absarc(-w + r, h - r, r, 1.571, 3.142);
        s.lineTo(-w, 0);
        s.lineTo(w, 0);
        hole.absarc(0, h - 0.016, 0.004, 0, Math.PI * 2);
        s.holes.push(hole);
        // The hole lies at the near end.
        kit.add(
          new THREE.ExtrudeGeometry(s, { depth: 0.0011, bevelEnabled: false, curveSegments: 5 })
            .translate(0, -h / 2, 0)
            .rotateZ(Math.PI + (roll() - 0.5) * 0.05)
            .rotateX(-Math.PI / 2)
            .translate(x, 0.009 + n * 0.0021, -0.108)
            .applyMatrix4(at),
          matt(shades[i], 0.65),
        );
      }
      const top = 0.012 + pile * 0.0021,
        silk = matt(silks[i], 0.8);
      cord(
        kit,
        silk,
        [
          to(x, top, -0.029),
          to(x + 0.004, 0.058, -0.012),
          to(x + 0.006, 0.052, 0.006),
          to(x + 0.007, 0.03, 0.012),
        ],
        0.0013,
      );
      const [a, b, c] = to(x + 0.007, 0.012, 0.014);
      pot(
        kit,
        silk,
        [
          [0, 0.02],
          [0.004, 0.018],
          [0.0045, 0.012],
          [0.0034, 0.009],
          [0.007, -0.022],
          [0, -0.022],
        ],
        a,
        b,
        c,
      );
    }
    spot('pembatas-buku', x0, high + 0.05, deep * 0.5, 0.5, 0.36, 0.95);
  }

  // ---- pins: a large jar full of them
  const JAR = { x: 0.2, z: deep * 0.5, r: 0.115, h: 0.27 };
  {
    const shades = [
        PALETTE.cream,
        PALETTE.black,
        PALETTE.green,
        PALETTE.maroon,
        PALETTE.sand,
        PALETTE.clay,
      ],
      o = new THREE.Object3D(),
      n = coarse ? 90 : 170;
    for (let i = 0; i < n; i++) {
      const r = i % 3 ? 0.019 : 0.024,
        // Those against the glass are the ones that are seen: most lie there, leaning on it.
        rim = i % 5 > 0,
        a = roll() * Math.PI * 2,
        far = rim ? JAR.r - 0.018 - roll() * 0.012 : Math.sqrt(roll()) * (JAR.r - 0.04),
        y = 0.018 + (i / n) ** 0.95 * JAR.h * 0.7 + (rim ? 0 : 0.012);
      o.position.set(JAR.x + Math.cos(a) * far, high + y, JAR.z + Math.sin(a) * far);
      o.rotation.set(
        rim ? Math.PI / 2 - 0.5 - roll() * 0.7 : (roll() - 0.5) * 0.9,
        rim ? Math.PI / 2 - a : roll() * 7,
        rim ? (roll() - 0.5) * 0.6 : (roll() - 0.5) * 0.9,
        'YXZ',
      );
      o.updateMatrix();
      const face = (points: number[][], f: Finish) =>
        kit.add(
          new THREE.LatheGeometry(
            points.map(([p, q]) => new THREE.Vector2(p * r, q)),
            round,
          ).applyMatrix4(o.matrix),
          f,
        );
      face(
        [
          [0.96, 0.001],
          [0.6, 0.0052],
          [0, 0.0066],
        ],
        matt(shades[(i * 7) % 6], 0.22),
      );
      face(
        [
          [0, -0.0015],
          [0.98, -0.0015],
          [1.02, 0],
          [0.95, 0.0014],
        ],
        i % 2 ? STEEL : BRASS,
      );
    }
    spot('pin', JAR.x, high + 0.15, JAR.z, 0.46, 0.44, 0.35);
  }
  const clear = new THREE.MeshStandardMaterial({
    color: 0xe4efe9,
    roughness: 0.05,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const jar = add(
    new THREE.LatheGeometry(
      [
        [0, 0.004],
        [JAR.r - 0.012, 0.004],
        [JAR.r, 0.016],
        [JAR.r, JAR.h - 0.05],
        [JAR.r - 0.02, JAR.h - 0.018],
        [JAR.r - 0.02, JAR.h],
        [JAR.r - 0.014, JAR.h + 0.004],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      coarse ? 32 : 56,
    ),
    clear,
    JAR.x,
    high,
    JAR.z,
  );
  jar.renderOrder = 4;
  jar.layers.set(1);
  // A stopper of cork.
  pot(
    kit,
    [0xb98f60, 0.95, 0, 6],
    [
      [0, -0.02],
      [JAR.r - 0.026, -0.02],
      [JAR.r - 0.022, 0.012],
      [JAR.r - 0.02, 0.034],
      [JAR.r - 0.026, 0.04],
      [0, 0.04],
    ],
    JAR.x,
    high + JAR.h,
    JAR.z,
  );

  // ---- the low round stand of the mannequin
  const LUNA = { x: -1.75, z: 0.42, foot: 0.12, tall: 1.4 };
  pot(
    kit,
    [0x8f6240, 0.5, 0, WOOD_X],
    [
      [0, 0],
      [0.36, 0],
      [0.365, 0.006],
      [0.365, LUNA.foot - 0.008],
      [0.357, LUNA.foot],
      [0, LUNA.foot],
    ],
    LUNA.x,
    0,
    LUNA.z,
  );
  spot('kaos', LUNA.x, LUNA.foot + 0.72, LUNA.z, 0.8, 1.35, 0.1);
  spot('hadiah', -0.45, 0.9, 0.3, long + 0.95, 1.5, 0.16);

  const goods = new THREE.Mesh(mergeGeometries(kit.parts)!, finished());
  goods.castShadow = goods.receiveShadow = true;
  group.add(goods);

  const hits = Object.entries(spots).map(([id, { at, w, h }]) => {
    const all = id === 'hadiah',
      m = add(
        new THREE.BoxGeometry(all ? long + 1.2 : w, h, all ? deep : 0.5),
        new THREE.MeshBasicMaterial({ visible: false }),
        at.x,
        at.y,
        all ? 0.2 : 0.32,
      );
    m.name = id;
    return m;
  });

  // ---- the mannequin: Luna's body and hair in one plain colour, dressed in the shirt of the house
  const plain = new THREE.MeshStandardMaterial({
      color: 0xc9bda9,
      emissive: 0x2b251e,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
    shirt = new THREE.MeshStandardMaterial({
      color: new THREE.Color(PALETTE.maroon).multiplyScalar(1.7),
      roughness: 0.95,
      side: THREE.DoubleSide,
    }),
    trousers = new THREE.MeshStandardMaterial({ color: 0xb7a88f, roughness: 0.92 });
  const figure = new THREE.Group();
  figure.position.set(LUNA.x, LUNA.foot, LUNA.z);
  figure.rotation.y = 0.32;
  group.add(figure);
  let asked = false,
    gone = false;
  const load = async () => {
    const from = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
      [body, head] = await Promise.all(
        ['/models/luna-guest.glb?v=1', '/models/luna-ps1.glb?v=7'].map((url) =>
          from.loadAsync(url),
        ),
      );
    if (gone) return;
    const root = body.scene,
      own = root.getObjectByName('Luna_Head'),
      hers = head.scene.getObjectByName('Luna_Head');
    // The body without a waistcoat is the one of the café's guests; the head is Luna's.
    if (own && hers) {
      own.parent!.add(hers);
      hers.position.copy(own.position);
      own.removeFromParent();
    }
    root.updateMatrixWorld(true);
    const parts = new Map<THREE.Material, THREE.BufferGeometry[]>(),
      v = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || /bow_ribbon|wristband|hair_clips/i.test(m.name)) return;
      const kind = /shirt|sleeve/i.test(m.name)
          ? shirt
          : /pants|hips|shin|pocket/i.test(m.name)
            ? trousers
            : plain,
        loose = /body_shirt/i.test(m.name),
        old = m.geometry,
        g = new THREE.BufferGeometry(),
        from = old.attributes.position,
        turned = old.attributes.normal,
        at = new Float32Array(from.count * 3),
        way = new Float32Array(from.count * 3),
        normal = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < from.count; i++) {
        v.fromBufferAttribute(from, i);
        if (loose) {
          // The hem falls outside the trousers, a little longer than on her.
          const low = THREE.MathUtils.smoothstep(0.34 - v.y, 0, 0.24);
          v.set(v.x * (1 + 0.24 * low), v.y - 0.02 * low, v.z * (1 + 0.3 * low));
        }
        v.applyMatrix4(m.matrixWorld).toArray(at, i * 3);
        v.fromBufferAttribute(turned, i)
          .applyMatrix3(normal)
          .normalize()
          .toArray(way, i * 3);
      }
      g.setAttribute('position', new THREE.BufferAttribute(at, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(way, 3));
      g.setIndex(old.index ? Array.from(old.index.array) : null);
      parts.set(kind, [...(parts.get(kind) ?? []), old.index ? g.toNonIndexed() : g]);
    });
    const bounds = new THREE.Box3(),
      made = [...parts].map(([m, list]) => {
        const g = mergeGeometries(list)!;
        g.computeBoundingBox();
        bounds.union(g.boundingBox!);
        return new THREE.Mesh(g, m);
      }),
      k = LUNA.tall / (bounds.max.y - bounds.min.y);
    for (const one of made) {
      one.scale.setScalar(k);
      one.position.y = -bounds.min.y * k;
      one.castShadow = true;
      // The strands of her hair would shade each other in stripes.
      one.receiveShadow = one.material !== plain;
      figure.add(one);
    }
  };
  return {
    group,
    spots,
    hits,
    /** Fetches the mannequin, once; without it the stand stays empty. */
    wake() {
      if (asked) return;
      asked = true;
      load().catch(() => {});
    },
    dispose() {
      gone = true;
    },
    shiny: [
      [goods.material as THREE.MeshStandardMaterial, 0.4],
      [clear, 1.1],
      [plain, 0.15],
    ] as [THREE.MeshStandardMaterial, number][],
  };
}
