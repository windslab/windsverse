import * as THREE from 'three';

// The Milky Way over Pangkep: a map of its light, measured by a survey of the whole sky with the stars taken
// out, and stars laid over it one by one, which stay sharp.

/** Many small stars, most of them along the band. */
export function strewn(coarse: boolean) {
  const many = coarse ? 9000 : 30000,
    place = new Float32Array(many * 3),
    look = new Float32Array(many * 3),
    R = Math.random,
    v = new THREE.Vector3();
  for (let i = 0; i < many; i++) {
    // The nearer ones all around, the farther ones only along the disc.
    const far = 0.05 * 60 ** R(),
      a = R() * Math.PI * 2,
      z = (R() < 0.5 ? -1 : 1) * -Math.log(1 - R() * 0.995) * (0.05 + 0.1 * R());
    v.set(Math.cos(a) * far, Math.sin(a) * far, z - 0.02)
      .normalize()
      .toArray(place, i * 3);
    look.set([R() ** 5, R(), R()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(place, 3));
  g.setAttribute('look', new THREE.BufferAttribute(look, 3));
  return g;
}
/** Finds the light that comes from a direction (as the galaxy counts) in such a picture. */
export const LOOKUP = `vec3 way(sampler2D map, vec3 g){ return texture2D(map, vec2(atan(g.y, g.x) / 6.2831853 + .5, .5 + .5 * sign(g.z) * pow(abs(g.z), .5882))).rgb; }
  // The faint glow all around is left out, and the band stands clear of it, as for eyes used to the dark.
  vec3 grade(vec3 c){ c = max(c - .1, 0.) / .9; float m = max(c.r, max(c.g, c.b)) + 1e-4, y = pow(m, 1.8) * 9.5; return c / m * y / (1. + y); }`;
