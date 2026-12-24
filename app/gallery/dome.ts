import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A dome of clear glass in slender iron ribs, and above it the night: a deep blue sky with the band
// of the Milky Way, stars that twinkle, and the moon.

/** The base ring of the dome has this radius; it rises this far above it. */
export const DOME = { r: 3.15, rise: 2.35, drum: 0.16 };
const ROUND = (DOME.r ** 2 + DOME.rise ** 2) / (2 * DOME.rise);

/** A point on the glass: `t` runs from the ring (0) to the top (1). */
const on = (t: number, a: number, off = 0) => {
  const low = Math.asin(DOME.r / ROUND),
    tilt = low * (1 - t),
    r = ROUND + off;
  return new THREE.Vector3(
    Math.sin(tilt) * r * Math.cos(a),
    Math.cos(tilt) * r + DOME.drum + DOME.rise - ROUND,
    Math.sin(tilt) * r * Math.sin(a),
  );
};
const bowl = (off: number, across: number, up: number) => {
  const at: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      at.push(...on(j / up, (i / across) * Math.PI * 2, off).toArray());
      if (i && j) {
        const n = j * (across + 1) + i;
        index.push(n - across - 2, n - across - 1, n - 1, n - across - 1, n, n - 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
};

/** Stands with its ring on y = 0. `moon` is the direction the moon is seen in. */
export function dome(time: { value: number }, moon: THREE.Vector3, coarse: boolean) {
  const group = new THREE.Group(),
    iron = new THREE.MeshStandardMaterial({ color: 0x1c1e1d, roughness: 0.5, metalness: 0.45 }),
    ribs: THREE.BufferGeometry[] = [],
    COUNT = 12,
    CROWN = 0.9;
  for (let i = 0; i < COUNT; i++) {
    const a = ((i + 0.5) / COUNT) * Math.PI * 2;
    ribs.push(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => on((k / 8) * CROWN, a))),
        18,
        0.021,
        6,
      ),
    );
  }
  for (const [t, r] of [
    [0, 0.05],
    [0.34, 0.014],
    [0.66, 0.014],
    [CROWN, 0.032],
  ]) {
    const p = on(t, 0);
    ribs.push(new THREE.TorusGeometry(p.x, r, 8, 72).rotateX(Math.PI / 2).translate(0, p.y, 0));
  }
  const frame = new THREE.Mesh(mergeGeometries(ribs), iron);
  frame.castShadow = true;
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(DOME.r, DOME.r, DOME.drum, 72, 1, true).translate(
      0,
      DOME.drum / 2,
      0,
    ),
    new THREE.MeshStandardMaterial({ color: 0x1c1e1d, roughness: 0.6, side: THREE.BackSide }),
  );

  const face = new THREE.TextureLoader().load('/gallery/moon.webp?v=1');
  face.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    bowl(0.22, 48, 14).translate(0, -DOME.drum, 0),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time, face: { value: face }, moon: { value: moon.clone().normalize() } },
      vertexShader: `varying vec3 vWay;
        void main(){
          vWay = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `uniform float time; uniform sampler2D face; uniform vec3 moon; varying vec3 vWay;
        float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float knit(vec3 p){
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        /** Stars strewn over the sky, one in some of the cells. */
        vec3 stars(vec3 d, float many, float share, float big){
          vec3 p = d * many, i = floor(p), at = i + .5 + (vec3(hash(i + 1.7), hash(i + 5.3), hash(i + 9.1)) - .5) * .7;
          float pick = hash(i + 21.);
          if (pick > share) return vec3(0.);
          float bright = pow(hash(i + 33.), 3.) * .85 + .15,
            size = max(big * (.6 + bright * .7), length(fwidth(d)) * .62),
            off = length(cross(normalize(at), d)),
            twinkle = .78 + .22 * sin(time * (1.3 + pick * 31.) + pick * 400.);
          vec3 tone = mix(vec3(1., .82, .62), vec3(.72, .84, 1.), hash(i + 47.));
          return tone * bright * twinkle * smoothstep(size, size * .2, off);
        }
        void main(){
          vec3 d = normalize(vWay);
          float up = clamp(d.y, 0., 1.);
          vec3 c = mix(vec3(.020, .040, .094), vec3(.005, .010, .032), smoothstep(.2, .95, up));
          // The Milky Way: a clouded band with darker lanes in it.
          float band = exp(-pow(dot(d, normalize(vec3(.62, .28, .73))) * 3.6, 2.)),
            cloud = knit(d * 5.) * .5 + knit(d * 12.) * .3 + knit(d * 27.) * .2;
          c += band * (.25 + cloud) * vec3(.052, .06, .098) * smoothstep(.2, .7, cloud) * 1.9;
          float seen = .7 + band * .9;
          c += stars(d, 46., .34, .0021) * 1.5 * seen + stars(d.zxy, 90., .3, .0014) * .75 * seen + stars(d.yzx, 17., .13, .0026) * 2.2;
          // The moon, larger than life, in its own glow.
          vec3 side = normalize(cross(moon, vec3(0., 1., 0.))), high = cross(side, moon);
          vec2 q = vec2(dot(d, side), dot(d, high)) / .058;
          float off = length(q), front = step(0., dot(d, moon));
          c += front * (exp(-off * .62) * .17 + exp(-off * .17) * .045) * vec3(.62, .76, 1.);
          float disc = front * (1. - smoothstep(.965, 1.01, off));
          vec3 land = texture2D(face, q * .5 + .5).rgb;
          c = mix(c, pow(land, vec3(1.25)) * vec3(1.9, 1.84, 1.68) * (1. - .25 * off * off), disc);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  // Clear glass: only its edge and a faint sheen give it away.
  const glass = new THREE.Mesh(
    bowl(0.012, coarse ? 36 : 60, 12),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN, vE, vP;
        void main(){
          vec4 p = modelViewMatrix * vec4(position, 1.);
          vN = normalMatrix * normal; vE = -p.xyz; vP = position;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `varying vec3 vN, vE, vP;
        void main(){
          float flat_ = 1. - abs(dot(normalize(vN), normalize(vE)));
          float pane = fract((atan(vP.z, vP.x) / 6.28318 + .5) * 12. + .5);
          float sheen = smoothstep(.0, .5, pane) * smoothstep(1., .5, pane) * smoothstep(.55, .0, abs(pane - .35 - vP.y * .12));
          vec3 c = vec3(.5, .66, .9) * (pow(flat_, 4.) * .16 + sheen * .012);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  // Drawn after the leaves, so that only what is left of it in view has to be worked out.
  sky.renderOrder = 0.5;
  glass.renderOrder = 1;
  // The mirror in the floor does without the glass.
  glass.layers.set(1);
  group.add(sky, frame, drum, glass);
  return group;
}
