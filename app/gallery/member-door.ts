import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finished, Kit, type Finish } from './cameras';
import { picture, rough } from './member-plan';
import { workshop } from './member-props';

// The door of the Member Room, as in a factory: two leaves of riveted steel hanging from wheels on a
// rail in the room, wired glass above, through which one sees that there is light inside.

/** Glass with a mesh of wire cast into it: cloudy, dusty at its edges. */
const wired = (n: number) =>
  picture(n, n, (x) => {
    const image = x.createImageData(n, n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const u = i / n,
          v = j / n,
          k =
            (0.8 +
              0.42 * (rough(u * 6, v * 6, 3) - 0.5) +
              0.14 * (rough(u * 60, v * 16, 2) - 0.5)) *
            (1 - 0.35 * v ** 6);
        image.data.set([246 * k, 232 * k, 206 * k, 255], (j * n + i) * 4);
      }
    x.putImageData(image, 0, 0);
    x.lineWidth = n / 420;
    for (const [move, colour] of [
      [n / 500, 'rgba(255,250,236,.4)'],
      [0, 'rgba(52,44,34,.62)'],
    ] as const) {
      x.strokeStyle = colour;
      x.beginPath();
      const step = n / 40;
      for (let i = 0; i <= 40; i++) {
        x.moveTo(i * step + move, 0);
        x.lineTo(i * step + move, n);
        x.moveTo(0, i * step + move);
        x.lineTo(n, i * step + move);
      }
      x.stroke();
    }
  });

/** Black and yellow, worn where feet and trolleys touch it. */
const stripes = (n: number) =>
  picture(n, n / 8, (x) => {
    const h = n / 8;
    x.fillStyle = '#c4921d';
    x.fillRect(0, 0, n, h);
    x.fillStyle = '#171511';
    for (let i = -1; i < 9; i++) {
      x.beginPath();
      x.moveTo(i * h, h);
      x.lineTo((i + 0.5) * h, h);
      x.lineTo((i + 1.5) * h, 0);
      x.lineTo((i + 1) * h, 0);
      x.fill();
    }
    x.fillStyle = '#45484a';
    for (let i = 0; i < 90; i++) {
      const a = rough(i * 1.7, 3.1, 2) * 1.6 - 0.3,
        b = rough(i * 2.3, 9.4, 2);
      x.fillRect(a * n, h * (0.45 + b * 0.6), 2 + 14 * rough(i * 3.1, 5, 1), 1 + 2 * b);
    }
  });

export function factoryDoor(w: number, h: number, coarse: boolean) {
  const group = new THREE.Group(),
    FRAME: Finish = [0x24272a, 0.45, 0.55],
    PLATE: Finish = [0x3b4144, 0.5, 0.45],
    STEEL: Finish = [0xa9a7a1, 0.32, 0.85],
    RUBBER: Finish = [0x121211, 0.85, 0],
    // They meet in the middle and reach a little behind the frame on either side.
    wide = w / 2 + 0.07,
    high = h + 0.05,
    // The middle of the wheels: they run above the opening, on the wall of the room.
    axle = high + 0.125,
    [stile, deep, mid, band] = [0.085, 0.046, 1.04, 0.13],
    inner = wide - stile * 2,
    top = high - 0.09,
    low = mid + 0.075,
    iron = finished(),
    glass = new THREE.MeshStandardMaterial({
      map: wired(coarse ? 512 : 1024),
      emissive: 0xffb56e,
      emissiveIntensity: 0.6,
      roughness: 0.35,
      side: THREE.DoubleSide,
    }),
    warning = new THREE.MeshStandardMaterial({
      map: stripes(1024),
      roughness: 0.6,
      metalness: 0.1,
    });
  glass.emissiveMap = glass.map;
  // Brighter where the lamp of the room is behind it.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .45 + .8 * smoothstep(0., .95, vMapUv.y);',
    );
  };
  const kit = new Kit(coarse ? 16 : 28, 2),
    k = workshop(kit);
  for (const x of [stile / 2, wide - stile / 2]) k.box(FRAME, stile, high, deep, x, 0, 0, 0.003);
  for (const [y, tall] of [
    [0, 0.09],
    [mid, 0.075],
    [top, 0.09],
  ])
    k.box(FRAME, inner, tall, deep, wide / 2, y, 0, 0.002);
  k.box(PLATE, inner, mid - 0.09, 0.01, wide / 2, 0.09, 0, 0);
  // Bars that hold the panes.
  for (let i = 1; i < 3; i++)
    k.box(FRAME, 0.02, top - low, 0.034, stile + (i / 3) * inner, low, 0, 0.002);
  for (let i = 1; i < 4; i++)
    k.box(FRAME, inner, 0.02, 0.032, wide / 2, low + (i / 4) * (top - low) - 0.01, 0, 0.002);
  const [foot, head] = [0.09 + band + 0.02, mid],
    half = deep / 2;
  for (const s of [-1, 1]) {
    // Two flat bars crossed over the plate, one bolt where they meet.
    k.box(FRAME, inner, 0.02, 0.014, wide / 2, foot - 0.02, s * 0.01, 0.001);
    const slope = Math.atan2(head - foot, inner),
      long = Math.hypot(head - foot, inner) - 0.05;
    for (const q of [-1, 1])
      k.add(
        new THREE.BoxGeometry(long, 0.055, 0.007)
          .rotateZ(q * slope)
          .translate(wide / 2, (foot + head) / 2, s * (0.0095 + (q > 0 ? 0.006 : 0))),
        FRAME,
      );
    k.bolt(wide / 2, (foot + head) / 2, s * 0.019, [0, 0, s], 0.012);
    // Rivets all the way round.
    for (const x of [stile / 2, wide - stile / 2])
      for (let y = 0.05; y < high; y += 0.125)
        // Not under the handle.
        if (x > 0.2 || y < 0.86 || y > 1.5)
          k.add(
            new THREE.SphereGeometry(0.0075, 9, 6).scale(1, 1, 0.6).translate(x, y, s * half),
            PLATE,
          );
    for (const y of [0.045, mid + 0.0375, high - 0.045])
      for (let i = 1; i < 9; i++)
        k.add(
          new THREE.SphereGeometry(0.0075, 9, 6)
            .scale(1, 1, 0.6)
            .translate(stile + (i / 9) * inner, y, s * half),
          PLATE,
        );
    // A long pipe to pull it by.
    k.pipe(
      STEEL,
      [
        [0.043, 0.92, s * half],
        [0.043, 0.92, s * (half + 0.034)],
        [0.043, 1.44, s * (half + 0.034)],
        [0.043, 1.44, s * half],
      ],
      0.0115,
    );
    for (const y of [0.92, 1.44])
      k.turned(
        STEEL,
        [
          [0, 0],
          [0.027, 0],
          [0.027, 0.004],
          [0, 0.005],
        ],
        0.043,
        y,
        s * half,
        [0, 0, s],
      );
    // Straps that go up to the wheels.
    for (const x of [0.3, wide - 0.3]) {
      k.box(FRAME, 0.055, 0.35, 0.007, x, high - 0.17, s * (half + 0.0035), 0.001);
      for (const y of [high - 0.13, high - 0.05])
        k.bolt(x, y, s * (half + 0.007), [0, 0, s], 0.009);
      k.bolt(x, axle, s * (half + 0.007), [0, 0, s], 0.012);
    }
  }
  for (const x of [0.3, wide - 0.3])
    k.turned(
      STEEL,
      [
        [0, -0.014],
        [0.056, -0.014],
        [0.056, -0.009],
        [0.048, -0.007],
        [0.048, 0.007],
        [0.056, 0.009],
        [0.056, 0.014],
        [0, 0.014],
      ],
      x,
      axle,
      0,
      [0, 0, 1],
    );
  k.box(RUBBER, 0.012, high, 0.03, -0.004, 0, 0, 0.002);
  const body = mergeGeometries(kit.parts)!,
    sheet = new THREE.PlaneGeometry(inner, top - low).translate(wide / 2, (top + low) / 2, 0),
    tape = mergeGeometries(
      [-1, 1].map((s) =>
        new THREE.PlaneGeometry(inner, band)
          .rotateY(s > 0 ? 0 : Math.PI)
          .translate(wide / 2, 0.09 + band / 2, s * 0.0062),
      ),
    )!,
    leaves = [-1, 1].map((side) => {
      const leaf = new THREE.Group(),
        frame = new THREE.Mesh(body, iron),
        light = new THREE.Mesh(sheet, glass);
      frame.castShadow = light.castShadow = frame.receiveShadow = true;
      leaf.add(frame, light, new THREE.Mesh(tape, warning));
      // The left one is the right one turned about: both have the handle at the middle.
      if (side < 0) leaf.rotation.y = Math.PI;
      leaf.position.y = 0.012;
      group.add(leaf);
      return leaf;
    });
  // The rail the wheels run on, and a guide in the floor.
  const track = new Kit(12, 2),
    t = workshop(track);
  t.box(STEEL, wide * 4, 0.022, 0.012, 0, axle - 0.07, 0, 0.001);
  t.box(FRAME, wide * 4, 0.01, 0.07, 0, 0, 0, 0.002);
  // It is bolted to the wall through spacers; stops of rubber at both ends.
  for (let i = 0; i < 9; i++) {
    const x = (i / 8 - 0.5) * (wide * 4 - 0.12);
    t.rod(FRAME, [x, axle - 0.059, 0], [x, axle - 0.059, 0.065], 0.012, 12);
    t.bolt(x, axle - 0.059, -0.006, [0, 0, -1], 0.008);
  }
  for (const s of [-1, 1])
    t.box(RUBBER, 0.03, 0.07, 0.04, s * (wide * 2 - 0.02), axle - 0.05, 0, 0.006);
  const rails = new THREE.Mesh(mergeGeometries(track.parts)!, iron);
  rails.receiveShadow = true;
  group.add(rails);
  return {
    group,
    shiny: [
      [iron, 0.4],
      [glass, 0.35],
      [warning, 0.2],
    ] as [THREE.MeshStandardMaterial, number][],
    /** 0: shut, 1: slid all the way behind the wall. */
    open(t: number) {
      leaves[0].position.x = -t * (wide - 0.04);
      leaves[1].position.x = t * (wide - 0.04);
    },
  };
}
