import * as THREE from 'three';

// Luna's face and the colour of her skin, painted on the plain white Luna of the Member Room, who has
// neither. The same face as in Windstopia (scripts/luna/model.js), and she blinks.

const SKIN = '#fbd9bf',
  TAU = Math.PI * 2,
  /** The pictures are drawn on 512 units, twice as fine. The eyes lie in a band of 128 units. */
  FINE = 2,
  /** How high the eyes are: in the middle of her glasses. */
  EYES = 327,
  BAND = EYES - 76,
  /** From open to closed. */
  LIDS = [0, 0.45, 0.8, 1];
type Pen = CanvasRenderingContext2D;
/** Whose face: the colour of the skin and how it is toned, all but the eyes, and one eye. */
export type Face = {
  skin: string;
  tone: string;
  still: (g: Pen) => void;
  eye: (g: Pen, s: number, shut: number) => void;
  /** The mouth, for whoever sings: `open` from 0 to 1. It is painted over the one of `still`. */
  mouth?: (g: Pen, open: number) => void;
};
/** The part of the face the mouth moves in, and how many pictures there are of it. */
const LIP = 396,
  MOUTHS = 8;

const glowOn = (g: Pen) => (x: number, y: number, rx: number, ry: number, c: string, a: string) => {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  f.addColorStop(0, c + a);
  f.addColorStop(
    0.55,
    c +
      Math.round(parseInt(a, 16) * 0.45)
        .toString(16)
        .padStart(2, '0'),
  );
  f.addColorStop(1, c + '00');
  g.fillStyle = f;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
};

/** Everything but the eyes. */
function still(g: Pen) {
  const glow = glowOn(g);
  g.fillStyle = SKIN;
  g.fillRect(0, 0, 512, 512);
  g.lineCap = g.lineJoin = 'round';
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
    g.translate(256 + s * 93, EYES);
    g.scale(s * 1.06, 1.06);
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
  // A small mouth: one short line that only just lifts at its ends, and a hint of the lip below.
  glow(256, 434, 13, 5, '#e58f7c', '66');
  g.strokeStyle = '#8f4334';
  g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(241, 421);
  g.bezierCurveTo(247, 425.5, 265, 425.5, 271, 421);
  g.stroke();
}

/** One eye, `shut` from 0 to 1; `s` is the side. */
function eye(g: Pen, s: number, shut: number) {
  const glow = glowOn(g),
    to = (open: number, closed: number) => open + (closed - open) * shut;
  g.lineCap = g.lineJoin = 'round';
  g.save();
  g.translate(256 + s * 93, EYES);
  g.scale(s * 1.06, 1.06);
  if (shut < 1) {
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
  }
  if (shut) {
    // The lid comes down over it.
    g.fillStyle = '#f6cbae';
    g.beginPath();
    g.moveTo(-46, 9);
    g.bezierCurveTo(-37, -46, 24, -58, 51, -15);
    g.lineTo(48, to(-6, 9));
    g.bezierCurveTo(24, to(-52, 38), -28, to(-42, 34), -44, to(8, 10));
    g.closePath();
    g.fill();
  }
  // Upper lashes: a soft thick line that grows outwards and ends in three separate lashes.
  g.fillStyle = '#331a11';
  g.beginPath();
  g.moveTo(-45, to(9, 9));
  g.bezierCurveTo(-36, to(-44, 27), 24, to(-56, 33), 49, to(-14, 5));
  g.bezierCurveTo(53, to(-8, 6), 52, to(-2, 9), 47, to(2, 12));
  g.bezierCurveTo(32, to(-38, 41), -22, to(-37, 38), -40, to(5, 11));
  g.closePath();
  g.fill();
  for (const [x, y, dx, dy, t, low] of [
    [45, -14, 13, -4, 7, 9],
    [38, -26, 10, -7, 5, 15],
    [48, -5, 9, 1, 4, 7],
  ]) {
    const at = to(y, low),
      down = to(dy, 5);
    g.beginPath();
    g.moveTo(x - t * 0.7, at - t * 0.3);
    g.quadraticCurveTo(x + dx * 0.6, at + down * 0.4, x + dx, at + down);
    g.quadraticCurveTo(x + dx * 0.4, at + down * 0.2 + t * 0.7, x - t * 0.2, at + t * 0.8);
    g.fill();
  }
  // The fold of the lid.
  g.strokeStyle = shut > 0.9 ? '#a4603f60' : '#a4603fb0';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(-30, to(-44, -26));
  g.bezierCurveTo(-6, to(-62, -38), 26, to(-58, -34), 46, to(-36, -18));
  g.stroke();
  if (shut < 0.7) {
    // Below: a warm line and two tiny lashes.
    g.strokeStyle = '#7a4029b8';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-16, 40);
    g.quadraticCurveTo(14, 45, 37, 21);
    g.moveTo(34, 26);
    g.lineTo(40, 30);
    g.stroke();
  }
  g.restore();
}

// Deeper than it is drawn: the lights of the gallery are bright.
export const LUNA: Face = { skin: SKIN, tone: '#f8dcd0', still, eye };

/** Gives her skin its colour and its face. What it returns is called with the seconds that passed. */
export function wakeFace(skin: THREE.MeshStandardMaterial, who: Face = LUNA) {
  const sheet = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 512 * FINE;
      return c;
    },
    [plain, eyes] = [sheet(), sheet()],
    [a, b] = [plain, eyes].map((c) => c.getContext('2d')!);
  a.scale(FINE, FINE);
  who.still(a);
  LIDS.forEach((shut, i) => {
    b.save();
    b.beginPath();
    b.rect(0, i * 128 * FINE, 512 * FINE, 128 * FINE);
    b.clip();
    b.translate(0, (i * 128 - BAND) * FINE);
    b.drawImage(plain, 0, 0);
    b.scale(FINE, FINE);
    for (const s of [-1, 1]) who.eye(b, s, shut);
    b.restore();
  });
  const [face, lids] = [plain, eyes].map((c) => {
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      return map;
    }),
    row = { value: 0 },
    sung = { value: 0 };
  let mouths: THREE.CanvasTexture | null = null;
  if (who.mouth) {
    const c = sheet(),
      g = c.getContext('2d')!;
    for (let i = 0; i < MOUTHS; i++) {
      g.save();
      g.beginPath();
      g.rect(0, i * 64 * FINE, 512 * FINE, 64 * FINE);
      g.clip();
      g.translate(0, (i * 64 - LIP) * FINE);
      g.drawImage(plain, 0, 0);
      g.scale(FINE, FINE);
      who.mouth(g, i / (MOUTHS - 1));
      g.restore();
    }
    mouths = new THREE.CanvasTexture(c);
    mouths.colorSpace = THREE.SRGBColorSpace;
    mouths.anisotropy = 4;
  }
  const tone = new THREE.Color(who.tone);
  skin.color.set(who.skin).multiply(tone);
  skin.roughness = 0.82;
  skin.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uFace: { value: face },
      uLids: { value: lids },
      uRow: row,
      uTone: { value: tone },
      uMouths: { value: mouths },
      uSung: sung,
    });
    // From her body at rest back to the head on its own, upright and small, as the face was drawn for.
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFace;')
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        {
          vec2 q = position.xy - vec2(0., 1.2);
          float c = cos(.1), s = sin(.1);
          q = vec2(c * q.x + s * q.y, c * q.y - s * q.x) + vec2(0., 1.2);
          vFace = vec3(q.x / 1.47, q.y / 1.47 - .83, position.z / 1.47);
          // Light falls on the face as on a painted one: evenly, without a dark chin.
          float front = smoothstep(.02, .09, vFace.z) * step(0., vFace.y);
          objectNormal = normalize(mix(objectNormal, normalize(vec3(vFace.x * 3.2, .16, .95)), .6 * front));
        }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFace;
        uniform sampler2D uFace, uLids${mouths ? ', uMouths' : ''};
        uniform float uRow${mouths ? ', uSung' : ''};
        uniform vec3 uTone;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 at = vec2(.5 + vFace.x / .3, vFace.y / .284);
          float t = ((1. - at.y) * 512. - ${BAND}.) / 128.;
          vec3 look = texture2D(uFace, at).rgb,
            lid = texture2D(uLids, vec2(at.x, 1. - (uRow + t) / 4.)).rgb;
          look = mix(look, lid, step(.02, t) * step(t, .98));
          ${
            mouths
              ? `float l = ((1. - at.y) * 512. - ${LIP}.) / 64.;
          look = mix(look, texture2D(uMouths, vec2(at.x, 1. - (uSung + l) / ${MOUTHS}.)).rgb, step(.02, l) * step(l, .98));`
              : ''
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, look * uTone, smoothstep(.015, .055, vFace.z) * smoothstep(.0, .012, vFace.y));
        }`,
      );
  };
  skin.userData = { row };
  skin.customProgramCacheKey = () => (mouths ? 'luna-face sings' : 'luna-face');
  skin.needsUpdate = true;
  /** One blink: which picture, and until when. */
  const BLINK: [number, number][] = [
    [0.035, 1],
    [0.06, 2],
    [0.125, 3],
    [0.165, 2],
    [0.215, 1],
  ];
  let wait = 1.5,
    at = 9;
  /** `shut` keeps the eyes at least that far closed, `open` is how wide the mouth is. */
  return (dt: number, shut = 0, open = 0) => {
    at += dt;
    if ((wait -= dt) < 0) {
      at = 0;
      // Now and then twice in a row.
      wait = Math.random() < 0.16 ? 0.32 : 2.2 + Math.random() * 3.4;
    }
    row.value = Math.max(BLINK.find(([end]) => at < end)?.[1] ?? 0, Math.round(shut * 3));
    sung.value = Math.round(open * (MOUTHS - 1));
  };
}
