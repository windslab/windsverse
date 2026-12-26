import * as THREE from 'three';
import { AFLOAT, HILLS } from './afield';
import { floatingIsland } from './floating-island';
import { nightSky } from './night-sky';

// Behind the door of Windstopia there is no room: hills as far as one can see, green as at noon
// under a night sky, with the island of the game floating over them and nothing else but the door
// one came through. It is a world of its own, with its own scene. The doorway shows one world in the
// other (see `portal`), so neither takes up any space in its neighbour.

const SUN = new THREE.Vector3(-0.56, 0.62, 0.44).normalize(),
  /** How far the hills go on. */
  END = 260,
  DOORWAY = { w: 2.37, h: 2.71, z: -0.16 };

const scatter = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * Math.PI * 2;
};
/** Soft waves without a crease anywhere, about -0.6 to 0.6. */
function swell(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = x - i,
    v = z - j,
    ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10),
    lean = (a: number, b: number) => {
      const t = scatter(i + a, j + b);
      return Math.cos(t) * (u - a) + Math.sin(t) * (v - b);
    },
    k = ease(u),
    top = lean(0, 0) + (lean(1, 0) - lean(0, 0)) * k,
    low = lean(0, 1) + (lean(1, 1) - lean(0, 1)) * k;
  return top + (low - top) * ease(v);
}
/** The long backs that carry the view, from the island: where, how long, how wide, turned, how high. */
const BACKS = [
  // Ahead: a slope that climbs to the right, a low shoulder on the left, and a valley in between.
  [40, -46, 36, 16, 0.42, 8.6],
  [-42, -36, 27, 12, -0.3, 3.8],
  [-6, -84, 40, 13, -0.16, 5.4],
  // To the right, behind the door, and to the left.
  [58, 6, 17, 34, 0.4, 5.6],
  [36, 50, 38, 14, -0.45, 6.2],
  [-34, 52, 34, 14, 0.3, 4.2],
  [-54, 10, 16, 30, -0.35, 5.8],
  // And high ranges far away, all around.
  [-74, -150, 78, 26, 0.16, 25],
  [58, -196, 96, 30, -0.12, 36],
  [150, -96, 34, 70, 0.5, 30],
  [186, 60, 34, 88, -0.2, 36],
  [60, 176, 92, 30, 0.14, 31],
  [-96, 150, 74, 28, -0.4, 27],
  [-182, 10, 34, 92, 0.14, 35],
  [-150, -90, 34, 50, -0.6, 26],
].map(([x, z, long, wide, turn, h]) => [x, z, long, wide, Math.cos(turn), Math.sin(turn), h]);
/** How high the meadow stands: one land that rolls on to the horizon, higher as it goes. */
export function hill(x: number, z: number) {
  const b = z - HILLS,
    r = Math.hypot(x, b);
  let y = 0;
  for (const [cx, cz, long, wide, c, s, h] of BACKS) {
    const p = ((x - cx) * c + (b - cz) * s) / long,
      q = ((b - cz) * c - (x - cx) * s) / wide;
    y += h * Math.exp(-(p * p + q * q) * 1.1);
  }
  y += (swell(x / 74 + 3.1, b / 58 + 7.7) * 5 + 0.2) * (1 + r / 130);
  y += swell(x / 27 + 11.3, b / 23 + 2.9) * 1.5;
  y = y * THREE.MathUtils.smootherstep(r, 3, 46) + swell(x / 9 + 5, b / 8) * 0.14 + 0.06;
  // Level with the hall in the doorway.
  return THREE.MathUtils.lerp(0.012, y, THREE.MathUtils.smoothstep(Math.hypot(x * 0.8, z), 1, 7));
}

function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** The ground: its colour comes from the slope, its grain from here. */
const ROLL = `varying vec3 vTint; varying vec2 vAt; varying float vFar; varying float vHigh;
        void main(){ vTint = color.rgb; vAt = position.xz; vHigh = position.y; vec4 p = modelViewMatrix * vec4(position, 1.); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }`,
  TURF = `uniform float time; varying vec3 vTint; varying vec2 vAt; varying float vFar; varying float vHigh;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
        void main(){
          float w = fwidth(vAt.x) + fwidth(vAt.y);
          float n = mix(noise(vAt * vec2(62., 43.)), .5, smoothstep(.006, .03, w)) * .5 + mix(noise(vAt * 19.), .5, smoothstep(.02, .1, w)) * .3
            + mix(noise(vAt * 4.5), .5, smoothstep(.1, .5, w)) * .2;
          vec3 c = vTint * (.64 + .62 * n);
          // On the far slopes the grass shows as long soft strokes.
          c *= .82 + .2 * mix(noise(vAt * vec2(1.9, 1.1)), .5, smoothstep(.4, 2., w)) + .16 * noise(vAt * vec2(.42, .3) + 5.);
          // Drifts of flowers, from afar no more than a bloom on the slopes.
          float beds = smoothstep(.52, .74, noise(vAt * .085 + 40.) * .7 + noise(vAt * .31 + 9.) * .3);
          float specks = mix(smoothstep(.74, .9, noise(vAt * 5.2 + 70.)), .16, smoothstep(.12, .6, w));
          vec3 petal = mix(vec3(1., .86, .32), vec3(1., .74, .86), smoothstep(.4, .6, noise(vAt * .045 + 20.)));
          c = mix(c, petal, beds * specks * .62 * smoothstep(14., 30., vFar));
          // Wide soft shadows wander over the land, and gusts of wind run ahead of them.
          float shade = noise(vAt * .021 + vec2(time * .012, -time * .005)) * .7 + noise(vAt * .06 + vec2(time * .02, 4.)) * .3;
          c *= mix(vec3(.60, .74, .80), vec3(1.10, 1.08, 1.), smoothstep(.3, .62, shade));
          c *= .95 + .12 * smoothstep(.3, .8, noise(vAt * .16 + vec2(-time * .34, time * .1)));
          c += vec3(0., .035, .028) * noise(vAt * .05 + time * .05);
          // Mist rests in the hollows, and far away the land turns as blue as the night.
          float far = 1. - exp(-max(0., vFar - 26.) * .0085);
          float mist = smoothstep(24., 90., vFar) * exp(-max(0., vHigh) * .2);
          c = mix(c, vec3(.085, .20, .27), far * .94);
          c = mix(c, vec3(.20, .36, .43), mist * .42);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`;
/** Out in the hall the daylight of the meadow fades with every step. */
const FADE = 'mix(1., .4, smoothstep(-.16, 1.5, z))';

export function meadow(renderer: THREE.WebGLRenderer, coarse: boolean, door: THREE.Object3D) {
  /** The other world. `place` stands where the door stands in the gallery. */
  const wild = new THREE.Scene(),
    place = new THREE.Group(),
    time = { value: 0 },
    sun = SUN.clone();
  wild.background = new THREE.Color(0x0a1530);
  wild.add(place);
  const put = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const one = new THREE.Mesh(g, m);
    place.add(one);
    return one;
  };
  /** Seen from the hall, nothing of this world may stand on the hall's side of the door. */
  const shy = { value: 0 };
  const night = nightSky(time, coarse);
  place.add(night.group);

  // ——— The hills, in rings that widen towards the horizon.
  const slope = new THREE.Vector3(),
    colour = new THREE.Color(),
    tone = new THREE.Color(),
    warm = new THREE.Color(0xa6d93f),
    lush = new THREE.Color(0x5cb52c),
    cool = new THREE.Color(0x2b7a35);
  /** The colour of the grass at a place, in the light and in the shadow of the island. */
  const lawn = (x: number, z: number, y: number, e = 0.12) => {
    // A low sun: every slope shows which way it leans.
    slope
      .set(hill(x - e, z) - hill(x + e, z), 1.05 * e, hill(x, z - e) - hill(x, z + e))
      .normalize();
    const facing = Math.max(0, slope.dot(sun)) / sun.y,
      down = (AFLOAT - 0.35 - y) / sun.y,
      covered =
        1 -
        THREE.MathUtils.smoothstep(
          Math.hypot(x + sun.x * down, z - HILLS + sun.z * down),
          0.7,
          1.55,
        ),
      patch = 0.5 + 0.5 * Math.sin(x * 0.7 + Math.sin(z * 0.5) * 1.3) * Math.cos(z * 0.6 + x * 0.2);
    colour.copy(cool).lerp(lush, THREE.MathUtils.smoothstep(facing, 0.35, 1.02));
    colour.lerp(warm, THREE.MathUtils.clamp((facing - 0.7) * 1.35, 0, 0.8) * (0.6 + 0.4 * patch));
    return colour.lerp(tone.copy(cool).multiplyScalar(0.75), covered * 0.6);
  };
  const RINGS = coarse ? 150 : 230,
    AROUND = coarse ? 220 : 400,
    spots: number[] = [],
    tints: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS,
      r = 30 * t + (END - 30) * t ** 3;
    for (let i = 0; i <= AROUND; i++) {
      const a = ((i % AROUND) / AROUND) * Math.PI * 2,
        x = Math.sin(a) * r,
        z = HILLS + Math.cos(a) * r,
        y = hill(x, z);
      spots.push(x, y, z);
      lawn(x, z, y, 0.3 + r * 0.02);
      tints.push(colour.r, colour.g, colour.b);
      if (i && j) {
        const n = j * (AROUND + 1) + i;
        index.push(n - AROUND - 2, n - 1, n - AROUND - 1, n - AROUND - 1, n - 1, n);
      }
    }
  }
  const land = new THREE.BufferGeometry();
  land.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  land.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  land.setIndex(index);
  put(
    land,
    new THREE.ShaderMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      uniforms: { time },
      vertexShader: ROLL,
      fragmentShader: TURF,
    }),
  );

  // ——— Grass, stirred by the wind.
  const rnd = random(11),
    blades: number[] = [],
    tips: number[] = [];
  for (let i = 0; i < (coarse ? 6 : 8); i++) {
    const a = rnd() * 7,
      r = 0.075 * Math.sqrt(rnd()),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      turn = rnd() * 7,
      w = 0.0046 + rnd() * 0.0026,
      h = 0.07 + rnd() * 0.075,
      lean = 0.045 * rnd();
    blades.push(x - Math.cos(turn) * w, 0, z - Math.sin(turn) * w);
    blades.push(x + Math.cos(turn) * w, 0, z + Math.sin(turn) * w);
    blades.push(x + Math.sin(turn) * lean, h, z + Math.cos(turn) * lean);
    tips.push(0, 0, 1);
  }
  const tuft = new THREE.InstancedBufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  tuft.setAttribute('tip', new THREE.Float32BufferAttribute(tips, 1));
  const COUNT = coarse ? 18000 : 66000,
    roots = new Float32Array(COUNT * 4),
    hues = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    // Thick where one walks, thinner and larger further away.
    const r = 0.4 + 31 * rnd() ** 0.86,
      a = rnd() * Math.PI * 2,
      x = Math.sin(a) * r,
      z = HILLS + Math.cos(a) * r,
      y = hill(x, z);
    roots.set(
      [
        x,
        y - 0.004,
        z,
        (0.75 + rnd() * 0.6) * (1 + r * 0.06) * (1 - THREE.MathUtils.smoothstep(r, 19, 31.4)),
      ],
      i * 4,
    );
    lawn(x, z, y);
    const k = 0.86 + rnd() * 0.3;
    hues.set([colour.r * k * 1.05, colour.g * k, colour.b * k * 0.9], i * 3);
  }
  tuft.setAttribute('spot', new THREE.InstancedBufferAttribute(roots, 4));
  tuft.setAttribute('hue', new THREE.InstancedBufferAttribute(hues, 3));
  tuft.instanceCount = COUNT;
  const grass = (hall: number) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time, shy: hall ? { value: 0 } : shy, hall: { value: hall } },
      vertexShader: `attribute float tip; attribute vec4 spot; attribute vec3 hue; uniform float time, shy, hall; varying vec3 vTint;
        void main(){
          float a = fract(sin(dot(spot.xz, vec2(12.9898, 78.233))) * 43758.5) * 6.283;
          vec3 p = position * spot.w * (1. - shy * step(-.16, spot.z));
          p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
          float gust = sin(spot.x * .9 + spot.z * .6 - time * 1.3) * .5 + .5;
          float sway = sin(time * 2.7 + a * 3. + spot.x * 6.) * .3 + gust;
          p.xz += tip * spot.w * vec2(.03, .016) * sway;
          vTint = hue * mix(.7, 1.4 + .24 * gust, tip);
          float z = spot.z;
          vTint *= mix(1., ${FADE}, hall);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + spot.xyz, 1.);
        }`,
      fragmentShader: `varying vec3 vTint; void main(){ gl_FragColor = vec4(vTint, 1.);
        #include <colorspace_fragment>
      }`,
    });
  put(tuft, grass(0)).frustumCulled = false;

  // ——— Wild flowers, in drifts: white, butter yellow, rose and lilac.
  const bloom: number[] = [],
    part: number[] = [],
    PETALS = 6;
  for (let i = 0; i < PETALS; i++) {
    const a = (i / PETALS) * Math.PI * 2,
      b = a + 0.44,
      c = a - 0.44;
    // A shallow cup of petals with a golden heart, on a thin stem.
    bloom.push(0, 1, 0, Math.sin(c) * 0.13, 1.045, Math.cos(c) * 0.13);
    bloom.push(Math.sin(b) * 0.13, 1.045, Math.cos(b) * 0.13);
    bloom.push(Math.sin(c) * 0.13, 1.045, Math.cos(c) * 0.13, Math.sin(a) * 0.23, 1.06);
    bloom.push(Math.cos(a) * 0.23, Math.sin(b) * 0.13, 1.045, Math.cos(b) * 0.13);
    part.push(1, 2, 2, 2, 2, 2);
  }
  bloom.push(-0.014, 0, 0, 0.014, 0, 0, 0, 1, 0, 0, 0, -0.014, 0, 0, 0.014, 0, 1, 0);
  part.push(0, 0, 0, 0, 0, 0);
  const flower = new THREE.InstancedBufferGeometry(),
    MANY = coarse ? 2600 : 8000,
    stand = new Float32Array(MANY * 4),
    hue = new Float32Array(MANY * 3),
    kinds = [0xffffff, 0xffe06a, 0xffa9c6, 0xc9b2ff].map((h) => new THREE.Color(h));
  for (let i = 0, tries = 0; i < MANY && tries < MANY * 30; tries++) {
    const r = 1.8 + 25 * rnd() ** 0.8,
      a = rnd() * Math.PI * 2,
      x = Math.sin(a) * r,
      z = HILLS + Math.cos(a) * r,
      bed = swell(x / 5.2 + 30, z / 4.4) + 0.4 * swell(x / 1.7, z / 1.7 + 8);
    if (Math.hypot(x * 0.7, z) < 1.5 || bed + (rnd() - 0.5) * 0.24 < 0.17) continue;
    stand.set([x, hill(x, z), z, (0.08 + 0.055 * rnd()) * (1 + r * 0.04)], i * 4);
    // Each drift has its own colour, with a few strangers in it.
    const own = Math.floor((swell(x / 9 + 60, z / 9) + 0.5) * 3.99),
      k = rnd() < 0.72 ? own : Math.floor(rnd() * 4);
    kinds[THREE.MathUtils.clamp(k, 0, 3)].toArray(hue, i * 3);
    i++;
  }
  flower.setAttribute('position', new THREE.Float32BufferAttribute(bloom, 3));
  flower.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  flower.setAttribute('spot', new THREE.InstancedBufferAttribute(stand, 4));
  flower.setAttribute('hue', new THREE.InstancedBufferAttribute(hue, 3));
  flower.instanceCount = MANY;
  const petal = (hall: number) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time, shy: hall ? { value: 0 } : shy, hall: { value: hall } },
      vertexShader: `attribute float part; attribute vec4 spot; attribute vec3 hue; uniform float time, shy, hall; varying vec3 vTint;
        void main(){
          float a = fract(sin(dot(spot.xz, vec2(12.9898, 78.233))) * 43758.5) * 6.283;
          vec3 p = position;
          // Every head is turned a little its own way.
          if (part > .5) p.y += p.x * .35 * sin(a * 5.) + p.z * .35 * cos(a * 3.);
          p *= spot.w * (1. - shy * step(-.16, spot.z)); p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
          float gust = sin(spot.x * .9 + spot.z * .6 - time * 1.3) * .5 + .5;
          p.xz += position.y * spot.w * vec2(.16, .09) * (gust + .3 * sin(time * 2.3 + a * 3.));
          vTint = part < .5 ? vec3(.10, .30, .05) : part < 1.5 ? vec3(.95, .55, .06) : hue * .96;
          float z = spot.z;
          vTint *= mix(1., ${FADE}, hall);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + spot.xyz, 1.);
        }`,
      fragmentShader: `varying vec3 vTint; void main(){ gl_FragColor = vec4(vTint, 1.);
        #include <colorspace_fragment>
      }`,
    });
  put(flower, petal(0)).frustumCulled = false;

  // ——— The verge: the meadow does not stop at the door. Grass grows out over the sill into the hall,
  // lower and thinner until only a few blades are left between the boards.
  const verge = new THREE.Group();
  {
    /** How far out it reaches at this place along the wall. */
    const reach = (x: number) =>
        1.02 + 0.62 * swell(x * 1.5 + 4.2, 3.3) + 0.3 * swell(x * 4.3, 9.1) - 0.2 * x * x,
      spots: number[] = [],
      hues: number[] = [],
      heads: number[] = [],
      petals: number[] = [],
      many = coarse ? 1900 : 4200;
    for (let i = 0, tries = 0; i < many && tries < many * 20; tries++) {
      const z = -2 + 3.7 * rnd(),
        x = (rnd() * 2 - 1) * (z < 0.3 ? 1.14 : 1.14 + 0.5 * Math.min(1, (z - 0.3) * 1.6)),
        out = Math.max(0, z) / Math.max(0.25, reach(x));
      // Close together at the door, strays beyond the edge.
      if (
        rnd() >
        (1 - THREE.MathUtils.smoothstep(out, 0.35, 1.12)) ** 1.3 + (out < 1.45 ? 0.012 : 0)
      )
        continue;
      const y = z > -0.3 ? 0.012 : hill(x, z),
        size = (0.7 + rnd() * 0.6) * (1 - 0.55 * THREE.MathUtils.smoothstep(out, 0.1, 1.1)),
        k = 0.86 + rnd() * 0.3;
      spots.push(x, y - 0.004, z, size);
      lawn(x, z, y);
      hues.push(colour.r * k * 1.05, colour.g * k, colour.b * k * 0.9);
      if (rnd() < 0.021 && z > -0.9 && out < 0.95) {
        heads.push(x, y, z, 0.075 + 0.045 * rnd());
        kinds[Math.floor(rnd() * 3.99)].toArray(petals, petals.length);
      }
      i++;
    }
    const sow = (from: THREE.InstancedBufferGeometry, at: number[], tint: number[]) => {
      const g = new THREE.InstancedBufferGeometry();
      for (const name of ['position', 'tip', 'part'])
        if (from.attributes[name]) g.setAttribute(name, from.attributes[name]);
      g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
      g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
      g.instanceCount = at.length / 4;
      return g;
    };
    // The same blades stand in both worlds: each draws those on its own side of the door.
    for (const [g, coat] of [
      [sow(tuft, spots, hues), grass],
      [sow(flower, heads, petals), petal],
    ] as const) {
      put(g, coat(0)).frustumCulled = false;
      const here = new THREE.Mesh(g, coat(1));
      here.frustumCulled = false;
      verge.add(here);
    }
    // The turf they stand in, crumbling away at its edge.
    const turf = new THREE.PlaneGeometry(3.9, 2.4, 40, 24)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.017, 0.9),
      p = turf.attributes.position,
      tints: number[] = [],
      edge: number[] = [];
    for (let i = 0; i < p.count; i++) {
      lawn(p.getX(i), p.getZ(i), 0.012, 0.3 + Math.abs(HILLS) * 0.02);
      tints.push(colour.r, colour.g, colour.b);
      edge.push(
        Math.max(0, p.getZ(i)) / Math.max(0.25, reach(p.getX(i))) +
          2.6 * Math.max(0, Math.abs(p.getX(i)) - 1.14),
      );
    }
    turf.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    turf.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
    const ground = new THREE.Mesh(
      turf,
      new THREE.ShaderMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        uniforms: { time },
        vertexShader:
          'attribute float edge; varying float vEdge;' +
          ROLL.replace('void main(){', 'void main(){ vEdge = edge;'),
        fragmentShader:
          'varying float vEdge;' +
          TURF.replace(
            'gl_FragColor = vec4(c, 1.);',
            `float z = vAt.y, crumb = noise(vAt * 34.) * .55 + noise(vAt * 11. + 3.) * .45;
          float hold = 1. - smoothstep(-.16, .16, vEdge - .74 + (crumb - .5) * .75);
          gl_FragColor = vec4(c * ${FADE} * mix(.6, 1., hold), hold * (1. - smoothstep(.75, 1.1, vEdge)));`,
          ),
      }),
    );
    ground.renderOrder = 1;
    verge.add(ground);
  }

  // ——— Lights that drift over the grass.
  const MOTES = coarse ? 70 : 150,
    home = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) {
    const a = rnd() * 7,
      r = 1.6 + 13 * rnd(),
      x = Math.sin(a) * r,
      z = HILLS + Math.cos(a) * r;
    home.set([x, hill(x, z) + 0.2 + rnd() ** 2 * 1.5, z], i * 3);
  }
  const motes = new THREE.BufferGeometry(),
    px = { value: 1 };
  motes.setAttribute('position', new THREE.BufferAttribute(home, 3));
  const drift = new THREE.Points(
    motes,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { time, px },
      vertexShader: `uniform float time; uniform float px; varying float vA;
        void main(){
          float k = fract(sin(dot(position.xz, vec2(12.98, 78.23))) * 43758.5) * 40.;
          vec3 p = position + vec3(sin(time * .21 + k), .4 * sin(time * .33 + k * 2.), cos(time * .17 + k * 3.)) * .5;
          vA = pow(.5 + .5 * sin(time * .8 + k * 5.), 2.);
          vec4 v = modelViewMatrix * vec4(p, 1.); gl_PointSize = px * clamp(34. / -v.z, 2., 15.); gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord * 2. - 1.);
        gl_FragColor = vec4(vec3(.85, 1., .72), vA * (exp(-r * r * 22.) + .22 * max(0., 1. - r)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  drift.frustumCulled = false;
  drift.renderOrder = 4;
  place.add(drift);

  // ——— The door, which stands in the open here.
  const twin = door.clone();
  twin.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.material = (m.material as THREE.Material).clone();
  });
  place.add(twin);
  const key = new THREE.DirectionalLight(0xfff1dc, 2.1);
  key.position.copy(SUN).multiplyScalar(5);
  place.add(key, key.target, new THREE.HemisphereLight(0xa9c8f0, 0x4f7a3c, 1.5));

  // ——— The doorway: a pane in either world that shows what the same eye sees in the other.
  const target = (samples: number) =>
      new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples }),
    inward = target(coarse ? 0 : 4),
    outward = target(0),
    pane = (from: THREE.WebGLRenderTarget, toned: boolean) => {
      const eye = new THREE.Matrix4(),
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(DOORWAY.w, DOORWAY.h),
          new THREE.ShaderMaterial({
            side: THREE.DoubleSide,
            toneMapped: toned,
            uniforms: { seen: { value: from.texture }, eye: { value: eye } },
            vertexShader: `uniform mat4 eye; varying vec4 vSeen; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vSeen = eye * p; gl_Position = projectionMatrix * viewMatrix * p; }`,
            fragmentShader: `uniform sampler2D seen; varying vec4 vSeen;
              void main(){ gl_FragColor = vec4(texture2D(seen, vSeen.xy / vSeen.w * .5 + .5).rgb, 1.);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
              }`,
          }),
        );
      m.position.set(0, DOORWAY.h / 2, DOORWAY.z);
      return { m, eye };
    },
    /** In the gallery, looking out into the meadow; and in the meadow, looking back. */
    out = pane(inward, false),
    home_ = pane(outward, true);
  place.add(home_.m);

  // ——— The island, fetched when a guest comes near.
  const base = new THREE.Group();
  base.position.set(0, AFLOAT, HILLS);
  place.add(base);
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 16, 10).scale(1, 0.4, 1),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  base.add(hit);
  let isle: Awaited<ReturnType<typeof floatingIsland>> | null = null,
    gone = false,
    shown = 0,
    turns = 0;
  const luna = new THREE.Vector3(0.09, AFLOAT + 0.02, HILLS + 0.65),
    full = new THREE.Vector2(),
    corner = new THREE.Vector3(),
    frame = new THREE.Vector4(),
    keep = new THREE.Vector4();
  const awake = floatingIsland(time, coarse)
    .then(async (one) => {
      if (gone) return one.dispose();
      one.group.scale.setScalar(0.001);
      base.add(one.group);
      await renderer.compileAsync(one.group, new THREE.PerspectiveCamera(), wild).catch(() => {});
      isle = one;
    })
    .catch(() => {});

  /** The part of the picture the doorway takes up, or null when it is out of sight. */
  const doorway = (camera: THREE.PerspectiveCamera) => {
    let l = 1,
      r = -1,
      b = 1,
      t = -1,
      behind = 0;
    for (const x of [-1, 1])
      for (const y of [0, 1]) {
        corner.set((x * DOORWAY.w) / 2, y * DOORWAY.h, DOORWAY.z).applyMatrix4(place.matrixWorld);
        corner.applyMatrix4(camera.matrixWorldInverse);
        if (corner.z > -0.05) {
          behind++;
          continue;
        }
        corner.applyMatrix4(camera.projectionMatrix);
        l = Math.min(l, corner.x);
        r = Math.max(r, corner.x);
        b = Math.min(b, corner.y);
        t = Math.max(t, corner.y);
      }
    if (behind === 4) return null;
    if (behind) return frame.set(-1, -1, 1, 1);
    if (l >= 1 || r <= -1 || b >= 1 || t <= -1) return null;
    return frame.set(Math.max(-1, l), Math.max(-1, b), Math.min(1, r), Math.min(1, t));
  };
  /** Draws a world into one of the panes: only what the doorway shows of it. */
  const fill = (
    into: THREE.WebGLRenderTarget,
    eye: THREE.Matrix4,
    camera: THREE.PerspectiveCamera,
    scale: number,
    draw: () => void,
  ) => {
    const f = doorway(camera);
    if (!f) return;
    renderer.getDrawingBufferSize(full);
    const w = Math.ceil(full.x * scale),
      h = Math.ceil(full.y * scale);
    if (into.width !== w || into.height !== h) into.setSize(w, h);
    const x = Math.floor((f.x * 0.5 + 0.5) * w) - 2,
      y = Math.floor((f.y * 0.5 + 0.5) * h) - 2;
    keep.copy(into.scissor);
    into.scissor.set(
      Math.max(0, x),
      Math.max(0, y),
      Math.ceil((f.z * 0.5 + 0.5) * w) + 2 - x,
      Math.ceil((f.w * 0.5 + 0.5) * h) + 2 - y,
    );
    into.scissorTest = true;
    eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    renderer.setRenderTarget(into);
    draw();
    renderer.setRenderTarget(null);
  };
  /** The meadow reaches much further than the hall, and what is in it is much smaller. */
  const lens = (camera: THREE.PerspectiveCamera, close: boolean, draw: () => void) => {
    const { near, far } = camera;
    camera.near = close ? 0.004 : 0.05;
    camera.far = END * 1.3;
    camera.updateProjectionMatrix();
    draw();
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  };

  return {
    /** Hangs in the doorway of the gallery. */
    pane: out.m,
    /** What grows out of it over the floor of the hall. */
    verge,
    hit,
    /** This world itself, for whoever walks in it, and how high its hills are. */
    world: wild,
    hill,
    /** Luna, in the room. */
    luna,
    ready: () => Promise.all([awake, renderer.compileAsync(wild, new THREE.PerspectiveCamera())]),
    run(dt: number, now: number, still: boolean, met: number | null, ahead: number) {
      time.value = now;
      px.value = renderer.getPixelRatio();
      out.m.updateWorldMatrix(true, false);
      out.m.parent!.matrixWorld.decompose(place.position, place.quaternion, place.scale);
      place.updateMatrixWorld();
      night.run(dt, still, ahead);
      if (!isle) return;
      if (shown < 1) {
        shown = still ? 1 : Math.min(1, shown + dt / 1.8);
        isle.group.scale.setScalar(0.6 + 0.4 * THREE.MathUtils.smootherstep(shown, 0, 1));
      }
      isle.move(dt, still, met);
      luna.copy(isle.seat).add(base.position);
      luna.y += isle.group.position.y;
    },
    /** From the hall: the meadow behind its door. Call before the gallery is drawn. */
    look(camera: THREE.PerspectiveCamera) {
      camera.updateMatrixWorld();
      lens(camera, false, () => {
        if (!doorway(camera)) return;
        night.draw(renderer, camera);
        home_.m.visible = false;
        shy.value = 1;
        fill(inward, out.eye, camera, coarse ? 0.8 : 1, () => renderer.render(wild, camera));
        shy.value = 0;
      });
    },
    /** From within: the meadow itself, and in its door the gallery as `gallery` draws it. */
    draw(camera: THREE.PerspectiveCamera, close: boolean, gallery: () => void) {
      camera.updateMatrixWorld();
      home_.m.visible = true;
      if (turns++ % 2 === 0) {
        out.m.visible = false;
        fill(outward, home_.eye, camera, 0.6, gallery);
        out.m.visible = true;
      }
      lens(camera, close, () => {
        night.draw(renderer, camera);
        renderer.setRenderTarget(null);
        renderer.render(wild, camera);
      });
    },
    /** Whether an eye at this depth behind the door is already out in the open. */
    through: (z: number) => z < DOORWAY.z + 0.13,
    dispose() {
      gone = true;
      isle?.dispose();
      night.dispose();
      inward.dispose();
      outward.dispose();
      verge.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const one of [m.material].flat()) one?.dispose();
      });
      wild.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const one of [m.material].flat()) one?.dispose();
      });
    },
  };
}
