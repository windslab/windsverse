// The café from Windstopia on its own: no island, hills or street, only the building and its garden
// on the plain page, in the light of the hour. One looks at it from the street and sways half a turn round it,
// from the left side to the right; the back is never seen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createSoftLook, plainSurface, toonify } from '@/lib/toon';
import { retextureCafe } from '@/lib/cafe-retexture';
import { prepareCafeBarWorkspace } from '@/lib/cafe-bar-workspace';
import { dayAt } from './day';
import type { Cat } from './cat';
import { finish, underRoof } from './finish';
import { mirrors } from './mirror';
import { pondLife } from './pond';

/** The street side, where one starts, and how far one may go to either side of it. */
const FRONT = (-82 * Math.PI) / 180,
  HALF = Math.PI / 2;
const { lerp, clamp } = THREE.MathUtils;
/** How high one stands, in radians over the ground, and how close one may come. */
const UP = 0.3,
  CLOSEST = 9;
/** Seconds for the walk from one side to the other and back. */
const ROUND = 64;

export type CafeStage = Awaited<ReturnType<typeof cafeStage>>;

export async function cafeStage(canvas: HTMLCanvasElement, reduced: boolean) {
  const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(30, 1, 0.5, 80),
    look = createSoftLook(renderer, {
      taps: coarse ? 6 : 10,
      samples: coarse ? 2 : 4,
      ink: 1.25,
    });

  const paper = new THREE.Color();
  scene.background = paper;

  const ambient = new THREE.HemisphereLight('#fff5e5', '#9b8572', 1.8),
    sun = new THREE.DirectionalLight('#ffe5bb', 2.1),
    fill = new THREE.DirectionalLight('#fff4e6', 0.7),
    // So that the long wall on the right is as white as the rest.
    flank = new THREE.DirectionalLight('#fffaf2', 0),
    moon = new THREE.DirectionalLight('#aabbd2', 0);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {
    left: -9,
    right: 9,
    top: 9,
    bottom: -9,
    near: 1,
    far: 45,
  });
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.0004;
  fill.position.set(-8, 7, -6);
  flank.position.set(1, 3, 10);
  moon.position.set(-7, 9, 5);
  scene.add(ambient, sun, fill, flank, moon);

  const gltf = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync('/situs/kafe.glb?v=6'),
    model = gltf.scene;
  // The packed numbers are spelled out again: the staff aisle is cut from plain ones.
  model.traverse((node) => {
    const shape = (node as THREE.Mesh).geometry;
    for (const name of ['normal', 'color']) {
      const packed = shape?.getAttribute(name);
      if (!packed) continue;
      const plain = new Float32Array(packed.count * 3);
      for (let i = 0; i < packed.count; i++)
        plain.set([packed.getX(i), packed.getY(i), packed.getZ(i)], i * 3);
      shape.setAttribute(name, new THREE.BufferAttribute(plain, 3));
    }
  });
  toonify(model);
  retextureCafe(model);
  finish(model);
  const named = (name: string) =>
    model.getObjectByName(name) ||
    model.getObjectByName(name.replaceAll('.', '').replaceAll(' ', '_'));
  const wind = { value: 0 };
  /** Only leaves stir. Those in pots know how far they are from their root and bend from there. */
  const sway = (material: THREE.Material, crown: boolean) => {
    const one = plainSurface(material.clone());
    one.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = wind;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float windTime;\nvarying highp vec3 vSpot;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float far = 1.0 - uv.y, own = uv.x * 40.0;
          transformed.x += far * 0.022 * (sin(windTime * 1.5 + own) + 0.4 * sin(windTime * 3.1 + own * 2.0));
          transformed.z += far * 0.018 * cos(windTime * 1.2 + own * 1.7);
          vSpot = (modelMatrix * vec4(position, 1.0)).xyz;
          transformed.y += far * 0.012 * sin(windTime * 1.9 + own);`,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 0.3;',
      );
      if (!crown)
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying highp vec3 vSpot;' + underRoof)
          .replace(
            '#include <lights_fragment_begin>',
            THREE.ShaderChunk.lights_fragment_begin.replace(
              'getPointLightInfo( pointLight, geometryPosition, directLight );',
              `getPointLightInfo( pointLight, geometryPosition, directLight );
              directLight.color *= underRoof(vSpot);`,
            ),
          );
      // The crown of the tree is lit as one round shape, whichever side of a leaf one sees.
      if (crown)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;',
        );
    };
    one.customProgramCacheKey = () => 'situs-wind-' + crown;
    return one;
  };
  model.updateMatrixWorld(true);
  const bulbs: THREE.Mesh[] = [];
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = mesh.receiveShadow = true;
    const label = mesh.name.toLowerCase(),
      clear = (m: THREE.Material) => {
        const glass = m as THREE.MeshPhysicalMaterial;
        glass.transmission = 0;
        glass.transparent = true;
        glass.opacity = 0.22;
        glass.roughness = 0.07;
        glass.depthWrite = false;
        glass.needsUpdate = true;
      };
    for (const m of [mesh.material].flat()) {
      if (((m as THREE.MeshPhysicalMaterial).transmission ?? 0) > 0) clear(m);
      if (m.name === 'WS_Warm_Bulb' && !bulbs.includes(mesh)) bulbs.push(mesh);
    }
    if (label.startsWith('kaca')) {
      [mesh.material].flat().forEach(clear);
      mesh.castShadow = false;
    }
    if (/^(tanaman|pasui)/.test(label))
      mesh.material = sway(mesh.material as THREE.Material, /^pasui/.test(label));
  });
  // The same size and place as in the game: ten across, the middle of its floors at the origin.
  const bounds = new THREE.Box3();
  for (const name of [
    'floor lantai 1',
    'floor lantai 2',
    'Area bar',
    'mesin kopi',
    'kursi take away',
    'kursi indoor 1',
  ]) {
    const part = named(name);
    if (part) bounds.union(new THREE.Box3().setFromObject(part));
  }
  const centre = bounds.getCenter(new THREE.Vector3()),
    extent = bounds.getSize(new THREE.Vector3()),
    scale = 10 / Math.max(extent.x, extent.y, extent.z, 1);
  model.scale.setScalar(scale);
  model.position.set(-centre.x * scale, -bounds.min.y * scale, -centre.z * scale);
  const cafe = new THREE.Group();
  cafe.add(model);
  scene.add(cafe);
  cafe.updateMatrixWorld(true);
  // The staff aisle is cut out of the counter; what never reaches into it waits outside.
  const aside = model.children.filter((o) =>
    /^(tanaman|pasui|ranting|sirap|benda|lampu|teleskop|isi|batu|neon|pahat)/i.test(o.name),
  );
  model.remove(...aside);
  prepareCafeBarWorkspace(model);
  model.add(...aside);

  const glass = mirrors(
    scene,
    camera,
    ['cermin1', 'cermin2'].map((name) => named(name) as THREE.Mesh | undefined),
    coarse,
  );
  const pond = named('Kolam ikan') as THREE.Mesh | undefined;
  const water = pond?.isMesh ? pondLife(scene, pond) : undefined;

  // ---- what gives light in the evening ----
  const lights: { light: THREE.PointLight; by: number }[] = [],
    lamp = (x: number, y: number, z: number, by: number, far: number) => {
      const light = new THREE.PointLight('#ffcf98', 0, far, 2);
      light.position.set(x, y, z);
      scene.add(light);
      lights.push({ light, by });
    },
    /** In the numbers of the model itself (Blender: to the back, to the left, up). */
    at = (x: number, y: number, z: number) => model.localToWorld(new THREE.Vector3(x, z, -y)),
    glowAt = (x: number, y: number, z: number, by: number, far: number) =>
      lamp(...at(x, y, z).toArray(), by, far);
  glowAt(-2.9, 1.6, 1.9, 2.6, 4.6); // the strings over the courtyard
  glowAt(-1.55, 2.0, 1.75, 2.4, 4);
  glowAt(-0.8, 3.4, 1.95, 2.8, 4.8);
  glowAt(-3.95, -3.6, 1.75, 4.6, 3.6); // in the box
  glowAt(1.2, -3.8, 1.6, 3.6, 4.6); // the room below and the room above
  glowAt(1.5, -3.8, 3.5, 3.8, 4.8);
  glowAt(-3.0, -3.4, 3.9, 3.2, 4.4); // the terrace
  glowAt(1.35, -1.35, 2.1, 3.4, 4.2); // the tree and the stairs
  glowAt(-3.7, -0.7, 4.9, 6, 7); // the lamp on the pole, and the ones on the pavement
  glowAt(-6.0, -3.3, 1.15, 1.9, 3.6);
  glowAt(-6.0, -0.3, 1.15, 1.7, 3.6);
  glowAt(-2.9, 4.9, 1.2, 2.2, 3.8); // the pond, from the lamp on the wall beside it
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const g = dot.getContext('2d')!,
    grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,236,200,1)');
  grad.addColorStop(0.35, 'rgba(255,214,160,0.45)');
  grad.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const halo = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(dot),
    color: '#ffcf8a',
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0,
  });
  // Pools of light on walls and stones under the small lamps, laid on like paint.
  const washes = new THREE.MeshBasicMaterial({
    map: halo.map,
    color: '#ffc37a',
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const wash = (p: THREE.Vector3, out: THREE.Vector3, wide: number, high: number) => {
    const one = new THREE.Mesh(new THREE.PlaneGeometry(wide * scale, high * scale), washes);
    one.position.copy(p);
    one.lookAt(p.clone().add(out));
    one.renderOrder = 1;
    scene.add(one);
  };
  const toRight = new THREE.Vector3(0, 0, 1),
    toLeft = new THREE.Vector3(0, 0, -1),
    toStreet = new THREE.Vector3(-1, 0, 0),
    upwards = new THREE.Vector3(0, 1, 0);
  wash(at(-3.07, -5.02, 1.42), toRight, 1.5, 1.1);
  wash(at(2.3, -5.03, 1.4), toRight, 1.3, 1.3);
  wash(at(-0.35, 5.78, 1.0), toLeft, 1.3, 1.2);
  wash(at(-1.08, -4.82, 3.62), toStreet, 0.5, 0.9);
  wash(at(-1.08, -3.0, 3.62), toStreet, 0.4, 0.9);
  for (const [x, y, z, wide] of [
    [-5.62, -4.77, 0.54, 1.5],
    [-5.62, -1.58, 0.54, 1.5],
    [-5.62, 0.8, 0.54, 1.5],
  ])
    wash(at(x, y, z), upwards, wide, wide);
  // One halo for every bulb: the bulbs are merged into a few meshes, so their corners are grouped.
  const found: THREE.Vector3[] = [],
    v = new THREE.Vector3();
  for (const mesh of bulbs) {
    const p = mesh.geometry.getAttribute('position'),
      cells = new Map<string, { sum: THREE.Vector3; n: number }>();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      const key = v
          .toArray()
          .map((n) => Math.round(n / (0.09 * scale)))
          .join(),
        cell = cells.get(key) ?? { sum: new THREE.Vector3(), n: 0 };
      cell.sum.add(v);
      cell.n++;
      cells.set(key, cell);
    }
    for (const { sum, n } of cells.values()) {
      const c = sum.divideScalar(n);
      if (!found.some((o) => o.distanceTo(c) < 0.12 * scale)) found.push(c);
    }
  }
  for (const c of found) {
    const one = new THREE.Sprite(halo);
    one.position.copy(c);
    one.scale.setScalar(0.4 * scale);
    scene.add(one);
  }
  // The logo is ink on the sign or the wall itself: only its dark parts are laid on.
  const inked = new Set<THREE.Material>();
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !/^(untitled|pahat)/i.test(mesh.name)) return;
    mesh.castShadow = false;
    mesh.renderOrder = 2;
    for (const m of [mesh.material].flat()) {
      if (inked.has(m)) continue;
      inked.add(m);
      m.transparent = true;
      m.depthWrite = false;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -4;
      const carved = /^pahat/i.test(mesh.name),
        before = m.onBeforeCompile;
      m.onBeforeCompile = (shader, by) => {
        before.call(m, shader, by);
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <map_fragment>',
          carved
            ? // Cut into the concrete: in shade under the upper edge, light on the lower one.
              `float deep = 0.0, over = 0.0, under = 0.0;
          #define CUT(at) (1.0 - smoothstep(0.2, 0.7, dot(texture2D(map, at).rgb, vec3(0.333)))) * texture2D(map, at).a
          deep = CUT(vMapUv); over = CUT(vMapUv + vec2(0.0, 0.0035)); under = CUT(vMapUv - vec2(0.0, 0.0035));
          float lip = under * (1.0 - deep);
          diffuseColor.rgb = mix(mix(vec3(0.34, 0.325, 0.29), vec3(0.12, 0.115, 0.1), 1.0 - over), vec3(1.0), lip);
          diffuseColor.a = max(deep * 0.92, lip * 0.8);`
            : `#include <map_fragment>
          diffuseColor.a *= 1.0 - smoothstep(0.2, 0.7, dot(diffuseColor.rgb, vec3(0.333)));
          diffuseColor.rgb = vec3(0.012);`,
        );
      };
      m.customProgramCacheKey = () => (carved ? 'situs-carved' : 'situs-ink');
      m.needsUpdate = true;
    }
  });
  // The box round the logo over the fence is lit from within.
  const boxes: THREE.MeshToonMaterial[] = [],
    logo = named('Untitled_Artwork.001');
  if (logo) {
    const spot = new THREE.Box3().setFromObject(logo).getCenter(new THREE.Vector3()),
      long = new THREE.Box3().setFromObject(logo).getSize(v).length();
    model.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || mesh === logo || mesh.parent === logo) return;
      const box = new THREE.Box3().setFromObject(mesh);
      if (box.getSize(v).length() > long * 2.5 || !box.expandByScalar(0.08).containsPoint(spot))
        return;
      const light = (m: THREE.Material) => {
        const white = m as THREE.MeshToonMaterial;
        if (!white.isMeshToonMaterial || white.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.4) return m;
        const lit = white.clone();
        lit.emissive.set('#ffe7bd');
        boxes.push(lit);
        return lit;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(light)
        : light(mesh.material);
    });
  }
  // A soft pool of shade under everything, so that it stands on the page instead of floating.
  const site = new THREE.Box3().setFromObject(model),
    middle = site.getCenter(new THREE.Vector3()),
    wide = site.getSize(new THREE.Vector3()),
    shade = new THREE.Mesh(
      new THREE.PlaneGeometry(wide.x * 1.25, wide.z * 1.25),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: { dark: { value: 0.4 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform float dark; void main(){ vec2 p = abs(vUv - 0.5) * 2.0; float d = length(max(p - 0.5, 0.0)) / 0.5; gl_FragColor = vec4(0.006, 0.007, 0.006, dark * pow(1.0 - min(d, 1.0), 2.0)); }`,
      }),
    );
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(middle.x, site.min.y - 0.02, middle.z);
  scene.add(shade);

  // The three wires on the concrete pole run along the street and fade out on both sides.
  const arm = named('Cube.012');
  if (arm) {
    const box = new THREE.Box3().setFromObject(arm),
      wire = new THREE.MeshBasicMaterial({
        color: '#2b2f2e',
        transparent: true,
        depthWrite: false,
      });
    wire.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vAlong;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = position.z;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vAlong;')
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(2.0, 5.8, abs(vAlong));',
        );
    };
    for (const [i, share] of [0.07, 0.5, 0.93].entries()) {
      const at: THREE.Vector3[] = [];
      for (let k = -24; k <= 24; k++) {
        const d = Math.abs(k) / 48,
          sag = (4.6 + i * 0.5 + (k < 0 ? 0.3 : 0)) * d * (1 - d);
        at.push(new THREE.Vector3(0, -sag, k / 2));
      }
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at), 120, 0.014, 5),
        wire,
      );
      mesh.position.set(
        lerp(box.min.x, box.max.x, share),
        box.max.y + 0.02,
        (box.min.z + box.max.z) / 2,
      );
      scene.add(mesh);
    }
  }

  let hour = 10,
    wantHour = 10,
    turn = -0.62,
    wantTurn = -0.62,
    // It walks by itself from one side to the other and back; `walk` is where it is on that round.
    walk = Math.asin(-0.62),
    walking = !reduced,
    held = false,
    restUntil = 0,
    tilt = UP,
    wantTilt = UP,
    zoom = 1,
    wantZoom = 1,
    width = 1,
    height = 1,
    shadowHour = -1,
    dead = false;
  const ground = new THREE.Color(0xfaf9f5),
    tint = new THREE.Vector3(),
    lift = new THREE.Vector3(),
    target = new THREE.Vector3(),
    shadeDark = (shade.material as THREE.ShaderMaterial).uniforms.dark;

  const light = () => {
    const d = dayAt(hour);
    // It rises at the left of the street front and sets at the right, always a little before it.
    const away = FRONT + lerp(-1.25, 1.25, d.round),
      up = 0.2 + d.height * 1.0;
    sun.position
      .set(Math.sin(away) * Math.cos(up), Math.sin(up), Math.cos(away) * Math.cos(up))
      .multiplyScalar(20);
    sun.color.set('#fff0d8').lerp(new THREE.Color('#ffb066'), d.warm);
    sun.intensity = 2.5 * d.sun;
    moon.intensity = 0.55 * d.night;
    const day = 1 - d.night;
    ambient.color
      .set('#8d9ccc')
      .lerp(new THREE.Color('#fff5e5'), day)
      .lerp(new THREE.Color('#ffd0a4'), d.warm * 0.45);
    ambient.groundColor.set('#3a3d52').lerp(new THREE.Color('#9b8572'), day);
    ambient.intensity = 0.5 + 1.3 * day - 0.3 * d.warm;
    fill.intensity = 0.16 + 0.5 * day;
    flank.intensity = 0.9 * day;
    for (const { light: one, by } of lights) one.intensity = by * 2.6 * d.lamps;
    halo.opacity = 0.9 * d.lamps;
    washes.opacity = 0.5 * d.lamps;
    if (water) water.surface.emissiveIntensity = 0.3 * d.lamps;
    for (const m of boxes) m.emissiveIntensity = 1.5 * d.lamps;
    shadeDark.value = 0.3 + 0.25 * d.night;
    renderer.toneMappingExposure = 1.0 + 0.14 * day;
    tint
      .set(1.02, 1, 0.96)
      .lerp(target.set(1.09, 0.96, 0.84), d.warm)
      .lerp(target.set(0.9, 0.95, 1.08), d.night);
    lift
      .set(0.03, 0.035, 0.04)
      .lerp(target.set(0.05, 0.03, 0.035), d.warm)
      .lerp(target.set(0.012, 0.018, 0.035), d.night);
    look.setGrade(tint, lift, 1.22 - 0.14 * d.night);
    if (Math.abs(hour - shadowHour) > 0.08) {
      shadowHour = hour;
      renderer.shadowMap.needsUpdate = true;
    }
  };
  const base = new THREE.Vector3(),
    focus = new THREE.Vector3(),
    wantFocus = new THREE.Vector3(),
    room = new THREE.Box3(
      new THREE.Vector3(site.min.x, site.min.y, site.min.z),
      new THREE.Vector3(site.max.x, 7, site.max.z),
    ),
    ray = new THREE.Raycaster(),
    across = new THREE.Vector3(),
    upward = new THREE.Vector3();
  const frame = () => {
    const narrow = width / height < 0.9,
      away = FRONT + turn * HALF,
      // Far enough for the whole site, wherever one stands.
      side = Math.abs(turn),
      whole = narrow
        ? lerp(34, 37, side)
        : lerp(20, 23, side) * Math.max(1, 1.5 / (width / height)),
      near = THREE.MathUtils.smoothstep(zoom, 1, 1.9);
    base.set(middle.x, narrow ? 2.1 : 2.3, middle.z);
    target.lerpVectors(base, focus, near);
    camera.position
      .set(Math.sin(away) * Math.cos(tilt), Math.sin(tilt), Math.cos(away) * Math.cos(tilt))
      .multiplyScalar(whole / zoom)
      .add(target);
    camera.position.y = Math.max(camera.position.y, 0.25);
    camera.lookAt(target);
    // The words stand at the left, or above on a phone: the café makes room for them, until one
    // comes closer.
    camera.setViewOffset(
      width,
      height,
      narrow ? 0 : -width * 0.17 * (1 - near),
      -height * (narrow ? 0.13 : 0.06) * (1 - near),
      width,
      height,
    );
  };
  /** The spot of the café under a point of the canvas (-1 to 1 both ways). */
  const spotAt = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    const hit = ray
      .intersectObject(model, true)
      .find(({ object }) => object.visible && !/^kaca/i.test(object.name));
    return hit?.point;
  };
  // The cat comes once the café stands there, so that nobody waits for it.
  let cat: Cat | undefined;
  const callCat = () =>
    import('./cat')
      .then(({ createCat }) => createCat(model, reduced))
      .then((one) => {
        if (dead) one.dispose();
        else cat = one;
      })
      .catch((error) => console.warn('The cat stays away:', error));
  const waiting = setTimeout(callCat, 600);
  let before = 0;
  const api = {
    /** Draws one picture. `t` in seconds. */
    draw(t: number) {
      if (dead) return;
      const dt = Math.min(0.1, Math.max(0, t - before)),
        ease = (k: number) => (reduced ? 1 : 1 - Math.exp(-dt * k));
      before = t;
      hour += (wantHour - hour) * ease(5);
      if (Math.abs(wantHour - hour) < 0.004) hour = wantHour;
      if (walking && !held && wantZoom < 1.05 && t > restUntil) {
        walk += (dt * Math.PI * 2) / ROUND;
        wantTurn = Math.sin(walk);
      } else {
        // From here it goes on later, in the direction it was going.
        const there = Math.asin(clamp(wantTurn, -1, 1));
        walk = Math.cos(walk) >= 0 ? there : Math.PI - there;
        if (held || wantZoom >= 1.05) restUntil = t + 3;
      }
      turn += (wantTurn - turn) * ease(7);
      tilt += (wantTilt - tilt) * ease(7);
      zoom *= Math.pow(wantZoom / zoom, ease(7));
      focus.lerp(wantFocus, ease(7));
      wind.value = reduced ? 0 : t;
      water?.move(wind.value);
      cat?.move(dt);
      paper.lerp(ground, ease(5));
      glass.next();
      light();
      frame();
      look.render(scene, camera);
    },
    /** Whether it walks round by itself. */
    setWalking(on: boolean) {
      walking = on;
      restUntil = 0;
    },
    hold(on: boolean) {
      held = on;
    },
    /** Walk round, and when close also look from higher or lower. In shares of the screen. */
    drag(dx: number, dy: number) {
      const slow = 1 / Math.sqrt(wantZoom);
      wantTurn = clamp(wantTurn - dx * 2.2 * slow, -1, 1);
      if (wantZoom > 1.05) wantTilt = clamp(wantTilt + dy * 1.6 * slow, 0.04, 1.25);
    },
    /** Shift what one looks at, in shares of the screen. */
    shift(dx: number, dy: number) {
      if (wantZoom <= 1.05) return;
      const high = 2 * camera.position.distanceTo(target) * Math.tan((camera.fov * Math.PI) / 360);
      camera.matrixWorld.extractBasis(across, upward, new THREE.Vector3());
      wantFocus
        .addScaledVector(across, -dx * high * (width / height))
        .addScaledVector(upward, dy * high);
      room.clampPoint(wantFocus, wantFocus);
    },
    /** Comes closer or steps back; with a point of the canvas, towards what is there. */
    zoomBy(by: number, x?: number, y?: number) {
      const first = wantZoom < 1.05;
      if (by > 1 && (first || x !== undefined)) {
        // Without a point: the middle of the café.
        const mid = base.clone().project(camera),
          spot = spotAt(x ?? mid.x, y ?? mid.y);
        if (spot) wantFocus.copy(spot);
        else if (first) wantFocus.copy(base);
        if (first) focus.copy(wantFocus);
      }
      wantZoom = clamp(wantZoom * by, 1, CLOSEST);
      if (wantZoom < 1.05) wantTilt = UP;
      return wantZoom;
    },
    /** Back to the whole café. */
    home() {
      wantZoom = 1;
      wantTilt = UP;
    },
    setHour(to: number) {
      wantHour = to < 5 ? 24 : to;
    },
    setGround([r, g, b]: [number, number, number]) {
      ground.setRGB(r, g, b, THREE.SRGBColorSpace);
    },
    resize() {
      width = canvas.clientWidth || 1;
      height = canvas.clientHeight || 1;
      const budget = coarse ? 900_000 : 1_700_000;
      renderer.setPixelRatio(
        Math.min(devicePixelRatio || 1, coarse ? 1.6 : 1.75, Math.sqrt(budget / (width * height))),
      );
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    dispose() {
      dead = true;
      clearTimeout(waiting);
      cat?.dispose();
      look.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const m of [mesh.material ?? []].flat()) {
          for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
          m.dispose();
        }
      });
      glass.dispose();
      renderer.dispose();
    },
  };
  api.resize();
  return api;
}
