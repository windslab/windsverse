import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';

// The place to stay in the library: an armchair, a plain old floor lamp beside it and a
// round carpet below.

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

/** Cloth laid on from the nearest side, so that its weave is the same size everywhere. */
function weave(g: THREE.BufferGeometry) {
  const one = g.index ? g.toNonIndexed() : g,
    p = one.attributes.position,
    uv = new Float32Array(p.count * 2),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    const [x, y, z] = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)];
    for (let k = i; k < i + 3; k++) {
      const [u, v] =
        x > y && x > z
          ? [p.getZ(k), p.getY(k)]
          : y > z
            ? [p.getX(k), p.getZ(k)]
            : [p.getX(k), p.getY(k)];
      uv.set([u / 0.16, v / 0.16], k * 2);
    }
  }
  one.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return one;
}

/** Charcoal wool, light and dark threads crossing. */
const charcoal = () =>
  paint(256, 256, (x) => {
    const random = dice(64);
    x.fillStyle = '#7d8088';
    x.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 256; j += 2)
      for (let i = 0; i < 256; i += 2) {
        const v = random() * 0.6 + ((i + j) % 4 ? 0 : 0.18);
        x.fillStyle = random() > 0.42 ? `rgba(18,19,24,${v})` : `rgba(226,228,236,${v * 0.7})`;
        x.fillRect(i, j, random() > 0.6 ? 4 : 2, 2);
      }
  });

/**
 * A wing chair: a buttoned back between two wings, rolled arms, a loose piped cushion and turned
 * black legs. Faces +z.
 */
export function armchair() {
  const group = new THREE.Group(),
    map = charcoal(),
    cloth = new THREE.MeshStandardMaterial({ map, color: 0xb4bccb, roughness: 0.96 }),
    piping = new THREE.MeshStandardMaterial({ map, color: 0x747b88, roughness: 0.96 }),
    black = new THREE.MeshStandardMaterial({ color: 0x14130f, roughness: 0.35 }),
    low: THREE.BufferGeometry[] = [],
    high: THREE.BufferGeometry[] = [],
    cord: THREE.BufferGeometry[] = [];
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 1);
  const pipe = (points: THREE.Vector3[], closed: boolean, r = 0.0055) =>
      weave(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points, closed, 'centripetal'),
          points.length * 4,
          r,
          7,
          closed,
        ),
      ),
    body = (shape: THREE.Shape, deep: number, round: number) =>
      new THREE.ExtrudeGeometry(shape, {
        depth: deep - round * 2,
        bevelThickness: round,
        bevelSize: round,
        bevelOffset: -round,
        bevelSegments: 5,
        curveSegments: 20,
      }).translate(0, 0, round);

  // The frame under the seat, with a seam along its front.
  low.push(weave(new RoundedBoxGeometry(0.62, 0.2, 0.72, 4, 0.025).translate(0, 0.27, 0)));
  for (const y of [0.3, 0.19])
    cord.push(
      pipe(
        [-0.29, 0, 0.29].map((x) => new THREE.Vector3(x, y, 0.362)),
        false,
      ),
    );

  // Arms: a slim side that rolls outwards at the top. The front shows the roll, edged with cord.
  const arm = new THREE.Shape();
  arm.moveTo(0.285, 0.17);
  arm.lineTo(0.415, 0.17);
  arm.bezierCurveTo(0.425, 0.3, 0.4, 0.38, 0.425, 0.44);
  arm.bezierCurveTo(0.5, 0.45, 0.515, 0.55, 0.455, 0.605);
  arm.bezierCurveTo(0.4, 0.65, 0.29, 0.64, 0.285, 0.53);
  arm.closePath();
  const roll = body(arm, 0.76, 0.018).translate(0, 0, -0.37),
    edge = arm.getSpacedPoints(46).map((p) => new THREE.Vector3(p.x, p.y, 0.384));
  edge.pop();
  for (const side of [-1, 1]) {
    const one = roll.clone();
    if (side < 0) {
      // Mirrored: the triangles have to be turned round again.
      const flat = one.index ? one.toNonIndexed() : one,
        p = flat.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        p.setXYZ(i, -p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
        p.setXYZ(i + 1, -x, y, z);
        p.setX(i + 2, -p.getX(i + 2));
      }
      low.push(weave(toCreasedNormals(flat, 0.8)));
    } else low.push(weave(toCreasedNormals(one, 0.8)));
    cord.push(
      pipe(
        edge.map((p) => new THREE.Vector3(p.x * side, p.y, p.z)),
        true,
      ),
    );
  }

  // The cushion: full in the middle, with a cord around both edges.
  const seat = new RoundedBoxGeometry(0.57, 0.15, 0.66, 12, 0.035),
    q = seat.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i) / 0.285,
      z = q.getZ(i) / 0.33,
      full = (1 - x * x) * (1 - z * z);
    q.setY(i, q.getY(i) + (q.getY(i) > 0 ? 0.034 : -0.004) * full);
    q.setZ(i, q.getZ(i) + (z > 0.8 ? 0.014 * (1 - x * x) : 0));
  }
  seat.computeVertexNormals();
  low.push(weave(seat.translate(0, 0.445, 0.055)));
  for (const y of [0.51, 0.382]) {
    const loop: THREE.Vector3[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2,
        square = (v: number) => Math.sign(v) * Math.abs(v) ** 0.16,
        x = square(Math.cos(a)),
        z = square(Math.sin(a));
      loop.push(
        new THREE.Vector3(x * 0.281, y, 0.055 + z * 0.327 + (z > 0.8 ? 0.014 * (1 - x * x) : 0)),
      );
    }
    cord.push(pipe(loop, true));
  }

  // The back, measured from the seat up; it leans as one piece with the wings.
  const wide = 0.3,
    tall = 0.68,
    crown = (x: number) => tall - 0.03 * (x / wide) ** 2,
    back = new THREE.Shape();
  back.moveTo(-wide, -0.28);
  back.lineTo(wide, -0.28);
  back.lineTo(wide, crown(wide) - 0.03);
  back.quadraticCurveTo(wide, crown(wide), wide - 0.04, crown(wide - 0.04));
  back.quadraticCurveTo(0, tall + 0.03, -wide + 0.04, crown(wide - 0.04));
  back.quadraticCurveTo(-wide, crown(wide), -wide, crown(wide) - 0.03);
  back.closePath();
  high.push(weave(toCreasedNormals(body(back, 0.15, 0.045).translate(0, 0, -0.13), 0.9)));
  // Buttons in a lattice of diamonds pull the padding in, with soft folds from one to the next.
  const A = 0.142,
    B = 0.118,
    buttons: [number, number][] = [];
  for (let j = 0; j < 5; j++)
    for (let i = -2; i <= 2; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * A;
      if (Math.abs(x) < 0.23) buttons.push([x, 0.13 + j * B]);
    }
  const pad = new THREE.PlaneGeometry(wide * 2 - 0.02, 0.7, 90, 104).translate(0, 0.33, 0),
    v = pad.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = Math.min(v.getY(i), crown(x) - 0.004),
      s = x / A,
      t = (y - 0.13) / (B * 2),
      fold = Math.abs(Math.sin(Math.PI * (s + t)) * Math.sin(Math.PI * (s - t)));
    let near = 1;
    for (const [bx, by] of buttons) near = Math.min(near, Math.hypot(x - bx, y - by));
    const within =
        THREE.MathUtils.smoothstep(y, 0.02, 0.13) *
        THREE.MathUtils.smoothstep(crown(x) - y, 0.02, 0.1) *
        THREE.MathUtils.smoothstep(wide - Math.abs(x), 0.01, 0.07),
      rim =
        Math.min(1, (wide - Math.abs(x)) / 0.05) ** 0.5 * Math.min(1, (crown(x) - y) / 0.06) ** 0.5,
      full = 0.052 * (Number.isNaN(rim) ? 0 : rim),
      dent = 0.026 * Math.exp(-((near / 0.032) ** 2)) + 0.014 * (1 - fold ** 0.45);
    v.setXYZ(i, x, y, 0.004 + full - dent * within);
  }
  pad.computeVertexNormals();
  high.push(weave(pad));
  for (const [x, y] of buttons)
    high.push(
      weave(new THREE.SphereGeometry(0.0125, 16, 10).scale(1, 1, 0.5).translate(x, y, 0.027)),
    );
  // Wings: narrow above the arm, full at the height of the head.
  const wing = new THREE.Shape();
  wing.moveTo(-0.13, -0.05);
  wing.lineTo(0.12, -0.05);
  wing.bezierCurveTo(0.1, 0.12, 0.15, 0.24, 0.215, 0.37);
  wing.bezierCurveTo(0.275, 0.5, 0.25, 0.66, 0.13, 0.7);
  wing.bezierCurveTo(0.04, 0.72, -0.04, 0.7, -0.13, 0.66);
  wing.closePath();
  for (const side of [-1, 1]) {
    // Drawn from the side, then turned to face across and a little outwards.
    const one = body(wing, 0.095, 0.042).translate(0, 0, -0.0475);
    one.rotateY(-Math.PI / 2 + side * 0.2);
    one.translate(side * (wide + 0.052), 0, 0);
    high.push(weave(toCreasedNormals(one, 0.9)));
  }

  const add = (parts: THREE.BufferGeometry[], m: THREE.Material) => {
    const one = new THREE.Mesh(mergeGeometries(parts), m);
    one.castShadow = one.receiveShadow = true;
    return one;
  };
  const upper = add(high, cloth);
  upper.position.set(0, 0.47, -0.22);
  upper.rotation.x = -0.15;
  group.add(add(low, cloth), add(cord, piping), upper);
  const leg = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.019, 0],
      [0.021, 0.035],
      [0.016, 0.05],
      [0.03, 0.062],
      [0.036, 0.08],
      [0.03, 0.098],
      [0.018, 0.108],
      [0.03, 0.12],
      [0.038, 0.135],
      [0.038, 0.18],
      [0, 0.18],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    28,
  );
  for (const x of [-0.33, 0.33])
    for (const z of [-0.31, 0.32]) {
      const one = new THREE.Mesh(leg, black);
      one.position.set(x, 0, z);
      one.castShadow = true;
      group.add(one);
    }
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

/** An old reading lamp without frills: a slim brass pole and a plain linen shade. */
export function floorLamp(glow: THREE.Texture) {
  const group = new THREE.Group(),
    brass = new THREE.MeshStandardMaterial({ color: 0x8a6a3c, roughness: 0.38, metalness: 0.85 }),
    put = (g: THREE.BufferGeometry, m: THREE.Material, y: number, x = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, 0);
      group.add(one);
      return one;
    };
  put(new THREE.CylinderGeometry(0.15, 0.155, 0.018, 48), brass, 0.009).castShadow = true;
  put(new THREE.CylinderGeometry(0.014, 0.02, 0.05, 20), brass, 0.04);
  put(new THREE.CylinderGeometry(0.0095, 0.0095, 1.5, 14), brass, 0.77).castShadow = true;
  put(new THREE.CylinderGeometry(0.015, 0.015, 0.035, 16), brass, 0.92);
  put(new THREE.SphereGeometry(0.014, 16, 12), brass, 1.6);
  // Linen, lit from within: brightest around the bulb, with its weave showing.
  const linen = paint(256, 128, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#b98a52');
    g.addColorStop(0.55, '#f5c684');
    g.addColorStop(1, '#c08c50');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 128);
    const random = dice(8);
    for (let i = 0; i < 2600; i++) {
      x.fillStyle = random() > 0.5 ? 'rgba(90,45,10,.09)' : 'rgba(255,240,205,.1)';
      if (i % 2) x.fillRect(random() * 256, random() * 128, 1, 6 + random() * 12);
      else x.fillRect(random() * 256, random() * 128, 6 + random() * 14, 1);
    }
  });
  put(
    new THREE.CylinderGeometry(0.12, 0.2, 0.27, 56, 1, true),
    new THREE.MeshBasicMaterial({ map: linen, side: THREE.DoubleSide }),
    1.44,
  );
  for (const [r, y] of [
    [0.2, 1.305],
    [0.12, 1.575],
  ])
    put(new THREE.TorusGeometry(r, 0.0035, 8, 56).rotateX(Math.PI / 2), brass, y);
  // The little chain that switches it on.
  put(new THREE.CylinderGeometry(0.0018, 0.0018, 0.15, 6), brass, 1.25, 0.05);
  put(new THREE.SphereGeometry(0.008, 12, 8), brass, 1.172, 0.05);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: 0xffb066,
      opacity: 0.28,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.scale.setScalar(1.5);
  halo.position.y = 1.42;
  group.add(halo);
  return { group, brass, bulb: 1.4 };
}
