import type { Face } from './luna-face';

// The face of the young man: as simple and round as Luna's, but with thick straight brows, lower and
// narrower eyes without lashes, no blush, and a firmer mouth and chin.

export const MAN_SKIN = '#e2a67c',
  TAU = Math.PI * 2,
  EYES = 327,
  /** How far each eye is from the middle, and how much of the drawn size it has. */
  APART = 88,
  SIZE = 0.98;
export type Pen = CanvasRenderingContext2D;

export const glow = (
  g: Pen,
  x: number,
  y: number,
  rx: number,
  ry: number,
  c: string,
  a: number,
) => {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  f.addColorStop(0, `rgba(${c},${a})`);
  f.addColorStop(0.55, `rgba(${c},${a * 0.45})`);
  f.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = f;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
};

function still(g: Pen) {
  g.fillStyle = MAN_SKIN;
  g.fillRect(0, 0, 512, 512);
  g.lineCap = g.lineJoin = 'round';
  // The shade of the fringe; light on the middle of the face; shade under the cheekbones and the lip.
  const brow = g.createLinearGradient(0, 170, 0, 320);
  brow.addColorStop(0, 'rgba(160,88,60,.7)');
  brow.addColorStop(1, 'rgba(160,88,60,0)');
  g.fillStyle = brow;
  g.fillRect(0, 0, 512, 330);
  glow(g, 256, 372, 60, 56, '250,206,164', 0.6);
  glow(g, 256, 474, 48, 20, '250,206,164', 0.45);
  for (const s of [-1, 1]) {
    glow(g, 256 + s * 150, 432, 60, 46, '176,98,66', 0.32);
    glow(g, 256 + s * 112, 384, 46, 20, '214,116,84', 0.22);
  }
  for (const s of [-1, 1]) {
    g.save();
    g.translate(256 + s * APART, EYES);
    g.scale(s, 1);
    // Brow: thick and nearly straight, thinning only at its outer end.
    g.fillStyle = '#2a1d1b';
    g.beginPath();
    g.moveTo(-37, -58);
    g.bezierCurveTo(-20, -68, 18, -78, 50, -66);
    g.quadraticCurveTo(57, -62, 60, -55);
    g.bezierCurveTo(36, -64, 4, -58, -34, -45);
    g.quadraticCurveTo(-41, -50, -37, -58);
    g.fill();
    g.restore();
  }
  // Nose: its shaded side, a touch of light, and a short line below.
  glow(g, 266, 366, 11, 26, '176,96,64', 0.42);
  glow(g, 256, 378, 20, 9, '168,86,58', 0.6);
  g.fillStyle = 'rgba(255,232,204,.85)';
  g.beginPath();
  g.ellipse(253, 361, 3.6, 6, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#8a4a34';
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(246, 379);
  g.quadraticCurveTo(255, 384, 264, 379);
  g.stroke();
  // Mouth: wide and level, one end a little higher; the shade of the lip.
  glow(g, 256, 438, 20, 6, '160,78,58', 0.55);
  g.strokeStyle = '#6f3428';
  g.lineWidth = 4.2;
  g.beginPath();
  g.moveTo(233, 424);
  g.bezierCurveTo(244, 426, 266, 427, 281, 420);
  g.stroke();
}

function eye(g: Pen, s: number, shut: number) {
  const to = (open: number, closed: number) => open + (closed - open) * shut;
  g.lineCap = g.lineJoin = 'round';
  g.save();
  g.translate(256 + s * APART, EYES + 4);
  g.scale(s * SIZE, SIZE);
  glow(g, 0, -12, 56, 34, '168,92,62', 0.3);
  if (shut < 1) {
    // The white: flat above, a shallow bow below.
    g.beginPath();
    g.moveTo(-37, 3);
    g.bezierCurveTo(-28, -24, 18, -31, 41, -9);
    g.bezierCurveTo(40, 12, 27, 25, 4, 27);
    g.bezierCurveTo(-18, 27, -32, 18, -37, 3);
    g.closePath();
    const white = g.createLinearGradient(0, -28, 0, 26);
    white.addColorStop(0, '#b9988a');
    white.addColorStop(0.45, '#f6ebe2');
    white.addColorStop(1, '#fdf6f0');
    g.fillStyle = white;
    g.fill();
    g.save();
    g.clip();
    const iris = g.createLinearGradient(0, -28, 0, 28);
    iris.addColorStop(0, '#1d1110');
    iris.addColorStop(0.5, '#44291f');
    iris.addColorStop(1, '#80523a');
    g.fillStyle = iris;
    g.beginPath();
    g.ellipse(0, -1, 22.5, 27, 0, 0, TAU);
    g.fill();
    g.strokeStyle = '#1c100e';
    g.lineWidth = 3.4;
    g.stroke();
    g.fillStyle = '#120a09';
    g.beginPath();
    g.ellipse(0, 0, 9, 11, 0, 0, TAU);
    g.fill();
    const under = g.createLinearGradient(0, -30, 0, -6);
    under.addColorStop(0, 'rgba(20,8,6,.75)');
    under.addColorStop(1, 'rgba(20,8,6,0)');
    g.fillStyle = under;
    g.fillRect(-50, -40, 100, 36);
    g.restore();
    // Light comes into both eyes from the same side.
    g.save();
    g.scale(s, 1);
    g.fillStyle = '#fffaf2';
    g.beginPath();
    g.ellipse(7, -10, 5.6, 6.4, 0.3, 0, TAU);
    g.fill();
    g.restore();
  }
  if (shut) {
    g.fillStyle = '#d6976f';
    g.beginPath();
    g.moveTo(-42, 6);
    g.bezierCurveTo(-32, -32, 20, -40, 46, -13);
    g.lineTo(43, to(-8, 7));
    g.bezierCurveTo(22, to(-32, 25), -24, to(-26, 22), -39, to(5, 7));
    g.closePath();
    g.fill();
  }
  // The upper lid: a firm dark line, no lashes.
  g.fillStyle = '#20130f';
  g.beginPath();
  g.moveTo(-41, to(7, 7));
  g.bezierCurveTo(-30, to(-29, 19), 18, to(-38, 24), 45, to(-13, 4));
  g.quadraticCurveTo(48, to(-7, 7), 43, to(-3, 9));
  g.bezierCurveTo(20, to(-25, 30), -22, to(-21, 27), -37, to(6, 10));
  g.closePath();
  g.fill();
  // The fold above it, close to the lid.
  g.strokeStyle = `rgba(132,70,48,${0.75 - 0.4 * shut})`;
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(-22, to(-32, -16));
  g.bezierCurveTo(0, to(-42, -24), 26, to(-39, -22), 43, to(-24, -12));
  g.stroke();
  if (shut < 0.7) {
    g.strokeStyle = 'rgba(122,64,44,.6)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-12, 29);
    g.quadraticCurveTo(12, 32, 32, 17);
    g.stroke();
  }
  g.restore();
}

export const PEMUDA: Face = { skin: MAN_SKIN, tone: '#ffffff', still, eye };
