import * as THREE from 'three';

/**
 * The way to Windstronout: a black hole hanging in the hall. Every ray is bent step by step by its
 * gravity, so the glowing disc behind it is seen arching over and under the shadow, as it would be.
 */
export function blackHole(size: number, light: boolean) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    defines: { STEPS: light ? 50 : 96 },
    uniforms: {
      time: { value: 0 },
      unit: { value: size / 9 }, // metres per horizon radius
      center: { value: new THREE.Vector3() },
      power: { value: 1 },
    },
    vertexShader: `varying vec3 vWorld;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float time, unit, power; uniform vec3 center; varying vec3 vWorld;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float cloud(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        float n = 12.; // around the disc the pattern closes on itself
        vec2 a = vec2(i.x, mod(i.y, n)), b = vec2(i.x, mod(i.y + 1., n));
        return mix(mix(hash(a), hash(a + vec2(1,0)), f.x), mix(hash(b), hash(b + vec2(1,0)), f.x), f.y); }
      void main(){
        // The disc is tilted a little towards the guest.
        const float c = cos(.2), s = sin(.2); const mat3 tilt = mat3(1.,0.,0., 0.,c,s, 0.,-s,c);
        const float roll = .13; mat3 lean = mat3(cos(roll),sin(roll),0., -sin(roll),cos(roll),0., 0.,0.,1.);
        vec3 eye = lean * tilt * ((cameraPosition - center) / unit), dir = normalize(lean * tilt * (vWorld - cameraPosition));
        float along = dot(-eye, dir); vec3 nearest = eye + dir * along; float miss = length(nearest);
        if (miss > 9.) discard;
        vec3 p = eye + dir * max(0., along - sqrt(81. - miss*miss)), v = dir;
        float spin = dot(cross(p, v), cross(p, v)), held = 1.; vec3 glow = vec3(0.); bool fell = false;
        for (int i = 0; i < STEPS; i++) {
          float r = length(p);
          if (r < 1.02) { fell = true; break; }
          if (r > 9.2 && dot(p, v) > 0.) break;
          float h = clamp(r * .11, .045, .8);
          v += -1.5 * spin * p / pow(r, 5.) * h;
          vec3 q = p + v * h;
          if (p.y * q.y < 0.) {
            vec3 hit = mix(p, q, p.y / (p.y - q.y)); float d = length(hit.xz);
            if (d > 2.5 && d < 8.) {
              float a = atan(hit.z, hit.x) / 6.28318 * 12., turn = time * 5. / pow(d, 1.5);
              float streak = cloud(vec2(d * 5., a + turn * 2.)) * .6 + cloud(vec2(d * 13., a * 1. + turn * 2.)) * .4;
              float body = smoothstep(2.5, 3., d) * smoothstep(8., 3.6, d) * (.25 + streak * 1.1);
              // Brighter where the gas comes towards us.
              float beam = pow(1. + .27 * dot(normalize(vec3(-hit.z, 0., hit.x)), normalize(v)) * -1., 3.);
              vec3 heat = mix(vec3(1., .36, .1), vec3(1., .86, .66), smoothstep(5.8, 2.6, d));
              glow += held * heat * body * beam * 1.05 * power; held *= 1. - body * .75;
            }
          }
          p = q;
        }
        float alpha = fell ? 1. : 1. - held;
        // Space darkens softly around it, so it does not end like a cut-out.
        alpha = max(alpha, smoothstep(6.4, 3.1, miss) * .97);
        gl_FragColor = vec4(glow, alpha) * smoothstep(9., 7.4, miss);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), material);
  mesh.renderOrder = 3;
  // Also right for the floor's reflection, which looks from its own camera.
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.quaternion.setFromRotationMatrix(camera.matrixWorld);
    mesh.updateMatrixWorld();
    mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    material.uniforms.center.value.setFromMatrixPosition(mesh.matrixWorld);
  };
  return { mesh, uniforms: material.uniforms };
}
