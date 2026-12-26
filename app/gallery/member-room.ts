import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finished, Kit, type Finish } from './cameras';
import { giftTable, type Spot } from './member-gifts';
import { coffeeTable, seats, shaggy } from './member-lounge';
import { loft } from './member-loft';
import {
  BACK,
  BUTTON,
  CHAIR,
  FRONT,
  GOODS,
  HALF,
  HIGH,
  LONG,
  metres,
  NAME,
  RUG,
  SOFA,
  TABLE,
  WALL,
} from './member-plan';
import { props, workshop } from './member-props';
import { sunken } from './member-signs';
import { brick, concrete, poured, tread } from './member-walls';
import { projection, SCREEN } from './projection';

// The Member Room: a workshop late in the evening. A sofa and a low table with a button
// on it: pressed, a projector signs up new members in light on the wall over the sofa. On the right
// the gifts that members can earn, and Luna in the shirt of the house.

export function memberRoom(
  plaster: THREE.Material,
  air: { value: number },
  coarse: boolean,
  still: boolean,
) {
  const group = new THREE.Group(),
    middle = FRONT - LONG / 2,
    put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      one.receiveShadow = true;
      group.add(one);
      return one;
    };

  // The walls of a workshop: bare concrete, and old brick at the far end.
  const bare = (maps: ReturnType<typeof brick>, steep: number) => {
    const m = plaster.clone() as THREE.MeshStandardMaterial;
    Object.assign(m, maps, { roughness: 0.95 });
    m.normalScale.set(steep, steep);
    return m;
  };
  const cast = bare(concrete(coarse ? 384 : 768), 0.8),
    bricks = bare(brick(coarse ? 512 : 1024), 0.9);

  const steel = new THREE.MeshStandardMaterial({
    ...tread(coarse ? 512 : 832),
    roughness: 0.42,
    metalness: 0.55,
  });
  steel.normalScale.set(0.9, 0.9);
  put(
    metres(new THREE.PlaneGeometry(HALF * 2, LONG).rotateX(-Math.PI / 2)),
    steel,
    0,
    0.006,
    middle,
  );

  // What the gifts are called is cut into the wall over them.
  const name = sunken(
    'MEMBER GIFT',
    NAME.long,
    [GOODS.z - middle, NAME.y - HIGH / 2],
    [LONG, HIGH],
  );
  for (const side of [-1, 1])
    put(
      metres(side > 0 ? name.wall : new THREE.PlaneGeometry(LONG, HIGH)),
      cast,
      side * HALF,
      HIGH / 2,
      middle,
    ).rotation.y = (-side * Math.PI) / 2;
  name.group.position.set(HALF, HIGH / 2, middle);
  name.group.rotation.y = -Math.PI / 2;
  group.add(name.group);
  // Smooth and white, and standing out from the wall: just as large as the picture thrown on it.
  const canvas = plaster.clone() as THREE.MeshStandardMaterial;
  canvas.color.setHex(0xe6e2da);
  put(
    metres(new THREE.BoxGeometry(WALL.out, SCREEN.h, SCREEN.w)),
    canvas,
    -HALF + WALL.out / 2,
    WALL.y,
    WALL.z,
  );
  const door = new THREE.Shape()
    .moveTo(-HALF, 0)
    .lineTo(-1.25, 0)
    .lineTo(-1.25, 2.34)
    .quadraticCurveTo(-1.25, 2.78, -0.81, 2.78)
    .lineTo(0.81, 2.78)
    .quadraticCurveTo(1.25, 2.78, 1.25, 2.34)
    .lineTo(1.25, 0)
    .lineTo(HALF, 0)
    .lineTo(HALF, HIGH)
    .lineTo(-HALF, HIGH);
  put(metres(new THREE.ShapeGeometry(door, 24)), cast, 0, 0, FRONT).rotation.y = Math.PI;
  put(
    metres(new THREE.PlaneGeometry(HALF * 2, LONG).rotateX(Math.PI / 2)),
    bare(poured(coarse ? 320 : 576), 0.5),
    0,
    HIGH,
    middle,
  );

  const home = loft(bricks, air, coarse),
    seating = seats(coarse),
    table = coffeeTable(coarse),
    rug = shaggy(RUG.w, RUG.d, coarse),
    gifts = giftTable(coarse, still),
    things = props(coarse),
    screen = projection(coarse, still);
  rug.position.set(RUG.x, 0.006, RUG.z);
  screen.group.position.set(-HALF + WALL.out, WALL.y, WALL.z);
  screen.group.rotation.y = Math.PI / 2;
  group.add(things.group, home.group, seating.group, table.group, rug, gifts.group, screen.group);

  const extra: [THREE.MeshStandardMaterial, number][] = [];
  // ---- the projector under the ceiling, and its light on the way to the wall
  const EYE = new THREE.Vector3(0.75, HIGH - 0.2, WALL.z),
    casing = new THREE.MeshStandardMaterial({ color: 0xb9b0a2, roughness: 0.5 }),
    dark = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.15 }),
    lens = new THREE.MeshBasicMaterial({ color: 0x000000 });
  put(
    new THREE.CylinderGeometry(0.095, 0.095, 0.24, 40).rotateZ(Math.PI / 2),
    casing,
    EYE.x + 0.1,
    EYE.y,
    EYE.z,
  );
  put(
    new THREE.CylinderGeometry(0.06, 0.06, 0.012, 32).rotateZ(Math.PI / 2),
    dark,
    EYE.x - 0.024,
    EYE.y,
    EYE.z,
  );
  put(new THREE.CircleGeometry(0.035, 24).rotateY(-Math.PI / 2), lens, EYE.x - 0.032, EYE.y, EYE.z);
  put(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 12), dark, EYE.x + 0.1, HIGH - 0.06, EYE.z);
  // Its cooling slots, feet, focus ring, bracket and cable; and what the spotlight hangs from.
  {
    const kit = new Kit(coarse ? 18 : 30),
      w = workshop(kit),
      GREY: Finish = [0x8f877a, 0.5, 0.1],
      BLACK: Finish = [0x171614, 0.5, 0.3];
    for (let i = 0; i < 9; i++)
      w.turned(
        BLACK,
        [
          [0.0955, 0],
          [0.0965, 0.0015],
          [0.0955, 0.003],
        ],
        EYE.x + 0.06 + i * 0.011,
        EYE.y,
        EYE.z,
        [1, 0, 0],
      );
    for (const [r, x] of [
      [0.066, -0.012],
      [0.07, -0.02],
      [0.052, -0.034],
    ])
      w.add(
        new THREE.TorusGeometry(r, 0.004, 8, 40)
          .rotateY(Math.PI / 2)
          .translate(EYE.x + x, EYE.y, EYE.z),
        BLACK,
      );
    w.box(BLACK, 0.16, 0.012, 0.09, EYE.x + 0.1, EYE.y + 0.09, EYE.z, 0.003);
    w.box(BLACK, 0.12, 0.01, 0.12, EYE.x + 0.1, HIGH - 0.01, EYE.z, 0.002);
    for (const s of [-1, 1]) {
      w.bolt(EYE.x + 0.1 + s * 0.045, HIGH - 0.01, EYE.z + s * 0.045, [0, -1, 0], 0.006);
      w.rod(
        BLACK,
        [EYE.x + 0.1 + s * 0.06, EYE.y + 0.1, EYE.z],
        [EYE.x + 0.1 + s * 0.045, HIGH - 0.01, EYE.z],
        0.005,
        8,
      );
      w.bolt(EYE.x + 0.1, EYE.y, EYE.z + s * 0.094, [0, 0, s], 0.009);
    }
    w.turned(
      GREY,
      [
        [0, 0],
        [0.082, 0],
        [0.07, 0.014],
        [0, 0.016],
      ],
      EYE.x + 0.22,
      EYE.y,
      EYE.z,
      [1, 0, 0],
    );
    w.cable(
      BLACK,
      [
        [EYE.x + 0.235, EYE.y - 0.02, EYE.z + 0.03],
        [EYE.x + 0.3, EYE.y - 0.03, EYE.z + 0.03],
        [EYE.x + 0.33, EYE.y + 0.08, EYE.z + 0.01],
        [EYE.x + 0.31, HIGH - 0.02, EYE.z],
      ],
      0.0045,
    );
    const more = put(mergeGeometries(kit.parts)!, finished());
    extra.push([more.material as THREE.MeshStandardMaterial, 0.3]);
  }
  const [a, b] = [SCREEN.w / 2, SCREEN.h / 2],
    corners = [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ].map(([z, y]) => new THREE.Vector3(-HALF + WALL.out + 0.02, WALL.y + y, WALL.z + z)),
    sides: number[] = [],
    along: number[] = [];
  corners.forEach((one, i) => {
    const next = corners[(i + 1) % 4];
    sides.push(EYE.x - 0.03, EYE.y, EYE.z, ...one.toArray(), ...next.toArray());
    along.push(0.5, 0, 0, 1, 1, 1);
  });
  const cone = new THREE.BufferGeometry();
  cone.setAttribute('position', new THREE.Float32BufferAttribute(sides, 3));
  cone.setAttribute('uv', new THREE.Float32BufferAttribute(along, 2));
  const beam = new THREE.Mesh(
    cone,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { power: { value: 0 }, air },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float power, air; varying vec2 vUv;
        void main(){
          float x = vUv.x / max(.02, vUv.y), rays = .7 + .3 * sin(x * 23. + air * .5) * sin(x * 9. - air * .3);
          gl_FragColor = vec4(vec3(1., .82, .58) * rays * (.018 + .1 * pow(1. - vUv.y, 3.)) * power, 1.);
        }`,
    }),
  );
  beam.layers.set(1);
  beam.renderOrder = 6;
  beam.visible = false;
  group.add(beam);

  // ---- spotlights: cans on short rails, and their light on the way down
  const black = new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 0.55 }),
    bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.5) }),
    ray = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying float down; varying vec3 n, v; void main(){
        down = position.z / 2.5 + .5; vec4 p = modelViewMatrix * vec4(position, 1.);
        n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying float down; varying vec3 n, v; void main(){
        float edge = pow(abs(dot(normalize(n), normalize(v))), 2.2);
        gl_FragColor = vec4(vec3(1., .86, .66) * edge * .075 * pow(1. - down, 1.5), 1.); }`,
    }),
    rail = (x: number, z: number, long: number) =>
      put(new THREE.BoxGeometry(0.035, 0.022, long), black, x, HIGH - 0.011, z),
    spotlight = (at: THREE.Vector3, to: THREE.Vector3, wide: number) => {
      const can = new THREE.Group(),
        part = (g: THREE.BufferGeometry, m: THREE.Material, z: number) => {
          const one = new THREE.Mesh(g, m);
          one.position.z = z;
          can.add(one);
          return one;
        };
      put(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 12), black, at.x, HIGH - 0.12, at.z);
      part(new THREE.CylinderGeometry(0.062, 0.05, 0.2, 32).rotateX(Math.PI / 2), black, 0);
      part(new THREE.CircleGeometry(0.05, 32), bulb, 0.102);
      const shaft = part(
        new THREE.CylinderGeometry(wide, 0.055, 2.5, 48, 1, true).rotateX(Math.PI / 2),
        ray,
        1.35,
      );
      shaft.layers.set(1);
      shaft.renderOrder = 6;
      can.position.copy(at);
      can.lookAt(to);
      group.add(can);
      return at.clone().addScaledVector(to.clone().sub(at).normalize(), 0.12);
    },
    HER = new THREE.Vector3(HALF - 0.5, 0.95, GOODS.z - 1.75),
    // The lamp of the show case hangs under its roof, along the strip.
    CASE = new THREE.Vector3(HALF - 0.12, 0.86, GOODS.z);
  rail(1.05, -3.35, 0.9);
  const lit = spotlight(new THREE.Vector3(1.05, HIGH - 0.24, -3.35), HER, 0.78);
  // Shades that nothing in the room is lit well enough to throw by itself.
  const soft = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vUv; void main(){ vec2 p = abs(vUv - .5) * 2.; float a = (1. - smoothstep(.45, 1., p.x)) * (1. - smoothstep(.35, 1., p.y)); gl_FragColor = vec4(.06, .04, .02, a * .5); }`,
    }),
    shade = (w: number, d: number, x: number, z: number) =>
      put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), soft, x, 0.009, z);
  shade(RUG.w + 0.3, RUG.d + 0.3, RUG.x, RUG.z);
  shade(1.3, 3.1, -2.8, SOFA.z);
  shade(0.8, 0.95, -HALF + 0.3, -6.16);
  shade(0.85, 0.85, -HALF + 0.36, -6.98);
  shade(1.6, 1.6, -2.12, -1.02);
  shade(0.8, 0.9, HALF - 0.32, -1.18);
  shade(0.95, GOODS.long + 0.5, HALF - GOODS.deep / 2, GOODS.z);
  shade(1.1, 1.1, HALF - 0.48, GOODS.z - 1.75);
  shade(2.3, 0.7, -1.62, BACK + 0.25);
  shade(2, 0.8, 0.53, BACK + 0.66);
  shade(1.9, 0.9, 2.5, BACK + 0.3);
  const deeper = (w: number, d: number, x: number, z: number) =>
    (shade(w, d, x, z).position.y = 0.045);
  deeper(1.4, 1.4, CHAIR.x, CHAIR.z);
  deeper(1.5, 0.95, TABLE.x, TABLE.z);

  const hit = put(
    new THREE.BoxGeometry(0.4, 0.22, 0.4),
    new THREE.MeshBasicMaterial({ visible: false }),
    TABLE.x,
    TABLE.h + 0.06,
    TABLE.z + BUTTON,
  );
  hit.name = 'daftar';
  group.updateMatrixWorld(true);
  // Places seen from the room's own doorway.
  const spots: Record<string, Spot> = {};
  for (const [id, spot] of Object.entries(gifts.spots))
    spots[id] = {
      ...spot,
      at: gifts.group.localToWorld(spot.at.clone()),
      from: spot.from.clone().transformDirection(gifts.group.matrixWorld),
    };
  spots.cctv = {
    at: home.screen.position.clone(),
    w: 2.02,
    h: 1.17,
    from: new THREE.Vector3(0, 0.02, 1).normalize(),
  };
  let pressed = 0;
  return {
    group,
    shiny: [
      ...home.shiny,
      ...things.shiny,
      ...seating.shiny,
      ...table.shiny,
      ...gifts.shiny,
      [steel, 0.75],
      ...extra,
      [casing, 0.3],
      [dark, 0.8],
    ] as [THREE.MeshStandardMaterial, number][],
    screen,
    spots,
    hits: [hit, home.screen, ...gifts.hits],
    /** Which camera the television shows alone, or all of them (-1). */
    watch: home.show,
    /** The middle of the picture on the wall. */
    picture: new THREE.Vector3(-HALF + WALL.out, WALL.y, WALL.z),
    lamps: {
      ...home.lamps,
      key: new THREE.Vector3(0.9, HIGH - 0.12, -2.5),
      aim: new THREE.Vector3(-0.5, 0, -4.6),
      gifts: new THREE.Vector3(HALF - 1.7, 2.1, GOODS.z - 0.1),
      picture: new THREE.Vector3(-HALF + 1, WALL.y, WALL.z),
      spot: lit,
      over: new THREE.Vector3(HALF - GOODS.deep + 0.03, 1.47, GOODS.z),
      case: CASE,
      her: HER,
    },
    wake() {
      gifts.wake();
      home.wake();
    },
    /** Turns the mannequin by hand. */
    turn: gifts.figure.turn,
    run(dt: number, time: number, on: boolean) {
      // The button goes down when it is pressed, and breathes while it waits.
      pressed += ((on ? 1 : 0) - pressed) * (still ? 1 : 1 - Math.exp(-dt * 12));
      table.button.position.y = TABLE.h - 0.011 * pressed;
      table.glow.emissiveIntensity =
        0.45 + (still ? 0 : 0.22 * Math.sin(time * 1.8)) * (1 - pressed) + 0.9 * pressed;
      home.run(still ? 0 : dt);
      if (!still) things.run(dt);
      gifts.figure.run(dt);
      screen.run(dt, time, on);
      const power = THREE.MathUtils.smoothstep(screen.power, 0, 0.6);
      home.dim(1 - 0.9 * power);
      // The screen is lit by the picture alone, so that the words stand out.
      canvas.color.setHex(0xe6e2da).multiplyScalar(1 - 0.72 * power);
      beam.visible = power > 0;
      (beam.material as THREE.ShaderMaterial).uniforms.power.value = power;
      lens.color.setRGB(2.4 * power, 1.9 * power, 1.3 * power);
    },
    dispose() {
      gifts.figure.dispose();
      screen.dispose();
    },
  };
}
