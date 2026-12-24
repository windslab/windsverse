import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROOMS } from './rooms';
import { ON_PLINTH, piece, type Piece } from './objects';

// The gallery: a facade with a double door, a long hall, and a lit room behind every doorway.
// Rooms alternate left and right; the last one closes the hall.
const HALF = 3.4,
  HEIGHT = 4.6,
  FIRST = 6.6,
  STEP = 5.7,
  LAST = ROOMS.length - 1,
  END = FIRST + STEP * LAST + 2.2,
  DOOR = { w: 2.5, h: 3.05 },
  GATE = { w: 3.5, h: 4.15 },
  EYE = 1.62,
  DEPTH = 3.1;

export type GalleryEvents = {
  onPick: (target: number | 'door') => void;
  onStop: (stop: number) => void;
};
export type GalleryApi = ReturnType<typeof createGallery>;

type Pose = { at: THREE.Vector3; look: THREE.Vector3; shift: THREE.Vector2 };

/** A soft light painted on a surface: cheaper and smoother than one more real lamp. */
function glowTexture(draw: (x: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d')!, 256);
  return new THREE.CanvasTexture(c);
}

export function createGallery(canvas: HTMLCanvasElement, events: GalleryEvents, still: boolean) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  const coarse = matchMedia('(pointer: coarse)').matches;
  let ratio = Math.min(devicePixelRatio, coarse ? 1.6 : 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !coarse;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0c0b);
  scene.fog = new THREE.Fog(0x0b0c0b, 9, 34);
  const pmrem = new THREE.PMREMGenerator(renderer),
    environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  // Only the pieces and the metal catch these reflections; the walls stay lit by the lamps alone.
  const shine = <T extends THREE.Object3D>(object: T, intensity: number) => {
    object.traverse((o) => {
      for (const m of [(o as THREE.Mesh).material].flat())
        if (m instanceof THREE.MeshStandardMaterial) {
          m.envMap = environment;
          m.envMapIntensity = intensity;
        }
    });
    return object;
  };
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 70);

  const plaster = new THREE.MeshStandardMaterial({
      color: 0xe9e6de,
      roughness: 0.94,
      side: THREE.DoubleSide,
      dithering: true,
    }),
    dark = new THREE.MeshStandardMaterial({ color: 0x151614, roughness: 0.85 }),
    black = new THREE.MeshStandardMaterial({ color: 0x141513, roughness: 0.5 }),
    brass = new THREE.MeshStandardMaterial({ color: 0xb8975a, roughness: 0.3, metalness: 0.9 });

  const radial = glowTexture((x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,.45)');
    g.addColorStop(0.7, 'rgba(255,255,255,.1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, s, s);
  });
  const down = glowTexture((x, s) => {
    const g = x.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, s, s);
  });
  // Light falling through a doorway onto the floor: bright at the sill, fading and widening.
  const spill = glowTexture((x, s) => {
    const image = x.createImageData(s, s);
    for (let j = 0; j < s; j++)
      for (let i = 0; i < s; i++) {
        const v = j / s,
          half = 0.24 + v * 0.24,
          edge = Math.abs(i / s - 0.5),
          a = THREE.MathUtils.smoothstep(half + 0.02 - edge, 0, 0.03 + v * 0.22) * (1 - v) ** 1.7,
          k = (j * s + i) * 4;
        image.data.fill(255, k, k + 3);
        image.data[k + 3] = a * 255;
      }
    x.putImageData(image, 0, 0);
  });
  const beam = (map: THREE.Texture, color: number, opacity: number) =>
    new THREE.MeshBasicMaterial({
      map,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  const mesh = <G extends THREE.BufferGeometry, M extends THREE.Material | THREE.Material[]>(
    parent: THREE.Object3D,
    geometry: G,
    material: M,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Walls with their doorways cut out.
  const wall = (width: number, height: number, holes: { at: number; w: number; h: number }[]) => {
    // The outline steps around each doorway: a hole may not touch the edge of its shape.
    const s = new THREE.Shape().moveTo(0, 0);
    for (const { at, w, h } of [...holes].sort((one, two) => one.at - two.at))
      s.lineTo(at - w / 2, 0)
        .lineTo(at - w / 2, h)
        .lineTo(at + w / 2, h)
        .lineTo(at + w / 2, 0);
    s.lineTo(width, 0).lineTo(width, height).lineTo(0, height).closePath();
    return new THREE.ShapeGeometry(s);
  };
  const place = ROOMS.map((_, i) => ({
    side: i === LAST ? 0 : i % 2 ? 1 : -1,
    z: i === LAST ? -END : -(FIRST + STEP * i),
  }));
  for (const side of [-1, 1]) {
    const m = mesh(
      scene,
      wall(
        END,
        HEIGHT,
        place.filter((p) => p.side === side).map((p) => ({ at: -p.z, ...DOOR })),
      ),
      plaster,
      side * HALF,
    );
    m.rotation.y = Math.PI / 2;
    m.receiveShadow = true;
    // Cove light along the top of the wall.
    const wash = mesh(
      scene,
      new THREE.PlaneGeometry(END, 1.5),
      beam(down, 0xffe6c4, 0.5),
      side * (HALF - 0.012),
      HEIGHT - 0.77,
      -END / 2,
    );
    wash.rotation.y = (-side * Math.PI) / 2;
    mesh(
      scene,
      new THREE.BoxGeometry(0.05, 0.03, END),
      new THREE.MeshBasicMaterial({ color: 0xffe9c9 }),
      side * (HALF - 0.05),
      HEIGHT - 0.03,
      -END / 2,
    );
    mesh(
      scene,
      new THREE.BoxGeometry(0.03, 0.09, END),
      black,
      side * (HALF + 0.004),
      0.045,
      -END / 2,
    ).visible = false;
  }
  mesh(scene, wall(HALF * 2, HEIGHT, [{ at: HALF, ...DOOR }]), plaster, -HALF, 0, -END);
  const ceiling = mesh(scene, new THREE.PlaneGeometry(HALF * 2, END), dark, 0, HEIGHT, -END / 2);
  ceiling.rotation.x = Math.PI / 2;

  // The facade, seen from the street at night.
  const front = new THREE.Group();
  scene.add(front);
  mesh(front, wall(30, 13, [{ at: 15, ...GATE }]), plaster, -15, 0, 0.02);
  for (const x of [-GATE.w / 2 - 0.05, GATE.w / 2 + 0.05])
    mesh(front, new THREE.BoxGeometry(0.1, GATE.h + 0.1, 0.42), black, x, GATE.h / 2, -0.08);
  mesh(front, new THREE.BoxGeometry(GATE.w + 0.2, 0.1, 0.42), black, 0, GATE.h + 0.05, -0.08);
  const doors = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set((side * GATE.w) / 2, 0, 0);
    const w = GATE.w / 2 - 0.008,
      paint = new THREE.MeshStandardMaterial({ color: 0x294a35, roughness: 0.72 });
    mesh(hinge, new THREE.BoxGeometry(w, GATE.h - 0.02, 0.09), paint, (-side * w) / 2, GATE.h / 2);
    const reed = new THREE.CylinderGeometry(0.052, 0.052, GATE.h - 0.34, 10, 1, true, 0, Math.PI);
    const reeds = new THREE.InstancedMesh(reed, paint, 13),
      m = new THREE.Matrix4();
    for (let i = 0; i < 13; i++) {
      m.makeRotationY(-Math.PI / 2);
      m.setPosition(-side * (0.2 + i * 0.105), GATE.h / 2, 0.04);
      reeds.setMatrixAt(i, m);
    }
    hinge.add(reeds);
    mesh(
      hinge,
      new THREE.CylinderGeometry(0.022, 0.022, 1.5, 16),
      brass,
      -side * (w - 0.1),
      1.75,
      0.16,
    );
    for (const y of [1.12, 2.38])
      mesh(
        hinge,
        new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8),
        brass,
        -side * (w - 0.1),
        y,
        0.1,
      ).rotation.x = Math.PI / 2;
    front.add(shine(hinge, 0.3));
    return hinge;
  });
  const seam = mesh(
    front,
    new THREE.PlaneGeometry(0.5, GATE.h),
    beam(radial, 0xffd9a0, 0.5),
    0,
    GATE.h / 2,
    0.12,
  );
  const sill = mesh(
    front,
    new THREE.PlaneGeometry(GATE.w * 2.1, 6),
    beam(spill, 0xffdcab, 0.16),
    0,
    0.012,
    3.02,
  );
  sill.rotation.x = -Math.PI / 2;

  // Signs are drawn once the page's own typeface is there.
  const sign = (text: string, height: number, color: string, weight = 600) => {
    const c = document.createElement('canvas'),
      x = c.getContext('2d')!,
      font = `${weight} 132px 'Hanken Grotesk', sans-serif`;
    x.font = font;
    const w = Math.ceil(x.measureText(text).width) + 12;
    c.width = w;
    c.height = 180;
    x.font = font;
    x.fillStyle = color;
    x.textBaseline = 'middle';
    x.fillText(text, 6, 92);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return new THREE.Mesh(
      new THREE.PlaneGeometry((height * w) / 180, height),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
  };
  const title = sign('Winds Space', 0.92, '#1c1f1b', 650);
  title.position.set(0, GATE.h + 0.78, 0.04);
  front.add(title);
  mesh(front, new THREE.PlaneGeometry(9, 4.6), beam(radial, 0xffe2b8, 0.12), 0, GATE.h + 0.9, 0.03);

  // Rooms.
  const targets: THREE.Mesh[] = [];
  const rooms = ROOMS.map((room, i) => {
    const g = new THREE.Group(),
      { side, z } = place[i];
    g.position.set(side * HALF, 0, z);
    g.rotation.y = (-side * Math.PI) / 2;
    scene.add(g);
    const none = new THREE.MeshBasicMaterial({ visible: false }),
      tint = room.id === 'telescope' ? 0x232834 : room.id === 'windstopia' ? 0xcfdcdf : 0xe6e2d9,
      inside = new THREE.MeshStandardMaterial({
        color: tint,
        roughness: 0.95,
        side: THREE.BackSide,
        dithering: true,
      });
    const box = mesh(
      g,
      new THREE.BoxGeometry(5, 4, 5.6),
      [inside, inside, inside, none, inside, inside],
      0,
      2,
      -3.02,
    );
    box.receiveShadow = true;
    for (const x of [-1, 1])
      mesh(
        g,
        new THREE.BoxGeometry(0.06, DOOR.h + 0.06, 0.34),
        black,
        x * (DOOR.w / 2 + 0.03),
        (DOOR.h + 0.06) / 2,
        -0.12,
      );
    mesh(g, new THREE.BoxGeometry(DOOR.w + 0.12, 0.06, 0.34), black, 0, DOOR.h + 0.03, -0.12);
    const name = sign(room.name, 0.5, '#1c1f1b');
    if (name.geometry.parameters.width > 3.1)
      name.scale.setScalar(3.1 / name.geometry.parameters.width);
    name.position.set(0, DOOR.h + 0.55, 0.02);
    g.add(name);
    const floor = mesh(
      g,
      new THREE.PlaneGeometry(4.4, 3.2),
      beam(spill, room.id === 'telescope' ? 0xa9bfff : 0xffe3bd, 0.2),
      0,
      0.012,
      1.6,
    );
    floor.rotation.x = -Math.PI / 2;
    const pool = mesh(
      g,
      new THREE.PlaneGeometry(4.2, 4.2),
      beam(radial, room.id === 'telescope' ? 0x9db4ff : 0xffe9cc, 0.3),
      0,
      0.014,
      -DEPTH,
    );
    pool.rotation.x = -Math.PI / 2;
    const art: Piece = piece(room.id),
      turn = new THREE.Group();
    turn.position.set(0, 1.44, -DEPTH);
    turn.add(shine(art.group, 0.4));
    g.add(turn);
    if (ON_PLINTH.includes(room.id)) {
      const plinth = mesh(
        g,
        new THREE.BoxGeometry(1.15, 1.03, 1.15),
        new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.85 }),
        0,
        0.515,
        -DEPTH,
      );
      plinth.castShadow = plinth.receiveShadow = true;
    }
    const hit = mesh(
      g,
      new THREE.PlaneGeometry(DOOR.w + 0.5, HEIGHT - 0.4),
      none,
      0,
      (HEIGHT - 0.4) / 2,
      0.05,
    );
    hit.userData.pick = i;
    targets.push(hit);
    return {
      g,
      art,
      turn,
      floor,
      pool,
      spin: 0,
      warmth: 0,
      center: new THREE.Vector3(side * (HALF + DEPTH), 1.42, z - (side ? 0 : DEPTH)),
    };
  });
  const gateHit = mesh(
    front,
    new THREE.PlaneGeometry(GATE.w + 1, GATE.h + 1.6),
    new THREE.MeshBasicMaterial({ visible: false }),
    0,
    2.8,
    0.2,
  );

  // Three lamps serve every room: only the rooms around the guest are ever in sight.
  const lamps = [0, 1, 2].map(() => {
    const l = new THREE.SpotLight(0xfff0da, 0, 9, 0.62, 0.85, 1.4);
    l.castShadow = !coarse;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -0.0006;
    l.shadow.radius = 5;
    scene.add(l, l.target);
    return l;
  });
  const hall = new THREE.PointLight(0xffe7c8, 7, 13, 1.5);
  scene.add(hall);
  const street = new THREE.SpotLight(0xffe4bd, 46, 18, 0.5, 1, 1.5);
  street.position.set(0, 8.6, 5.2);
  street.target.position.set(0, 2.2, 0);
  scene.add(street, street.target);
  scene.add(new THREE.HemisphereLight(0xe8eefc, 0x3a332a, 0.42));

  // Polished dark floor: a real reflection, softened and fading with distance.
  const mirror = new Reflector(new THREE.PlaneGeometry(70, END + 40), {
    textureWidth: coarse ? 384 : 768,
    textureHeight: coarse ? 384 : 768,
    clipBias: 0.002,
    multisample: 0,
    shader: {
      name: 'GalleryFloor',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying float vDepth;
        void main(){ vUv = textureMatrix * vec4(position,1.); vec4 p = modelViewMatrix * vec4(position,1.); vDepth = -p.z; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying float vDepth;
        void main(){ vec2 uv = vUv.xy / vUv.w; vec3 c = vec3(0.); float n = 0.;
          for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ vec2 o = vec2(float(i)*.0022, float(j)*.0055); float w = 1. - length(vec2(i,j))*.22; c += min(texture2D(tDiffuse, uv+o).rgb, vec3(2.5))*w; n += w; }
          float fade = smoothstep(36., 7., vDepth);
          gl_FragColor = vec4(color*fade + (c/n)*.3*(.35+.65*fade), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
    color: 0x151613,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0, -(END + 6) / 2 + 12);
  scene.add(mirror);
  const matte = mesh(
    scene,
    new THREE.PlaneGeometry(70, END + 40),
    new THREE.MeshStandardMaterial({ color: 0x23241f, roughness: 0.6 }),
  );
  matte.position.copy(mirror.position);
  matte.rotation.copy(mirror.rotation);
  matte.visible = false;

  // Dust drifting through the light.
  const motes = new Float32Array(240 * 3);
  for (let i = 0; i < 240; i++) {
    motes[i * 3] = ((i * 0.618) % 1) * 6 - 3;
    motes[i * 3 + 1] = ((i * 0.381) % 1) * 3.6 + 0.3;
    motes[i * 3 + 2] = -((i * 0.7548) % 1) * 14;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(motes, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xffe9c8,
      size: 0.035,
      map: radial,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    }),
  );
  scene.add(dust);

  // Where the guest is.
  let opened = false,
    inside: number | null = null,
    target = 0,
    walk = 0,
    stop = 0,
    ajar = 0,
    openness = 0,
    since = 0,
    hovered: number | 'door' | null = null,
    paused = false,
    portrait = false,
    time = 0;
  const pointer = new THREE.Vector2(),
    drift = new THREE.Vector2();
  const pose: Pose = {
      at: new THREE.Vector3(),
      look: new THREE.Vector3(),
      shift: new THREE.Vector2(),
    },
    want: Pose = { at: new THREE.Vector3(), look: new THREE.Vector3(), shift: new THREE.Vector2() };
  const standAt = (i: number, at: THREE.Vector3, look: THREE.Vector3) => {
    const { side, z } = place[i];
    if (!side) {
      at.set(0, EYE, z + (portrait ? 9 : 7));
      look.set(0, 1.85, z);
    } else {
      at.set(-side * 2.5, EYE, z + 1.7);
      look.set(side * HALF, portrait ? 2 : 1.95, z - 0.1);
    }
  };
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    d = new THREE.Vector3();
  const aim = () => {
    want.shift.set(0, 0);
    if (!opened) {
      const need =
        (GATE.w + (portrait ? 0.7 : 5)) /
        2 /
        (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
      want.at.set(0, 1.55, Math.max(portrait ? 9.5 : 8.4, need));
      want.look.set(0, portrait ? 2.5 : 2.75, 0);
      if (!portrait) want.shift.y = 0.05;
    } else if (inside !== null) {
      const { side, z } = place[inside],
        far = portrait ? 1.1 : 0.7;
      if (side) want.at.set(side * (HALF - far), 1.6, z + 0.25);
      else want.at.set(0.25, 1.6, z + far);
      want.look.copy(rooms[inside].center);
      want.shift.set(portrait ? 0 : -0.17, portrait ? 0.19 : 0);
    } else {
      const i = Math.floor(walk),
        f = THREE.MathUtils.smootherstep(walk - i, 0, 1);
      standAt(i, a, b);
      standAt(Math.min(LAST, i + 1), c, d);
      want.at.lerpVectors(a, c, f);
      want.look.lerpVectors(b, d, f);
      want.shift.y = portrait ? 0.07 : 0.09;
    }
  };
  const jump = () => {
    walk = target;
    aim();
    pose.at.copy(want.at);
    pose.look.copy(want.look);
    pose.shift.copy(want.shift);
  };

  const size = () => {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    portrait = w / h < 0.85;
    camera.fov = portrait ? 58 : 48;
    camera.aspect = w / h;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.updateProjectionMatrix();
    if (still || !since) jump();
  };
  const observer = new ResizeObserver(size);

  const ray = new THREE.Raycaster();
  const under = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
    if (!opened) return ray.intersectObject(gateHit).length ? ('door' as const) : null;
    if (inside !== null) return null;
    const hit = ray.intersectObjects(targets)[0];
    return hit ? (hit.object.userData.pick as number) : null;
  };
  let grab: { x: number; y: number; from: number; moved: boolean; id: number } | null = null,
    settle = 0;
  const say = () => {
    const now = THREE.MathUtils.clamp(Math.round(target), 0, LAST);
    if (now !== stop) events.onStop((stop = now));
  };
  const down_ = (e: PointerEvent) => {
    grab = { x: e.clientX, y: e.clientY, from: target, moved: false, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    hovered = under(e);
    canvas.style.cursor = hovered !== null ? 'pointer' : opened ? 'grab' : 'default';
    if (!grab || grab.id !== e.pointerId) return;
    const dx = e.clientX - grab.x,
      dy = e.clientY - grab.y;
    if (!grab.moved && Math.hypot(dx, dy) < 9) return;
    grab.moved = true;
    if (inside !== null) {
      rooms[inside].spin += dx * 0.009;
      grab.x = e.clientX;
      grab.y = e.clientY;
    } else if (opened) {
      const pull = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      target = THREE.MathUtils.clamp(grab.from - (pull / Math.min(innerWidth, 700)) * 2, 0, LAST);
      settle = 0;
      say();
    }
  };
  const up = (e: PointerEvent) => {
    if (!grab || grab.id !== e.pointerId) return;
    const { moved, from } = grab;
    grab = null;
    if (!moved) {
      const pick = under(e);
      if (pick !== null) events.onPick(pick);
    } else if (opened && inside === null) {
      // A short flick is enough to reach the next room.
      const gone = target - from;
      target = Math.abs(gone) > 0.12 ? (gone > 0 ? Math.ceil(target) : Math.floor(target)) : from;
      say();
    }
    if (e.pointerType === 'touch') {
      hovered = null;
      pointer.set(0, 0);
    }
  };
  const cancel = () => {
    grab = null;
    target = Math.round(target);
  };
  const leave = () => {
    hovered = null;
    pointer.set(0, 0);
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    if (!opened || inside !== null) return;
    const step =
      (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 24 : 1);
    target = THREE.MathUtils.clamp(
      target + THREE.MathUtils.clamp(step, -120, 120) * 0.0022,
      0,
      LAST,
    );
    settle = 0.35;
    say();
  };
  canvas.addEventListener('pointerdown', down_);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('wheel', wheel, { passive: false });

  let frame = 0,
    last = 0,
    slow = 0,
    counted = 0;
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    if (paused || document.hidden) {
      last = now;
      return;
    }
    const raw = (now - last) / 1000,
      dt = Math.min(0.05, raw);
    last = now;
    time += dt;
    since += dt;
    // A device that cannot keep up gets a lighter picture instead of a stuttering one.
    if (since > 1.5 && raw < 0.3) {
      counted++;
      if (raw > 0.03) slow++;
      if (counted === 70) {
        if (slow > 42) {
          if (ratio > 1) {
            ratio = Math.max(1, ratio * 0.7);
            size();
          } else if (mirror.visible) {
            mirror.visible = false;
            matte.visible = true;
          }
        }
        counted = slow = 0;
      }
    }
    if (settle > 0 && (settle -= dt) <= 0) {
      target = Math.round(target);
      say();
    }
    const ease = (speed: number) => (still ? 1 : 1 - Math.exp(-dt * speed));
    walk += (target - walk) * ease(5);
    ajar += ((!opened && hovered === 'door' ? 0.13 : 0.012) - ajar) * ease(5);
    openness = THREE.MathUtils.clamp(openness + (opened ? dt / (still ? 0.01 : 2.4) : 0), 0, 1);
    const swing = Math.max(ajar, THREE.MathUtils.smootherstep(openness, 0, 1) * 1.72);
    doors[0].rotation.y = swing;
    doors[1].rotation.y = -swing;
    const light = Math.min(1, swing * 1.6);
    seam.scale.x = 1 + swing * 9;
    seam.material.opacity = (0.5 + light * 0.25) * (1 - openness);
    sill.material.opacity = 0.13 + light * 0.5;
    sill.scale.x = 0.55 + light * 0.45;
    street.intensity = 46 * (1 - openness * 0.7);

    aim();
    // The doors move first, then the guest starts walking.
    const rush = !opened ? 3 : openness < 1 ? 0.15 + openness * 2.2 : 3.2;
    pose.at.lerp(want.at, ease(rush));
    pose.look.lerp(want.look, ease(rush));
    pose.shift.lerp(want.shift, ease(rush));
    drift.lerp(pointer, ease(2.5));
    const sway = still ? 0 : 1;
    camera.position.set(
      pose.at.x + drift.x * 0.14 * sway,
      pose.at.y + drift.y * 0.07 * sway + Math.sin(time * 0.7) * 0.008 * sway,
      pose.at.z,
    );
    camera.lookAt(
      pose.look.x + drift.x * 0.22 * sway,
      pose.look.y + drift.y * 0.14 * sway,
      pose.look.z,
    );
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    camera.setViewOffset(w, h, pose.shift.x * w, pose.shift.y * h, w, h);

    const here = inside ?? walk;
    rooms.forEach((room, i) => {
      const near = Math.abs(i - here) < 2.6;
      room.g.visible = near || !opened;
      if (!near) return;
      room.warmth += ((hovered === i || inside === i ? 1 : 0) - room.warmth) * ease(5);
      room.floor.material.opacity = 0.2 + room.warmth * 0.22;
      room.pool.material.opacity = 0.3 + room.warmth * 0.12;
      if (!still) {
        room.spin *= grab && inside === i ? 1 : 1 - Math.min(1, dt * 0.35);
        room.art.tick?.(time);
      }
      room.turn.rotation.y = (still ? 0 : Math.sin(time * 0.32 + i) * 0.3) + room.spin;
      room.turn.scale.setScalar(1 + room.warmth * 0.05);
      const lamp = lamps[i % 3];
      if (Math.abs(i - here) < 1.5) {
        const { side, z } = place[i],
          reach = DEPTH - 1.5;
        lamp.position.set(side * (HALF + reach), 3.85, z - (side ? 0 : reach));
        lamp.target.position.copy(room.center).setY(1.05);
        lamp.color.setHex(ROOMS[i].id === 'telescope' ? 0xcfdcff : 0xfff0da);
        lamp.intensity =
          (27 + room.warmth * 9) * THREE.MathUtils.smoothstep(1.5 - Math.abs(i - here), 0, 0.6);
      }
    });
    hall.position.set(0, 3.5, pose.at.z - 2.4);
    hall.intensity = 7 * Math.max(0.25, openness);
    dust.position.z = opened ? pose.at.z + 1 : 0;
    dust.position.y = Math.sin(time * 0.16) * 0.12;
    dust.rotation.y = Math.sin(time * 0.06) * 0.05;
    renderer.render(scene, camera);
  };
  size();
  observer.observe(canvas);
  frame = requestAnimationFrame((now) => {
    last = now;
    draw(now);
  });

  return {
    /** Opens the door. `at once`: the guest was already inside earlier. */
    open(at: number, atOnce = false) {
      opened = true;
      target = stop = at;
      walk = at;
      if (atOnce) {
        openness = 1;
        jump();
      }
    },
    walkTo(i: number) {
      target = stop = THREE.MathUtils.clamp(i, 0, LAST);
    },
    /** Steps into a room, or back to the hall. */
    enter(i: number | null) {
      if (inside !== null && i === null) rooms[inside].spin = 0;
      if (i !== null) target = stop = i;
      inside = i;
      hovered = null;
    },
    pause(on: boolean) {
      paused = on;
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', down_);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const one of [m.material].flat()) {
          (one as THREE.MeshBasicMaterial | undefined)?.map?.dispose();
          one?.dispose();
        }
      });
      mirror.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}
