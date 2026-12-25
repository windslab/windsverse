import * as THREE from 'three';

/**
 * A drawing cut into a wall. `mask` is white where the wall has been carved away. The surface lies
 * flat on the wall and darkens it: every pixel looks into the cut along the line of sight, finds its
 * side or its floor, and then looks from there to the light. The wall keeps its own colour and light.
 */
export function engraving(mask: THREE.Texture, width: number, height: number, depth: number) {
  mask.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.ShaderMaterial({
      uniforms: {
        mask: { value: mask },
        size: { value: new THREE.Vector2(width, height) },
        depth: { value: depth },
        light: { value: new THREE.Vector3(0.3, 0.8, 0.62).normalize() },
      },
      vertexShader: `varying vec2 vUv; varying vec3 vSight; varying float vFog;
        void main(){ vUv = uv; vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vSight = position - eye; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform sampler2D mask; uniform vec2 size; uniform float depth; uniform vec3 light; varying vec2 vUv; varying vec3 vSight;
        float cut(vec2 p){ return texture2D(mask, p, -1.).r; }
        void main(){
          vec2 slope = vSight.xy / -vSight.z / size;
          float open = smoothstep(.12, .5, cut(vUv)), at = depth, side = 0.;
          for (int i = 1; i <= 14; i++) {
            float d = depth * float(i) / 14.;
            if (cut(vUv + slope * d) < .3) { at = d; side = 1.; break; }
          }
          vec2 p = vUv + slope * at, e = 3. / vec2(1024., 1024. * size.y / size.x);
          vec2 g = vec2(cut(p + vec2(e.x, 0.)) - cut(p - vec2(e.x, 0.)), cut(p + vec2(0., e.y)) - cut(p - vec2(0., e.y)));
          vec2 n = g / max(length(g), .001);
          // How much of the light reaches the floor past the edge of the cut.
          float lit = 0.;
          for (int k = 0; k < 4; k++) {
            float seen = 1.; vec2 ray = (light.xy + vec2(float(k) - 1.5, 0.) * .1) / light.z / size;
            for (int i = 1; i <= 7; i++) seen = min(seen, smoothstep(.3, .7, cut(p + ray * at * float(i) / 7.)));
            lit += seen * .25;
          }
          float ground = mix(.4, .8, lit), edge = mix(.3, .82, clamp(dot(n, light.xy) * .8 + .35, 0., 1.));
          gl_FragColor = vec4(vec3(mix(1., mix(ground, edge, side), open)), 1.);
        }`,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.ZeroFactor,
    }),
  );
}
