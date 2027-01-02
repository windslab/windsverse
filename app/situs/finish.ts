// What the café on the front page is made of: smooth painted kalsiboard and plaster, concrete, wood
// and metal, each a little uneven in tone as if laid on by hand, and a little worn near the ground.
import * as THREE from 'three';
import { plainSurface } from '@/lib/toon';

const noise = /* glsl */ `
  varying highp vec3 vSpot;
  varying vec3 vWay;
  float handHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float hand(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(handHash(i), handHash(i + vec3(1, 0, 0)), f.x), mix(handHash(i + vec3(0, 1, 0)), handHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(handHash(i + vec3(0, 0, 1)), handHash(i + vec3(1, 0, 1)), f.x), mix(handHash(i + vec3(0, 1, 1)), handHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

type Finish = {
  /** How much the tone wanders. */
  uneven: number;
  /** How much dust and damp there is near the ground. */
  worn: number;
  /** The joints of boards 1.2 m wide, filled and painted over. */
  boards?: boolean;
  /** Upright planks of wood. */
  planks?: boolean;
  /** Rain, patches and hairline cracks. */
  aged?: boolean;
  /** A floor: its edge under the long wall on the right is painted like that wall. */
  floor?: boolean;
};
function byHand(m: THREE.MeshToonMaterial, { uneven, worn, boards, planks, floor, aged }: Finish) {
  plainSurface(m);
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying highp vec3 vSpot;\nvarying vec3 vWay;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
        vWay = mat3(modelMatrix) * normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + noise)
      // A lamp does not shine through to the far side: the toon steps alone would let it.
      .replace(
        '#include <lights_fragment_begin>',
        THREE.ShaderChunk.lights_fragment_begin.replace(
          'getPointLightInfo( pointLight, geometryPosition, directLight );',
          `getPointLightInfo( pointLight, geometryPosition, directLight );
          directLight.color *= smoothstep(-0.25, 0.1, dot(geometryNormal, directLight.direction));`,
        ),
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float broad = hand(vSpot * 0.8) * 0.6 + hand(vSpot * 2.3 + 5.0) * 0.4 - 0.5;
        float fine = hand(vSpot * vec3(9.0, 6.0, 9.0) + 11.0) - 0.5;
        diffuseColor.rgb *= 1.0 + (broad * 0.16 + fine * 0.045) * ${uneven.toFixed(2)};
        vec3 lies = normalize(vWay + 1e-5);
        // Where hands and shoes pass, the rounded edges wear: pale on dark things, grey on white.
        float bright = dot(diffuseColor.rgb, vec3(0.333));
        float rubbed = smoothstep(0.05, 0.4, length(fwidth(lies))) * smoothstep(0.42, 0.7, hand(vSpot * 7.0 + 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, bright > 0.45 ? diffuseColor.rgb * 0.86 : diffuseColor.rgb * 1.35 + 0.02, rubbed * 0.7);        float upright = 1.0 - smoothstep(0.3, 0.8, abs(normalize(vWay + 1e-5).y));
        ${floor ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.965, 0.93), upright * smoothstep(4.0, 4.2, vSpot.z));' : ''}
        float low = smoothstep(0.75, 0.0, vSpot.y - hand(vSpot * 3.0) * 0.35);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.79, 0.71), low * upright * ${worn.toFixed(2)});
        ${
          aged
            ? `// Rain has run down here and there, a patch was painted over, a crack as thin as a hair.
        float side = lies.x * vSpot.z - lies.z * vSpot.x;
        float run = smoothstep(0.62, 0.86, hand(vec3(side * 6.0, vSpot.y * 0.35, 2.0))) * smoothstep(0.35, 0.7, hand(vec3(side * 1.1, vSpot.y * 0.6, 9.0)));
        float patched = smoothstep(0.6, 0.63, hand(vSpot * 1.15 + 21.0));
        float vein = hand(vSpot * vec3(2.6, 1.9, 2.6) + 40.0) * 0.72 + hand(vSpot * 11.0) * 0.28;
        float crack = (1.0 - smoothstep(0.0, 1.1 * fwidth(vein) + 0.0006, abs(vein - 0.5))) * smoothstep(0.7, 0.8, hand(vSpot * 0.9 + 60.0));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.93, 0.925, 0.895), run * upright);
        diffuseColor.rgb *= 1.0 - 0.028 * patched;
        diffuseColor.rgb *= 1.0 - 0.16 * crack;`
            : ''
        }
        ${
          boards
            ? `vec3 way = abs(normalize(vWay + 1e-5));
        float along = way.x > way.z ? vSpot.z : vSpot.x;
        float joint = abs(fract(along / 1.22 + 0.5) - 0.5) * 1.22;
        diffuseColor.rgb *= 1.0 - 0.07 * upright * smoothstep(0.012, 0.004, joint);`
            : ''
        }
        ${
          planks
            ? `vec3 face = abs(normalize(vWay + 1e-5));
        float run = (face.x > face.z ? vSpot.z : vSpot.x) / 0.17;
        float one = floor(run), edge = abs(fract(run) - 0.5);
        float grain = hand(vec3(run * 9.0, vSpot.y * 0.9 + one * 7.0, one)) * 0.6 + hand(vec3(run * 26.0, vSpot.y * 2.0, one * 3.0)) * 0.4;
        diffuseColor.rgb *= 0.9 + 0.2 * handHash(vec3(one, 3.0, 5.0)) + (grain - 0.5) * 0.2;
        diffuseColor.rgb *= 1.0 - 0.45 * upright * smoothstep(0.455, 0.49, edge);`
            : ''
        }`,
      );
  };
  m.customProgramCacheKey = () =>
    `by-hand-${uneven}-${worn}-${boards ? 1 : 0}${planks ? 1 : 0}${floor ? 1 : 0}${aged ? 1 : 0}`;
  return m;
}

/** Call after toonify and retextureCafe. */
export function finish(model: THREE.Object3D) {
  const done = new Set<THREE.Material>();
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const one of [mesh.material].flat()) {
      const m = one as THREE.MeshToonMaterial;
      if (!m.isMeshToonMaterial || done.has(m) || /Artwork/.test(m.name)) continue;
      done.add(m);
      if (/plaster|concrete_baked_Cube/i.test(m.name) || m.name === 'Material.001') {
        // Every wall is the same white.
        m.map = null;
        m.color.set('#fdfcf8');
        byHand(m, { uneven: 0.45, worn: 0.5, aged: true, boards: /Area bar/.test(m.name) });
      } else if (/Bark_baked_Cube\.?013/.test(m.name)) {
        m.map = null;
        m.color.set('#7d5a43');
        byHand(m, { uneven: 0.8, worn: 0, planks: true });
      } else if (/concrete/i.test(m.name)) {
        m.map = null;
        const floor = /floor/.test(m.name);
        m.color.set(floor ? '#8f8b81' : '#cfcbc1');
        byHand(m, { uneven: 1.3, worn: floor ? 0.1 : 0.5, floor, aged: true });
      } else {
        // No two tables are of the same wood.
        if (m.map) m.color.multiplyScalar(0.9 + ((done.size * 7) % 10) * 0.018);
        byHand(m, { uneven: m.map ? 1.2 : 0.7, worn: 0.25 });
      }
    }
  });
}
