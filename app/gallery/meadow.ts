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

const CELL = 23,
  hills = new Map<number, number[]>();
const scatter = (i: number, j: number, k: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** How high the meadow stands: wide round hills, far apart, that grow with the distance. */
export function hill(x: number, z: number) {
  const a = Math.floor(x / CELL),
    b = Math.floor((z - HILLS) / CELL);
  let sum = 0;
  for (let i = a - 1; i <= a + 1; i++)
    for (let j = b - 1; j <= b + 1; j++) {
      const key = i * 4096 + j;
      let one = hills.get(key);
      if (!one) {
        const cx = (i + 0.2 + 0.6 * scatter(i, j, 1)) * CELL,
          cz = (j + 0.2 + 0.6 * scatter(i, j, 2)) * CELL,
          r = 12 + 10 * scatter(i, j, 3);
        one = [
          cx,
          cz + HILLS,
          r * r,
          (1.1 + 3 * scatter(i, j, 4) ** 1.4) * (1 + Math.hypot(cx, cz) / 75),
        ];
        hills.set(key, one);
      }
      const d = ((x - one[0]) ** 2 + (z - one[1]) ** 2) / one[2];
      if (d < 1) sum += (one[3] * (1 - d) ** 2 * (1 + d)) ** 2.4;
    }
  const r = Math.hypot(x, z - HILLS),
    y =
      sum ** (1 / 2.4) * THREE.MathUtils.smoothstep(r, 5, 27) +
      0.05 +
      0.05 * Math.sin(x * 0.33 + 1) * Math.cos(z * 0.29);
  // Level with the hall in the doorway.
  return THREE.MathUtils.lerp(0.012, y, THREE.MathUtils.smoothstep(Math.hypot(x * 0.8, z), 1, 6));
}

function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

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
  const night = nightSky(time, coarse);
  place.add(night.group);

  // ——— The hills, in rings that widen towards the horizon.
  const slope = new THREE.Vector3(),
    colour = new THREE.Color(),
    tone = new THREE.Color(),
    warm = new THREE.Color(0x9ed24a),
    lush = new THREE.Color(0x5aa834),
    cool = new THREE.Color(0x2f7a33);
  /** The colour of the grass at a place, in the light and in the shadow of the island. */
  const lawn = (x: number, z: number, y: number, e = 0.12) => {
    slope.set(hill(x - e, z) - hill(x + e, z), 2 * e, hill(x, z - e) - hill(x, z + e)).normalize();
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
    colour.copy(cool).lerp(lush, THREE.MathUtils.clamp(facing * 1.02, 0, 1));
    colour.lerp(warm, THREE.MathUtils.clamp((facing - 0.7) * 1.35, 0, 0.8) * (0.6 + 0.4 * patch));
    return colour.lerp(tone.copy(cool).multiplyScalar(0.75), covered * 0.6);
  };
  const RINGS = coarse ? 120 : 190,
    AROUND = coarse ? 150 : 260,
    spots: number[] = [],
    tints: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS,
      r = 14 * t + (END - 14) * t ** 3.4;
    for (let i = 0; i <= AROUND; i++) {
      const a = ((i % AROUND) / AROUND) * Math.PI * 2,
        x = Math.sin(a) * r,
        z = HILLS + Math.cos(a) * r,
        y = hill(x, z);
      spots.push(x, y, z);
      lawn(x, z, y, 0.12 + r * 0.012);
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
      vertexShader: `varying vec3 vTint; varying vec2 vAt; varying float vFar;
        void main(){ vTint = color.rgb; vAt = position.xz; vec4 p = modelViewMatrix * vec4(position, 1.); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float time; varying vec3 vTint; varying vec2 vAt; varying float vFar;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
        void main(){
          float w = fwidth(vAt.x) + fwidth(vAt.y);
          float n = mix(noise(vAt * vec2(62., 43.)), .5, smoothstep(.006, .03, w)) * .5 + mix(noise(vAt * 19.), .5, smoothstep(.02, .1, w)) * .3
            + mix(noise(vAt * 4.5), .5, smoothstep(.1, .5, w)) * .2;
          vec3 c = vTint * (.64 + .62 * n);
          // Gusts roll over the hills, and the aurora leaves a breath of itself in them.
          float gust = noise(vAt * .16 + vec2(-time * .34, time * .1));
          c *= .93 + .17 * smoothstep(.3, .8, gust);
          c += vec3(.0, .035, .028) * noise(vAt * .05 + time * .05);
          // Towards the horizon they sink into the blue of the night.
          float far = 1. - exp(-max(0., vFar - 16.) * .0125);
          c = mix(c, vec3(.075, .17, .235), far * .93);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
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
  const COUNT = coarse ? 15000 : 52000,
    roots = new Float32Array(COUNT * 4),
    hues = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    // Thick where one walks, thinner and larger further away.
    const r = 0.4 + 17 * rnd() ** 0.72,
      a = rnd() * Math.PI * 2,
      x = Math.sin(a) * r,
      z = HILLS + Math.cos(a) * r,
      y = hill(x, z),
      // Trodden down in front of the door.
      sill = THREE.MathUtils.smoothstep(Math.hypot(x * 0.7, z), 0.5, 1.7);
    roots.set([x, y - 0.004, z, (0.75 + rnd() * 0.6) * (1 + r * 0.045) * sill], i * 4);
    lawn(x, z, y);
    const k = 0.86 + rnd() * 0.3;
    hues.set([colour.r * k * 1.05, colour.g * k, colour.b * k * 0.9], i * 3);
  }
  tuft.setAttribute('spot', new THREE.InstancedBufferAttribute(roots, 4));
  tuft.setAttribute('hue', new THREE.InstancedBufferAttribute(hues, 3));
  tuft.instanceCount = COUNT;
  put(
    tuft,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time },
      vertexShader: `attribute float tip; attribute vec4 spot; attribute vec3 hue; uniform float time; varying vec3 vTint;
        void main(){
          float a = fract(sin(dot(spot.xz, vec2(12.9898, 78.233))) * 43758.5) * 6.283;
          vec3 p = position * spot.w;
          p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
          float gust = sin(spot.x * .9 + spot.z * .6 - time * 1.3) * .5 + .5;
          float sway = sin(time * 2.7 + a * 3. + spot.x * 6.) * .3 + gust;
          p.xz += tip * spot.w * vec2(.03, .016) * sway;
          vTint = hue * mix(.7, 1.4 + .24 * gust, tip);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + spot.xyz, 1.);
        }`,
      fragmentShader: `varying vec3 vTint; void main(){ gl_FragColor = vec4(vTint, 1.);
        #include <colorspace_fragment>
      }`,
    }),
  ).frustumCulled = false;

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
    hit,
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
        fill(inward, out.eye, camera, coarse ? 0.8 : 1, () => renderer.render(wild, camera));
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
      wild.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const one of [m.material].flat()) one?.dispose();
      });
    },
  };
}
