import * as THREE from 'three';
import { NOISE } from './member-plan';

// The light a projector throws on the wall of the Member Room once the button on the table is pressed.
// It asks a guest who they are, shows what they type, and draws their member card at the end.
// The picture lies in the xy plane and faces +z.

/** A line in the picture; `y` from the top (0) to the foot (1), `size` in parts of its height. */
export type Line = {
  key: string;
  text: string;
  y: number;
  size: number;
  /** What the room says is thinner than what the guest answers. */
  own?: boolean;
};

export const SCREEN = { w: 2.7, h: 1.7 };
const CARD = { w: 1.22, h: 1.22 / (85.6 / 53.98) },
  /** Seconds for one page of words to give way to the next, and for the card to be drawn. */
  PASS = 0.9,
  DRAW = 3.2;

export function projection(coarse: boolean, still: boolean) {
  const group = new THREE.Group(),
    H = coarse ? 512 : 1024,
    W = Math.round((H * SCREEN.w) / SCREEN.h),
    page = () => {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const x = canvas.getContext('2d')!;
      x.fillRect(0, 0, W, H);
      const map = new THREE.CanvasTexture(canvas);
      map.anisotropy = 4;
      return { x, map };
    },
    now = page(),
    before = page(),
    face = document.createElement('canvas');
  face.width = face.height = 2;
  const card = new THREE.CanvasTexture(face);
  card.colorSpace = THREE.SRGBColorSpace;
  card.anisotropy = 8;
  const u = {
      now: { value: now.map },
      before: { value: before.map },
      card: { value: card },
      air: { value: 0 },
      /** How far the picture has opened, one page has given way to the next, and the card is drawn. */
      power: { value: 0 },
      pass: { value: 1 },
      drawn: { value: 0 },
    },
    light = new THREE.Mesh(
      new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        // Light added to the wall; only the card covers what is behind it.
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: u,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `
          uniform sampler2D now, before, card; uniform float air, power, pass, drawn; varying vec2 vUv; ${NOISE}
          const vec2 SIZE = vec2(${SCREEN.w.toFixed(3)}, ${SCREEN.h.toFixed(3)}), CARD = vec2(${CARD.w.toFixed(3)}, ${CARD.h.toFixed(3)});
          float line(float v, float wide){ float d = abs(fract(v - .5) - .5) / max(1e-5, fwidth(v)); return 1. - smoothstep(wide, wide + 1., d); }
          void main(){
            vec2 p = (vUv - .5) * SIZE;
            // It opens from a line of light in the middle.
            float tall = smoothstep(.12, 1., power), broad = smoothstep(0., .3, power);
            vec2 half_ = SIZE * .5 * vec2(broad, max(.006, tall)), rim = half_ - abs(p);
            float inside = smoothstep(0., .07, rim.x) * smoothstep(0., mix(.004, .07, tall), rim.y);
            if (inside <= 0.) discard;
            vec3 warm = vec3(1., .74, .46), cream = vec3(1., .93, .82), clay = vec3(.86, .34, .2);
            // Hills drawn in contour lines along the foot, a slow sun with its orbits behind the words.
            float quiet = smoothstep(.35, 1.05, length(p * vec2(.8, 1.25)));
            float land = cloud(vec2(p.x * 1.5 + air * .03, p.y * 1.9)) + .5 * cloud(p * 3.1 - air * .025) ;
            float low = smoothstep(.1, -.75, p.y + .16 * cloud(vec2(p.x * 2., 3.)));
            vec3 lit = warm * .075 + clay * low * .11;
            lit += warm * line(land * 7., .35) * (.08 + .5 * low) * quiet;
            float r = length(p - vec2(0., -.1)), turn = atan(p.y + .1, p.x);
            for (int i = 0; i < 4; i++) {
              float own = .62 + float(i) * .17, d = abs(r - own) / max(1e-5, fwidth(r));
              lit += cream * (1. - smoothstep(.3, 1.3, d)) * .2 * quiet * step(.12, fract(turn * (3. + float(i)) / 6.2832 + air * .01));
              float a = air * (.16 - float(i) * .03) + float(i) * 2.1;
              lit += cream * smoothstep(.018, .008, length(p - vec2(0., -.1) - own * vec2(cos(a), sin(a)))) * .9;
            }
            vec2 cell = floor(p * 15.), at = fract(p * 15.) - .5;
            float star = bit2(cell + 7.);
            lit += cream * step(.93, star) * smoothstep(.09, .02, length(at - (vec2(bit2(cell), bit2(cell + 3.)) - .5) * .7)) * (.4 + .4 * sin(air * 1.4 + star * 90.)) * smoothstep(-.3, .4, p.y);
            // One page scatters like sand in the wind while the next one is written.
            float sand = rough(vUv * vec2(34., 22.)), gone = pass * 1.25;
            vec2 drift_ = vec2(.05, .03) * pass * (sand - .2);
            float old = texture2D(before, vUv - drift_).r * smoothstep(gone - .22, gone, sand + .1) * step(pass, .999);
            float fresh = texture2D(now, vUv).r * smoothstep(0., .22, pass * 1.45 - .25 - vUv.x);
            float words = max(old, fresh) * (1. - smoothstep(0., .15, drawn));
            lit = lit * (1. - words * .8) + cream * words * 1.5;
            float solid = 0.;
            // The card is drawn from its upper edge downwards by a bright line.
            vec2 q = p - vec2(0., .06), e = abs(q) - CARD * .5 + .035;
            float shape = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .035;
            if (drawn > 0.) {
              float edge = mix(CARD.y * .5 + .02, -CARD.y * .5 - .03, clamp(drawn * 1.15 - .1, 0., 1.)), above = step(edge, q.y);
              float on = (1. - smoothstep(-.002, .003, shape)) * above;
              vec3 art = texture2D(card, q / CARD + .5).rgb;
              lit = mix(lit, art * 1.1 + .012, on);
              solid = on * .92;
              lit += warm * exp(-max(0., shape) * 11.) * .2 * drawn * (1. - on);
              float beam = exp(-abs(q.y - edge) * 90.) * step(abs(q.x), CARD.x * .5 + .1) * (1. - smoothstep(.93, 1., drawn));
              lit += cream * beam * 1.8;
            }
            // A bright flash along the line it opens from.
            lit += cream * (1. - tall) * broad * exp(-abs(p.y) * 60.) * 1.6;
            gl_FragColor = vec4(lit * inside * (.97 + .03 * sin(air * 31.)), solid * inside);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
  light.position.z = 0.012;
  light.renderOrder = 5;
  light.layers.set(1);
  light.visible = false;
  group.add(light);

  // The hills, orbits and stars are those of an old atlas, and so is the lettering.
  for (const [name, file, style] of [
    ['Atlas Upright', 'CrimsonPro-Regular', 'normal'],
    ['Atlas Slanted', 'CrimsonPro-Italic', 'italic'],
  ])
    void new FontFace(name, `url(/gallery/fonts/${file}.ttf?v=1)`, { style })
      .load()
      .then((face) => {
        document.fonts.add(face);
        write(now.x, shown);
        now.map.needsUpdate = true;
      })
      .catch(() => {});

  let shown: Line[] = [],
    asked = '',
    drawing = false,
    then: (() => void) | null = null;
  const write = (x: CanvasRenderingContext2D, lines: Line[]) => {
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const { text, y, size, own } of lines) {
      // The words keep to the middle, which is all a phone sees.
      let px = size * H;
      x.letterSpacing = `${own ? size * H * 0.035 : 0}px`;
      const set = () =>
        (x.font = own
          ? `400 ${px * 0.94}px 'Atlas Upright', Georgia, serif`
          : `italic 400 ${px * 1.12}px 'Atlas Slanted', Georgia, serif`);
      set();
      const wide = x.measureText(text).width,
        room = W * 0.56;
      if (wide > room) {
        px *= room / wide;
        set();
      }
      x.globalAlpha = own ? 0.88 : 1;
      x.fillText(text, W / 2, y * H);
    }
    x.globalAlpha = 1;
  };
  return {
    group,
    get card() {
      return drawing;
    },
    get power() {
      return u.power.value;
    },
    write(lines: Line[]) {
      const question = lines
        .filter(({ own }) => own)
        .map(({ key }) => key)
        .join();
      if (question !== asked) {
        before.x.drawImage(now.x.canvas, 0, 0);
        before.map.needsUpdate = true;
        u.pass.value = still ? 1 : 0;
        asked = question;
      }
      shown = lines;
      write(now.x, shown);
      now.map.needsUpdate = true;
    },
    /** Draws the card on this picture, and says so once it is there. */
    become(picture: HTMLCanvasElement, done: () => void) {
      card.dispose();
      card.image = picture;
      card.needsUpdate = true;
      drawing = true;
      u.drawn.value = 0.001;
      then = done;
    },
    clear() {
      drawing = false;
      then = null;
      u.drawn.value = 0;
      shown = [];
      asked = '';
      write(now.x, shown);
      now.map.needsUpdate = true;
    },
    run(dt: number, time: number, on: boolean) {
      u.air.value = still ? 4 : time;
      u.power.value = still
        ? +on
        : THREE.MathUtils.clamp(u.power.value + (on ? dt / 1.5 : -dt / 0.7), 0, 1);
      light.visible = u.power.value > 0;
      if (u.power.value > 0.6 || still) u.pass.value = Math.min(1, u.pass.value + dt / PASS);
      if (drawing && u.drawn.value < 1) {
        u.drawn.value = still ? 1 : Math.min(1, u.drawn.value + dt / DRAW);
        if (u.drawn.value === 1) {
          then?.();
          then = null;
        }
      }
    },
    dispose() {
      for (const one of [now.map, before.map, card]) one.dispose();
    },
  };
}
