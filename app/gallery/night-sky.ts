import * as THREE from 'three';

// The sky over the meadow: a deep night with the Milky Way, aurora, planets that hang far too close,
// stars and shooting stars. The soft part of it is drawn small and stretched, the stars are not.

const RUN = `vec2 ndc = position.xy; vNdc = ndc; gl_Position = vec4(ndc, 1., 1.);`;
/** Things that are infinitely far away: turned with the camera, never moved by it. */
const FAR = `vec4 far(vec3 d){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * d, 1.); p.z = p.w * .99999; return p; }`;

function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function nightSky(time: { value: number }, coarse: boolean) {
  const rnd = random(5),
    group = new THREE.Group(),
    grain = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < grain.length; i++) grain[i] = rnd() * 256;
  const dust = new THREE.DataTexture(grain, 256, 256);
  dust.wrapS = dust.wrapT = THREE.RepeatWrapping;
  dust.minFilter = dust.magFilter = THREE.LinearFilter;
  dust.needsUpdate = true;

  // ——— What is soft: the colour of the night, clouds of stars, and the aurora.
  const soft = new THREE.WebGLRenderTarget(16, 16, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
    }),
    back = new THREE.Matrix4(),
    veil = new THREE.Scene(),
    lens = new THREE.Camera(),
    sheet = new THREE.PlaneGeometry(2, 2);
  const paint = new THREE.Mesh(
    sheet,
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { time, dust: { value: dust }, back: { value: back } },
      vertexShader: `uniform mat4 back; varying vec3 vWay; void main(){ vec4 a = back * vec4(position.xy, 1., 1.); vWay = a.xyz / a.w; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `uniform float time; uniform sampler2D dust; varying vec3 vWay;
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return texture2D(dust, (i + f + .5) / 256.).r; }
        float fbm(vec2 p){ return n2(p) * .5 + n2(p * 2.03 + 7.) * .27 + n2(p * 4.1 + 3.) * .15 + n2(p * 8.3) * .08; }
        void main(){
          vec3 d = normalize(vWay);
          float up = max(d.y, 0.);
          vec3 c = mix(vec3(.052, .125, .235), vec3(.012, .024, .085), smoothstep(0., .42, up));
          c = mix(c, vec3(.006, .009, .04), smoothstep(.35, 1., up));
          // A last pale light all around the horizon.
          c += vec3(.10, .20, .24) * exp(-up * 9.) + vec3(.16, .09, .17) * exp(-up * 5.) * (.5 + .5 * d.x) * .5;
          // The Milky Way, violet and gold with dark lanes.
          vec3 pole = normalize(vec3(.72, .34, .42));
          float off = dot(d, pole), band = exp(-off * off * 15.);
          vec2 q = vec2(atan(dot(d, vec3(-.5, 0., .86)), dot(d, cross(pole, vec3(-.5, 0., .86)))), off) * vec2(3.2, 6.);
          float cloud = fbm(q * 2.2 + 11.), lane = smoothstep(.42, .7, fbm(q * vec2(2.1, 3.4) + 41.)) * exp(-off * off * 60.);
          c += band * smoothstep(.28, .8, cloud) * mix(vec3(.12, .10, .30), vec3(.34, .24, .28), exp(-off * off * 50.)) * (1. - .75 * lane) * smoothstep(.02, .3, up);
          // Veils of colour.
          c += vec3(.10, .02, .14) * smoothstep(.45, .85, fbm(d.xz / (up + .5) * 2.3 + 60.)) * smoothstep(.05, .5, up);
          // The aurora: curtains that hang from high up, looked at slice by slice.
          vec3 glow = vec3(0.);
          float seen = smoothstep(.015, .2, d.y);
          if (seen > 0.) {
            const int SLICES = ${coarse ? 16 : 30};
            float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5);
            for (int i = 0; i < SLICES; i++) {
              float k = (float(i) + jitter) / float(SLICES), h = 1. + k * 1.15;
              vec2 p = d.xz / (d.y + .16) * h;
              vec2 bend = vec2(n2(p * .42 + time * .045), n2(p * .42 + 31. - time * .037)) - .5;
              vec2 r = p + bend * 2.6;
              float wave = n2(vec2(r.x * .22 + 3., r.y * .85 + time * .05) + 9.) * .68 + n2(r * vec2(.5, 1.7) + 70. - time * .024) * .32;
              float line = pow(max(0., 1. - abs(wave - .5) * 7.5), 3.);
              // Fine rays that run along the curtain, and stretches where it is dark.
              float ray = .45 + .85 * n2(vec2(p.x * 5.5 + bend.x * 9. + time * .3, p.y * 1.3 + bend.y * 6.));
              float some = .22 + .78 * smoothstep(.28, .58, n2(p * .24 + 90. + time * .012));
              vec3 hue = mix(vec3(.10, 1., .52), vec3(.08, .62, .95), smoothstep(.12, .5, k));
              hue = mix(hue, vec3(.86, .22, .80), smoothstep(.45, 1., k));
              glow += hue * line * ray * some * exp(-k * 1.9) * smoothstep(0., .05, k);
            }
            glow *= seen * 9.5 / float(SLICES);
          }
          c += glow;
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  paint.frustumCulled = false;
  veil.add(paint);

  const add = (m: THREE.Mesh | THREE.Points, order: number) => {
    m.frustumCulled = false;
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const shared = { soft: { value: soft.texture }, time };
  add(
    new THREE.Mesh(
      sheet,
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: shared,
        vertexShader: `varying vec2 vNdc; void main(){ ${RUN} }`,
        fragmentShader: `uniform sampler2D soft; varying vec2 vNdc;
          void main(){
            vec3 c = texture2D(soft, vNdc * .5 + .5).rgb;
            // A grain too fine to see keeps the dark from showing steps.
            c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) * .003;
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    ),
    -10,
  );

  // ——— Stars.
  const COUNT = coarse ? 2600 : 5200,
    way = new Float32Array(COUNT * 3),
    kind = new Float32Array(COUNT * 4),
    v = new THREE.Vector3(),
    pole = new THREE.Vector3(0.72, 0.34, 0.42).normalize();
  for (let i = 0; i < COUNT; i++) {
    do {
      v.set(rnd() * 2 - 1, rnd() * 1.05 - 0.05, rnd() * 2 - 1);
      if (i % 5 < 2) v.addScaledVector(pole, -v.dot(pole) * 0.82);
    } while (v.lengthSq() > 1 || v.lengthSq() < 0.05 || v.y < -0.04);
    v.normalize().toArray(way, i * 3);
    const bright = rnd() ** 7;
    kind.set([bright, rnd() * 100, 0.6 + rnd() * 2.4, rnd()], i * 4);
  }
  const sparks = new THREE.BufferGeometry(),
    px = { value: 1 };
  sparks.setAttribute('position', new THREE.BufferAttribute(way, 3));
  sparks.setAttribute('kind', new THREE.BufferAttribute(kind, 4));
  add(
    new THREE.Points(
      sparks,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { time, px },
        vertexShader: `attribute vec4 kind; uniform float time; uniform float px; varying vec3 vTint; varying float vBig; ${FAR}
          void main(){
            gl_Position = far(position);
            vBig = kind.x;
            gl_PointSize = px * (1.7 + 9. * kind.x);
            float twinkle = .74 + .26 * sin(time * kind.z + kind.y);
            vec3 tone = kind.w < .22 ? vec3(1., .80, .62) : kind.w > .7 ? vec3(.68, .82, 1.) : vec3(1.);
            vTint = tone * (.34 + 1.1 * sqrt(kind.x)) * twinkle * smoothstep(-.02, .16, position.y);
          }`,
        fragmentShader: `varying vec3 vTint; varying float vBig;
          void main(){
            vec2 q = gl_PointCoord * 2. - 1.; float r = length(q);
            float a = mix(smoothstep(1., .25, r), exp(-r * r * 26.) * 1.3 + exp(-r * 5.) * .55 * (1. - r), smoothstep(.02, .14, vBig));
            gl_FragColor = vec4(vTint, max(0., a));
            #include <colorspace_fragment>
          }`,
      }),
    ),
    -9,
  );

  // ——— Planets, paler towards the horizon, as if there were a lot of air before them.
  const planet = (
    [side, rise]: [number, number],
    size: number,
    a: number,
    b: number,
    dark: number,
    look: { bands?: number; ring?: number; pale?: number; tip?: number },
  ) => {
    const d = new THREE.Vector3(
        Math.sin(side) * Math.cos(rise),
        Math.sin(rise),
        -Math.cos(side) * Math.cos(rise),
      ),
      right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(),
      top = new THREE.Vector3().crossVectors(right, d);
    add(
      new THREE.Mesh(
        sheet,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: {
            ...shared,
            dust: { value: dust },
            d: { value: d },
            right: { value: right },
            top: { value: top },
            size: { value: size },
            a: { value: new THREE.Color(a) },
            b: { value: new THREE.Color(b) },
            dark: { value: new THREE.Color(dark) },
            look: {
              value: new THREE.Vector4(
                look.bands ?? 0,
                look.ring ?? 0,
                look.pale ?? 0.7,
                look.tip ?? 0.3,
              ),
            },
          },
          vertexShader: `uniform vec3 d; uniform vec3 right; uniform vec3 top; uniform float size; varying vec2 vQ; varying vec4 vP; varying float vUp; ${FAR}
            void main(){
              vQ = position.xy * 2.6; vec3 p = d + (right * vQ.x + top * vQ.y) * size; vUp = normalize(p).y;
              gl_Position = far(p); vP = gl_Position;
            }`,
          fragmentShader: `uniform sampler2D soft; uniform sampler2D dust; uniform float time; uniform vec3 a; uniform vec3 b; uniform vec3 dark; uniform vec4 look; varying vec2 vQ; varying vec4 vP; varying float vUp;
            float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return texture2D(dust, (i + f + .5) / 256.).r; }
            float fbm(vec2 p){ return n2(p) * .5 + n2(p * 2.03 + 7.) * .26 + n2(p * 4.1 + 3.) * .14 + n2(p * 8.3) * .1; }
            void main(){
              vec3 air = texture2D(soft, vP.xy / vP.w * .5 + .5).rgb;
              float ca = cos(look.w), sa = sin(look.w);
              vec2 q = mat2(ca, -sa, sa, ca) * vQ;
              float r = length(vQ), e = fwidth(r) * 1.2;
              vec3 light = normalize(vec3(-.62, .5, .42));
              vec3 c = vec3(0.); float cover = 0.;
              if (r < 1. + e) {
                vec3 n = vec3(vQ, sqrt(max(0., 1. - r * r)));
                vec3 m = vec3(q, n.z);
                vec2 skin = vec2(atan(m.x, m.z) * 1.6 + time * .006, asin(clamp(m.y, -1., 1.)));
                float s;
                if (look.x > 0.) s = fbm(vec2(skin.x * .5, skin.y * look.x + 20. + fbm(skin * vec2(1.6, 5.)) * .9));
                else { s = fbm(skin * 3.1 + 5.) * .75 + .25 * smoothstep(.35, .55, fbm(skin * 9. + 30.)); }
                vec3 land = mix(dark, mix(a, b, smoothstep(.35, .72, s)), smoothstep(.2, .5, s));
                float day = smoothstep(-.12, .85, dot(n, light));
                c = land * (day * 1.12 + .035);
                // The thin shine of its own air.
                c += b * pow(1. - n.z, 3.) * smoothstep(-.3, .6, dot(n, light)) * .7;
                cover = 1. - smoothstep(1. - e, 1. + e * .5, r);
              }
              float halo = exp(-max(0., r - 1.) * 5.) * step(1., r) * .13 * smoothstep(-.6, .9, dot(normalize(vQ), light.xy));
              if (look.y > 0.) {
                // A ring of ice, seen from a little above.
                vec2 o = vec2(q.x, q.y / .2); float w = length(o), front = step(q.y, 0.);
                float lines = .35 + .65 * n2(vec2(w * 17., 3.)), on = smoothstep(1.28, 1.36, w) * smoothstep(2.36, 2.2, w) * (1. - .85 * smoothstep(.03, .0, abs(w - 1.86)));
                float hid = r < 1. ? front : 1., shade = r > 1. && q.x > .35 && q.x < 1.5 && q.y > 0. ? .35 : 1.;
                float k = on * lines * hid * .78;
                c = mix(c, mix(a, b, lines) * .95 * shade, k); cover = max(cover, k);
              }
              float fade = look.z * smoothstep(-.02, .3, vUp);
              // The planet shines through the air: nothing behind it does.
              vec3 all = air + c * fade;
              float alpha = cover * smoothstep(-.02, .1, vUp);
              gl_FragColor = vec4(mix(air + b * halo * fade, all, cover), max(alpha, min(1., halo * 6.) * smoothstep(0., .1, vUp)));
              #include <colorspace_fragment>
            }`,
        }),
      ),
      -8,
    );
  };
  // Turned from the door: 0 straight ahead, to the right first.
  planet([0.36, 0.4], 0.185, 0xd9a06a, 0xffe2b8, 0x8a4f3f, {
    bands: 7,
    ring: 1,
    pale: 0.62,
    tip: 0.36,
  });
  planet([-0.42, 0.62], 0.05, 0xa9b3c4, 0xe9eef7, 0x6d7688, { pale: 0.72 });
  planet([-1.35, 0.3], 0.13, 0x3f8fb8, 0xa9ecea, 0x24508f, { bands: 4, pale: 0.55, tip: -0.5 });
  planet([1.75, 0.46], 0.075, 0xc9708f, 0xffc4c0, 0x6d3566, { bands: 3, pale: 0.6, tip: 0.2 });
  planet([2.95, 0.34], 0.24, 0x8d86c9, 0xdcd6ff, 0x4a4690, { pale: 0.46, tip: 0.1 });
  planet([2.35, 0.75], 0.035, 0xd8c7a6, 0xfff3d8, 0x8f7a5a, { pale: 0.8 });

  // ——— Shooting stars.
  const trails = [0, 1, 2].map((i) => {
    const from = new THREE.Vector3(),
      to = new THREE.Vector3(),
      t = { value: 2 };
    const m = add(
      new THREE.Mesh(
        sheet,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { from: { value: from }, to: { value: to }, t },
          vertexShader: `uniform vec3 from; uniform vec3 to; uniform float t; varying vec2 vQ; ${FAR}
            void main(){
              vQ = position.xy; float u = vQ.x * .5 + .5;
              vec3 p = mix(from, to, mix(max(0., t - .42), t, u));
              p += normalize(cross(to - from, from)) * vQ.y * .0052 * (.25 + .75 * u);
              gl_Position = far(p);
            }`,
          fragmentShader: `uniform float t; varying vec2 vQ;
            void main(){
              float u = vQ.x * .5 + .5, a = pow(u, 2.6) * exp(-vQ.y * vQ.y * 5.) * smoothstep(0., .12, t) * smoothstep(1., .7, t);
              gl_FragColor = vec4(mix(vec3(.45, .75, 1.), vec3(1.), u * u), a);
              #include <colorspace_fragment>
            }`,
        }),
      ),
      -7,
    );
    m.visible = false;
    return { m, from, to, t, wait: 1.5 + i * 3.1, speed: 1 };
  });

  const size = new THREE.Vector2();
  return {
    group,
    /** The soft part, made ready for this camera before the meadow itself is drawn. */
    draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
      renderer.getDrawingBufferSize(size);
      const w = Math.ceil(size.x / (coarse ? 4 : 3)),
        h = Math.ceil(size.y / (coarse ? 4 : 3));
      if (soft.width !== w || soft.height !== h) soft.setSize(w, h);
      px.value = renderer.getPixelRatio();
      // Only its direction counts.
      back
        .copy(camera.matrixWorldInverse)
        .setPosition(0, 0, 0)
        .premultiply(camera.projectionMatrix)
        .invert();
      renderer.setRenderTarget(soft);
      renderer.render(veil, lens);
    },
    run(dt: number, still: boolean, ahead: number) {
      if (still) return;
      for (const one of trails) {
        if (one.m.visible) {
          one.t.value += (dt * one.speed) / 1.15;
          if (one.t.value > 1.02) {
            one.m.visible = false;
            one.wait = 1.6 + Math.random() * 7;
          }
          continue;
        }
        one.wait -= dt;
        if (one.wait > 0) continue;
        // Mostly where the guest is looking.
        const a = ahead + (Math.random() - 0.5) * 1.7,
          up = 0.3 + Math.random() * 0.42,
          go = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.3);
        one.from.set(Math.sin(a) * Math.cos(up), Math.sin(up), -Math.cos(a) * Math.cos(up));
        one.to.set(
          Math.sin(a + go) * Math.cos(up - 0.17),
          Math.sin(up - 0.17),
          -Math.cos(a + go) * Math.cos(up - 0.17),
        );
        one.speed = 0.8 + Math.random() * 0.7;
        one.t.value = 0;
        one.m.visible = true;
      }
    },
    dispose() {
      soft.dispose();
      dust.dispose();
    },
  };
}
