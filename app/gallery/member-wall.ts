import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from './bookcase';
import { BACK, cloud, HALF, HIGH, metres, NOISE, picture, rough, TANK } from './member-plan';

// The wall at the back of the Member Room. Above: karst from the mountains of Pangkep, fluted by
// rain, with water creeping down all along it. Below: old brick, seen through an aquarium as wide
// as the wall, into which the water runs and drips.

const step = THREE.MathUtils.smoothstep;
/** Where the middle of the fall lands, counted from the wall. */
const LIP = 0.36;

/** How low the rock hangs at a place along the wall. */
const hem = (x: number) => {
  const spike = Math.max(0, 1 - Math.abs(cloud(x * 4.6 + 2, 3) - 0.62) * 5) ** 1.6,
    small = Math.max(0, 1 - Math.abs(cloud(x * 11, 12) - 0.6) * 6) ** 2;
  return TANK.top + 0.3 - 0.07 * cloud(x * 2.1, 5) - 0.2 * spike - 0.09 * small;
};
/** How far the rock stands out from the wall, and how deep one is in a groove there (0 to 1). */
function karst(x: number, y: number) {
  const warp = (cloud(x * 1.3, y * 0.9) - 0.5) * 0.9 + (cloud(x * 3.7, y * 2.1) - 0.5) * 0.24,
    // Flutes the rain has cut, sharp ridges between round channels.
    flute = Math.abs(Math.sin((x + warp * 0.55) * 8.4 + cloud(x * 2, 4) * 5)),
    fine = Math.abs(Math.sin((x + warp * 0.3) * 27 + y * 1.4)),
    // Beds of the stone, washed out where they meet.
    bed = y * 1.25 + warp * 2.1 + cloud(x * 0.9, 9) * 2.6 + rough(x * 1.7, y * 1.2, 2) * 1.3,
    seam = Math.pow(Math.abs((bed % 1) - 0.5) * 2, 7),
    hole = step(rough(x * 5.2, y * 4.1, 3), 0.6, 0.76),
    bulge = rough(x * 0.85 + 3, y * 0.8 + 1, 3),
    low = step(TANK.top + 0.75 - y, 0, 0.75),
    out =
      0.06 +
      bulge * 0.42 +
      flute ** 0.7 * 0.085 +
      fine * 0.016 -
      seam * 0.05 * cloud(x * 1.6, y * 2 + 3) -
      hole * 0.085 +
      (rough(x * 14, y * 11, 3) - 0.5) * 0.05 +
      low * (0.1 + 0.08 * cloud(x * 2.4, 6));
  return { out: Math.max(0.02, out), deep: Math.min(1, (1 - flute) ** 2 + seam * 0.45 + hole) };
}

export function backWall(air: { value: number }, coarse: boolean) {
  const group = new THREE.Group(),
    roll = dice(1504);
  group.position.z = BACK;

  // ---- the karst
  const across = coarse ? 150 : 250,
    up = coarse ? 56 : 92,
    at: number[] = [],
    uv: number[] = [],
    tint: number[] = [],
    index: number[] = [],
    film: number[] = [],
    pale = new THREE.Color(0xb9b5a6),
    grey = new THREE.Color(0x77766c),
    soot = new THREE.Color(0x2c2d29),
    moss = new THREE.Color(0x4d5b29),
    rust = new THREE.Color(0x8d7350),
    c = new THREE.Color();
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      const x = (i / across - 0.5) * HALF * 2,
        foot = hem(x),
        y = foot + (HIGH + 0.05 - foot) * Math.max(0, (j - 1) / (up - 1)),
        { out, deep } = karst(x, y),
        above = karst(x, y + 0.05).out;
      // The lowest row turns in under the overhang.
      at.push(x, j ? y : y + 0.09, j ? out : 0);
      uv.push(x, y);
      film.push(x, y - (j ? 0 : 0.02), out + 0.012);
      const ledge = step(out - above, 0.004, 0.03),
        damp = step(TANK.top + 0.9 - y, 0, 0.9),
        streak = step(cloud(x * 6.5 + cloud(x, y) * 0.7, y * 0.35), 0.56, 0.8);
      c.copy(grey)
        .lerp(pale, step(rough(x * 2.2, y * 2, 3), 0.35, 0.68) * 0.9)
        .lerp(rust, step(cloud(x * 1.1 + 8, y * 1.3), 0.62, 0.9) * 0.5)
        .lerp(soot, Math.min(0.9, deep * 0.62 + streak * 0.55))
        .lerp(
          moss,
          Math.min(0.85, (ledge * 0.9 + 0.35 * damp) * step(cloud(x * 3, y * 3.4), 0.36, 0.6)),
        );
      tint.push(c.r, c.g, c.b);
      if (i < across && j < up) {
        const q = j * (across + 1) + i;
        index.push(q, q + 1, q + across + 1, q + 1, q + across + 2, q + across + 1);
      }
    }
  const stone = new THREE.BufferGeometry();
  stone.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  stone.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  stone.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  stone.setIndex(index);
  stone.computeVertexNormals();
  const n = coarse ? 256 : 512,
    pits = picture(
      n,
      n,
      (x) => {
        const image = x.createImageData(n, n);
        for (let b = 0; b < n; b++)
          for (let a = 0; a < n; a++) {
            const u = (a / n) * 9,
              v = (b / n) * 9,
              edge = Math.min(1, Math.min(a, b, n - a, n - b) / (n * 0.06)),
              f = 0.5 + (rough(u, v, 5) - 0.5) * edge,
              hole = step(cloud(u * 5, v * 5), 0.66, 0.9) * edge,
              k = 255 * THREE.MathUtils.clamp(f * 1.1 - hole * 0.35, 0, 1);
            image.data.set([k, k, k, 255], (b * n + a) * 4);
          }
        x.putImageData(image, 0, 0);
      },
      false,
    );
  pits.wrapS = pits.wrapT = THREE.RepeatWrapping;
  pits.repeat.setScalar(1 / 0.8);
  const rock = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: pits,
      bumpScale: 5,
      roughness: 0.78,
      dithering: true,
    }),
    cliff = new THREE.Mesh(stone, rock);
  cliff.receiveShadow = true;
  group.add(cliff);

  // ---- the water on it: a thin film where the rock leads it, threads elsewhere
  const share = {
      air,
      sight: { value: new THREE.Vector3(0, 0.4, 1).normalize() },
    },
    /** Which places along the wall are wet, for the shaders and for the drops. */
    WET = `${NOISE}
      float wet(float x){ return smoothstep(.42, .7, cloud(vec2(x * 1.15 + 3.7, 1.5))); }`,
    creeping = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: share,
      vertexShader: `varying vec2 vAt; varying vec3 vNormal2; void main(){ vAt = position.xy; vNormal2 = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float air; varying vec2 vAt; varying vec3 vNormal2; ${WET}
        float film(vec2 p){
          p.x += (cloud(p * vec2(2.2, 1.6)) - .5) * .22;
          float slow = air * .34;
          return rough(vec2(p.x * 21., p.y * 2.6 + slow * 2.6)) * .62 + cloud(vec2(p.x * 55., p.y * 6. + slow * 7.)) * .38;
        }
        void main(){
          float here = wet(vAt.x) * .85 + smoothstep(.74, .9, cloud(vec2(vAt.x * 7. + cloud(vAt * vec2(1.4, .8)) * 1.6, 4.))) * .8;
          float f = film(vAt), g = f + .006 * dFdx(f) / max(1e-5, abs(dFdx(vAt.x))), h = f + .03 * dFdy(f) / max(1e-5, abs(dFdy(vAt.y)));
          vec3 n = normalize(normalize(vNormal2) + vec3((f - g) * 3.6, (f - h) * 1.6, .2));
          float shine = pow(max(0., dot(n, normalize(vec3(.18, .72, .66)))), 26.) * 1.3
            + pow(max(0., dot(n, normalize(vec3(-.5, .5, .7)))), 40.) * .8;
          float thread = smoothstep(.5, .78, f);
          float a = here * (.1 + thread * .5 + shine * .9) * smoothstep(${HIGH.toFixed(2)}, ${(HIGH - 0.35).toFixed(2)}, vAt.y);
          gl_FragColor = vec4(mix(vec3(.38, .47, .47), vec3(.93, .97, .95), clamp(shine + thread * .35, 0., 1.)), min(.85, a));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(film, 3));
  skin.setIndex(index);
  skin.computeVertexNormals();
  const flow = new THREE.Mesh(skin, creeping);
  flow.renderOrder = 3;
  group.add(flow);

  // From the edge of the rock it falls free, a hand's breadth down to the water.
  const loose: number[] = [],
    along: number[] = [],
    order: number[] = [];
  for (let i = 0; i <= across; i++) {
    const x = (i / across - 0.5) * (HALF * 2 - 0.02),
      y = hem(x);
    loose.push(x, y + 0.01, karst(x, y).out + 0.008, x, TANK.water, karst(x, y).out + 0.02);
    along.push(x, 0, x, 1);
    if (i < across) order.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const veil = new THREE.BufferGeometry();
  veil.setAttribute('position', new THREE.Float32BufferAttribute(loose, 3));
  veil.setAttribute('uv', new THREE.Float32BufferAttribute(along, 2));
  veil.setIndex(order);
  const strands = new THREE.Mesh(
    veil,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: share,
      vertexShader: `varying vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float air; varying vec2 vAt; ${WET}
        void main(){
          float x = vAt.x + (cloud(vec2(vAt.x * 3., air * .4)) - .5) * .02 * vAt.y,
            thread = smoothstep(.66, .9, cloud(vec2(x * 46., 2.))) * wet(vAt.x),
            beads = .5 + .5 * cloud(vec2(x * 46., vAt.y * 2.4 - air * 3.4));
          gl_FragColor = vec4(.86, .93, .92, thread * beads * (.75 - .35 * vAt.y));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  strands.renderOrder = 4;
  group.add(strands);

  // Drops, each from its own point of the rock and in its own time, and the ring it leaves.
  const drops = coarse ? 34 : 60,
    spot = new Float32Array(drops * 4),
    beat = new Float32Array(drops * 2);
  for (let i = 0; i < drops; i++) {
    const x = (((i + roll()) / drops) * 2 - 1) * (HALF - 0.1),
      y = hem(x);
    spot.set([x, y, karst(x, y).out + 0.012, 0.6 + roll() * 0.7], i * 4);
    beat.set([roll() * 9, 1.1 + roll() * 2.8], i * 2);
  }
  const fall = (y: number) => Math.sqrt((2 * (y - TANK.water)) / 9.81),
    timing = `uniform float air; attribute vec4 spot; attribute vec2 beat; varying float vLife;
      float age(){ return mod(air + beat.x, beat.y); }`,
    many = (base: THREE.BufferGeometry, vertex: string, fragment: string) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      g.setAttribute('position', base.attributes.position);
      if (base.attributes.uv) g.setAttribute('uv', base.attributes.uv);
      g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4));
      g.setAttribute('beat', new THREE.InstancedBufferAttribute(beat, 2));
      g.instanceCount = drops;
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: { air },
          vertexShader: `${timing} varying vec2 vUv; void main(){ vUv = uv; ${vertex} }`,
          fragmentShader: `varying float vLife; varying vec2 vUv; void main(){ ${fragment}
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 5;
      group.add(m);
    },
    down = fall(TANK.top).toFixed(3);
  many(
    new THREE.SphereGeometry(0.0062, 8, 6),
    // It swells at the edge first, then lets go.
    `float t = age() - .7, d = 4.9 * max(0., t) * max(0., t);
     float size = spot.w * clamp((t + .7) / .6, 0., 1.);
     vec3 p = position * size * vec3(1., 1. + min(1.2, max(0., t) * 7.), 1.) + spot.xyz - vec3(0., d, 0.);
     vLife = step(${TANK.water.toFixed(3)}, spot.y - d);
     gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);`,
    `if (vLife < .5) discard; gl_FragColor = vec4(mix(vec3(.5, .62, .62), vec3(1.), smoothstep(.55, .9, vUv.y)), .85);`,
  );
  many(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    `float t = age() - .7 - ${down}; vLife = t;
     vec3 p = position * (.02 + max(0., t) * .3) * spot.w * 1.6 + vec3(spot.x, ${(TANK.water + 0.004).toFixed(3)}, spot.z);
     gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);`,
    `float r = length(vUv - .5) * 2., ring = smoothstep(.62, .82, r) * smoothstep(1., .88, r);
     if (vLife < 0. || vLife > 1.) discard; gl_FragColor = vec4(.9, .97, .95, ring * (1. - vLife) * .7);`,
  );

  // ---- everything under water carries its own light, moving as the surface does
  const drowned = <M extends THREE.MeshLambertMaterial>(m: M, sway = '') => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.air = air;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float air; varying vec3 vDeep; varying vec3 vUpward;',
        )
        .replace(
          '#include <project_vertex>',
          `${sway}
          vec4 deep = vec4(transformed, 1.);
          vec3 upward = objectNormal;
          #ifdef USE_INSTANCING
            deep = instanceMatrix * deep; upward = mat3(instanceMatrix) * upward;
          #endif
          vDeep = deep.xyz; vUpward = normalize(upward);
          #include <project_vertex>`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float air; varying vec3 vDeep; varying vec3 vUpward; ${NOISE}
          float net(vec2 p){
            p += (vec2(cloud(p * 1.3 + air * .16)) - .5) * vec2(.9, -.7);
            float a = abs(cloud(p * 3.1 + air * .2) - .5), b = abs(cloud(p * 4.3 - air * .24 + 5.) - .5);
            return pow(1. - min(1., min(a, b) * 5.), 3.);
          }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `{
            float under = clamp((${TANK.water.toFixed(2)} - vDeep.y) / ${(TANK.water - TANK.foot).toFixed(2)}, 0., 1.);
            float light = net(vDeep.xz * 1.1 + vDeep.y * vec2(.5, .3) + vDeep.xy * .5);
            vec3 lit = diffuseColor.rgb * (.24 + .24 * max(0., vUpward.y) + light * mix(1.15, .4, under) * vec3(.5, 1., .95));
            lit *= mix(vec3(1.), vec3(.3, .66, .66), under * .72 + .16);
            float sunk = step(vDeep.y, ${TANK.water.toFixed(2)});
            outgoingLight = mix(outgoingLight * .6, outgoingLight * vec3(.22, .36, .36) + lit, sunk);
            // What stands further back fades into the water.
            outgoingLight = mix(vec3(.01, .06, .066), outgoingLight, 1. - sunk + sunk * mix(.62, 1., clamp(vDeep.z / ${TANK.deep.toFixed(2)}, 0., 1.)));
          }
          #include <opaque_fragment>`,
        );
    };
    return m;
  };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const one = new THREE.Mesh(g, m);
    one.position.set(x, y, z);
    group.add(one);
    return one;
  };

  // ---- the brick behind it
  const sharp = coarse ? 170 : 300,
    course = 0.075,
    long = 0.235,
    WIDE = long * 8,
    TALL = course * 16;
  const bricks = picture(WIDE * sharp, TALL * sharp, (x) => {
    x.scale(sharp, sharp);
    x.fillStyle = '#6f675b';
    x.fillRect(0, 0, WIDE, TALL);
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 9; i++) {
        const k = dice(700 + j * 31 + ((i + 8) % 8) * 7),
          bx = (i + (j % 2) / 2) * long + 0.005 + k() * 0.003,
          by = j * course + 0.005 + k() * 0.002,
          w = long - 0.011 - k() * 0.003,
          h = course - 0.011;
        x.fillStyle = `hsl(${8 + k() * 13} ${34 + k() * 20}% ${25 + k() * 16}%)`;
        x.beginPath();
        x.roundRect(bx, by, w, h, 0.006);
        x.fill();
        for (let q = 0; q < 34; q++) {
          x.fillStyle =
            k() < 0.55 ? `rgba(24,14,10,${k() * 0.4})` : `rgba(214,176,140,${k() * 0.24})`;
          x.fillRect(
            bx + k() * w * 0.95,
            by + k() * h * 0.85,
            0.002 + k() * 0.016,
            0.002 + k() * 0.007,
          );
        }
        x.fillStyle = 'rgba(255,220,190,.14)';
        x.fillRect(bx + 0.003, by, w - 0.006, 0.004);
        x.fillStyle = 'rgba(0,0,0,.3)';
        x.fillRect(bx + 0.003, by + h - 0.005, w - 0.006, 0.005);
      }
  });
  bricks.wrapS = bricks.wrapT = THREE.RepeatWrapping;
  bricks.repeat.set(1 / WIDE, 1 / TALL);
  const laid = drowned(new THREE.MeshLambertMaterial({ map: bricks }));
  add(
    metres(
      new THREE.PlaneGeometry(HALF * 2, TANK.top + 0.5).translate(0, (TANK.top + 0.5) / 2, 0.004),
    ),
    laid,
  );
  // The same brick along both ends of the aquarium.
  for (const side of [-1, 1]) {
    const g = metres(
      new THREE.PlaneGeometry(TANK.deep, TANK.top - TANK.foot)
        .rotateY((-side * Math.PI) / 2)
        .translate(side * (HALF - 0.004), (TANK.top + TANK.foot) / 2, TANK.deep / 2),
    );
    add(g, laid);
  }

  // ---- the bed: sand, stones broken from the same rock, and grass
  const bedAt = (x: number, z: number) =>
      TANK.foot + 0.09 + rough(x * 1.4, z * 2 + 4, 3) * 0.13 + (1 - z / TANK.deep) * 0.12,
    bed = new THREE.PlaneGeometry(HALF * 2, TANK.deep, coarse ? 90 : 160, 14).rotateX(-Math.PI / 2);
  bed.translate(0, 0, TANK.deep / 2);
  {
    const p = bed.attributes.position,
      shade = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      p.setY(i, bedAt(x, z));
      c.setHex(0xc9b48a).multiplyScalar(0.72 + 0.5 * cloud(x * 30, z * 30));
      shade.set([c.r, c.g, c.b], i * 3);
    }
    bed.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    bed.computeVertexNormals();
  }
  const plainly = drowned(new THREE.MeshLambertMaterial({ vertexColors: true }));
  add(bed, plainly);
  // The sand seen from the side, against the glass.
  {
    const s = new THREE.Shape().moveTo(-HALF, TANK.foot);
    for (let i = 0; i <= 120; i++) {
      const x = (i / 60 - 1) * HALF;
      s.lineTo(x, bedAt(x, TANK.deep));
    }
    s.lineTo(HALF, TANK.foot);
    const g = new THREE.ShapeGeometry(s),
      count = g.attributes.position.count,
      shade = new Float32Array(count * 3);
    c.setHex(0xa8946c);
    for (let i = 0; i < count; i++) shade.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    add(g, plainly, 0, 0, TANK.deep - 0.012);
  }
  const boulders: THREE.BufferGeometry[] = [];
  const boulder = (x: number, z: number, r: number, tall: number) => {
    const g = new THREE.IcosahedronGeometry(1, r < 0.1 ? 2 : coarse ? 4 : 7),
      p = g.attributes.position,
      shade = new Float32Array(p.count * 3),
      s = roll() * 40,
      v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const k =
        0.6 +
        rough(v.x * 2.6 + s, v.y * 1.1 + v.z * 2.3 + s, 4) * 0.8 -
        0.3 *
          (1 - Math.abs(Math.sin(v.x * 5 + v.z * 4 + s + cloud(v.y * 2 + s, v.x * 2) * 3))) ** 3;
      v.multiplyScalar(k);
      p.setXYZ(
        i,
        x + v.x * r,
        bedAt(x, z) - 0.04 + (v.y * 0.5 + 0.35) * tall,
        z + v.z * Math.min(r * 0.8, 0.2),
      );
      c.copy(grey)
        .lerp(soot, 0.35 + 0.5 * (1 - step(k, 0.62, 0.9)))
        .lerp(pale, step(k, 0.85, 1.25) * 0.5)
        .lerp(moss, step(v.y, 0.1, 0.5) * 0.55 * cloud(v.x * 6 + s, v.z * 6));
      shade.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    boulders.push(g);
  };
  for (const [x, r, tall] of [
    [-2.75, 0.42, 1.02],
    [-2.2, 0.26, 0.5],
    [-1.35, 0.17, 0.26],
    [-0.35, 0.22, 0.34],
    [0.75, 0.3, 0.62],
    [1.25, 0.19, 0.34],
    [2.1, 0.24, 0.42],
    [2.75, 0.4, 0.86],
  ])
    boulder(x, 0.26 + roll() * 0.16, r, tall);
  for (let i = 0; i < 26; i++)
    boulder(
      (roll() * 2 - 1) * (HALF - 0.1),
      0.2 + roll() * 0.5,
      0.03 + roll() * 0.06,
      0.05 + roll() * 0.07,
    );
  add(mergeGeometries(boulders)!, plainly);

  const blades = coarse ? 260 : 560,
    blade = new THREE.PlaneGeometry(0.014, 1, 1, 8).translate(0, 0.5, 0),
    o = new THREE.Object3D(),
    meadow = new THREE.InstancedMesh(
      blade,
      drowned(
        new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
        `float tip = position.y * position.y;
         float own = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 5.;
         transformed.x += (sin(air * .55 + own) * 3.4 + sin(air * .9 + own * 2.1) * 1.4) * .02 * tip;
         transformed.z += sin(air * .47 + own * 1.7) * .035 * tip;
         transformed.x *= 1. - .6 * tip;`,
      ),
      blades,
    );
  const clumps = Array.from({ length: 15 }, () => [
    (roll() * 2 - 1) * (HALF - 0.2),
    0.14 + roll() * 0.5,
    0.3 + roll() * 0.75,
  ]);
  for (let i = 0; i < blades; i++) {
    const [cx, cz, tall] = clumps[i % clumps.length],
      a = roll() * 7,
      r = Math.sqrt(roll()) * 0.22,
      x = THREE.MathUtils.clamp(cx + Math.cos(a) * r, -HALF + 0.06, HALF - 0.06),
      z = THREE.MathUtils.clamp(cz + Math.sin(a) * r * 0.5, 0.08, TANK.deep - 0.1);
    o.position.set(x, bedAt(x, z) - 0.01, z);
    o.rotation.set((roll() - 0.5) * 0.2, (roll() - 0.5) * 1.6, (roll() - 0.5) * 0.3);
    o.scale.set(0.6 + roll() * 0.8, Math.min(1.2, tall * (0.5 + roll() * 0.6)), 1);
    o.updateMatrix();
    meadow.setMatrixAt(i, o.matrix);
    meadow.setColorAt(i, c.setHSL(0.24 + roll() * 0.1, 0.42 + roll() * 0.2, 0.2 + roll() * 0.18));
  }
  meadow.frustumCulled = false;
  group.add(meadow);

  // ---- fish
  const FISH = [
    // Length, height, colour, how many: a shoal of small silver ones, and a few larger ones.
    { long: 0.055, high: 0.3, color: 0x9fd0d6, n: coarse ? 12 : 22 },
    { long: 0.12, high: 0.52, color: 0xe08a2e, n: 5 },
    { long: 0.15, high: 0.62, color: 0xe9e1cf, n: 3 },
    { long: 0.1, high: 0.4, color: 0xb23a2c, n: 5 },
  ];
  const body = (high: number) => {
    const g = new THREE.SphereGeometry(0.5, 18, 12),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 2,
        // Thick behind the head, slender towards the tail.
        k = Math.sqrt(Math.max(0, 1 - x * x)) > 0 ? 0.62 + 0.38 * step(x, -0.9, 0.35) : 1;
      p.setXYZ(i, x * 0.4 + 0.1, p.getY(i) * high * k, p.getZ(i) * high * 0.42 * k);
    }
    g.computeVertexNormals();
    const fin = (points: [number, number][]) => {
        const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b * high)));
        return new THREE.ShapeGeometry(s);
      },
      parts = [
        g.toNonIndexed(),
        fin([
          [-0.26, 0],
          [-0.5, 0.52],
          [-0.42, 0],
          [-0.5, -0.52],
        ]).toNonIndexed(),
        fin([
          [0.16, 0.36],
          [-0.02, 0.74],
          [-0.2, 0.2],
        ]).toNonIndexed(),
        fin([
          [0.05, -0.36],
          [-0.14, -0.66],
          [-0.16, -0.22],
        ]).toNonIndexed(),
      ];
    for (const one of parts) one.deleteAttribute('uv');
    return mergeGeometries(parts)!;
  };
  const shoals = FISH.map(({ long, high, color, n }, kind) => {
    const m = new THREE.InstancedMesh(
      body(high),
      drowned(
        new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
        `float own = instanceMatrix[3].y * 40.;
         transformed.z += sin(air * ${(9 - kind * 1.5).toFixed(1)} + own - position.x * 5.) * .09 * smoothstep(.3, -.5, position.x);`,
      ),
      n,
    );
    const swimmers = Array.from({ length: n }, (_, i) => {
      m.setColorAt(i, c.setHex(color).offsetHSL((roll() - 0.5) * 0.03, 0, (roll() - 0.5) * 0.12));
      // The shoal keeps together; the others go their own way.
      const alone = kind > 0;
      return {
        x: alone ? (roll() - 0.5) * 2.6 : 0.2 + (roll() - 0.5) * 0.7,
        y: alone ? 0.72 + roll() * 0.75 : 1.2 + (roll() - 0.5) * 0.3,
        z: 0.4 + (roll() - 0.5) * (alone ? 0.12 : 0.24),
        wide: alone ? 0.9 + roll() * 0.9 : 1.9,
        deep: 0.1 + roll() * 0.07,
        pace: (alone ? 0.09 + roll() * 0.1 : 0.12) * (alone && roll() < 0.5 ? -1 : 1),
        from: alone ? roll() * 7 : (roll() - 0.5) * 0.5,
        size: long * (0.85 + roll() * 0.3),
      };
    });
    m.frustumCulled = false;
    group.add(m);
    return { m, swimmers };
  });
  const swim = (time: number) => {
    for (const { m, swimmers } of shoals) {
      swimmers.forEach((f, i) => {
        const a = f.from + time * f.pace;
        o.position.set(
          THREE.MathUtils.clamp(f.x + Math.cos(a) * f.wide, -HALF + 0.12, HALF - 0.12),
          f.y + Math.sin(a * 2.3 + i) * 0.07,
          f.z + Math.sin(a) * f.deep,
        );
        const vx = -Math.sin(a) * f.wide * Math.sign(f.pace),
          vz = Math.cos(a) * f.deep * Math.sign(f.pace);
        o.rotation.set(0, Math.atan2(-vz, vx), 0);
        o.scale.setScalar(f.size);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  };
  swim(0);

  // ---- the surface, seen from below as a wrinkled mirror, and from above as water
  const surface = add(
    new THREE.PlaneGeometry(HALF * 2, TANK.deep).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { air },
      vertexShader: `varying vec2 vAt; varying float vFrom; void main(){ vAt = position.xz; vec4 p = modelMatrix * vec4(position, 1.); vFrom = cameraPosition.y - p.y; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `uniform float air; varying vec2 vAt; varying float vFrom; ${NOISE}
        void main(){
          vec2 p = vAt * vec2(5., 9.) + vec2(0., air * .22);
          float w = rough(p + cloud(p * .7 - air * .3) * .8), crest = smoothstep(.5, .74, w);
          vec3 below = mix(vec3(.05, .19, .2), vec3(.62, .82, .8), crest), above = mix(vec3(.03, .1, .1), vec3(.75, .88, .86), crest * .6);
          gl_FragColor = vec4(vFrom < 0. ? below : above, vFrom < 0. ? .8 : .55);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    0,
    TANK.water,
    TANK.deep / 2 - 0.006,
  );
  surface.renderOrder = 2;

  // Shafts of light from above, and air rising from the bed.
  const shafts = add(
    new THREE.PlaneGeometry(HALF * 2, TANK.water - TANK.foot),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { air },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float air; varying vec2 vUv; ${NOISE}
        void main(){
          float x = vUv.x * 13. + (1. - vUv.y) * 1.5, ray = pow(cloud(vec2(x, air * .12)) * .6 + cloud(vec2(x * 2.7, 4. - air * .16)) * .4, 3.);
          gl_FragColor = vec4(vec3(.3, .6, .58) * (ray * pow(vUv.y, 1.4) * .75 + .012), 1.);
        }`,
    }),
    0,
    (TANK.water + TANK.foot) / 2,
    TANK.deep * 0.72,
  );
  shafts.renderOrder = 2;
  const bubbles = coarse ? 40 : 90,
    seeds = new Float32Array(bubbles * 3);
  for (let i = 0; i < bubbles; i++) {
    const vent = [-2.05, 0.98, 2.42][i % 3];
    seeds.set([vent + (roll() - 0.5) * 0.07, roll(), 0.42 + (roll() - 0.5) * 0.08], i * 3);
  }
  const foam = new THREE.BufferGeometry();
  foam.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const rising = new THREE.Points(
    foam,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { air, high: { value: 1 } },
      vertexShader: `uniform float air, high; void main(){
        float t = fract(position.y + air * .13);
        vec3 p = vec3(position.x + sin(air * 2.4 + position.y * 40.) * .02 * t, mix(${(TANK.foot + 0.25).toFixed(2)}, ${TANK.water.toFixed(2)}, t), position.z);
        vec4 q = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = max(1.5, high * (.006 + .008 * fract(position.y * 17.)) * (.7 + t * .5) / -q.z); gl_Position = projectionMatrix * q; }`,
      fragmentShader: `void main(){ vec2 p = gl_PointCoord - .5; float r = length(p) * 2.; if (r > 1.) discard;
        gl_FragColor = vec4(.8, .95, .93, smoothstep(.55, .95, r) * .5 + smoothstep(.35, 0., length(p - vec2(-.16, -.18)) * 2.) * .7); }`,
    }),
  );
  rising.frustumCulled = false;
  rising.renderOrder = 2;
  rising.onBeforeRender = (renderer, _s, camera) => {
    (rising.material as THREE.ShaderMaterial).uniforms.high.value =
      renderer.getDrawingBufferSize(new THREE.Vector2()).y *
      (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] *
      0.5;
  };
  group.add(rising);

  // ---- the glass in front, its polished rim, and the plinth of dark stone it stands on
  const glass = new THREE.MeshStandardMaterial({
      color: 0xbfe0da,
      roughness: 0.05,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
    }),
    rim = new THREE.MeshStandardMaterial({
      color: 0x9ccfc0,
      emissive: 0x2c6a5c,
      emissiveIntensity: 0.8,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
    }),
    brass = new THREE.MeshStandardMaterial({ color: 0xa88548, roughness: 0.3, metalness: 0.9 }),
    plinth = new THREE.MeshStandardMaterial({ color: 0x1a1b1a, roughness: 0.25 });
  add(
    new THREE.PlaneGeometry(HALF * 2, TANK.top - TANK.foot),
    glass,
    0,
    (TANK.top + TANK.foot) / 2,
    TANK.deep,
  ).renderOrder = 6;
  add(
    new THREE.BoxGeometry(HALF * 2, 0.012, 0.02),
    rim,
    0,
    TANK.top,
    TANK.deep - 0.008,
  ).renderOrder = 6;
  add(
    new THREE.BoxGeometry(HALF * 2, TANK.foot, TANK.deep + 0.03),
    plinth,
    0,
    TANK.foot / 2,
    TANK.deep / 2 + 0.015,
  );
  add(
    new THREE.BoxGeometry(HALF * 2, 0.022, 0.012),
    brass,
    0,
    TANK.foot + 0.005,
    TANK.deep + 0.026,
  );

  // Too fine to be made out upside down in the floor: left out of its reflection.
  for (const one of [flow, strands, meadow, surface, shafts, rising, ...shoals.map(({ m }) => m)])
    one.layers.set(1);
  group.traverse((o) => {
    if (((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.air)
      o.layers.set(1);
  });
  return {
    group,
    swim,
    shiny: [
      [glass, 1.4],
      [rim, 0.6],
      [brass, 0.8],
      [plinth, 0.5],
      [rock, 0.12],
    ] as [THREE.MeshStandardMaterial, number][],
    /** A lamp here lights both the rock and the water. */
    lamp: new THREE.Vector3(0.2, TANK.top + 1.25, BACK + LIP + 1.25),
  };
}
