// Luna, after the owner's design sheet "LUNA — Winds Space Cafe Simulator": brown bob with loose
// strands and hair clips, amber eyes, pink T-shirt, charcoal apron with name tag, pens, patch and
// a bow at the back, baggy cargo trousers with buckled straps, chunky cream sneakers.
//
// Builds an articulated THREE.Group of smooth meshes, one per joint and material. Faces +Z; her
// left is +X. The joint names are what the café rig and the greeting animate: Luna_Body,
// Luna_Head, Luna_Arm_L/R, Luna_Elbow_L/R, Luna_Wrist_L/R, Luna_Leg_L/R, Luna_Knee_L/R. The café's
// guests are dressed from the same body (app/luna/guest-look.ts), so the names of meshes and
// materials matter too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 1,
  /** How finely round things are cut: 1 for Luna, less for the crowd. */
  fine = 1;
const cut = (n, least = 5) => Math.max(least, Math.round(n * fine));
const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const { lerp, clamp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// ---------- shapes ----------
/** Smooth value along a list of [t, value] stops. */
function along(stops, t) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [a, b] = [stops[i], stops[i + 1]],
    p = stops[Math.max(0, i - 1)],
    q = stops[Math.min(stops.length - 1, i + 2)],
    d = b[0] - a[0],
    u = clamp((t - a[0]) / d, 0, 1),
    slope = (m, n) => (n[0] === m[0] ? 0 : (n[1] - m[1]) / (n[0] - m[0])),
    m0 = i ? slope(p, b) * d : (b[1] - a[1]),
    m1 = i < stops.length - 2 ? slope(a, q) * d : (b[1] - a[1]),
    u2 = u * u,
    u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * m1;
}
/**
 * A skin over oval rings: `rings` are [y, width, depth, z, x]. `from`..`to` is the part of the turn
 * it covers (0 = front, growing towards her left). `bump(a, y)` pushes the surface outwards.
 */
function loft(rings, { seg = 28, rows = 24, from = -Math.PI, to = Math.PI, square = 2, bump, tile = [1, 1], shade } = {}) {
  seg = cut(seg, 10);
  rows = cut(rows, 4);
  const spots = [],
    uvs = [],
    tints = [],
    index = [],
    full = to - from > TAU - 0.001,
    y0 = rings[0][0],
    y1 = rings[rings.length - 1][0],
    dir = Math.sign(y1 - y0);
  const sorted = dir < 0 ? [...rings].reverse() : rings;
  const val = (k, y) => along(sorted.map((r) => [r[0], r[k] ?? 0]), y);
  for (let j = 0; j <= rows; j++) {
    const y = lerp(y0, y1, j / rows),
      w = Math.max(0.0004, val(1, y)),
      d = Math.max(0.0004, val(2, y)),
      cz = val(3, y),
      cx = val(4, y);
    for (let i = 0; i <= seg; i++) {
      const a = lerp(from, to, i / seg),
        s = Math.sin(a),
        c = Math.cos(a),
        k = 2 / square,
        push = bump ? bump(a, y) : 0,
        sx = Math.sign(s) * Math.abs(s) ** k,
        sz = Math.sign(c) * Math.abs(c) ** k;
      spots.push(cx + sx * (w + push), y, cz + sz * (d + push));
      uvs.push((a / TAU + 0.5) * tile[0], y * tile[1]);
      const t = shade ? shade(a, y) : 1;
      tints.push(t, t, t);
      if (i && j) {
        const n = j * (seg + 1) + i,
          q = [n - seg - 2, n - seg - 1, n - 1, n - seg - 1, n, n - 1];
        index.push(...(dir > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (full) {
    // No crease where the skin meets itself.
    const n = g.attributes.normal,
      p = V(),
      q = V();
    for (let j = 0; j <= rows; j++) {
      const a = j * (seg + 1),
        b = a + seg;
      p.fromBufferAttribute(n, a).add(q.fromBufferAttribute(n, b)).normalize();
      n.setXYZ(a, p.x, p.y, p.z);
      n.setXYZ(b, p.x, p.y, p.z);
    }
  }
  return g;
}
const ball = (w, h, d, seg = 20, k = 1) => paint(new THREE.SphereGeometry(1, cut(seg, 6), cut(seg * 0.7)).scale(w, h, d), k);
/** A soft-edged block. */
function block(w, h, d, r = 0.004, k = 1, n = 3) {
  const
    g = new THREE.BoxGeometry(w, h, d, n, n, n),
    p = g.attributes.position,
    v = V(),
    c = V(),
    m = g.attributes.normal,
    half = [w / 2, h / 2, d / 2];
  // Pull the rows next to every edge right up to it, then round them over.
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const snap = (x, l) => {
      const u = Math.round((x / l + 0.5) * n);
      return u === 0 ? -l / 2 : u === n ? l / 2 : u === 1 ? -l / 2 + Math.min(r, l / 3) : u === n - 1 ? l / 2 - Math.min(r, l / 3) : x;
    };
    v.set(snap(v.x, w), snap(v.y, h), snap(v.z, d));
    c.set(...v.toArray().map((x, k) => clamp(x, -half[k] + Math.min(r, half[k]), half[k] - Math.min(r, half[k]))));
    v.sub(c);
    const l = v.length();
    if (l > 1e-6) {
      v.divideScalar(l);
      m.setXYZ(i, v.x, v.y, v.z);
      v.multiplyScalar(Math.min(l, r));
    }
    v.add(c);
    p.setXYZ(i, v.x, v.y, v.z);
    // Only the face shows the picture's frame; the edges take plain cloth from the middle.
    const plain = Math.abs(m.getZ(i)) < 0.5 ? 0.4 : 1;
    g.attributes.uv.setXY(i, (v.x / w) * plain + 0.5, (v.y / h) * plain + 0.5);
  }
  return paint(g, k);
}
const tube = (points, r, seg = 6, rows = 14, k = 1) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), cut(rows), r, cut(seg, 4)), k);
const ring = (r, t, seg = 20, k = 1) => paint(new THREE.TorusGeometry(r, t, cut(8, 4), cut(seg, 10)), k);
function paint(g, k = 1) {
  const n = g.attributes.position.count,
    list = new Float32Array(n * 3);
  if (typeof k === 'number') list.fill(k);
  else {
    const c = new THREE.Color(k);
    for (let i = 0; i < n; i++) list.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(list, 3));
  return g;
}
const place = (g, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], s = [1, 1, 1]) =>
  g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(...s)));
/** Flat pieces that follow the curve of the body: x and y stay, z becomes that of `front(x, y)`. */
function drape(g, front, back = false) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, (back ? -1 : 1) * (front(p.getX(i), p.getY(i)) + p.getZ(i)));
  if (back) {
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  }
  g.computeVertexNormals();
  return g;
}

// ---------- pictures ----------
function picture(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  t.userData.mimeType = 'image/jpeg';
  return t;
}
/** Woven cloth that repeats without a seam: threads, soft blotches and a few pale flecks. */
function weave(g, w, h, [r, gr, b], { twill = 0, depth = 0.1, flecks = 0, blot = 0.08 }) {
  const im = g.createImageData(w, h),
    soft = Array.from({ length: 12 }, () => [rand() * w, rand() * h, 8 + rand() * 22, (rand() - 0.5) * 2 * blot]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let k = 1 + (rand() - 0.5) * depth;
      k += twill ? Math.sin(((x + y * twill) * TAU) / 4) * depth * 0.45 : ((x ^ y) & 1 ? 1 : -1) * depth * 0.3;
      for (const [cx, cy, s, v] of soft) {
        const dx = Math.min(Math.abs(x - cx), w - Math.abs(x - cx)),
          dy = Math.min(Math.abs(y - cy), h - Math.abs(y - cy));
        k += v * Math.exp(-(dx * dx + dy * dy) / (s * s));
      }
      if (flecks && rand() < flecks) k += 0.35;
      im.data.set([r * k, gr * k, b * k, 255], (y * w + x) * 4);
    }
  g.putImageData(im, 0, 0);
}
const stitch = (g, points, colour, dash = [5, 4], wide = 1.6) => {
  g.save();
  g.strokeStyle = colour;
  g.lineWidth = wide;
  g.setLineDash(dash);
  g.lineCap = 'round';
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.restore();
};
/** Soft painted shadows and lights of folds, and worn scuffs, on a picture of cloth. */
function wear(g, w, h, { folds = 14, scuffs = 60, light = '214,190,160', dark = '20,14,12' } = {}) {
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < folds; i++) {
    const x = rand() * w,
      y = rand() * h,
      a = (rand() - 0.5) * 1.6 + Math.PI / 2,
      l = h * (0.1 + rand() * 0.22),
      bend = (rand() - 0.5) * l * 0.5;
    for (const [off, tint, k] of [[0, dark, 0.05], [w * 0.014, light, 0.022]])
      for (let j = 5; j > 0; j--) {
        g.strokeStyle = `rgba(${tint},${k})`;
        g.lineWidth = (j * w) / 110;
        g.beginPath();
        g.moveTo(x + off, y);
        g.quadraticCurveTo(x + off + Math.cos(a) * l * 0.5 + bend, y + Math.sin(a) * l * 0.5, x + off + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
  }
  for (let i = 0; i < scuffs; i++) {
    g.fillStyle = `rgba(${light},${0.05 + rand() * 0.2})`;
    g.save();
    g.translate(rand() * w, rand() * h);
    g.rotate(rand() * 3);
    g.fillRect(0, 0, 1 + rand() * w * 0.012, 0.6 + rand() * 1.2);
    g.restore();
  }
  g.restore();
}
/** Real creases for `bump`: dents along slanting lines around a leg or sleeve. */
function creases(list) {
  return (a, y) => {
    let d = 0;
    for (const [a0, y0, slope, reach, deep, width = 0.008] of list) {
      const da = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)),
        off = (y - y0 - slope * da) / width,
        k = Math.exp(-((da / reach) ** 2));
      d += k * deep * (Math.exp(-((off - 1.5) ** 2) / 1.6) - 1.25 * Math.exp(-(off * off)));
    }
    return d;
  };
}

/** What the sheet writes on the patch: WINDS on black, Space on white, with a small heart. */
function patch(g, w, h) {
  g.fillStyle = '#24201e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e9e2d6';
  g.lineWidth = h * 0.045;
  g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
  g.fillStyle = '#efe9df';
  g.beginPath();
  g.moveTo(w * 0.6, h * 0.07);
  g.lineTo(w - h * 0.07, h * 0.07);
  g.lineTo(w - h * 0.07, h * 0.93);
  g.lineTo(w * 0.555, h * 0.93);
  g.fill();
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `500 ${h * 0.6}px "Arial Narrow", "Helvetica Neue", sans-serif`;
  g.fillText('WINDS', w * 0.31, h * 0.54, w * 0.44);
  g.fillStyle = '#24201e';
  g.font = `italic 700 ${h * 0.6}px "Brush Script MT", "Snell Roundhand", cursive`;
  g.fillText('Space', w * 0.765, h * 0.62, w * 0.34);
  g.beginPath();
  const x = w * 0.9,
    y = h * 0.24,
    s = h * 0.08;
  g.moveTo(x, y + s);
  g.bezierCurveTo(x - s * 2, y - s * 0.4, x - s * 0.7, y - s * 1.5, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.7, y - s * 1.5, x + s * 2, y - s * 0.4, x, y + s);
  g.fill();
}

/** The face, seen from the front: the whole width and height of the skull. */
function face(g, w, h) {
  g.scale(w / 512, h / 512);
  g.fillStyle = SKIN;
  g.fillRect(0, 0, 512, 512);
  g.lineCap = g.lineJoin = 'round';
  const glow = (x, y, rx, ry, c, a) => {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    f.addColorStop(0, c + a);
    f.addColorStop(0.55, c + Math.round(parseInt(a, 16) * 0.45).toString(16).padStart(2, '0'));
    f.addColorStop(1, c + '00');
    g.fillStyle = f;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  // The shade of the fringe, warm cheeks, light on the middle of the face and the chin.
  const brow = g.createLinearGradient(0, 180, 0, 330);
  brow.addColorStop(0, '#d98d68c0');
  brow.addColorStop(1, '#d98d6800');
  g.fillStyle = brow;
  g.fillRect(0, 0, 512, 340);
  glow(256, 380, 70, 60, '#fff1e0', '90');
  glow(256, 472, 60, 26, '#fff1e0', '70');
  for (const s of [-1, 1]) {
    glow(256 + s * 126, 382, 78, 46, '#f2745a', '88');
    
    g.strokeStyle = '#d95f4a55';
    g.lineWidth = 2.6;
    for (let i = 0; i < 3; i++) {
      const x = 256 + s * 126 + (i - 1) * 12;
      g.beginPath();
      g.moveTo(x + 3, 398);
      g.lineTo(x - 3, 410);
      g.stroke();
    }
  }
  for (const s of [-1, 1]) {
    g.save();
    g.translate(256 + s * 93, 314);
    g.scale(s * 1.06, 1.06);
    // The socket, softly warmer.
    g.save();
    g.scale(s, 1);
    glow(0, -14, 62, 50, '#e09a78', '55');
    g.restore();
    // The white, round below, shaded by the lid.
    g.beginPath();
    g.moveTo(-40, 4);
    g.bezierCurveTo(-30, -38, 26, -46, 45, -8);
    g.bezierCurveTo(46, 14, 34, 35, 8, 39);
    g.bezierCurveTo(-18, 41, -34, 26, -40, 4);
    g.closePath();
    const white = g.createLinearGradient(0, -42, 0, 40);
    white.addColorStop(0, '#c9a596');
    white.addColorStop(0.4, '#fbf1ea');
    white.addColorStop(1, '#fffaf6');
    g.fillStyle = white;
    g.fill();
    g.save();
    g.clip();
    // Iris: dark brown above, amber below, with a darker rim and fine rays.
    const iris = g.createLinearGradient(0, -38, 0, 38);
    iris.addColorStop(0, '#33190f');
    iris.addColorStop(0.38, '#6d3f22');
    iris.addColorStop(0.68, '#b6763a');
    iris.addColorStop(1, '#e2a75f');
    g.fillStyle = iris;
    g.beginPath();
    g.ellipse(0, -1, 30, 37, 0, 0, TAU);
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU;
      g.strokeStyle = i % 2 ? '#5a2d1530' : '#ffd08a38';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(Math.cos(a) * 12, Math.sin(a) * 14);
      g.lineTo(Math.cos(a) * 29, Math.sin(a) * 36);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = '#4a2413';
    g.lineWidth = 3.6;
    g.beginPath();
    g.ellipse(0, -1, 29.5, 36.5, 0, 0, TAU);
    g.stroke();
    glow(0, 4, 17, 20, '#1d0c07', 'ff');
    g.fillStyle = '#230f08';
    g.beginPath();
    g.ellipse(0, 1, 9.5, 12, 0, 0, TAU);
    g.fill();
    glow(0, 24, 22, 12, '#ffdc9a', 'c0');
    const under = g.createLinearGradient(0, -42, 0, -10);
    under.addColorStop(0, '#220e08c8');
    under.addColorStop(1, '#220e0800');
    g.fillStyle = under;
    g.fillRect(-50, -52, 100, 44);
    g.restore();
    // Light in both eyes comes from the same side.
    g.save();
    g.scale(s, 1);
    g.fillStyle = '#fffdf8';
    g.beginPath();
    g.ellipse(9, -17, 8.5, 9.5, 0.3, 0, TAU);
    g.fill();
    g.globalAlpha = 0.85;
    g.beginPath();
    g.ellipse(-12, 13, 3.6, 4.4, 0, 0, TAU);
    g.ellipse(17, -4, 2.6, 3, 0, 0, TAU);
    g.fill();
    g.restore();
    // Upper lashes: a soft thick line that grows outwards and ends in three separate lashes.
    g.fillStyle = '#331a11';
    g.beginPath();
    g.moveTo(-45, 9);
    g.bezierCurveTo(-36, -44, 24, -56, 49, -14);
    g.bezierCurveTo(53, -8, 52, -2, 47, 2);
    g.bezierCurveTo(32, -38, -22, -37, -40, 5);
    g.closePath();
    g.fill();
    for (const [x, y, dx, dy, t] of [[45, -14, 13, -4, 7], [38, -26, 10, -7, 5], [48, -5, 9, 1, 4]]) {
      g.beginPath();
      g.moveTo(x - t * 0.7, y - t * 0.3);
      g.quadraticCurveTo(x + dx * 0.6, y + dy * 0.4, x + dx, y + dy);
      g.quadraticCurveTo(x + dx * 0.4, y + dy * 0.2 + t * 0.7, x - t * 0.2, y + t * 0.8);
      g.fill();
    }
    g.strokeStyle = '#a4603fb0';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-30, -44);
    g.bezierCurveTo(-6, -62, 26, -58, 46, -36);
    g.stroke();
    // Below: a warm line and two tiny lashes.
    g.strokeStyle = '#7a4029b8';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-16, 40);
    g.quadraticCurveTo(14, 45, 37, 21);
    g.moveTo(34, 26);
    g.lineTo(40, 30);
    g.stroke();
    // Brow: thin, gently arched.
    g.fillStyle = '#5d3423';
    g.beginPath();
    g.moveTo(-34, -74);
    g.bezierCurveTo(-8, -92, 28, -92, 56, -70);
    g.bezierCurveTo(28, -84, -4, -84, -33, -69);
    g.closePath();
    g.fill();
    g.restore();
  }
  // Nose: a small shadow and a touch of light.
  glow(256, 375, 14, 8, '#dd7355', '9a');
  g.fillStyle = '#fff6ea';
  g.beginPath();
  g.ellipse(258, 363, 4, 5, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#b9614a';
  g.lineWidth = 2.8;
  g.beginPath();
  g.moveTo(250, 376);
  g.quadraticCurveTo(254, 379, 257, 377);
  g.stroke();
  // A closed, gentle smile: one soft line that lifts at the corners, a hint of lips around it.
  glow(257, 419, 24, 6, '#e08a76', '58');
  glow(257, 432, 21, 7, '#e58f7c', '70');
  g.strokeStyle = '#8a3b2c';
  g.lineCap = 'round';
  g.lineWidth = 3.6;
  g.beginPath();
  g.moveTo(224, 419);
  g.bezierCurveTo(236, 428, 247, 427.5, 257, 426.5);
  g.bezierCurveTo(267, 427.5, 278, 428, 290, 418);
  g.stroke();
  // The corners tuck in.
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(221, 415);
  g.quadraticCurveTo(222, 419, 226, 421);
  g.moveTo(293, 414);
  g.quadraticCurveTo(292, 418, 288, 420);
  g.stroke();
  glow(257, 446, 20, 5, '#d98a68', '60');
}
const APRON = [61, 57, 54];
/** Worn canvas: weave, folds, scuffs. */
function apronCloth(g, w, h) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  weave(tile.getContext('2d'), 128, 128, APRON, { twill: 1, depth: 0.16, flecks: 0.003 });
  g.fillStyle = g.createPattern(tile, 'repeat');
  g.fillRect(0, 0, w, h);
  wear(g, w, h, { folds: 26, scuffs: 120 });
}
const SKIN = '#fbd9bf';

// ---------- the model ----------
/**
 * Luna herself, or with `guest` the body the café's visitors share: the same clothes under the
 * apron, cut more coarsely (there can be fourteen of them), without her hair and her work things.
 */
export function buildLuna(guest = false) {
  seed = 20041024;
  fine = guest ? 0.62 : 1;
  const M = {},
    make = (key, name, extra) =>
      (M[key] = new THREE.MeshStandardMaterial({ name, roughness: 0.85, metalness: 0, vertexColors: true, ...extra }));
  make('skin', 'Luna skin', { color: SKIN });
  make('ear', 'Luna ears', { color: '#f9d0b4' });
  make('face', 'Luna face', { map: picture(512, 512, face) });
  make('hair', 'Luna hair', {
    roughness: 0.6,
    map: picture(128, 32, (g, w, h) => {
      // Fine strands that run the length of a lock: smooth, a few dark partings, copper lights.
      for (let x = 0; x < w; x++) {
        const k = 1 + (rand() - 0.5) * 0.1 + Math.sin((x / w) * TAU * 5) * 0.05,
          part = rand() < 0.05 ? 0.8 : 1,
          copper = rand() < 0.04 ? 1.18 : 1;
        g.fillStyle = `rgb(${88 * k * part * copper},${60 * k * part * copper},${45 * k * part})`;
        g.fillRect(x, 0, 1, h);
      }
    }, true),
  });
  make('shirt', 'Luna pink shirt', { map: picture(256, 256, (g, w, h) => {
    weave(g, w, h, [205, 133, 170], { depth: 0.05, flecks: 0.0006, blot: 0.05 });
    wear(g, w, h, { folds: 5, scuffs: 0, light: '255,214,232', dark: '120,40,84' });
  }, true) });
  make('sleeve', 'Luna pink sleeve', { map: picture(512, 256, (g, w, h) => {
    weave(g, w, h, [205, 133, 170], { depth: 0.05, blot: 0.05 });
    wear(g, w, h, { folds: 26, scuffs: 0, light: '255,214,232', dark: '120,40,84' });
    // The sewn hem, and pale brush marks above it.
    g.fillStyle = '#8a3f6640';
    g.fillRect(0, h - 40, w, 3);
    stitch(g, [[0, h - 34], [w, h - 34]], '#f0bfd8a0', [6, 5], 1.6);
    g.strokeStyle = '#f6d9d2c0';
    g.lineCap = 'round';
    for (const x0 of [70, 190, 330, 440])
      for (let i = 0; i < 5; i++) {
        const x = x0 + (rand() - 0.5) * 46,
          y = h - 62 - rand() * 34;
        g.lineWidth = 2 + rand() * 4;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 5, y + 8, x + 3 + rand() * 12, y + 12 + rand() * 12);
        g.stroke();
      }
  }) });
  make('vest', 'Luna vest', { map: picture(128, 128, (g, w, h) => weave(g, w, h, APRON, { twill: 1, depth: 0.16, flecks: 0.003 }), true) });
  make('vestFront', 'Luna vest front', { map: picture(1024, 1024, (g) => apronFront(g)) });
  make('vestBack', 'Luna vest back', { map: picture(512, 512, (g, w, h) => {
    apronCloth(g, w, h);
    g.fillStyle = '#1b1714';
    g.fillRect(w / 2 - 1.5, 0, 3, h * 0.5);
    for (const x of [w / 2 - 9, w / 2 + 9]) stitch(g, [[x, 10], [x, h * 0.5]], '#84705ab0', [6, 5], 1.8);
    for (const y of [12, h - 14]) stitch(g, [[8, y], [w - 8, y]], '#84705a', [6, 5], 1.8);
  }) });
  make('vestPocket', 'Luna vest pockets', { map: picture(256, 256, (g, w, h) => {
    apronCloth(g, w, h);
    g.fillStyle = '#ffffff0d';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#171310';
    g.lineWidth = 7;
    g.strokeRect(2, 2, w - 4, h - 4);
    stitch(g, [[14, 30], [14, h - 15], [w - 14, h - 15], [w - 14, 30]], '#94795e', [8, 6], 2.6);
    for (const y of [16, 30]) stitch(g, [[14, y], [w - 14, y]], '#94795e', [8, 6], 2.6);
    // Copper rivets in the corners.
    for (const x of [18, w - 18])
      for (const y of [22, h - 20]) {
        g.fillStyle = '#6e4a30';
        g.beginPath();
        g.arc(x, y, 6, 0, TAU);
        g.fill();
        g.fillStyle = '#d09a68';
        g.beginPath();
        g.arc(x - 1.5, y - 1.5, 3, 0, TAU);
        g.fill();
      }
  }) });
  make('tag', 'Luna name tag', { map: picture(256, 112, (g, w, h) => {
    g.fillStyle = '#2a2523';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e6ded1';
    g.lineWidth = 6;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = '#f3ede3';
    g.font = '500 60px "Trebuchet MS", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('LUNA', w / 2, h / 2 + 4, w - 60);
  }) });
  make('patch', 'Luna vest patch', { map: picture(512, 200, patch) });
  const denim = (g, w, h) => {
    weave(g, w, h, [60, 61, 75], { twill: 1, depth: 0.2, flecks: 0.003, blot: 0.16 });
    wear(g, w, h, { folds: 12, scuffs: 46, light: '176,164,164', dark: '10,10,18' });
  };
  make('pants', 'Luna cargo pants', { map: picture(256, 256, denim, true) });
  make('cargo', 'Luna cargo pockets', { map: picture(256, 256, (g, w, h) => {
    denim(g, w, h);
    g.strokeStyle = '#17171f';
    g.lineWidth = 7;
    g.strokeRect(2, 2, w - 4, h - 4);
    for (const d of [12, 22]) stitch(g, [[d, d], [d, h - d], [w - d, h - d], [w - d, d], [d, d]], '#8f7a68', [8, 6], 2.4);
    g.fillStyle = '#0d0d1455';
    g.fillRect(w * 0.36, 26, 4, h - 52);
    g.fillRect(w * 0.64, 26, 4, h - 52);
  }) });
  make('strap', 'Luna strap leather', { color: '#3b2e27', roughness: 0.7 });
  make('brass', 'Luna strap brass', { color: '#a8875c', roughness: 0.4 });
  make('shoe', 'Luna sneakers', { map: picture(1024, 512, shoeUpper) });
  make('lace', 'Luna shoe laces', { color: '#fbf6ee' });
  make('sole', 'Luna shoe sole', { map: picture(1024, 96, shoeSole) });
  make('dark', 'Luna watch', { color: '#2b2827', roughness: 0.5 });
  make('silver', 'Luna clips', { color: '#d9d6d0', roughness: 0.35 });
  make('pen', 'Luna pens', { color: '#ffffff', roughness: 0.4 });

  const root = new THREE.Group();
  root.name = 'Luna';
  const joint = (parent, name, x, y, z, rz = 0) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    g.rotation.z = rz;
    parent.add(g);
    return g;
  };
  const add = (parent, name, material, ...parts) => {
    const list = parts.flat().map((g) => {
      const flat = g.index ? g : g;
      for (const key of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(key)) flat.deleteAttribute(key);
      return flat;
    });
    const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], M[material]);
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---------- torso; its joint is at the hips, y 0 here is 0.42 above the ground ----------
  const HIP = 0.42,
    body = joint(root, 'Luna_Body', 0, HIP, 0);
  // Under the apron it stays close to her; on a visitor it hangs loose over the trousers.
  const torso = [
    ...(guest
      ? [
          [-0.03, 0.128, 0.088],
          [-0.025, 0.131, 0.092],
          [0.06, 0.112, 0.082],
          [0.18, 0.086, 0.066],
        ]
      : [
          [0.0, 0.1, 0.076],
          [0.06, 0.096, 0.074],
          [0.18, 0.086, 0.064],
        ]),
    [0.3, 0.086, 0.06],
    [0.36, 0.084, 0.054],
    [0.388, 0.062, 0.047, -0.001],
    [0.402, 0.043, 0.04, 0.002],
  ];
  add(body, 'Luna_Body_shirt', 'shirt',
    loft(torso, { rows: 18, seg: 26, tile: [3, 6], bump: (a, y) => Math.sin(y * 60 + Math.sin(a * 2) * 2) * 0.0012, shade: (a, y) => 0.82 + 0.18 * smoothstep(y, -0.05, 0.2) }),
    place(ring(0.0425, 0.0052, 28), [0, 0.4, 0.003], [Math.PI / 2 + 0.12, 0, 0], [1, 0.96, 1]));
  add(body, 'Luna_Body_hips', 'pants', loft([[-0.075, 0.02, 0.02], [-0.06, 0.07, 0.056], [-0.02, 0.096, 0.07], [0.05, 0.086, 0.064], [0.07, 0.07, 0.05]], { rows: 10, tile: [8, 14], shade: () => 0.8 }));
  add(body, 'Luna_Body_neck', 'skin', // It widens into the underside of the jaw, so head and neck run into each other.
    loft([[0.38, 0.038, 0.034, -0.002], [0.4, 0.029, 0.0285, 0], [0.416, 0.0262, 0.0285, 0.004], [0.43, 0.029, 0.034, 0.008], [0.443, 0.038, 0.047, 0.011], [0.456, 0.056, 0.064, 0.013], [0.47, 0.07, 0.076, 0.012]], { rows: 20, seg: 28, shade: (a, y) => lerp(1, 0.9, smoothstep(y, 0.41, 0.44)) }));

  // The apron: one front, one back, open at the sides below the waist.
  const apron = [
    [-0.035, 0.153, 0.112],
    [0.03, 0.141, 0.106],
    [0.12, 0.122, 0.094],
    [0.2, 0.104, 0.082],
    [0.29, 0.096, 0.074],
    [0.35, 0.095, 0.066],
    [0.392, 0.086, 0.052],
  ];
  const at = (k, y) => along(apron.map((r) => [r[0], r[k]]), y),
    dents = creases([
      [0.5, 0.2, 0.05, 0.4, 0.004, 0.009], [-0.6, 0.18, -0.06, 0.4, 0.004, 0.009], [0.9, 0.27, 0.08, 0.35, 0.0035], [-0.95, 0.28, -0.08, 0.35, 0.0035],
      [2.6, 0.17, 0.08, 0.4, 0.005, 0.01], [-2.6, 0.17, -0.08, 0.4, 0.005, 0.01], [2.3, 0.1, 0.12, 0.4, 0.004], [-2.3, 0.11, -0.12, 0.4, 0.004],
    ]),
    folds = (a, y) => (Math.sin(a * 7 + Math.sin(y * 10)) * 0.0042 + Math.sin(a * 15 + 1) * 0.0014) * (1 - smoothstep(y, -0.02, 0.17)) + dents(a, y),
    front = (x, y) => {
      const w = at(1, y),
        s = clamp(x / w, -0.97, 0.97),
        a = Math.asin(s);
      return Math.cos(a) * (at(2, y) + folds(a, y));
    };
  const panel = (from, to, name, material) => {
    const g = loft(material === 'vestBack' ? apron.map(([y, w, d]) => [y, w * (1 + 0.13 * (1 - smoothstep(y, -0.035, 0.19))), d]) : apron, { from, to, seg: 32, rows: 28, bump: folds, shade: (a, y) => 0.8 + 0.2 * smoothstep(y, -0.04, 0.16) });
    // The neckline: a round scoop; shoulders stay up.
    const p = g.attributes.position,
      uv = g.attributes.uv,
      deep = material === 'vestFront' ? 0.043 : 0.012;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i);
      // Pictures lie flat on it: across by the turn, up by the height.
      uv.setXY(i, (Math.asin(clamp(x / at(1, y), -1, 1)) / Math.PI + 0.5) * 1, clamp((y + 0.035) / 0.427, 0, 1));
      if (material === 'vestBack') uv.setX(i, 1 - uv.getX(i));
      const top = 0.392 - deep * (1 - smoothstep(Math.abs(x), 0.014, 0.05)) - 0.016 * smoothstep(Math.abs(x), 0.066, 0.095);
      if (y > 0.25) {
        const t = (y - 0.25) / 0.142,
          ny = 0.25 + t * (top - 0.25);
        // Keep the cloth on the body where it was pulled down.
        const w0 = at(1, y),
          w1 = at(1, ny),
          d0 = at(2, y),
          d1 = at(2, ny);
        p.setXYZ(i, Math.abs(x) < 0.055 ? x : (x / w0) * lerp(w0, w1, 0.5), ny, (p.getZ(i) / d0) * d1);
        uv.setY(i, (ny + 0.035) / 0.427);
      }
    }
    g.computeVertexNormals();
    // An inside, so the hem and armholes have thickness.
    const inner = g.clone(),
      q = inner.attributes.position,
      m = g.attributes.normal,
      ix = inner.index.array;
    for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) - m.getX(i) * 0.003, q.getY(i), q.getZ(i) - m.getZ(i) * 0.003);
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    inner.computeVertexNormals();
    paint(inner, 0.42);
    // The rolled edge all around.
    const S = cut(32, 10) + 1,
      R = cut(28, 4),
      edge = [];
    for (let i = 0; i < S; i++) edge.push(i);
    for (let j = 1; j <= R; j++) edge.push(j * S + S - 1);
    for (let i = S - 2; i >= 0; i--) edge.push(R * S + i);
    for (let j = R - 1; j > 0; j--) edge.push(j * S);
    const curve = new THREE.CatmullRomCurve3(edge.map((i) => V().fromBufferAttribute(p, i)), true, 'catmullrom', 0.2);
    const rim = paint(new THREE.TubeGeometry(curve, 130, 0.0038, 6, true), 0.86);
    add(body, name, material, g);
    const topEdge = [];
    for (let i = 0; i < S; i++) topEdge.push(V().fromBufferAttribute(p, R * S + i));
    return { parts: [inner, rim], topEdge };
  };
  const frontPanel = panel(-1.42, 1.42, 'Luna_Body_vest_front', 'vestFront'),
    backPanel = panel(Math.PI - 1.52, Math.PI + 1.52, 'Luna_Body_vest_back', 'vestBack'),
    more = [...frontPanel.parts, ...backPanel.parts];
  // Over the shoulders the two are one cloth.
  const edgeAt = (list, x) => {
    const sorted = [...list].sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++)
      if (x <= sorted[i].x) return sorted[i - 1].clone().lerp(sorted[i], clamp((x - sorted[i - 1].x) / (sorted[i].x - sorted[i - 1].x || 1), 0, 1));
    return sorted[sorted.length - 1].clone();
  };
  for (const s of [-1, 1]) {
    const W = 8,
      L = 14,
      spots = [],
      uvs = [],
      index = [],
      over = (x, t) => {
        const o = edgeAt(frontPanel.topEdge, s * x).lerp(edgeAt(backPanel.topEdge, s * x), t);
        o.y += Math.sin(t * Math.PI) ** 0.8 * (0.012 - 0.1 * Math.max(0, x - 0.05));
        return o;
      };
    for (let i = 0; i <= W; i++)
      for (let j = 0; j <= L; j++) {
        const o = over(lerp(0.046, 0.0935, i / W), j / L);
        spots.push(o.x, o.y, o.z);
        uvs.push(i / W, (j / L) * 2);
        if (i && j) {
          const n = i * (L + 1) + j,
            q = [n - L - 2, n - 1, n - L - 1, n - L - 1, n - 1, n];
          index.push(...(s > 0 ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q));
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    if (g.attributes.normal.getY(Math.round(((W + 1) * (L + 1)) / 2)) < 0) {
      for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
      g.setIndex(index);
      g.computeVertexNormals();
    }
    more.push(paint(g, 0.98));
    for (const x of [0.046, 0.0935]) more.push(tube(Array.from({ length: 9 }, (_, j) => over(x, j / 8)), 0.0032, 6, 16, 0.86));
  }
  // The strings around the waist, to the bow.
  const WAIST = 0.2,
    w = at(1, WAIST) + 0.002,
    d = at(2, WAIST) + 0.004;
  for (const s of [-1, 1])
    more.push(tube([0, 0.25, 0.5, 0.75, 1].map((t) => { const a = lerp(1.5, Math.PI, t); return V(s * Math.sin(a) * w, WAIST - 0.006 * Math.sin(t * Math.PI), Math.cos(a) * d); }), 0.0058, 6, 18, 0.8));
  add(body, 'Luna_Body_vest_edges', 'vest', more);
  const bow = joint(body, 'Luna_Body_bow', 0, WAIST, -d - 0.004);
  const loop = (s) => {
    // A ribbon bent into a loop.
    const c = new THREE.CatmullRomCurve3([V(0, 0, 0), V(s * 0.026, 0.017, -0.012), V(s * 0.055, 0.014, -0.01), V(s * 0.056, -0.008, -0.004), V(s * 0.028, -0.008, 0), V(0, 0, 0)]);
    return ribbon(c, 0.017, 26);
  };
  const tail = (s, len) => ribbon(new THREE.CatmullRomCurve3([V(s * 0.004, -0.003, -0.002), V(s * 0.014, -len * 0.4, -0.009), V(s * 0.019, -len * 0.75, -0.007), V(s * 0.03, -len, -0.012)]), 0.015, 14);
  add(bow, 'Luna_Body_bow_ribbon', 'vest', loop(1), loop(-1), tail(1, 0.115), tail(-1, 0.1), place(block(0.02, 0.022, 0.016, 0.006, 1.15), [0, 0, -0.006]));

  // Pockets: a small one for the pens on her left, two large ones, the tag and the patch.
  const flat = (w, h, x, y, lift, t = 0.004) => drape(place(block(w, h, t, 0.002, 1, 6), [x, y, lift]), front);
  add(body, 'Luna_Body_vest_pocket', 'vestPocket', flat(0.055, 0.066, 0.06, 0.265, 0.004), flat(0.082, 0.112, -0.078, 0.076, 0.004), flat(0.082, 0.112, 0.078, 0.076, 0.004));
  add(body, 'Luna_Body_nametag', 'tag', drape(place(block(0.052, 0.0235, 0.004, 0.002, 1, 6), [0.06, 0.336, 0.006], [0, 0, -0.06]), front));
  add(body, 'Luna_Body_vest_patch', 'patch', drape(place(block(0.104, 0.041, 0.003, 0.0015, 1, 6), [0.083, -0.004, 0.007]), front));
  const pens = [];
  for (const [x, c, h] of [[0.047, '#2b2826', 0.034], [0.057, '#efece6', 0.042], [0.066, '#d9d4cb', 0.036], [0.073, '#2b2826', 0.03]]) {
    const z = front(x, 0.295) + 0.0065;
    pens.push(place(paint(new THREE.CylinderGeometry(0.0026, 0.0026, h, 8), c), [x, 0.274 + h / 2, z]), place(block(0.0018, h * 0.5, 0.002, 0.0006, '#b9b4ab'), [x, 0.276 + h * 0.62, z + 0.0034]));
  }
  add(body, 'Luna_Body_pen', 'pen', pens);
  const buttons = [];
  for (const y of [0.322, 0.283, 0.242, 0.2, 0.157, 0.113, 0.07, 0.026, -0.014]) buttons.push(place(paint(new THREE.CylinderGeometry(0.0038, 0.0044, 0.003, 14), 0.5), [0, y, front(0, y) + 0.002], [Math.PI / 2, 0, 0]), place(paint(new THREE.CylinderGeometry(0.0018, 0.0026, 0.002, 10), 1), [0, y, front(0, y) + 0.004], [Math.PI / 2, 0, 0]));
  add(body, 'Luna_Body_vest_buttons', 'brass', buttons);
  // Short straps with a little buckle hold front and back together at each side.
  const ties = [],
    rings = [];
  for (const s of [-1, 1]) {
    const y = 0.172,
      p = (a, k = 1.05) => V(s * Math.sin(a) * at(1, y) * k, y, Math.cos(a) * at(2, y) * k);
    ties.push(ribbon(new THREE.CatmullRomCurve3([p(1.1), p(1.4, 1.07), p(1.7, 1.08), p(2, 1.06)]), 0.014, 10));
    rings.push(place(new THREE.TorusGeometry(0.0095, 0.0017, 6, 4).rotateZ(Math.PI / 4), p(1.4, 1.1).toArray(), [0, s * 1.3, 0]));
  }
  rings.forEach((g) => paint(g, 1));
  add(body, 'Luna_Body_vest_ties', 'vest', ties);
  add(body, 'Luna_Body_vest_tie_buckles', 'brass', rings);

  // ---------- head; its joint is at the chin ----------
  const head = joint(body, 'Luna_Head', 0, 0.41, 0);
  add(head, 'Luna_Head_face', 'face', skull(true, guest));
  add(head, 'Luna_Head_skull', 'skin', skull(false, guest));
  const ears = [];
  for (const s of [-1, 1]) {
    // Egg-shaped, narrow at the lobe, with a rolled rim round a hollow and a fold inside it.
    const g = new THREE.SphereGeometry(1, cut(40), cut(32)).rotateZ(Math.PI / 2);
    paint(g, 1);
    const p = g.attributes.position,
      c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        z = p.getZ(i),
        outer = s * p.getX(i) > 0,
        q = Math.hypot(y * 0.94, z),
        rim = outer ? Math.exp(-(((q - 0.78) / 0.13) ** 2)) : 0,
        bowl = outer ? 1 - smoothstep(q, 0.4, 0.68) : 0,
        fold = outer ? Math.exp(-(((Math.hypot(y - 0.05, z + 0.12) - 0.42) / 0.09) ** 2)) * smoothstep(z, -0.5, 0) : 0,
        open = outer ? smoothstep(z, 0.35, 0.7) * smoothstep(0.35 - Math.abs(y + 0.1), 0, 0.2) : 0,
        narrow = lerp(0.66, 1, smoothstep(y, -1, -0.1));
      p.setXYZ(i, p.getX(i) * 0.0095 + s * (rim * 0.005 * (1 - open) - bowl * 0.007 + fold * 0.0035), y * 0.031, z * 0.0205 * narrow - y * 0.004);
      const dark = Math.min(1, bowl * 0.75 * (1 - fold * 0.7) + (outer ? Math.exp(-(((q - 0.58) / 0.07) ** 2)) * 0.35 : 0));
      c.setXYZ(i, 1 - 0.24 * dark, 1 - 0.55 * dark, 1 - 0.6 * dark);
    }
    g.computeVertexNormals();
    ears.push(place(g, [s * (guest ? 0.142 : 0.124), 0.095, -0.013], [0, s * -0.38, s * -0.12]));
  }
  add(head, 'Luna_Head_ear', 'ear', ears);
  const hair = joint(head, 'Luna_Head_hair', 0, 0, 0);
  add(hair, 'Luna_Head_hair_locks', 'hair', guest ? bob().slice(0, 1) : bob());
  // Two crossed clips and a plain one, above her left ear.
  const clip = (y, z, tilt) => place(block(0.0036, 0.004, 0.036, 0.0015), [0.162, y, z], [tilt, 0.2, -0.16]);
  add(hair, 'Luna_Head_hair_clips', 'silver', clip(0.163, 0.034, 0.5), clip(0.163, 0.034, -0.55), clip(0.146, 0.03, 0.12));

  // ---------- arms ----------
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const arm = joint(body, 'Luna_Arm_' + side, s * 0.086, 0.343, 0, s * 0.22);
    const wrinkles = creases([[s * 1.6, -0.055, 0.03, 0.9, 0.005], [s * 0.4, -0.075, -0.04, 0.7, 0.005], [s * 2.6, -0.07, 0.05, 0.7, 0.005], [s * 1.2, -0.1, 0.02, 0.8, 0.004], [s * -0.6, -0.05, 0.05, 0.6, 0.005], [s * 0.9, -0.028, -0.03, 0.6, 0.004]]),
      sleeve = loft([[0.0295, 0.008, 0.008, 0, s * -0.01], [0.027, 0.024, 0.028, 0, s * -0.008], [0.006, 0.039, 0.045, 0, s * 0.002], [-0.06, 0.047, 0.052, 0, s * 0.012], [-0.124, 0.057, 0.06, 0, s * 0.02], [-0.128, 0.0585, 0.0615, 0, s * 0.02], [-0.148, 0.059, 0.062, 0, s * 0.021], [-0.151, 0.055, 0.058, 0, s * 0.021]],
        { rows: 36, seg: 34, bump: (a, y) => (Math.sin(a * 4 + s) * 0.0028 * smoothstep(-y, 0.02, 0.12) + wrinkles(a, y)) * (y < -0.13 ? 0.6 : 1), shade: (a, y) => (y < -0.1255 ? 0.96 : 1) * (0.86 + 0.14 * smoothstep(s * Math.sin(a), -0.7, 0.2)) });
    // Its own picture, the hem at the bottom.
    for (let i = 0, uv = sleeve.attributes.uv; i < uv.count; i++) uv.setY(i, clamp((uv.getY(i) + 0.15) / 0.184, 0, 1));
    add(arm, `Luna_Arm_${side}_sleeve`, 'sleeve', sleeve,
      // Its dark inside.
      place(paint(new THREE.CircleGeometry(0.056, 24), 0.35), [s * 0.021, -0.145, 0], [Math.PI / 2, 0, 0]));
    add(arm, `Luna_Arm_${side}_upper`, 'skin', loft([[-0.09, 0.026, 0.027, 0, s * 0.012], [-0.17, 0.0222, 0.0232, 0, s * 0.014]], { rows: 6, seg: 18, shade: (a, y) => lerp(0.72, 1, smoothstep(-y, 0.125, 0.16)) }));
    const elbow = joint(arm, 'Luna_Elbow_' + side, s * 0.014, -0.165, 0);
    add(elbow, `Luna_Elbow_${side}_forearm`, 'skin', loft([[0.024, 0.004, 0.004], [0.017, 0.0165, 0.0175], [0, 0.0225, 0.0235], [-0.05, 0.0208, 0.022], [-0.1, 0.0168, 0.0174], [-0.125, 0.0155, 0.016]], { rows: 16, seg: 18 }));
    if (side === 'L')
      // A dark watch on one wrist, thin bracelets on the other.
      add(elbow, `Luna_Elbow_${side}_wristband`, 'dark', loft([[-0.093, 0.0205, 0.021], [-0.096, 0.0222, 0.0225], [-0.11, 0.0218, 0.022], [-0.113, 0.02, 0.0205]], { rows: 6, seg: 22 }), place(block(0.012, 0.021, 0.022, 0.003), [0.02, -0.1035, 0]));
    else {
      add(elbow, `Luna_Elbow_${side}_wristband`, 'silver', place(ring(0.0208, 0.0017, 24), [0, -0.1, 0], [Math.PI / 2, 0, 0.12]), place(ring(0.0204, 0.0014, 24), [0, -0.108, 0], [Math.PI / 2, 0, -0.1]));
      add(elbow, `Luna_Elbow_${side}_wristband_cord`, 'brass', place(ring(0.0204, 0.0016, 24), [0, -0.104, 0], [Math.PI / 2, 0.1, 0]));
    }
    const wrist = joint(elbow, 'Luna_Wrist_' + side, 0, -0.122, 0);
    add(wrist, `Luna_Wrist_${side}_hand`, 'skin', hand(s));
  }

  // ---------- legs ----------
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const leg = joint(root, 'Luna_Leg_' + side, s * 0.066, HIP, 0),
      K = -0.165,
      // Long soft pulls down the thigh, and the bunching over the turned-up hem.
      thigh = creases([[s * 0.9, -0.09, 0.09, 0.5, 0.006, 0.01], [s * -0.5, -0.06, -0.07, 0.5, 0.006, 0.01], [s * 0.2, -0.13, 0.05, 0.6, 0.006, 0.01], [s * 2.6, -0.08, 0.08, 0.6, 0.007, 0.01], [s * -2.4, -0.05, -0.08, 0.5, 0.006], [s * 3, -0.14, -0.05, 0.7, 0.006, 0.01]]),
      shins = creases([[s * 0.3, -0.085, 0.03, 0.8, 0.008, 0.01], [s * -0.7, -0.115, -0.035, 0.8, 0.009, 0.01], [s * 0.9, -0.135, 0.02, 0.9, 0.009, 0.009], [s * 2.4, -0.1, 0.04, 0.8, 0.008, 0.01], [s * -2.4, -0.13, -0.03, 0.9, 0.009, 0.01], [s * -0.2, -0.045, 0.06, 0.5, 0.006, 0.01], [s * 3, -0.06, -0.04, 0.6, 0.006, 0.01], [s * -1.5, -0.075, 0.03, 0.7, 0.007]]);
    add(leg, `Luna_Leg_${side}_pants`, 'pants', loft([[0.035, 0.012, 0.012, 0, s * -0.002], [0.022, 0.044, 0.05, 0, s * -0.006], [-0.035, 0.066, 0.074, 0, s * 0.002], [-0.1, 0.07, 0.076, 0, s * 0.007], [-0.17, 0.071, 0.075, 0, s * 0.009], [-0.2, 0.056, 0.06, 0, s * 0.009], [-0.215, 0.01, 0.01, 0, s * 0.009]],
      { rows: 34, seg: 40, tile: [3, 7], bump: thigh, shade: (a, y) => (0.62 + 0.38 * smoothstep(-y, 0.03, 0.085)) * (s * Math.sin(a) < -0.5 ? 0.8 : 1) }));
    // A wide strap with two buckles hangs down the front of each thigh.
    const zAt = (y) => along([[-0.22, 0.073], [-0.17, 0.076], [-0.1, 0.077], [-0.035, 0.075], [0.02, 0.05]], y) + 0.003,
      sx = s * 0.012;
    add(leg, `Luna_Leg_${side}_strap`, 'strap',
      ribbon(new THREE.CatmullRomCurve3([V(sx, 0.0, zAt(0)), V(sx, -0.05, zAt(-0.05) + 0.001), V(sx + s * 0.001, -0.1, zAt(-0.1) + 0.001), V(sx + s * 0.002, -0.158, zAt(-0.158) + 0.004)]), 0.024, 14),
      ribbon(new THREE.CatmullRomCurve3([V(sx + s * 0.001, -0.108, zAt(-0.108) + 0.005), V(sx + s * 0.003, -0.15, zAt(-0.15) + 0.007), V(sx + s * 0.005, -0.186, zAt(-0.18) + 0.01)]), 0.019, 8));
    const bar = (x, y, w, h) => place(block(w, h, 0.0046, 0.0014), [sx + x, y, zAt(y) + 0.006]),
      buckle = (y, h) => [bar(-0.0155, y, 0.0042, h), bar(0.0155, y, 0.0042, h), bar(0, y + h / 2, 0.035, 0.0042), bar(0, y - h / 2, 0.035, 0.0042), bar(0, y, 0.0034, h)],
      stud = (x, y, up = 0.004) => place(ball(0.0021, 0.0021, 0.0016, 8), [sx + x, y, zAt(y) + up]);
    add(leg, `Luna_Leg_${side}_strap_buckle`, 'brass', buckle(-0.052, 0.018), buckle(-0.08, 0.029), stud(0, -0.112, 0.009), stud(0, -0.124, 0.0095), stud(s * 0.003, -0.146, 0.011), stud(s * 0.004, -0.172, 0.0125), stud(s * -0.007, -0.1), stud(s * 0.007, -0.1));

    const knee = joint(leg, 'Luna_Knee_' + side, s * 0.009, K, 0);
    // The shin: wide, and gathered over the shoe.
    add(knee, `Luna_Leg_${side}_shin`, 'pants',
      loft([[0.045, 0.012, 0.012], [0.034, 0.05, 0.053], [0.0, 0.071, 0.075], [-0.066, 0.074, 0.078], [-0.117, 0.077, 0.083, 0.003], [-0.149, 0.068, 0.077, 0.005], [-0.16, 0.056, 0.066, 0.006]], { rows: 40, seg: 40, tile: [3, 7], bump: shins, shade: (a, y) => (1 - 0.34 * smoothstep(-y, 0.117, 0.153)) * (s * Math.sin(a) < -0.5 ? 0.82 : 1) }),
      // The turned-up hem, and the dark inside it.
      loft([[-0.134, 0.058, 0.066, 0.005], [-0.1375, 0.0655, 0.0745, 0.005], [-0.16, 0.0665, 0.0765, 0.006], [-0.184, 0.064, 0.0745, 0.006], [-0.188, 0.056, 0.066, 0.006]], { rows: 12, seg: 36, tile: [3, 7], bump: (a, y) => Math.sin(a * 3 + s) * 0.002 + Math.sin(a * 7) * 0.0009 + Math.sin(y * 90 + a * 2) * 0.0006, shade: (a, y) => 1.0 - 0.12 * smoothstep(-y, 0.175, 0.188) }),
      // The seam down the outside.
      tube([V(s * 0.0725, 0, 0.0), V(s * 0.0755, -0.07, 0.0), V(s * 0.079, -0.117, 0.003), V(s * 0.069, -0.133, 0.004)], 0.0022, 5, 14, 0.6),
      place(paint(new THREE.CircleGeometry(0.06, 24), 0.25), [0, -0.179, 0.006], [Math.PI / 2, 0, 0], [1, 1.12, 1]));
    // Cargo pocket on the outside, bellowed, with its flap and two buttons.
    const curve = (g) => {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - s * p.getZ(i) ** 2 * 7);
      g.computeVertexNormals();
      return g;
    };
    const turned = (w, h, d, r, k) => block(d, h, w, r, k, 6).rotateY((s * Math.PI) / 2);
    add(knee, `Luna_Leg_${side}_cargo_pocket`, 'cargo',
      place(curve(turned(0.015, 0.118, 0.1, 0.006, 0.92)), [s * 0.0795, 0.004, 0.004], [0, 0, s * 0.03]),
      place(curve(turned(0.02, 0.042, 0.11, 0.006, 1.12)), [s * 0.0805, 0.052, 0.004], [0, 0, s * 0.05]));
    add(knee, `Luna_Leg_${side}_strap_button`, 'brass', [-0.032, 0.04].map((z) => place(paint(new THREE.CylinderGeometry(0.004, 0.0044, 0.004, 12)), [s * (0.0915 - (z - 0.004) ** 2 * 7), 0.041, z], [0, 0, Math.PI / 2])));
    shoe(knee, side, add);
  }
  if (guest) {
    const staff = [];
    root.traverse((n) => n.isMesh && /vest|nametag|_pen$|_strap|clips|bow_ribbon/.test(n.name) && staff.push(n));
    staff.forEach((n) => n.removeFromParent());
  }
  return root;

  /** A flat band along a curve, with some thickness. */
  function ribbon(curve, wide, rows) {
    const g = new THREE.TubeGeometry(curve, rows, 1, 4),
      p = g.attributes.position,
      v = V(),
      o = V();
    for (let i = 0; i <= rows; i++) {
      curve.getPointAt(i / rows, o);
      const t = curve.getTangentAt(i / rows),
        across = V(0, 0, 1).cross(t).normalize(),
        thick = V().crossVectors(t, across).normalize();
      for (let j = 0; j <= 4; j++) {
        const a = (j / 4) * TAU + Math.PI / 4,
          k = 0.86 + 0.14 * Math.sin((i / rows) * Math.PI);
        v.copy(o).addScaledVector(across, Math.sign(Math.cos(a)) * wide * 0.5 * k).addScaledVector(thick, Math.sign(Math.sin(a)) * 0.0022);
        p.setXYZ(i * 5 + j, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
    return paint(g, 1.1);
  }
}

/**
 * The skull, measured on the design sheet: half its width, how far the face and the back of the
 * head reach, all by height above the chin. Round cheeks, a small soft chin, and a jaw that
 * climbs from the chin to the ears. `half` is the face, else the rest.
 */
const HEAD = {
  wide: [[0, 0.003], [0.004, 0.037], [0.0135, 0.068], [0.0285, 0.092], [0.05, 0.1065], [0.072, 0.112], [0.1, 0.114], [0.14, 0.1135], [0.19, 0.106], [0.24, 0.078], [0.27, 0.044], [0.284, 0.003]],
  face: [[0, 0.06], [0.004, 0.08], [0.0135, 0.0945], [0.0285, 0.106], [0.045, 0.1155], [0.06, 0.12], [0.08, 0.124], [0.1, 0.127], [0.14, 0.133], [0.19, 0.124], [0.24, 0.09], [0.27, 0.05], [0.284, 0.003]],
  back: [[0, 0.02], [0.03, 0.07], [0.07, 0.11], [0.14, 0.135], [0.19, 0.126], [0.24, 0.09], [0.27, 0.05], [0.284, 0.003]],
};
function skull(half, guest = false) {
  const seg = cut(36),
    rows = cut(44),
    // Visitors' hair is made for a broader head.
    broad = guest ? 1.2 : 1,
    spots = [],
    uvs = [],
    tints = [],
    index = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= seg; i++) {
      // One and the same outline for both, so they meet exactly.
      const a = half ? lerp(-Math.PI / 2, Math.PI / 2, i / seg) : lerp(Math.PI / 2, Math.PI * 1.5, i / seg),
        up = Math.sin(lerp(-Math.PI / 2, Math.PI / 2, j / rows)),
        y0 = 0.142 + up * 0.142,
        x = Math.sin(a) * along(HEAD.wide, y0) * broad,
        c = Math.cos(a);
      let z = c > 0 ? c ** 1.3 * along(HEAD.face, y0) : c * along(HEAD.back, y0),
        y = y0;
      if (half) {
        // A small upturned nose; shallow hollows for the eyes; lips a touch forward.
        z += 0.0142 * Math.exp(-((x / 0.011) ** 2 + ((y - 0.0795) / (y > 0.0795 ? 0.0125 : 0.008)) ** 2)) + 0.003 * Math.exp(-((x / 0.008) ** 2 + ((y - 0.099) / 0.014) ** 2));
        // Closed lips that hardly stand out, the line between them, and a small chin.
        z += 0.0014 * Math.exp(-((x / 0.014) ** 2 + ((y - 0.0525) / 0.0032) ** 2)) + 0.0017 * Math.exp(-((x / 0.0125) ** 2 + ((y - 0.0432) / 0.0036) ** 2)) - 0.0012 * Math.exp(-((x / 0.018) ** 2 + ((y - 0.048) / 0.0018) ** 2)) + 0.002 * Math.exp(-((x / 0.022) ** 2 + ((y - 0.016) / 0.011) ** 2));
        for (const s of [-1, 1]) z += 0.0035 * Math.exp(-(((x - s * 0.066) / 0.026) ** 2 + ((y - 0.068) / 0.02) ** 2)) - 0.0095 * Math.exp(-(((x - s * 0.052) / 0.03) ** 2 + ((y - 0.108) / 0.03) ** 2));
        z += 0.0045 * Math.exp(-((x / 0.017) ** 2 + ((y - 0.115) / 0.034) ** 2));
      }
      // The jaw climbs towards the ears.
      y += 0.038 * (1 - smoothstep(z, -0.01, 0.105)) * Math.max(0, 1 - y0 / 0.13) ** 1.6;
      spots.push(x, y, z + 0.004);
      uvs.push(0.5 + x / 0.3, y / 0.284);
      const under = half ? 1 : 1 - 0.1 * (1 - smoothstep(y0, 0, 0.05));
      tints.push(1, under, under);
      if (i && j) {
        const n = j * (seg + 1) + i;
        index.push(n - seg - 2, n - seg - 1, n - 1, n - seg - 1, n, n - 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Light falls on the face as on a painted one: evenly, without a dark chin.
  if (half) {
    const f = g.attributes.normal,
      q = g.attributes.position,
      v = V();
    for (let i = 0; i < f.count; i++) {
      const k = 0.72 * smoothstep(q.getZ(i), 0.02, 0.09);
      v.fromBufferAttribute(f, i).lerp(V(q.getX(i) * 3.2, 0.16, 0.95), k).normalize();
      f.setXYZ(i, v.x, v.y, v.z);
    }
  }
  // The same normals on both sides of the seam: those of the plain ball.
  const n = g.attributes.normal,
    p = g.attributes.position;
  for (let j = 0; j <= rows; j++)
    for (const i of [0, seg]) {
      const k = j * (seg + 1) + i,
        v = V(p.getX(k), (p.getY(k) - 0.142) * 1.05, 0).normalize();
      n.setXYZ(k, v.x, v.y, v.z);
    }
  return g;
}

/** Her hair: a cap, and over it locks that fall from the crown and turn in at the tips. */
function bob() {
  const parts = [],
    centre = V(0, 0.15, -0.004);
  // The cap under the locks: nothing of the head shows through.
  const cap = new THREE.SphereGeometry(1, 36, 24, 0, TAU, 0, 1.95).scale(0.152, 0.157, 0.15);
  paint(cap, 0.55);
  {
    const p = cap.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // Clear of the forehead.
      const y = p.getY(i),
        z = p.getZ(i);
      if (z > 0 && y < 0.09) p.setZ(i, Math.min(z, lerp(0.02, 0.13, smoothstep(y, 0.03, 0.09))));
      if (z > -0.03 && y < 0.02) p.setX(i, p.getX(i) * 0.8);
    }
    cap.computeVertexNormals();
    parts.push(place(cap, [0, 0.15, -0.006]));
  }
  /** One lock: through `points`, `wide` across, pointed at the end. */
  const lock = (points, wide, thick, tone, tip = 0.08) => {
    if (wide <= 0.028) return strand(points, wide, thick, tone, tip);
    // A broad lock is really two or three narrow ones lying side by side, each with its own end.
    const n = wide > 0.05 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const aside = ((i - (n - 1) / 2) / n) * wide * 5.6,
        longer = (rand() - 0.5) * 0.018;
      strand(
        points.map((p, k) => {
          const t = k / (points.length - 1),
            q = p.clone().applyAxisAngle(UP, aside * lerp(1, 0.8, t));
          q.y += longer * t ** 3;
          return q.multiply(V(1 + (i % 2) * 0.012, 1, 1 + (i % 2) * 0.012));
        }),
        (wide / n) * 1.5,
        thick * 0.72,
        tone * (0.93 + rand() * 0.16),
        tip,
      );
    }
  };
  const UP = V(0, 1, 0);
  const strand = (points, wide, thick, tone, tip) => {
    const curve = new THREE.CatmullRomCurve3(points),
      thin = wide < 0.03,
      rows = thin ? 14 : 21,
      sides = thin ? 3 : 5,
      spots = [],
      uvs = [],
      tints = [],
      index = [],
      u0 = rand(),
      wave = 0.0025,
      phase = rand() * TAU,
      band = 0.246 + (rand() - 0.5) * 0.026;
    for (let j = 0; j <= rows; j++) {
      const t = 1 - (1 - j / rows) ** 1.55, // finer towards the curl at the end
        o = curve.getPointAt(t),
        sway = wave * Math.sin(t * 9 + phase) * smoothstep(t, 0.35, 1),
        along_ = curve.getTangentAt(t),
        out = o.clone().sub(centre).setY((o.y - centre.y) * 0.6).normalize();
      out.addScaledVector(along_, -out.dot(along_)).normalize();
      const across = V().crossVectors(along_, out),
        w = wide * (0.5 + 0.5 * smoothstep(t, 0, 0.35)) * lerp(1, tip, smoothstep(t, 0.6, 1) ** 1.35),
        h = thick * (0.4 + 0.6 * smoothstep(t, 0, 0.3)) * lerp(1, 0.12, smoothstep(t, 0.68, 1));
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU,
          c = Math.cos(a),
          s = Math.sin(a),
          v = o.clone().addScaledVector(across, c * w * 0.5 + sway).addScaledVector(out, s * h * 0.5 - c * c * h * 0.35);
        spots.push(v.x, v.y, v.z);
        uvs.push(u0 + (i / sides) * 0.9, t);
        // Light rests in a band around the head, the undersides stay deep.
        const shine = Math.exp(-(((o.y - band) / 0.02) ** 2)) * 1.15 * Math.max(0, s),
          rim = Math.max(0, c) ** 6 * 0.2 * smoothstep(s, -0.3, 0.4),
          k = tone * (0.42 + 0.58 * smoothstep(s, -0.6, 0.85)) * lerp(0.94, 1.1, smoothstep(t, 0.55, 1)) * (1 + shine + rim) * (1 - 0.34 * Math.max(0, -c) ** 3);
        tints.push(k * (1 + shine * 0.1 + rim * 0.5), k * (1 + rim * 0.1), k * (1 - shine * 0.05));
        if (i && j) {
          const n = j * (sides + 1) + i;
          index.push(n - sides - 2, n - 1, n - sides - 1, n - sides - 1, n - 1, n);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    parts.push(g);
  };
  // The bell of the bob: how wide it is so far below the crown.
  const BELL = [[0, 0.004], [0.012, 0.054], [0.04, 0.102], [0.1, 0.149], [0.16, 0.171], [0.22, 0.187], [0.265, 0.195], [0.3, 0.187], [0.34, 0.156]],
    bell = (a, deep, k = 1) => {
      // The ends stay short, just under the chin.
      const d = deep > 0.22 ? 0.22 + (deep - 0.22) * 0.76 : deep,
        w = along(BELL, d) * k;
      return V(Math.sin(a) * w, 0.336 - d, Math.cos(a) * w * 0.97 - 0.01);
    };
  // What the locks lie on: dark, so no gap ever shows through to the other side.
  {
    const g = new THREE.SphereGeometry(1, cut(28), cut(12), 0, TAU, 0, Math.PI / 2),
      q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const a = Math.atan2(q.getX(i), q.getZ(i)),
        t = Math.acos(clamp(q.getY(i), -1, 1)) / (Math.PI / 2),
        v = bell(a, 0.012 + t ** 1.4 * (0.085 + 0.09 * smoothstep(-Math.cos(a), -0.3, 0.4)), t ? 0.93 : 0);
      q.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    parts.push(paint(g, 0.78));
  }
  /** Around the back, from ear to ear; the tips turn in or flick out. */
  const layer = (count, from, wide, k, low, tone, spread, flick) => {
    for (let i = 0; i < count; i++) {
      const a = lerp(from, TAU - from, (i + 0.5) / count) + (rand() - 0.5) * spread,
        end = low + (rand() - 0.5) * 0.024,
        // Neighbours curl the same way: the ends fall in clumps.
        turn = (Math.sin(i * 1.3 + count) > 0 ? 1 : -1) * (0.02 + rand() * 0.045),
        out = rand() < flick,
        m = k * (0.985 + rand() * 0.03);
      // Beside the ears they come from behind them.
      const side = Math.max(0, 1 - Math.abs(Math.abs(Math.PI - a) - (Math.PI - from)) / 0.5) * 0.22 * Math.sign(Math.PI - a);
      lock(
        [
          bell(a - side * 1.6, 0.004, 0.6),
          bell(a - side * 1.5, 0.03, m),
          bell(a - side, 0.1, m),
          bell(a, 0.18, m),
          bell(a - turn * 0.2, lerp(0.18, end, 0.4), m),
          bell(a - turn * 0.5, lerp(0.18, end, 0.68), m * 1.01),
          bell(a + turn * 0.1, lerp(0.18, end, 0.88), m * 0.99),
          ...(out
            ? [bell(a + turn * 0.9, end - 0.008, m * 1.0), bell(a + turn * 2.0, end + 0.008, m * 1.03), bell(a + turn * 3.0, end + 0.014, m * 1.06), bell(a + turn * 3.8, end + 0.012, m * 1.09)]
            : [bell(a + turn * 0.9, end - 0.006, m * 0.95), bell(a + turn * 2.0, end + 0.012, m * 0.91), bell(a + turn * 3.0, end + 0.02, m * 0.86), bell(a + turn * 3.8, end + 0.022, m * 0.82)]),
        ],
        wide * (0.85 + rand() * 0.35),
        0.022,
        tone * (0.9 + rand() * 0.2),
        0.07,
      );
    }
  };
  layer(15, 1.95, 0.074, 0.93, 0.375, 0.5, 0.05, 0);
  layer(19, 1.88, 0.066, 0.98, 0.365, 0.78, 0.12, 0.25);
  layer(17, 1.86, 0.056, 1.02, 0.315, 1, 0.2, 0.5);
  layer(13, 1.9, 0.042, 1.045, 0.27, 1.1, 0.25, 0.6);
  layer(15, 1.88, 0.034, 1.055, 0.325, 1.16, 0.3, 0.7);
  layer(12, 1.9, 0.03, 1.06, 0.23, 1.2, 0.3, 0.4);
  // Loose ends: many thin curls along the hem.
  for (let i = 0; i < 60; i++) {
    const a = lerp(1.95, TAU - 1.95, (i + rand()) / 60),
      d = 0.215 + rand() * 0.07,
      end = 0.3 + rand() * 0.062,
      t = (rand() - 0.5) * 0.3,
      k = 1.0 + rand() * 0.04;
    lock([bell(a, d, k), bell(a - t * 0.2, lerp(d, end, 0.5), k * 1.02), bell(a + t * 0.1, end - 0.01, k * 1.01), bell(a + t * 0.35, end + 0.006, k * 1.03), bell(a + t * 0.7, end + 0.012, k * 1.07), bell(a + t, end + 0.004, k * 1.1)], 0.011 + rand() * 0.01, 0.006, 1 + rand() * 0.25, 0.06);
  }
  for (const s of [-1, 1]) {
    // Down the temple, swept back to the clips above the ear.
    if (s > 0)
      for (const [a, d, k, w] of [[1.02, 0.15, 0.93, 0.052], [1.12, 0.172, 0.88, 0.05], [1.2, 0.19, 0.84, 0.046], [1.0, 0.196, 0.82, 0.036], [1.3, 0.2, 0.8, 0.036]])
        lock([bell(a - 0.2, 0.05, 1.02), bell(a - 0.1, 0.09, 1.03), bell(a, d - 0.03, k + 0.05), bell(a + 0.2, d, k), bell(a + 0.42, d + 0.018, k - 0.01), bell(a + 0.68, d + 0.03, k)], w, 0.016, 0.95 + w, 0.1);
    // Over the ear and back behind it.
    lock([bell(s * 1.0, 0.006), bell(s * 1.15, 0.04, 1.02), bell(s * 1.3, 0.1, 1.04), bell(s * 1.62, 0.14, 1.03), bell(s * 2.02, 0.19, 1.0), bell(s * 2.25, 0.3, 0.98)], 0.07, 0.024, 0.9);
    lock([bell(s * 1.2, 0.006), bell(s * 1.4, 0.04, 1.02), bell(s * 1.55, 0.1, 1.05), bell(s * 1.86, 0.17, 1.03), bell(s * 2.08, 0.24, 1.03), bell(s * 2.12, 0.33, 1.0), bell(s * 2.05, 0.35, 1.08)], 0.07, 0.024, 1);
    lock([bell(s * 0.8, 0.006), bell(s * 0.95, 0.04, 1.04), bell(s * 1.1, 0.09, 1.07), bell(s * 1.36, 0.125, 1.05), bell(s * 1.68, 0.15, 1.03), bell(s * 2.02, 0.18, 1.0)], 0.056, 0.022, 1.02);
    for (const [a, end, w, tone] of [[0.6, 0.165, 0.05, 0.98], [0.76, 0.2, 0.05, 1.04], [0.92, 0.215, 0.05, 0.96]])
      lock([V(s * 0.004, 0.324, 0.035), V(s * 0.03, 0.331, 0.05), bell(s * a, 0.04, 1.07), bell(s * a, 0.09, 1.04), bell(s * (a + 0.02), 0.14, 0.99), bell(s * (a + 0.03), end - 0.02, 0.92), bell(s * a, end, 0.88)], w, 0.018, tone, 0.07);
    if (s > 0) {
      // Her left: a broad panel from the parting past the temple to the jaw, just before the ear.
      for (const [a, w, tone, end, lean] of [[1.3, 0.046, 0.9, 0.36, -0.06], [1.17, 0.046, 1, 0.38, -0.12], [1.05, 0.03, 1.08, 0.33, -0.14], [1.24, 0.018, 1.16, 0.39, -0.22]])
        lock([V(-0.002, 0.322, 0.03 + (1.3 - a) * 0.06), V(0.03, 0.334, 0.03 + (1.3 - a) * 0.12), bell(a - 0.16, 0.05, 1.04), bell(a - 0.08, 0.11, 1.0), bell(a, 0.17, 0.9), bell(a + 0.03, 0.23, 0.785), bell(a + 0.02, 0.29, 0.72), bell(a + lean * 0.2, end - 0.035, 0.7), bell(a + lean * 0.5, end - 0.01, 0.7), bell(a + lean * 0.9, end + 0.006, 0.71), bell(a + lean * 1.5, end + 0.012, 0.74)], w, 0.018, tone, 0.09);
      // Two wisps before it that curl towards the cheek.
      lock([bell(0.95, 0.07, 1.03), bell(1.02, 0.14, 1.0), bell(1.05, 0.21, 0.87), bell(1.05, 0.27, 0.81), bell(1.0, 0.31, 0.8)], 0.013, 0.007, 1.2, 0.06);
      lock([bell(1.0, 0.07, 1.04), bell(1.08, 0.15, 0.98), bell(1.12, 0.23, 0.84), bell(1.12, 0.3, 0.79), bell(1.08, 0.35, 0.79)], 0.012, 0.007, 1.2, 0.06);
      continue;
    }
    // The two sweeps that part at the crown and fall in front of the ears.
    lock([V(s * -0.004, 0.32, 0.03), V(s * 0.024, 0.336, 0.026), V(s * 0.08, 0.314, 0.036), bell(s * 1.0, 0.11, 1.045), bell(s * (s > 0 ? 1.12 : 1.08), 0.18, s > 0 ? 0.98 : 1.05), bell(s * (s > 0 ? 1.14 : 1.05), 0.25, s > 0 ? 0.86 : 1.0), bell(s * (s > 0 ? 1.14 : 0.98), 0.32, s > 0 ? 0.8 : 0.92), bell(s * (s > 0 ? 1.0 : 0.84), 0.365, s > 0 ? 0.78 : 0.84)], s > 0 ? 0.05 : 0.062, 0.022, 1.02, 0.06);
    lock([V(s * -0.002, 0.318, 0.04), V(s * 0.026, 0.329, 0.048), V(s * 0.074, 0.305, 0.074), bell(s * 0.84, 0.12, 1.06), bell(s * 0.92, 0.18, 1.02), bell(s * 0.96, 0.235, 0.94), bell(s * 0.86, 0.275, 0.9)], 0.036, 0.018, 1.08, 0.05);
    if (s < 0) lock([V(s * 0.0, 0.326, 0.005), V(s * 0.04, 0.332, 0.004), bell(s * 1.2, 0.05, 1.08), bell(s * 1.24, 0.11, 1.09), bell(s * 1.22, 0.18, 1.06), bell(s * 1.18, 0.26, 1.02), bell(s * 1.14, 0.33, 0.97), bell(s * 1.05, 0.37, 0.92)], s < 0 ? 0.066 : 0.034, 0.022, 0.95, 0.06);
    // A wisp that curls in over the cheek.
    lock([bell(s * 0.95, 0.07, 1.03), bell(s * 0.92, 0.15, 1.08), bell(s * 0.86, 0.21, 1.06), bell(s * 0.78, 0.265, 0.98), bell(s * 0.62, 0.288, 0.92)], 0.011, 0.007, 1.25, 0.06);
    lock([bell(s * 1.0, 0.07, 1.03), bell(s * 1.0, 0.15, 1.07), bell(s * 0.98, 0.23, 1.06), bell(s * 0.96, 0.3, 0.98), bell(s * 0.8, 0.335, 0.9)], 0.012, 0.007, 1.2, 0.06);
  }
  // Straight from behind each ear, over the neck, with curling ends.
  for (const s of [-1, 1])
    for (const [a, k, end, w] of [[1.9, 0.78, 0.38, 0.04], [1.94, 0.83, 0.39, 0.05], [2.04, 0.88, 0.39, 0.05], [2.2, 0.9, 0.38, 0.054], [2.0, 0.93, 0.345, 0.034], [2.14, 0.97, 0.36, 0.036]])
      lock([bell(s * (a - 0.1), 0.1, 0.96), bell(s * (a + 0.02), 0.16, k + 0.04), bell(s * a, 0.22, k), bell(s * (a + 0.02), 0.29, k), bell(s * (a - 0.03), end - 0.02, k + 0.02), bell(s * (a - 0.07), end, k + 0.03), bell(s * (a - 0.14), end + 0.01, k + 0.07), bell(s * (a - 0.22), end + 0.008, k + 0.11)], w, 0.018, 0.86 + rand() * 0.24, 0.07);
  // Round the ear and forward again under it, and close to the neck all the way round: no bare nape.
  for (const s of [-1, 1])
    for (const [a, k, end, w, tone] of [[1.86, 0.78, 0.375, 0.042, 0.82], [1.92, 0.82, 0.365, 0.042, 0.96], [2.0, 0.86, 0.375, 0.046, 0.9], [1.9, 0.86, 0.36, 0.02, 1.12]])
      lock([bell(s * (a - 0.05), 0.09, 0.97), bell(s * (a + 0.02), 0.15, k + 0.08), bell(s * (a + 0.02), 0.21, k), bell(s * (a - 0.04), 0.27, k - 0.06), bell(s * (a - 0.16), 0.33, k - 0.12), bell(s * (a - 0.27), end - 0.01, k - 0.15), bell(s * (a - 0.36), end + 0.01, k - 0.13)], w, 0.018, tone, 0.08);
  layer(15, 1.72, 0.07, 0.6, 0.375, 0.55, 0.05, 0);
  layer(15, 1.8, 0.066, 0.74, 0.372, 0.68, 0.08, 0.1);
  // On her right the hair hangs over more of the ear.
  for (const [a, k] of [[0.98, 0.86], [1.1, 0.88], [1.3, 0.88], [1.5, 0.9]])
    lock([bell(-a, 0.04, 1), bell(-a, 0.1, 0.98), bell(-a, 0.17, k + 0.03), bell(-a, 0.25, k), bell(-a - 0.02, 0.32, k), bell(-a + 0.08, 0.36, k - 0.04)], 0.062, 0.02, 0.9, 0.06);
  lock([bell(-1.25, 0.03, 1.05), bell(-1.4, 0.1, 1.08), bell(-1.42, 0.18, 1.08), bell(-1.4, 0.26, 1.07), bell(-1.34, 0.33, 1.0), bell(-1.2, 0.36, 0.95)], 0.05, 0.02, 1.05, 0.06);
  // The fringe: a bunch in the middle that nearly touches the eyes, a gap, and locks that sweep
  // to both temples.
  const fringe = (x0, x1, end, wide, tone = 1, lean = 0) => {
    const z = (x, y) => Math.sqrt(Math.max(0.002, 1 - (x / 0.165) ** 2)) * (0.157 + 0.012 * smoothstep(0.3 - y, 0, 0.1));
    lock(
      [
        V(x0 * 0.1 + 0.002, 0.316, 0.02),
        V(x0 * 0.36 + 0.002, 0.3195, 0.072),
        V(x0 * 0.76, 0.286, z(x0 * 0.76, 0.286) * 0.9),
        V(lerp(x0, x1, 0.3), 0.222, z(x0, 0.222) - 0.002),
        V(lerp(x0, x1, 0.65), lerp(0.222, end, 0.55), z(x1, 0.17) + 0.003),
        V(x1, end, z(x1, end)),
        V(x1 + lean, end - 0.006, z(x1, end) - 0.003),
      ],
      wide * 1.05,
      0.016,
      tone,
      0.05,
    );
  };
  for (const args of [
    [-0.108, -0.112, 0.118, 0.042, 0.94, 0.006],
    [-0.088, -0.099, 0.146, 0.034, 1, -0.006],
    [-0.072, -0.084, 0.17, 0.028, 1.06, -0.006],
    [-0.046, -0.034, 0.142, 0.032, 0.98, 0.008],
    [-0.03, -0.018, 0.132, 0.034, 1.06, 0.01],
    [-0.012, 0.0, 0.127, 0.034, 0.98, 0.01],
    [0.004, 0.012, 0.14, 0.026, 1.08, 0.008],
    [0.036, 0.062, 0.18, 0.03, 1, 0.01],
    [0.054, 0.08, 0.158, 0.034, 1.05, 0.01],
    [0.076, 0.1, 0.138, 0.036, 0.97, 0.008],
    [0.098, 0.108, 0.114, 0.04, 1.02, 0.004],
    [-0.12, -0.126, 0.1, 0.05, 0.98, 0.004],
    [0.12, 0.124, 0.122, 0.05, 0.98, -0.002],
    // Thin strands over the gaps.
    [-0.06, -0.066, 0.128, 0.01, 1.2, -0.008],
    [-0.03, -0.046, 0.12, 0.009, 1.2, -0.01],
    [0.016, 0.028, 0.142, 0.01, 1.2, 0.012],
    [0.026, 0.042, 0.152, 0.009, 1.25, 0.012],
    [0.06, 0.084, 0.126, 0.01, 1.2, 0.01],
    [-0.095, -0.104, 0.104, 0.01, 1.2, 0.012],
  ])
    fringe(args[0], args[1], args[2] + 0.012, ...args.slice(3));
  // Single hairs that stand off the bob and catch the light.
  for (const [a, k] of [[1.9, 1.09], [-1.9, 1.1], [2.2, 1.09], [-2.2, 1.09], [2.8, 1.08], [-2.9, 1.08]])
    lock([bell(a, 0.03, 1.05), bell(a, 0.1, k), bell(a, 0.18, k * 1.02), bell(a, 0.26, k * 1.01), bell(a * 0.99, 0.33, k * 0.99)], 0.006, 0.005, 1.4, 0.2);
  for (const [x, z, y] of [[-0.045, 0.02, 0.008], [0.055, 0.01, 0.007], [0.03, -0.04, 0.007]])
    lock([V(0.002, 0.33, 0.0), V(x * 0.5, 0.338 + y, z * 0.6), V(x * 1.5, 0.33 + y * 0.6, z * 1.3), V(x * 2.2, 0.298, z * 1.8)], 0.005, 0.004, 1.3, 0.2);
  return parts;
}

/**
 * A surface drawn around a shape given by its distance function: one closed skin, so what grows
 * out of something else does so without a seam. `size` is the grid's step.
 */
function skinOver(distance, [x0, y0, z0], [x1, y1, z1], size, tint) {
  const nx = Math.ceil((x1 - x0) / size) + 1,
    ny = Math.ceil((y1 - y0) / size) + 1,
    nz = Math.ceil((z1 - z0) / size) + 1,
    at = (i, j, k) => (k * ny + j) * nx + i,
    field = new Float32Array(nx * ny * nz),
    spot = new Int32Array(nx * ny * nz).fill(-1),
    spots = [],
    tints = [],
    index = [];
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[at(i, j, k)] = distance(x0 + i * size, y0 + j * size, z0 + k * size);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        // One point in every cell the surface runs through, in the middle of its crossings.
        let n = 0,
          x = 0,
          y = 0,
          z = 0;
        const cross = (a, b) => {
          const p = field[at(i + a[0], j + a[1], k + a[2])],
            q = field[at(i + b[0], j + b[1], k + b[2])];
          if (p < 0 === q < 0) return;
          const t = p / (p - q);
          x += lerp(a[0], b[0], t);
          y += lerp(a[1], b[1], t);
          z += lerp(a[2], b[2], t);
          n++;
        };
        for (const u of [0, 1])
          for (const v of [0, 1]) {
            cross([0, u, v], [1, u, v]);
            cross([u, 0, v], [u, 1, v]);
            cross([u, v, 0], [u, v, 1]);
          }
        if (!n) continue;
        spot[at(i, j, k)] = spots.length / 3;
        const p = [x0 + (i + x / n) * size, y0 + (j + y / n) * size, z0 + (k + z / n) * size];
        spots.push(...p);
        tints.push(...tint(...p));
      }
  const quad = (a, b, c, d, flip) => (flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const here = field[at(i, j, k)] < 0,
          c = (a, b, d) => spot[at(i - a, j - b, k - d)];
        if (here !== field[at(i + 1, j, k)] < 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), !here);
        if (here !== field[at(i, j + 1, k)] < 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), !here);
        if (here !== field[at(i, j, k + 1)] < 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), !here);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((spots.length / 3) * 2), 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  g.setIndex(index);
  // Normals from the shape itself: smoother than its facets.
  const e = size * 0.5,
    normals = [];
  for (let i = 0; i < spots.length; i += 3) {
    const [x, y, z] = spots.slice(i, i + 3),
      n = V(distance(x + e, y, z) - distance(x - e, y, z), distance(x, y + e, z) - distance(x, y - e, z), distance(x, y, z + e) - distance(x, y, z - e)).normalize();
    normals.push(n.x, n.y, n.z);
  }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

/** A relaxed hand, palm towards the thigh: wrist, palm, fingers and thumb in one skin. */
function hand(s) {
  const melt = (a, b, k) => {
      const h = Math.max(k - Math.abs(a - b), 0) / k;
      return Math.min(a, b) - (h * h * k) / 4;
    },
    limb = (p, a, b, r0, r1) => {
      const d = b.map((v, i) => v - a[i]),
        q = p.map((v, i) => v - a[i]),
        t = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1);
      return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - lerp(r0, r1, t);
    };
  // Each finger: knuckle, middle joint, tip.
  const fingers = [[-0.0158, 0.024], [-0.0053, 0.031], [0.0054, 0.033], [0.0157, 0.028]].map(([z, len]) => [
    [0.0008, -0.034, z * 0.86],
    [0.0012, -0.043 - len * 0.42, z * 1.06],
    [-0.0062, -0.043 - len, z * 1.09],
  ]);
  const parts = (x, y, z) => {
    const p = [x * s, y, z];
    let apart = 1;
    for (const [a, b, c] of fingers) apart = melt(apart, melt(limb(p, a, b, 0.0056, 0.0052), limb(p, b, c, 0.0052, 0.0043), 0.002), 0.0009);
    const box = [Math.max(0, Math.abs(p[0]) - 0.0035), Math.max(0, Math.abs(y + 0.0275) - 0.0125), Math.max(0, Math.abs(z) - 0.0108)],
      palm = Math.hypot(...box) - 0.0082,
      thumb = melt(limb(p, [-0.002, -0.016, 0.009], [-0.006, -0.03, 0.0225], 0.0078, 0.0062), limb(p, [-0.006, -0.03, 0.0225], [-0.0085, -0.045, 0.0258], 0.0062, 0.0046), 0.004),
      // The wrist narrows a little on its way into the palm.
      arm = limb([p[0], y, z * 0.96], [0, 0.012, 0], [0, -0.022, 0], 0.0162, 0.0098);
    return [melt(melt(palm, apart, 0.009), arm, 0.009), thumb, apart];
  };
  const distance = (x, y, z) => {
      const [rest, thumb] = parts(x, y, z);
      // Ends flat, inside the forearm.
      return Math.max(melt(rest, thumb, 0.009), y - 0.004);
    },
    blush = (x, y, z) => {
      // Rosy finger ends and knuckles.
      const k = 0.09 * smoothstep(-y, 0.058, 0.078) + 0.05 * Math.exp(-(((y + 0.037) / 0.005) ** 2));
      return [1, 1 - k, 1 - k * 1.1];
    };
  return skinOver(distance, [-0.024, -0.086, -0.028], [0.024, 0.01, 0.036], fine < 1 ? 0.0036 : 0.0021, blush);
}

/** The front of the apron: canvas, the button band, seams and stitching. */
function apronFront(g) {
  const S = 1024;
  apronCloth(g, S, S);
  // Shade towards the sides and under the bust, light down the middle.
  const across = g.createLinearGradient(0, 0, S, 0);
  for (const [t, c] of [[0, '#0c080660'], [0.25, '#0c080600'], [0.42, '#ffe7c812'], [0.6, '#ffe7c810'], [0.75, '#0c080600'], [1, '#0c080660']]) across.addColorStop(t, c);
  g.fillStyle = across;
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#ffffff0c';
  g.fillRect(S / 2 - 26, 0, 52, S);
  g.fillStyle = '#14100e';
  g.fillRect(S / 2 + 25, 0, 5, S);
  g.fillRect(S / 2 - 29, 0, 3, S);
  for (const x of [-20, 17]) stitch(g, [[S / 2 + x, 100], [S / 2 + x, S]], '#8f7860', [10, 8], 2.6);
  for (const y of [16, 30]) stitch(g, [[20, S - y], [S - 20, S - y]], '#8f7860', [10, 8], 2.6);
  for (const s of [-1, 1]) {
    // The seam from the armhole to the hem, and the edge of the armhole.
    const x = S / 2 + s * 330;
    g.strokeStyle = '#14100e90';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, 330);
    g.quadraticCurveTo(x + s * 20, 600, x + s * 34, S);
    g.stroke();
    stitch(g, [[x + s * 9, 330], [x + s * 29, 600], [x + s * 43, S - 30]], '#8f786090', [10, 8], 2.4);
  }
}

// ---------- shoes: pictures and shapes share these measures ----------
const FOOT = 0.108,
  top = (z) => lerp(0.07, 0.034, smoothstep(z, -0.15, 0.8));
/** Where a place on the unit ball lands on the upper. */
const last = (x, y, z) => [Math.sign(x) * Math.abs(x) ** 0.78 * 0.0485, Math.max(0, y) ** 0.78 * top(z), Math.sign(z) * Math.abs(z) ** 0.84 * (FOOT - 0.006)];
/** Which panel a place belongs to: how far inside its edge (toe cap, lace stay, heel, side). */
const panels = (x, y, z) => ({
  side: Math.min(0.022 - y - 0.1 * z, Math.min(z + 0.052, 0.05 - z)),
  toe: Math.min(0.021 - y + 0.3 * (z - 0.07), z - 0.044),
  heel: Math.min(-0.042 - z + (y - 0.02) * 0.4, 0.064 - y),
  stay: Math.min(0.026 - Math.abs(x) - 0.12 * Math.max(0, z - 0.03), Math.min(z + 0.02, 0.071 - z)),
});
function shoeUpper(g, w, h) {
  const im = g.createImageData(w, h),
    paintOf = { side: [201, 178, 153], toe: [198, 174, 148], heel: [203, 181, 156], stay: [178, 168, 157] };
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const phi = ((i + 0.5) / w) * TAU,
        th = ((j + 0.5) / h) * Math.PI,
        [x, y, z] = last(-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)),
        q = panels(x, y, z);
      let c = [247, 240, 230];
      for (const k in paintOf) {
        const t = smoothstep(q[k], -0.0004, 0.0004),
          seam = 1 - 0.42 * Math.exp(-(((q[k] + 0.0006) / 0.0007) ** 2)),
          thread = 1 + 0.16 * Math.exp(-(((q[k] - 0.0024) / 0.0005) ** 2)) * (Math.sin((x + z + y) * 2600) > 0 ? 1 : -0.6);
        c = c.map((v, n) => lerp(v, paintOf[k][n], t) * seam * thread);
      }
      const shade = (0.8 + 0.2 * smoothstep(y, 0, 0.012)) * (1 + (rand() - 0.5) * 0.05);
      im.data.set([...c.map((v) => v * shade), 255], (j * w + i) * 4);
    }
  g.putImageData(im, 0, 0);
}
function shoeSole(g, w, h) {
  const im = g.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = ((i + 0.5) / w - 0.5) * TAU,
        cos = Math.cos(a),
        z = (Math.sign(cos) * Math.abs(cos) ** (2 / 2.4) * FOOT) / 0.108,
        y = (1 - (j + 0.5) / h) * 0.045,
        guard = 0.0105 + 0.018 * smoothstep(z, 0.076, 0.107) + 0.004 * Math.exp(-(((z + 0.018) / 0.02) ** 2)),
        t = smoothstep(y, guard - 0.0004, guard + 0.0004);
      let c = [70, 62, 57].map((v, n) => lerp(v, [246, 238, 227][n], t));
      for (const [cz, cy, rz, ry] of [[-0.066, 0.025, 0.018, 0.0065], [0.03, 0.0185, 0.013, 0.004]]) {
        const e = Math.hypot((z - cz) / rz, (y - cy) / ry);
        c = c.map((v, n) => lerp(v, [214, 164, 122][n], 1 - smoothstep(e, 0.86, 0.98)) * (1 - 0.35 * Math.exp(-(((e - 1) / 0.1) ** 2))));
      }
      // A moulded line along the middle, and shade where it meets the upper.
      const k = (1 - 0.2 * Math.exp(-(((y - 0.031 + 0.004 * Math.sin(a * 2)) / 0.0006) ** 2)) * t) * (1 - 0.25 * smoothstep(y, 0.04, 0.045));
      im.data.set([...c.map((v) => v * k), 255], (j * w + i) * 4);
    }
  g.putImageData(im, 0, 0);
}
/** A chunky trainer: thick pale midsole with a dark toe guard, padded panels, laces. */
function shoe(knee, side, add) {
  // The ground is at -0.255 from the knee.
  const G = -0.255,
    Z = 0.044;
  // Sole: wider at the ball of the foot and the heel, lifted a little under the arch and the toe.
  const waist = (a) => -0.007 * Math.exp(-(((Math.abs(a) - 1.75) / 0.4) ** 2)),
    sole = loft([[G + 0.0445, 0.02, FOOT - 0.048, Z], [G + 0.044, 0.0465, FOOT - 0.012, Z], [G + 0.041, 0.0505, FOOT - 0.007, Z], [G + 0.026, 0.0525, FOOT - 0.004, Z], [G + 0.012, 0.0515, FOOT - 0.005, Z], [G + 0.004, 0.0505, FOOT - 0.008, Z], [G, 0.047, FOOT - 0.013, Z], [G - 0.0002, 0.02, FOOT - 0.058, Z]], {
      rows: 32,
      seg: 56,
      square: 2.4,
      bump: (a, y) => waist(a) - (y - G < 0.011 ? Math.max(0, Math.sin(a * 26)) * 0.0012 : 0),
    });
  {
    const p = sole.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i) - Z,
        y = p.getY(i) - G,
        low = 1 - smoothstep(y, 0, 0.03);
      sole.attributes.uv.setY(i, clamp(y / 0.045, 0.01, 0.99));
      p.setY(i, p.getY(i) + low * (0.012 * smoothstep(z, 0.06, 0.108) + 0.009 * Math.exp(-(((z + 0.018) / 0.02) ** 2)) + 0.004 * smoothstep(-z, 0.085, 0.108)));
    }
    sole.computeVertexNormals();
  }
  add(knee, `Luna_Leg_${side}_sole`, 'sole', sole);
  // The upper: high at the ankle, low and round at the toes; panels stand a little proud.
  const upper = paint(new THREE.SphereGeometry(1, cut(60), cut(36)), 1),
    p = upper.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = last(p.getX(i), p.getY(i), p.getZ(i)),
      q = panels(px, py, pz),
      lift = 0.0026 * Math.max(...Object.values(q).map((v) => smoothstep(v, -0.001, 0.0025))),
      n = V(px / 0.0485, py / 0.05, pz / FOOT).normalize();
    p.setXYZ(i, px + n.x * lift, G + 0.04 + py + n.y * lift, Z + pz + n.z * lift);
  }
  upper.computeVertexNormals();
  add(knee, `Luna_Leg_${side}_sneaker`, 'shoe', upper);
  const surface = (z) => {
      const u = Math.abs((z - Z) / (FOOT - 0.006)) ** (1 / 0.84);
      return G + 0.042 + top(Math.sign(z - Z) * u) * Math.max(0, 1 - u * u) ** 0.39;
    },
    lace = (z, tilt) => tube([V(-0.023, surface(z - tilt) - 0.004, z - tilt), V(-0.012, surface(z) + 0.0035, z - tilt * 0.5), V(0.012, surface(z) + 0.0035, z + tilt * 0.5), V(0.023, surface(z + tilt) - 0.004, z + tilt)], 0.0036, 7, 12),
    laces = [lace(0.1115, 0.002), lace(0.0985, -0.003), lace(0.086, 0.003)];
  // Two loops of the bow.
  for (const s of [-1, 1]) {
    const z = 0.089,
      y = surface(z);
    laces.push(tube([V(0, y + 0.006, z), V(s * 0.012, y + 0.011, z + 0.006), V(s * 0.025, y + 0.002, z + 0.011), V(s * 0.013, y + 0.004, z + 0.007), V(0, y + 0.006, z)], 0.0022, 6, 16));
  }
  add(knee, `Luna_Leg_${side}_sneaker_laces`, 'lace', laces);
}
