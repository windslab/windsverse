// The café from Windstopia on its own: no island, hills or street, only the building and its garden
// on the plain page, in the light of the hour. One looks at it from the street and sways half a turn round it,
// from the left side to the right; the back is never seen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createSoftLook, plainSurface, toonify } from '@/lib/toon';
import { retextureCafe } from '@/lib/cafe-retexture';
import { prepareCafeBarWorkspace } from '@/lib/cafe-bar-workspace';
import { createBarRig } from '@/lib/bar-rig';
import { dayAt } from './day';
import { finish } from './finish';
import { mirrors } from './mirror';

/** The street side, where one starts, and how far one may go to either side of it. */
const FRONT = (-82 * Math.PI) / 180,
  HALF = Math.PI / 2;
const { lerp, clamp } = THREE.MathUtils;
const quiet = () => {};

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
    look = createSoftLook(renderer, { taps: coarse ? 6 : 10, samples: coarse ? 2 : 4 });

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
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 45 });
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.0004;
  fill.position.set(-8, 7, -6);
  flank.position.set(1, 3, 10);
  moon.position.set(-7, 9, 5);
  scene.add(ambient, sun, fill, flank, moon);

  const gltf = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync('/situs/kafe.glb?v=1'),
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
  const sway = (material: THREE.Material, potted: boolean) => {
    const one = plainSurface(material.clone()),
      way = potted
        ? `float far = 1.0 - uv.y, own = uv.x * 40.0;
          transformed.x += far * 0.022 * (sin(windTime * 1.5 + own) + 0.4 * sin(windTime * 3.1 + own * 2.0));
          transformed.z += far * 0.018 * cos(windTime * 1.2 + own * 1.7);
          transformed.y += far * 0.012 * sin(windTime * 1.9 + own);`
        : `float s = sin(windTime * 1.7 + position.x * 5.0 + position.z * 7.0) + 0.45 * sin(windTime * 3.3 + position.y * 9.0);
          transformed.x += s * 0.01;
          transformed.z += 0.008 * cos(windTime * 1.4 + position.z * 6.0);`;
    one.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = wind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float windTime;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + way);
    };
    one.customProgramCacheKey = () => 'situs-wind-' + potted;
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
    if (/^(tanaman|pasui)/.test(label) || /^pasui/.test(mesh.parent?.name.toLowerCase() ?? '')) {
      const potted = label.startsWith('tanaman');
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((m) => sway(m, potted))
        : sway(mesh.material, potted);
    }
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
  prepareCafeBarWorkspace(model);
  const bar = createBarRig(model, {
    sound: quiet,
    add: quiet,
    cup: quiet,
    ice: quiet,
    chooseShot: quiet,
    hint: quiet,
    swap: quiet,
    pouring: quiet,
  } as unknown as Parameters<typeof createBarRig>[1]);
  toonify(bar.group, (_, m) => !!m.userData.live);

  const glass = mirrors(
    scene,
    camera,
    ['cermin1', 'cermin2'].map((name) => named(name) as THREE.Mesh | undefined),
    coarse,
  );
  const pond = named('Kolam ikan') as THREE.Mesh | undefined;
  if (pond?.isMesh)
    pond.material = new THREE.MeshPhysicalMaterial({
      color: 0x72b4b4,
      roughness: 0.13,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      clearcoat: 1,
    });

  // ---- what gives light in the evening ----
  const lights: { light: THREE.PointLight; by: number }[] = [],
    lamp = (x: number, y: number, z: number, by: number, far: number) => {
      const light = new THREE.PointLight('#ffcf98', 0, far, 2);
      light.position.set(x, y, z);
      scene.add(light);
      lights.push({ light, by });
    },
    over = (name: string, by: number, far: number, up: number) => {
      const part = named(name);
      if (!part) return;
      const box = new THREE.Box3().setFromObject(part),
        c = box.getCenter(new THREE.Vector3());
      lamp(c.x, box.max.y + up, c.z, by, far);
    };
  over('Lampu gantung', 2.4, 4, -0.5);
  over('lampu gantung 2', 2.4, 4, -0.5);
  over('Area bar', 5, 4.5, -0.45);
  over('meja 1', 3, 4.2, 1.25);
  over('meja 2', 3, 4.2, 1.25);
  over('meja atas 1', 3.4, 4.6, 1.1);
  over('meja atas 2', 3.4, 4.6, 1.1);
  over('meja 3', 2.4, 4.2, 1.3);
  over('meja 6', 2.4, 4.2, 1.3);
  over('WS_Courtyard_Tree_Root', 2, 5, 1.5);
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
  for (const at of found.slice(0, 90)) {
    const one = new THREE.Sprite(halo);
    one.position.copy(at);
    one.scale.setScalar(0.4 * scale);
    scene.add(one);
  }
  // The signs with the logo are lit from behind.
  const signs: THREE.MeshBasicMaterial[] = [];
  for (const name of ['Untitled_Artwork.001', 'Untitled_Artwork.002']) {
    const sign = named(name) as THREE.Mesh | undefined;
    if (!sign?.isMesh) continue;
    sign.geometry.computeBoundingBox();
    const box = sign.geometry.boundingBox!,
      size = box.getSize(new THREE.Vector3()),
      c = box.getCenter(new THREE.Vector3()),
      panel = new THREE.MeshBasicMaterial({
        color: '#ffe2ac',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      back = new THREE.Mesh(new THREE.PlaneGeometry(size.x + 0.065, size.z + 0.055), panel);
    back.rotation.x = -Math.PI / 2;
    back.position.set(c.x, -0.018, c.z);
    sign.add(back);
    signs.push(panel);
  }
  // So does the box round the logo over the fence.
  const boxes: THREE.MeshToonMaterial[] = [],
    logo = named('Untitled_Artwork.001');
  if (logo) {
    const at = logo.getWorldPosition(new THREE.Vector3()),
      long = new THREE.Box3().setFromObject(logo).getSize(v).length();
    model.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || mesh === logo || mesh.parent === logo) return;
      const box = new THREE.Box3().setFromObject(mesh);
      if (box.getSize(v).length() > long * 2.5 || !box.expandByScalar(0.08).containsPoint(at))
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

  let hour = 10,
    wantHour = 10,
    turn = -0.6,
    wantTurn = -0.6,
    width = 1,
    height = 1,
    shadowHour = -1,
    aside = 1,
    wantAside = 1,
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
    for (const m of signs) m.opacity = d.lamps;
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
    look.setGrade(tint, lift, 1.08 - 0.12 * d.night);
    if (Math.abs(hour - shadowHour) > 0.08) {
      shadowHour = hour;
      renderer.shadowMap.needsUpdate = true;
    }
  };
  const frame = () => {
    const narrow = width / height < 0.9,
      away = FRONT + turn * HALF,
      // Far enough for the whole site, wherever one stands.
      side = Math.abs(turn),
      far = narrow
        ? lerp(lerp(35, 38, side), lerp(28, 31, side), aside)
        : lerp(20, 23, side) * Math.max(1, 1.5 / (width / height)),
      up = 0.3;
    target.set(middle.x, narrow ? 2.1 : 2.3, middle.z);
    camera.position
      .set(Math.sin(away) * Math.cos(up), Math.sin(up), Math.cos(away) * Math.cos(up))
      .multiplyScalar(far)
      .add(target);
    camera.lookAt(target);
    // The words stand at the left, or above on a phone: the café makes room for them.
    camera.setViewOffset(
      width,
      height,
      narrow ? 0 : -width * 0.17 * aside,
      -height * (narrow ? lerp(0.02, 0.13, aside) : 0.06),
      width,
      height,
    );
  };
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
      turn += (wantTurn - turn) * ease(6);
      aside += (wantAside - aside) * ease(6);
      wind.value = reduced ? 0 : t;
      paper.lerp(ground, ease(5));
      glass.next();
      light();
      frame();
      look.render(scene, camera);
    },
    /** -1 is the left side, 0 the street front, 1 the right side. */
    turnTo(to: number) {
      wantTurn = clamp(to, -1, 1);
    },
    /** 1 leaves room for the words beside it, 0 puts the café in the middle. */
    setAside(to: number) {
      wantAside = clamp(to, 0, 1);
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
