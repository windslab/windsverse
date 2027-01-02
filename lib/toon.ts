// Soft toon look for the café world and Luna, and the harder drawn look of the gramophone.
//
// Shading: lit materials (MeshStandard/MeshPhysical) are swapped for MeshToonMaterial with a light
// ramp, keeping their colour, textures, vertex colours and emissive glow. The game's ramp turns
// gently from light to shade like gouache (`toonGradient()`); `toonGradient('hard')` is a flat
// two-step. Glass, water and other see-through materials keep their original material.
//
// `createSoftLook` is what the game renders through: the scene once into a render target with a
// depth texture, then soft contact shade where things meet (worked out from the depth at half
// size), a little glow round bright things, tone mapping and the scene's colour grade. No lines.
//
// `createToonOutline` draws dark-brown outlines instead: one full-screen pass darkens pixels where
// the depth has a step (silhouettes) or a fold (creases), and `addHull` gives closed shapes a
// back-facing copy pushed out by a fixed number of screen pixels.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import './surface-detail';

export const TOON_OUTLINE_COLOR = '#3b2a20';

const ramps: { soft?: THREE.DataTexture; hard?: THREE.DataTexture } = {};
/**
 * How bright a surface is from fully turned away (0) to facing the light (1): a gentle slope, or
 * two flat steps.
 */
export function toonGradient(kind: 'soft' | 'hard' = 'soft') {
  const known = ramps[kind];
  if (known) return known;
  const steps =
    kind === 'hard'
      ? new Uint8Array([92, 178])
      : Uint8Array.from({ length: 64 }, (_, i) => {
          const x = i / 63,
            turn = THREE.MathUtils.smoothstep(x, 0.2, 0.92);
          return Math.round(66 + 128 * (turn * 0.8 + x * 0.2));
        });
  const ramp = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = kind === 'hard' ? THREE.NearestFilter : THREE.LinearFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return (ramps[kind] = ramp);
}

/** Keeps a toon material free of the grain every surface gets (see surface-detail.ts). */
export function plainSurface<T extends THREE.Material>(material: T): T {
  const m = material as THREE.Material & { defines?: Record<string, unknown> };
  m.defines = { ...m.defines, PLAIN_SURFACE: '' };
  return material;
}

/**
 * Marks a material as water or ground in the outline pass (see `outlineShader`): water gets no
 * outline lines, and neither does the ground right next to it. Works on toon materials.
 */
export function markSurface(material: THREE.Material, kind: 'water' | 'ground') {
  const before = material.onBeforeCompile,
    key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      gl_FragColor.a = ${kind === 'water' ? '0.5' : '0.8'};`,
    );
  };
  material.customProgramCacheKey = () => key() + '-mark-' + kind;
}

type Lit = THREE.MeshStandardMaterial & Partial<THREE.MeshPhysicalMaterial>;

/**
 * Swaps lit materials under `root` for toon materials (shared materials stay shared).
 * Returns the new materials so the caller can dispose of them; old materials are left alone
 * because callers may still hold and dispose them.
 */
export function toonify(
  root: THREE.Object3D,
  keep?: (mesh: THREE.Mesh, material: THREE.Material) => boolean,
): THREE.MeshToonMaterial[] {
  const swapped = new Map<THREE.Material, THREE.MeshToonMaterial>();
  const convert = (mesh: THREE.Mesh, material: THREE.Material) => {
    const lit = material as Lit;
    if (!lit.isMeshStandardMaterial) return material;
    if ((lit.transmission ?? 0) > 0 || (lit.transparent && lit.opacity < 1)) return material;
    if (keep?.(mesh, material)) return material;
    let toon = swapped.get(material);
    if (!toon) {
      toon = new THREE.MeshToonMaterial({
        name: lit.name,
        color: lit.color,
        map: lit.map,
        gradientMap: toonGradient(),
        emissive: lit.emissive,
        emissiveMap: lit.emissiveMap,
        emissiveIntensity: lit.emissiveIntensity,
        normalMap: lit.normalMap,
        normalScale: lit.normalScale,
        aoMap: lit.aoMap,
        aoMapIntensity: lit.aoMapIntensity,
        lightMap: lit.lightMap,
        lightMapIntensity: lit.lightMapIntensity,
        alphaMap: lit.alphaMap,
        alphaTest: lit.alphaTest,
        transparent: lit.transparent,
        opacity: lit.opacity,
        side: lit.side,
        vertexColors: lit.vertexColors,
        depthWrite: lit.depthWrite,
        depthTest: lit.depthTest,
        visible: lit.visible,
        fog: lit.fog,
      });
      toon.userData = { ...lit.userData };
      swapped.set(material, toon);
    }
    return toon;
  };
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map((m) => convert(mesh, m))
      : convert(mesh, mesh.material);
  });
  return [...swapped.values()];
}

const outlineShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform vec2 texel;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform float thickness;
    uniform vec3 lineColor;
    uniform float strength;
    uniform vec3 gradeTint;
    uniform vec3 gradeLift;
    uniform float gradeSaturation;
    varying vec2 vUv;
    // Surfaces that should not get outlines mark themselves in the colour target's alpha:
    // water writes 0.5 and the ground 0.8 (see markSurface); solid objects write 1, the hull 0.
    float isMark(vec4 c, float mark) { return step(abs(c.a - mark), 0.08); }
    // 1 / view distance: linear in screen space on any plane.
    float inv(vec2 uv) {
      float d = texture2D(tDepth, uv).x;
      return 1.0 / max(-perspectiveDepthToViewZ(d, cameraNear, cameraFar), 1e-4);
    }
    void main() {
      vec4 base = texture2D(tColor, vUv);
      vec2 o = texel * thickness;
      float w = inv(vUv);
      float l = inv(vUv - vec2(o.x, 0.0)), r = inv(vUv + vec2(o.x, 0.0));
      float d = inv(vUv - vec2(0.0, o.y)), u = inv(vUv + vec2(0.0, o.y));
      // Negative where this pixel is the near side of a depth step (an object in front of
      // whatever is behind it), so the line sits on the object, never on the background.
      float lap = (l + r + d + u - 4.0 * w) / w;
      // Fade lines out toward the far plane so the ground's distant edge never draws a horizon line.
      float far = smoothstep(cameraFar * 0.3, cameraFar * 0.55, 1.0 / w);
      float edge = smoothstep(0.003, 0.009, -lap) * strength * (1.0 - far);
      // No lines on water, nor on the banks and ground right beside it: the river and the sea
      // are drawn flat, without hard black edges along their shores.
      vec2 reach = o * 2.5;
      float wetNeighbour = max(
        max(isMark(texture2D(tColor, vUv + vec2(reach.x, 0.0)), 0.5), isMark(texture2D(tColor, vUv - vec2(reach.x, 0.0)), 0.5)),
        max(isMark(texture2D(tColor, vUv + vec2(0.0, reach.y)), 0.5), isMark(texture2D(tColor, vUv - vec2(0.0, reach.y)), 0.5))
      );
      edge *= 1.0 - max(isMark(base, 0.5), isMark(base, 0.8) * wetNeighbour);
      gl_FragColor = vec4(base.rgb, 1.0);
      // The background is a flat clear colour that the normal renderer never tone-maps.
      if (texture2D(tDepth, vUv).x < 1.0) {
        #include <tonemapping_fragment>
        // Scene grade (neutral by default): saturation, tint, then lifted shadows.
        float luma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor.rgb = mix(vec3(luma), gl_FragColor.rgb, gradeSaturation) * gradeTint;
        gl_FragColor.rgb += gradeLift * (1.0 - gl_FragColor.rgb);
      }
      // Solid materials write alpha 1; only the character hull writes 0.
      gl_FragColor.rgb = mix(gl_FragColor.rgb, lineColor, max(edge, step(base.a, 0.05)));
      #include <colorspace_fragment>
    }`,
};

const hullShader = {
  vertexShader: /* glsl */ `
    uniform vec2 resolution;
    uniform float width;
    void main() {
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      // Push along the smoothed normal as seen on screen, by \`width\` drawing-buffer pixels.
      vec2 dir = (projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0)).xy * resolution;
      float len = length(dir);
      if (len > 1e-6) clip.xy += dir / len * width * 2.0 / resolution * clip.w;
      gl_Position = clip;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 lineColor;
    void main() {
      gl_FragColor = vec4(lineColor, 0.0);
    }`,
};

/** Hull geometry: positions only, welded so corner normals average and the shell has no gaps. */
function hullGeometry(source: THREE.BufferGeometry) {
  const positions = new THREE.BufferGeometry();
  positions.setAttribute('position', source.getAttribute('position'));
  if (source.index) positions.setIndex(source.index);
  const welded = mergeVertices(positions, 1e-4);
  welded.computeVertexNormals();
  return welded;
}

/** Renders `scene` with toon outlines. Call `render` instead of `renderer.render`. */
export function createToonOutline(
  renderer: THREE.WebGLRenderer,
  { color = TOON_OUTLINE_COLOR, strength = 1, samples = 4, hullWidth = 1.25 } = {},
) {
  const size = new THREE.Vector2();
  const depthTexture = new THREE.DepthTexture(1, 1);
  depthTexture.type = THREE.UnsignedIntType;
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthTexture,
    samples,
  });
  const lineColor = new THREE.Color(color);
  const material = new THREE.ShaderMaterial({
    ...outlineShader,
    uniforms: {
      tColor: { value: target.texture },
      tDepth: { value: depthTexture },
      texel: { value: new THREE.Vector2() },
      cameraNear: { value: 0.1 },
      cameraFar: { value: 100 },
      thickness: { value: 1 },
      // The line is mixed in after tone mapping, so it is given in the output's linear space.
      lineColor: { value: new THREE.Vector3(lineColor.r, lineColor.g, lineColor.b) },
      strength: { value: strength },
      gradeTint: { value: new THREE.Vector3(1, 1, 1) },
      gradeLift: { value: new THREE.Vector3(0, 0, 0) },
      gradeSaturation: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const hullMaterial = new THREE.ShaderMaterial({
    ...hullShader,
    uniforms: {
      resolution: { value: new THREE.Vector2(1, 1) },
      width: { value: 1 },
      lineColor: { value: material.uniforms.lineColor.value },
    },
    side: THREE.BackSide,
  });
  const hullGeometries = new Set<THREE.BufferGeometry>();
  return {
    /**
     * Outlines every mesh under `root` with a screen-space hull (for characters). Meshes are
     * assumed to stay put relative to their parent (only joints animate, as in Luna), so the
     * hulls of siblings merge into one draw call per joint.
     */
    addHull(root: THREE.Object3D) {
      const groups = new Map<THREE.Object3D, THREE.Mesh[]>();
      root.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh || !mesh.parent) return;
        const siblings = groups.get(mesh.parent) ?? [];
        siblings.push(mesh);
        groups.set(mesh.parent, siblings);
      });
      for (const [parent, meshes] of groups) {
        const parts = meshes.map((mesh) => {
          mesh.updateMatrix();
          return hullGeometry(mesh.geometry).applyMatrix4(mesh.matrix);
        });
        const geometry = parts.length > 1 ? mergeGeometries(parts) : parts[0];
        if (parts.length > 1) parts.forEach((part) => part.dispose());
        if (!geometry) continue;
        hullGeometries.add(geometry);
        const hull = new THREE.Mesh(geometry, hullMaterial);
        // Not named after its meshes, so name lookups (e.g. Luna's feet) never match it.
        hull.name = 'toon-hull';
        hull.castShadow = hull.receiveShadow = false;
        hull.raycast = () => {};
        parent.add(hull);
      }
    },
    /** Colour grade for scene pixels (not the sky): tint, lifted shadows and saturation. */
    setGrade(tint: THREE.Vector3, lift: THREE.Vector3, saturation: number) {
      material.uniforms.gradeTint.value.copy(tint);
      material.uniforms.gradeLift.value.copy(lift);
      material.uniforms.gradeSaturation.value = saturation;
    },
    render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
      const u = material.uniforms;
      u.texel.value.set(1 / size.x, 1 / size.y);
      u.cameraNear.value = camera.near;
      u.cameraFar.value = camera.far;
      // About 1.5 CSS pixels wide: thin, but readable on every screen density.
      u.thickness.value = Math.max(2, Math.round(renderer.getPixelRatio() * 1.5));
      hullMaterial.uniforms.resolution.value.copy(size);
      hullMaterial.uniforms.width.value = Math.max(1, renderer.getPixelRatio() * hullWidth);
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(previous);
      renderer.render(quadScene, quadCamera);
    },
    dispose() {
      target.dispose();
      depthTexture.dispose();
      material.dispose();
      quad.geometry.dispose();
      hullMaterial.dispose();
      hullGeometries.forEach((geometry) => geometry.dispose());
    },
  };
}

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;
/** Contact shade from depth: how much of the space just in front of a surface is taken. */
const shadeFragment = /* glsl */ `
  uniform highp sampler2D tDepth;
  uniform vec2 texel;
  uniform vec2 reach; // tan(half fov) across and up
  uniform float cameraNear;
  uniform float cameraFar;
  varying vec2 vUv;
  float distanceAt(vec2 uv) {
    highp float d = texture2D(tDepth, uv).x;
    return (cameraNear * cameraFar) / (cameraFar - (cameraFar - cameraNear) * d);
  }
  vec3 placeAt(vec2 uv) {
    return vec3((uv * 2.0 - 1.0) * reach, -1.0) * distanceAt(uv);
  }
  void main() {
    vec3 p = placeAt(vUv);
    float away = -p.z;
    if (away > cameraFar * 0.45) { gl_FragColor = vec4(1.0, 1.0 / away, 0.0, 1.0); return; }
    // The surface's own slant, from whichever neighbour lies on the same surface.
    vec3 l = p - placeAt(vUv - vec2(texel.x, 0.0)), r = placeAt(vUv + vec2(texel.x, 0.0)) - p,
      d = p - placeAt(vUv - vec2(0.0, texel.y)), u = placeAt(vUv + vec2(0.0, texel.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
    float radius = clamp(away * 0.055, 0.07, 1.8);
    vec2 span = radius / (away * reach * 2.0);
    float turn = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2832;
    float sum = 0.0;
    for (int i = 0; i < TAPS; i++) {
      float k = (float(i) + 0.5) / float(TAPS), a = turn + float(i) * 2.399963;
      vec3 v = placeAt(vUv + vec2(cos(a), sin(a)) * span * sqrt(k)) - p;
      float vv = dot(v, v), near = max(0.0, 1.0 - vv / (radius * radius));
      sum += near * max(0.0, dot(v, n) - 0.012 * away * 0.35 - 0.002) / (sqrt(vv) + 0.004);
    }
    float open = clamp(1.0 - sum * 2.1 / float(TAPS), 0.0, 1.0);
    gl_FragColor = vec4(mix(open, 1.0, smoothstep(cameraFar * 0.2, cameraFar * 0.45, away)), 1.0 / away, 0.0, 1.0);
  }`;
const shadeBlurFragment = /* glsl */ `
  uniform sampler2D tShade;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec2 c = texture2D(tShade, vUv).rg;
    float sum = c.r, all = 1.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      if (x == 0 && y == 0) continue;
      vec2 s = texture2D(tShade, vUv + vec2(float(x), float(y)) * 1.5 * texel).rg;
      float w = max(0.0, 1.0 - abs(s.g - c.g) / c.g * 14.0);
      sum += s.r * w;
      all += w;
    }
    gl_FragColor = vec4(sum / all, c.g, 0.0, 1.0);
  }`;
const glowFragment = /* glsl */ `
  uniform sampler2D tColor;
  uniform highp sampler2D tDepth;
  uniform vec2 texel;
  varying vec2 vUv;
  vec3 take(vec2 uv) {
    vec3 c = min(texture2D(tColor, uv).rgb, vec3(4.0));
    float l = max(c.r, max(c.g, c.b));
    return c * smoothstep(0.85, 1.9, l) * step(texture2D(tDepth, uv).x, 0.99999);
  }
  void main() {
    gl_FragColor = vec4((take(vUv + texel) + take(vUv - texel) + take(vUv + vec2(texel.x, -texel.y)) + take(vUv + vec2(-texel.x, texel.y))) * 0.25, 1.0);
  }`;
const glowBlurFragment = /* glsl */ `
  uniform sampler2D tGlow;
  uniform vec2 along;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tGlow, vUv).rgb * 0.227;
    c += (texture2D(tGlow, vUv + along * 1.385).rgb + texture2D(tGlow, vUv - along * 1.385).rgb) * 0.316;
    c += (texture2D(tGlow, vUv + along * 3.231).rgb + texture2D(tGlow, vUv - along * 3.231).rgb) * 0.07;
    gl_FragColor = vec4(c, 1.0);
  }`;
const softFragment = /* glsl */ `
  uniform sampler2D tColor;
  uniform highp sampler2D tDepth;
  uniform sampler2D tShade;
  uniform sampler2D tGlow;
  uniform vec2 shadeTexel;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform vec3 gradeTint;
  uniform vec3 gradeLift;
  uniform float gradeSaturation;
  varying vec2 vUv;
  #ifdef INK
  uniform mat4 inkWorld; // from the screen back to the world
  uniform vec3 inkReach; // one pen width across and up, and the angle it covers
  float inkHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float inkNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(inkHash(i), inkHash(i + vec3(1, 0, 0)), f.x), mix(inkHash(i + vec3(0, 1, 0)), inkHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(inkHash(i + vec3(0, 0, 1)), inkHash(i + vec3(1, 0, 1)), f.x), mix(inkHash(i + vec3(0, 1, 1)), inkHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  highp float inkNear(vec2 at) { highp float d = texture2D(tDepth, at).x; return (cameraFar - (cameraFar - cameraNear) * d) / (cameraNear * cameraFar); }
  /** One over the distance is flat across a flat surface, so it bends only where a pen would go. */
  float ink(highp float depth, float leaf) {
    highp float c = inkNear(vUv), bend = 0.0, top = c, low = c;
    for (int i = 0; i < 4; i++) {
      vec2 o = inkReach.xy * (i == 0 ? vec2(1, 0) : i == 1 ? vec2(0, 1) : i == 2 ? vec2(0.7, 0.7) : vec2(0.7, -0.7));
      highp float a = inkNear(vUv + o), b = inkNear(vUv - o);
      bend = max(bend, abs(a + b - 2.0 * c));
      top = max(top, max(a, b)); low = min(low, min(a, b));
    }
    float edge = smoothstep(0.02, 0.045, (top - low) / top), crease = smoothstep(0.55, 1.3, bend / top / inkReach.z);
    highp vec4 spot = inkWorld * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec3 at = spot.xyz / spot.w;
    // The pen is pressed now more, now less, and lifted here and there.
    float press = inkNoise(at * 2.7) * 0.6 + inkNoise(at * 8.0) * 0.4;
    float line = max(edge * (0.7 + 0.3 * press), crease * smoothstep(0.2, 0.55, press) * 0.8);
    return line * mix(1.0, 0.5 * edge, leaf);
  }
  #endif
  void main() {
    vec4 base = texture2D(tColor, vUv);
    gl_FragColor = vec4(base.rgb, 1.0);
    highp float d = texture2D(tDepth, vUv).x;
    vec3 glow = texture2D(tGlow, vUv).rgb;
    // The background is a flat clear colour that the normal renderer never tone-maps.
    if (d < 1.0) {
      float inv = (cameraFar - (cameraFar - cameraNear) * d) / (cameraNear * cameraFar), sum = 0.0, all = 1e-4;
      for (int i = 0; i < 4; i++) {
        vec2 o = vec2(i < 2 ? -0.5 : 0.5, (i == 0 || i == 2) ? -0.5 : 0.5);
        vec2 s = texture2D(tShade, vUv + o * shadeTexel).rg;
        float w = max(0.002, 1.0 - abs(s.g - inv) / inv * 12.0);
        sum += s.r * w;
        all += w;
      }
      // Warm shade, never black; hardly any on water (it writes 0.5, see markSurface).
      float open = mix(sum / all, 1.0, step(abs(base.a - 0.5), 0.08) * 0.8);
      gl_FragColor.rgb *= mix(vec3(0.3, 0.235, 0.225), vec3(1.0), open);
      gl_FragColor.rgb += glow * 0.3;
      #include <tonemapping_fragment>
      // Scene grade (neutral by default): saturation, tint, then lifted shadows.
      float luma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor.rgb = mix(vec3(luma), gl_FragColor.rgb, gradeSaturation) * gradeTint;
      gl_FragColor.rgb += gradeLift * (1.0 - gl_FragColor.rgb);
    } else gl_FragColor.rgb += glow * 0.16;
    #ifdef INK
    // Leaves write 0.3: a thinner line, and only round them.
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.022, 0.018, 0.016), ink(d, 1.0 - smoothstep(0.4, 0.75, base.a)) * 0.88);
    #endif
    #include <colorspace_fragment>
  }`;

/** `ink`: the width of a drawn line round and along things, in thousandths of the picture's height. */
/** Renders `scene` softly (see the top of this file). Call `render` instead of `renderer.render`. */
export function createSoftLook(
  renderer: THREE.WebGLRenderer,
  { samples = 4, taps = 10, ink = 0 } = {},
) {
  const size = new THREE.Vector2(),
    depthTexture = new THREE.DepthTexture(1, 1);
  depthTexture.type = THREE.UnsignedIntType;
  const plain = { type: THREE.HalfFloatType, depthBuffer: false } as const,
    target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      depthTexture,
      samples,
    }),
    shade = new THREE.WebGLRenderTarget(1, 1, plain),
    shadeSoft = new THREE.WebGLRenderTarget(1, 1, plain),
    glowA = new THREE.WebGLRenderTarget(1, 1, plain),
    glowB = new THREE.WebGLRenderTarget(1, 1, plain),
    near = { value: 0.1 },
    far = { value: 100 },
    tColor = { value: target.texture },
    tDepth = { value: depthTexture },
    halfTexel = { value: new THREE.Vector2() },
    glowSource = { value: glowA.texture };
  const pass = (
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform>,
    defines: Record<string, number> = {},
  ) =>
    new THREE.ShaderMaterial({
      vertexShader: screenVertex,
      fragmentShader,
      uniforms,
      defines,
      depthTest: false,
      depthWrite: false,
    });
  const shadePass = pass(
      shadeFragment,
      {
        tDepth,
        texel: halfTexel,
        reach: { value: new THREE.Vector2(1, 1) },
        cameraNear: near,
        cameraFar: far,
      },
      { TAPS: taps },
    ),
    shadeBlur = pass(shadeBlurFragment, { tShade: { value: shade.texture }, texel: halfTexel }),
    glowPass = pass(glowFragment, { tColor, tDepth, texel: { value: new THREE.Vector2() } }),
    glowBlur = pass(glowBlurFragment, { tGlow: glowSource, along: { value: new THREE.Vector2() } }),
    last = pass(
      softFragment,
      {
        tColor,
        tDepth,
        tShade: { value: shadeSoft.texture },
        tGlow: { value: glowA.texture },
        shadeTexel: halfTexel,
        cameraNear: near,
        cameraFar: far,
        gradeTint: { value: new THREE.Vector3(1, 1, 1) },
        gradeLift: { value: new THREE.Vector3(0, 0, 0) },
        gradeSaturation: { value: 1 },
        inkWorld: { value: new THREE.Matrix4() },
        inkReach: { value: new THREE.Vector3() },
      },
      ink ? { INK: 1 } : {},
    ),
    passes = [shadePass, shadeBlur, glowPass, glowBlur, last];
  // The half-size passes are measurements, not pictures: the renderer leaves them as they are.
  passes.slice(0, 4).forEach((m) => (m.toneMapped = false));
  const quad = new THREE.Mesh<THREE.PlaneGeometry, THREE.Material>(
    new THREE.PlaneGeometry(2, 2),
    last,
  );
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const draw = (material: THREE.Material, to: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(quadScene, quadCamera);
  };
  return {
    /** Colour grade for scene pixels (not the sky): tint, lifted shadows and saturation. */
    setGrade(tint: THREE.Vector3, lift: THREE.Vector3, saturation: number) {
      last.uniforms.gradeTint.value.copy(tint);
      last.uniforms.gradeLift.value.copy(lift);
      last.uniforms.gradeSaturation.value = saturation;
    },
    render(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
      renderer.getDrawingBufferSize(size);
      if (target.width !== size.x || target.height !== size.y) {
        target.setSize(size.x, size.y);
        const hx = Math.max(1, size.x >> 1),
          hy = Math.max(1, size.y >> 1),
          qx = Math.max(1, size.x >> 2),
          qy = Math.max(1, size.y >> 2);
        shade.setSize(hx, hy);
        shadeSoft.setSize(hx, hy);
        glowA.setSize(qx, qy);
        glowB.setSize(qx, qy);
        halfTexel.value.set(1 / hx, 1 / hy);
        glowPass.uniforms.texel.value.set(1 / size.x, 1 / size.y);
      }
      near.value = camera.near;
      far.value = camera.far;
      const up = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.zoom;
      shadePass.uniforms.reach.value.set(up * camera.aspect, up);
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      if (ink) {
        const wide = Math.max(1, (ink * size.y) / 1000);
        last.uniforms.inkReach.value.set(wide / size.x, wide / size.y, (2 * up * wide) / size.y);
        last.uniforms.inkWorld.value
          .copy(camera.matrixWorld)
          .multiply(camera.projectionMatrixInverse);
      }
      draw(shadePass, shade);
      draw(shadeBlur, shadeSoft);
      draw(glowPass, glowA);
      const along = glowBlur.uniforms.along.value as THREE.Vector2;
      for (const spread of [1, 2.2]) {
        glowSource.value = glowA.texture;
        along.set(spread / glowA.width, 0);
        draw(glowBlur, glowB);
        glowSource.value = glowB.texture;
        along.set(0, spread / glowA.height);
        draw(glowBlur, glowA);
      }
      draw(last, previous);
    },
    dispose() {
      for (const t of [target, shade, shadeSoft, glowA, glowB]) t.dispose();
      depthTexture.dispose();
      passes.forEach((m) => m.dispose());
      quad.geometry.dispose();
    },
  };
}
