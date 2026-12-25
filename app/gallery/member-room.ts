import * as THREE from 'three';
import { giftCase, type Spot } from './member-gifts';
import { bar } from './member-bar';
import { inkPaper } from './ink-paper';
import { marbleOf, marbleTable, sofa } from './member-lounge';
import { BACK, BAR, CASE, FRONT, HALF, HIGH, LONG, metres, SOFA } from './member-plan';
import { backWall } from './member-wall';

// The Member Room: a sofa in front of an aquarium under a wall of karst, a bar on the left where one
// signs up on a sheet of paper, and on the right the gifts that members can earn.

export function memberRoom(
  wood: THREE.MeshStandardMaterial,
  plaster: THREE.Material,
  air: { value: number },
  coarse: boolean,
  still: boolean,
) {
  const group = new THREE.Group(),
    timber = wood.clone(),
    middle = FRONT - LONG / 2;
  timber.color.setHex(0x8d7263);
  timber.roughness = 0.5;
  const put = (
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    into: THREE.Object3D = group,
  ) => {
    const one = new THREE.Mesh(g, m);
    one.position.set(x, y, z);
    one.receiveShadow = true;
    into.add(one);
    return one;
  };

  // Pualam: polished so far that the room stands in it upside down (the hall's mirror shows through).
  const pualam = new THREE.MeshStandardMaterial({
      map: marbleOf(coarse ? 512 : 1024, [232, 229, 222], [214, 210, 203], [150, 146, 141], 0.35),
      roughness: 0.2,
      transparent: true,
      opacity: 0.78,
    }),
    slabs = put(
      metres(new THREE.PlaneGeometry(HALF * 2, LONG, 1, 1).rotateX(-Math.PI / 2)),
      pualam,
      0,
      0.006,
      middle,
    );
  slabs.renderOrder = -1;
  // Thin strips of brass between the slabs, and a border of darker stone along the walls.
  const brass = new THREE.MeshStandardMaterial({
    color: 0xa88549,
    roughness: 0.34,
    metalness: 0.9,
  });
  for (const x of [-1.1, 1.1])
    put(new THREE.BoxGeometry(0.008, 0.002, LONG), brass, x, 0.0075, middle);
  for (let i = 1; i < 4; i++)
    put(new THREE.BoxGeometry(HALF * 2, 0.002, 0.008), brass, 0, 0.0075, FRONT - i * 2.2 + 0.3);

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
  // Beams under the ceiling, a skirting and a cornice.
  const beam = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = metres(new THREE.BoxGeometry(w, h, d), d > w);
    put(g, timber, x, y, z).castShadow = false;
  };
  for (let i = 0; i < 4; i++) beam(HALF * 2, 0.18, 0.14, 0, HIGH - 0.09, FRONT - 0.95 - i * 1.55);
  for (const side of [-1, 1]) {
    beam(0.1, 0.2, LONG, side * (HALF - 0.05), HIGH - 0.1, middle);
    beam(0.025, 0.14, LONG, side * (HALF - 0.0125), 0.07, middle);
    beam(HALF - 1.3, 0.14, 0.025, (side * (HALF + 1.3)) / 2, 0.07, FRONT - 0.0125);
  }

  const wall = backWall(air, coarse),
    settee = sofa(coarse),
    table = marbleTable(coarse),
    counter = bar(coarse),
    gifts = giftCase(coarse),
    paper = inkPaper(coarse, still);
  paper.group.position.copy(counter.sheet);
  counter.group.add(paper.group);
  group.add(wall.group, settee.group, table.mesh, counter.group, gifts.group);
  // Shades that nothing in the room is lit well enough to throw by itself.
  const soft = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vUv; void main(){ vec2 p = abs(vUv - .5) * 2.; float a = (1. - smoothstep(.55, 1., p.x)) * (1. - smoothstep(.45, 1., p.y)); gl_FragColor = vec4(0., 0., 0., a * .5); }`,
    }),
    shade = (w: number, d: number, x: number, z: number) =>
      put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), soft, x, 0.009, z);
  shade(2.7, 1.35, 0, SOFA.z + 0.45);
  shade(1.5, 0.85, 0, table.mesh.position.z);
  shade(0.9, BAR.long + 0.4, -HALF + BAR.out - 0.1, BAR.z);
  shade(0.9, CASE.long + 0.4, HALF - CASE.deep + 0.1, CASE.z);

  const hit = put(
    new THREE.BoxGeometry(0.75, 0.4, 0.62),
    new THREE.MeshBasicMaterial({ visible: false }),
    counter.sheet.x + 0.08,
    counter.sheet.y + 0.14,
    counter.sheet.z,
    counter.group,
  );
  hit.name = 'daftar';
  group.updateMatrixWorld(true);
  // Places seen from the room's own doorway.
  const from = (one: THREE.Object3D, p: THREE.Vector3) => one.localToWorld(p.clone()),
    spots: Record<string, Spot> = {};
  for (const [id, spot] of Object.entries(gifts.spots))
    spots[id] = {
      ...spot,
      at: from(gifts.group, spot.at),
      from: spot.from.clone().transformDirection(gifts.group.matrixWorld),
    };
  const shiny = [
    ...wall.shiny,
    ...settee.shiny,
    ...counter.shiny,
    ...gifts.shiny,
    ...paper.shiny,
    [table.stone, 0.7],
    [pualam, 0.3],
    [brass, 0.8],
    [timber, 0.25],
  ] as [THREE.MeshStandardMaterial, number][];
  return {
    group,
    shiny,
    paper,
    spots,
    hits: [hit, ...gifts.hits],
    /** Where the sheet lies, and which way the guest at the bar stands from it. */
    sheet: from(counter.group, counter.sheet),
    lamps: {
      bar: from(counter.group, counter.lamp),
      wall: wall.lamp,
      key: new THREE.Vector3(0.9, HIGH - 0.25, -1.9),
      aim: new THREE.Vector3(0, 0.5, SOFA.z + 0.9),
      gifts: new THREE.Vector3(HALF - 1.5, 2.9, CASE.z),
    },
    back: BACK,
    run(dt: number, time: number, near: boolean, drift: THREE.Vector2) {
      if (!still) wall.swim(time);
      paper.run(dt, time, near, drift);
    },
  };
}
