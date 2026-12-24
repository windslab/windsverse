import * as THREE from 'three';

/** A sheer curtain in two halves, hanging in folds that stir a little. Its rail is at y = 0. */
export function curtain(width: number, height: number) {
  const group = new THREE.Group(),
    uniforms = {
      time: { value: 0 },
      /** 0: drawn, 1: gathered at the sides. */
      part: { value: 0 },
      light: { value: 1 },
    };
  for (const side of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 110, 12);
    g.translate(0.5, -0.5, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...uniforms,
        side: { value: side },
        size: { value: new THREE.Vector2(width / 2, height) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `uniform float time, part, side; uniform vec2 size; varying float vFold; varying vec2 vAt;
        void main(){
          float u = position.x, v = -position.y; // from the wall inwards, from the rail down
          float drawn = mix(1.03, .2, part * (.86 + .14 * v));
          float folds = u * 58. + sin(u * 11. + side) * 1.5 + v * sin(u * 7.) * .7;
          float stir = sin(time * .55 + u * 3. + side) * .05 * v * v + sin(time * .9 + u * 8.) * .012 * v;
          float deep = mix(.028, .06, part) * (.55 + .45 * v);
          vec3 p = vec3(side * size.x * (1. - u * drawn) + stir * .3, -v * size.y, sin(folds) * deep + stir);
          vFold = cos(folds); vAt = vec2(u, v);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `uniform float light, part; varying float vFold; varying vec2 vAt;
        void main(){
          // Cloth seen edge-on is denser than cloth seen flat.
          float turned = abs(vFold), hem = smoothstep(.972, .976, vAt.y) + smoothstep(.985, .99, vAt.x);
          float thread = .97 + .03 * sin(vAt.y * 900.);
          vec3 c = vec3(1., .91, .77) * (.3 + .36 * vFold * vFold + .16 * vFold) * thread;
          c *= mix(.95, .42, vAt.y) * light;
          float a = .3 + .36 * turned + .14 * min(hem, 1.) + .12 * part;
          gl_FragColor = vec4(c, min(a, .95));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    // The shared uniforms must stay the same objects in both halves.
    Object.assign(m.uniforms, uniforms);
    const cloth = new THREE.Mesh(g, m);
    cloth.frustumCulled = false;
    group.add(cloth);
  }
  return { group, uniforms };
}
