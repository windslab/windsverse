import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finished, GLASS, Kit, type Finish } from './cameras';
import { NOISE, picture } from './member-plan';
import { workshop } from './member-props';
import { AISLE, FIRST_SEAT, SEATS, STAIR } from './sky-seats';
import { skyShow } from './sky-show';

// Windstronout: a planetarium. A dome of twelve metres, a star projector in the middle, and no chairs:
// one lies on velvet in three levels and leans back against the slope up to the next one. Before the
// show a strip of LED, hidden behind the highest head rest, washes the wall and the dome with blue; then
// it goes out and the projector throws the sky of Pangkep on the dome. The door
// is an open passage. Seen from the doorway (z = 0) the room lies along -z. The room is raised above the hall, so that the doorway ends under the dome: one climbs nine steps to get in.

const R = 6,
  /** Where the dome begins. */
  RIM = 1.9,
  /** The middle of the room. */
  MID = -6.35,
  /** The carpet: three levels. Each ends (at `r`) in a slope one leans back against. */
  STEPS = [
    { r: 2.2, y: 0.02 },
    { r: 3.8, y: 0.38 },
    { r: 5.3, y: 0.74 },
  ],
  /** How high the last slope ends, a hand from the wall. */
  TOP = 1.1,
  /** How far a slope reaches back, and the padded kerb on it, which keeps feet off the heads below. */
  LEAN = 0.44,
  KERB = { w: 0.13, h: 0.27 },
  /** The projector stands sunk in a hole, 30 cm wider than its foot. */
  FOOT = 0.56,
  PIT = { r: FOOT + 0.15, y: -0.55 },
  /** The room lies this much higher than the hall. The stairs climb it from the door. */
  RAISED = 1.35,
  STAIRS = { n: 9, tread: 0.29, from: 5.93 },
  /** The passage from the hall. */
  DOOR = { half: 2.2, legs: 0.8 },
  /** The strip of LED: how far from the middle, how high, how strong. Nobody sees it, only its light. */
  STRIP = [5.935, TOP + 0.05, 1.05],
  /** The lens of the projector turns about here. */
  AXLE = 1.6;

export const DOME = R;
/** The head of whoever lies on one of the places. */
const head = (i: number, into: THREE.Vector3) =>
  into.set(SEATS[i].x, RAISED + STEPS[SEATS[i].row].y + 0.78, MID + SEATS[i].z);
/** Where one stands at the top of the stairs, and where one lies for the show. */
export const VIEW = {
  door: new THREE.Vector3(0, RAISED + 1.62, MID + 3.35),
  seat: head(FIRST_SEAT, new THREE.Vector3()),
  centre: new THREE.Vector3(0, RAISED + RIM, MID),
};
/** How high the eyes are of whoever passes here: up the stairs, or over the rows beside them. */
export const onStairs = ({ x, y, z }: THREE.Vector3, much: number) => {
  if (z > 2 || z < MID + 2.6) return y;
  const climbed = THREE.MathUtils.clamp((MID + STAIRS.from - z) / STAIRS.tread / STAIRS.n, 0, 1),
    beside = THREE.MathUtils.smoothstep(Math.abs(x), 0.7, 1.4),
    eyes = 1.62 + RAISED * climbed,
    over = Math.max(y, 1.62 + RAISED * Math.max(climbed, beside));
  return THREE.MathUtils.lerp(
    y,
    THREE.MathUtils.lerp(eyes, over, beside),
    much * (1 - THREE.MathUtils.smoothstep(z, 0.4, 2)),
  );
};

type P = [number, number];
const smooth = THREE.MathUtils.smoothstep;

/** The star projector: two globes full of lenses on one axle, with the planets in the cage between. */
function projector(coarse: boolean) {
  const stand = new Kit(coarse ? 24 : 44),
    s = workshop(stand),
    BLACK: Finish = [0x15171b, 0.36, 0.45],
    GREY: Finish = [0x4b5058, 0.4, 0.55],
    STEEL: Finish = [0xb4b7ba, 0.26, 0.9],
    BRASS: Finish = [0xa98544, 0.32, 0.85],
    WHITE: Finish = [0xd8dade, 0.6, 0],
    LENS: Finish = [0x07090d, 0.06, 0.1, GLASS],
    turned = (w: typeof s, f: Finish, line: P[], y = 0) => w.turned(f, line, 0, y, 0);
  turned(s, BLACK, [
    [0.56, 0],
    [0.56, 0.035],
    [0.53, 0.05],
    [0.44, 0.055],
    [0.42, 0.075],
    [0.42, 0.36],
    [0.4, 0.385],
    [0.24, 0.4],
    [0.22, 0.43],
    [0, 0.43],
  ]);
  for (const y of [0.1, 0.335])
    turned(s, STEEL, [
      [0.42, y],
      [0.4245, y + 0.003],
      [0.4245, y + 0.011],
      [0.42, y + 0.014],
    ]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    s.bolt(Math.cos(a) * 0.5, 0.05, Math.sin(a) * 0.5, [0, 1, 0], 0.009);
  }
  // A bridge between the arms carries the name.
  s.box(GREY, 0.8, 0.12, 0.05, 0, 0.74, 0.105, 0.012);
  for (const x of [-1, 1]) {
    s.box(GREY, 0.06, 0.09, 0.09, x * 0.41, 0.755, 0.06, 0.01);
    for (const y of [0.765, 0.835]) s.bolt(x * 0.35, y, 0.13, [0, 0, 1], 0.006);
  }
  // Louvres and conduits on the foot, down in the hole.
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    if (i % 9 < 6)
      stand.add(
        new THREE.BoxGeometry(0.034, 0.15, 0.012).translate(0, 0, 0.422).rotateY(a),
        GREY,
        0,
        0.225,
        0,
      );
  }
  // The toothed wheel that turns the globes, with its motor, and a wheel to do it by hand.
  {
    const teeth = 48,
      wheel = new THREE.Shape(
        Array.from({ length: teeth * 4 }, (_, i) => {
          const a = ((i + 0.5) / (teeth * 4)) * Math.PI * 2,
            r = i % 4 < 2 ? 0.168 : 0.156;
          return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
        }),
      );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      wheel.holes.push(
        new THREE.Path().absarc(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.026, 0, 7, true),
      );
    }
    stand.add(
      new THREE.ExtrudeGeometry(wheel, { depth: 0.014, bevelEnabled: false, curveSegments: 10 })
        .rotateY(Math.PI / 2)
        .translate(0.372, AXLE, 0),
      BRASS,
    );
    s.rod(BLACK, [0.33, AXLE - 0.19, 0.05], [0.39, AXLE - 0.19, 0.05], 0.03, 18);
    s.rod(STEEL, [0.36, AXLE - 0.19, 0.05], [0.42, AXLE - 0.19, 0.05], 0.012, 12);
    s.box(BLACK, 0.1, 0.12, 0.13, 0.52, AXLE - 0.3, 0, 0.012);
    for (let i = 0; i < 5; i++)
      s.box(GREY, 0.104, 0.006, 0.134, 0.52, AXLE - 0.283 + i * 0.02, 0, 0.001);
    const hand = new THREE.TorusGeometry(0.075, 0.008, 10, 32).rotateY(Math.PI / 2);
    stand.add(hand, STEEL, -0.555, AXLE - 0.33, 0);
    s.rod(STEEL, [-0.47, AXLE - 0.33, 0], [-0.565, AXLE - 0.33, 0], 0.013, 14);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      s.rod(
        STEEL,
        [-0.555, AXLE - 0.33, 0],
        [-0.555, AXLE - 0.33 + Math.cos(a) * 0.075, Math.sin(a) * 0.075],
        0.005,
        8,
      );
    }
    s.rod(BLACK, [-0.555, AXLE - 0.255, 0], [-0.6, AXLE - 0.255, 0], 0.011, 12);
    // A cable coiled around the axle.
    s.cable(
      BLACK,
      Array.from({ length: 41 }, (_, i): [number, number, number] => {
        const a = (i / 40) * Math.PI * 2 * 5;
        return [-0.31 - (i / 40) * 0.075, AXLE + Math.cos(a) * 0.058, Math.sin(a) * 0.058];
      }),
      0.0055,
    );
  }
  // Two arms carry the axle.
  for (const x of [-1, 1]) {
    s.box(GREY, 0.075, 0.09, 0.24, x * 0.2, 0.41, 0, 0.012);
    s.rod(GREY, [x * 0.2, 0.45, 0], [x * 0.43, 0.72, 0], 0.045, 20);
    s.box(GREY, 0.07, AXLE - 0.62, 0.15, x * 0.44, 0.66, 0, 0.02);
    s.box(BLACK, 0.012, AXLE - 0.86, 0.085, x * 0.478, 0.76, 0, 0.004);
    // Ribs down the casting, a cover with screws, and a scale beside the axle.
    for (const z of [-1, 1]) {
      s.box(GREY, 0.05, AXLE - 0.8, 0.014, x * 0.44, 0.7, z * 0.08, 0.004);
      for (const y of [0.79, 1.0, 1.21]) s.bolt(x * 0.485, y, z * 0.03, [x, 0, 0], 0.005);
    }
    s.box(STEEL, 0.004, 0.05, 0.06, x * 0.484, 0.86, 0, 0.001);
    for (let i = 0; i < 21; i++) {
      const a = ((i - 10) / 20) * 2.1;
      stand.add(
        new THREE.BoxGeometry(0.003, i % 5 ? 0.009 : 0.016, 0.0018)
          .translate(0, 0.104, 0)
          .rotateX(a)
          .translate(x * 0.4755, AXLE, 0),
        WHITE,
      );
    }
    s.turned(
      GREY,
      [
        [0, 0],
        [0.115, 0],
        [0.115, 0.075],
        [0.1, 0.09],
        [0.055, 0.094],
        [0, 0.094],
      ],
      x * 0.4,
      AXLE,
      0,
      [x, 0, 0],
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s.bolt(x * 0.49, AXLE + Math.cos(a) * 0.08, Math.sin(a) * 0.08, [x, 0, 0], 0.006);
    }
    s.cable(
      BLACK,
      [
        [x * 0.46, AXLE - 0.05, -0.09],
        [x * 0.5, 1.2, -0.12],
        [x * 0.42, 0.7, -0.14],
        [x * 0.3, 0.42, -0.16],
      ],
      0.011,
    );
  }

  const head = new Kit(coarse ? 24 : 48),
    h = workshop(head),
    glow: THREE.BufferGeometry[] = [],
    up = new THREE.Vector3(0, 1, 0),
    /** A lens in its barrel, at `at`, looking along `to`. */
    lens = (at: THREE.Vector3, to: THREE.Vector3, r: number, long: number) => {
      const turn = new THREE.Quaternion().setFromUnitVectors(up, to),
        put = (g: THREE.BufferGeometry, f: Finish) =>
          h.add(g.applyQuaternion(turn).translate(at.x, at.y, at.z), f),
        lathe = (line: P[]) =>
          new THREE.LatheGeometry(
            line.map(([a, b]) => new THREE.Vector2(a, b)),
            coarse ? 12 : 20,
          );
      put(
        lathe([
          [r * 1.5, -0.012],
          [r * 1.5, 0.006],
          [r * 1.16, 0.012],
          [r * 1.16, long],
          [r, long],
          [r, long * 0.72],
        ]),
        GREY,
      );
      // A bright ring about its mouth.
      put(
        lathe([
          [r * 1.17, long * 0.8],
          [r * 1.27, long * 0.83],
          [r * 1.27, long * 0.95],
          [r * 1.17, long * 0.98],
        ]),
        STEEL,
      );
      put(
        lathe([
          [r, long * 0.72],
          [r * 0.6, long * 0.86],
          [0, long * 0.92],
        ]),
        LENS,
      );
      glow.push(
        new THREE.CircleGeometry(r * 0.94, 14)
          .rotateX(-Math.PI / 2)
          .translate(0, long * 0.95, 0)
          .applyQuaternion(turn)
          .translate(at.x, at.y, at.z),
      );
    };
  const [ball, far] = [0.285, 0.63];
  for (const side of [-1, 1]) {
    head.add(new THREE.SphereGeometry(ball, head.round, head.round / 2), BLACK, 0, side * far, 0);
    // A belt of steel about its middle and a collar at its neck.
    h.turned(
      STEEL,
      [
        [ball - 0.002, -0.012],
        [ball + 0.007, -0.01],
        [ball + 0.007, 0.01],
        [ball - 0.002, 0.012],
      ],
      0,
      side * far,
      0,
    );
    // The plates of the globe: rings and meridians, held by small screws.
    for (const lat of [-0.62, 0.62]) {
      const [y, w] = [Math.sin(lat) * ball, Math.cos(lat) * ball];
      head.add(
        new THREE.TorusGeometry(w, 0.0022, 6, head.round).rotateX(Math.PI / 2),
        GREY,
        0,
        side * far + y,
        0,
      );
    }
    for (let i = 0; i < 6; i++)
      head.add(
        new THREE.TorusGeometry(ball, 0.0022, 6, head.round / 2, Math.PI)
          .rotateZ(-Math.PI / 2)
          .rotateY((i / 6) * Math.PI * 2),
        GREY,
        0,
        side * far,
        0,
      );
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) / 24) * Math.PI * 2,
        n = [Math.cos(a), 0, Math.sin(a)] as [number, number, number];
      h.bolt(n[0] * (ball + 0.006), side * far, n[2] * (ball + 0.006), n, 0.004);
    }
    // Cooling fins at its neck.
    for (let i = 0; i < 5; i++) {
      const y = side * (0.292 + i * 0.013);
      h.turned(
        STEEL,
        [
          [0.13, y - 0.002],
          [0.176 - i * 0.004, y - 0.002],
          [0.176 - i * 0.004, y + 0.002],
          [0.13, y + 0.002],
        ],
        0,
        0,
        0,
      );
    }
    const many = 58;
    for (let i = 0; i < many; i++) {
      // Evenly over the globe, but not where it is held.
      const y = 1 - ((i + 0.5) / many) * 1.72,
        ring = Math.sqrt(1 - y * y),
        a = i * 2.39996;
      if (Math.abs(y) < 0.1) continue;
      const to = new THREE.Vector3(Math.cos(a) * ring, side * y, Math.sin(a) * ring);
      lens(
        to
          .clone()
          .multiplyScalar(ball - 0.004)
          .add(new THREE.Vector3(0, side * far, 0)),
        to,
        i % 7 === 0 ? 0.03 : i % 3 ? 0.016 : 0.021,
        i % 7 === 0 ? 0.052 : i % 3 ? 0.024 : 0.034,
      );
    }
    h.turned(
      GREY,
      [
        [0.15, 0],
        [0.165, 0.01],
        [0.165, 0.05],
        [0.13, 0.075],
        [0.13, 0.11],
      ],
      0,
      side * 0.27,
      0,
      [0, side, 0],
    );
  }
  // The cage: rings on eight rods, and in it the lamps of the sun, the moon and the planets.
  for (const y of [-0.27, -0.13, 0.13, 0.27])
    h.turned(
      STEEL,
      [
        [0.15, -0.007],
        [0.192, -0.007],
        [0.192, 0.007],
        [0.15, 0.007],
        [0.15, -0.007],
      ],
      0,
      y,
      0,
    );
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    h.rod(
      STEEL,
      [Math.cos(a) * 0.178, -0.28, Math.sin(a) * 0.178],
      [Math.cos(a) * 0.178, 0.28, Math.sin(a) * 0.178],
      0.0075,
      10,
    );
  }
  h.rod(BLACK, [0, -0.3, 0], [0, 0.3, 0], 0.05, 20);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      to = new THREE.Vector3(Math.cos(a), 0.25 * (i % 2 ? 1 : -1), Math.sin(a)).normalize();
    h.rod(
      GREY,
      [0, i % 2 ? 0.17 : -0.17, 0],
      [to.x * 0.15, (i % 2 ? 0.17 : -0.17) + to.y * 0.15, to.z * 0.15],
      0.03,
      14,
    );
    lens(
      to
        .clone()
        .multiplyScalar(0.14)
        .setY((i % 2 ? 0.2 : -0.2) + to.y * 0.02),
      to,
      0.022,
      0.05,
    );
  }
  // Gears that keep the planets on their courses.
  for (const [y, r] of [
    [-0.225, 0.118],
    [-0.09, 0.105],
    [0.09, 0.105],
    [0.225, 0.118],
  ])
    head.add(new THREE.CylinderGeometry(r, r, 0.009, coarse ? 24 : 40), BRASS, 0, y, 0);
  // The heavy ring in the middle, on the axle.
  h.turned(
    GREY,
    [
      [0.2, -0.055],
      [0.29, -0.05],
      [0.3, -0.035],
      [0.3, 0.035],
      [0.29, 0.05],
      [0.2, 0.055],
      [0.2, -0.055],
    ],
    0,
    0,
    0,
  );
  for (const x of [-1, 1]) h.rod(STEEL, [x * 0.28, 0, 0], [x * 0.42, 0, 0], 0.045, 24);
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    h.bolt(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, [Math.cos(a), 0, Math.sin(a)], 0.0065);
  }

  const metal = finished(),
    lamp = new THREE.MeshBasicMaterial({ color: 0x000000 }),
    group = new THREE.Group(),
    tilt = new THREE.Group(),
    sign = picture(512, 128, (x) => {
      x.fillStyle = '#15171b';
      x.fillRect(0, 0, 512, 128);
      x.fillStyle = '#e8eaee';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '700 78px Arial, Helvetica, sans-serif';
      x.fillText('ZEISS', 256, 68);
    }),
    name = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.1),
      new THREE.MeshStandardMaterial({
        map: sign,
        roughness: 0.4,
        emissive: 0xffffff,
        emissiveMap: sign,
        emissiveIntensity: 0.22,
      }),
    );
  const foot = new THREE.Mesh(mergeGeometries(stand.parts)!, metal),
    body = new THREE.Mesh(mergeGeometries(head.parts)!, metal);
  name.position.set(0, 0.8, 0.1308);
  foot.castShadow = body.castShadow = foot.receiveShadow = body.receiveShadow = true;
  tilt.position.y = AXLE;
  tilt.rotation.x = 0.62;
  tilt.add(body, new THREE.Mesh(mergeGeometries(glow)!, lamp));
  group.add(foot, name, tilt);
  return { group, tilt, metal, lamp, sign: name.material };
}

export function planetarium(coarse: boolean, renderer: THREE.WebGLRenderer) {
  const whole = new THREE.Group(),
    group = new THREE.Group(),
    /** The middle of the dome and the eye of the guest, as the raised room counts. */
    middle = new THREE.Vector3(0, RIM, MID),
    eye = VIEW.seat.clone().setY(VIEW.seat.y - RAISED),
    leave = { value: 0 },
    origin = { value: new THREE.Vector3() },
    /** How bright the strip is, and how far the show has come up. */
    power = { value: 0 },
    show = { value: 0 },
    galaxy = { value: new THREE.Matrix3() },
    /** How far the reckoned Milky Way has taken the place of the one drawn here. */
    photo = { value: 0 },
    f = (n: number) => n.toFixed(4);
  group.position.y = RAISED;
  whole.add(group);
  let keys = 0;
  /** The light of the strip, worked out for every point: no lamp could run around a room. */
  const lit = <M extends THREE.MeshStandardMaterial>(material: M, head = '', extra = '') => {
    const before = material.onBeforeCompile,
      key = 'planetarium-' + keys++;
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, { origin, power, show, galaxy, photo, leave });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 origin; varying vec3 vRoom;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 inRoom = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            inRoom = instanceMatrix * inRoom;
          #endif
          vRoom = (modelMatrix * inRoom).xyz - origin;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float power, show, photo, leave; uniform mat3 galaxy; varying vec3 vRoom;
          ${head}
          vec3 strips(vec3 n){
            vec2 out2 = vRoom.xz - vec2(0., ${f(MID)}); float r = length(out2) + 1e-4;
            vec3 away = vec3(out2.x / r, 0., out2.y / r),
              // What comes back from the walls and the dome.
              sum = vec3(.04, .12, .44) * (.68 + .42 * n.y) * smoothstep(-.4, 1., 1.6 - r * .12 - abs(vRoom.y - 2.) * .1);
            vec2 d = vec2(${f(STRIP[0])} - r, ${f(STRIP[1])} - vRoom.y); float far = length(d) + 1e-3,
              l = max(0., (dot(n, (away * d.x + vec3(0., d.y, 0.)) / far) + .3) / 1.3),
              // The head rest stands in front of it: only what lies above its edge sees the light.
              edge = ${f(STRIP[1])} + (vRoom.y - ${f(STRIP[1])}) * ${f(STRIP[0] - 5.87)} / max(d.x, 1e-3),
              seen_ = r > 5.87 ? 1. : smoothstep(-.04, .12, edge - ${f(TOP + KERB.h)}) * step(${f(STRIP[1])}, vRoom.y);
            if (out2.y > 0.) seen_ *= max(smoothstep(1.2, 2., abs(vRoom.x)), smoothstep(1.5, 3.4, vRoom.y));
            return sum + vec3(.045, .2, 1.) * ${f(STRIP[2])} * l * seen_ / (far * (far + .16) + .012);
          }`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          vec3 own = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))), .4);
          reflectedLight.indirectDiffuse += own * strips(inverseTransformDirection(normal, viewMatrix)) * power * 1.5;`,
        );
      if (extra)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n' + extra,
        );
    };
    material.customProgramCacheKey = () => key;
    return material;
  };
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      group.add(one);
      return one;
    },
    fine = coarse ? 64 : 128;

  // ---- the wall: plain acoustic foam, open where one comes in
  const sill = DOOR.legs - RAISED,
    arch = `
      float arch = vRoom.y < ${f(sill)} ? abs(vRoom.x) : length(vec2(vRoom.x, vRoom.y - ${f(sill)}));`,
    foam = lit(
      new THREE.MeshStandardMaterial({ color: 0x3b404b, roughness: 1 }),
      NOISE,
      `${arch}
      if (arch < ${f(DOOR.half - 0.01)} && vRoom.z > ${f(MID)}) discard;
      vec2 pore = vec2(atan(vRoom.x, vRoom.z - ${f(MID)}) * ${f(R)}, vRoom.y);
      float close2 = smoothstep(.006, .001, fwidth(pore.x) + fwidth(pore.y));
      diffuseColor.rgb *= 1. + (rough(pore * 260.) - .5) * .5 * close2;`,
    );
  const around = (line: P[]) =>
    new THREE.LatheGeometry(
      line.map(([a, b]) => new THREE.Vector2(a, b)),
      fine * 2,
    );
  // The lathe looks outwards when its line runs up, inwards when it runs down.
  put(
    around([
      [R, RIM],
      [R, 0],
      [R, -RAISED],
    ]),
    foam,
    0,
    0,
    MID,
  );
  const tunnel: number[] = [],
    order: number[] = [],
    N = 40;
  for (let i = 0; i <= N; i++) {
    const a = ((i - 1) / (N - 2)) * Math.PI,
      [x, y] =
        i === 0
          ? [DOOR.half, -RAISED]
          : i === N
            ? [-DOOR.half, -RAISED]
            : [Math.cos(a) * DOOR.half, sill + Math.sin(a) * DOOR.half];
    tunnel.push(x, y, 0, x, y, -1.25);
    if (i) order.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  }
  const passage = new THREE.BufferGeometry();
  passage.setAttribute('position', new THREE.Float32BufferAttribute(tunnel, 3));
  passage.setIndex(order);
  passage.computeVertexNormals();
  put(
    passage,
    lit(
      new THREE.MeshStandardMaterial({ color: 0x2c3039, roughness: 0.9, side: THREE.DoubleSide }),
      '',
      `if (length(vRoom - vec3(0., min(vRoom.y, ${f(RIM)}), ${f(MID)})) < ${f(R - 0.005)}) discard;`,
    ),
  );

  // ---- the carpet: velvet over three levels, with stairs up from the door and stairs between the rows
  const carpet = lit(
    new THREE.MeshStandardMaterial({ color: 0x3d4a70, roughness: 1 }),
    NOISE,
    // Velvet is almost black where one looks straight into the pile and shines where the pile leans away.
    // Feet and hands have brushed it this way and that, so it shines in patches.
    `vec2 spot = vRoom.xz + vRoom.y * vec2(.8, .6);
      vec2 brushed = vec2(rough(spot * 2.1), rough(spot * 2.1 + 31.)) - .5 + (vec2(cloud(spot * 7.), cloud(spot * 7. + 13.)) - .5) * .3;
      vec3 pile = normalize(normalize(vNormal) + (viewMatrix * vec4(brushed.x, 0., brushed.y, 0.)).xyz * .5);
      float into = clamp(dot(pile, normalize(vViewPosition)), 0., 1.), shine = pow(1. - into, 1.7),
        near2 = smoothstep(.008, .0012, fwidth(spot.x) + fwidth(spot.y)), hair = cloud(spot * vec2(430., 610.)) - .5;
      diffuseColor.rgb = mix(vec3(.034, .043, .1), vec3(.3, .36, .68), shine) * (1. + hair * .8 * near2);`,
  );
  const bare = (g: THREE.BufferGeometry) => {
      const one = g.index ? g.toNonIndexed() : g;
      one.deleteAttribute('uv');
      return one;
    },
    /** Corners taken off a profile, by `soft`. */
    eased = (line: P[], soft: number): P[] =>
      line.flatMap((p, i): P[] => {
        const [a, b] = [line[i - 1], line[i + 1]];
        if (!a || !b) return [p];
        const to = (q: P): P => {
            const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
              t = Math.min(soft, l * 0.45) / l;
            return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
          },
          [u, v] = [to(a), to(b)],
          n = coarse ? 5 : 10;
        return Array.from({ length: n + 1 }, (_, k): P => {
          const t = k / n,
            w = 1 - t;
          return [0, 1].map((c) => w * w * u[c] + 2 * w * t * p[c] + t * t * v[c]) as P;
        });
      }),
    /**
     * A profile (how far out, how high) led around the room between two ways through it: each is the
     * direction it lies in and half its width. Both ends are cut off straight.
     */
    sweep = (line: P[], [a0, h0]: P = [0, AISLE], [a1, h1]: P = [Math.PI * 2, AISLE]) => {
      const at: number[] = [],
        index: number[] = [],
        n = Math.ceil((fine * (a1 - a0)) / (Math.PI * 2)),
        row = n + 1;
      for (const [r, y] of line) {
        const from = a0 + Math.asin(h0 / r),
          to = a1 - Math.asin(h1 / r);
        for (let i = 0; i <= n; i++) {
          const a = from + (i / n) * (to - from);
          at.push(Math.sin(a) * r, y, MID + Math.cos(a) * r);
        }
      }
      for (let j = 0; j < line.length - 1; j++)
        for (let i = 0; i < n; i++) {
          const k = j * row + i;
          index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      const ends: number[] = [];
      for (const [a, h, side] of [
        [a0, h0, 1],
        [a1, h1, -1],
      ]) {
        const flat = line.map(([r, y]) => new THREE.Vector2(Math.sqrt(r * r - h * h), y));
        for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
          const [p, q, o] = t.map((k) => flat[k]),
            turned = (q.x - p.x) * (o.y - p.y) - (q.y - p.y) * (o.x - p.x) > 0;
          for (const e of turned === side > 0 ? [p, q, o] : [p, o, q])
            ends.push(
              Math.sin(a) * e.x + Math.cos(a) * side * h,
              e.y,
              MID + Math.cos(a) * e.x - Math.sin(a) * side * h,
            );
        }
      }
      const cap = new THREE.BufferGeometry();
      cap.setAttribute('position', new THREE.Float32BufferAttribute(ends, 3));
      cap.computeVertexNormals();
      return [g.toNonIndexed(), cap];
    },
    /** The same, but open at the two stairs between the rows. */
    broken = (line: P[], gap = STAIR) => {
      const [right, left]: P[] = [
        [Math.PI / 2, gap],
        [(Math.PI * 3) / 2, gap],
      ];
      return [...sweep(line, undefined, right), ...sweep(line, right, left), ...sweep(line, left)];
    },
    /** A block of the stairs on the right (1) or the left (-1), from `near` to `far` from the middle. */
    block = (side: number, near: number, far: number, top: number) =>
      new RoundedBoxGeometry(far - near, top + 0.1, STAIR * 2 + 0.01, 4, 0.022).translate(
        (side * (near + far)) / 2,
        top / 2 - 0.05,
        MID,
      ),
    /**
     * One level: the floor bends up into the slope behind it in one sweep, and runs on under the floor
     * of the next. It rises out of the floor below it, so that no seam shows.
     */
    level = (i: number): P[] => {
      const { r, y } = STEPS[i],
        next = STEPS[i + 1],
        high = next?.y ?? TOP,
        from = r - 0.5,
        to = next ? next.r - 0.2 : R - 0.015;
      return [
        [from - 0.16, -RAISED],
        [from - 0.16, y - 0.003],
        [from - 0.12, y - 0.0025],
        [from, y + 0.001],
        ...eased(
          [
            [from + 0.02, y + 0.001],
            [r + 0.04, y + 0.001],
            [r + LEAN, high],
            [to - 0.03, high],
          ],
          0.34,
        ),
        [to, high],
        [to, -RAISED],
      ];
    },
    carpets: THREE.BufferGeometry[] = [
      new THREE.RingGeometry(PIT.r, STEPS[0].r + 0.02, fine)
        .rotateX(-Math.PI / 2)
        .translate(0, STEPS[0].y, MID),
      new THREE.PlaneGeometry(DOOR.half * 2, 1.3)
        .rotateX(-Math.PI / 2)
        .translate(0, STEPS[0].y - 0.002 - RAISED, -0.6),
      ...[0, 1].flatMap((i) => broken(level(i))),
      ...sweep(level(2)),
      // The floor of the upper levels runs on past the stairs at the sides.
      ...[1, 2].flatMap((i) =>
        sweep([
          [STEPS[i - 1].r + LEAN + KERB.w - 0.02, STEPS[i].y + 0.002],
          [STEPS[i].r - 0.24, STEPS[i].y + 0.002],
        ]),
      ),
      // From the door up to the room: each step reaches back under the next.
      ...Array.from({ length: STAIRS.n }, (_, i) => {
        const front = STAIRS.from - i * STAIRS.tread,
          back = i === STAIRS.n - 1 ? 1.9 : front - STAIRS.tread - 0.12,
          top =
            STEPS[0].y - RAISED + ((i + 1) * RAISED) / STAIRS.n - (i === STAIRS.n - 1 ? 0.001 : 0),
          low = i === STAIRS.n - 1 ? top - 0.4 : -RAISED;
        return new RoundedBoxGeometry(
          AISLE * 2 + 0.01,
          top - low,
          front - back,
          4,
          0.022,
        ).translate(0, (top + low) / 2, MID + (front + back) / 2);
      }),
      // Between the rows, left and right: two steps, and the floor of the next row.
      ...[-1, 1].flatMap((side) =>
        [0, 1].flatMap((i) => {
          const { r, y } = STEPS[i],
            next = STEPS[i + 1].y;
          return [
            block(side, r - 0.2, r + 0.4, y + (next - y) / 3),
            block(side, r + 0.1, r + 0.7, y + ((next - y) * 2) / 3),
            block(side, r + 0.4, STEPS[i + 1].r + 0.12, next),
          ];
        }),
      ),
    ];
  const floor = put(mergeGeometries(carpets.map(bare))!, carpet);
  floor.receiveShadow = floor.castShadow = true;

  // The head rests: a padded roll behind the heads of every level.
  const kerbs = put(
    mergeGeometries(
      [0, 1, 2]
        .flatMap((i) => {
          const [r, y] = [STEPS[i].r + LEAN, STEPS[i + 1]?.y ?? TOP],
            { w, h } = KERB,
            line = eased(
              [
                [r + 0.012, y - 0.03],
                [r - 0.022, y + 0.035],
                [r + 0.03, y + h],
                [r + w, y + h],
                [r + w, y - 0.03],
              ],
              0.05,
            );
          // The highest runs on over the stairs at the sides: nobody passes there.
          return (i < 2 ? broken(line, STAIR + 0.02) : sweep(line)).map(bare);
        })
        .concat(
          // Along the stairs from the door a padded wall keeps one from stepping off the rows.
          [-1, 1].flatMap((side) =>
            (
              [
                [STEPS[0].r + LEAN + 0.1, STEPS[1].r + LEAN, STEPS[1].y + 0.42],
                [STEPS[1].r + LEAN - 0.08, R - 0.06, STEPS[2].y + 0.63],
              ] as const
            ).map(([near, far, top]) => {
              const [from, to] = [near, far].map((q) => Math.sqrt(q * q - AISLE * AISLE));
              return bare(
                new RoundedBoxGeometry(0.14, 0.72, to - from, 5, 0.05).translate(
                  side * (AISLE + 0.062),
                  top - 0.36,
                  MID + (from + to) / 2,
                ),
              );
            }),
          ),
        ),
    )!,
    lit(
      new THREE.MeshStandardMaterial({ color: 0x565e72, roughness: 0.55 }),
      '',
      `float way2 = length(vRoom.xz - vec2(0., ${f(MID)})), run = atan(vRoom.x, vRoom.z - ${f(MID)}) * way2,
        stitch = abs(fract(run / .72) - .5) * .72, thin = fwidth(run) + .0015;
      diffuseColor.rgb *= 1. - .6 * smoothstep(.006 + thin, .001, stitch) + .22 * smoothstep(.004 + thin, 0., abs(stitch - .02)) * step(.5, fract(vRoom.y * 90.));`,
    ),
  );
  kerbs.castShadow = kerbs.receiveShadow = true;

  // ---- the dome: perforated aluminium in gores, grey so that the stars stand out
  const skin = lit(
    new THREE.MeshStandardMaterial({ color: 0x9aa1ad, roughness: 0.85, side: THREE.BackSide }),
    NOISE +
      `
      float veil(vec3 p){ return rough(p.xy * 1.7 + p.z * 2.3) * .6 + rough(p.yz * 3.9 - p.x * 1.9) * .4; }`,
    `vec3 on = normalize(vRoom - vec3(0., ${f(RIM)}, ${f(MID)}));
      float gore = atan(on.x, on.z) / 6.28318 * 32., high2 = asin(clamp(on.y, 0., 1.)) / 1.5708 * 6.,
        wide = fwidth(high2) + .004,
        side2 = abs(fract(gore + step(.5, fract(floor(high2) * .5)) * .5) - .5) * cos(high2 * .2618) * 1.2,
        seam = max(smoothstep(.006 + wide, .0, side2), smoothstep(wide * 1.3, 0., abs(high2 - floor(high2 + .5))) * step(.4, high2));
      diffuseColor.rgb *= 1. - .22 * seam;`,
  );
  // The Milky Way lies on the metal itself; the stars hang just under it.
  const plain = skin.onBeforeCompile;
  skin.onBeforeCompile = (shader, renderer) => {
    plain.call(skin, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (show > .002) {
        vec3 g = galaxy * on;
        float lat = asin(clamp(g.z, -1., 1.)), heart = .5 + .5 * g.x,
          thick = .13 + .16 * heart * heart * heart,
          band = exp(-pow(lat / thick, 2.)), dust = veil(g * 3.1),
          rift = smoothstep(.42, .66, veil(g * 5.3 + 4.)) * exp(-pow((lat - .02) / (.35 * thick), 2.));
        vec3 way = mix(vec3(.34, .42, .62), vec3(.72, .56, .42), heart * heart * band) * band * (.25 + 1.1 * dust) * (.35 + .9 * heart * heart) * (1. - .8 * rift);
        float low = smoothstep(0., .22, on.y);
        totalEmissiveRadiance += show * (way * .13 * low * (1. - photo) * (1. - leave) + vec3(.003, .005, .012) + vec3(.012, .02, .036) * exp(-on.y * 7.) * (1. - leave));
      }`,
    );
  };
  put(
    new THREE.SphereGeometry(R, fine, fine / 4, 0, Math.PI * 2, 0, Math.PI / 2),
    skin,
    0,
    RIM,
    MID,
  );

  // ---- the cornice under the dome
  const trim = lit(
    new THREE.MeshStandardMaterial({ color: 0x2a2e37, roughness: 0.6, metalness: 0.2 }),
  );
  put(
    around([
      [R + 0.01, RIM + 0.035],
      [R - 0.1, RIM + 0.03],
      [R - 0.11, RIM + 0.02],
      [R - 0.11, RIM - 0.002],
      [R - 0.02, RIM - 0.01],
      [R - 0.005, RIM - 0.14],
    ]),
    trim,
    0,
    0,
    MID,
  );
  // Where the doorway cuts through the dome: a rounded edge.
  const portal = (within: number) =>
    new THREE.CatmullRomCurve3(
      Array.from({ length: 49 }, (_, i) => {
        const a = ((i - 4) / 40) * Math.PI,
          leg = i < 4 ? 4 - i : i > 44 ? i - 44 : 0,
          x = leg ? (i < 4 ? DOOR.half : -DOOR.half) : Math.cos(a) * DOOR.half,
          y = leg ? sill - leg * 0.2 : sill + Math.sin(a) * DOOR.half,
          over = Math.max(0, y - RIM);
        return new THREE.Vector3(x, y, Math.sqrt(R * R - x * x - over * over) - within);
      }),
    );
  put(
    new THREE.TubeGeometry(portal(0.02), fine, 0.065, 10),
    lit(new THREE.MeshStandardMaterial({ color: 0x2a2e37, roughness: 0.6, metalness: 0.2 })),
    0,
    0,
    MID,
  );
  // ---- four loudspeakers let into the wall
  {
    const [w, h] = [0.44, 0.23],
      face = picture(880, 460, (x) => {
        x.fillStyle = '#23262d';
        x.fillRect(0, 0, 880, 460);
        x.fillStyle = '#0b0c0f';
        x.beginPath();
        x.roundRect(16, 16, 848, 428, 18);
        x.fill();
        // The drivers show faintly through the grille.
        for (const [cx, r] of [
          [200, 150],
          [440, 62],
          [680, 150],
        ])
          for (const [k, tone] of [
            [1, '#1d2026'],
            [0.86, '#111318'],
            [0.34, '#22252c'],
          ] as const) {
            x.fillStyle = tone;
            x.beginPath();
            x.arc(cx, 210, r * k, 0, 7);
            x.fill();
          }
        x.fillStyle = 'rgba(128,136,150,.5)';
        for (let j = 0; j < 44; j++)
          for (let i = 0; i < 88; i++) {
            x.beginPath();
            x.arc(28 + i * 9.6 + (j % 2) * 4.8, 26 + j * 9.6, 2.1, 0, 7);
            x.fill();
          }
        x.fillStyle = '#17191e';
        x.fillRect(320, 396, 240, 36);
        x.fillStyle = '#aab2c2';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.letterSpacing = '4px';
        x.font = '600 24px Arial, Helvetica, sans-serif';
        x.fillText('DOLBY ATMOS', 440, 415);
      }),
      at = [1, 3, 5, 7].map((k) => {
        const a = (k * Math.PI) / 4;
        return new THREE.Matrix4()
          .makeRotationY(a + Math.PI)
          .setPosition(Math.sin(a) * (R - 0.01), 1.565, MID + Math.cos(a) * (R - 0.01));
      });
    put(
      mergeGeometries(at.map((m) => new THREE.PlaneGeometry(w, h).applyMatrix4(m)))!,
      lit(new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 })),
    );
  }

  // ---- the door: during the show the light of the hall fades out behind it
  const dusk = put(
    // Rounded like the wall, in front of the wood that lines the passage.
    new THREE.CylinderGeometry(5.5, 5.5, DOOR.legs + DOOR.half + 0.3, 24, 1, true, -0.44, 0.88),
    new THREE.MeshBasicMaterial({
      color: 0,
      transparent: true,
      opacity: 0,
      fog: false,
      // Only from inside.
      side: THREE.BackSide,
    }),
    0,
    (DOOR.legs + DOOR.half + 0.3) / 2 - RAISED,
    MID,
  );

  // ---- the projector
  const zeiss = projector(coarse);
  lit(zeiss.metal);
  lit(zeiss.sign);
  zeiss.group.position.set(0, PIT.y, MID);
  group.add(zeiss.group);
  const shaft = put(
    around([
      [PIT.r + 0.035, STEPS[0].y + 0.004],
      [PIT.r + 0.004, STEPS[0].y + 0.007],
      [PIT.r, STEPS[0].y],
      [PIT.r, -0.2],
      [PIT.r, PIT.y],
      [0, PIT.y],
    ]),
    lit(new THREE.MeshStandardMaterial({ color: 0x4a505c, roughness: 0.6, metalness: 0.25 })),
    0,
    0,
    MID,
  );
  shaft.receiveShadow = true;
  const hit = put(
    new THREE.CylinderGeometry(0.62, 0.62, 2.3, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
    0,
    1.1,
    MID,
  );

  // ---- the sky on the dome
  const sky = skyShow({
    radius: R,
    centre: middle,
    eye,
    leave,
    show,
    galaxy,
    photo,
    coarse,
    renderer,
  });
  group.add(sky.group);

  // ---- the places one can choose: thin rings of light on the carpet
  const places = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.2, 0.225, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
      SEATS.length,
    ),
    // The whole round can be pressed, not only its rim.
    pads = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ visible: false }),
      SEATS.length,
    ),
    lie = new THREE.Matrix4(),
    tone = new THREE.Color();
  let sitting = -1;
  const mark = (chosen: number, over = -1) => {
    SEATS.forEach((_, i) =>
      places.setColorAt(
        i,
        tone
          .setHex(i === chosen ? 0xffd9a0 : 0x8fb4ff)
          .multiplyScalar(i === chosen || i === over ? 1 : 0.42),
      ),
    );
    places.instanceColor!.needsUpdate = true;
  };
  SEATS.forEach((seat, i) => {
    // Halfway between the slope behind and the edge in front.
    const k = 1 - 0.42 / Math.hypot(seat.x, seat.z);
    lie.makeTranslation(seat.x * k, STEPS[seat.row].y + 0.035, MID + seat.z * k);
    places.setMatrixAt(i, lie);
    pads.setMatrixAt(i, lie);
  });
  mark(-1);
  places.renderOrder = 1;
  group.add(places, pads);
  let along = 0;
  return {
    group: whole,
    hit,
    shiny: [
      [zeiss.metal, 0.5],
      [zeiss.sign, 0.1],
    ] as [THREE.MeshStandardMaterial, number][],
    /** How bright the strip is now. */
    get glow() {
      return power.value;
    },
    /** `near`: how close the guest is (0 to 1); `on`: whether the show runs. */
    pads,
    /** Lies down on one of the places. */
    sit(i: number) {
      sitting = i;
      head(i, VIEW.seat);
      eye.copy(VIEW.seat).setY(VIEW.seat.y - RAISED);
      mark(i);
    },
    hover: (i: number) => mark(sitting, i),
    /** `inside`: whether one is in the room and may choose a place. */
    run(dt: number, near: number, on: boolean, still: boolean, ratio: number, inside: boolean) {
      group.getWorldPosition(origin.value);
      if (near > 0.9) sky.load();
      const go = (from: number, to: number, time: number) =>
        still ? to : from + THREE.MathUtils.clamp(to - from, -dt / time, dt / time);
      // First the strip goes out, slowly; then the stars come. Afterwards the other way round.
      const lamps = on ? smooth(show.value, 0, 0.1) * 0.012 + (1 - along) ** 2 : 1;
      along = go(along, on ? 1 : 0, on ? 4.5 : 2.4);
      show.value = go(show.value, on && along > 0.55 ? 1 : 0, on ? 5 : 1.6);
      // Out in space nothing of the room may be seen.
      power.value = near * lamps * (on ? 1 - 0.95 * leave.value : 1 - along * 0.9);
      dusk.material.opacity = show.value;
      dusk.visible = show.value > 0.01;
      zeiss.lamp.color.setRGB(1, 0.93, 0.8).multiplyScalar(show.value * (1.3 - 1.15 * leave.value));
      zeiss.metal.envMapIntensity = 0.5 * (1 - 0.6 * show.value - 0.35 * leave.value);
      sky.run(dt, on, still, ratio);
      const shine = places.material.opacity,
        to = inside && !on ? 0.95 : 0;
      places.material.opacity = still ? to : shine + (to - shine) * (1 - Math.exp(-dt * 4));
      places.visible = places.material.opacity > 0.01;
      if (!still) zeiss.tilt.children.forEach((o) => (o.rotation.y += dt * 0.07 * show.value));
    },
    /** What is asked of the sky, and what it answers. */
    guide: sky.guide,
    dispose: sky.dispose,
  };
}
