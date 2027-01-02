// What the café on the front page is made of: smooth painted kalsiboard and plaster, concrete, wood
// and metal, each a little uneven in tone as if laid on by hand, and a little worn near the ground.
import * as THREE from 'three';
import { plainSurface } from '@/lib/toon';
import { bodyKey, giveBody, real, type Body, type Reliefs } from './pbr';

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

/** What stands on a roof gets no light from the lamps under it. Metres in the scene. */
export const underRoof = /* glsl */ `
  float underRoof(vec3 p) {
    return (1.0 - smoothstep(3.75, 3.9, p.y)) * (1.0 - smoothstep(2.68, 2.78, p.y) * step(p.z, 0.62) * step(-3.1, p.x));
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
  /** Moss on what lies open to the sky and in damp corners. */
  moss?: number;
  /** One of the small things on and around the house. */
  small?: boolean;
  /** A floor: its edge under the long wall on the right is painted like that wall. */
  floor?: boolean;
};
function byHand(
  m: THREE.MeshStandardMaterial,
  body: Body,
  reliefs: Reliefs,
  { uneven, worn, boards, planks, floor, aged, moss = 0, small }: Finish,
) {
  plainSurface(m);
  // Paint comes off walls sooner than stain comes off wood.
  const bare = planks ? '0.79' : '0.7';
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
      .replace('#include <common>', '#include <common>\n' + noise + underRoof)
      // A lamp does not shine through to the far side: the toon steps alone would let it.
      .replace(
        '#include <lights_fragment_begin>',
        THREE.ShaderChunk.lights_fragment_begin.replace(
          'getPointLightInfo( pointLight, geometryPosition, directLight );',
          `getPointLightInfo( pointLight, geometryPosition, directLight );
          directLight.color *= smoothstep(-0.25, 0.1, dot(geometryNormal, directLight.direction))${small ? ' * underRoof(vSpot)' : ''};`,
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
            ? `// Washes of colour, rain that ran down, paint that came off, hairline cracks, and the pen.
        float side = lies.x * vSpot.z - lies.z * vSpot.x;
        float wash = hand(vSpot * 1.5 + 21.0) * 0.65 + hand(vSpot * 5.0 + 9.0) * 0.35;
        diffuseColor.rgb *= mix(vec3(0.9, 0.885, 0.85), vec3(1.0), smoothstep(0.34, 0.47, wash));
        diffuseColor.rgb *= mix(vec3(0.95, 0.965, 0.95), vec3(1.0), smoothstep(0.52, 0.56, hand(vSpot * 0.9 + 77.0)));
        float run = smoothstep(0.56, 0.84, hand(vec3(side * 7.0, vSpot.y * 0.4, 2.0))) * smoothstep(0.3, 0.65, hand(vec3(side * 1.1, vSpot.y * 0.6, 9.0)));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.775, 0.7), run * upright);
        float peel = hand(vSpot * 2.1 + 60.0) * 0.68 + hand(vSpot * 9.0) * 0.32 + 0.1 * low;
        float off = smoothstep(${bare}, ${bare} + 0.012, peel) * upright, rim = off * (1.0 - smoothstep(${bare} + 0.012, ${bare} + 0.03, peel));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.455, 0.385) * (0.85 + 0.3 * hand(vSpot * 20.0)), off * 0.75);
        diffuseColor.rgb *= 1.0 - 0.6 * rim;
        float vein = hand(vSpot * vec3(2.6, 1.9, 2.6) + 40.0) * 0.72 + hand(vSpot * 11.0) * 0.28;
        float crack = (1.0 - smoothstep(0.0, 1.1 * fwidth(vein) + 0.0006, abs(vein - 0.5))) * smoothstep(0.64, 0.72, hand(vSpot * 0.9 + 60.0));
        diffuseColor.rgb *= 1.0 - 0.45 * crack;
        // Short strokes, two or three together, as one draws the grain of a wall.
        vec2 sheet = mix(vSpot.xz, vec2(side, vSpot.y), upright) * vec2(3.0, 4.2), cell = floor(sheet), in_ = fract(sheet) - 0.5;
        float pick = handHash(vec3(cell, 4.0)), line = abs(fract(in_.y * 5.0 + in_.x * 0.35) - 0.5) / 5.0 / 4.2;
        float stroke = step(pick, 0.13) * step(abs(in_.x + (pick - 0.06) * 2.0), 0.1 + pick) * step(abs(in_.y), 0.2);
        diffuseColor.rgb *= 1.0 - 0.5 * stroke * (1.0 - smoothstep(0.002, 0.002 + fwidth(sheet.y) / 4.2, line));`
            : ''
        }
        ${
          moss
            ? `float damp = hand(vSpot * 1.3 + 31.0) * 0.55 + hand(vSpot * 6.0 + 3.0) * 0.3 + hand(vSpot * 19.0) * 0.15;
        float grows = smoothstep(0.6, 0.64, damp + ${moss.toFixed(2)} * 0.12 - 0.3 * upright * (1.0 - low));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.1, 0.17, 0.045), vec3(0.3, 0.38, 0.09), hand(vSpot * 13.0)), grows * 0.8);`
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
        float board = (face.x > face.z ? vSpot.z : vSpot.x) / 0.17;
        float one = floor(board), edge = abs(fract(board) - 0.5);
        float grain = hand(vec3(board * 9.0, vSpot.y * 0.9 + one * 7.0, one)) * 0.6 + hand(vec3(board * 26.0, vSpot.y * 2.0, one * 3.0)) * 0.4;
        diffuseColor.rgb *= 0.9 + 0.2 * handHash(vec3(one, 3.0, 5.0)) + (grain - 0.5) * 0.2;
        diffuseColor.rgb *= 1.0 - 0.45 * upright * smoothstep(0.455, 0.49, edge);`
            : ''
        }`,
      );
    giveBody(shader, body, reliefs, !!moss);
  };
  m.customProgramCacheKey = () =>
    `by-hand-${uneven}-${worn}-${boards ? 1 : 0}${planks ? 1 : 0}${floor ? 1 : 0}${aged ? 1 : 0}${moss}${small ? 'small' : ''}-${bodyKey(body)}`;
  return m;
}

/** What a thing is made of, by the name of its material. */
const BODIES: [RegExp, Body][] = [
  [/^Cat sirap/, { rough: 0.78, relief: 'kayu', grain: 1 }],
  [/^Cat kayu/, { rough: 0.56, relief: 'kayu', grain: 1 }],
  [/^Cat batu|^Trotoar/, { rough: 0.84, relief: 'beton' }],
  [/^Cat karpet/, { rough: 0.96, relief: 'kain' }],
  // Enamel, glazed cups, painted boxes.
  [/^Cat\b/, { rough: 0.42 }],
  [/Bark_baked_Cube\.?013/, { rough: 0.6, relief: 'kayu', grain: 0.45, turned: true }],
  [/Bark/, { rough: 0.88, relief: 'kulit', grain: 0.45, turned: true }],
  [/timber/i, { rough: 0.42, relief: 'kayu', grain: 0.8, boards: 0.2 }],
  [/plywood/i, { rough: 0.55, relief: 'kayu', grain: 0.6 }],
  [/plaster|concrete_baked_Cube/i, { rough: 0.86, relief: 'plester' }],
  [/concrete|terracotta|^Material\.0/i, { rough: 0.82, relief: 'beton' }],
  [/Charcoal_Steel/, { rough: 0.4, metal: 0.45 }],
  [/Aluminium/, { rough: 0.28, metal: 0.95 }],
  [/Mirror_Silver/, { rough: 0.06, metal: 1 }],
  [/Cream_Metal/, { rough: 0.38 }],
  [/Bulb|Sign_Face/, { rough: 0.25 }],
  [/^Daun Pasui/, { rough: 0.62 }],
  [/^Daun/, { rough: 0.6 }],
];
const bodyOf = (name: string): Body => BODIES.find(([k]) => k.test(name))?.[1] ?? { rough: 0.65 };

/** Call after toonify and retextureCafe. */
export function finish(model: THREE.Object3D, reliefs: Reliefs) {
  const made = new Map<THREE.Material, THREE.Material>();
  const convert = (one: THREE.Material) => {
    const toon = one as THREE.MeshToonMaterial;
    if (!toon.isMeshToonMaterial) return one;
    const before = made.get(one);
    if (before) return before;
    const body = bodyOf(toon.name),
      m = real(toon, body),
      look = (finish: Finish) => byHand(m, body, reliefs, finish);
    made.set(one, m);
    if (/Artwork/.test(m.name)) return m;
    if (/plaster|concrete_baked_Cube/i.test(m.name) || m.name === 'Material.001') {
      // Every wall is the same white.
      m.map = null;
      m.color.set('#fdfcf8');
      look({
        uneven: 0.45,
        worn: 0.8,
        aged: true,
        // Nobody sits on moss: the benches are kept clean.
        moss: /kursi|Cube\.?0(04|06|14)\b/.test(m.name) ? 0 : 0.3,
        boards: /Area bar/.test(m.name),
      });
    } else if (/Bark_baked_Cube\.?013/.test(m.name)) {
      m.map = null;
      m.color.set('#7d5a43');
      look({ uneven: 0.8, worn: 0, planks: true, aged: true, moss: 0.1 });
    } else if (/concrete/i.test(m.name)) {
      m.map = null;
      const floor = /floor/.test(m.name),
        pavement = /^Trotoar/.test(m.name);
      m.color.set(floor ? '#8f8b81' : pavement ? '#a39e92' : '#cfcbc1');
      look({
        uneven: 1.3,
        worn: floor ? 0.1 : 0.5,
        floor,
        aged: true,
        moss: floor ? 0.05 : /^Trotoar|kursi/.test(m.name) ? 0 : 0.6,
      });
    } else if (/^Cat\b/.test(m.name))
      look({ uneven: 1.2, worn: 0.3, small: true, moss: /sirap/.test(m.name) ? 0.7 : 0 });
    else {
      // No two tables are of the same wood.
      if (m.map) m.color.multiplyScalar(0.9 + ((made.size * 7) % 10) * 0.018);
      look({ uneven: m.map ? 1.2 : 0.7, worn: 0.25 });
    }
    return m;
  };
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(convert)
      : convert(mesh.material);
  });
}
