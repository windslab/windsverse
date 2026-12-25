import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLOTH, finished, Kit, WOOD_X, WOOD_Y, type Finish } from './cameras';
import { pot as turnedPot } from './instruments';
import { mannequin } from './mannequin';
import { inked } from './member-clothes';
import { workshop } from './member-props';
import { GOODS, HALF, outward, picture } from './member-plan';

const pot: typeof turnedPot = (k, f, points, x, y, z) => turnedPot(k, f, outward(points), x, y, z);

// What members can earn, in a show case along the right-hand wall, and a mannequin of Luna in the shirt
// beside it. In its own frame the case stands against z = 0 and faces +z.

export type Spot = { at: THREE.Vector3; w: number; h: number; from: THREE.Vector3 };

/** Where the drawings lie on their sheet, in pixels: left, top, width, height. */
const SHEET = { w: 1792, h: 1024 },
  PINS = [
    [0, 0, 512, 512],
    [0, 512, 512, 512],
  ],
  STICKERS = [
    [516, 4, 504, 504],
    [516, 516, 504, 504],
  ],
  MARKS = [
    [1041, 1, 340, 1022],
    [1401, 1, 336, 1022],
  ];

/** A tumbler wrapped in one picture, and the depth of what is engraved in it. */
function engraved(coarse: boolean) {
  const w = coarse ? 1024 : 2048,
    h = w / 2,
    sheet = () => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [w, h];
      return c;
    },
    [skin, depth] = [sheet(), sheet()],
    [a, b] = [skin, depth].map((c) => c.getContext('2d')!),
    map = new THREE.CanvasTexture(skin),
    bumpMap = new THREE.CanvasTexture(depth);
  a.fillStyle = b.fillStyle = '#ffffff';
  a.fillRect(0, 0, w, h);
  b.fillRect(0, 0, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = bumpMap.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({
    color: 0xe9ebef,
    map,
    bumpMap,
    bumpScale: 3,
    roughness: 0.2,
  });
  return {
    m,
    /** Cuts the logo into it, `tall` being how high the body is for each metre around it. */
    async wake(tall: number) {
      const [dark, lip] = [await inked('#2b2c2f'), await inked('#ffffff')],
        logo = [w * 0.335, h * 0.42, w * 0.33, (h * 0.33 * 0.364) / tall] as const;
      // The lower edge of the cut catches the light, the upper one throws a shadow into it.
      a.fillStyle = '#ffffff';
      a.fillRect(0, 0, w, h);
      a.globalAlpha = 0.35;
      a.drawImage(dark, logo[0], logo[1] - h * 0.003, logo[2], logo[3]);
      a.globalAlpha = 1;
      a.drawImage(lip, logo[0], logo[1] + h * 0.003, logo[2], logo[3]);
      a.drawImage(dark, ...logo);
      b.filter = `blur(${w / 1400}px)`;
      b.drawImage(await inked('#000000'), ...logo);
      map.needsUpdate = bumpMap.needsUpdate = true;
    },
  };
}

export function giftTable(coarse: boolean, still: boolean) {
  const group = new THREE.Group(),
    { long, high, deep } = GOODS,
    kit = new Kit(coarse ? 22 : 40),
    STEEL: Finish = [0xb9babb, 0.28, 0.92],
    FRAME: Finish = [0x1a1917, 0.4, 0.5],
    OAK: Finish = [0x8f6240, 0.5, 0, WOOD_X],
    UPRIGHT: Finish = [0x8f6240, 0.5, 0, WOOD_Y],
    PALE: Finish = [0xb99a72, 0.6, 0, WOOD_X],
    add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const one = new THREE.Mesh(g, m);
      one.position.set(x, y, z);
      group.add(one);
      return one;
    };
  group.position.set(HALF - 0.03, 0, GOODS.z);
  group.rotation.y = -Math.PI / 2;

  // ---- the show case: a foot of oak with four slatted doors, and glass above it on two floors
  const TOP = 1.5,
    MID = high + (TOP - high) / 2,
    side = long / 2,
    half = long / 4;
  kit.box([0x14120f, 0.8, 0], long - 0.08, 0.07, deep - 0.06, 0, 0, deep / 2 - 0.02, 0);
  kit.box(OAK, long, high - 0.11, deep - 0.02, 0, 0.07, deep / 2 - 0.01, 0.004);
  kit.box(OAK, long + 0.02, 0.04, deep + 0.012, 0, high - 0.04, deep / 2, 0.006);
  for (let door = 0; door < 4; door++) {
    const x0 = -side + (door * long) / 4 + 0.012,
      w = long / 4 - 0.024,
      n = coarse ? 9 : 14;
    kit.box([0x5d3d26, 0.6, 0], w, high - 0.15, 0.004, x0 + w / 2, 0.09, deep - 0.018, 0);
    for (let i = 0; i < n; i++)
      kit.add(
        new THREE.CylinderGeometry(w / n / 2.1, w / n / 2.1, high - 0.15, 10, 1, false),
        UPRIGHT,
        x0 + ((i + 0.5) / n) * w,
        0.09 + (high - 0.15) / 2,
        deep - 0.016,
      );
    kit.box(
      [0xa98548, 0.3, 0.9],
      0.008,
      0.09,
      0.012,
      door % 2 ? x0 + 0.012 : x0 + w - 0.012,
      0.36,
      deep + 0.004,
      0.003,
    );
  }
  // Slim black bars hold the glass.
  for (const x of [-1, 0, 1])
    for (const z of x ? [0.008, deep - 0.008] : [deep - 0.008])
      kit.box(FRAME, 0.014, TOP - high, 0.014, x * (side - 0.007), high, z, 0.002);
  for (const y of [high, TOP]) {
    for (const z of [0.008, deep - 0.008]) kit.box(FRAME, long, 0.014, 0.014, 0, y, z, 0.002);
    for (const x of [-1, 1])
      kit.box(FRAME, 0.014, 0.014, deep, x * (side - 0.007), y, deep / 2, 0.002);
  }
  kit.box([0x4a4540, 0.9, 0], long - 0.02, TOP - high, 0.008, 0, high, 0.006, 0);
  kit.box(PALE, long - 0.03, 0.014, deep - 0.03, 0, high, deep / 2, 0.002);
  // Iron around the foot, bolted on, and hinges for the doors.
  {
    const w = workshop(kit);
    for (const x of [-1, 1]) {
      for (const y of [0.075, high - 0.1]) {
        w.box(FRAME, 0.075, 0.05, 0.003, x * (side - 0.036), y, deep - 0.006, 0);
        w.box(FRAME, 0.003, 0.05, 0.09, x * (side + 0.001), y, deep - 0.05, 0);
        w.bolt(x * (side - 0.05), y + 0.025, deep - 0.004, [0, 0, 1], 0.005);
        w.bolt(x * (side + 0.002), y + 0.025, deep - 0.06, [x, 0, 0], 0.005);
      }
    }
  }
  // Two small locks where the panes meet.
  kit.add(
    new THREE.CylinderGeometry(0.008, 0.008, 0.012, 16).rotateX(Math.PI / 2),
    STEEL,
    0,
    high + 0.19,
    deep + 0.002,
  );
  kit.add(
    new THREE.CylinderGeometry(0.008, 0.008, 0.012, 16).rotateX(Math.PI / 2),
    STEEL,
    0,
    MID + 0.19,
    deep + 0.002,
  );
  // Strips of light in channels of aluminium: along the front of both ceilings, looking back at the
  // gifts, and standing in the corners behind. The wall of the case shows how their light falls off.
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd6a0).multiplyScalar(3.4) }),
    leds: THREE.BufferGeometry[] = [],
    ALU: Finish = [0x9a9c9d, 0.35, 0.85],
    strip = (y: number, h: number) => {
      const z = deep - 0.024;
      kit.box(ALU, long - 0.03, 0.013, 0.02, 0, y - 0.013, z, 0.001);
      leds.push(
        new THREE.BoxGeometry(long - 0.05, 0.0035, 0.011)
          .rotateX(0.5)
          .translate(0, y - 0.0145, z - 0.006),
      );
      const light = add(
        new THREE.PlaneGeometry(long - 0.03, h),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
          fragmentShader: `varying vec2 vUv; void main(){
            float down = pow(vUv.y, 2.4), side = pow(abs(vUv.x - .5) * 2., 7.);
            gl_FragColor = vec4(vec3(1., .66, .36) * (.012 + .2 * down) + vec3(1., .7, .4) * side * .3, 1.); }`,
        }),
        0,
        y - h / 2,
        0.0115,
      );
      light.renderOrder = 1;
    };
  strip(TOP, TOP - MID - 0.01);
  strip(MID - 0.008, MID - high - 0.02);
  for (const x of [-1, 1]) {
    kit.box(ALU, 0.014, TOP - high - 0.02, 0.014, x * (side - 0.022), high + 0.01, 0.022, 0.001);
    leds.push(
      new THREE.BoxGeometry(0.009, TOP - high - 0.03, 0.003)
        .rotateY(-x * 0.7)
        .translate(x * (side - 0.026), (TOP + high) / 2, 0.0305),
    );
  }
  add(mergeGeometries(leds)!, led);

  // ---- panes: they show by their streaks and their green edges
  const clear = new THREE.MeshStandardMaterial({
      color: 0xdfeee8,
      roughness: 0.04,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    rim: Finish = [0x6f9c8b, 0.15, 0],
    panes = [
      new THREE.PlaneGeometry(long - 0.02, TOP - high).translate(0, (TOP + high) / 2, deep - 0.004),
      new THREE.PlaneGeometry(long - 0.02, deep - 0.02)
        .rotateX(-Math.PI / 2)
        .translate(0, TOP + 0.012, deep / 2),
      new THREE.PlaneGeometry(long - 0.03, deep - 0.03)
        .rotateX(-Math.PI / 2)
        .translate(0, MID, deep / 2),
      ...[-1, 1].map((x) =>
        new THREE.PlaneGeometry(deep - 0.02, TOP - high)
          .rotateY((x * Math.PI) / 2)
          .translate(x * (side - 0.004), (TOP + high) / 2, deep / 2),
      ),
    ],
    glass = add(mergeGeometries(panes)!, clear);
  glass.renderOrder = 4;
  glass.layers.set(1);
  kit.box(rim, long - 0.032, 0.008, 0.002, 0, MID - 0.008, deep - 0.016, 0);

  const spots: Record<string, Spot> = {},
    spot = (id: string, x: number, y: number, z: number, w: number, h: number, steep = 0.12) =>
      (spots[id] = {
        at: new THREE.Vector3(x, y, z),
        w,
        h,
        from: new THREE.Vector3(0, steep, 1).normalize(),
      });

  // What is printed lies on one sheet of the owner's drawings, and is one mesh.
  const art = new THREE.Texture(),
    printed: THREE.BufferGeometry[] = [],
    /** Gives a flat shape its part of the sheet; `u` and `v` run from 0 to 1 over it. */
    onSheet = (g: THREE.BufferGeometry, [x, y, w, h]: number[]) => {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (x + uv.getX(i) * w) / SHEET.w, 1 - (y + (1 - uv.getY(i)) * h) / SHEET.h);
      return g;
    },
    /** A leaning board at the back of a shelf; gives the frame of its face. */
    board = (x: number, y: number, w: number, h: number, felt: Finish) => {
      const at = new THREE.Matrix4()
        .makeTranslation(x, y, deep * 0.4)
        .multiply(new THREE.Matrix4().makeRotationX(-0.2));
      for (const [f, a, b, c, up, out] of [
        [PALE, w, h, 0.014, h / 2, -0.007],
        [felt, w - 0.024, h - 0.024, 0.004, h / 2, 0.001],
        [PALE, w, 0.014, 0.05, 0.007, 0.018],
      ] as [Finish, number, number, number, number, number][])
        kit.add(new THREE.BoxGeometry(a, b, c).translate(0, up, out).applyMatrix4(at), f);
      return at;
    };
  art.colorSpace = THREE.SRGBColorSpace;
  art.anisotropy = 8;

  // ---- tumblers: white enamel, black rings, the logo cut into the steel
  const flask = engraved(coarse),
    // Half a litre.
    TALL = 0.225,
    R = 0.0352,
    bodyLow = 0.036 * TALL,
    bodyHigh = 0.855 * TALL;
  {
    const smooth = coarse ? 40 : 72,
      profile = [
        [R * 0.985, bodyLow],
        [R, bodyLow + 0.004],
        [R, bodyHigh - 0.005],
        [R * 0.985, bodyHigh],
      ],
      body = new THREE.LatheGeometry(
        profile.map(([r, y]) => new THREE.Vector2(r, y)),
        smooth,
      ),
      p = body.attributes.position,
      uv = body.attributes.uv,
      stand = [
        [-0.25, 0.19, 0],
        [-0.125, 0.28, 0],
        [0, 0.19, 0.04],
        [0.125, 0.28, 0],
        [0.25, 0.19, 0],
      ],
      all = new THREE.InstancedMesh(body, flask.m, stand.length),
      o = new THREE.Object3D();
    for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - bodyLow) / (bodyHigh - bodyLow));
    stand.forEach(([dx, z, up], i) => {
      const x = -half + dx,
        y = MID + 0.002 + up,
        WHITE: Finish = [0xe9ebef, 0.2, 0],
        RUBBER: Finish = [0x1b1c1e, 0.45, 0];
      // The seam of the picture is at the back.
      o.position.set(x, y, z);
      o.rotation.y = Math.PI + [0.35, 0.12, 0, -0.12, -0.35][i];
      o.updateMatrix();
      all.setMatrixAt(i, o.matrix);
      if (up) kit.box(PALE, 0.11, up, 0.11, x, MID + 0.001, z, 0.004);
      const ring = (f: Finish, points: number[][]) =>
        pot(
          kit,
          f,
          points.map(([r, h]) => [r * R, h * TALL]),
          x,
          y,
          z,
        );
      ring(RUBBER, [
        [0, 0],
        [0.86, 0],
        [0.93, 0.008],
        [0.975, 0.03],
        [0.985, 0.038],
      ]);
      ring(RUBBER, [
        [0.95, 0.85],
        [0.99, 0.856],
        [1.005, 0.862],
        [0.99, 0.87],
        [0.95, 0.872],
        [0.95, 0.882],
      ]);
      ring(WHITE, [
        [0.94, 0.878],
        [0.99, 0.88],
        [1, 0.886],
        [1, 0.972],
        [0.975, 0.988],
        [0.9, 0.996],
        [0.6, 1.001],
        [0, 1.002],
      ]);
    });
    all.castShadow = all.receiveShadow = true;
    group.add(all);
    spot('tumbler', -half, MID + 0.14, 0.25, 0.64, 0.33);
  }

  // ---- bookmarks, 3 cm longer than a novel: some in a block of oak, one in a book that is being
  // read, one in a book that is shut
  {
    const BOOK = { w: 0.135, h: 0.2, d: 0.024 },
      [w, h] = [0.0767, BOOK.h + 0.03],
      y = MID + 0.002,
      mark = (which: number) => onSheet(new THREE.PlaneGeometry(w, h, 1, 8), MARKS[which]);
    kit.box(PALE, 0.31, 0.026, 0.06, half - 0.2, y, 0.19, 0.004);
    for (let i = 0; i < 3; i++) {
      const g = mark(i % 2),
        p = g.attributes.position;
      // Paper bends a little.
      for (let q = 0; q < p.count; q++) p.setZ(q, -0.008 * (p.getY(q) / h + 0.5) ** 2);
      g.computeVertexNormals();
      printed.push(
        g
          .translate(0, h / 2, 0)
          .rotateX(-0.16)
          .rotateY((i % 2 ? -1 : 1) * 0.07)
          .translate(half - 0.2 + (i - 1) * 0.095, y + 0.014, 0.195),
      );
    }
    // Pages and covers have a picture of their own: left page, right page, cover.
    const leaves = picture(coarse ? 768 : 1536, coarse ? 384 : 768, (x) => {
        x.scale(x.canvas.width / 1536, x.canvas.width / 1536);
        x.fillStyle = '#efe6d2';
        x.fillRect(0, 0, 1024, 768);
        for (const s of [0, 1]) {
          const fold = x.createLinearGradient(s ? 512 : 512, 0, s ? 640 : 384, 0);
          fold.addColorStop(0, 'rgba(70,45,20,.5)');
          fold.addColorStop(1, 'rgba(70,45,20,0)');
          x.fillStyle = fold;
          x.fillRect(s * 512, 0, 512, 768);
          x.fillStyle = '#3b3026';
          x.font = '600 26px Georgia, serif';
          x.textAlign = 'center';
          if (s) x.fillText('BAB DUA', 768, 110);
          x.font = '18px Georgia, serif';
          x.fillText(s ? '37' : '36', 256 + s * 512, 716);
          // From afar lines of print are grey bars with gaps between the words.
          for (let line = 0; line < 21 - s * 4; line++) {
            let a = 62 + s * 512 + (line % 6 ? 0 : 26);
            const end = 450 + s * 512 - (line % 6 === 5 ? 170 : 0);
            while (a < end) {
              const long = Math.min(end - a, 14 + 44 * Math.abs(Math.sin(a * 1.7 + line * 5.3)));
              x.globalAlpha = 0.62;
              x.fillRect(a, 84 + s * 100 + line * 28, long, 7);
              a += long + 9;
            }
          }
          x.globalAlpha = 1;
        }
        x.fillStyle = '#2f4a35';
        x.fillRect(1024, 0, 512, 768);
        x.strokeStyle = x.fillStyle = '#d9bd7c';
        x.lineWidth = 4;
        x.strokeRect(1060, 36, 440, 696);
        x.lineWidth = 3;
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2,
            far = i % 2 ? 122 : 96;
          x.beginPath();
          x.moveTo(1280 + Math.cos(a) * 62, 300 + Math.sin(a) * 62);
          x.lineTo(1280 + Math.cos(a) * far, 300 + Math.sin(a) * far);
          x.stroke();
        }
        x.beginPath();
        x.arc(1280, 300, 48, 0, 7);
        x.fill();
        x.textAlign = 'center';
        x.font = '600 50px Georgia, serif';
        x.fillText('Setiap', 1280, 520);
        x.fillText('Halaman', 1280, 578);
        x.font = '26px Georgia, serif';
        x.fillText('W I N D S', 1280, 680);
      }),
      sheets: THREE.BufferGeometry[] = [],
      part = (g: THREE.BufferGeometry, third: number) => {
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, (third + uv.getX(i)) / 3);
        return g;
      },
      CLOTHBOUND: Finish = [0x2f4a35, 0.75, 0, CLOTH],
      PAGES: Finish = [0xe4d8bf, 0.9, 0];
    // The open one leans on a rest of oak.
    {
      const at = new THREE.Matrix4()
          .makeTranslation(half + 0.115, y + 0.012, 0.2)
          .multiply(new THREE.Matrix4().makeRotationX(-0.36)),
        lay = (g: THREE.BufferGeometry, f: Finish) => kit.add(g.applyMatrix4(at), f),
        rise = (x: number) =>
          0.004 +
          0.0135 *
            Math.sin(Math.min(1, Math.abs(x) / 0.05) * 1.571) *
            (1 - 0.35 * (Math.abs(x) / BOOK.w) ** 2);
      lay(
        new THREE.BoxGeometry(BOOK.w * 2 + 0.012, BOOK.h + 0.008, 0.004).translate(
          0,
          BOOK.h / 2,
          -0.002,
        ),
        CLOTHBOUND,
      );
      lay(new THREE.BoxGeometry(0.2, 0.012, 0.045).translate(0, -0.009, 0.012), PALE);
      lay(new THREE.BoxGeometry(0.16, 0.17, 0.01).translate(0, 0.08, -0.01), PALE);
      for (const s of [-1, 1]) {
        const g = part(
            new THREE.PlaneGeometry(BOOK.w, BOOK.h, 18, 1).translate(
              (s * BOOK.w) / 2,
              BOOK.h / 2,
              0,
            ),
            s < 0 ? 0 : 1,
          ),
          p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, rise(p.getX(i)));
        g.computeVertexNormals();
        // The block of pages under it, as seen from its three sides.
        lay(
          new THREE.BoxGeometry(BOOK.w - 0.026, BOOK.h - 0.001, 0.0125).translate(
            s * (BOOK.w / 2 + 0.011),
            BOOK.h / 2,
            0.0062,
          ),
          PAGES,
        );
        sheets.push(g.applyMatrix4(at));
      }
      const g = mark(0).translate(0.052, h / 2 - 0.0005, 0),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.0205);
      printed.push(g.applyMatrix4(at));
    }
    // The shut one stands beside it, the bookmark looking out at the top.
    {
      const at = new THREE.Matrix4()
          .makeTranslation(half + 0.325, y, 0.2)
          .multiply(new THREE.Matrix4().makeRotationY(-0.42)),
        lay = (g: THREE.BufferGeometry, f: Finish) => kit.add(g.applyMatrix4(at), f);
      for (const s of [-1, 1])
        lay(
          new THREE.BoxGeometry(BOOK.w, BOOK.h, 0.0025).translate(0, BOOK.h / 2, s * (BOOK.d / 2)),
          CLOTHBOUND,
        );
      lay(
        new THREE.BoxGeometry(0.003, BOOK.h, BOOK.d + 0.002).translate(-BOOK.w / 2, BOOK.h / 2, 0),
        CLOTHBOUND,
      );
      for (const s of [-1, 1])
        lay(
          new THREE.BoxGeometry(BOOK.w - 0.006, BOOK.h - 0.007, BOOK.d / 2 - 0.0016).translate(
            -0.001,
            BOOK.h / 2,
            s * (BOOK.d / 4),
          ),
          PAGES,
        );
      sheets.push(
        part(new THREE.PlaneGeometry(BOOK.w, BOOK.h), 2)
          .translate(0, BOOK.h / 2, BOOK.d / 2 + 0.0016)
          .applyMatrix4(at),
      );
      printed.push(
        mark(0)
          .translate(0.008, h / 2, 0.0004)
          .applyMatrix4(at),
      );
    }
    const read = add(
      mergeGeometries(sheets)!,
      new THREE.MeshStandardMaterial({ map: leaves, roughness: 0.85 }),
    );
    read.receiveShadow = true;
    spot('pembatas-buku', half + 0.02, MID + 0.13, 0.25, 0.78, 0.33);
  }

  // ---- stickers: laid over each other on dark felt
  {
    const at = board(-half, high + 0.014, 0.6, 0.31, [0x55673f, 0.95, 0, CLOTH]);
    // Each is 5.5 cm wide: its field on the sheet is a little wider than what is cut out.
    const size = 0.055 * (504 / 452);
    for (let i = 0; i < 21; i++) {
      const g = onSheet(
          new THREE.PlaneGeometry(size, size, 5, 5),
          STICKERS[(i + Math.floor(i / 7)) % 2],
        ),
        p = g.attributes.position;
      // A corner comes off its backing.
      for (let q = 0; q < p.count; q++) {
        const d = Math.max(0, p.getX(q) + p.getY(q) * (i % 2 ? 1 : -1)) / size;
        p.setZ(q, 0.004 * d * d);
      }
      g.computeVertexNormals();
      printed.push(
        g
          .rotateZ(0.09 * Math.sin(i * 4.7))
          .translate(((i % 7) - 3) * 0.079, 0.247 - Math.floor(i / 7) * 0.089, 0.0042)
          .applyMatrix4(at),
      );
    }
    spot('stiker', -half, high + 0.165, 0.25, 0.62, 0.33);
  }

  // ---- pins: round and glossy on light linen, two of them turned to show the needle
  const gloss: THREE.BufferGeometry[] = [];
  {
    const at = board(half, high + 0.014, 0.6, 0.31, [0x8f7f66, 0.95, 0, CLOTH]),
      // 6 cm across.
      r = 0.03,
      rings = coarse ? 5 : 8,
      around = coarse ? 28 : 44;
    for (let i = 0; i < 21; i++) {
      const x = ((i % 7) - 3) * 0.079,
        y = 0.247 - Math.floor(i / 7) * 0.089,
        frame = at.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0.005)),
        part = (g: THREE.BufferGeometry, f: Finish) => kit.add(g.applyMatrix4(frame), f),
        wheel = (points: number[][]) =>
          new THREE.LatheGeometry(
            outward(points).map(([a, b]) => new THREE.Vector2(a * r, b)),
            around,
          ).rotateX(Math.PI / 2);
      if (i === 5 || i === 15) {
        part(
          wheel([
            [1, 0.002],
            [0.99, 0.0045],
            [0.93, 0.006],
            [0.86, 0.0052],
            [0.82, 0.0028],
            [0, 0.0028],
          ]),
          STEEL,
        );
        part(
          new THREE.CylinderGeometry(0.0006, 0.0004, r * 1.3, 8)
            .rotateZ(Math.PI / 2 - 0.05)
            .translate(0, 0, 0.0068),
          STEEL,
        );
        for (const s of [-1, 1])
          part(
            new THREE.BoxGeometry(0.004, 0.006, 0.0042).translate(s * r * 0.64, 0, 0.005),
            STEEL,
          );
        continue;
      }
      part(
        wheel([
          [0.97, 0],
          [1.02, 0.001],
          [1.025, 0.0024],
          [0.998, 0.0038],
        ]),
        STEEL,
      );
      // The face swells in the middle and falls steeply at the edge.
      const face = new THREE.RingGeometry(0.0001, r, around, rings),
        p = face.attributes.position,
        uv = face.attributes.uv;
      for (let q = 0; q < p.count; q++) {
        const [a, b] = [p.getX(q) / r, p.getY(q) / r],
          // More rings towards the edge.
          d = Math.hypot(a, b),
          out = Math.sin((d * Math.PI) / 2),
          k = d ? out / d : 0;
        p.setXYZ(
          q,
          a * k * r,
          b * k * r,
          0.003 + 0.0055 * Math.pow(Math.max(0, 1 - out ** 3), 0.55),
        );
        uv.setXY(q, 0.5 + a * k * 0.497, 0.5 + b * k * 0.497);
      }
      face.computeVertexNormals();
      gloss.push(onSheet(face, PINS[(i + Math.floor(i / 7)) % 2]).applyMatrix4(frame));
    }
    spot('pin', half, high + 0.165, 0.25, 0.62, 0.33);
  }
  const paper = new THREE.MeshStandardMaterial({
      map: art,
      roughness: 0.55,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    }),
    lacquer = new THREE.MeshStandardMaterial({ map: art, roughness: 0.4 });
  for (const [parts, m] of [
    [printed, paper],
    [gloss, lacquer],
  ] as const) {
    const one = add(mergeGeometries(parts)!, m);
    one.castShadow = true;
    one.receiveShadow = true;
  }
  let asked = false;
  const wake = () => {
    if (asked) return;
    asked = true;
    figure.wake();
    flask.wake((bodyHigh - bodyLow) / (Math.PI * 2 * R)).catch(() => {});
    const image = new Image();
    image.src = '/gallery/member/gifts.webp?v=1';
    image
      .decode()
      .then(() => {
        art.image = image;
        art.needsUpdate = true;
      })
      .catch(() => {});
  };

  // ---- the mannequin on its low round stand, which turns with it
  const STAND = { x: -1.78, z: 0.47, high: 0.1 },
    figure = mannequin(still),
    base = new Kit(coarse ? 40 : 72);
  pot(
    base,
    [0x8f6240, 0.5, 0, WOOD_X],
    [
      [0, 0],
      [0.375, 0],
      [0.38, 0.006],
      [0.38, STAND.high - 0.008],
      [0.372, STAND.high],
      [0, STAND.high],
    ],
    0,
    -STAND.high,
    0,
  );
  figure.group.position.set(STAND.x, STAND.high, STAND.z);
  figure.group.rotation.y = 0.32;
  const stand = new THREE.Mesh(mergeGeometries(base.parts)!, finished());
  stand.castShadow = stand.receiveShadow = true;
  figure.group.add(stand);
  group.add(figure.group);
  spot('kaos', STAND.x, STAND.high + 1.0, STAND.z, 0.86, 1.3, 0.06);
  // From a little to the side, past the easy chair.
  spots.kaos.from.set(0.3, 0.06, 1).normalize();
  spot('hadiah', 0, 1.16, 0.3, long + 0.3, 2.04, 0.03);
  const goods = new THREE.Mesh(mergeGeometries(kit.parts)!, finished());
  goods.castShadow = goods.receiveShadow = true;
  group.add(goods);

  const hits = Object.entries(spots).map(([id, { at, w, h }]) => {
    const all = id === 'hadiah',
      m = add(
        new THREE.BoxGeometry(all ? long + 1.2 : w, h, all ? deep : 0.5),
        new THREE.MeshBasicMaterial({ visible: false }),
        at.x,
        at.y,
        all ? 0.2 : 0.32,
      );
    m.name = id;
    return m;
  });

  return {
    group,
    spots,
    hits,
    figure,
    wake,
    shiny: [
      [goods.material as THREE.MeshStandardMaterial, 0.4],
      [clear, 0.9],
      [flask.m, 0.7],
      [lacquer, 0.35],
      [paper, 0.2],
    ] as [THREE.MeshStandardMaterial, number][],
  };
}
