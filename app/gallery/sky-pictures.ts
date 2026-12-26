import * as THREE from 'three';

// Pictures the projector throws on the round of the dome. A globe is reckoned for every point of light, so
// it stays sharp at any size.

/** A cloth that is laid over the dome: a square of which the shader bends every point. */
export const capShape = () => new THREE.PlaneGeometry(2, 2, 48, 48);

/** How much room each globe needs around itself: Saturn for its rings, the Sun for its glow. */
export const ROOM: Record<string, number> = { Titan: 1.12, Saturn: 2.32, Sun: 1.55, Venus: 1.06 };

/** The Sun, the Moon or a planet, lit by the Sun. `paint` gets a point from -1 to 1. */
export function bodyLook(id: string) {
  const room = (ROOM[id] ?? 1.02).toFixed(3),
    sun = id === 'Sun',
    saturn = id === 'Saturn';
  return {
    uniforms: {
      map: { value: null },
      ring: { value: null },
      dressed: { value: 0 },
      pole: { value: new THREE.Vector3(0, 1, 0) },
      face: { value: new THREE.Vector3(1, 0, 0) },
      side: { value: new THREE.Vector3(0, 0, 1) },
      sun: { value: new THREE.Vector3(0, 1, 0) },
    } as Record<string, THREE.IUniform>,
    fragment: `uniform sampler2D map, ring; uniform vec3 pole, face, side, sun;
      vec4 paint(vec2 p){
        vec2 q = p * ${room}; float r = length(q), edge = fwidth(r) * 1.2; vec4 c = vec4(0.);
        if (r < 1.) {
          float z = sqrt(1. - r * r); vec3 n = ex * q.x + ey * q.y - axis * z;
          vec3 l = vec3(dot(n, face), dot(n, pole), dot(n, side));
          // Where the picture closes around the globe, no seam may show.
          float a = atan(l.z, -l.x) / 6.2831853, b = fract(a); vec2 at = vec2(a, .5 + asin(clamp(l.y, -1., 1.)) / 3.14159265), other = vec2(b, at.y);
          c.rgb = texture2D(map, fwidth(a) > fwidth(b) + 1e-4 ? other : at).rgb;
          ${
            sun
              ? 'c.rgb = c.rgb * vec3(1.9, 1.5, 1.15) * (.55 + .6 * z);'
              : `float day = dot(n, normalize(sun)); c.rgb *= .008 + ${id === 'Moon' ? '1.35 * smoothstep(-.02, .22, day)' : '1.25 * smoothstep(-.06, .5, day) * (.6 + .4 * z)'};`
          }
          c.a = 1. - smoothstep(1. - edge, 1., r);
        }
        ${sun ? 'if (r >= 1. - edge) { float g = exp(-(r - 1.) * 7.) * (1. - smoothstep(1.2, 1.55, r)); c = mix(vec4(1., .66, .26, g * .75), c, c.a); }' : ''}
        ${id === 'Venus' ? 'if (r >= 1. - edge) { float g = 1. - smoothstep(1., 1.055, r); c = mix(vec4(1., .92, .7, g * .35), c, c.a); }' : ''}
        ${
          saturn
            ? `{ float down = dot(axis, pole); float t = -(q.x * dot(ex, pole) + q.y * dot(ey, pole)) / (abs(down) < .03 ? .03 : down);
          vec3 at = ex * q.x + ey * q.y + axis * t; float far = length(at);
          if (far > 1.24 && far < 2.27 && !(r < 1. && t > -sqrt(1. - r * r))) {
            vec4 h = texture2D(ring, vec2((far - 1.24) / 1.03, .5)); vec3 s = normalize(sun); float along = dot(at, s);
            float dim = along < 0. && length(at - s * along) < 1. ? .08 : 1.;
            float a = h.a * smoothstep(1.24, 1.27, far) * (1. - smoothstep(2.24, 2.27, far));
            c = vec4(mix(c.rgb * c.a, h.rgb * 1.1 * dim, a), max(c.a, a)); } }`
            : ''
        }
        return c; }`,
  };
}

/** A moon: some are no globes, and light from the side brings out the heights kept with the colours. */
export function moonLook(id: string, tint: number, shape: [number, number, number] = [1, 1, 1]) {
  const room = (ROOM[id] ?? 1.02).toFixed(3);
  return {
    uniforms: {
      map: { value: null },
      dressed: { value: 0 },
      tint: { value: new THREE.Color(tint) },
      shape: { value: new THREE.Vector3(...shape) },
      pole: { value: new THREE.Vector3(0, 1, 0) },
      face: { value: new THREE.Vector3(1, 0, 0) },
      side: { value: new THREE.Vector3(0, 0, 1) },
      sun: { value: new THREE.Vector3(0, 1, 0) },
    } as Record<string, THREE.IUniform>,
    fragment: `uniform sampler2D map; uniform float dressed; uniform vec3 pole, face, side, sun, tint, shape;
      vec3 own(vec3 n){ return vec3(dot(n, face), dot(n, pole), dot(n, side)); }
      vec4 paint(vec2 p){
        vec2 q = p * ${room}; vec4 c = vec4(0.);
        // The line of sight through a body with three different axes.
        vec3 o = own(ex * q.x + ey * q.y) / shape, t = own(axis) / shape; float a = dot(t, t), b = dot(o, t), k = b * b - a * (dot(o, o) - 1.), soft_ = max(fwidth(k) * 1.5, 1e-5);
        vec3 l = normalize(o + t * (-b - sqrt(max(k, 0.))) / a), n = normalize(l / shape), s = normalize(own(sun));
        float u = atan(l.z, -l.x) / 6.2831853, w = fract(u), flat_ = max(.12, sqrt(1. - l.y * l.y)); vec2 at = vec2(fwidth(u) > fwidth(w) + 1e-4 ? w : u, .5 + asin(clamp(l.y, -1., 1.)) / 3.14159265);
        vec3 skin = tint;
        if (dressed > .5) { vec4 m = texture2D(map, at); skin = m.rgb; const float E = .0011; vec2 d = vec2(texture2D(map, at + vec2(E, 0.)).a - texture2D(map, at - vec2(E, 0.)).a, texture2D(map, at + vec2(0., E * 2.)).a - texture2D(map, at - vec2(0., E * 2.)).a) / (2. * E * 6.2831853);
          vec3 up = normalize(vec3(0., 1., 0.) - l * l.y + 1e-5), along = cross(l, up); n = normalize(n - (along * d.x / flat_ + up * d.y) * .85 * smoothstep(.0, .3, flat_)); }
        float day = dot(n, s), limb = smoothstep(-.1, .12, dot(l, s)), z = -dot(l, normalize(own(axis)));
        ${
          id === 'Titan'
            ? 'c.rgb = skin * (.012 + 1.2 * smoothstep(-.18, .75, dot(l, s)) * (.55 + .45 * z));'
            : 'c.rgb = skin * (.006 + 1.5 * max(day, 0.) * limb);'
        }
        c.a = smoothstep(0., soft_, k);
        ${id === 'Titan' ? 'float r = length(q); if (r > .97) { float g = (1. - smoothstep(1., 1.1, r)) * smoothstep(-.3, .5, dot(normalize(own(ex * q.x + ey * q.y)), s)); c = mix(vec4(.5, .46, .9, g * .5), c, c.a); }' : ''}
        return c; }`,
  };
}
