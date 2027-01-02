// The two mirrors of the courtyard, on the wall and in the sloping ceiling above it: real
// reflections of the café, drawn by turns so that they cost one small picture per frame.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/** Clear glass: the picture as it is, a slanting gleam, and a cut edge that catches the light. */
const glass = {
  name: 'CafeMirror',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    shape: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vAt;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vAt = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform vec2 shape;
    uniform sampler2D tDiffuse;
    varying vec4 vAt;
    varying vec2 vUv;
    void main() {
      vec2 inward = min(vUv, 1.0 - vUv) * shape;
      float rim = min(inward.x, inward.y), cut = smoothstep(0.045, 0.035, rim);
      // The cut edge bends the picture a little.
      vec4 at = vAt;
      at.xy += cut * 0.012 * at.w * sign(vUv - 0.5);
      vec3 c = texture2DProj(tDiffuse, at).rgb * color;
      float slant = (vUv.x * shape.x + vUv.y * shape.y * 0.6) / (shape.x + shape.y * 0.6);
      float gleam = smoothstep(0.3, 0.36, slant) * smoothstep(0.52, 0.46, slant) + 0.6 * smoothstep(0.56, 0.59, slant) * smoothstep(0.65, 0.62, slant);
      c = mix(c, vec3(1.0), gleam * 0.13 + cut * 0.16);
      c *= 1.0 - 0.35 * smoothstep(0.012, 0.0, rim);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function mirrors(
  scene: THREE.Scene,
  camera: THREE.Camera,
  panes: (THREE.Mesh | undefined)[],
  coarse: boolean,
) {
  const made: Reflector[] = [];
  let turn = 0,
    busy = false;
  for (const pane of panes) {
    if (!pane?.isMesh) continue;
    pane.geometry.computeBoundingBox();
    const box = pane.geometry.boundingBox!,
      size = box.getSize(new THREE.Vector3()),
      scale = pane.getWorldScale(new THREE.Vector3()),
      centre = box.getCenter(new THREE.Vector3()),
      right = new THREE.Vector3(0, 0, 1).transformDirection(pane.matrixWorld),
      up = new THREE.Vector3(1, 0, 0).transformDirection(pane.matrixWorld),
      out = new THREE.Vector3().crossVectors(right, up).normalize(),
      // It faces the street, which is where one looks from: whichever side lies nearer to it.
      sides = [box.min.y, box.max.y]
        .map((y) => pane.localToWorld(new THREE.Vector3(centre.x, y, centre.z)))
        .sort((a, b) => a.x - b.x);
    if (out.x > 0) {
      right.negate();
      out.negate();
    }
    const mirror = new Reflector(
      new THREE.PlaneGeometry(size.z * scale.z * 0.985, size.x * scale.x * 0.985),
      {
        clipBias: 0.003,
        textureWidth: coarse ? 320 : 640,
        textureHeight: coarse ? 320 : 640,
        multisample: coarse ? 0 : 4,
        color: 0xdde6e6,
        shader: glass,
      },
    );
    (mirror.material as THREE.ShaderMaterial).uniforms.shape.value.set(
      size.z * scale.z,
      size.x * scale.x,
    );
    mirror.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, out));
    mirror.position.copy(sides[0]).addScaledVector(out, 0.012);
    const index = made.length,
      draw = mirror.onBeforeRender.bind(mirror);
    mirror.onBeforeRender = (renderer, world, view, ...rest) => {
      // Never a mirror in a mirror, and not for the shadows.
      if (busy || view !== camera || turn % made.length !== index) return;
      busy = true;
      try {
        draw(renderer, world, view, ...rest);
      } finally {
        busy = false;
      }
    };
    scene.add(mirror);
    made.push(mirror);
  }
  return {
    /** The next one's turn. */
    next: () => void turn++,
    dispose: () => made.forEach((m) => m.dispose()),
  };
}
