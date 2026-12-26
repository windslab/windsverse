import * as THREE from 'three';

// What hangs loosely on Luna has no bones: her hair and the hem of her shirt. They come after her, swing a
// little past, and settle. A spring for each works out how far; the graphics chip moves the points.

const HAIR = `
  // Firm at the crown, loose at the tips; the fringe hardly moves, it would go through her glasses.
  float loose = pow(clamp((1.6 - position.y) / .42, 0., 1.), 1.5) * mix(1., .3, smoothstep(.02, .14, position.z));
  transformed += uSway * loose + vec3(position.z, 0., -position.x) * uTwist * loose;`,
  HEM = `
  float loose = pow(clamp((1.0 - position.y) / .32, 0., 1.), 1.6) * (1. - smoothstep(.24, .3, abs(position.x)));
  transformed += uHem * loose + vec3(position.z, 0., -position.x) * uTwist * .25 * loose;`;

/** Cloth lies on the seat she sits on: over its edge, up onto its top or out in front of it. */
const SEAT = `
  if (uSeat.z > 0. && abs(transformed.x) < uSeat.z) {
    vec2 in_ = vec2(uSeat.y - transformed.z, uSeat.x - transformed.y);
    if (in_.x > 0. && in_.y > 0.) {
      if (in_.y < in_.x + .03) transformed.y = uSeat.x + .002 * fract(position.x * 91.);
      else transformed.z = uSeat.y + .002;
    }
  }`;

/** The waistband, which nobody sees, is drawn in: it would come through the shirt as she turns her hips. */
const WAIST = `#include <begin_vertex>
  transformed.xz *= 1. - .17 * smoothstep(.75, .84, position.y);`;

/** One thing on a spring: how fast it swings, and how soon it comes to rest. */
class Spring {
  at = new THREE.Vector3();
  by = new THREE.Vector3();
  constructor(
    readonly fast: number,
    readonly calm: number,
  ) {}
  step(push: THREE.Vector3, h: number) {
    const { at, by, fast, calm } = this;
    by.addScaledVector(at, -fast * fast * h)
      .multiplyScalar(Math.exp(-2 * calm * fast * h))
      .addScaledVector(push, h);
    at.addScaledVector(by, h);
  }
}
/** As far as it goes, without ever stopping dead. */
const within = (v: THREE.Vector3, most: number, to: THREE.Vector3) =>
  to.copy(v).multiplyScalar(1 / Math.hypot(1, v.length() / most));

/** `run` is told where her head and her hips are, in the world, and which way she faces. */
export function loosen(scene: THREE.Object3D) {
  const uniforms = {
    uSway: { value: new THREE.Vector3() },
    uHem: { value: new THREE.Vector3() },
    uTwist: { value: 0 },
    /** How high the top of a seat is, where its edge, and how far it reaches to either side. */
    uSeat: { value: new THREE.Vector3() },
  };
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const old = o.material as THREE.MeshStandardMaterial,
      hair = /^(Rambut|Jepit)$/.test(old.name),
      waist = old.name === 'Celana';
    if (!hair && !waist && !/^(Kaos|Rib|Saku)$/.test(old.name)) return;
    // Her own: the mannequin in the Member Room stands still.
    const m = old.clone(),
      key = old.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      old.onBeforeCompile.call(m, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      if (waist)
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', WAIST);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uSway, uHem, uSeat;\nuniform float uTwist;',
        )
        .replace(
          '#include <skinning_vertex>',
          `#include <skinning_vertex>\n{${hair ? HAIR : (/^(Kaos|Rib)$/.test(old.name) ? HEM : '') + SEAT}\n}`,
        );
    };
    m.customProgramCacheKey = () => key + ' loose ' + old.name;
    o.material = m;
  });
  const hair = new Spring(13, 0.24),
    hem = new Spring(17, 0.3),
    twist = new Spring(12, 0.26),
    was = [new THREE.Vector3(), new THREE.Vector3()],
    speeds = [new THREE.Vector3(), new THREE.Vector3()],
    push = new THREE.Vector3(),
    now = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  let spun = 0,
    fresh = true;
  return {
    /** She has been put somewhere else. */
    rest() {
      fresh = true;
      for (const one of [hair, hem, twist]) {
        one.at.set(0, 0, 0);
        one.by.set(0, 0, 0);
      }
    },
    /** What she sits on, as she sees it. */
    sits(on: { y: number; edge: number; half: number } | null, size: THREE.Vector3) {
      if (on) uniforms.uSeat.value.set(on.y / size.y, -on.edge / size.z, on.half / size.x);
      else uniforms.uSeat.value.set(0, 0, 0);
    },
    run(dt: number, head: THREE.Vector3, hips: THREE.Vector3, yaw: number, spin: number) {
      const h = Math.max(dt, 1e-3),
        parts = Math.ceil(Math.min(dt, 0.05) / 0.006);
      [head, hips].forEach((place, i) => {
        now.copy(place).sub(was[i]).divideScalar(h);
        was[i].copy(place);
        if (fresh) now.copy(speeds[i].set(0, 0, 0));
        push.copy(now).sub(speeds[i]).divideScalar(h);
        speeds[i].copy(now);
        // The other way than she is pushed, and a little behind in the wind of her walk.
        push.clampLength(0, 14).multiplyScalar(i ? -0.42 : -0.5);
        push.addScaledVector(now, i ? -0.55 : -0.75).applyAxisAngle(up, -yaw);
        // Hair and cloth hang by their weight: up and down they give less.
        push.y *= i ? 0.6 : 0.4;
        const one = i ? hem : hair;
        for (let k = 0; k < parts; k++) one.step(push, Math.min(dt, 0.05) / parts);
      });
      push.set(fresh ? 0 : clampTo((spun - spin) / h, 30) * 0.55 - spin * 2.2, 0, 0);
      spun = spin;
      for (let k = 0; k < parts; k++) twist.step(push, Math.min(dt, 0.05) / parts);
      fresh = false;
      within(hair.at, 0.024, uniforms.uSway.value);
      within(hem.at, 0.009, uniforms.uHem.value);
      uniforms.uTwist.value = twist.at.x / Math.hypot(1, twist.at.x / 0.22);
    },
  };
}
const clampTo = (v: number, most: number) => THREE.MathUtils.clamp(v, -most, most);
