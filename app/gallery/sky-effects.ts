import * as THREE from 'three';

// What moves over the dome: the tunnel of light one races through on the way to another star, and meteors.

type Value<T> = { value: T };
type Place = { radius: number; centre: THREE.Vector3; coarse: boolean; show: Value<number> };
const f = (n: number) => n.toFixed(4),
  ether = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
  clear = 'float clearOf(vec3 d){ return smoothstep(0., .05, d.y); }';

/**
 * `heading`: the way ahead is its third axis; `rush`: how fast it goes (0 to 1); `gone`: how far one has
 * come, over and over from 0 to 1.
 */
export function warpDrive({
  radius: R,
  centre,
  coarse,
  show,
  rush,
  gone,
  heading,
}: Place & { rush: Value<number>; gone: Value<number>; heading: Value<THREE.Matrix3> }) {
  const group = new THREE.Group(),
    uniforms = { show, rush, gone, heading },
    middle = `vec3(${f(centre.x)}, ${f(centre.y)}, ${f(centre.z)})`;

  // ---- dust close by: soft ribbons that lie on the dome and grow longer with the speed
  const many = coarse ? 220 : 520,
    LONG = coarse ? 4 : 7,
    grain: number[] = [],
    end: number[] = [],
    index: number[] = [];
  for (let i = 0; i < many; i++) {
    const one = [Math.random() * Math.PI * 2, 0.45 + 4.8 * Math.random() ** 1.5, Math.random()],
      tone = Math.random();
    for (let k = 0; k <= LONG; k++)
      for (const side of [-1, 1]) {
        grain.push(...one);
        end.push(k / LONG, side, tone);
      }
    for (let k = 0; k < LONG; k++) {
      const n = (i * (LONG + 1) + k) * 2;
      index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
  }
  const strips = new THREE.BufferGeometry();
  strips.setAttribute('position', new THREE.Float32BufferAttribute(grain, 3));
  strips.setAttribute('end', new THREE.Float32BufferAttribute(end, 3));
  strips.setIndex(index);
  const dust = new THREE.Mesh(
    strips,
    new THREE.ShaderMaterial({
      ...ether,
      side: THREE.DoubleSide,
      uniforms,
      vertexShader: `attribute vec3 end; uniform float rush, gone; uniform mat3 heading; varying float vLit, vSide, vAlong; varying vec3 vTint; ${clear}
        void main(){ float along = fract(position.z - gone) * 16. - 8. + end.x * (.04 + 2.7 * rush * rush);
          vec3 p = heading * vec3(cos(position.x) * position.y, sin(position.x) * position.y, along); float far = length(p); vec3 d = p / far;
          vec3 over = normalize(cross(d, heading[2]) + 1e-4);
          vLit = smoothstep(8., 5., abs(along)) * clamp(1.6 / far, .1, 1.) * clearOf(d); vSide = end.y; vAlong = end.x;
          vTint = mix(vec3(.55, .72, 1.), end.z > .8 ? vec3(1., .8, .58) : vec3(.95, .97, 1.), end.z);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(d * ${f(R - 0.06)} + ${middle} + over * end.y * (.008 + .028 * clamp(1. / far, 0., 1.)), 1.); }`,
      fragmentShader: `uniform float show, rush; varying float vLit, vSide, vAlong; varying vec3 vTint;
        void main(){ float a = exp(-vSide * vSide * 5.) * smoothstep(0., .06, vAlong + .03) * pow(1. - vAlong, 1.6);
          gl_FragColor = vec4(vTint, a * vLit * show * smoothstep(.02, .45, rush)); }`,
    }),
  );
  dust.frustumCulled = false;
  dust.renderOrder = 2;

  // ---- the tunnel: seen along the way ahead, rays of light that run from the middle outwards
  const tunnel = new THREE.Mesh(
    new THREE.SphereGeometry(R - 0.04, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.ShaderMaterial({
      ...ether,
      side: THREE.BackSide,
      uniforms,
      vertexShader:
        'varying vec3 vOut; void main(){ vOut = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float show, rush, gone; uniform mat3 heading; varying vec3 vOut; ${clear}
        float dice(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        // Mist around the way ahead: "n" cells close the round without a seam, and it repeats every "m" along.
        float mist(vec2 p, float n, float m){ vec2 i = floor(p), k = fract(p); k = k * k * (3. - 2. * k); vec4 e = vec4(mod(i.x, n), mod(i.x + 1., n), mod(i.y, m), mod(i.y + 1., m));
          return mix(mix(dice(e.xz), dice(e.yz), k.x), mix(dice(e.xw), dice(e.yw), k.x), k.y); }
        // One set of rays: "n" of them, each running at its own pace.
        vec3 rays(float round_, float deep, float n, float seed){ float at = round_ * n, id = mod(floor(at), n), x = fract(at) - .5, h = dice(vec2(id, seed)), h2 = dice(vec2(id, seed + 7.));
          float s = fract(deep * (.22 + .3 * h2) + h * 9. - gone * (1. + floor(h * 3.))), tail = pow(s, 5.) * smoothstep(1., .965, s);
          vec3 tint = h2 > .86 ? vec3(1., .74, .46) : mix(vec3(.34, .56, 1.), vec3(.92, .95, 1.), h);
          return tint * tail * exp(-x * x * 26.) * step(.45, dice(vec2(id, seed + 3.))) * (.4 + h); }
        void main(){ vec3 d = normalize(vOut), q = d * heading; float angle = acos(clamp(q.z, -1., 1.)), deep = log(tan(clamp(angle, .01, 3.1) * .5) + .002);
          // The tunnel turns a little on itself.
          float round_ = fract(atan(q.y, q.x) / 6.2831853 + deep * .018 * rush), open_ = smoothstep(.05, .5, angle) * (1. - .55 * smoothstep(1.4, 2.8, angle));
          vec3 c = rays(round_, deep, 150., 1.) * smoothstep(.2, .7, angle) + rays(round_, deep, 72., 2.) * .9;
          ${coarse ? '' : 'c += rays(round_, deep, 260., 5.) * .7 * smoothstep(.45, 1.1, angle);'}
          float fog = mist(vec2(round_ * 10., deep * 2. - gone * 8.), 10., 8.) * .6 + mist(vec2(round_ * 24., deep * 4. - gone * 16.), 24., 16.) * .4;
          c = c * open_ * 1.05 + mix(vec3(.05, .1, .42), vec3(.26, .12, .5), fog) * fog * fog * open_ * .6;
          // Light gathers where one is going.
          c += vec3(.6, .76, 1.) * (exp(-angle * 9.) * .34 + exp(-angle * 2.6) * .07);
          float power = smoothstep(.08, .7, rush);
          gl_FragColor = vec4(c, power * show * clearOf(d)); }`,
    }),
  );
  tunnel.position.copy(centre);
  tunnel.frustumCulled = false;
  tunnel.renderOrder = 1;
  group.add(tunnel, dust);
  group.visible = false;
  return { group };
}

/** Meteors: ribbons of light on the dome, each with a bright head and a trail that fades. */
export function meteors({
  radius: R,
  centre,
  show,
  home,
}: Place & { /** 1 on earth: out in space there are none. */ home: Value<number> }) {
  const MANY = 32,
    LONG = 20,
    g = new THREE.InstancedBufferGeometry(),
    spots: number[] = [],
    index: number[] = [];
  for (let k = 0; k <= LONG; k++) for (const side of [-1, 1]) spots.push(k / LONG, side, 0);
  for (let k = 0; k < LONG; k++) {
    const n = k * 2;
    index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setIndex(index);
  const [from, to, look, tint] = [3, 3, 3, 3].map((size, i) => {
    const one = new THREE.InstancedBufferAttribute(new Float32Array(MANY * size), size);
    one.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(['from', 'to', 'look', 'tint'][i], one);
    return one;
  });
  g.instanceCount = MANY;
  const now = { value: 0 },
    mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...ether,
        side: THREE.DoubleSide,
        uniforms: { now, show, home },
        // "look": when it began, how long it falls, how wide it is.
        vertexShader: `attribute vec3 from, to, look, tint; uniform float now; varying float vAlong, vSide, vFade; varying vec3 vTint; ${clear}
          void main(){ float age = (now - look.x) / look.y, head = min(age, 1.), tail = max(0., max(age * .9 - .55, (age - 1.) * .9 + .35)), s = mix(head, min(tail, head), position.x);
            vec3 d = normalize(mix(from, to, s)), over = normalize(cross(d, to - from) + 1e-5);
            float body = (.35 + .65 * smoothstep(0., .05, position.x)) * pow(1. - position.x, .7);
            vAlong = position.x; vSide = position.y; vTint = tint;
            vFade = smoothstep(0., .18, age) * (1. - smoothstep(.95, 1.65, age)) * step(.001, look.y) * clearOf(d);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(d * ${f(R - 0.08)} + vec3(${f(centre.x)}, ${f(centre.y)}, ${f(centre.z)}) + over * position.y * look.z * body, 1.); }`,
        fragmentShader: `uniform float show, home; varying float vAlong, vSide, vFade; varying vec3 vTint;
          void main(){ float core = exp(-vSide * vSide * 9.), halo = exp(-vSide * vSide * 2.6) * .22 * (1. - vSide * vSide), tail = pow(1. - vAlong, 1.3), nose = exp(-vAlong * 16.);
            gl_FragColor = vec4(mix(vTint, vec3(1.), .25 + .75 * nose) * (core + halo) * (tail + 1.6 * nose), vFade * show * home); }`,
      }),
    ),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    axis = new THREE.Vector3(),
    root = new THREE.Vector3(),
    c = new THREE.Color();
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  let next = 0,
    busy = 0;
  return {
    mesh,
    /** One falls, away from where its shower comes from; or from anywhere. */
    fall(source: THREE.Vector3 | null, swift: number) {
      if (source) root.copy(source);
      else root.set(Math.random() - 0.5, 0.5 + Math.random(), Math.random() - 0.5).normalize();
      // Somewhere on the dome, not too close to the source: there it would only be a point.
      for (let tries = 0; tries < 30; tries++) {
        a.set(
          Math.random() * 2 - 1,
          0.22 + Math.random() * 0.78,
          Math.random() * 2 - 1,
        ).normalize();
        const off = a.angleTo(root);
        if (off > 0.16 && off < 1.5) break;
      }
      const off = a.angleTo(root),
        grand = Math.random() < 0.1;
      axis.crossVectors(root, a).normalize();
      const run = (0.34 + 0.5 * Math.random()) * (0.35 + 0.65 * Math.sin(off)) * (grand ? 1.7 : 1);
      b.copy(a).applyAxisAngle(axis, run);
      from.setXYZ(next, a.x, a.y, a.z);
      to.setXYZ(next, b.x, b.y, b.z);
      const time = ((0.8 + 0.6 * Math.random()) * (grand ? 1.7 : 1)) / swift;
      look.setXYZ(next, now.value, time, grand ? 0.075 : 0.024 + 0.026 * Math.random() ** 2);
      c.setHex(grand ? 0x9dffd8 : [0xcfe0ff, 0xfff0d0, 0xffd9a0, 0xbfd4ff][next % 4]);
      tint.setXYZ(next, c.r, c.g, c.b);
      for (const one of [from, to, look, tint]) one.needsUpdate = true;
      next = (next + 1) % MANY;
      busy = now.value + 4;
    },
    run(dt: number) {
      now.value += dt;
      mesh.visible = now.value < busy;
    },
    clear() {
      busy = 0;
      mesh.visible = false;
    },
  };
}
