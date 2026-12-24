import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';

// The place to stay in the library: an armchair under a woollen blanket, an old floor lamp beside
// it and a round carpet below. The blanket was draped by scripts/drape-blanket.mjs.

const NX = 63,
  NY = 91;

const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/** Cream wool with broad rust and moss stripes, woven thread by thread. */
const wool = () =>
  paint(512, 704, (x) => {
    const stripe = (at: number, size: number, tone: string) => {
      x.fillStyle = tone;
      x.fillRect(0, at, 512, size);
      x.fillRect(0, 704 - at - size, 512, size);
    };
    x.fillStyle = '#d9c8a6';
    x.fillRect(0, 0, 512, 704);
    stripe(54, 46, '#8d3f28');
    stripe(110, 10, '#8d3f28');
    stripe(130, 26, '#4c5a3f');
    stripe(166, 6, '#c08a3e');
    stripe(250, 10, '#8d3f28');
    stripe(270, 6, '#c08a3e');
    const random = dice(31);
    for (let j = 0; j < 704; j += 4)
      for (let i = (j / 4) % 2 ? 0 : 3; i < 512; i += 6) {
        x.fillStyle = random() > 0.5 ? 'rgba(255,244,215,.17)' : 'rgba(40,22,8,.2)';
        x.fillRect(i, j, 4, 3);
      }
  });

/** An old round carpet: rings of ornament around a rosette, worn paler towards the middle. */
const carpet = () =>
  paint(1024, 1024, (x) => {
    const C = 512,
      ring = (r: number, tone: string) => {
        x.fillStyle = tone;
        x.beginPath();
        x.arc(C, C, r, 0, Math.PI * 2);
        x.fill();
      },
      around = (count: number, r: number, draw: (i: number) => void, turn = 0) => {
        for (let i = 0; i < count; i++) {
          x.save();
          x.translate(C, C);
          x.rotate(((i + turn) / count) * Math.PI * 2);
          x.translate(0, -r);
          draw(i);
          x.restore();
        }
      },
      petal = (w: number, h: number, tone: string) => {
        x.fillStyle = tone;
        x.beginPath();
        x.moveTo(0, h / 2);
        x.bezierCurveTo(w, h / 4, w / 2, -h / 2, 0, -h / 2);
        x.bezierCurveTo(-w / 2, -h / 2, -w, h / 4, 0, h / 2);
        x.fill();
      },
      dot = (r: number, tone: string) => {
        x.fillStyle = tone;
        x.beginPath();
        x.arc(0, 0, r, 0, Math.PI * 2);
        x.fill();
      },
      red = '#74261f',
      deep = '#4a1716',
      sand = '#c9ab78',
      blue = '#27384a',
      moss = '#5b6342';
    // The fringe.
    x.strokeStyle = '#cdbb95';
    x.lineWidth = 3.4;
    around(300, 482, (i) => {
      x.beginPath();
      x.moveTo(0, 14);
      x.lineTo(Math.sin(i * 2.3) * 4, -24 + Math.sin(i * 5.1) * 5);
      x.stroke();
    });
    ring(482, deep);
    ring(468, sand);
    ring(460, blue);
    around(48, 432, () => petal(17, 40, sand));
    around(48, 432, () => petal(9, 24, red), 0);
    around(48, 418, () => dot(4, sand), 0.5);
    ring(400, sand);
    ring(393, red);
    around(24, 340, () => petal(38, 86, moss));
    around(24, 340, () => petal(25, 62, sand));
    around(24, 340, () => petal(13, 38, blue));
    around(24, 330, () => petal(12, 60, sand), 0.5);
    around(24, 372, () => dot(8, sand), 0.5);
    ring(282, sand);
    ring(275, deep);
    around(36, 255, () => dot(7, sand));
    ring(236, sand);
    ring(230, blue);
    around(16, 176, () => petal(38, 100, sand));
    around(16, 176, () => petal(26, 76, red));
    around(16, 200, () => dot(6, sand), 0.5);
    ring(118, sand);
    ring(112, red);
    around(12, 64, () => petal(24, 84, sand));
    around(12, 64, () => petal(13, 56, moss));
    ring(24, sand);
    ring(15, deep);
    // Threads, and the wear of many feet.
    const random = dice(5);
    x.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 26000; i++) {
      x.fillStyle = random() > 0.45 ? 'rgba(20,8,4,.16)' : 'rgba(235,214,170,.13)';
      x.fillRect(random() * 1024, random() * 1024, 2 + random() * 5, 2);
    }
    for (let i = 0; i < 34; i++) {
      const a = random() * 7,
        r = Math.sqrt(random()) * 400,
        s = 40 + random() * 90,
        g = x.createRadialGradient(0, 0, 0, 0, 0, s);
      g.addColorStop(0, 'rgba(190,165,125,.17)');
      g.addColorStop(1, 'rgba(190,165,125,0)');
      x.save();
      x.translate(C + Math.cos(a) * r, C + Math.sin(a) * r);
      x.fillStyle = g;
      x.fillRect(-s, -s, s * 2, s * 2);
      x.restore();
    }
  });

function blanket(done: () => void) {
  const g = new THREE.BufferGeometry(),
    m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ map: wool(), roughness: 1, side: THREE.DoubleSide }),
    );
  m.visible = false;
  m.castShadow = m.receiveShadow = true;
  void fetch('/gallery/library/blanket.bin?v=1')
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('blanket'))))
    .then((data) => {
      const knots = Float32Array.from(new Int16Array(data), (v) => v / 1e4),
        at = [...knots],
        uv: number[] = [],
        index: number[] = [];
      for (let j = 0; j < NY; j++)
        for (let i = 0; i < NX; i++) {
          uv.push(i / (NX - 1), j / (NY - 1));
          if (i < NX - 1 && j < NY - 1) {
            const k = j * NX + i;
            index.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1);
          }
        }
      // Tassels along both short sides: they hang on the way the cloth was going.
      const p = new THREE.Vector3(),
        q = new THREE.Vector3(),
        side = new THREE.Vector3();
      for (const [row, before] of [
        [0, 2],
        [NY - 1, NY - 3],
      ])
        for (let i = 0; i < NX - 1; i++) {
          const k = (row * NX + i) * 3;
          p.fromArray(knots, k);
          q.fromArray(knots, (before * NX + i) * 3);
          side.fromArray(knots, k + 3).sub(p);
          const way = p.clone().sub(q).normalize();
          way.y -= 0.9;
          way.normalize().multiplyScalar(0.055 + (i % 3) * 0.006);
          const n = at.length / 3;
          for (const [s, t] of [
            [0.1, 0],
            [0.75, 0],
            [0.62, 1],
            [0.2, 1],
          ]) {
            const one = p.clone().addScaledVector(side, s).addScaledVector(way, t);
            at.push(one.x, Math.max(0.006, one.y), one.z);
            uv.push(0.5, 0.45);
          }
          index.push(n, n + 1, n + 2, n, n + 2, n + 3);
        }
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      m.visible = true;
      done();
    })
    .catch(() => {});
  return m;
}

/** Faces +z. `done`: the blanket has arrived. */
export function armchair(wood: THREE.Material, done: () => void) {
  const group = new THREE.Group(),
    leather = new THREE.MeshStandardMaterial({ color: 0x5c3019, roughness: 0.5 }),
    part = (
      x: number,
      y: number,
      z: number,
      half: [number, number, number],
      r: number,
      tilt = 0,
    ) => {
      const g = new RoundedBoxGeometry(half[0] * 2, half[1] * 2, half[2] * 2, 6, r);
      return g.rotateX(tilt).translate(x, y, z);
    },
    // The very shapes the blanket fell on.
    body = new THREE.Mesh(
      mergeGeometries([
        part(0, 0.3, 0.05, [0.34, 0.16, 0.37], 0.08),
        part(0, 0.7, -0.37, [0.44, 0.5, 0.11], 0.1, -0.17),
        part(-0.41, 0.36, 0.02, [0.095, 0.27, 0.4], 0.09),
        part(0.41, 0.36, 0.02, [0.095, 0.27, 0.4], 0.09),
      ]),
      leather,
    );
  body.castShadow = body.receiveShadow = true;
  group.add(body, blanket(done));
  for (const x of [-0.38, 0.38])
    for (const z of [-0.3, 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.018, 0.12, 12), wood);
      leg.position.set(x, 0.06, z);
      group.add(leg);
    }
  // A cushion in the corner of the seat.
  const g = new THREE.SphereGeometry(1, 36, 24),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      square = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55,
      a = square(x),
      b = square(y),
      edge = Math.max(Math.abs(a), Math.abs(b));
    p.setXYZ(i, a * 0.2, b * 0.19, z * 0.085 * (1 - edge ** 6 * 0.7));
  }
  g.computeVertexNormals();
  const cushion = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({ color: 0x6b2f22, roughness: 1 }),
  );
  cushion.position.set(-0.1, 0.68, -0.11);
  cushion.rotation.set(-0.36, 0.12, -0.14);
  cushion.castShadow = cushion.receiveShadow = true;
  group.add(cushion);
  return group;
}

export function roundCarpet(r: number) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(r, 72),
    new THREE.MeshStandardMaterial({ map: carpet(), roughness: 1, alphaTest: 0.35 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/** Turned brass and a pleated silk shade with a fringe. The bulb burns at `bulb` above the floor. */
export function floorLamp(glow: THREE.Texture) {
  const group = new THREE.Group(),
    brass = new THREE.MeshStandardMaterial({ color: 0x9a7440, roughness: 0.32, metalness: 0.85 }),
    lathe = (points: [number, number][], m: THREE.Material, around = 40) => {
      const one = new THREE.Mesh(
        new THREE.LatheGeometry(
          points.map(([x, y]) => new THREE.Vector2(x, y)),
          around,
        ),
        m,
      );
      group.add(one);
      return one;
    };
  const stem = lathe(
    [
      [0, 0],
      [0.17, 0],
      [0.175, 0.015],
      [0.16, 0.035],
      [0.08, 0.05],
      [0.045, 0.075],
      [0.03, 0.11],
      [0.045, 0.14],
      [0.024, 0.17],
      [0.014, 0.24],
      [0.013, 0.7],
      [0.028, 0.73],
      [0.036, 0.77],
      [0.024, 0.81],
      [0.013, 0.84],
      [0.012, 1.36],
      [0.026, 1.38],
      [0.012, 1.41],
      [0.01, 1.66],
      [0.02, 1.68],
      [0.012, 1.7],
      [0, 1.73],
    ],
    brass,
    24,
  );
  stem.castShadow = true;
  // The silk glows from within: brightest beside the bulb.
  const silk = paint(256, 128, (x) => {
      const g = x.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#8a4314');
      g.addColorStop(0.5, '#f0983c');
      g.addColorStop(0.85, '#d97a2c');
      g.addColorStop(1, '#7a3812');
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 64; i++) {
        x.fillStyle = i % 2 ? 'rgba(80,30,5,.22)' : 'rgba(255,235,190,.12)';
        x.fillRect(i * 4, 0, 2, 128);
      }
    }),
    shade = lathe(
      [
        [0.27, 1.27],
        [0.262, 1.3],
        [0.215, 1.38],
        [0.165, 1.48],
        [0.125, 1.57],
        [0.105, 1.63],
      ],
      new THREE.MeshBasicMaterial({ map: silk, side: THREE.DoubleSide }),
      64,
    );
  shade.geometry.computeVertexNormals();
  for (const [r, y] of [
    [0.27, 1.27],
    [0.105, 1.63],
  ]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 48), brass);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = y;
    group.add(hoop);
  }
  const threads = paint(512, 32, (x) => {
    for (let i = 0; i < 128; i++) {
      x.fillStyle = i % 2 ? '#c98a45' : '#a8692e';
      x.fillRect(i * 4, 0, 2.4, 24 + ((i * 7) % 8));
    }
  });
  const fringe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.268, 0.06, 48, 1, true),
    new THREE.MeshBasicMaterial({ map: threads, alphaTest: 0.4, side: THREE.DoubleSide }),
  );
  fringe.position.y = 1.238;
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: 0xffa550,
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.scale.setScalar(1.7);
  halo.position.y = 1.42;
  group.add(fringe, halo);
  return { group, brass, bulb: 1.36 };
}
