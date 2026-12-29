import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BLANK, fillet, plasterMaps, roomShell, signMaker, wall } from './building';
import { bookSkin, caseFrame, secretDoor } from './bookcase';
import { edisonBulb, wheelDoor } from './front-door';
import { ceiling, doorFrame, moulding, roundFrame, woodMaps } from './wood';
import { yard } from './yard';
import { engraving } from './engrave';
import { BANNER, bannerSpot, library, SCREEN, screenSpot, SEAT, WALK } from './library';
import { CENTRE, photoStudio, ROUND } from './photo-studio';
import { AFLOAT, HILLS, STEPS } from './afield';
import { memoirs, MIDDLE, MOONLIGHT, STROLL } from './memoirs';
import type { Memoir } from '@/lib/memoir-types';
import { menuBook } from './menu-book';
import type { BookPage } from './menu-pages';
import { menuTable, SCALE, studio } from './menu-table';
import {
  FUJI,
  LUNA,
  onStage,
  ON_STAGE,
  STAGE,
  TABLET,
  BOOK,
  DISPLAY,
  HISTORY,
  ALBUM,
  ART,
  isMemoir,
  isShelf,
  TUBE,
  MONITOR,
  SHELF,
  GIFT,
  camAt,
  CCTV,
  giftAt,
  GIFTS,
  SHIRT,
  CARPET,
  SHOW,
  SIGNUP,
} from './pieces';
import { glassDoor } from './glass-door';
import { factoryDoor } from './member-door';
import { memberRoom } from './member-room';
import type { Line } from './projection';
import { acousticStage, SCENE } from './acoustic-stage';
import { musicians } from './musicians';
import { DOME, onStairs, planetarium, VIEW } from './planetarium';
import { ROOMS } from './rooms';
import { wander, type LunaState } from './wander';

// The gallery: a facade with a round door, a long hall, and a room behind every doorway.
// Rooms alternate left and right; the last one closes the hall. Stop -1 is the round door itself,
// seen from inside: the way out.
const HALF = 3.4,
  HEIGHT = 4.9,
  FIRST = 6.6,
  STEP = 5.7,
  LAST = ROOMS.length - 1,
  END = FIRST + STEP * LAST + 2.2,
  DOOR = { w: 2.4, h: 2.72 },
  // The planetarium's doorway is half a circle on short legs.
  ARCH = { w: 4.3, h: 2.95, r: 2.15 },
  // The round front door: its opening, its frame and the leaf that rolls into the wall.
  GATE = { y: 2.02, open: 1.95, frame: 2.17, leaf: 2.02 },
  TOP = GATE.y + GATE.frame,
  // How widely the far corners of the hall are rounded.
  CORNER = 1,
  // Plain planks along the top and the foot of the walls.
  CROWN = 0.24,
  BASE = 0.2,
  // The bulb over the logo.
  BULB = { y: TOP + 1.02, z: 1.65, cord: 9 },
  EXIT = -1,
  EYE = 1.62,
  DEPTH = 3.1,
  // The menu room: how far in the middle of the table stands, and how far in front of it the book.
  TABLE = 3.85,
  STAND = 1.9,
  LAMP = 1.9,
  // The logo carved into the front of the table.
  LOGO = { w: 0.6, y: 0.59, ratio: 0.364 },
  // The words on the wall behind it.
  WORDS = [
    'Winds Space is a hyper realistic painting',
    'project that uses space and time as the medium',
  ],
  MENU = ROOMS.findIndex((room) => room.id === 'menu'),
  // The library lies behind a bookcase that turns about its middle, in the thickness of the wall.
  LIBRARY = ROOMS.findIndex((room) => room.id === 'library'),
  MEMOIRS = ROOMS.findIndex((room) => room.id === 'memoirs'),
  STUDIO = ROOMS.findIndex((room) => room.id === 'camera'),
  NOISE = ROOMS.findIndex((room) => room.id === 'radio'),
  ISLAND = ROOMS.findIndex((room) => room.id === 'windstopia'),
  MEMBER = ROOMS.findIndex((room) => room.id === 'member'),
  PIVOT = -0.17,
  // Where a guest slips past the turning bookcase, and where one looks around from inside.
  GAP = 0.7,
  NOOK = { x: 0.3, y: 1.72, z: -0.74 };

export type GalleryEvents = {
  onPick: (target: number | 'door') => void;
  /** The guest has walked out: the street and the closed door are in view again. */
  onOut: () => void;
  /** The guest has walked in and stands in the hall. */
  onArrived: () => void;
  onStop: (stop: number) => void;
  /** One of the things on the menu table was pressed. */
  onPiece: (piece: number) => void;
  /**
   * Another leaf of the menu book lies on top; 0 is its closed cover.
   */
  onLeaf: (leaf: number) => void;
  /** The television in front of the guest shows this item of the album. */
  onTune: (item: number) => void;
  /** A place on the carpet of the planetarium was pressed. */
  onSeat: (seat: number) => void;
  /** What Luna is doing, while one explores with her. */
  onLuna: (state: LunaState) => void;
};
export type GalleryApi = Awaited<ReturnType<typeof createGallery>>;

type Pose = { at: THREE.Vector3; look: THREE.Vector3; shift: THREE.Vector2 };

/** A soft light painted on a surface: cheaper and smoother than one more real lamp. */
function glowTexture(draw: (x: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d')!, 256);
  return new THREE.CanvasTexture(c);
}

/**
 * Builds the house. The front of it comes first and is shown at once (`onFront`); the rooms follow one
 * by one behind it, with a pause in between in which the page can answer. `awaited` tells whether
 * anybody still waits for them, `start` which room is closest. Without `onFront` nobody stands outside.
 */
export async function createGallery(
  canvas: HTMLCanvasElement,
  events: GalleryEvents,
  still: boolean,
  awaited: () => boolean,
  start: number,
  onFront: (() => void) | null,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  // Asking after errors would make the page wait for every single shader.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  // The signs over the doors are cut out of this typeface.
  const type = Promise.race([
    document.fonts.load("600 40px 'Hanken Grotesk'").catch(() => {}),
    new Promise((done) => setTimeout(done, 2500)),
  ]);
  const breathe = async () => {
    await new Promise((done) => setTimeout(done));
    if (awaited()) return;
    renderer.dispose();
    throw new Error('left');
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  let ratio = Math.min(devicePixelRatio, coarse ? 1.6 : 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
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
  // Small things stand on layer 1: the guest sees them, the mirror in the floor leaves them out.
  camera.layers.enable(1);

  const coat = plasterMaps(coarse ? 256 : 512),
    plasterOf = (color: number) =>
      new THREE.MeshStandardMaterial({
        color,
        ...coat,
        normalScale: new THREE.Vector2(0.07, 0.07),
        roughness: 0.94,
        side: THREE.DoubleSide,
        dithering: true,
      }),
    plaster = plasterOf(0xf1ede4),
    wood = new THREE.MeshStandardMaterial({
      ...woodMaps(coarse ? 256 : 512),
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.58,
      dithering: true,
    });

  // Boards of the library, each a shade of its own.
  const timber = wood.clone();
  timber.vertexColors = true;
  const leather = bookSkin();

  const radial = glowTexture((x, s) => {
    const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,.45)');
    g.addColorStop(0.7, 'rgba(255,255,255,.1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, s, s);
  });
  // The light on the floor of a room and, in one piece, what of it falls out through the doorway: it
  // is squeezed between the posts, then widens and fades in the hall.
  const INWARD = 6,
    OUTWARD = 3.4,
    FLOOR = 5.2;
  const indoors = glowTexture((x, s) => {
    const image = x.createImageData(s, s);
    for (let j = 0; j < s; j++)
      for (let i = 0; i < s; i++) {
        const z = (j / s) * (INWARD + OUTWARD) - INWARD,
          across = Math.abs(i / s - 0.5) * FLOOR,
          out = Math.max(0, z),
          along = z < 0 ? Math.exp(-(((z + 2.7) / 2.6) ** 2)) : 0.34 * (1 - z / OUTWARD) ** 1.8,
          half = DOOR.w / 2 - 0.02 + out * 0.36,
          edge =
            z < -0.3
              ? Math.exp(-((across / 2.1) ** 2))
              : THREE.MathUtils.smoothstep(half - across, 0, 0.05 + out * 0.4) *
                Math.exp(-((across / (2.1 + out)) ** 2)),
          k = (j * s + i) * 4;
        image.data.fill(255, k, k + 3);
        image.data[k + 3] = along * edge * 255;
      }
    x.putImageData(image, 0, 0);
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

  const place = ROOMS.map((_, i) => ({
    side: i === LAST ? 0 : i % 2 ? 1 : -1,
    z: i === LAST ? -END : -(FIRST + STEP * i),
    // The bookcase fills a square opening.
    r: i === LIBRARY ? 0.03 : undefined,
  }));
  for (const side of [-1, 1]) {
    const m = mesh(
      scene,
      wall(
        END + 0.4,
        HEIGHT,
        place
          .filter((p) => p.side === side)
          .map((p) => ({ at: side < 0 ? -p.z : END + 0.4 + p.z, ...DOOR, r: p.r })),
      ),
      plaster,
      side * HALF,
      0,
      side < 0 ? 0 : -END - 0.4,
    );
    m.rotation.y = (-side * Math.PI) / 2;
    m.receiveShadow = true;
  }
  mesh(
    scene,
    wall(HALF * 2 + 1, HEIGHT, [{ at: HALF + 0.5, ...ARCH }]),
    plaster,
    -HALF - 0.5,
    0,
    -END,
  );
  // (0, 0) of a fillet is its corner, with the walls running to -x and -z from there.
  const bend = plaster.clone();
  bend.vertexColors = true;
  // The plaster's picture repeats every 3.4 m; the curve takes up what is missing in between.
  const between = (a: number, b: number) => {
      const gap = (((b - a) % 3.4) + 3.4) % 3.4;
      return gap < 0.6 ? gap + 3.4 : gap;
    },
    right = HALF * 2 + 0.5 - CORNER,
    left = 0.5 + CORNER;
  mesh(
    scene,
    fillet(HEIGHT, CORNER, right + between(right, CORNER + 0.4), right, true),
    bend,
    HALF,
    0,
    -END,
  ).rotation.y = Math.PI / 2;
  mesh(
    scene,
    fillet(HEIGHT, CORNER, left, left - between(END - CORNER, left), false),
    bend,
    -HALF,
    0,
    -END,
  ).rotation.y = Math.PI;
  const roof = ceiling(HALF * 2, END, STEP / 2, wood);
  roof.position.y = HEIGHT;
  scene.add(shine(roof, 0.12));
  {
    const at = (x: number, z: number) => new THREE.Vector2(x, z),
      r = CORNER,
      arc = (side: number) =>
        Array.from({ length: 21 }, (_, i) => {
          const t = (Math.PI * (side < 0 ? 2 : 3)) / 2 + (i / 20) * (Math.PI / 2);
          return at(side * (HALF - r) + Math.cos(t) * r, -END + r + Math.sin(t) * r);
        }),
      gap = DOOR.w / 2 + 0.13,
      wide = ARCH.w / 2 + 0.13,
      doors = (side: number) => place.filter((p) => p.side === side).map((p) => p.z),
      foot: THREE.Vector2[][] = [];
    // Around the hall, broken off at every doorway and at the round frame.
    let run = [at(-HALF, 0)];
    for (const z of doors(-1)) {
      foot.push([...run, at(-HALF, z + gap)]);
      run = [at(-HALF, z - gap)];
    }
    foot.push([...run, ...arc(-1), at(-wide, -END)]);
    run = [at(wide, -END), ...arc(1)];
    for (const z of doors(1).reverse()) {
      foot.push([...run, at(HALF, z - gap)]);
      run = [at(HALF, z + gap)];
    }
    foot.push([...run, at(HALF, 0)], [at(HALF, 0), at(0.8, 0)], [at(-0.8, 0), at(-HALF, 0)]);
    const around = [
      [at(-HALF, 0), ...arc(-1), ...arc(1), at(HALF, 0)],
      [at(HALF, 0), at(-HALF, 0)],
    ];
    scene.add(
      shine(moulding(around, HEIGHT - CROWN, CROWN, wood), 0.2),
      shine(moulding(foot, 0, BASE, wood), 0.2),
    );
  }

  // The facade, seen from the street at night.
  const front = new THREE.Group();
  scene.add(front);
  // A lamp this close to the wall would turn a hand-made surface into rock.
  const smooth = plasterOf(0xf1ede4);
  smooth.normalScale.setScalar(0.045);
  mesh(
    front,
    wall(30, 13, [], 0.44, { x: 15, y: GATE.y, r: GATE.open + 0.1 }),
    smooth,
    -15,
    0,
    0.42,
  );
  const outside = yard(0.44, { y: GATE.y, r: GATE.frame }, radial, coarse);
  front.add(outside.group);
  // The hall's floor never mirrors the yard, so it is spared from drawing it again.
  outside.group.traverse((o) => o.layers.set(1));
  camera.layers.enable(1);
  const ring = shine(roundFrame(GATE.open, GATE.frame, 0.64, wood), 0.25);
  ring.position.set(0, GATE.y, 0.52);
  // The frame shades the door softly, instead of throwing a hard ring onto it.
  ring.traverse((o) => (o.castShadow = false));
  front.add(ring);
  const leaf = shine(wheelDoor(GATE.leaf, wood, coarse ? 1024 : 1536), 0.25);
  leaf.position.set(0, GATE.y, 0.2);
  front.add(leaf);
  const shadeOf = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { away: { value: 0 }, bulb: { value: new THREE.Vector2() } },
      vertexShader:
        'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float away; uniform vec2 bulb; varying vec2 vAt;
        void main(){
          if (length(vAt - vec2(away, 0.)) > ${GATE.leaf.toFixed(2)}) discard;
          float edge = length(vAt) - ${GATE.open.toFixed(2)};
          float under = length(vAt + bulb) - ${GATE.open.toFixed(2)};
          float dark = max(smoothstep(-.16, .02, edge) * .38, smoothstep(-.2, .16, under) * .72);
          gl_FragColor = vec4(.03, .015, .008, dark);
        }`,
    }),
    underFrame = mesh(
      front,
      new THREE.CircleGeometry(GATE.open + 0.02, 96),
      shadeOf,
      0,
      GATE.y,
      0.27,
    );
  underFrame.receiveShadow = false;
  const sill = mesh(
    front,
    new THREE.PlaneGeometry(6.6, 6),
    beam(spill, 0xffdcab, 0.16),
    0,
    0.06,
    3.02,
  );
  sill.rotation.x = -Math.PI / 2;

  /** The logo's shadow, thrown by the bulb wherever it hangs at the moment. */
  let logoShadow: THREE.Mesh | null = null;
  // The logo as black metal letters just off the wall, with the soft shadow they throw.
  const lettered = new THREE.TextureLoader().loadAsync('/windsverse-logo.webp').then((map) => {
    const image = map.image as HTMLImageElement,
      w = 3.5,
      h = (w * image.height) / image.width,
      pad = 60,
      c = document.createElement('canvas'),
      x = c.getContext('2d')!;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    c.width = image.width + pad * 2;
    c.height = image.height + pad * 2;
    x.shadowColor = '#000';
    x.shadowBlur = 9;
    x.shadowOffsetX = c.width * 2;
    x.drawImage(image, pad - c.width * 2, pad);
    const k = w / image.width,
      flat = (m: THREE.Texture, opacity: number) =>
        new THREE.MeshBasicMaterial({ map: m, transparent: true, opacity, depthWrite: false }),
      shadow = mesh(
        front,
        new THREE.PlaneGeometry(c.width * k, c.height * k),
        flat(new THREE.CanvasTexture(c), 0.5),
        0.015,
        TOP + 0.42,
        0.426,
      );
    shadow.renderOrder = 1;
    logoShadow = shadow;
    mesh(front, new THREE.PlaneGeometry(w, h), flat(map, 0.97), 0, TOP + 0.49, 0.46).renderOrder =
      2;
  });
  lettered.catch(() => {});
  // The bulb hangs in front of the wall and lights all of it.
  const bulb = edisonBulb(BULB.cord, radial),
    hang = new THREE.Group();
  hang.position.set(0, BULB.y + BULB.cord, BULB.z);
  bulb.group.position.y = -BULB.cord;
  hang.add(shine(bulb.group, 0.7));
  front.add(hang);
  const street = new THREE.PointLight(0xffbf7d, 0, 22, 1.5);
  // A little in front of the bulb, so the wall behind it does not burn out.
  street.position.z = 0.9;
  street.castShadow = true;
  street.shadow.mapSize.setScalar(coarse ? 512 : 1024);
  street.shadow.camera.near = 0.3;
  street.shadow.camera.far = 14;
  street.shadow.bias = -0.004;
  street.shadow.normalBias = 0.02;
  street.shadow.radius = 6;
  street.shadow.intensity = 0.72;
  bulb.group.add(street);
  bulb.group.scale.setScalar(0.92);
  const halo = mesh(
    front,
    new THREE.PlaneGeometry(9, 7),
    beam(radial, 0xffc27e, 0.07),
    0,
    BULB.y - 0.3,
    0.43,
  );

  const hall = new THREE.PointLight(0xfff0dd, 9, 14, 1.4);
  scene.add(hall);
  const sky = new THREE.HemisphereLight(0xe8eefc, 0x3a332a, 0.42);
  scene.add(sky);
  /** What falls on the walls of the hall: as warm as its lamps. */
  const daylight = new THREE.Color(0xfff0dc);

  const flame = new THREE.Vector3();
  /** The shadows of the frame and the letters, for where the bulb hangs now. */
  const cast = () => {
    bulb.group.getWorldPosition(flame);
    shadeOf.uniforms.away.value = leaf.position.x;
    shadeOf.uniforms.bulb.value.set(flame.x * 0.2, 0.2);
    halo.position.x = flame.x;
    if (!logoShadow) return;
    // Letters barely off the wall: the shadow stays close and shifts away from the bulb.
    const grow = 1 + 0.016 / Math.max(0.4, flame.z - 0.44);
    logoShadow.scale.setScalar(grow);
    logoShadow.position.x = flame.x + (0 - flame.x) * grow;
    logoShadow.position.y = flame.y + (TOP + 0.49 - flame.y) * grow;
  };
  /** Where one stands in front of the closed door, in a picture of this shape. */
  const before = (tall: boolean, to: Pose) => {
    const need =
      (GATE.frame * 2 + (tall ? 0.3 : 4)) /
      2 /
      (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    to.at.set(0, 1.55, Math.max(tall ? 9.5 : 9.2, need));
    to.look.set(0, tall ? 2.5 : 2.86, 0);
    to.shift.set(0, tall ? 0 : 0.05);
  };
  if (onFront) {
    // The first picture: the street, the wall and the closed door. It stays until all the rest stands.
    await Promise.race([lettered.catch(() => {}), new Promise((done) => setTimeout(done, 1500))]);
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight,
      tall = w / h < 0.85,
      stand: Pose = {
        at: new THREE.Vector3(),
        look: new THREE.Vector3(),
        shift: new THREE.Vector2(),
      };
    renderer.setSize(w, h, false);
    camera.fov = tall ? 58 : 50;
    camera.aspect = w / h;
    before(tall, stand);
    camera.position.copy(stand.at);
    camera.lookAt(stand.look);
    camera.setViewOffset(w, h, stand.shift.x * w, stand.shift.y * h, w, h);
    hall.intensity = 0;
    sky.intensity = 0.07;
    street.intensity = 11.5;
    sill.material.opacity = 0.05;
    sill.scale.x = 0.4;
    scene.updateMatrixWorld();
    cast();
    await renderer.compileAsync(scene, camera).catch(() => {});
    await breathe();
    renderer.render(scene, camera);
    onFront();
    // Let the page show it before the work goes on.
    await new Promise((done) => setTimeout(done, 60));
  }

  // Rooms.
  await type;
  const sign = signMaker(DOOR.h, DOOR.w, radial),
    archSign = signMaker(ARCH.h, ARCH.w, radial, ARCH.r);
  const targets: THREE.Mesh[] = [];
  const rooms = ROOMS.map((room, i) => {
    const g = new THREE.Group(),
      { side, z } = place[i],
      // The planetarium: kept dark, behind half a circle.
      dark = room.id === 'telescope';
    g.position.set(side * HALF, 0, z);
    g.rotation.y = (-side * Math.PI) / 2;
    scene.add(g);
    const none = new THREE.MeshBasicMaterial({ visible: false }),
      tint = dark ? 0x0d0f15 : 0xe6e2d9,
      shellCoat = plasterOf(tint);
    shellCoat.vertexColors = true;
    const shell = mesh(g, roomShell(dark ? 6 : 5, 5.5, 4), shellCoat, 0, 0, -0.3);
    shell.receiveShadow = true;
    const lid = mesh(g, new THREE.PlaneGeometry(dark ? 4.8 : 3.8, 5), plasterOf(tint), 0, 4, -2.8);
    lid.rotation.x = Math.PI / 2;
    const plaque = (dark ? archSign : sign)(
      room.name.toUpperCase(),
      i === MENU ? '/gallery/logo-engraved.webp?v=1' : undefined,
    );
    g.add(
      shine(
        dark
          ? roundFrame(ARCH.r - 0.05, ARCH.r + 0.15, 0.45, wood, ARCH.h - ARCH.r).translateZ(0.055)
          : i === LIBRARY
            ? caseFrame(DOOR.w, DOOR.h, 0.34, timber)
            : doorFrame(DOOR.w, DOOR.h, 0.34, wood),
        0.25,
      ),
      shine(plaque.group, 0.3),
    );
    const floor = mesh(
      g,
      new THREE.PlaneGeometry(FLOOR, INWARD + OUTWARD),
      beam(indoors, dark ? 0x3f74ff : i === ISLAND ? 0x9be8a4 : 0xffe6c6, 0.4),
      0,
      0.013,
      (OUTWARD - INWARD) / 2,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.visible = ![LIBRARY, NOISE, MEMBER].includes(i);
    shell.visible = lid.visible = ![LIBRARY, MEMOIRS, STUDIO, NOISE, ISLAND, MEMBER, LAST].includes(
      i,
    );
    const hit = mesh(
      g,
      new THREE.PlaneGeometry((dark ? ARCH : DOOR).w + 0.5, HEIGHT - 0.4),
      none,
      0,
      (HEIGHT - 0.4) / 2,
      0.05,
    );
    hit.userData.pick = i;
    targets.push(hit);
    return {
      g,
      dark,
      shell,
      /** The length of its wall, from doorpost to doorpost. */
      around: Math.max(
        ...(shell.geometry.attributes.uv.array as Float32Array).filter((_, k) => !(k % 2)),
      ),
      plaque,
      floor,
      warmth: 0,
      center: new THREE.Vector3(side * (HALF + DEPTH), 1.42, z - (side ? 0 : DEPTH)),
    };
  });
  /** The time, for whatever stirs in the air. */
  const air = { value: 0 };
  await breathe();
  // The menu room: a table with its own lamp on the ceiling, a narrow beam with crisp shadows.
  const table = menuTable(coarse, wood),
    menu = rooms[MENU];
  table.group.position.z = -TABLE;
  menu.g.add(shine(table.group, 0.55));
  // In front of it the menu book on its stand.
  // (It stands closer to the guest: this much smaller, it looks like A4 next to the cups.)
  const book = menuBook(
    SCALE * 0.85,
    wood,
    new THREE.MeshStandardMaterial({ color: 0xcbc6bb, roughness: 0.8, dithering: true }),
    coarse,
  );
  book.group.position.set(0, 0, -TABLE + STAND);
  book.group.children[2].traverse((o) => o.layers.set(1));
  const grain = (wood as THREE.MeshStandardMaterial).envMapIntensity;
  menu.g.add(shine(book.group, 0.1));
  book.brass.envMapIntensity = 0.8;
  (wood as THREE.MeshStandardMaterial).envMapIntensity = grain;
  // The name of the house, cut into the front of the table.
  const engraved = engraving(
    new THREE.TextureLoader().load('/gallery/logo-engraved.webp?v=1'),
    LOGO.w,
    LOGO.w * LOGO.ratio,
    0.006,
  );
  engraved.position.set(0, LOGO.y, -TABLE + table.half + 0.003);
  engraved.layers.set(1);
  menu.g.add(engraved);
  // On the wall behind it, what the house is about, as at the start of an exhibition.
  const sheet = document.createElement('canvas');
  sheet.width = coarse ? 1024 : 2048;
  sheet.height = sheet.width / 5;
  const words = new THREE.CanvasTexture(sheet);
  words.colorSpace = THREE.SRGBColorSpace;
  words.anisotropy = 8;
  const caption = mesh(
    menu.g,
    new THREE.PlaneGeometry(3.1, 0.62),
    new THREE.MeshStandardMaterial({
      map: words,
      transparent: true,
      depthWrite: false,
      roughness: 0.7,
    }),
    0,
    2.82,
    -5.77,
  );
  caption.layers.set(1);
  void new FontFace('Crimson Upright', 'url(/gallery/fonts/CrimsonPro-Regular.ttf?v=1)')
    .load()
    .then(
      (face) => {
        document.fonts.add(face);
        const x = sheet.getContext('2d')!,
          w = sheet.width;
        x.textAlign = 'center';
        x.fillStyle = '#1b1915';
        x.font = `400 100px 'Crimson Upright', Georgia, serif`;
        const size = (w * 98) / Math.max(...WORDS.map((line) => x.measureText(line).width));
        x.font = `400 ${size}px 'Crimson Upright', Georgia, serif`;
        WORDS.forEach((line, i) => x.fillText(line, w / 2, w * 0.1 + size * (i * 1.25 - 0.3)));
        words.needsUpdate = true;
      },
      () => {},
    );
  // Its light follows the wall into the corners and under the ceiling, so that it ends nowhere.
  const pool = radial.clone();
  pool.repeat.set(1 / 5.2, 1 / 2.8);
  pool.offset.set(0.5 - menu.around / 2 / 5.2, 0.5 - 2.6 / 2.8);
  const wash = mesh(menu.g, menu.shell.geometry, beam(pool, 0xffe6c6, 0.2));
  wash.position.copy(menu.shell.position);
  wash.material.polygonOffset = true;
  wash.material.polygonOffsetFactor = -1;
  wash.layers.set(1);
  const tableHit = mesh(
    menu.g,
    new THREE.BoxGeometry(table.half * 2, table.top, table.half * 2),
    new THREE.MeshBasicMaterial({ visible: false }),
    0,
    table.top / 2,
    -TABLE,
  );
  tableHit.layers.set(1);
  tableHit.userData.piece = DISPLAY;
  const bookHit = mesh(
    menu.g,
    new THREE.BoxGeometry(0.9, 0.76, 0.54),
    new THREE.MeshBasicMaterial({ visible: false }),
    0,
    0.39,
    -TABLE + STAND,
  );
  bookHit.layers.set(1);
  bookHit.userData.piece = BOOK;
  // A lamp that is hidden along with its room changes the number of lights, and every shader would
  // have to be made anew in the middle of a walk. So lamps hang in a group that is never hidden.
  const wired = (room: THREE.Group, ...parts: THREE.Object3D[]) => {
    const g = new THREE.Group();
    g.position.copy(room.position);
    g.quaternion.copy(room.quaternion);
    g.add(...parts);
    scene.add(g);
  };
  const beamer = new THREE.SpotLight(0xfff1dc, 0, 9, 0.5, 0.7, 1.4);
  // The glazed snacks and the china catch more of the room than the plaster does.
  const softBoxes = new THREE.PMREMGenerator(renderer),
    boxes = studio(menu.g.rotation.y),
    sheen = softBoxes.fromScene(boxes, 0.01).texture;
  softBoxes.dispose();
  boxes.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  table.group.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m instanceof THREE.MeshStandardMaterial && m.userData.studio) {
      m.envMap = sheen;
      m.envMapIntensity = m.userData.studio;
      return;
    }
    if (m instanceof THREE.MeshStandardMaterial && m.roughness < 0.25 && !m.transparent)
      m.envMapIntensity = 0.9;
  });
  beamer.castShadow = true;
  beamer.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  beamer.shadow.camera.near = 1;
  beamer.shadow.camera.far = 7;
  beamer.shadow.bias = -0.0004;
  beamer.shadow.normalBias = 0.004;
  beamer.shadow.radius = 4;
  beamer.shadow.autoUpdate = false;
  beamer.position.set(0.5, 3.72, -TABLE + LAMP);
  beamer.target.position.set(0, table.top - 0.1, -TABLE + 0.35);
  const black = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 }),
    can = mesh(menu.g, new THREE.CylinderGeometry(0.07, 0.07, 0.24, 24), black),
    aimCan = () => {
      can.position.copy(beamer.position);
      can.lookAt(menu.g.localToWorld(beamer.target.position.clone()));
      can.rotateX(Math.PI / 2);
      can.translateY(-0.13);
    };
  aimCan();
  mesh(menu.g, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), black, 0.5, 3.88, -TABLE + LAMP);
  wired(menu.g, beamer, beamer.target);

  await breathe();
  // The library: the bookcase that is its door, and the tower behind it.
  const hallway = rooms[LIBRARY].g,
    shelf = secretDoor(timber, leather, coarse),
    tower = library(timber, leather, radial, plasterOf(0xd3cec3), coarse);
  shelf.position.z = PIVOT;
  hallway.add(shine(shelf, 0.12), tower.group);
  for (const metal of tower.metals) {
    metal.envMap = environment;
    metal.envMapIntensity = 0.7;
  }
  const candle = new THREE.PointLight(0xffc48c, 0, 13, 1.35);
  candle.position.copy(tower.flame);
  // The bulbs over the bench, all in one.
  const bulbs = new THREE.PointLight(0xffc88c, 0, 6, 1.2);
  bulbs.position.copy(tower.nook);
  wired(hallway, candle, bulbs);
  await breathe();
  // The Memoirs room. It borrows the two lamps of the library, which nobody sees from there.
  const past = memoirs(timber, plasterOf(0xc9b48c), coarse, still),
    memory = rooms[MEMOIRS].g;
  memory.add(past.group);
  for (const one of past.metal) {
    one.envMap = environment;
    one.envMapIntensity = 0.22;
  }
  await breathe();
  // The photo studio, which borrows the same two.
  const atelier = photoStudio(wood, coarse),
    parlour = rooms[STUDIO].g;
  parlour.add(atelier.group);
  for (const [one, shine] of [
    [atelier.metal, 0.8],
    [atelier.timber, 0.3],
    [atelier.marble, 0.35],
    [atelier.photos, 0.12],
  ] as const) {
    one.envMap = environment;
    one.envMapIntensity = shine;
  }
  await breathe();
  // The Member Room behind its carved door.
  const club = memberRoom(plasterOf(0xc9c6c0), air, coarse, still),
    lounge = rooms[MEMBER].g,
    leaves = factoryDoor(DOOR.w, DOOR.h, coarse);
  leaves.group.position.z = -0.425;
  lounge.add(club.group, leaves.group);
  for (const [one, shine] of [...club.shiny, ...leaves.shiny]) {
    one.envMap = environment;
    one.envMapIntensity = shine;
  }
  await breathe();
  // The planetarium at the end of the hall.
  const cosmos = planetarium(coarse, renderer),
    orbit = rooms[LAST].g;
  orbit.add(cosmos.group);
  for (const [one, shine] of cosmos.shiny) {
    one.envMap = environment;
    one.envMapIntensity = shine;
  }
  await breathe();
  // The acoustic stage of the café.
  const gig = acousticStage(plasterOf, air, coarse),
    booth = rooms[NOISE].g;
  booth.add(gig.group);
  // Those who play there are fetched when a guest comes near.
  const band = musicians(gig, still, coarse);
  booth.add(band.group);
  await breathe();
  // The meadow of Windstopia, with the island of the game floating above it.
  // It is a world of its own, fetched when a guest comes near its door.
  const vale = rooms[ISLAND].g,
    dusky = mesh(
      vale,
      new THREE.PlaneGeometry(DOOR.w, DOOR.h),
      new THREE.MeshBasicMaterial({ color: 0x16294a, fog: false }),
      0,
      DOOR.h / 2,
      -0.2,
    );
  let isle: Awaited<ReturnType<(typeof import('./meadow'))['meadow']>> | null = null,
    called = false,
    /** Whether the guest is out there. */
    outdoors = false;
  const wake = () => {
    if (called) return;
    called = true;
    import('./meadow')
      .then(async ({ meadow }) => {
        if (gone) return;
        const one = meadow(renderer, coarse, vale.children[0]);
        await one.ready().catch(() => {});
        if (gone) return one.dispose();
        if (guide.root) await renderer.compileAsync(guide.root, camera, one.world).catch(() => {});
        if (gone) return one.dispose();
        vale.add(one.pane, one.verge);
        dusky.visible = false;
        isle = one;
      })
      .catch(() => (called = false));
  };
  const panes = glassDoor(DOOR.w, DOOR.h, coarse);
  // Behind the wooden frame, so that the leaves clear it as they turn.
  panes.group.position.z = -0.38;
  booth.add(shine(panes.group, 0.35));
  gig.metal.envMap = environment;
  gig.metal.envMapIntensity = 0.13;
  // One Winds Chocolate went to the musicians: the same cup, in its real size, on the table of the stage.
  {
    const cup = table.pieces[1].turn.clone();
    cup.traverse((o) => {
      const one = o as THREE.Mesh;
      o.layers.set(0);
      if (!(one.material instanceof THREE.MeshStandardMaterial)) return;
      one.material = one.material.clone();
      const made = one.material as THREE.MeshStandardMaterial;
      made.envMapIntensity *= 0.3;
      made.color.multiplyScalar(0.72);
      one.castShadow = !made.transparent;
    });
    cup.scale.setScalar(0.0118);
    cup.position.copy(gig.cup);
    cup.rotation.y = -0.35;
    gig.group.add(cup);
  }
  /** A place in the Memoirs room as the library's lamps see it. */
  const lend = (to: THREE.Vector3, x: number, y: number, z: number, room = memory) =>
    hallway.worldToLocal(room.localToWorld(to.set(x, y, z)));
  const facing = new THREE.Vector3();
  // While the door is all but shut, a warm glow stands in for the room behind it.
  const ember = mesh(
    hallway,
    new THREE.PlaneGeometry(DOOR.w, DOOR.h),
    new THREE.MeshBasicMaterial({ color: 0xc9803a }),
    0,
    DOOR.h / 2,
    -0.42,
  );
  // What of its light falls into the hall through the turning door.
  const threshold = mesh(
    hallway,
    new THREE.PlaneGeometry(4.4, 3),
    beam(spill, 0xffb872, 0),
    0,
    0.014,
    1.5,
  );
  threshold.rotation.x = -Math.PI / 2;

  const gateHit = mesh(
    front,
    new THREE.CircleGeometry(GATE.frame + 0.1, 32),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
    0,
    GATE.y,
    0.6,
  );

  // Three lamps serve every room: only the rooms around the guest are ever in sight.
  const lamps = [0, 1, 2].map(() => {
    const l = new THREE.SpotLight(0xfff0da, 0, 8, 1.22, 1, 1.4);
    l.castShadow = !coarse;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -0.0006;
    l.shadow.radius = 5;
    scene.add(l, l.target);
    return l;
  });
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
        gloss: { value: 0 },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying float vDepth; varying vec2 vFloor;
        void main(){ vFloor = position.xy; vUv = textureMatrix * vec4(position,1.); vec4 p = modelViewMatrix * vec4(position,1.); vDepth = -p.z; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform vec3 color; uniform float gloss; uniform sampler2D tDiffuse; varying vec4 vUv; varying float vDepth; varying vec2 vFloor;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float cloud(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        void main(){
          // Polished concrete: cloudy, worn duller in places, and never perfectly level.
          float worn = cloud(vFloor*.55)*.55 + cloud(vFloor*1.9+7.)*.3 + cloud(vFloor*6.3)*.15;
          vec2 uv = vUv.xy / vUv.w + (vec2(cloud(vFloor*2.3), cloud(vFloor*2.3+31.))-.5)*.006; vec3 c = vec3(0.); float n = 0.;
          for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){ vec2 o = vec2(float(i)*.0022, float(j)*.0055)*(.55+worn*1.5); float w = 1. - length(vec2(i,j))*.22; c += min(texture2D(tDiffuse, uv+o).rgb, vec3(2.5))*w; n += w; }
          float fade = smoothstep(36., 7., vDepth);
          gl_FragColor = vec4(color*fade*(.6+worn*.95) + (c/n)*gloss*(.4-worn*.24)*(.35+.65*fade), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
    color: 0x2b2a26,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0, -(END + 6) / 2 + 12);
  scene.add(mirror);
  // Up close at the menu table hardly any floor shows: its reflection is renewed only now and then.
  const reflect = mirror.onBeforeRender;
  let skipped = 0;
  // Two mirrors that see each other would draw the scene over and over.
  let reflecting = false;
  // In a mirror left and right change places, and so must the shift of the picture beside the text.
  const reversed = (eye: THREE.Camera, draw: () => void) => {
    const { elements } = eye.projectionMatrix;
    elements[8] *= -1;
    draw();
    elements[8] *= -1;
  };
  mirror.onBeforeRender = (...args) => {
    if (reflecting || !glossy) return;
    // In the studio a carpet covers it, in the Member Room boards; only a strip in the hall is left to see through the door.
    if (
      (piece !== null ||
        inside === STUDIO ||
        inside === ISLAND ||
        inside === MEMBER ||
        inside === LAST) &&
      !glide &&
      ++skipped % (guide.leads ? 2 : 6)
    )
      return;
    // Before the stage a dull strip of it is left: every other time will do.
    if (inside === NOISE && !glide && !guide.leads && ++skipped % 2) return;
    reflecting = true;
    reversed(args[2], () => reflect.apply(mirror, args));
    reflecting = false;
  };
  // What the studio's two mirrors show of each other: two pictures all around, one looked at while
  // the other is taken, a face at a time.
  const panorama = [0, 1].map(
      () => new THREE.WebGLCubeRenderTarget(coarse ? 256 : 512, { type: THREE.HalfFloatType }),
    ),
    spin = panorama.map((target) => new THREE.CubeCamera(0.05, 60, target));
  let taken = -1,
    wanted = 0,
    face = 0;
  // The rooms with mirrors, and the one the pictures were last taken in.
  const glazed = [
    { room: STUDIO, g: parlour, set: atelier },
    { room: NOISE, g: booth, set: gig },
  ];
  let seenIn = glazed[0];
  const survey = () => {
    const now = glazed.find(({ room }) => Math.abs((inside ?? walk) - room) < 0.5);
    if (!now || !glossy) return;
    if (now !== seenIn) {
      seenIn = now;
      taken = -1;
      face = 0;
      wanted = 18;
    }
    if (wanted <= 0) return;
    const into = (taken + 1) % 2,
      eye = spin[into],
      { shadowMap } = renderer,
      auto = shadowMap.autoUpdate;
    now.g.updateWorldMatrix(true, false);
    if (!face) {
      // No mirror may still be looking at the picture that is about to be taken anew.
      for (const { set } of glazed)
        for (const one of set.mirrors) {
          const { around: seen } = (one.material as THREE.ShaderMaterial).uniforms;
          if (seen.value === panorama[into].texture) seen.value = panorama[1 - into].texture;
        }
      now.g.localToWorld(eye.position.copy(now.set.middle));
      eye.coordinateSystem = renderer.coordinateSystem;
      eye.updateCoordinateSystem();
      eye.updateMatrixWorld();
    }
    for (const one of now.set.mirrors) {
      const { uniforms } = one.material as THREE.ShaderMaterial;
      uniforms.into.value.copy(now.g.matrixWorld).invert();
      uniforms.second.value = taken < 0 ? 2 : 1;
    }
    reflecting = true;
    shadowMap.autoUpdate = false;
    renderer.setRenderTarget(panorama[into], face);
    renderer.render(scene, eye.children[face] as THREE.PerspectiveCamera);
    renderer.setRenderTarget(null);
    shadowMap.autoUpdate = auto;
    reflecting = false;
    face = (face + 1) % 6;
    if (!face) {
      taken = into;
      for (const one of now.set.mirrors)
        (one.material as THREE.ShaderMaterial).uniforms.around.value = panorama[into].texture;
    }
    wanted--;
  };
  const saying = document.createElement('canvas');
  saying.width = coarse ? 1024 : 2048;
  saying.height = saying.width / 2;
  const written = new THREE.CanvasTexture(saying);
  written.colorSpace = THREE.SRGBColorSpace;
  written.anisotropy = 8;
  const word = mesh(
    booth,
    new THREE.PlaneGeometry(3.3, 1.65),
    new THREE.MeshStandardMaterial({
      map: written,
      transparent: true,
      opacity: 0.94,
      roughness: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    0,
    1.7,
    HALF * 2 - 0.012,
  );
  word.visible = false;
  for (const { room, set } of glazed)
    for (const one of set.mirrors) {
      const above = one.onBeforeRender,
        { uniforms } = one.material as THREE.ShaderMaterial,
        seen = new THREE.Matrix4();
      let old = 9;
      one.onBeforeRender = (...args) => {
        if (reflecting || !glossy) {
          uniforms.second.value = taken < 0 || seenIn.room !== room ? 2 : 1;
          return;
        }
        // To someone standing still only the leaves move in it: now and then will do.
        const same = seen.elements.every(
          (n, i) => Math.abs(n - args[2].matrixWorld.elements[i]) < 1e-5,
        );
        if (room === NOISE && same && ++old < 5) {
          uniforms.second.value = 0;
          return;
        }
        if (Math.abs((inside ?? walk) - room) <= 0.6 || glide) {
          old = 0;
          seen.copy(args[2].matrixWorld);
          reflecting = true;
          reversed(args[2], () => above.apply(one, args));
          reflecting = false;
        }
        uniforms.second.value = 0;
      };
    }
  // Written on the wall of the hall across from the stage, the wrong way round: only the mirror of
  // the stage room sets it right.
  void new FontFace('Crimson Slanted', 'url(/gallery/fonts/CrimsonPro-Italic.ttf?v=1)', {
    style: 'italic',
  })
    .load()
    .then((face) => {
      document.fonts.add(face);
      const c = saying,
        x = c.getContext('2d')!;
      x.font = `italic ${c.width * 0.176}px 'Crimson Slanted'`;
      x.textAlign = 'center';
      x.fillStyle = '#1b1a18';
      x.fillText('anemosentris', c.width / 2, c.height * 0.345);
      x.font = `italic ${c.width * 0.072}px 'Crimson Slanted'`;
      ['a collective of acoustic bands', 'making music in the realm', 'of space and time'].forEach(
        (line, i) => x.fillText(line, c.width / 2, c.height * (0.525 + i * 0.155)),
      );
      written.needsUpdate = true;
      word.visible = true;
    })
    .catch(() => {});
  const matte = mesh(
    scene,
    new THREE.PlaneGeometry(70, END + 40),
    new THREE.MeshStandardMaterial({ color: 0x23241f, roughness: 0.6 }),
  );
  matte.position.copy(mirror.position);
  matte.rotation.copy(mirror.rotation);
  matte.visible = false;

  // Dust drifting through the light.
  const motes = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    motes[i * 3] = ((i * 0.618) % 1) * 14;
    motes[i * 3 + 1] = ((i * 0.381) % 1) * 4.2;
    motes[i * 3 + 2] = ((i * 0.7548) % 1) * 14;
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
  // Every mote floats on its own course through the whole building; the ones left behind by the
  // guest come back in ahead, out of sight.
  dust.material.onBeforeCompile = (shader) => {
    shader.uniforms.air = air;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float air;')
      .replace(
        '#include <begin_vertex>',
        `vec3 own = fract(position * vec3(3.17, 7.31, 5.53));
        vec3 transformed = position + (own - vec3(.5, .35, .5)) * vec3(.2, .09, .2) * air;
        transformed += vec3(sin(air * (.3 + own.y * .5) + own.x * 6.3), sin(air * (.25 + own.z * .5) + own.y * 6.3), cos(air * (.3 + own.x * .4) + own.z * 6.3)) * vec3(.22, .14, .22);
        transformed.xz = mod(transformed.xz - cameraPosition.xz, 14.) - 7. + cameraPosition.xz;
        transformed.y = mod(transformed.y, 4.2) + .15;`,
      );
  };
  dust.frustumCulled = false;
  scene.add(dust);

  // Luna, for whoever wants to walk through the house with her.
  const guide = wander({
    scene,
    canvas,
    glow: radial,
    half: HALF,
    end: END,
    first: FIRST,
    step: STEP,
    ids: ROOMS.map(({ id }) => id),
    places: place,
    prepare: (o) => renderer.compileAsync(o, camera, scene),
    tell: (state) => events.onLuna(state),
  });

  // Where the guest is.
  let opened = false,
    inside: number | null = null,
    target = 0,
    walk = 0,
    pace = 0,
    stop = 0,
    // How far a guest has gone down into the island, on the way to the game.
    diving = false,
    dive = 0,
    ajar = 0,
    openness = 0,
    since = 0,
    hovered: number | 'door' | null = null,
    paused = false,
    // The menu room: what is looked at closely, how far one has walked around, how far it is turned.
    piece: number | null = null,
    touched: number | null = null,
    around = 0,
    aroundTo = 0,
    turned = 0,
    turnedTo = 0,
    // Where one looks at the menu book: 1 its cover, 0 the middle of the open spread.
    aside = 1,
    shadows = 4,
    // The library: how far one looks up or down, the picture's angle there, and its shadows.
    tilt = 0,
    tiltTo = 0,
    // Along the shelves of the library: the angle one stands at.
    round = 0,
    roundTo = 0,
    lens = 0,
    settling = 3,
    portrait = false,
    // A phone on its side: the buttons take up the lower half.
    low = false,
    time = 0,
    arrival = 1,
    plain = false,
    drawn = 0,
    calm = 4,
    /** Whether the guest is in the hall itself. */
    airy = 0,
    // Lights of the hall, and the walk out through the round door (0 to 1, or null).
    lit = 0,
    going: number | null = null;
  const pointer = new THREE.Vector2(),
    drift = new THREE.Vector2();
  const pose: Pose = {
      at: new THREE.Vector3(),
      look: new THREE.Vector3(),
      shift: new THREE.Vector2(),
    },
    want: Pose = { at: new THREE.Vector3(), look: new THREE.Vector3(), shift: new THREE.Vector2() };
  const standAt = (i: number, at: THREE.Vector3, look: THREE.Vector3) => {
    if (i === EXIT) {
      at.set(0, EYE, portrait ? -9.6 : -8);
      look.set(0, portrait ? 1.9 : 1.95, 0);
      return;
    }
    const { side, z } = place[i];
    if (!side) {
      at.set(0, EYE, z + (portrait ? 9 : 7));
      look.set(0, portrait ? 2.3 : 2.45, z);
    } else {
      at.set(-side * 2.5, EYE, z + 1.7);
      look.set(side * HALF, portrait ? 2.2 : 2.25, z - 0.1);
    }
  };
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    d = new THREE.Vector3();
  // The guest's head stays level, and lines up with the page while reading.
  const upright = new THREE.Vector3(0, 1, 0);
  const aim = () => {
    upright.set(0, 1, 0);
    want.shift.set(0, 0);
    if (!opened) {
      before(portrait, want);
    } else if (inside === MENU) {
      if (piece === null) {
        // From the doorway: the whole room. Walking around the table one stays inside its walls.
        const far = TABLE + (portrait ? 0.9 : 1.2);
        want.at.set(Math.sin(around) * 1.7, portrait ? 2.2 : 2.05, Math.cos(around) * far);
        want.look.set(0, portrait ? 1.1 : 0.95, 0);
      } else if (piece === DISPLAY) {
        const far = portrait ? Math.min(3.3, 1.45 / (0.89 * camera.aspect)) : 2.75;
        want.at.set(Math.sin(around) * far * 0.85, portrait ? 2.6 : 2.45, Math.cos(around) * far);
        want.look.set(0, portrait ? 1.1 : 1.02, 0);
      } else if (piece === BOOK) {
        // Straight in front of the book: the cover, and once it is open both pages at once.
        const tall = 2 * Math.tan((camera.fov * Math.PI) / 360),
          high = book.size.h / (tall * (low ? 0.5 : portrait ? 0.7 : 0.77)),
          wide = book.size.w / (tall * camera.aspect),
          whole = Math.max(high, wide * (portrait ? 2.12 : 2.2)),
          far = portrait ? THREE.MathUtils.lerp(whole, Math.max(high, wide * 1.07), aside) : whole;
        // A little further back while the book is shut: its cover is larger than its pages.
        const back = 1.1 - 0.1 * book.open;
        book.place(aside, want.look, a);
        want.at.copy(want.look).addScaledVector(a, far * back);
        // The sheets lie above each other: moving aside a little shows their depth.
        const idle = still ? 0 : coarse ? 1 : 0.35,
          round = (still ? 0 : drift.x * 0.17) + Math.sin(time * 0.55) * 0.06 * idle,
          over = (still ? 0 : drift.y * 0.1) + Math.sin(time * 0.4 + 1) * 0.025 * idle;
        b.set(1, 0, 0).transformDirection(menu.g.matrixWorld);
        c.crossVectors(a, b);
        upright.copy(c);
        want.at.addScaledVector(b, round).addScaledVector(c, over);
        want.shift.set(0, low ? 0.21 : portrait ? 0.08 : 0.075);
        return;
      } else {
        const { middle, drink } = table.pieces[piece],
          far = Math.max(drink ? 0.92 : 0.86, (drink ? 0.34 : 0.46) / (0.89 * camera.aspect)),
          up = drink ? 0.42 : 0.5;
        want.look.copy(middle);
        want.at.copy(middle).add(a.set(0, Math.sin(up) * far, Math.cos(up) * far));
      }
      want.at.z -= TABLE;
      want.look.z -= TABLE;
      menu.g.localToWorld(want.at);
      menu.g.localToWorld(want.look);
      want.shift.set(
        portrait ? 0 : piece === null ? -0.17 : -0.215,
        portrait ? 0.19 : piece === null ? 0.03 : 0,
      );
    } else if (inside === LIBRARY) {
      const tall = 2 * Math.tan((camera.fov * Math.PI) / 360);
      if (piece !== null) {
        if (piece === MONITOR) {
          const far = Math.max(
            SCREEN.h / (tall * (portrait ? 0.36 : 0.6)),
            SCREEN.w / (tall * camera.aspect * 0.5),
          );
          screenSpot(0, want.look);
          screenSpot(far, want.at);
          want.shift.set(portrait ? 0 : -0.18, portrait ? 0.26 : 0);
        } else if (piece === HISTORY) {
          // Close enough to read; dragging moves the eyes down the cloth.
          const far = portrait ? BANNER.w / (tall * camera.aspect * 0.97) : 1.75,
            half = (far * tall) / 2,
            top = BANNER.low + BANNER.text - half * (portrait ? 0.8 : 0.86),
            foot = Math.min(top, BANNER.low + half * (portrait ? 0.42 : 0.47));
          // It opens at the title; the drawing hangs above it, the words below.
          tiltTo = THREE.MathUtils.clamp(tiltTo, foot - top, BANNER.high + 0.1 - half * 0.86 - top);
          bannerSpot(0, top + tilt, want.look);
          bannerSpot(far, top + tilt, want.at);
        } else {
          const { high } = tower.spots[piece - SHELF];
          tower.browse(round, high, want.at, want.look);
          want.look.y += tilt;
          want.shift.set(portrait ? 0 : -0.17, portrait ? 0.24 : 0);
        }
        hallway.localToWorld(want.at);
        hallway.localToWorld(want.look);
        return;
      }
      // With one's back to the door; one looks around by dragging.
      const turn = around - (portrait ? 0 : 0.03),
        rise = tilt + (portrait ? -0.12 : -0.1);
      want.at.set(NOOK.x, NOOK.y, NOOK.z);
      want.look
        .set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), -Math.cos(turn) * Math.cos(rise))
        .multiplyScalar(3)
        .add(want.at);
      hallway.localToWorld(want.at);
      hallway.localToWorld(want.look);
      want.shift.set(portrait ? 0 : -0.13, portrait ? 0.13 : 0);
    } else if (inside === MEMOIRS) {
      const spot = piece === null ? undefined : past.spot(tube());
      if (spot) {
        const tall = 2 * Math.tan((camera.fov * Math.PI) / 360),
          far = Math.max(
            spot.h / (tall * (low ? 0.8 : portrait ? 0.5 : 0.64)),
            spot.w / (tall * camera.aspect * (portrait ? 0.9 : 0.54)),
          );
        want.look.copy(spot.at);
        // For a set near the floor one bends down, though not all the way.
        want.at
          .copy(spot.at)
          .add(facing.set(Math.sin(spot.turn), 0, Math.cos(spot.turn)).multiplyScalar(far));
        want.at.y += THREE.MathUtils.clamp(1.4 - spot.at.y, -0.3, 0.4) * 0.5;
        want.shift.set(portrait ? 0 : -0.19, portrait ? 0.2 : 0);
      } else {
        // Around the tree, with the walls behind it.
        const turn = around + (portrait ? 0.12 : 0.2);
        want.at.set(Math.sin(turn) * STROLL, 1.55, MIDDLE + Math.cos(turn) * STROLL);
        want.look.set(0, (portrait ? 2.25 : 2.05) + tilt * 3, MIDDLE);
        want.shift.set(portrait ? 0 : -0.13, portrait ? 0.13 : 0);
      }
      memory.localToWorld(want.at);
      memory.localToWorld(want.look);
    } else if (inside === STUDIO) {
      if (piece !== null) {
        const far = portrait ? 0.92 : low ? 0.7 : 0.78;
        want.look.copy(atelier.at);
        want.at.set(atelier.at.x, atelier.at.y + 0.2, atelier.at.z + far);
        want.shift.set(portrait ? 0 : -0.19, portrait ? 0.2 : 0);
      } else {
        const turn = around + (portrait ? 0.1 : 0.16);
        want.at.set(Math.sin(turn) * ROUND, 1.62, CENTRE + Math.cos(turn) * ROUND);
        want.look.set(0, (portrait ? 1.5 : 1.42) + tilt * 3, CENTRE);
        want.shift.set(portrait ? 0 : -0.13, portrait ? 0.13 : 0);
      }
      parlour.localToWorld(want.at);
      parlour.localToWorld(want.look);
    } else if (inside === NOISE) {
      if (piece !== null) {
        const spot = gig.spots[onStage(piece)!.id],
          tall = 2 * Math.tan((camera.fov * Math.PI) / 360),
          far = Math.max(
            spot.h / (tall * (portrait ? 0.52 : 0.8)),
            spot.w / (tall * camera.aspect * (portrait ? 0.9 : 0.5)),
          );
        want.look.copy(spot.at);
        want.at.copy(spot.at).addScaledVector(spot.from, far);
        want.shift.set(portrait ? 0 : -0.17, portrait ? 0.19 : 0);
      } else {
        // In front of the stage, a few steps to either side.
        // From the middle one stands back in the doorway, to the sides inside the room.
        const far =
          SCENE.far +
          (portrait ? 1.25 : 1.05 * Math.min(1, 1.65 / camera.aspect)) *
            Math.max(0, 1 - (around / 0.2) ** 2);
        want.at.set(SCENE.x + Math.sin(around) * far, 1.72, SCENE.z + Math.cos(around) * far);
        want.look.set(SCENE.x, SCENE.y + (portrait ? 0.12 : 0) + tilt * 3, SCENE.z);
        want.shift.set(portrait ? 0 : -0.15, portrait ? 0.12 : 0);
      }
      booth.localToWorld(want.at);
      booth.localToWorld(want.look);
    } else if (inside === LAST) {
      // From the doorway all around, or lying back on the carpet under the dome.
      const showing = piece === SHOW,
        lying = showing || piece === CARPET,
        turn = around,
        high = THREE.MathUtils.clamp(
          (showing ? 0.6 : lying ? 0.1 : portrait ? -0.22 : -0.07) + tilt,
          -0.45,
          1.4,
        );
      want.at.copy(lying ? VIEW.seat : VIEW.door);
      if (!lying) want.at.x = -Math.sin(turn) * 0.7;
      want.look
        .set(Math.sin(turn) * Math.cos(high), Math.sin(high), -Math.cos(turn) * Math.cos(high))
        .multiplyScalar(5)
        .add(want.at);
      // Under the dome the sky is all there is: only a picture makes room for the words.
      if (showing) {
        // What is brought close moves out from behind the words.
        const beside = THREE.MathUtils.smoothstep(
          cosmos.guide.spread(),
          portrait ? 0.3 : 2,
          portrait ? 2 : 14,
        );
        want.shift.set(portrait ? 0 : -0.07 * beside, portrait ? 0.14 + 0.1 * beside : 0.05);
      } else want.shift.set(portrait ? 0 : -0.12, portrait ? 0.16 : 0);
      orbit.localToWorld(want.at);
      orbit.localToWorld(want.look);
    } else if (inside === MEMBER) {
      const tall = 2 * Math.tan((camera.fov * Math.PI) / 360);
      if (piece === SIGNUP) {
        // Facing the picture on the wall; a phone sees its middle, where the words are.
        const far = Math.max(
          1.75 / (tall * (portrait ? 0.5 : 0.7)),
          (portrait ? 1.62 : 2.7) / (tall * camera.aspect * 0.96),
        );
        want.look.copy(club.picture);
        want.at.copy(want.look).add(a.set(Math.min(far, 5.6), 0, 0));
        want.shift.set(0, typing ? 0.25 : portrait ? 0.14 : 0.1);
      } else if (giftAt(piece) || camAt(piece)) {
        const spot = club.spots[giftAt(piece)?.id ?? 'cctv'],
          far = Math.max(
            spot.h / (tall * (portrait ? 0.52 : 0.8)),
            spot.w / (tall * camera.aspect * (portrait ? 0.9 : 0.52)),
          );
        want.look.copy(spot.at);
        // On a narrow screen one slides along the table.
        if (piece === GIFT) want.look.z -= around * (portrait ? 1.25 : 0.5);
        if (piece === SHIRT) want.look.y += tilt;
        want.at.copy(want.look).addScaledVector(spot.from, Math.min(far, camAt(piece) ? 5.8 : 4.4));
        want.shift.set(portrait ? 0 : -0.17, portrait ? 0.19 : 0);
      } else {
        // A step inside the door: the sofa on the left, the television ahead, the gifts on the right.
        const back = portrait ? -0.75 : -0.95,
          aside = Math.sin(around);
        want.at.set(-aside * (portrait ? 0.9 : 1.1), 1.6, back - Math.abs(aside) * 1.1);
        want.look.set(want.at.x + aside * 5, 1.45 + tilt * 4, want.at.z - Math.cos(around) * 5);
        want.shift.set(portrait ? 0 : -0.1, portrait ? 0.12 : 0);
      }
      lounge.localToWorld(want.at);
      lounge.localToWorld(want.look);
    } else if (inside === ISLAND) {
      if (piece !== null || diving) {
        // Down to the island, over Luna's shoulder of land; into it when the game begins.
        const far = THREE.MathUtils.lerp(portrait ? 0.082 : 0.062, 0.019, dive);
        const luna = isle?.luna ?? a.set(0, AFLOAT, HILLS + 0.65);
        want.look.copy(luna);
        want.at.set(
          luna.x + Math.sin(0.55 - around) * -far,
          luna.y + far * (0.3 - 0.14 * dive + tilt * 0.5),
          luna.z - Math.cos(0.55 - around) * far,
        );
        want.shift.set((portrait ? 0 : -0.17) * (1 - dive), (portrait ? 0.17 : 0) * (1 - dive));
      } else {
        // All the way around it, with the sky above; one looks up at that, or down on the island.
        const far = STEPS + (portrait ? 0.5 : 0);
        want.at.set(
          Math.sin(around) * far,
          1.95 + Math.max(0, -tilt) * 2.4,
          HILLS + Math.cos(around) * far,
        );
        want.look.set(0, 1.78 - Math.max(0, -tilt) * 0.7 + Math.max(0, tilt) * 5, HILLS);
        want.shift.set(portrait ? 0 : -0.13, portrait ? 0.12 : 0);
      }
      vale.localToWorld(want.at);
      vale.localToWorld(want.look);
    } else if (inside !== null) {
      const { side, z } = place[inside],
        far = portrait ? 1.1 : 0.7;
      if (side) want.at.set(side * (HALF - far), 1.6, z + 0.25);
      else want.at.set(0, 1.6, -END - (portrait ? 0.75 : 0.95));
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
  /** Which television or painting is looked at, as the Memoirs room counts them. */
  const tube = () =>
    piece === null || piece === ALBUM
      ? past.first()
      : piece >= ART
        ? past.screens + piece - ART
        : piece - TUBE;
  const from = { look: new THREE.Vector3(), shift: new THREE.Vector2() },
    ahead = new THREE.Vector3(0, 1.75, -11),
    path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(),
      new THREE.Vector3(0, 1.58, 3),
      new THREE.Vector3(0, 1.62, -2.3),
      new THREE.Vector3(),
    ]);
  const swing = { x: 0, z: 0, vx: 0.02, vz: 0 },
    seenFrom = new THREE.Vector2(),
    out = new THREE.Vector3(),
    street0 = new THREE.Vector3(0, 1.66, 1.6),
    beyond = new THREE.Vector3(0, 1.7, 9);
  /** On the way from one standpoint to the next; `via` is the doorway in between. */
  /** How far the lights of the hall have gone down for the acoustic stage. */
  let dusk = 0;
  /** How far its glass door stands open, and the carved one of the Member Room. */
  /** The light over the gifts, a little whiter than the lamp under the ceiling. */
  const mellow = new THREE.Color(0xffe0bf);
  let subdued = 0,
    hush = 0,
    leaning = 0,
    browsing = 0,
    encased = 0,
    unlatched = 0,
    unbarred = 0,
    /** Whether the lamp of the menu table is away, lighting the mannequin. */
    borrowed = false,
    /** Whether a keyboard covers the lower half of the screen. */
    typing = false;
  let glide:
    | (Pose & {
        via: THREE.Vector3 | null;
        /** Past the bookcase, in (1) or out (-1), along a line of its own. */
        way: THREE.CatmullRomCurve3 | null;
        time: number;
        t: number;
      })
    | null = null;
  // The bookcase turns a quarter to let the guest by, and the next quarter shuts it behind them.
  let swinging: { from: number; open: number; shut: number; t: number; into: boolean } | null =
    null;
  const turnBy = (by: number) => Math.atan2(Math.sin(by), Math.cos(by)),
    /** From one's place in the planetarium towards the projector. */
    towards = () => Math.atan2(VIEW.centre.x - VIEW.seat.x, VIEW.seat.z - VIEW.centre.z);
  const setOff = (time: number, room: number | null = null) => {
    if (still || !opened || arrival < 1 || going !== null) return;
    const into = room === LIBRARY && inside !== LIBRARY,
      leaving = inside === LIBRARY && room !== null;
    let way: THREE.CatmullRomCurve3 | null = null;
    if (into || leaving) {
      const by = (x: number, y: number, z: number) =>
          hallway.localToWorld(new THREE.Vector3(x, y, z)),
        points = [by(GAP, 1.63, 1.5), by(GAP + 0.02, 1.64, PIVOT)];
      if (leaving) points.push(by(GAP - 0.05, 1.66, -0.6));
      way = new THREE.CatmullRomCurve3(
        [pose.at.clone(), ...(into ? points : points.reverse()), new THREE.Vector3()],
        false,
        'centripetal',
      );
      way.arcLengthDivisions = 80;
      const now = shelf.rotation.y,
        half = Math.PI / 2,
        // Turned back halfway: it goes on from where it stands.
        open = into ? Math.ceil((now - 0.6) / half) * half : Math.floor((now + 0.6) / half) * half,
        quarter = Math.abs(Math.round(open / half)) % 2 ? open : open + (into ? half : -half);
      swinging = { from: now, open: quarter, shut: quarter + (into ? half : -half), t: 0, into };
      time = into ? 6.2 : 5.8;
    }
    glide = {
      way,
      at: pose.at.clone(),
      look: pose.look.clone(),
      shift: pose.shift.clone(),
      via: room === null ? null : rooms[room].g.localToWorld(new THREE.Vector3(0, 1.8, 1.7)),
      time,
      t: 0,
    };
  };
  const jump = () => {
    glide = null;
    swinging = null;
    shelf.rotation.y = 0;
    walk = target;
    aim();
    pose.at.copy(want.at);
    pose.look.copy(want.look);
    pose.shift.copy(want.shift);
  };

  /** The angle of view: wider in the tower, which one stands in the middle of. */
  /** How much closer the guest looks while exploring with Luna. */
  let near = 1;
  const field = () => (portrait ? 58 + lens * 14 : 50 + lens * 14) * near;

  /** The room that is drawn once behind the closed door, so that it is ready when the guest comes. */
  let warming = -1,
    /** Whether the shaders for what the floor and the mirrors show are made. */
    glossy = false;
  const cold: number[] = [];

  const size = () => {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    portrait = w / h < 0.85;
    low = !portrait && h < 520;
    // On a phone the words fit between the buttons at the top and the drinks.
    caption.scale.setScalar(portrait ? 0.9 : 1);
    caption.position.y = portrait ? 2.13 : 2.58;
    camera.fov = field();
    camera.aspect = w / h;
    // (To set the size, even the same one, wipes the picture.)
    const now = renderer.getSize(new THREE.Vector2());
    if (now.x !== w || now.y !== h || renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }
    // The studio's mirrors are as sharp as the picture they stand in, the ceiling a little less.
    for (const { set } of glazed)
      set.mirrors.forEach((one, i) => {
        const fine = ratio * (i ? 0.9 : 0.6);
        one.getRenderTarget().setSize(Math.round(w * fine), Math.round(h * fine));
      });
    camera.updateProjectionMatrix();
    if (still || !since) jump();
  };
  const observer = new ResizeObserver(size);

  let widened = 0,
    seatOver: number | null = null;
  const ray = new THREE.Raycaster();
  // Pressing the right-hand page of the open book turns it, the left-hand one turns back.
  const leafAt = (): -1 | 0 | 1 => {
    if (inside !== MENU || piece !== BOOK) return 0;
    ray.layers.enable(1);
    const hit = ray.intersectObject(book.reach)[0];
    if (!hit) return 0;
    if (!book.leaf) return 1;
    return book.reach.worldToLocal(hit.point).x > 0 ? 1 : -1;
  };
  /** A whole leaf on (1) or back (-1). */
  const read = (by: number) => {
    const before = book.leaf;
    if (by) book.turn(before + by);
    if (book.leaf !== before) events.onLeaf(book.leaf);
  };
  const under = (e: PointerEvent) => {
    touched = null;
    seatOver = null;
    const r = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
    if (guide.leads) return null;
    if (!opened) return ray.intersectObject(gateHit).length ? ('door' as const) : null;
    if (inside === MENU && (piece === null || piece === DISPLAY)) {
      ray.layers.enable(1);
      const all = piece === null ? [tableHit, bookHit] : [];
      const hit = ray.intersectObjects([...table.hits, ...all])[0]?.object.userData.piece as
        | number
        | undefined;
      // From the doorway one first steps up to the display, and then to what stands on it.
      if (hit !== undefined) touched = piece === null && hit !== BOOK ? DISPLAY : hit;
    }
    if (inside === LIBRARY && !glide && (piece === null || isShelf(piece))) {
      const hit = ray.intersectObjects([tower.screen, tower.cloth])[0]?.object;
      if (hit) touched = hit === tower.screen ? MONITOR : HISTORY;
      else {
        a.copy(ray.ray.origin);
        hallway.worldToLocal(a);
        b.copy(ray.ray.origin).add(ray.ray.direction);
        hallway.worldToLocal(b).sub(a);
        const spot = tower.seen(a, b);
        if (spot !== null && SHELF + spot !== piece) touched = SHELF + spot;
      }
    }
    if (inside === MEMOIRS && !glide) {
      ray.layers.enable(1);
      const hit = past.seen(ray);
      if (hit !== null && (piece === null || hit !== tube()))
        touched = hit < past.screens ? TUBE + hit : ART + hit - past.screens;
    }
    if (inside === STUDIO && !glide && piece === null && ray.intersectObject(atelier.hit).length)
      touched = FUJI;
    if (
      inside === ISLAND &&
      !glide &&
      piece === null &&
      isle &&
      ray.intersectObject(isle.hit).length
    )
      touched = LUNA;
    if (inside === MEMBER && !glide && piece !== SIGNUP) {
      const hit = ray.intersectObjects(club.hits)[0],
        id = hit?.object.name,
        at = GIFTS.findIndex((gift) => gift.id === id),
        // From the door one steps up to the table first, and then to what lies in it.
        spot =
          id === 'daftar'
            ? SIGNUP
            : id === 'cctv'
              ? // First all cameras, then the one that is pressed, and back again.
                piece === CCTV && hit.uv
                ? CCTV +
                  1 +
                  Math.min(2, Math.floor(hit.uv.x * 3)) +
                  3 * Math.min(2, Math.floor((1 - hit.uv.y) * 3))
                : CCTV
              : at < 0
                ? null
                : GIFT + (piece === null ? 0 : at);
      if (spot !== null && spot !== piece) touched = spot;
    }
    seatOver = null;
    if (inside === LAST && !glide && piece !== SHOW) {
      seatOver = ray.intersectObject(cosmos.pads)[0]?.instanceId ?? null;
      cosmos.hover(seatOver ?? -1);
      if (seatOver === null && ray.intersectObject(cosmos.hit).length) touched = SHOW;
    }
    if (inside === NOISE && !glide) {
      const hit = ray.intersectObjects(gig.hits)[0]?.object.name,
        spot = ON_STAGE + STAGE.findIndex(({ id }) => id === hit);
      // The tablet can be pressed again: that starts and stops the music.
      if (hit && (spot !== piece || spot === TABLET)) touched = spot;
    }
    if (inside !== null || going !== null) return null;
    if (walk < -0.5) return ray.intersectObject(gateHit).length ? ('door' as const) : null;
    const hit = ray.intersectObjects(targets)[0];
    return hit ? (hit.object.userData.pick as number) : null;
  };
  let grab: {
      x: number;
      y: number;
      from: number;
      last: number;
      lastY: number;
      moved: boolean;
      id: number;
    } | null = null,
    settle = 0;
  /** How far a finger goes to turn a leaf over completely. */
  const reading = () => Math.min(canvas.clientWidth * 0.8, 620);
  const say = () => {
    const now = THREE.MathUtils.clamp(Math.round(target), EXIT, LAST);
    if (now !== stop) events.onStop((stop = now));
  };
  /** Fingers on the sky: two of them pull a picture closer. */
  const fingers = new Map<number, [number, number]>();
  let pinch = 0;
  const apart = () => {
    const [p, q] = [...fingers.values()];
    return Math.hypot(p[0] - q[0], p[1] - q[1]);
  };
  const down_ = (e: PointerEvent) => {
    if (guide.leads || (inside === LAST && piece === SHOW)) {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        pinch = apart();
        grab = null;
        return;
      }
    }
    grab = {
      x: e.clientX,
      y: e.clientY,
      last: e.clientX,
      lastY: e.clientY,
      from: target,
      moved: false,
      id: e.pointerId,
    };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const now = apart();
        if (guide.leads) guide.zoomBy(Math.log(now / pinch) * 1.1);
        else cosmos.guide.zoomBy(Math.log(now / pinch) * 0.45);
        pinch = now;
        return;
      }
    }
    hovered = under(e);
    canvas.style.cursor = guide.leads
      ? 'grab'
      : hovered !== null || touched !== null || seatOver !== null || (!grab?.moved && leafAt())
        ? 'pointer'
        : opened &&
            (inside === null ||
              [MENU, LIBRARY, MEMOIRS, STUDIO, NOISE, ISLAND, MEMBER, LAST].includes(inside))
          ? 'grab'
          : 'default';
    if (!grab || grab.id !== e.pointerId) return;
    const dx = e.clientX - grab.x,
      dy = e.clientY - grab.y;
    if (!grab.moved && Math.hypot(dx, dy) < 9) return;
    grab.moved = true;
    if (guide.leads) {
      const speed = portrait ? 0.0062 : 0.0042;
      guide.drag((e.clientX - grab.last) * speed, (e.clientY - grab.lastY) * speed * 0.7);
      grab.last = e.clientX;
      grab.lastY = e.clientY;
      return;
    }
    if (inside === MENU) {
      // Up close one turns the piece; from further away one walks around the table.
      if (piece === BOOK) {
        book.drag(THREE.MathUtils.clamp(dx / reading(), -1, 1));
      } else if (piece !== null && piece !== DISPLAY) turnedTo += (e.clientX - grab.last) * 0.011;
      else {
        const far = portrait ? 0.5 : 0.95;
        aroundTo = THREE.MathUtils.clamp(aroundTo - (e.clientX - grab.last) * 0.005, -far, far);
      }
      grab.last = e.clientX;
    }
    if (inside === LIBRARY) {
      const speed = portrait ? 0.0042 : 0.0026;
      const across = e.clientX - grab.last,
        up = e.clientY - grab.lastY;
      if (piece === null) {
        aroundTo = THREE.MathUtils.clamp(aroundTo - across * speed, -1.2, 1.2);
        tiltTo = THREE.MathUtils.clamp(tiltTo + up * speed, -0.42, 0.78);
      } else if (piece === HISTORY) tiltTo += up * speed * 1.1;
      else if (isShelf(piece)) {
        tiltTo = THREE.MathUtils.clamp(tiltTo + up * speed * 0.6, -0.5, 0.5);
        stroll(across * speed * 0.55);
      }
      grab.last = e.clientX;
      grab.lastY = e.clientY;
    }
    if (inside === STUDIO && piece !== null) {
      turnedTo += (e.clientX - grab.last) * 0.011;
      grab.last = e.clientX;
    }
    if ((inside === MEMOIRS || inside === STUDIO) && piece === null) {
      const speed = portrait ? 0.0052 : 0.0034;
      aroundTo -= (e.clientX - grab.last) * speed;
      tiltTo = THREE.MathUtils.clamp(tiltTo + (e.clientY - grab.lastY) * speed * 0.5, -0.28, 1.25);
      grab.last = e.clientX;
      grab.lastY = e.clientY;
    }
    if (inside === ISLAND) {
      const speed = portrait ? 0.0056 : 0.0036;
      aroundTo -= (e.clientX - grab.last) * speed;
      tiltTo = THREE.MathUtils.clamp(tiltTo + (e.clientY - grab.lastY) * speed * 0.6, -0.9, 1);
      if (piece !== null) aroundTo = THREE.MathUtils.clamp(aroundTo, -1.1, 1.1);
      grab.last = e.clientX;
      grab.lastY = e.clientY;
    }
    if (inside === MEMBER && piece === SHIRT) {
      // Across: the mannequin turns. Up and down: from its hair to its shoes.
      club.turn((e.clientX - grab.last) * 0.0105);
      tiltTo = THREE.MathUtils.clamp(tiltTo + (e.clientY - grab.lastY) * 0.0026, -0.62, 0.4);
      grab.last = e.clientX;
      grab.lastY = e.clientY;
    }
    if (inside === MEMBER && piece === GIFT) {
      aroundTo = THREE.MathUtils.clamp(aroundTo + (grab.last - e.clientX) * 0.005, -1, 1);
      grab.last = e.clientX;
    }
    if (inside === LAST) {
      const speed = portrait ? 0.0046 : 0.0028,
        across = (e.clientX - grab.last) * speed;
      if (piece === SHOW) {
        cosmos.guide.letGo();
        aroundTo = Math.abs(aroundTo - around) > 0.6 ? around : aroundTo;
      }
      aroundTo =
        piece === SHOW || piece === CARPET
          ? aroundTo - across
          : THREE.MathUtils.clamp(aroundTo - across, -1.3, 1.3);
      tiltTo = THREE.MathUtils.clamp(tiltTo + (e.clientY - grab.lastY) * speed * 0.7, -0.9, 1.1);
      grab.last = e.clientX;
      grab.lastY = e.clientY;
    }
    if (inside === MEMBER && piece === null) {
      const speed = portrait ? 0.0048 : 0.003;
      aroundTo = THREE.MathUtils.clamp(aroundTo - (e.clientX - grab.last) * speed, -1.35, 1.35);
      tiltTo = THREE.MathUtils.clamp(tiltTo + (e.clientY - grab.lastY) * speed * 0.5, -0.4, 0.4);
      grab.last = e.clientX;
      grab.lastY = e.clientY;
    }
    if (inside === NOISE && piece === null) {
      const speed = portrait ? 0.0036 : 0.0022;
      aroundTo = THREE.MathUtils.clamp(aroundTo - (e.clientX - grab.last) * speed, -0.4, 0.4);
      tiltTo = THREE.MathUtils.clamp(tiltTo + (e.clientY - grab.lastY) * speed * 0.5, -0.12, 0.5);
      grab.last = e.clientX;
      grab.lastY = e.clientY;
    }
    if (inside !== null || going !== null) return;
    if (opened) {
      const pull = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      target = THREE.MathUtils.clamp(
        grab.from - (pull / Math.min(innerWidth, 700)) * 2,
        EXIT,
        LAST,
      );
      settle = 0;
      say();
    }
  };
  /** Along the shelves; the genre one comes to is told to the page. */
  const stroll = (by: number) => {
    if (!isShelf(piece)) return;
    const { high } = tower.spots[piece - SHELF];
    roundTo = THREE.MathUtils.clamp(
      roundTo + by,
      (high ? WALK.first : WALK.landing) + 0.12,
      WALK.end - 0.12,
    );
    const next = SHELF + tower.spotAt(roundTo, high);
    if (next !== piece) {
      piece = next;
      tower.forget();
      events.onPiece(next);
    }
  };
  const up = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (!grab || grab.id !== e.pointerId) return;
    const { moved, from, x } = grab;
    grab = null;
    if (guide.leads) {
      under(e);
      if (!moved) guide.tap(ray.ray);
    } else if (inside === MENU && piece === BOOK) {
      under(e);
      book.drop();
      const by = (e.clientX - x) / reading();
      if (!moved) read(leafAt());
      else if (Math.abs(by) > 0.18) read(-Math.sign(by));
    } else if (!moved) {
      const pick = under(e);
      if (pick !== null) events.onPick(pick);
      else if (seatOver !== null) events.onSeat(seatOver);
      else if (touched !== null) events.onPiece(touched);
      else if (inside === LAST && piece === SHOW && !glide) {
        // Whatever stands where the finger meets the dome.
        const way = ray.ray.direction,
          eye = orbit.worldToLocal(a.copy(ray.ray.origin)).sub(VIEW.centre),
          half = eye.dot(way),
          far = -half + Math.sqrt(Math.max(0, half * half - eye.lengthSq() + DOME * DOME));
        cosmos.guide.pick(eye.addScaledVector(way, far).normalize());
      }
    } else if (opened && inside === null) {
      // A short flick is enough to reach the next room.
      const gone = target - from;
      target = Math.abs(gone) > 0.12 ? (gone > 0 ? Math.ceil(target) : Math.floor(target)) : from;
      say();
    }
    if (e.pointerType === 'touch') {
      hovered = touched = null;
      pointer.set(0, 0);
    }
  };
  const cancel = () => {
    fingers.clear();
    grab = null;
    book.drop();
    target = Math.round(target);
  };
  const leave = () => {
    hovered = touched = null;
    pointer.set(0, 0);
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    if (guide.leads) {
      // Two fingers on a trackpad that are spread come as a wheel with the control key, in small steps.
      const by = THREE.MathUtils.clamp(-e.deltaY * (e.deltaMode ? 24 : 1), -120, 120);
      guide.zoomBy(by * (e.ctrlKey ? 0.012 : 0.0018));
      return;
    }
    if (inside === LAST && piece === SHOW)
      cosmos.guide.zoomBy(
        THREE.MathUtils.clamp(-e.deltaY * (e.deltaMode ? 24 : 1), -90, 90) * 0.0014,
      );
    if (inside === LIBRARY && piece === HISTORY)
      tiltTo -= e.deltaY * (e.deltaMode ? 24 : 1) * 0.002;
    if (inside === LIBRARY) stroll(-(e.deltaX || e.deltaY) * (e.deltaMode ? 24 : 1) * 0.0012);
    if (!opened || inside !== null || going !== null) return;
    const step =
      (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 24 : 1);
    target = THREE.MathUtils.clamp(
      target + THREE.MathUtils.clamp(step, -120, 120) * 0.0022,
      EXIT,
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
    warming = opened ? -1 : (cold.shift() ?? -1);
    // A device that cannot keep up gets a lighter picture instead of a stuttering one.
    if (since > 1.5 && raw < 0.3) {
      counted++;
      if (raw > 0.03) slow++;
      if (counted === 70) {
        if (slow > 42) {
          if (ratio > 1) {
            ratio = Math.max(1, ratio * 0.7);
            size();
          } else if (!plain) {
            plain = true;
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
    const led = guide.leads;
    if (guide.active) {
      guide.run(dt, {
        gate: openness,
        shelf: shelf.rotation.y,
        hill: isle?.hill ?? null,
        portrait,
        still,
      });
      if (led) {
        if (inside !== guide.room) {
          inside = guide.room;
          settling = 3;
        }
        target = walk = guide.along;
        pace = 0;
        say();
      }
    }
    // Under a finger the hall follows at once; otherwise one strolls from door to door.
    if (still || led) walk = target;
    else {
      const held = !!grab?.moved || settle > 0,
        soft = held ? 0.16 : 0.85,
        k = 2 / soft,
        x = k * dt,
        fade = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x),
        // Far away one walks a little faster, though never in a rush.
        most = (held ? 9 : Math.max(0.62, Math.abs(target - walk) * 0.42)) * soft,
        gap = THREE.MathUtils.clamp(walk - target, -most, most),
        goal = walk - gap,
        push = (pace + k * gap) * dt;
      pace = (pace - k * push) * fade;
      walk = goal + (gap + push) * fade;
      if (Math.abs(walk - target) < 0.0004 && Math.abs(pace) < 0.001) {
        walk = target;
        pace = 0;
      }
    }
    ajar += ((hovered === 'door' ? 1 : 0) - ajar) * ease(5);
    // It rolls shut again behind the guest.
    const wide = guide.active ? guide.leaving : going !== null ? opened : opened && arrival < 1,
      roll = dt / (still ? 0.01 : 3.3);
    openness = THREE.MathUtils.clamp(openness + (wide ? roll : -roll), 0, 1);
    lit = THREE.MathUtils.clamp(
      lit + (opened && !(led && pose.at.z > 1.6) ? roll * (led ? 2.5 : 1) : -roll),
      0,
      1,
    );
    // A heavy wheel: it takes a moment to start and turns exactly as far as it travels.
    const away = Math.max(ajar * 0.16, THREE.MathUtils.smootherstep(openness, 0, 1) * 4.12);
    leaf.position.x = away;
    leaf.rotation.z = -away / GATE.leaf;
    const light = Math.min(1, away / 2.6);
    sill.material.opacity = 0.05 + light * 0.5;
    sill.position.x = (light - 1) * 1.2 * (away > 0.02 ? 1 : 0);
    sill.scale.x = 0.4 + light * 0.6;
    const evening = 1 - lit * 0.85;
    // Outside, the bulb is all the light there is.
    // The hall is bright from end to end; in a room only what belongs to it gives light.
    airy += ((opened && inside === null ? 1 : 0) - airy) * ease(2.4);
    sky.intensity = 0.07 + (0.35 + 0.95 * airy) * lit;
    sky.color.setHex(0xe8eefc).lerp(daylight, airy);
    const haze = scene.fog as THREE.Fog;
    haze.near = 9 + 11 * airy;
    haze.far = 34 + 66 * airy;
    street.intensity = 11.5 * evening;
    halo.material.opacity = 0.07 * evening;
    const beyondDoor = pose.at.z < -1 && going === null;
    outside.group.visible = !beyondDoor;
    // The bulb swings slowly: redrawing its shadows every third frame is enough.
    street.shadow.autoUpdate = false;
    if (!beyondDoor && (still || ++drawn % 3 === 1)) street.shadow.needsUpdate = true;
    if (!still && !beyondDoor) {
      // The bulb hangs still until the view moves: then it lags behind, swings out and settles.
      // Now and then a breath of wind reaches it too.
      if ((calm -= dt) < 0) {
        calm = 5 + Math.random() * 8;
        swing.vx += (Math.random() - 0.4) * 0.022;
        swing.vz += (Math.random() - 0.5) * 0.008;
      }
      swing.vx += (seenFrom.x - drift.x) * 0.075 - (swing.x * 2.4 + swing.vx * 0.42) * dt;
      swing.vz += (drift.y - seenFrom.y) * 0.03 - (swing.z * 2.7 + swing.vz * 0.5) * dt;
      swing.x = THREE.MathUtils.clamp(swing.x + swing.vx * dt, -0.075, 0.075);
      swing.z = THREE.MathUtils.clamp(swing.z + swing.vz * dt, -0.03, 0.03);
      hang.rotation.set(swing.z, 0, swing.x);
      outside.fly(dt, time);
    }
    seenFrom.copy(drift);
    cast();
    const pointed = inside === LAST && piece === SHOW ? cosmos.guide.aim() : null;
    if (pointed) {
      // The guide points something out: the head turns that way, without haste.
      const to = Math.atan2(pointed.x, -pointed.z);
      aroundTo = around + Math.atan2(Math.sin(to - around), Math.cos(to - around));
      tiltTo = Math.asin(pointed.y / pointed.length()) - 0.6;
    }
    around += (aroundTo - around) * ease(pointed ? 1.5 : 5);
    turned += (turnedTo - turned) * ease(7);
    if (menu.g.visible) {
      table.pieces.forEach(({ turn }, i) => {
        const to = piece === i ? turned : 0,
          // Back on the table it goes the short way round.
          by = Math.atan2(Math.sin(to - turn.rotation.y), Math.cos(to - turn.rotation.y));
        if (Math.abs(by) > 0.001) {
          turn.rotation.y += piece === i ? by : by * ease(5);
          shadows = 2;
        }
        const lift = touched === i ? 0.7 : 0;
        if (Math.abs(lift - turn.position.y) > 0.005) {
          turn.position.y += (lift - turn.position.y) * ease(9);
          shadows = 2;
        }
      });
      if (Math.abs((inside ?? walk) - MENU) < 1.2) book.prepare();
      if (book.move(dt, still)) shadows = 2;
      aside += ((book.leaf ? 0 : 1) - aside) * ease(4.5);
      // The lamp swings over to what is being looked at.
      const at = beamer.target.position,
        to =
          -TABLE +
          (inside !== MENU || piece === null
            ? 1.1
            : piece === BOOK
              ? STAND
              : piece === DISPLAY
                ? 0.35
                : 0);
      if (Math.abs(to - at.z) > 0.002) {
        at.z += (to - at.z) * ease(3);
        aimCan();
        shadows = 2;
      }
      beamer.intensity =
        23 * THREE.MathUtils.smoothstep(1.6 - Math.abs((inside ?? walk) - MENU), 0, 0.6);
      if (shadows > 0) {
        beamer.shadow.needsUpdate = true;
        shadows--;
      }
    }
    tilt += (tiltTo - tilt) * ease(5);
    // Along the shelves at a walk, however far it is.
    const along = (roundTo - round) * ease(2.6),
      most = still ? 9 : 1.25 * dt;
    round += THREE.MathUtils.clamp(along, -most, most);
    // The secret door: a finger's breadth ajar for the guest in front of it.
    if (swinging) {
      swinging.t += dt / (swinging.into ? 5.8 : 5.4);
      const { from, open, shut, t, into } = swinging,
        first = THREE.MathUtils.smootherstep(t, into ? 0.1 : 0, into ? 0.55 : 0.34),
        second = THREE.MathUtils.smootherstep(t, into ? 0.92 : 0.66, into ? 1.3 : 1.06);
      shelf.rotation.y = from + (open - from) * first + (shut - open) * second;
      if (second === 1) {
        shelf.rotation.y = 0;
        swinging = null;
      }
    } else {
      const crack = led
        ? guide.before(LIBRARY) < 2.1
          ? Math.PI / 2
          : 0
        : inside === null && Math.abs(walk - LIBRARY) < 0.5
          ? hovered === LIBRARY
            ? 0.2
            : 0.075
          : 0;
      shelf.rotation.y += (crack - shelf.rotation.y) * ease(2.6);
    }
    const gape = Math.abs(Math.sin(shelf.rotation.y)),
      // With Luna the bookcase stands open while she is near it.
      ajarred = led && gape > 0.03,
      within = inside === LIBRARY || !!swinging || ajarred;
    // Drawn once at the very start, or the first turn of the door would stutter.
    tower.group.visible = within || warming === LIBRARY;
    ember.visible = !tower.group.visible;
    // Near the Memoirs room they are the shine of all those screens, never quite still.
    const recall =
      within || !opened
        ? 0
        : THREE.MathUtils.smoothstep(1.25 - Math.abs((inside ?? walk) - MEMOIRS), 0, 0.7);
    if (recall) {
      lend(candle.position, 0, 1.35, MIDDLE + 1.5);
      lend(bulbs.position, 0.3, 1.7, MIDDLE - 1.7);
    } else {
      candle.position.copy(tower.flame);
      bulbs.position.copy(tower.nook);
    }
    const flicker = still
      ? 1
      : 0.93 + 0.07 * Math.sin(time * 7.3) * Math.sin(time * 3.1 + 1) + 0.03 * Math.sin(time * 17);
    candle.color.setHex(recall ? 0xffc890 : 0xffc48c);
    bulbs.color.setHex(recall ? 0xbfd4e6 : 0xffc88c);
    // Halfway to the studio next door they go out for a moment, and come on again there.
    const lent = recall * THREE.MathUtils.smoothstep(MEMOIRS + 0.5 - (inside ?? walk), 0, 0.4);
    candle.intensity = within ? 10 : 10 * lent * flicker;
    bulbs.intensity = within ? 13 : 5 * lent * (2 - flicker);
    past.run(dt, recall);
    // In the studio: a warm lamp over the table and one at the stool.
    const posing =
      within || !opened
        ? 0
        : THREE.MathUtils.smoothstep(0.5 - Math.abs((inside ?? walk) - STUDIO), 0, 0.4);
    if (Math.abs((inside ?? walk) - STUDIO) < 0.5) {
      // Taken anew while the lamps come on, and whenever a photo arrives in its frame.
      if (posing < 1 || atelier.renewed()) wanted = 18;
      const { warm, fill } = atelier;
      lend(candle.position, warm.x, warm.y, warm.z, parlour);
      lend(bulbs.position, fill.x, fill.y, fill.z, parlour);
      candle.color.setHex(0xffd2a0);
      bulbs.color.setHex(0xfff0dc);
      candle.intensity = 13 * posing;
      bulbs.intensity = 4 * posing;
    }
    // The musicians play for whoever is with them or looks in from the hall.
    {
      const near = Math.abs((inside ?? walk) - NOISE);
      if (opened && near < 1.6)
        band.wake(async (o) => {
          await renderer.compileAsync(o, camera, scene);
          // The mirrors have to see them as well.
          wanted = 18;
        });
      band.group.visible = near < 1.1 && !within;
      if (band.group.visible && band.here && near < 0.7) band.run(dt);
    }
    // The acoustic stage: nothing but its lamp and the bulbs on the floor gives light.
    const playing =
      within || !opened
        ? 0
        : THREE.MathUtils.smoothstep(0.5 - Math.abs((inside ?? walk) - NOISE), 0, 0.4);
    // From the hall the room shows lit, and the hall stays as it is. Its light goes down only in the
    // doorway, where nothing of its walls is in sight any more.
    booth.worldToLocal(a.copy(pose.at));
    const before = dusk,
      nearby =
        Math.abs((inside ?? walk) - NOISE) < 0.5 &&
        Math.abs(a.x) < (led && inside === NOISE ? 9 : 1.6) &&
        (!led || inside === NOISE);
    dusk = nearby ? THREE.MathUtils.smoothstep(1.3 - a.z, 0, portrait ? 0.45 : 0.6) : 0;
    // The glass door opens for whoever comes in, and shuts behind them once they are back outside.
    const wideOpen =
      inside === NOISE || (nearby && a.z < 1) || (led && guide.before(NOISE) < 1.9) ? 1 : 0;
    unlatched =
      still || since < 0.2
        ? wideOpen
        : THREE.MathUtils.clamp(unlatched + ((wideOpen * 2 - 1) * dt) / 2.4, 0, 1);
    panes.open(THREE.MathUtils.smootherstep(unlatched, 0, 1));
    if (Math.abs((inside ?? walk) - NOISE) < 0.5) {
      if (playing < 1 || dusk !== before) wanted = 18;
      const { shade, bulbs: string } = gig.lamps;
      lend(candle.position, shade.x, shade.y, shade.z, booth);
      lend(bulbs.position, string.x, string.y, string.z, booth);
      candle.color.setHex(0xffb26c);
      bulbs.color.setHex(0xffad68);
      candle.intensity = 2.6 * playing;
      bulbs.intensity = (3.3 + 2.5 * (1 - dusk)) * playing;
    }
    // The Member Room: the round lamp under the ceiling, and the one on the desk.
    {
      const near = Math.abs((inside ?? walk) - MEMBER),
        shown = within || !opened ? 0 : THREE.MathUtils.smoothstep(0.5 - near, 0, 0.4);
      lounge.worldToLocal(a.copy(pose.at));
      // The hall's own light goes down as one steps in.
      subdued =
        near < 0.5 && Math.abs(a.x) < 3.4 && (!led || inside === MEMBER)
          ? THREE.MathUtils.smoothstep(0.9 - a.z, 0, 1.3)
          : 0;
      const wide =
        inside === MEMBER ||
        (near < 0.5 && Math.abs(a.x) < 1.6 && a.z < 1 && !led) ||
        (led && guide.before(MEMBER) < 2)
          ? 1
          : 0;
      unbarred =
        still || warming === MEMBER
          ? wide
          : THREE.MathUtils.clamp(unbarred + ((wide * 2 - 1) * dt) / 2.8, 0, 1);
      leaves.open(THREE.MathUtils.smootherstep(unbarred, 0, 1));
      // Behind a shut door nothing has to be drawn.
      club.group.visible = unbarred > 0 || warming === MEMBER;
      if (near < 0.5) {
        const { dome, desk, gifts, picture, spot, her } = club.lamps;
        // The warm one goes with the guest: in front of the gifts, or it is the light of the picture.
        browsing += ((giftAt(piece) ? 1 : 0) - browsing) * ease(2.2);
        // While the projector runs, the room goes dark around it.
        leaning += ((piece === SIGNUP ? 1 : 0) - leaning) * ease(2.2);
        c.lerpVectors(dome, gifts, browsing).lerp(picture, leaning);
        lend(candle.position, c.x, c.y, c.z, lounge);
        lend(bulbs.position, desk.x, desk.y, desk.z, lounge);
        candle.color.setHex(0xffd3a2).lerp(mellow, Math.max(browsing, leaning));
        bulbs.color.setHex(0xffb47a);
        // The show case lights itself: the room around it stays dark.
        const cased = giftAt(piece) && piece !== SHIRT ? 1 : 0;
        encased += (cased - encased) * ease(2.2);
        candle.intensity = (9.5 - 3.5 * browsing - 4.4 * encased) * (1 - 0.92 * leaning) * shown;
        bulbs.intensity = 3.4 * (1 - 0.6 * leaning) * shown;
        // The lamp of the menu table, which nobody sees from here, is the spotlight on the mannequin.
        menu.g.worldToLocal(lounge.localToWorld(beamer.position.copy(spot)));
        menu.g.worldToLocal(lounge.localToWorld(beamer.target.position.copy(her)));
        beamer.angle = 0.36;
        beamer.intensity = 15 * (1 - 0.8 * leaning) * shown * unbarred;
        // She turns slowly: her shadow need not be drawn for every picture.
        beamer.shadow.needsUpdate = beamer.intensity > 0 && (since < 1 || ++drawn % 3 === 0);
        borrowed = true;
      } else if (borrowed) {
        borrowed = false;
        beamer.position.set(0.5, 3.72, -TABLE + LAMP);
        beamer.target.position.set(0, table.top - 0.1, -TABLE + 1.1);
        beamer.angle = 0.5;
        shadows = 2;
      }
      if (opened && near < 2) club.wake();
      if (club.group.visible && near < 1.1) club.run(dt, time, piece === SIGNUP);
    }
    if (opened && Math.abs((inside ?? walk) - ISLAND) < 2.6) {
      wake();
      isle?.run(
        dt,
        time,
        still,
        inside === ISLAND && (piece !== null || diving) ? around : null,
        -around,
      );
    }
    dive += ((diving ? 1 : 0) - dive) * ease(diving ? 2.4 : 9);
    sky.intensity *= (1 - 0.75 * dusk) * (1 - 0.5 * subdued) * (1 - 0.4 * leaning);
    {
      // The planetarium wakes as one comes down the hall; inside, nothing but its own light is left.
      const off = Math.abs((inside ?? walk) - LAST),
        near = opened ? THREE.MathUtils.smoothstep(2.4 - off, 0, 1.1) : 0;
      orbit.worldToLocal(a.copy(pose.at));
      hush = off < 0.6 && (!led || a.z < 1) ? THREE.MathUtils.smoothstep(1.4 - a.z, 0, 2.2) : 0;
      sky.intensity *= 1 - 0.93 * hush;
      cosmos.group.visible = near > 0 || warming === LAST;
      dust.visible = !(inside === LAST && piece === SHOW);
      if (cosmos.group.visible)
        cosmos.run(
          dt,
          near,
          inside === LAST && piece === SHOW,
          still,
          renderer.getPixelRatio(),
          inside === LAST,
        );
    }
    atelier.turn(-0.32 + turned);
    threshold.material.opacity = Math.min(1, gape * 1.6) * 0.5;
    threshold.scale.x = 0.5 + gape * 0.5;
    if (within && !still) tower.move(time);
    if (within) tower.pull(ease(3));
    const lensTo =
      inside === LIBRARY ||
      inside === LAST ||
      ((inside === MEMOIRS || inside === STUDIO || inside === ISLAND || inside === MEMBER) &&
        piece === null)
        ? led
          ? 0.5
          : 1
        : 0;
    if (Math.abs(lensTo - lens) > 0.0005) {
      lens = still ? lensTo : lens + (lensTo - lens) * ease(glide ? 1.1 : 3);
      camera.fov = field();
    }
    // A picture that covers the dome is seen with wide eyes, and speed widens them too.
    const eyes =
      inside === LAST && piece === SHOW
        ? THREE.MathUtils.smoothstep(cosmos.guide.spread(), 16, 72) * 26 + cosmos.guide.rush() * 13
        : 0;
    const nearer = led ? guide.lens : near + (1 - near) * ease(4);
    if (eyes || widened || nearer !== near) {
      near = Math.abs(nearer - 1) < 0.0005 ? 1 : nearer;
      camera.fov = field() + eyes;
    }
    widened = eyes;
    aim();
    let seen = 1;
    if (led) {
      pose.at.copy(guide.eye.at);
      pose.look.copy(guide.eye.look);
      pose.shift.multiplyScalar(1 - ease(3));
      upright.set(0, 1, 0);
    } else if (going !== null) {
      going += dt / 4.6;
      if (opened) {
        // Out through the opening into the dark, and then the front of the door comes into view.
        const u = THREE.MathUtils.smootherstep(going, 0.34, 0.8);
        pose.at.lerpVectors(out, street0, u);
        pose.look.lerp(beyond, ease(3));
        pose.shift.multiplyScalar(1 - ease(3));
        seen = 1 - THREE.MathUtils.smoothstep(going, 0.6, 0.76);
        if (going >= 0.77) {
          opened = false;
          target = walk = stop = 0;
          aim();
          pose.at.copy(want.at).z += 1.6;
          pose.look.copy(want.look);
          pose.shift.copy(want.shift);
          drift.set(0, 0);
          seen = 0;
          events.onOut();
        }
      } else {
        pose.at.lerp(want.at, ease(2.2));
        seen = THREE.MathUtils.smoothstep(going, 0.77, 1);
        if (going >= 1) going = null;
      }
    } else if (arrival < 1) {
      // Straight through the middle of the open doors, and only then towards a room.
      const before = arrival;
      arrival = Math.min(1, arrival + dt / 6.6);
      if (before < 0.7 && arrival >= 0.7) events.onArrived();
      const go = THREE.MathUtils.clamp((arrival - 0.27) / 0.73, 0, 1),
        u = 0.5 - 0.5 * Math.cos(go * Math.PI);
      path.points[3].copy(want.at);
      path.getPoint(u, pose.at);
      pose.look
        .copy(from.look)
        .lerp(ahead, THREE.MathUtils.smootherstep(u, 0.05, 0.6))
        .lerp(want.look, THREE.MathUtils.smootherstep(u, 0.5, 1));
      pose.shift.lerpVectors(from.shift, want.shift, u);
    } else if (glide) {
      // Sets off gently, passes through the middle of the doorway and comes to rest as gently.
      glide.t = Math.min(1, glide.t + dt / glide.time);
      // Leaving the library, one waits for the door to turn first.
      const u = THREE.MathUtils.smootherstep(
        glide.t,
        glide.way && swinging && !swinging.into ? 0.2 : 0,
        1,
      );
      if (glide.way) {
        glide.way.points.at(-1)!.copy(want.at);
        glide.way.updateArcLengths();
        glide.way.getPointAt(u, pose.at);
      } else if (glide.via) {
        a.lerpVectors(glide.at, glide.via, u);
        b.lerpVectors(glide.via, want.at, u);
        pose.at.lerpVectors(a, b, u);
      } else pose.at.lerpVectors(glide.at, want.at, u);
      pose.look.lerpVectors(glide.look, want.look, u);
      pose.shift.lerpVectors(glide.shift, want.shift, u);
      if (inside === LAST || Math.abs(walk - LAST) < 0.6) {
        // Up the stairs of the planetarium, or down again.
        const on = orbit.worldToLocal(a.copy(pose.at)),
          way = THREE.MathUtils.smoothstep(u, 0, 0.2) * (1 - THREE.MathUtils.smoothstep(u, 0.8, 1));
        on.y = onStairs(on, way);
        pose.at.copy(orbit.localToWorld(on));
      }
      if (glide.t === 1) glide = null;
    } else {
      pose.at.lerp(want.at, ease(3.2));
      pose.look.lerp(want.look, ease(3.2));
      pose.shift.lerp(want.shift, ease(3.2));
    }
    if (!led && (inside === MEMOIRS || (inside === STUDIO && piece === null))) {
      // Crossing the room one goes around the tree or the table, not through it.
      const room = inside === STUDIO ? parlour : memory,
        middle = inside === STUDIO ? CENTRE : MIDDLE;
      room.worldToLocal(a.copy(pose.at));
      const wide = Math.hypot(a.x, a.z - middle),
        least = 0.85;
      if (wide > 0.01 && wide < least * 2) {
        const k = (least + (wide * wide) / (4 * least)) / wide;
        a.x *= k;
        a.z = middle + (a.z - middle) * k;
        pose.at.copy(room.localToWorld(a));
      }
    }
    drift.lerp(pointer, ease(2.5));
    camera.up.lerp(upright, ease(3.2)).normalize();
    const sway =
      still || led || (inside === MENU && piece === BOOK)
        ? 0
        : inside === ISLAND && (piece !== null || diving)
          ? 0.008
          : inside === MEMBER && piece === SIGNUP
            ? 0.06
            : inside !== null && inside !== MENU && piece !== null
              ? 0.15
              : inside === MENU
                ? piece === null || piece === DISPLAY
                  ? 0.5
                  : 0.25
                : 1;
    camera.position.set(
      pose.at.x + drift.x * 0.14 * sway * Math.max(0.2, arrival),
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
    renderer.toneMappingExposure = 1.05 * seen;
    camera.setViewOffset(w, h, pose.shift.x * w, pose.shift.y * h, w, h);

    const here = inside ?? walk,
      // The library shuts its door behind the guest, and behind Luna once the eye has followed her.
      shutIn =
        inside === LIBRARY &&
        !swinging &&
        !glide?.via &&
        !(led && (ajarred || guide.within !== LIBRARY));
    rooms.forEach((room, i) => {
      // The library shuts its door behind the guest: nothing else is in sight.
      const near = shutIn ? i === LIBRARY : Math.abs(i - here) < 2.6;
      room.g.visible = opened ? near : warming === i;
      if (!near) return;
      room.warmth += ((hovered === i || inside === i ? 1 : 0) - room.warmth) * ease(5);
      // The pool of light on the floor steps back behind the page one is reading.
      room.floor.material.opacity =
        (0.4 + room.warmth * (inside === MENU && piece === BOOK ? -0.32 : 0.2)) *
        (room.dark ? cosmos.glow * 1.3 : 1);
      room.plaque.light.opacity = 0.8 + room.warmth * 0.15;
      const lamp = lamps[i % 3];
      if (Math.abs(i - here) < 1.5) {
        const { side, z } = place[i],
          reach = DEPTH - 0.7;
        lamp.position.set(side * (HALF + reach), 3.85, z - (side ? 0 : reach));
        lamp.target.position.copy(room.center).setY(0);
        lamp.distance = i === LIBRARY ? 12 : i === MEMOIRS ? 15 : 8;
        lamp.color.setHex(i === LIBRARY ? 0xe9e6ea : i === MEMOIRS ? 0xa8c4f2 : 0xfff0da);
        lamp.angle = i === MEMOIRS ? 0.62 : 1.22;
        if (i === MEMOIRS) {
          // The moon shines through the dome and the leaves.
          memory.localToWorld(lamp.position.copy(MOONLIGHT));
          memory.localToWorld(lamp.target.position.set(0, 0, MIDDLE + 0.3));
          lamp.intensity = 190 * THREE.MathUtils.smoothstep(1.5 - Math.abs(i - here), 0, 0.6);
          return;
        }
        if (i === STUDIO) {
          parlour.localToWorld(lamp.position.copy(atelier.lamp));
          parlour.localToWorld(lamp.target.position.set(0, 0, CENTRE));
          lamp.color.setHex(0xffe3bf);
          lamp.intensity = 19 * THREE.MathUtils.smoothstep(1.5 - Math.abs(i - here), 0, 0.6);
          return;
        }
        if (i === NOISE) {
          booth.localToWorld(lamp.position.copy(gig.lamps.key));
          booth.localToWorld(lamp.target.position.copy(gig.lamps.aim));
          lamp.color.setHex(0xffc084);
          lamp.intensity = 7 * THREE.MathUtils.smoothstep(1.5 - Math.abs(i - here), 0, 0.6);
          return;
        }
        if (i === MEMBER) {
          lounge.localToWorld(lamp.position.copy(club.lamps.key));
          lounge.localToWorld(lamp.target.position.copy(club.lamps.aim));
          lamp.color.setHex(0xffcb9f);
          lamp.distance = 12;
          lamp.intensity =
            10 *
            (1 - 0.86 * leaning) *
            THREE.MathUtils.smoothstep(1.5 - Math.abs(i - here), 0, 0.6);
          return;
        }
        if (i === LAST) {
          // A little blue from the top of the dome: it gives the steps their shadows.
          orbit.localToWorld(lamp.position.copy(VIEW.centre).add(a.set(0.7, 4.7, 0.6)));
          orbit.localToWorld(lamp.target.position.copy(VIEW.centre).setY(VIEW.door.y - 1.62));
          lamp.color.setHex(0x3f74ff);
          lamp.angle = 0.84;
          lamp.distance = 20;
          lamp.intensity = 46 * cosmos.glow;
          return;
        }
        // The meadow has a light of its own.
        if (i === ISLAND) {
          lamp.intensity = 0;
          return;
        }
        if (i === LIBRARY) {
          // High up in the tower, it falls past the hanging books.
          hallway.localToWorld(lamp.position.set(SEAT.x - 0.4, 6.8, SEAT.z + 1.9));
          hallway.localToWorld(lamp.target.position.set(SEAT.x, 0, SEAT.z));
          lamp.intensity = within ? 78 : 0;
          return;
        }
        lamp.intensity =
          (room.dark ? 0 : 1) *
          // Low around the menu table, which has a lamp of its own.
          (i === MENU ? 30 - room.warmth * 21 : 30 + room.warmth * 9) *
          THREE.MathUtils.smoothstep(1.5 - Math.abs(i - here), 0, 0.6);
      }
    });
    if (inside === MEMBER || Math.abs(here - MEMBER) < 0.5) {
      // The lamp of the room next door, out of sight from in here, is the light inside the show case.
      lounge.worldToLocal(a.copy(pose.at));
      const into = THREE.MathUtils.smoothstep(-a.z, 0, 0.9) * unbarred;
      if (into > 0) {
        const lamp = lamps[(MEMBER + 1) % 3];
        lounge.localToWorld(lamp.position.copy(club.lamps.over));
        lounge.localToWorld(lamp.target.position.copy(club.lamps.case));
        lamp.color.setHex(0xffcf9a);
        lamp.angle = 1.25;
        lamp.distance = 1.6;
        lamp.intensity = 0.9 * into * (1 - 0.86 * leaning);
      }
    }
    if (dusk) {
      // The mirrors of the stage room show the hall behind the guest: the lamp of the next room, which
      // is out of sight, keeps its wall as bright as it was.
      const lamp = lamps[(NOISE + 1) % 3];
      booth.localToWorld(lamp.position.set(0, 3.4, 0.7));
      booth.localToWorld(lamp.target.position.set(0, 1.5, HALF * 2));
      lamp.color.setHex(0xfff0dd);
      lamp.angle = 1.22;
      lamp.distance = 16;
      lamp.intensity = 18 * dusk;
    }
    // Ahead of the guest: down the hall, or towards the round door on the way out.
    hall.position.set(0, 3.7, pose.at.z - 1 + 3.8 * THREE.MathUtils.clamp(-walk, 0, 1));
    hall.intensity =
      (13 + 8 * (1 - arrival)) *
      Math.max(0.25, lit) *
      Math.max(0, 1 - 2 * dusk) *
      (1 - 0.8 * subdued) *
      (1 - 0.985 * hush);
    hall.color.setHex(0xfff0dd);
    if (dusk > 0.5) {
      // By now the hall is dark, and its light moves over to the bulb in the middle of the stage room.
      booth.localToWorld(hall.position.copy(gig.lamps.pendant));
      hall.color.setHex(0xffa85c);
      hall.intensity = 8.5 * (dusk - 0.5);
    }
    if (!still) air.value = time;
    const { gloss } = (mirror.material as THREE.ShaderMaterial).uniforms;
    gloss.value += ((glossy ? 1 : 0) - gloss.value) * ease(2);
    // No reflection to draw while the floor is behind a shut door.
    // (The first frames draw it once, or the door would stutter on its first turn.)
    mirror.visible = !plain && (opened || openness > 0 || since < 0.2) && !shutIn;
    // Nothing moves under the room lamps once the guest stands inside: their shadows can rest.
    const resting =
      inside !== null && Math.abs(target - walk) < 0.001 && !swinging && !led && --settling < 0;
    for (const lamp of lamps) lamp.shadow.autoUpdate = !resting;
    // Only the shadows of the musicians go on moving; every sixth picture is enough for them.
    if (resting && inside === NOISE && !still && ++drawn % 6 === 0)
      for (const lamp of lamps) lamp.shadow.needsUpdate = true;
    survey();
    // The meadow lies behind its door and nowhere else: seen from the hall through the doorway,
    // and once the guest has stepped through, all there is.
    vale.worldToLocal(a.copy(camera.position));
    outdoors = led
      ? // Luna walks out first: until the eye has followed her through the door, it is still out there.
        opened && a.z < -0.03 && (guide.within === ISLAND || (outdoors && Math.abs(a.x) < STEP))
      : opened &&
        a.z < -0.03 &&
        (inside === ISLAND || (outdoors && !!glide && (inside === null || glide.t < 0.4)));
    if (guide.active) guide.dwell(isle && inside === ISLAND ? isle.world : scene);
    if (outdoors && isle)
      isle.draw(camera, inside === ISLAND && (piece !== null || diving), () =>
        renderer.render(scene, camera),
      );
    else {
      if (
        isle &&
        opened &&
        !within &&
        Math.abs(here - ISLAND) < 2.6 &&
        (inside === null || glide || led)
      )
        isle.look(camera);
      renderer.render(scene, camera);
    }
  };
  size();
  observer.observe(canvas);
  // Every shader is made ready before it is needed, side by side and without holding up the page:
  // the hall and the rooms next to the guest first, then what the floor reflects of them, and the
  // rooms further on while one is already looking around.
  let gone = false;
  const reflected = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }),
    house = scene.children.filter((o) => !rooms.some(({ g }) => g === o)),
    order = rooms.map((_, i) => i).sort((p, q) => Math.abs(p - start) - Math.abs(q - start)),
    asked = new WeakSet<object>(),
    /**
     * A few materials at a time: whatever else needs the graphics chip meanwhile has to wait for all
     * that has been handed to it.
     */
    prepare = async (parts: THREE.Object3D[], mirrored: boolean, few: number) => {
      const users = new Map<THREE.Material, THREE.Object3D[]>(),
        pause = (time = 0) => new Promise((done) => setTimeout(done, time));
      for (const part of parts)
        part.traverse((o) => {
          for (const m of [(o as THREE.Mesh).material ?? []].flat())
            users.set(m, [...(users.get(m) ?? []), o]);
        });
      const lots = [...users.values()];
      while (lots.length && !gone) {
        // Only these things, but in the light of the whole house.
        const lot = lots.splice(0, few).flat(),
          some = {
            traverse: (tell: (o: THREE.Object3D) => void) => lot.forEach(tell),
            traverseVisible: () => {},
          } as unknown as THREE.Object3D;
        renderer.setRenderTarget(mirrored ? reflected : null);
        renderer.compile(some, camera, scene);
        renderer.setRenderTarget(null);
        const made = (
          renderer.info.programs as unknown as { isReady(): boolean; getUniforms(): unknown }[]
        ).filter((one) => !asked.has(one));
        await pause();
        while (!gone && made.some((one) => !one.isReady())) await pause(8);
        // The first question to a new shader takes a moment: here nobody notices.
        for (const one of made) {
          if (gone) return;
          one.getUniforms();
          asked.add(one);
        }
      }
    },
    next = order.slice(0, 3).map((i) => rooms[i].g);
  {
    // The shaders that draw the shadows are made by the first shadow, and it would have to wait for
    // all the others: an eye that looks into the empty sky lets it be drawn before them.
    const away = camera.clone();
    away.position.set(0, 900, 0);
    away.lookAt(0, 2000, 1);
    // One thing of each kind is enough, wherever it stands.
    const kinds = new Map<string, THREE.Mesh>();
    scene.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh) || !o.castShadow || !o.frustumCulled) return;
      for (const m of [o.material as THREE.Material].flat()) {
        const { map, alphaMap } = m as THREE.MeshStandardMaterial,
          many = o instanceof THREE.InstancedMesh ? (o.instanceColor ? 2 : 1) : 0,
          kind = [
            many,
            m.side,
            m.shadowSide,
            !!alphaMap,
            m.alphaTest > 0,
            !!map,
            (m as THREE.MeshStandardMaterial).alphaToCoverage,
            m.vertexColors,
          ];
        if (!kinds.has(String(kind))) kinds.set(String(kind), o);
      }
    });
    // And those that only come to light later, such as the pages of the menu book.
    const later = new THREE.Group(),
      chip = new THREE.PlaneGeometry(0.01, 0.01);
    for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide] as const)
      for (const map of [null, BLANK]) {
        const o = mesh(
          later,
          chip,
          new THREE.MeshBasicMaterial({ side, map, alphaTest: map ? 0.5 : 0 }),
        );
        o.castShadow = true;
        kinds.set('later' + side + !!map, o);
      }
    scene.add(later);
    // They only step in once the shadows are being drawn: the picture itself does without them.
    const first = new THREE.Mesh(chip, new THREE.MeshBasicMaterial({ color: 0 }));
    first.castShadow = true;
    first.frustumCulled = false;
    first.onBeforeShadow = () => {
      for (const o of kinds.values()) o.frustumCulled = false;
    };
    scene.add(first);
    scene.children.unshift(scene.children.pop()!);
    // (The shadows count the lamps of the picture before; there is none yet.)
    renderer.compile(new THREE.Object3D(), camera, scene);
    beamer.shadow.needsUpdate = street.shadow.needsUpdate = true;
    renderer.setRenderTarget(reflected);
    renderer.render(scene, away);
    renderer.setRenderTarget(null);
    for (const o of kinds.values()) o.frustumCulled = true;
    scene.remove(first, later);
    chip.dispose();
  }
  const ready = prepare([...house, ...next], false, 999)
      .catch(() => {})
      .then(() => {
        if (gone) return;
        cold.push(...order.slice(0, 3));
        frame = requestAnimationFrame((now) => {
          last = now;
          draw(now);
        });
      }),
    settled = ready
      .then(async () => {
        await new Promise((done) => setTimeout(done, 400));
        await prepare([...house, ...next], true, 4);
        glossy = true;
        for (const i of order.slice(3)) {
          await prepare([rooms[i].g], false, 4);
          await prepare([rooms[i].g], true, 4);
          cold.push(i);
        }
      })
      .catch(() => {})
      .then(() => reflected.dispose());

  return {
    /** Through the house with Luna, from the street or the hall; or on without her. False if she cannot come. */
    async explore(on: boolean) {
      if (on) {
        if (!(await guide.load()) || gone) return false;
        going = glide = null;
        arrival = 1;
        guide.begin(pose, opened ? Math.min(-3, 1.8 - FIRST - Math.max(0, walk) * STEP) : null);
        opened = true;
        return true;
      }
      target = walk = THREE.MathUtils.clamp(Math.round(guide.along), 0, LAST);
      guide.end();
      inside = piece = glide = null;
      say();
      jump();
      return true;
    },
    /** Fetches Luna before she is asked for. */
    summon: guide.load,
    stick: guide.stick,
    rest: guide.rest,
    /** The sky of the planetarium. */
    sky: cosmos.guide,
    /** Settled once the first picture can be drawn. */
    ready,
    /** Opens the door. `at once`: the guest was already inside earlier. */
    open(at: number, atOnce = false) {
      going = null;
      opened = true;
      target = stop = at;
      walk = at;
      if (atOnce) {
        lit = 1;
        jump();
        events.onArrived();
      } else if (!still) {
        arrival = 0;
        path.points[0].copy(pose.at);
        from.look.copy(pose.look);
        from.shift.copy(pose.shift);
      } else events.onArrived();
    },
    walkTo(i: number) {
      target = stop = THREE.MathUtils.clamp(i, EXIT, LAST);
    },
    /** Out through the round door, back to the street. */
    exit() {
      if (!opened || going !== null) return;
      if (still) {
        opened = false;
        target = stop = 0;
        lit = 0;
        jump();
        events.onOut();
        return;
      }
      hovered = null;
      grab = null;
      arrival = 1;
      out.copy(pose.at);
      going = 0;
    },
    /** Steps into a room, or back to the hall. */
    enter(i: number | null) {
      if (guide.active) {
        // From where Luna stands straight to it; and afterwards back behind her.
        if (i === null) {
          glide = null;
          piece = null;
          touched = hovered = null;
          past.approach(null);
          book.turn(0);
          tower.forget();
          diving = false;
          guide.resume(pose);
          return;
        }
        guide.hold();
        target = walk = stop = i;
        setOff(2.6);
        inside = i;
        around = aroundTo = tilt = tiltTo = 0;
        settling = 3;
        return;
      }
      if (i !== null) {
        target = stop = i;
        going = null;
      }
      if (i !== inside) setOff(i === null ? 4.2 : 5, i ?? inside);
      inside = i;
      diving = false;
      hovered = touched = piece = null;
      past.approach(null);
      book.turn(0);
      tower.forget();
      aroundTo = tiltTo = 0;
      settling = 3;
    },
    /**
     * Steps up to one of the things in the room, or back from it. In the library `key` is the book
     * that was asked for: it comes forward on its shelf.
     */
    look(i: number | null, key?: string) {
      if (inside === LIBRARY && (i !== piece || key)) {
        const from = isShelf(piece) ? tower.spots[piece - SHELF] : null,
          to = isShelf(i) ? tower.spots[i - SHELF] : null;
        const book = to && key ? tower.find(i! - SHELF, key) : null;
        if (to) {
          if (!key) tower.forget();
          roundTo = THREE.MathUtils.clamp(
            book?.a ?? (to.from + to.to) / 2,
            (to.high ? WALK.first : WALK.landing) + 0.12,
            WALK.end - 0.12,
          );
          if (!from || from.high !== to.high) round = roundTo;
        } else tower.forget();
        // From shelf to shelf one walks along the wall, elsewhere straight across.
        if (!glide?.via && i !== piece && !(from && to && from.high === to.high)) setOff(2.8);
        aroundTo = tiltTo = 0;
        if (to) {
          tower.browse(roundTo, to.high, a, b);
          if (book) tiltTo = THREE.MathUtils.clamp(book.y - b.y, -0.5, 0.5);
        }
      }
      if (i !== piece || diving) {
        turned = turnedTo = 0;
        // Only a step within the room: on the way in the glide has begun already.
        if (inside === MENU && !glide?.via) setOff(2.4);
        if (
          (inside === MEMOIRS ||
            inside === STUDIO ||
            inside === NOISE ||
            inside === ISLAND ||
            inside === MEMBER ||
            inside === LAST) &&
          !glide?.via
        )
          setOff(2.6);
      }
      if (inside === MEMOIRS && i === null && piece !== null) {
        // Back to the round, at the side of the tree one is on.
        const at = past.spot(tube())!.at;
        aroundTo = around = Math.atan2(at.x, at.z - MIDDLE) - 0.2;
        tilt = tiltTo = 0;
      }
      piece = i;
      if (inside === MEMBER && camAt(i)) club.watch(i! - CCTV - 1);
      if (inside === MEMOIRS) {
        let item = past.approach(i === null ? null : tube());
        // The album starts with its first picture.
        if (i === ALBUM && item !== null) item = past.tune(0);
        if (item !== null) events.onTune(item);
      }
      touched = null;
      if (i !== BOOK) book.turn(0);
      diving = false;
      if (inside === ISLAND || inside === LAST) tiltTo = around = aroundTo = 0;
      if (i !== null) aroundTo = 0;
      if (inside === LAST && (i === CARPET || i === SHOW)) around = aroundTo = towards();
    },
    /** Lies down on another place in the planetarium. */
    sit(i: number) {
      if (inside === LAST && (piece === CARPET || piece === SHOW)) setOff(2.4);
      cosmos.sit(i);
      if (piece === CARPET) aroundTo = around + turnBy(towards() - around);
    },
    /** Down to Luna, just before the game opens; `look` lets go again. */
    dive() {
      if (piece === null) {
        setOff(2.6);
        tiltTo = aroundTo = around = 0;
      }
      diving = true;
    },
    /** One page on (1) or back (-1) in the menu book. */
    read,
    /** What is printed in the menu book. */
    print(pages: BookPage[]) {
      book.fill(pages);
    },
    /** What the Memoirs room shows. */
    remember(next: { reel: Memoir[]; art: Memoir[] }) {
      past.fill(next);
      atelier.show(next.reel);
      if (inside === MEMOIRS && isMemoir(piece)) {
        const item = past.approach(tube());
        if (item !== null) events.onTune(item);
      }
    },
    /** Another channel on the television in front of the guest. */
    /** What the projector writes on the wall of the Member Room. */
    write(lines: Line[]) {
      club.screen.write(lines);
    },
    /** The projector draws the card on this picture; without one it starts anew. */
    become(card: HTMLCanvasElement | null, then: () => void = () => {}) {
      if (card) club.screen.become(card, then);
      else club.screen.clear();
    },
    /** Whether a keyboard covers the lower half of the screen. */
    typing(on: boolean) {
      typing = on;
    },
    /** What the tablet on the acoustic stage shows. */
    play: gig.play,
    /** Whether a song is on, and the clock it runs by. */
    along: band.along,
    /** The beats of that song. */
    hears: band.hears,
    tune(item: number) {
      const at = past.tune(item);
      if (at !== null) events.onTune(at);
    },
    pause(on: boolean) {
      paused = on;
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      guide.dispose();
      canvas.removeEventListener('pointerdown', down_);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
      // Not while the shaders are still being made: that would pull them away from under it.
      void settled.then(() => {
        scene.traverse((o) => {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          for (const one of [m.material].flat()) {
            (one as THREE.MeshStandardMaterial | undefined)?.map?.dispose();
            (one as THREE.MeshStandardMaterial | undefined)?.normalMap?.dispose();
            one?.dispose();
          }
        });
        mirror.dispose();
        panes.dispose();
        past.dispose();
        atelier.dispose();
        gig.dispose();
        band.dispose();
        club.dispose();
        isle?.dispose();
        cosmos.dispose();
        for (const one of panorama) one.dispose();
        environment.dispose();
        sheen.dispose();
        renderer.dispose();
      });
    },
  };
}
