// Physically based surfaces for the café of the front page: every material gets its roughness, its
// metal and a relief of its own (see scripts/situs/pbr.mjs). Colours stay those of finish.ts.
import * as THREE from 'three';

export type Relief = 'plester' | 'beton' | 'kayu' | 'kulit' | 'kain';
/** Metres one tile covers, how deep it is, how dark its hollows are. */
const TILES: Record<Relief, { wide: number; deep: number; hollow: number }> = {
  plester: { wide: 1.3, deep: 0.55, hollow: 0.3 },
  beton: { wide: 1.0, deep: 0.6, hollow: 0.4 },
  kayu: { wide: 0.55, deep: 0.6, hollow: 0.4 },
  kulit: { wide: 0.7, deep: 1.1, hollow: 0.55 },
  kain: { wide: 0.3, deep: 0.8, hollow: 0.4 },
};
export type Reliefs = Record<Relief, THREE.Texture>;
export async function loadReliefs(): Promise<Reliefs> {
  const loader = new THREE.TextureLoader();
  return Object.fromEntries(
    await Promise.all(
      Object.keys(TILES).map(async (name) => {
        const one = await loader.loadAsync(`/situs/pbr/${name}.webp?v=1`);
        one.wrapS = one.wrapT = THREE.RepeatWrapping;
        one.flipY = false;
        one.anisotropy = 8;
        return [name, one];
      }),
    ),
  ) as Reliefs;
}

export type Body = {
  rough: number;
  metal?: number;
  relief?: Relief;
  /**
   * Metres to one unit of the mesh's own uv, whose first axis follows the grain (`turned`: the
   * second). Without it the relief is laid on from three sides.
   */
  grain?: number;
  turned?: boolean;
  /** Boards this wide, in metres across the grain, with a groove between them. */
  boards?: number;
};

export const bodyKey = (b: Body) =>
  `${b.relief ?? ''}-${b.grain ?? 0}-${b.turned ? 1 : 0}-${b.boards ?? 0}-${b.rough}`;

/** To be called from `onBeforeCompile` after the colour is there. Needs vSpot, lies and hand(). */
export function giveBody(
  shader: THREE.WebGLProgramParametersWithUniforms,
  body: Body,
  reliefs: Reliefs,
  moss: boolean,
) {
  const { relief, grain, turned, boards } = body,
    tile = relief && TILES[relief];
  if (tile) shader.uniforms.relief = { value: reliefs[relief] };
  if (grain)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying highp vec2 vGrain;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvGrain = uv${turned ? '.yx' : ''} * ${grain.toFixed(3)};`,
      );
  const look = !tile
    ? ''
    : grain
      ? /* glsl */ `
        vec3 cut = texture2D(relief, vGrain / ${tile.wide.toFixed(3)}).rgb;
        highp vec3 ax = dFdx(vSpot), ay = dFdy(vSpot);
        highp vec2 gx = dFdx(vGrain), gy = dFdy(vGrain);
        highp float turn = gx.x * gy.y - gx.y * gy.x;
        tall = cut.b;
        vec2 steep = (cut.rg - 0.5) * 2.0;
        ${
          boards
            ? `float seam = fract(vGrain.y / ${boards.toFixed(3)}), wide = ${boards.toFixed(3)};
        float from = min(seam, 1.0 - seam) * wide, groove = 1.0 - smoothstep(0.002, 0.009, from);
        groove *= 1.0 - smoothstep(0.004, 0.02, length(fwidth(vGrain)));
        steep.y += groove * (seam < 0.5 ? 1.6 : -1.6);
        tall *= 1.0 - groove;`
            : ''
        }
        if (abs(turn) > 1e-12) {
          vec3 t = normalize(ax * gy.y - ay * gx.y) * sign(turn), b = normalize(ay * gx.x - ax * gy.x) * sign(turn);
          push = t * steep.x + b * steep.y;
        }`
      : /* glsl */ `
        vec3 share = pow(abs(lies), vec3(5.0));
        share /= share.x + share.y + share.z;
        highp vec3 q = vSpot / ${tile.wide.toFixed(3)};
        vec3 cx = texture2D(relief, q.zy).rgb, cy = texture2D(relief, q.xz).rgb, cz = texture2D(relief, q.xy).rgb;
        tall = dot(share, vec3(cx.b, cy.b, cz.b));
        cx.rg -= 0.5; cy.rg -= 0.5; cz.rg -= 0.5;
        push = 2.0 * (share.x * vec3(0.0, cx.g, cx.r) + share.y * vec3(cy.r, 0.0, cy.g) + share.z * vec3(cz.rg, 0.0));`;
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>${tile ? '\nuniform sampler2D relief;' : ''}${grain ? '\nvarying highp vec2 vGrain;' : ''}`,
    )
    .replace(
      // Right after the colour: what lies deeper is a little darker and duller.
      '#include <alphamap_fragment>',
      `#include <alphamap_fragment>
      vec3 push = vec3(0.0);
      float tall = 0.6, soft = 0.0;
      {${look}
      }
      ${moss ? 'soft = grows;' : ''}
      ${tile ? `diffuseColor.rgb *= mix(${(1 - tile.hollow * 0.55).toFixed(3)}, 1.05, smoothstep(0.0, 0.75, tall));` : ''}`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `float roughnessFactor = clamp(mix(${body.rough.toFixed(3)} + (0.5 - tall) * 0.3 + (hand(vSpot * 2.7 + 71.0) - 0.5) * 0.22, 1.0, soft), 0.05, 1.0);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      ${tile ? `normal = normalize(normal - mat3(viewMatrix) * push * ${tile.deep.toFixed(3)} * (1.0 - 0.5 * soft));` : ''}`,
    )
    .replace(
      '#include <aomap_fragment>',
      tile
        ? `float open = mix(${(1 - tile.hollow).toFixed(3)}, 1.0, smoothstep(0.0, 0.6, tall));
      reflectedLight.indirectDiffuse *= open;
      reflectedLight.indirectSpecular *= open;`
        : '#include <aomap_fragment>',
    );
}

/** The same surface, lit as it is in the world. */
export function real(from: THREE.MeshToonMaterial, body: Body) {
  return new THREE.MeshStandardMaterial({
    name: from.name,
    color: from.color,
    map: from.map,
    emissive: from.emissive,
    emissiveMap: from.emissiveMap,
    emissiveIntensity: from.emissiveIntensity,
    alphaMap: from.alphaMap,
    alphaTest: from.alphaTest,
    transparent: from.transparent,
    opacity: from.opacity,
    side: from.side,
    vertexColors: from.vertexColors,
    depthWrite: from.depthWrite,
    roughness: body.rough,
    metalness: body.metal ?? 0,
  });
}
