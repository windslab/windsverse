import * as THREE from 'three';
import { dice } from './bookcase';
import { giftTable, type Spot } from './member-gifts';
import { coffeeTable, seats, shaggy } from './member-lounge';
import { loft } from './member-loft';
import {
  BACK,
  BUTTON,
  CHAIR,
  cloud,
  FRONT,
  GOODS,
  HALF,
  HIGH,
  LONG,
  metres,
  picture,
  RUG,
  SOFA,
  TABLE,
  WALL,
} from './member-plan';
import { projection, SCREEN } from './projection';

// The Member Room: a flat late in the evening. A sofa and a low table with a button
// on it: pressed, a projector signs up new members in light on the wall over the sofa. On the right
// the gifts that members can earn, and Luna in the shirt of the house.

/** Dark boards, long and narrow, laid from the door to the wall opposite. */
const boards = (n: number) =>
  picture(n, n, (x) => {
    const rows = 12,
      image = x.createImageData(n, n),
      roll = dice(88),
      shade = Array.from({ length: rows * 2 }, () => 0.72 + roll() * 0.2),
      cut = Array.from({ length: rows }, () => roll());
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const row = Math.floor((i / n) * rows),
          across = ((i / n) * rows) % 1,
          along = (j / n + cut[row]) % 1,
          half = along < 0.5 ? 0 : 1,
          gap =
            Math.min(across, 1 - across) < 0.022 ||
            Math.min(along % 0.5, 0.5 - (along % 0.5)) < 0.0012,
          grain =
            (cloud(row * 9 + across * 7 + cloud(along * 6, row) * 1.4, along * 5 + half * 7) -
              0.5) *
              0.42 +
            (cloud(row * 31 + across * 40, along * 26) - 0.5) * 0.26,
          k = shade[row * 2 + half] * (1 + grain) * (gap ? 0.3 : 1);
        image.data.set([72 * k, 42 * k, 26 * k, 255], (j * n + i) * 4);
      }
    x.putImageData(image, 0, 0);
  });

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

  const planks = boards(coarse ? 512 : 1024);
  planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
  planks.repeat.set(1 / 1.5, 1 / 2.6);
  const parquet = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.4 });
  put(
    metres(new THREE.PlaneGeometry(HALF * 2, LONG).rotateX(-Math.PI / 2)),
    parquet,
    0,
    0.006,
    middle,
  );

  for (const side of [-1, 1])
    put(
      metres(new THREE.PlaneGeometry(LONG, HIGH)),
      plaster,
      side * HALF,
      HIGH / 2,
      middle,
    ).rotation.y = (-side * Math.PI) / 2;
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
  put(metres(new THREE.ShapeGeometry(door, 24)), plaster, 0, 0, FRONT).rotation.y = Math.PI;
  put(
    metres(new THREE.PlaneGeometry(HALF * 2, LONG).rotateX(Math.PI / 2)),
    plaster,
    0,
    HIGH,
    middle,
  );

  const home = loft(plaster, air, coarse),
    seating = seats(coarse),
    table = coffeeTable(coarse),
    rug = shaggy(RUG.w, RUG.d, coarse),
    gifts = giftTable(coarse, still),
    screen = projection(coarse, still);
  rug.position.set(RUG.x, 0.006, RUG.z);
  screen.group.position.set(-HALF, WALL.y, WALL.z);
  screen.group.rotation.y = Math.PI / 2;
  group.add(home.group, seating.group, table.group, rug, gifts.group, screen.group);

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
  const [a, b] = [SCREEN.w / 2, SCREEN.h / 2],
    corners = [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ].map(([z, y]) => new THREE.Vector3(-HALF + 0.03, WALL.y + y, WALL.z + z)),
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
  shade(1.7, 3.6, -2.55, SOFA.z);
  shade(0.95, GOODS.long + 0.5, HALF - GOODS.deep / 2, GOODS.z);
  shade(1.1, 1.1, HALF - 0.48, GOODS.z - 1.75);
  shade(1.7, 0.8, -1.55, BACK + 0.62);
  shade(1.7, 0.8, 0.55, BACK + 0.72);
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
  let pressed = 0;
  return {
    group,
    shiny: [
      ...home.shiny,
      ...seating.shiny,
      ...table.shiny,
      ...gifts.shiny,
      [parquet, 0.35],
      [casing, 0.3],
      [dark, 0.8],
    ] as [THREE.MeshStandardMaterial, number][],
    screen,
    spots,
    hits: [hit, ...gifts.hits],
    /** The middle of the picture on the wall. */
    picture: new THREE.Vector3(-HALF, WALL.y, WALL.z),
    lamps: {
      ...home.lamps,
      key: new THREE.Vector3(0.9, HIGH - 0.12, -2.5),
      aim: new THREE.Vector3(-0.5, 0, -4.6),
      gifts: new THREE.Vector3(HALF - 1.55, 2.7, GOODS.z - 0.5),
      picture: new THREE.Vector3(-HALF + 1, WALL.y, WALL.z),
    },
    wake: gifts.figure.wake,
    /** Turns the mannequin by hand. */
    turn: gifts.figure.turn,
    run(dt: number, time: number, on: boolean) {
      // The button goes down when it is pressed, and breathes while it waits.
      pressed += ((on ? 1 : 0) - pressed) * (still ? 1 : 1 - Math.exp(-dt * 12));
      table.button.position.y = TABLE.h - 0.011 * pressed;
      table.glow.emissiveIntensity =
        0.45 + (still ? 0 : 0.22 * Math.sin(time * 1.8)) * (1 - pressed) + 0.9 * pressed;
      gifts.figure.run(dt);
      screen.run(dt, time, on);
      const power = THREE.MathUtils.smoothstep(screen.power, 0, 0.6);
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
