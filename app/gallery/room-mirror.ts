import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/**
 * A mirror of `across` by `down` panes, facing `facing` in the room it hangs in. Mirrors that see each
 * other do not draw the room again: they look it up in a picture taken all around from the `middle`
 * of the room (`around`), laid out on the box from `low` to `top`.
 */
export function roomMirror(
  w: number,
  h: number,
  [across, down]: [number, number],
  facing: THREE.Vector3,
  { low, top, middle }: { low: THREE.Vector3; top: THREE.Vector3; middle: THREE.Vector3 },
  coarse: boolean,
) {
  const vec = (v: THREE.Vector3) =>
    `vec3(${v
      .toArray()
      .map((n) => n.toFixed(4))
      .join(', ')})`;
  const lean = across > 1 ? 0.008 : 0,
    bent = across > 1 ? 0.006 : 0;
  return new Reflector(new THREE.PlaneGeometry(w, h), {
    clipBias: 0.001,
    multisample: coarse ? 2 : 4,
    color: 0xe9e6df,
    shader: {
      name: 'StudioMirror',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        around: { value: null },
        second: { value: 0 },
        into: { value: new THREE.Matrix4() },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vAt; varying vec3 vWorld;
        void main(){ vAt = position.xy; vWorld = (modelMatrix * vec4(position, 1.)).xyz; vUv = textureMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform samplerCube around; uniform float second; uniform mat4 into;
        varying vec4 vUv; varying vec2 vAt; varying vec3 vWorld;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        vec3 elsewhere(){
          vec3 at = (into * vec4(vWorld, 1.)).xyz,
            ray = reflect(normalize((into * vec4(vWorld - cameraPosition, 0.)).xyz), ${vec(facing)}),
            low = ${vec(low)},
            top = ${vec(top)},
            far = max((low - at) / ray, (top - at) / ray);
          at += ray * min(far.x, min(far.y, far.z)) - ${vec(middle)};
          return textureCube(around, transpose(mat3(into)) * at).rgb;
        }
        void main(){
          vec2 size = vec2(${(w / across).toFixed(4)}, ${(h / down).toFixed(4)}),
            p = (vAt + vec2(${(w / 2).toFixed(4)}, ${(h / 2).toFixed(4)})) / size, cell = floor(p), q = (fract(p) - .5) * size;
          // No two panes hang quite level.
          vec2 lean = vec2(hash(cell), hash(cell + 7.)) - .5;
          vec2 edge = size * .5 - abs(q);
          float rim = min(edge.x, edge.y), bevel = smoothstep(.026, .022, rim);
          vec2 uv = vUv.xy / vUv.w + lean * ${lean.toFixed(4)} + bevel * sign(q) * vec2(edge.x < edge.y, edge.y <= edge.x) * ${bent.toFixed(4)};
          vec3 c = min(second > 1.5 ? vec3(.3, .27, .23) : second > .5 ? elsewhere() : texture2D(tDiffuse, uv).rgb, vec3(4.)) * color * (.84 + .1 * bevel);
          float blur = fwidth(rim), strip = smoothstep(.0068 + blur, .0068 - blur, rim) * min(1., .0068 / blur);
          c = mix(c, vec3(.085, .056, .024) + c * .12, strip);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
}
