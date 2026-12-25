import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Old picture-tube televisions. Every model is one unit wide, stands on y = 0 and looks along +z
// with its front in z = 0. What is on their screens is drawn by one shader for all of them.

type G = THREE.BufferGeometry;
/** Coloured, with its uv kept for the grain of the wood. */
const paint = (g: G, color: number) => {
  const one = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(color),
    data = new Float32Array(one.attributes.position.count * 3);
  for (let i = 0; i < data.length; i += 3) c.toArray(data, i);
  one.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return one;
};
const outline = <T extends THREE.Path>(
  path: T,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  const l = x - w / 2,
    b = y - h / 2;
  path
    .moveTo(l + r, b)
    .lineTo(l + w - r, b)
    .quadraticCurveTo(l + w, b, l + w, b + r)
    .lineTo(l + w, b + h - r)
    .quadraticCurveTo(l + w, b + h, l + w - r, b + h)
    .lineTo(l + r, b + h)
    .quadraticCurveTo(l, b + h, l, b + h - r)
    .lineTo(l, b + r)
    .quadraticCurveTo(l, b, l + r, b);
  return path;
};
type Pane = { x: number; y: number; w: number; h: number };
/** A plate with a window in it; its front lies in z = 0. */
const framed = (
  outer: Pane & { r: number },
  hole: Pane & { r: number },
  depth: number,
  bevel: number,
) => {
  const s = outline(new THREE.Shape(), outer.x, outer.y, outer.w, outer.h, outer.r);
  s.holes.push(outline(new THREE.Path(), hole.x, hole.y, hole.w, hole.h, hole.r));
  return new THREE.ExtrudeGeometry(s, {
    depth: depth - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 8,
  }).translate(0, 0, bevel - depth);
};
const slab = (x: number, y: number, z: number, w: number, h: number, d: number) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const knob = (x: number, y: number, r: number, long = 0.03) =>
  new THREE.CylinderGeometry(r * 0.88, r, long, 18)
    .rotateX(Math.PI / 2)
    .translate(x, y, long / 2 - 0.004);

const DARK = 0x16130f,
  CHROME = 0xc9c3b6,
  CREAM = 0xd8cdb4;
export const DEEP = 0.46;

type Model = {
  high: number;
  screen: Pane;
  /** Its cabinet is of wood; the others are of plastic in a colour of their own. */
  wooden: boolean;
  body: G;
  trim: G;
};
function model(
  high: number,
  screen: Pane,
  round: number,
  wooden: boolean,
  trim: G[],
  foot = 0,
): Model {
  const box = { x: 0, y: foot + (high - foot) / 2, w: 1, h: high - foot, r: round },
    lip = { ...screen, w: screen.w + 0.05, h: screen.h + 0.05, r: 0.07 };
  return {
    high,
    screen,
    wooden,
    body: paint(framed(box, lip, DEEP, 0.014), 0xffffff),
    trim: mergeGeometries([
      // The black mask around the glass, set back a little.
      paint(
        framed(
          { ...screen, w: screen.w + 0.07, h: screen.h + 0.07, r: 0.07 },
          { ...screen, w: screen.w - 0.02, h: screen.h - 0.02, r: 0.08 },
          0.05,
          0.01,
        ).translate(0, 0, -0.012),
        DARK,
      ),
      ...trim,
    ]),
  };
}

const slats = (x: number, y: number, w: number, h: number, count: number, color: number) =>
  Array.from({ length: count }, (_, i) =>
    paint(slab(x, y - h / 2 + ((i + 0.5) * h) / count, 0.001, w, (h / count) * 0.45, 0.012), color),
  );

export function models(): Model[] {
  return [
    // A console of the seventies: teak, with two dials and a loudspeaker beside the picture.
    model(0.74, { x: -0.125, y: 0.38, w: 0.64, h: 0.52 }, 0.03, true, [
      paint(slab(0.355, 0.38, 0, 0.2, 0.58, 0.012), 0x2a241d),
      paint(knob(0.355, 0.585, 0.052), CHROME),
      paint(knob(0.355, 0.455, 0.052), CHROME),
      paint(slab(0.355, 0.61, 0.028, 0.008, 0.05, 0.008), DARK),
      paint(slab(0.37, 0.47, 0.028, 0.04, 0.008, 0.008), DARK),
      ...slats(0.355, 0.23, 0.15, 0.22, 9, 0xa8905e),
      paint(slab(0.355, 0.385, 0.004, 0.12, 0.014, 0.008), CHROME),
    ]),
    // A plain set of the eighties, all picture, with its buttons in a row underneath.
    model(0.82, { x: 0, y: 0.465, w: 0.82, h: 0.62 }, 0.035, false, [
      paint(slab(0, 0.075, 0, 0.88, 0.075, 0.01), 0x1d1c1a),
      ...slats(-0.3, 0.075, 0.24, 0.055, 4, 0x4d4a44),
      ...[0.1, 0.17, 0.24, 0.31].map((x) =>
        paint(slab(x, 0.075, 0.006, 0.045, 0.026, 0.02), CHROME),
      ),
      paint(slab(-0.05, 0.075, 0.004, 0.11, 0.02, 0.008), 0xb79a5c),
      paint(knob(0.39, 0.075, 0.018, 0.016), 0xa03a28),
    ]),
    // A portable of the sixties: rounded, in a cheerful colour, on four little feet.
    model(
      0.84,
      { x: -0.1, y: 0.47, w: 0.66, h: 0.54 },
      0.15,
      false,
      [
        ...[-0.32, 0.32].map((x) => paint(slab(x, 0.025, -0.1, 0.07, 0.05, 0.2), DARK)),
        paint(knob(0.37, 0.65, 0.045, 0.035), CREAM),
        paint(knob(0.37, 0.52, 0.045, 0.035), CREAM),
        paint(knob(0.37, 0.41, 0.026, 0.025), CREAM),
        ...slats(0.37, 0.27, 0.11, 0.14, 5, DARK),
      ],
      0.045,
    ),
    // A cabinet with the loudspeaker behind cloth under the picture, edged with brass.
    model(0.92, { x: 0, y: 0.57, w: 0.78, h: 0.59 }, 0.025, true, [
      paint(slab(0, 0.145, 0, 0.84, 0.17, 0.01), 0x8d7a56),
      ...slats(0, 0.145, 0.84, 0.17, 8, 0x6b5a3c),
      paint(slab(0, 0.245, 0.002, 0.88, 0.012, 0.014), 0xb79a5c),
      paint(slab(0, 0.045, 0.002, 0.88, 0.012, 0.014), 0xb79a5c),
      paint(knob(-0.33, 0.145, 0.042), CREAM),
      paint(knob(0.33, 0.145, 0.042), CREAM),
    ]),
  ];
}

/** Rabbit ears, for a set with nothing on top of it. */
export function antenna() {
  const ear = (turn: number, long: number) =>
    new THREE.CylinderGeometry(0.004, 0.006, long, 6)
      .translate(0, long / 2, 0)
      .rotateZ(turn)
      .translate(0, 0.03, 0);
  return mergeGeometries([
    paint(
      new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1),
      DARK,
    ),
    paint(ear(0.55, 0.62), CHROME),
    paint(ear(-0.72, 0.5), CHROME),
  ]);
}

/** The bulging front of a picture tube, one by one, its sides curving outwards. */
export function tube() {
  const g = new THREE.PlaneGeometry(1, 1, 12, 10),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2,
      y = p.getY(i) * 2;
    p.setXYZ(
      i,
      (x / 2) * (1 - 0.035 * y * y),
      (y / 2) * (1 - 0.045 * x * x),
      0.045 * (1 - x * x * 0.8) * (1 - y * y * 0.8) - 0.045,
    );
  }
  return g;
}

/** What a screen can show besides a picture, which is the number of its cell. */
export const SHOW = { snow: -1, bars: -2, off: -3, film: -4, close: -5 };
/** Columns and rows of the sheet with all the small pictures. */
export const SHEET = { across: 4, down: 5 };

export function screenMaterial(sheet: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      power: { value: 0 },
      sheet: { value: sheet },
      film: { value: null as THREE.Texture | null },
      close: { value: null as THREE.Texture | null },
      // Width over height of the film and of the picture seen from close by.
      wide: { value: new THREE.Vector2(1.33, 1.33) },
      // A film reaches the shader as it was filmed, with its colours not yet made linear.
      moving: { value: 0 },
    },
    vertexShader: `attribute vec4 show; varying vec4 vShow; varying vec2 vAt; varying vec3 vNormalAt, vEye; varying float vWide;
      void main(){
        vShow = show; vAt = uv;
        mat4 m = modelViewMatrix * instanceMatrix;
        vec4 p = m * vec4(position, 1.);
        vWide = length(instanceMatrix[0].xyz) / length(instanceMatrix[1].xyz);
        vNormalAt = normalize(mat3(m) * vec3((uv - .5) * .5, 1.)); vEye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform float time, power, moving; uniform vec2 wide; uniform sampler2D sheet, film, close;
      varying vec4 vShow; varying vec2 vAt; varying vec3 vNormalAt, vEye; varying float vWide;
      float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      vec3 snow(vec2 at){
        float n = hash(floor(at * vec2(170., 120.)) + floor(time * 22.) * vec2(17.3, 9.1) + vShow.z * 91.);
        return vec3(.05 + n * n * .62) * (.8 + .2 * sin(at.y * 8. - time * 4.)) * vec3(.92, .97, 1.06);
      }
      vec3 bars(vec2 at){
        float i = floor(at.x * 7.);
        vec3 c = vec3(mod(floor(i / 1.), 2.) < 1. ? .62 : .05, i < 4. ? .62 : .05, mod(floor(i / 2.), 2.) < 1. ? .62 : .05);
        return at.y > .24 ? c.grb.brg : vec3(floor(at.x * 5.) / 5. * .6);
      }
      vec3 plain(vec3 c, float on){ return mix(c, pow(c, vec3(2.2)), on); }
      vec3 whole(sampler2D from, vec2 at, float ratio, float on){
        // The whole picture, in front of a blurred copy that fills the rest of the screen.
        float k = ratio / vWide;
        vec2 q = (at - .5) * (k > 1. ? vec2(1., k) : vec2(1. / k, 1.)) + .5;
        if (min(min(q.x, q.y), min(1. - q.x, 1. - q.y)) > 0.) return plain(texture2D(from, q).rgb, on);
        if (on > .5) return vec3(.004);
        vec2 f = (at - .5) * (k > 1. ? vec2(1. / k, 1.) : vec2(1., k)) * .8 + .5;
        return texture2D(from, f, 5.).rgb * .3;
      }
      void main(){
        float age = time - vShow.y, kind = vShow.x;
        // The picture rolls once and settles whenever the channel changes.
        float burst = 1. - smoothstep(.12, .5, age);
        vec2 at = vAt;
        at.x += burst * .06 * sin(at.y * 40. + time * 60.) * step(.0, kind + 5.5);
        vec3 c;
        if (kind > -.5) {
          float zoom = 1.04 + fract(vShow.z * 7.3) * .3;
          vec2 free = vec2(1. - 1. / zoom) * .5,
            q = (at - .5) / zoom + .5 + free * vec2(sin(time * .11 + vShow.z * 40.), cos(time * .09 + vShow.z * 23.)) * .9;
          q = clamp(q, .015, .985);
          vec2 cell = vec2(mod(kind + .5, ${SHEET.across}.) - .5, floor((kind + .5) / ${SHEET.across}.));
          c = texture2D(sheet, (vec2(cell.x + q.x, ${SHEET.down - 1}. - cell.y + q.y)) / vec2(${SHEET.across}., ${SHEET.down}.)).rgb;
        }
        else if (kind > -1.5) c = snow(at);
        else if (kind > -2.5) c = bars(at);
        else if (kind > -3.5) c = vec3(.004, .005, .005);
        else if (kind > -4.5) c = whole(film, at, wide.x, 1.);
        else c = whole(close, at, wide.y, moving);
        bool lit = !(kind < -2.5 && kind > -3.5);
        if (kind > -.5 || (kind < -3.5 && kind > -4.5)) {
          // Old phosphor: paler, warmer, and never quite black.
          c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .74) * vec3(1.16, 1.01, .78) * .92 + vec3(.022, .017, .014);
        }
        if (lit) {
          c = mix(c, snow(vAt), clamp(burst, 0., 1.));
          float lines = vAt.y * 210., fine = fwidth(lines);
          c *= 1. - .16 * (.5 + .5 * sin(lines * 6.2832)) * smoothstep(.55, .15, fine) * (kind < -4.5 ? .6 : 1.);
          c *= .97 + .03 * sin(vAt.y * 5. - time * 2.4 + vShow.z * 9.);
          vec2 d = vAt - .5;
          c *= (1. - dot(d, d) * .75) * 1.25 * power;
        }
        vec2 r = pow(abs(vAt * 2. - 1.), vec2(7.));
        c *= smoothstep(1.06, .86, r.x + r.y);
        // The room in the glass: a pale window high up, and more of it at a flat angle.
        vec3 n = normalize(vNormalAt), e = normalize(vEye);
        float edge = pow(1. - max(dot(n, e), 0.), 3.);
        vec3 m = reflect(-e, n);
        c += vec3(1., .82, .58) * (smoothstep(.35, .62, m.y) * smoothstep(.95, .7, m.y) * .035 + edge * .05);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
