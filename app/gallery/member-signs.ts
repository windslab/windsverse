import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOMS } from './rooms';
import { picture } from './member-plan';

// What is written and shown on the walls of the Member Room: letters bent from lit tube, and the
// television with the recordings of every room.

type Ring = [number, number][];
/** Every letter 8 high, cut from thick plate with its corners taken off: width, outline, holes. */
const PLATE: Record<string, [number, Ring, Ring[]?]> = {
  // prettier-ignore
  A: [6.2, [[0, 0], [2, 0], [2.35, 1.5], [3.85, 1.5], [4.2, 0], [6.2, 0], [4.2, 8], [2, 8]], [[[2.7, 3.1], [3.5, 3.1], [3.1, 5.6]]]],
  // prettier-ignore
  B: [5.6, [[0, 0], [4.4, 0], [5.6, 1.2], [5.6, 3.3], [4.9, 4.05], [5.5, 4.7], [5.5, 6.9], [4.4, 8], [0, 8]], [[[2, 1.6], [3.3, 1.6], [3.6, 1.9], [3.6, 3], [3.3, 3.3], [2, 3.3]], [[2, 4.8], [3.3, 4.8], [3.5, 5], [3.5, 6.2], [3.3, 6.4], [2, 6.4]]]],
  // prettier-ignore
  D: [5.6, [[0, 0], [4, 0], [5.6, 1.6], [5.6, 6.4], [4, 8], [0, 8]], [[[2, 1.7], [3.2, 1.7], [3.6, 2.1], [3.6, 5.9], [3.2, 6.3], [2, 6.3]]]],
  // prettier-ignore
  E: [5, [[0, 0], [5, 0], [5, 1.7], [2, 1.7], [2, 3.15], [4.6, 3.15], [4.6, 4.85], [2, 4.85], [2, 6.3], [5, 6.3], [5, 8], [0, 8]]],
  // prettier-ignore
  F: [5, [[0, 0], [2, 0], [2, 3], [4.6, 3], [4.6, 4.7], [2, 4.7], [2, 6.3], [5, 6.3], [5, 8], [0, 8]]],
  // prettier-ignore
  G: [5.6, [[1.3, 0], [5.6, 0], [5.6, 4.5], [2.9, 4.5], [2.9, 2.9], [3.6, 2.9], [3.6, 1.7], [2.3, 1.7], [2, 2], [2, 6], [2.3, 6.3], [5.4, 6.3], [5.4, 8], [1.3, 8], [0, 6.7], [0, 1.3]]],
  // prettier-ignore
  I: [2, [[0, 0], [2, 0], [2, 8], [0, 8]]],
  // prettier-ignore
  L: [4.8, [[0, 0], [4.8, 0], [4.8, 1.7], [2, 1.7], [2, 8], [0, 8]]],
  // prettier-ignore
  M: [7.6, [[0, 0], [2, 0], [2, 4.6], [3.1, 2.2], [4.5, 2.2], [5.6, 4.6], [5.6, 0], [7.6, 0], [7.6, 8], [5.7, 8], [3.8, 4.3], [1.9, 8], [0, 8]]],
  // prettier-ignore
  N: [5.8, [[0, 0], [2, 0], [2, 4.4], [3.9, 0], [5.8, 0], [5.8, 8], [3.8, 8], [3.8, 3.6], [1.9, 8], [0, 8]]],
  // prettier-ignore
  O: [5.6, [[1.3, 0], [4.3, 0], [5.6, 1.3], [5.6, 6.7], [4.3, 8], [1.3, 8], [0, 6.7], [0, 1.3]], [[[2.3, 1.7], [3.3, 1.7], [3.6, 2], [3.6, 6], [3.3, 6.3], [2.3, 6.3], [2, 6], [2, 2]]]],
  // prettier-ignore
  R: [5.7, [[0, 0], [2, 0], [2, 2.9], [2.6, 2.9], [3.6, 0], [5.7, 0], [4.5, 3.3], [5.6, 4.3], [5.6, 6.8], [4.4, 8], [0, 8]], [[[2, 4.5], [3.3, 4.5], [3.6, 4.8], [3.6, 6.1], [3.3, 6.4], [2, 6.4]]]],
  // prettier-ignore
  S: [5.6, [[0.2, 0], [4.4, 0], [5.6, 1.2], [5.6, 3.7], [4.4, 4.9], [2, 4.9], [2, 6.3], [5.3, 6.3], [5.3, 8], [1.2, 8], [0, 6.8], [0, 4.3], [1.2, 3.1], [3.6, 3.1], [3.6, 1.7], [0.2, 1.7]]],
  // prettier-ignore
  T: [5.6, [[1.8, 0], [3.8, 0], [3.8, 6.3], [5.6, 6.3], [5.6, 8], [0, 8], [0, 6.3], [1.8, 6.3]]],
  // prettier-ignore
  W: [7.6, [[1.9, 0], [3.8, 3.7], [5.7, 0], [7.6, 0], [7.6, 8], [5.6, 8], [5.6, 3.4], [4.5, 5.8], [3.1, 5.8], [2, 3.4], [2, 8], [0, 8], [0, 0]]],
  // prettier-ignore
  Y: [6, [[2, 0], [4, 0], [4, 3.2], [6, 8], [3.8, 8], [3, 5.3], [2.2, 8], [0, 8], [2, 3.2]]],
};
/** A line of thick letters exactly `wide` metres long, its middle at 0. */
export function plates(text: string, wide: number) {
  const size = (c: string) => (c === ' ' ? 2.6 : PLATE[c][0]),
    gap = 1.05,
    total = [...text].reduce((sum, c) => sum + size(c) + gap, -gap),
    k = wide / total,
    outer: THREE.Vector2[][] = [],
    inner: THREE.Vector2[][] = [],
    shapes: THREE.Shape[] = [];
  let x = -total / 2;
  for (const c of text) {
    if (c !== ' ') {
      const [, ring, holes = []] = PLATE[c],
        lay = (one: Ring) => one.map(([a, b]) => new THREE.Vector2((x + a) * k, (b - 4) * k)),
        shape = new THREE.Shape(lay(ring));
      outer.push(lay(ring));
      for (const hole of holes) {
        inner.push(lay(hole));
        shape.holes.push(new THREE.Path(lay(hole)));
      }
      shapes.push(shape);
    }
    x += size(c) + gap;
  }
  return { shapes, outer, inner, tall: 8 * k };
}

const GLOWING = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

/** Letters cut out of plate, standing off the wall on pins, with light behind them. Faces +z. */
export function backlit(text: string, wide: number, coarse: boolean) {
  const { shapes, outer, tall } = plates(text, wide),
    group = new THREE.Group(),
    [OFF, THICK, ROOM] = [0.045, 0.022, 0.34],
    steel = new THREE.MeshStandardMaterial({
      color: 0xd9d3c7,
      roughness: 0.38,
      metalness: 0.35,
      emissive: 0xfff0dc,
      emissiveIntensity: 0.55,
    }),
    body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shapes, {
        depth: THICK,
        bevelSize: 0.0015,
        bevelThickness: 0.0015,
        bevelSegments: 1,
        curveSegments: 1,
      }).translate(0, 0, OFF),
      steel,
    ),
    pins: THREE.BufferGeometry[] = [];
  for (const ring of outer)
    for (const at of [ring[0], ring[Math.floor(ring.length / 2)]]) {
      const middle = ring
          .reduce((sum, p) => sum.add(p), new THREE.Vector2())
          .divideScalar(ring.length),
        p = at.clone().lerp(middle, 0.22);
      pins.push(
        new THREE.CylinderGeometry(0.003, 0.003, OFF, 8)
          .rotateX(Math.PI / 2)
          .translate(p.x, p.y, OFF / 2),
      );
    }
  const [w, h] = [wide + ROOM * 2, tall + ROOM * 2],
    n = coarse ? 512 : 1024,
    k = n / w,
    // The light they throw on the wall: the letters themselves, blurred, wide and close.
    map = picture(
      n,
      h * k,
      (x) => {
        x.fillStyle = '#000';
        x.fillRect(0, 0, n, h * k);
        x.globalCompositeOperation = 'lighter';
        const AWAY = n * 2;
        for (const [blur, power] of [
          [0.2, 0.5],
          [0.085, 0.75],
          [0.03, 1],
        ]) {
          x.shadowColor = `rgba(255,255,255,${power})`;
          x.shadowBlur = blur * k * 2;
          x.shadowOffsetX = AWAY;
          x.beginPath();
          for (const ring of outer)
            ring.forEach((p, i) =>
              x[i ? 'lineTo' : 'moveTo']((p.x + w / 2) * k - AWAY, (h / 2 - p.y) * k),
            );
          x.fillStyle = '#fff';
          x.fill();
        }
      },
      false,
    ),
    halo = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { map: { value: map } },
        vertexShader: GLOWING,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; void main(){
          float a = texture2D(map, vUv).r; gl_FragColor = vec4(vec3(1., .5, .18) * (a * .34 + a * a * .3), 1.); }`,
      }),
    );
  halo.position.z = 0.004;
  halo.renderOrder = 1;
  body.castShadow = false;
  group.add(body, new THREE.Mesh(mergeGeometries(pins)!, steel), halo);
  return { group, steel };
}

/**
 * Letters sunk into a wall. `wall` is the wall in the xy plane with the letters left out of it; the
 * group holds their sides and floor, with a strip of light hidden under the upper edge of each.
 */
export function sunken(
  text: string,
  wide: number,
  [x, y]: [number, number],
  [w, h]: [number, number],
) {
  const DEEP = 0.075,
    { outer, inner, tall } = plates(text, wide),
    at = new THREE.Vector2(x, y),
    moved = (rings: THREE.Vector2[][]) => rings.map((ring) => ring.map((p) => p.clone().add(at))),
    [cuts, islands] = [moved(outer), moved(inner)],
    face = new THREE.Shape()
      .moveTo(-w / 2, -h / 2)
      .lineTo(w / 2, -h / 2)
      .lineTo(w / 2, h / 2)
      .lineTo(-w / 2, h / 2);
  for (const ring of cuts) face.holes.push(new THREE.Path(ring));
  const side: number[] = [];
  for (const ring of [...cuts, ...islands])
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      side.push(
        p.x,
        p.y,
        0,
        q.x,
        q.y,
        0,
        q.x,
        q.y,
        -DEEP,
        p.x,
        p.y,
        0,
        q.x,
        q.y,
        -DEEP,
        p.x,
        p.y,
        -DEEP,
      );
    });
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(side, 3));
  const lit = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { mid: { value: y }, tall: { value: tall } },
      vertexShader: `varying vec3 own; void main(){ own = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float mid, tall; varying vec3 own;
        void main(){
          vec3 n = normalize(cross(dFdx(own), dFdy(own)));
          float up = clamp((own.y - mid) / tall + .5, 0., 1.), floor_ = step(.5, abs(n.z));
          // The strip shines down over the floor of the cut and catches its sides.
          float on = mix(.06 + .14 * up, .26 + .8 * pow(up, 1.4), floor_);
          on *= mix(.55 + .45 * smoothstep(0., -.075, own.z), 1., floor_);
          gl_FragColor = vec4(vec3(1., .66, .34) * on * 1.15, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    group = new THREE.Group(),
    back = new THREE.PlaneGeometry(wide + 0.02, tall + 0.02).translate(x, y, -DEEP);
  back.deleteAttribute('uv');
  back.deleteAttribute('normal');
  group.add(new THREE.Mesh(walls, lit), new THREE.Mesh(back, lit));
  // A little of it escapes along the edge.
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(wide + 0.9, tall + 0.8),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { half_: { value: new THREE.Vector2(wide / 2, tall / 2) } },
      vertexShader: `varying vec2 own; void main(){ own = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform vec2 half_; varying vec2 own; void main(){
        float d = length(max(abs(own) - half_, 0.)); gl_FragColor = vec4(vec3(1., .62, .32) * .085 * pow(max(0., 1. - d / .4), 2.), 1.); }`,
    }),
  );
  spill.position.set(x, y, 0.003);
  group.add(spill);
  return {
    group,
    wall: new THREE.ShapeGeometry([face, ...islands.map((ring) => new THREE.Shape(ring))], 1),
  };
}

/** The recordings lie three by three on one sheet: the rooms in their order, then the front door. */
export const FEEDS = [...ROOMS.map(({ name }) => name), 'Pintu masuk'];

/** The television: nine recordings at once, with their names, the date and the clock. */
export function watching(air: { value: number }, coarse: boolean) {
  const w = coarse ? 768 : 1536,
    h = (w * 9) / 16,
    words = picture(w, h, () => {}),
    x = (words.image as HTMLCanvasElement).getContext('2d')!,
    tape = new THREE.Texture(),
    ready = { value: 0 },
    two = (n: number) => String(n).padStart(2, '0'),
    /** Which camera fills the picture, or none, and how far it has come forward. */
    picked = { value: new THREE.Vector2() },
    zoom = { value: 0 },
    alone = { value: 0 },
    write = (now: Date) => {
      const n = alone.value ? 1 : 3,
        [cw, ch] = [w / n, h / n],
        px = ch * (alone.value ? 0.042 : 0.085);
      x.clearRect(0, 0, w, h);
      x.font = `600 ${px}px ui-monospace, Menlo, Consolas, monospace`;
      x.textBaseline = 'top';
      x.shadowColor = '#000';
      x.shadowBlur = px * 0.3;
      FEEDS.forEach((name, i) => {
        if (alone.value && i !== chosen) return;
        const [a, b] = alone.value
          ? [px * 0.8, px * 0.75]
          : [(i % 3) * cw + px * 0.8, Math.floor(i / 3) * ch + px * 0.75];
        x.fillStyle = '#fff';
        x.fillText(`CAM ${two(i + 1)}  ${name.toUpperCase()}`, a, b);
        x.fillText(
          `${two(now.getDate())}/${two(now.getMonth() + 1)}/${now.getFullYear()}  ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`,
          a,
          b + ch - px * 2.5,
        );
        if (now.getSeconds() % 2) {
          x.fillStyle = '#ff3b30';
          x.beginPath();
          x.arc(a + cw - px * 2.1, b + px * 0.42, px * 0.34, 0, 7);
          x.fill();
        }
      });
      words.needsUpdate = true;
    };
  tape.colorSpace = THREE.SRGBColorSpace;
  tape.anisotropy = 8;
  let last = -1,
    asked = 0,
    chosen = -1;
  write(new Date());
  /** A small sheet for afar, a sharp one for whoever steps up to the television. */
  const load = (sharp: number) => {
    if (asked >= sharp) return;
    asked = sharp;
    const image = new Image();
    image.src = `/gallery/member/${sharp > 1 ? 'cctv-tajam' : 'cctv'}.webp?v=1`;
    image
      .decode()
      .then(() => {
        if (asked > sharp) return;
        tape.dispose();
        tape.image = image;
        tape.needsUpdate = true;
        ready.value = 1;
      })
      .catch(() => {});
  };
  return {
    film: new THREE.ShaderMaterial({
      uniforms: { air, tape: { value: tape }, words: { value: words }, ready, picked, zoom, alone },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D tape, words; uniform float air, ready, zoom, alone; uniform vec2 picked; varying vec2 vUv;
        float bit3(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        void main(){
          vec2 all = mix(vUv, (picked + vUv) / 3., zoom);
          vec2 cell = min(floor(all * 3.), 2.), at = all * 3. - cell;
          float who = cell.x + (2. - cell.y) * 3., t = floor(air * 12.);
          // The lens bends the edges; every camera pans slowly to and fro.
          vec2 q = at - .5;
          q *= .86 + .16 * dot(q, q);
          q.x += .035 * sin(air * .22 + who * 2.1);
          // Now and then a tape slips.
          float slip = step(.985, bit3(vec2(floor(air * 3.), who))) * step(.5, bit3(vec2(floor(at.y * 14.), t)));
          q.x += slip * .05;
          vec3 c = texture2D(tape, (cell + clamp(q + .5, .004, .996)) / 3.).rgb;
          float grey = dot(c, vec3(.3, .59, .11));
          c = mix(vec3(grey), c, .3) * vec3(.9, 1.04, 1.02) * 1.25 + .012;
          c *= .9 + .1 * sin(at.y * 420.);
          c += (bit3(floor(at * vec2(220., 124.)) + t) - .5) * .05;
          c += .035 * smoothstep(.06, 0., abs(fract(at.y + air * .07 + who * .3) - .5));
          c *= 1. - 1.1 * dot(at - .5, at - .5);
          c *= ready;
          vec2 rim = min(at, 1. - at);
          c *= smoothstep(.003, .007, min(rim.x, rim.y * .5625 * 1.8));
          vec4 ink = texture2D(words, mix(all, vUv, alone));
          c = mix(c, ink.rgb, ink.a * .92);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    /** The clock goes on, and the chosen camera comes forward. */
    run(dt = 0) {
      const to = chosen < 0 ? 0 : 1;
      zoom.value += (to - zoom.value) * (dt ? 1 - Math.exp(-dt * 5) : 1);
      const single = chosen >= 0 && zoom.value > 0.97 ? 1 : 0,
        now = new Date();
      if (now.getSeconds() === last && single === alone.value) return;
      alone.value = single;
      last = now.getSeconds();
      write(now);
    },
    /** One steps up to it: all cameras (-1), or a single one. */
    show(one: number) {
      load(2);
      if (one === chosen) return;
      // From one camera to the next the picture simply changes.
      chosen = one;
      last = -1;
      if (one >= 0) picked.value.set(one % 3, 2 - Math.floor(one / 3));
    },
    wake: () => load(1),
  };
}
