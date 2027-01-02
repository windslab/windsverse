// The fish pond in the courtyard: small carp that go their own rounds, and rings on the water.
import * as THREE from 'three';
import { plainSurface } from '@/lib/toon';

/** Body, tail and fins of one carp, a metre long, nose towards +x. `aTail`: 0 at the nose, 1 behind. */
function carp(skin: THREE.Color, patch: THREE.Color, seed: number) {
  const at: number[] = [],
    colour: number[] = [],
    index: number[] = [],
    rows = 12,
    around = 8,
    thick = (t: number) => 0.125 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.09)), 0.75);
  const put = (x: number, y: number, z: number, c: THREE.Color) => {
    at.push(x, y, z);
    colour.push(c.r, c.g, c.b);
    return at.length / 3 - 1;
  };
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    for (let k = 0; k < around; k++) {
      const a = (k / around) * Math.PI * 2,
        spotted = Math.sin(t * 9 + seed * 2.1 + Math.cos(a) * 1.4) + Math.sin(t * 4 - seed) > 0.35;
      put(
        0.5 - t * 0.8,
        Math.sin(a) * thick(t) * 1.1,
        Math.cos(a) * thick(t) * 0.85,
        spotted && Math.sin(a) > -0.4 ? patch : skin,
      );
      if (r) {
        const b = (r - 1) * around,
          n = (k + 1) % around;
        index.push(b + k, b + n, b + around + n, b + k, b + around + n, b + around + k);
      }
    }
  }
  const fin = (points: [number, number, number][]) => {
    const ids = points.map(([x, y, z]) => put(x, y, z, skin));
    for (let i = 1; i < ids.length - 1; i++) index.push(ids[0], ids[i], ids[i + 1]);
  };
  // The tail lies a little flat, so that one sees it from above.
  fin([[-0.27, 0, 0], [-0.52, 0.05, 0.13], [-0.44, 0.02, 0], [-0.52, -0.01, -0.13]]); // prettier-ignore
  fin([[0.2, -0.02, 0.08], [0.02, -0.03, 0.22], [0.08, -0.02, 0.08]]); // prettier-ignore
  fin([[0.2, -0.02, -0.08], [0.02, -0.03, -0.22], [0.08, -0.02, -0.08]]); // prettier-ignore
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/**
 * `box`: the water in the scene. Returns what moves it on; `t` in seconds, standing still at 0.
 */
export function pondLife(scene: THREE.Scene, water: THREE.Mesh) {
  const box = new THREE.Box3().setFromObject(water),
    mid = box.getCenter(new THREE.Vector3()),
    half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5),
    time = { value: 0 };

  const surface = new THREE.MeshPhysicalMaterial({
    color: 0x5fa8a6,
    roughness: 0.13,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    clearcoat: 1,
    emissive: '#3fb8a4',
    emissiveIntensity: 0,
  });
  surface.onBeforeCompile = (shader) => {
    shader.uniforms.pondTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying highp vec3 vSpot;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying highp vec3 vSpot;
        uniform highp float pondTime;
        float dropHash(float n) { return fract(sin(n * 91.7) * 437.58); }
        /** Thin rings that run out from where a fish came up, each drop three lines wide. */
        float rings(vec2 p) {
          float sum = 0.0;
          for (int i = 0; i < 4; i++) {
            float turn = pondTime / 4.6 + float(i) * 0.25, age = fract(turn), one = floor(turn) + float(i) * 17.0;
            vec2 from = (vec2(dropHash(one + 1.0), dropHash(one + 5.3)) - 0.5) * vec2(${(half.x * 1.7).toFixed(3)}, ${(half.z * 1.7).toFixed(3)});
            float d = length(p - from), far = age * 0.85;
            for (int k = 0; k < 3; k++) {
              float r = far - float(k) * 0.085;
              sum += step(0.0, r) * (1.0 - smoothstep(0.006, 0.006 + fwidth(d) + 0.004, abs(d - r))) * (1.0 - age) * (1.0 - float(k) * 0.28);
            }
          }
          return min(sum, 1.0);
        }
        /** The slow net of light between small waves. */
        float net(vec2 p) {
          p *= 7.0;
          for (int i = 0; i < 3; i++) p += 0.55 * sin(p.yx * 1.25 + vec2(pondTime * 0.55, -pondTime * 0.45) + float(i) * 2.1);
          return smoothstep(0.82, 0.98, 1.0 - abs(sin(p.x) * cos(p.y)));
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 here = vSpot.xz - vec2(${mid.x.toFixed(3)}, ${mid.z.toFixed(3)});
        float line = rings(here), shine = net(here) * 0.32;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.99, 0.97), max(line, shine));
        diffuseColor.a = min(1.0, diffuseColor.a + line * 0.55 + shine * 0.4);`,
      );
  };
  water.material = surface;

  const looks: [string, string][] = [
    ['#f4ece0', '#e2622e'],
    ['#ee7a34', '#f6ead8'],
    ['#f3ead9', '#2f3435'],
    ['#e9a83a', '#e9a83a'],
    ['#dd5227', '#dd5227'],
  ];
  const skins = looks.map(([a, b], i) => carp(new THREE.Color(a), new THREE.Color(b), i));
  const fish = Array.from({ length: 11 }, (_, i) => {
    const own = { value: i * 1.7 },
      skin = plainSurface(
        new THREE.MeshStandardMaterial({
          roughness: 0.32,
          vertexColors: true,
          side: THREE.DoubleSide,
        }),
      );
    skin.onBeforeCompile = (shader) => {
      shader.uniforms.wag = own;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float wag;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float back = 0.5 - position.x;
          transformed.z += sin(wag - back * 5.0) * 0.13 * back * back;`,
        );
    };
    skin.customProgramCacheKey = () => 'situs-fish';
    const mesh = new THREE.Mesh(skins[i % skins.length], skin),
      hash = (n: number) => (Math.abs(Math.sin((i + 1) * n)) * 97.3) % 1;
    mesh.scale.setScalar(0.17 + hash(3.1) * 0.1);
    mesh.receiveShadow = true;
    scene.add(mesh);
    const speed = (0.13 + hash(5.7) * 0.12) * (i % 3 ? 1 : -1),
      wide = 0.4 + hash(7.9) * 0.4,
      deep = 0.4 + hash(2.3) * 0.4,
      start = hash(9.1) * 50;
    /** Where it is after `t` seconds: a round that is never quite the same. */
    const place = (t: number, to: THREE.Vector3) => {
      const a = (t + start) * speed;
      return to.set(
        mid.x + half.x * (wide * Math.cos(a) + 0.12 * Math.sin(a * 2.7 + i)),
        box.min.y - 0.045 - hash(4.4) * 0.05,
        mid.z + half.z * (deep * Math.sin(a * 1.13 + i) + 0.12 * Math.cos(a * 2.3)),
      );
    };
    return { mesh, own, place, beat: 5 + hash(6.1) * 3 };
  });
  const next = new THREE.Vector3();
  return {
    surface,
    move(t: number) {
      time.value = t;
      for (const { mesh, own, place, beat } of fish) {
        place(t, mesh.position);
        place(t + 0.15, next).sub(mesh.position);
        mesh.rotation.y = Math.atan2(-next.z, next.x);
        own.value = t * beat;
      }
    },
  };
}
