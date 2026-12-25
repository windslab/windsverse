import * as THREE from 'three';
import { dice } from './bookcase';

// What years of use leave behind: nothing quite straight, stains, cracks, scuffs, chipped edges.

/** A slow, never repeating wave between about -1 and 1. */
export const wob = (a: number, b: number, c = 0) =>
  Math.sin(a * 1.7 + b * 2.3 + c) * 0.5 +
  Math.sin(a * 4.1 - b * 3.3 + c * 1.7) * 0.3 +
  Math.sin(b * 7.7 + a * 6.1 + c * 2.9) * 0.2;

/** Moves every point of a shape by its own little bit. */
export function shaped(
  g: THREE.BufferGeometry,
  move: (p: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const at = g.attributes.position,
    p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    move(p.fromBufferAttribute(at, i));
    at.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Turns something about its own middle, as if it had been hung or put down by eye. */
export function askew(g: THREE.BufferGeometry, x: number, y: number, z: number) {
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3());
  return g.translate(-c.x, -c.y, -c.z).rotateX(x).rotateY(y).rotateZ(z).translate(c.x, c.y, c.z);
}

const picture = (c: HTMLCanvasElement) => {
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/** A see-through sheet of `w` by `h` metres with marks on it; `draw` works in centimetres. */
export function sheet(
  w: number,
  h: number,
  sharp: number,
  draw: (x: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 100 * sharp);
  c.height = Math.round(h * 100 * sharp);
  const x = c.getContext('2d')!;
  x.scale(sharp, sharp);
  x.lineCap = x.lineJoin = 'round';
  draw(x, w * 100, h * 100);
  return picture(c);
}

function blotch(
  x: CanvasRenderingContext2D,
  px: number,
  py: number,
  r: number,
  color: string,
  a: number,
) {
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, `rgba(${color},${a})`);
  g.addColorStop(0.55, `rgba(${color},${a * 0.6})`);
  g.addColorStop(1, `rgba(${color},0)`);
  x.fillStyle = g;
  x.fillRect(px - r, py - r, r * 2, r * 2);
}

/** Marks on an old plaster wall. */
export function wallMarks(w: number, h: number, sharp: number, seed: number) {
  return sheet(w, h, sharp, (x, W, H) => {
    const roll = dice(seed);
    // Patches painted over in a slightly other white, with the strokes of the brush.
    for (let i = 0; i < 9; i++) {
      const [px, py, a, b] = [roll() * W, roll() * H, 8 + roll() * 26, 5 + roll() * 16];
      for (let q = 0; q < 26; q++) {
        x.strokeStyle = `rgba(236,228,212,${0.015 + roll() * 0.025})`;
        x.lineWidth = 1.5 + roll() * 3;
        x.beginPath();
        const y = py + (roll() - 0.5) * b * 2;
        x.moveTo(px - a * (0.7 + roll() * 0.4), y);
        x.lineTo(px + a * (0.7 + roll() * 0.4), y + (roll() - 0.5) * 3);
        x.stroke();
      }
    }
    for (let i = 0; i < 34; i++)
      blotch(
        x,
        roll() * W,
        roll() * H,
        8 + roll() * 42,
        roll() < 0.6 ? '88,62,34' : '52,46,38',
        0.03 + roll() * 0.06,
      );
    // Damp from above, and what ran down from it.
    for (let i = 0; i < 7; i++) {
      const px = roll() * W,
        long = 8 + roll() * 34;
      blotch(x, px, 0, 10 + roll() * 16, '96,66,30', 0.16);
      const g = x.createLinearGradient(0, 0, 0, long);
      g.addColorStop(0, 'rgba(88,60,28,.2)');
      g.addColorStop(1, 'rgba(88,60,28,0)');
      x.fillStyle = g;
      x.fillRect(px - 0.5 - roll(), 0, 0.8 + roll() * 1.6, long);
    }
    // Dirt and scuffs near the floor.
    const g = x.createLinearGradient(0, H, 0, H - 38);
    g.addColorStop(0, 'rgba(40,28,16,.36)');
    g.addColorStop(0.35, 'rgba(48,34,20,.14)');
    g.addColorStop(1, 'rgba(48,34,20,0)');
    x.fillStyle = g;
    x.fillRect(0, H - 38, W, 38);
    for (let i = 0; i < 60; i++) {
      const [px, py, l] = [roll() * W, H - roll() ** 2 * 62, 1 + roll() * 7];
      x.strokeStyle = `rgba(${roll() < 0.7 ? '34,26,20' : '225,216,200'},${0.12 + roll() * 0.25})`;
      x.lineWidth = 0.12 + roll() * 0.4;
      x.beginPath();
      x.moveTo(px, py);
      x.quadraticCurveTo(px + l / 2, py + roll() * 2, px + l, py + (roll() - 0.5) * 3);
      x.stroke();
    }
    // Hairline cracks that wander and branch.
    const crack = (px: number, py: number, a: number, n: number, wide: number) => {
      for (let i = 0; i < n; i++) {
        const [ox, oy] = [px, py];
        a += (roll() - 0.5) * 0.9;
        px += Math.cos(a) * (1 + roll() * 2.4);
        py += Math.sin(a) * (1 + roll() * 2.4);
        for (const [off, color] of [
          [0.09, 'rgba(240,232,216,.3)'],
          [0, `rgba(42,30,20,${0.62 - (i / n) * 0.35})`],
        ] as [number, string][]) {
          x.strokeStyle = color;
          x.lineWidth = wide * (1.1 - i / n);
          x.beginPath();
          x.moveTo(ox + off, oy + off);
          x.lineTo(px + off, py + off);
          x.stroke();
        }
        if (n > 8 && roll() < 0.12)
          crack(px, py, a + (roll() < 0.5 ? 1 : -1), Math.floor(n / 3), wide * 0.7);
      }
    };
    crack(W * 0.06, 2, 1.3, 26, 0.17);
    crack(W * 0.97, H * 0.12, 2.2, 18, 0.15);
    crack(W * (0.3 + roll() * 0.4), 0, 1.7, 12, 0.13);
    crack(W * roll(), H - 1, -1.4, 14, 0.15);
    // Paint gone in a few places, old holes, the rest of some tape.
    for (let i = 0; i < 16; i++) {
      const [px, py, r] = [roll() * W, H * (0.3 + roll() * 0.7), 0.4 + roll() * 1.3];
      for (const [off, color] of [
        [0.12, 'rgba(244,238,224,.5)'],
        [0, 'rgba(92,82,70,.75)'],
      ] as [number, string][]) {
        x.fillStyle = color;
        x.beginPath();
        for (let q = 0; q < 9; q++) {
          const a = (q / 9) * Math.PI * 2,
            s = r * (0.55 + Math.abs(wob(q, i, seed)) * 0.7);
          x.lineTo(px + off + Math.cos(a) * s * 1.3, py + off + Math.sin(a) * s);
        }
        x.fill();
      }
    }
    for (let i = 0; i < 14; i++) {
      x.fillStyle = 'rgba(26,18,12,.8)';
      x.beginPath();
      x.arc(roll() * W, H * (0.1 + roll() * 0.6), 0.16 + roll() * 0.14, 0, 7);
      x.fill();
    }
    for (let i = 0; i < 5; i++) {
      x.save();
      x.translate(roll() * W, H * (0.2 + roll() * 0.5));
      x.rotate((roll() - 0.5) * 0.9);
      x.fillStyle = 'rgba(206,178,120,.3)';
      x.fillRect(0, 0, 1.9, 3 + roll() * 3);
      x.restore();
    }
  });
}

/** Marks on raw plywood: rings of old damp, dark finger marks, scratches, glue, a stamp. */
export function plyMarks(w: number, h: number, sharp: number, seed: number) {
  return sheet(w, h, sharp, (x, W, H) => {
    const roll = dice(seed);
    for (let i = 0; i < 26; i++)
      blotch(
        x,
        roll() * W,
        roll() * H,
        10 + roll() * 40,
        roll() < 0.7 ? '58,30,10' : '236,176,96',
        0.05 + roll() * 0.1,
      );
    for (let i = 0; i < 5; i++) {
      const [px, py, r] = [roll() * W, roll() * H, 7 + roll() * 17];
      blotch(x, px, py, r * 0.96, '70,38,14', 0.12);
      for (let q = 0; q < 3; q++) {
        x.strokeStyle = `rgba(60,30,10,${0.12 - q * 0.03})`;
        x.lineWidth = 0.35 + q * 0.9;
        x.beginPath();
        for (let a = 0; a <= 48; a++) {
          const t = (a / 48) * Math.PI * 2,
            s = r * (1 - q * 0.03 + 0.13 * wob(Math.cos(t) * 2, Math.sin(t) * 2, i));
          x.lineTo(px + Math.cos(t) * s * 1.25, py + Math.sin(t) * s);
        }
        x.stroke();
      }
    }
    for (let i = 0; i < 80; i++) {
      const [px, py, l] = [roll() * W, roll() * H, 1 + roll() * 11];
      x.strokeStyle = `rgba(${roll() < 0.6 ? '44,22,8' : '246,204,140'},${0.1 + roll() * 0.22})`;
      x.lineWidth = 0.08 + roll() * 0.22;
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + l, py + (roll() - 0.5) * 2.4);
      x.stroke();
    }
    // Plugs where the knots were cut out.
    for (let i = 0; i < 9; i++) {
      const [px, py] = [roll() * W, roll() * H];
      x.fillStyle = `rgba(${roll() < 0.5 ? '92,50,18' : '222,160,88'},.2)`;
      x.beginPath();
      x.ellipse(px, py, 3.4, 1.5, 0, 0, 7);
      x.fill();
      x.strokeStyle = 'rgba(40,20,8,.25)';
      x.lineWidth = 0.12;
      x.stroke();
    }
  });
}

/** What gathers on a mirror nobody polishes: dust below, smears of a cloth, spots near the rim. */
export function mirrorMarks(w: number, h: number, sharp: number, seed: number) {
  return sheet(w, h, sharp, (x, W, H) => {
    const roll = dice(seed);
    for (let i = 0; i < 26; i++) {
      x.strokeStyle = `rgba(255,240,215,${0.008 + roll() * 0.018})`;
      x.lineWidth = 2 + roll() * 7;
      const [px, py, r] = [roll() * W, roll() * H, 8 + roll() * 28];
      x.beginPath();
      x.arc(px, py, r, roll() * 6, roll() * 6 + 1.4);
      x.stroke();
    }
    const g = x.createLinearGradient(0, H, 0, H - 22);
    g.addColorStop(0, 'rgba(230,205,170,.16)');
    g.addColorStop(1, 'rgba(230,205,170,0)');
    x.fillStyle = g;
    x.fillRect(0, H - 22, W, 22);
    for (let i = 0; i < 420; i++) {
      x.fillStyle = `rgba(255,240,220,${0.05 + roll() * 0.16})`;
      x.beginPath();
      x.arc(roll() * W, H - roll() ** 1.8 * H, 0.05 + roll() * 0.13, 0, 7);
      x.fill();
    }
    // The silver has gone along the edges.
    for (let i = 0; i < 90; i++) {
      const along = roll(),
        side = Math.floor(roll() * 4),
        deep = roll() ** 2.4 * 3.4,
        px = side < 2 ? along * W : side === 2 ? deep : W - deep,
        py = side < 2 ? (side ? H - deep : deep) : along * H;
      blotch(x, px, py, 0.5 + roll() * 2.2, '20,14,9', 0.2 + roll() * 0.4);
    }
  });
}

/** The laid-on material for such a sheet. */
export const laid = (map: THREE.Texture) =>
  new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
