import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finished, Kit } from './cameras';
import { cord, pot as turnedPot } from './instruments';
import { NOISE, picture, rough, outward } from './member-plan';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// The enchanted sheet on the bar. It writes by itself, drinks up the ink of whatever is written on it,
// and once it knows enough it turns into a member card. Lies in the xz plane, its head towards -z.

/** A line on the sheet; `y` from its head (0) to its foot (1), `size` in parts of its width. */
export type Line = {
  key: string;
  text: string;
  y: number;
  size: number;
  /** The paper's own hand is smaller and slanted; what the guest writes is darker. */
  own?: boolean;
};
type Written = Line & { shown: number; width: number; gone: number };

export const SHEET = { w: 0.25, h: 0.335 };
const CARD = { w: 0.27, h: 0.27 / (85.6 / 53.98) },
  /** Seconds for the ink to be drunk, and for the sheet to turn into the card. */
  DRINK = 1.7,
  TURN = 4.4,
  HAND = `'Snell Roundhand', 'Segoe Script', 'Dancing Script', 'Apple Chancery', cursive`;

export function inkPaper(coarse: boolean, still: boolean) {
  const group = new THREE.Group(),
    W = coarse ? 640 : 1024,
    H = Math.round((W * SHEET.h) / SHEET.w),
    canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d')!,
    ink = new THREE.CanvasTexture(canvas);
  ink.anisotropy = 8;
  x.fillStyle = '#000';
  x.fillRect(0, 0, W, H);

  const n = coarse ? 320 : 640,
    fibre = picture(n, Math.round((n * SHEET.h) / SHEET.w), (p) => {
      const { width: w, height: h } = p.canvas,
        image = p.createImageData(w, h);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const u = i / w,
            v = (j / h) * 1.34,
            stain = rough(u * 3.1, v * 3.1, 5),
            grain = rough(u * 90, v * 60, 2) - 0.5,
            rim = Math.min(u, 1 - u, v, 1.34 - v) + (rough(u * 9, v * 9, 3) - 0.5) * 0.07,
            age = 1 - THREE.MathUtils.smoothstep(rim, 0, 0.13),
            k = 1 - (stain - 0.4) * 0.24 + grain * 0.07 - age * 0.3;
          image.data.set([232 * k, 212 * k - age * 10, 170 * k - age * 24, 255], (j * w + i) * 4);
        }
      p.putImageData(image, 0, 0);
    });
  const face = document.createElement('canvas');
  face.width = face.height = 4;
  let front = new THREE.CanvasTexture(face);
  const uniforms = {
      ink: { value: ink },
      front: { value: front as THREE.Texture },
      turn: { value: 0 },
      air: { value: 0 },
      hot: { value: 0 },
    },
    paper = new THREE.MeshStandardMaterial({
      map: fibre,
      roughness: 0.9,
      side: THREE.DoubleSide,
      transparent: true,
    });
  paper.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float turn; varying vec2 vAt;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAt = uv;
        float shape = smoothstep(.12, .62, turn), storm = sin(3.14159 * clamp(turn / .72, 0., 1.));
        vec2 flat2 = (uv - .5) * mix(vec2(${SHEET.w}, ${SHEET.h}), vec2(${CARD.w}, ${CARD.h.toFixed(5)}), shape);
        // Corners that never lay quite flat; then the whole sheet writhes, and stiffens into the card.
        vec2 q = abs(uv - .5) * 2.;
        float lift = pow(max(0., q.x * q.y), 5.) * .012 * (.6 + .8 * uv.x) * (1. - shape);
        lift += storm * (sin(uv.x * 9. + turn * 14.) * .011 + sin(uv.y * 7. - turn * 11.) * .012);
        transformed = vec3(flat2.x, flat2.y, lift);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D ink, front; uniform float turn, hot; varying vec2 vAt; ${NOISE}
        float burn;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float shape = smoothstep(.12, .62, turn);
        vec2 size = mix(vec2(${SHEET.w}, ${SHEET.h}), vec2(${CARD.w}, ${CARD.h.toFixed(5)}), shape);
        // Rough edges of the sheet, round corners of the card.
        vec2 p = abs(vAt - .5) * size, away = p - size * .5 + .0095;
        float edge = length(max(away, 0.)) + min(max(away.x, away.y), 0.) - .0095;
        float ragged = min(.5 - abs(vAt.x - .5), (.5 - abs(vAt.y - .5)) * 1.34) - rough(vAt * 34.) * .011;
        diffuseColor.a *= mix(smoothstep(0., .003, ragged), smoothstep(.0004, -.0004, edge), step(.35, shape));
        if (diffuseColor.a < .02) discard;
        // R: how much ink there is; G: how far the paper has drunk it.
        vec4 wet = texture2D(ink, vAt);
        float drunk = wet.r > .003 ? clamp(wet.g / wet.r, 0., 1.) : 0.;
        vec4 bled = texture2D(ink, vAt + (vec2(cloud(vAt * 70.), cloud(vAt * 70. + 9.)) - .5) * .012 * drunk, drunk * 3.4);
        float speck = cloud(vAt * 150.) * .55 + cloud(vAt * 48.) * .45;
        float left = bled.r * (1. - smoothstep(speck * .75, speck * .75 + .3, drunk));
        // Around the ink the paper darkens for a moment, and then it is as if nothing was ever there.
        float halo = texture2D(ink, vAt, 4.6).g * (1. - drunk) * 1.4;
        diffuseColor.rgb *= 1. - .22 * clamp(halo, 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .016, .03), clamp(left * 2., 0., 1.) * .97);
        // The card comes through from the middle, along a line that glows.
        float grow = smoothstep(.34, .86, turn) * 1.5 - .16;
        burn = grow - length((vAt - .5) * vec2(1.25, .9)) - (rough(vAt * 7.) - .5) * .34;
        if (turn > .3) {
          vec3 card = texture2D(front, vAt).rgb;
          // The paper chars just before the card comes through.
          diffuseColor.rgb *= mix(vec3(1.), vec3(.2, .1, .05), smoothstep(-.16, -.01, burn) * step(turn, .97));
          diffuseColor.rgb = mix(diffuseColor.rgb, card, smoothstep(0., .03, burn));
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = mix(mix(.9, .22, clamp(texture2D(ink, vAt).r * (1. - texture2D(ink, vAt).g * 2.), 0., 1.)), .34, step(.02, burn) * step(.3, turn));',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `float ember = turn > .3 && turn < .97 ? exp(-abs(burn) * 38.) : 0.;
        totalEmissiveRadiance += vec3(1., .42, .08) * (ember * 2. + hot * .22);
        totalEmissiveRadiance += diffuseColor.rgb * .08 * smoothstep(.6, 1., turn);`,
      );
  };
  const plane = new THREE.PlaneGeometry(SHEET.w, SHEET.h, 40, 40),
    sheet = new THREE.Mesh(plane, paper),
    lying = new THREE.Group();
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = 0.0015;
  sheet.receiveShadow = true;
  sheet.renderOrder = 2;
  lying.add(sheet);
  lying.rotation.y = 0.045;
  group.add(lying);
  // A soft shade under it, and the blotter it lies on.
  const kit = new Kit(coarse ? 16 : 28);
  kit.box([0x240709, 0.8, 0, 6], 0.4, 0.004, 0.44, 0, -0.0035, 0, 0.003);

  // ---- the ink: a bottle of thick glass on a foot of brass
  const pot0 = new THREE.Vector3(0.265, 0, -0.1);
  pot(
    kit,
    [0xb08a48, 0.27, 0.92],
    [
      [0, 0],
      [0.045, 0],
      [0.046, 0.005],
      [0.04, 0.009],
      [0, 0.009],
    ],
    pot0.x,
    0,
    pot0.z,
  );
  pot(
    kit,
    [0x07070d, 0.08, 0],
    [
      [0, 0.012],
      [0.03, 0.012],
      [0.033, 0.02],
      [0.03, 0.036],
      [0, 0.037],
    ],
    pot0.x,
    0,
    pot0.z,
  );
  pot(
    kit,
    [0xb08a48, 0.27, 0.92],
    [
      [0.0135, 0.052],
      [0.0165, 0.054],
      [0.0165, 0.063],
      [0.0125, 0.065],
      [0.0125, 0.052],
    ],
    pot0.x,
    0,
    pot0.z,
  );
  const glass = new THREE.MeshStandardMaterial({
      color: 0x9fb0c4,
      roughness: 0.04,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    flask = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, 0.009],
          [0.034, 0.009],
          [0.038, 0.016],
          [0.036, 0.034],
          [0.02, 0.05],
          [0.0135, 0.053],
          [0.0135, 0.058],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        28,
      ),
      glass,
    );
  flask.position.copy(pot0);
  flask.renderOrder = 3;
  group.add(flask);
  const things = new THREE.Mesh(mergeGeometries(kit.parts)!, finished());
  things.receiveShadow = true;
  group.add(things);

  // ---- the quill: its nib at the origin, its feather up along +y
  const quill = new THREE.Group(),
    long = 0.29,
    curve = (t: number) => new THREE.Vector3(0.035 * t * t, t * long, 0.012 * t * t),
    vane: number[] = [],
    tint: number[] = [],
    index: number[] = [],
    rows = 70,
    c = new THREE.Color();
  for (const side of [-1, 1]) {
    const base = vane.length / 3;
    for (let i = 0; i <= rows; i++) {
      const t = 0.26 + (i / rows) * 0.75,
        s = (t - 0.26) / 0.75,
        p = curve(Math.min(1.01, t)),
        // Barbs close together, with a gap here and there.
        wide =
          (side < 0 ? 0.017 : 0.027) *
          Math.sin(Math.PI * Math.min(1, 0.1 + s * 0.93) ** 0.62) *
          (1 - 0.32 * Math.max(0, Math.sin(i * 1.7 + side) * Math.sin(i * 0.61)));
      for (let j = 0; j <= 4; j++) {
        const f = j / 4;
        vane.push(
          p.x + side * wide * f,
          p.y + wide * f * 0.85,
          p.z + Math.sin(f * 2.4) * 0.006 - f * f * 0.004,
        );
        c.setHex(0x6a1019).lerp(
          new THREE.Color(0xe9dfcc),
          THREE.MathUtils.smoothstep(1 - s, 0.35, 1) * 0.9 + f * 0.06,
        );
        c.multiplyScalar(0.86 + 0.14 * Math.sin(i * 2.2 + j));
        tint.push(c.r, c.g, c.b);
        if (i < rows && j < 4) {
          const q = base + i * 5 + j;
          index.push(q, q + 1, q + 5, q + 1, q + 6, q + 5);
        }
      }
    }
  }
  const feather = new THREE.BufferGeometry();
  feather.setAttribute('position', new THREE.Float32BufferAttribute(vane, 3));
  feather.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  feather.setIndex(index);
  feather.computeVertexNormals();
  const plume = new THREE.Mesh(
      feather,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    ),
    stem = new Kit(10);
  cord(
    stem,
    [0xe4d8bc, 0.4, 0],
    [0.05, 0.25, 0.5, 0.75, 0.97].map((t) => curve(t).toArray()),
    0.0019,
  );
  stem.add(
    new THREE.CylinderGeometry(0.0021, 0.0004, 0.0145, 8),
    [0x1a1713, 0.3, 0.3],
    0,
    0.0072,
    0,
  );
  quill.add(plume, new THREE.Mesh(mergeGeometries(stem.parts)!, things.material));
  quill.traverse((o) => (o.castShadow = true));
  group.add(quill);

  // ---- writing
  let lines: Written[] = [],
    dirty = true,
    turning = -1,
    done: (() => void) | null = null,
    heat = 0;
  const tip = new THREE.Vector3(),
    rest = { at: new THREE.Vector3(pot0.x, 0.02, pot0.z), lean: new THREE.Euler(0.1, 0.2, -0.24) },
    goal = new THREE.Vector3(),
    lean = new THREE.Quaternion(),
    a = new THREE.Vector3(),
    font = (l: Line) => `${l.own ? 'italic ' : ''}${Math.round(l.size * W)}px ${HAND}`;
  const measure = (l: Line) => {
    x.font = font(l);
    return x.measureText(l.text).width;
  };
  const paint = () => {
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    for (const l of lines) {
      if (l.gone >= 1 || l.shown <= 0) continue;
      x.save();
      x.font = font(l);
      const fit = Math.min(1, (W * 0.84) / Math.max(1, l.width)),
        size = l.size * W;
      x.translate(W / 2 - (l.width * fit) / 2, l.y * H);
      x.scale(fit, fit);
      // The pen moves along at a slant, so the letters appear under it stroke by stroke.
      x.beginPath();
      x.moveTo(-size, size);
      x.lineTo(-size, -size * 1.4);
      x.lineTo(l.shown + size * 0.35, -size * 1.4);
      x.lineTo(l.shown - size * 0.1, size);
      x.clip();
      x.fillStyle = `rgb(255, ${Math.round(l.gone * 255)}, 0)`;
      x.fillText(l.text, 0, 0);
      // The hands of most systems are thin: a broader nib.
      x.strokeStyle = x.fillStyle;
      x.lineJoin = 'round';
      x.lineWidth = size * (l.own ? 0.02 : 0.03);
      x.strokeText(l.text, 0, 0);
      x.restore();
    }
    ink.needsUpdate = true;
    dirty = false;
  };
  /** From a place on the sheet (0 to 1, from its head) to one on the bar. */
  const onSheet = (u: number, v: number) =>
    a
      .set((u - 0.5) * SHEET.w, 0.003, (v - 0.5) * SHEET.h)
      .applyAxisAngle(THREE.Object3D.DEFAULT_UP, 0.045);

  return {
    group,
    sheet,
    shiny: [
      [things.material as THREE.MeshStandardMaterial, 0.6],
      [glass, 2],
      [paper, 0.12],
    ] as [THREE.MeshStandardMaterial, number][],
    /** What stands on the paper now. Lines no longer named are drunk by it. */
    write(next: Line[]) {
      const kept: Written[] = lines.filter((l) => l.gone > 0 && l.gone < 1);
      for (const l of lines) {
        if (l.gone > 0) continue;
        const same = next.find((one) => one.key === l.key);
        if (!same) kept.push({ ...l, gone: 0.001 });
      }
      for (const one of next) {
        const before = lines.find((l) => l.key === one.key && !l.gone),
          made: Written = { ...one, shown: 0, width: 0, gone: 0 };
        made.width = measure(made);
        if (before) made.shown = Math.min(before.shown, made.width);
        if (still) made.shown = made.width;
        kept.push(made);
      }
      lines = kept;
      dirty = true;
    },
    /** The sheet takes the shape of the card drawn on `picture`; `then` is called when it lies there. */
    become(card: HTMLCanvasElement, then: () => void) {
      front.dispose();
      front = new THREE.CanvasTexture(card);
      front.colorSpace = THREE.SRGBColorSpace;
      front.anisotropy = 8;
      uniforms.front.value = front;
      turning = still ? 1 : 0;
      uniforms.turn.value = turning;
      done = then;
      if (still) {
        done();
        done = null;
      }
    },
    /** An empty sheet again. */
    clear() {
      lines = [];
      turning = -1;
      uniforms.turn.value = 0;
      done = null;
      dirty = true;
    },
    get card() {
      return turning >= 0;
    },
    /** The card turns in the hand. */
    run(dt: number, time: number, near: boolean, drift: THREE.Vector2) {
      let at: Written | null = null;
      // The paper answers once it has drunk most of what was there.
      const drinking = lines.some((l) => l.gone > 0 && l.gone < 0.72);
      for (const l of lines) {
        if (l.gone > 0) {
          if (l.gone < 1) {
            l.gone = still ? 1 : Math.min(1, l.gone + dt / DRINK);
            heat = 1;
            dirty = true;
          }
        } else if (!at && l.shown < l.width && !(drinking && l.own)) {
          // One line after the other; what the guest types keeps up with the typing.
          const speed = W * (l.own ? 0.85 : 0.7) + (l.width - l.shown) * (l.own ? 0.4 : 3);
          l.shown = Math.min(l.width, l.shown + speed * dt);
          at = l;
          dirty = true;
        }
      }
      if (lines.some((l) => l.gone >= 1)) {
        lines = lines.filter((l) => l.gone < 1);
        dirty = true;
      }
      if (dirty) paint();
      if (turning >= 0 && turning < 1) {
        turning = Math.min(1, turning + dt / TURN);
        uniforms.turn.value = turning;
        if (turning === 1) {
          done?.();
          done = null;
        }
      }
      heat = Math.max(0, heat - dt * 1.4);
      uniforms.hot.value = heat * 0.12;
      const up = turning < 0 ? 0 : THREE.MathUtils.smootherstep(turning, 0, 0.8);
      // It rises from the bar and stands up in front of the guest.
      sheet.position.set(
        0,
        0.0015 + up * (0.15 + (still ? 0 : Math.sin(time * 1.1) * 0.004)),
        up * 0.02,
      );
      sheet.rotation.set(
        -Math.PI / 2 + up * 0.62 - up * drift.y * 0.25,
        up * drift.x * 0.4 + (still ? 0 : up * Math.sin(time * 0.6) * 0.05),
        0,
      );
      // The quill follows the line being written, and otherwise waits in the ink.
      const busy = !!at && near && turning < 0;
      if (busy) {
        const fit = Math.min(1, (W * 0.84) / Math.max(1, at!.width)),
          u = 0.5 + ((at!.shown - at!.width / 2) * fit) / W,
          wave = Math.sin(time * 31) * 0.3 + Math.sin(time * 19) * 0.25;
        goal.copy(onSheet(u, at!.y - at!.size * (0.18 + 0.3 * wave) * (SHEET.w / SHEET.h)));
        lean.setFromEuler(new THREE.Euler(0.3, 0.3, -0.62 + wave * 0.05));
      } else {
        goal.copy(rest.at);
        lean.setFromEuler(rest.lean);
      }
      const far = Math.hypot(tip.x - goal.x, tip.z - goal.z),
        k = still ? 1 : 1 - Math.exp(-(busy ? 22 : 6) * dt);
      tip.lerp(goal, k);
      quill.quaternion.slerp(lean, still ? 1 : 1 - Math.exp(-7 * dt));
      quill.position.copy(tip);
      // It is lifted over the rim of the bottle on its way.
      quill.position.y += Math.min(0.09, far * 0.9);
    },
    dispose() {
      front.dispose();
      ink.dispose();
      fibre.dispose();
    },
  };
}
