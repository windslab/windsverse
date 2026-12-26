// Nothing in the game is quite flat: every toon-shaded surface gets a fine grain, soft blotches
// and a slight unevenness that catches the light. One small seamless picture serves everything,
// laid on from three sides at a fixed size in the world, so nothing stretches and nothing needs
// a texture of its own. Added to three's toon shader itself; a material opts out with the define
// PLAIN_SURFACE (faces, skin, screens, printed things).
import * as THREE from 'three';

let picture: THREE.DataTexture | undefined;
/** Red: grain; green: blotches; blue and alpha: how the grain slopes along u and v. */
export function detailTexture() {
  if (picture) return picture;
  const size = 256,
    fine = new Float32Array(size * size),
    broad = new Float32Array(size * size);
  let s = 90210;
  const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;
  /** Smooth noise that repeats after `size` pixels, `cells` bumps across. */
  const add = (to: Float32Array, cells: number, amount: number) => {
    const grid = Float32Array.from({ length: cells * cells }, rand),
      ease = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells,
          gy = (y / size) * cells,
          x0 = Math.floor(gx),
          y0 = Math.floor(gy),
          x1 = (x0 + 1) % cells,
          y1 = (y0 + 1) % cells,
          u = ease(gx - x0),
          v = ease(gy - y0),
          a = grid[y0 * cells + x0] * (1 - u) + grid[y0 * cells + x1] * u,
          b = grid[y1 * cells + x0] * (1 - u) + grid[y1 * cells + x1] * u;
        to[y * size + x] += (a * (1 - v) + b * v - 0.5) * amount;
      }
  };
  for (const [cells, amount] of [
    [12, 0.35],
    [25, 0.4],
    [51, 0.45],
    [104, 0.4],
    [256, 0.3],
  ])
    add(fine, cells, amount);
  for (const [cells, amount] of [
    [3, 0.7],
    [6, 0.6],
    [13, 0.4],
    [27, 0.2],
  ])
    add(broad, cells, amount);
  const data = new Uint8Array(size * size * 4),
    at = (x: number, y: number) => fine[((y + size) % size) * size + ((x + size) % size)],
    byte = (v: number) => Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      data.set(
        [
          byte(at(x, y) * 1.3),
          byte(broad[y * size + x] * 1.5),
          byte((at(x + 1, y) - at(x - 1, y)) * 1.6),
          byte((at(x, y + 1) - at(x, y - 1)) * 1.6),
        ],
        (y * size + x) * 4,
      );
  picture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.magFilter = THREE.LinearFilter;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}

const toon = THREE.ShaderLib.toon;
if (!toon.uniforms.detailMap) {
  toon.uniforms.detailMap = { value: detailTexture() };
  toon.vertexShader = toon.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      #ifndef PLAIN_SURFACE
        varying highp vec3 vDetailAt;
        varying vec3 vDetailUp;
      #endif`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifndef PLAIN_SURFACE
        // In the thing's own space, at the size it has in the world: it moves along with it.
        vec3 detailScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        #ifdef USE_INSTANCING
          detailScale *= length(instanceMatrix[0].xyz);
        #endif
        vDetailAt = position * detailScale;
        vDetailUp = normal;
      #endif`,
    );
  toon.fragmentShader = toon.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform sampler2D detailMap;
      uniform mat3 normalMatrix;
      #ifndef PLAIN_SURFACE
        varying highp vec3 vDetailAt;
        varying vec3 vDetailUp;
      #endif`,
    )
    .replace(
      '#include <color_fragment>',
      `#ifndef PLAIN_SURFACE
        // Pieces that come without normals: the way the face itself lies.
        bool detailSmooth = dot(vDetailUp, vDetailUp) > 0.01;
        vec3 detailFace = detailSmooth
          ? vDetailUp
          : cross(dFdx(vDetailAt), dFdy(vDetailAt)) * 1e4;
        vec3 detailSide = abs(normalize(detailFace + vec3(1e-5)));
        detailSide *= detailSide * detailSide;
        detailSide /= detailSide.x + detailSide.y + detailSide.z;
        highp vec3 detailUv = vDetailAt * 0.62;
        vec4 detailX = texture2D(detailMap, detailUv.zy) - 0.5,
          detailY = texture2D(detailMap, detailUv.xz) - 0.5,
          detailZ = texture2D(detailMap, detailUv.xy) - 0.5;
        vec2 detailTone = detailX.rg * detailSide.x + detailY.rg * detailSide.y + detailZ.rg * detailSide.z;
        // Gentler on hard-edged pieces, and on dark ones, where it would show as blots.
        float detailAmount = (detailSmooth ? 1.0 : 0.28)
          * mix(0.35, 1.0, smoothstep(0.02, 0.2, dot(diffuseColor.rgb, vec3(0.333))));
        diffuseColor.rgb *= 1.0 + (detailTone.r * 0.2 + detailTone.g * 0.24) * detailAmount;
      #endif
      #include <color_fragment>`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      #ifndef PLAIN_SURFACE
        vec3 detailSlope = vec3(0.0, detailX.a, detailX.b) * detailSide.x
          + vec3(detailY.b, 0.0, detailY.a) * detailSide.y
          + vec3(detailZ.b, detailZ.a, 0.0) * detailSide.z;
        // Softer with distance, so it never glitters.
        normal = normalize(normal - normalize(normalMatrix * detailSlope + 1e-6)
          * length(detailSlope) * 0.75 * detailAmount / (1.0 + length(vViewPosition) * 0.09));
      #endif`,
    );
}
