import * as THREE from 'three';
import type * as Astronomy from 'astronomy-engine';
import { BODIES, dark, evening, heading, nextPeak, noon, SHOWERS, type Body } from './sky-guide';
import { MOONS, moonFace, SIZES } from './sky-moons';
import { bodyLook, capShape, moonLook, ROOM } from './sky-pictures';
import { meteors, warpDrive } from './sky-effects';
import { horizon } from './sky-horizon';
import { LOOKUP, strewn } from './sky-milkyway';

// The sky the projector throws on the dome: the stars of the catalogue, the 88 constellations and the Milky Way,
// the Moon and the planets where they really stand over Pangkep, and a guide who points things out. To the
// planets and their moons one can fly: there the sky is seen from where one has come to.

type Star = [number, number, number, number, number, string, string];
export type Shelf = 'body' | 'moon' | 'figure';
type Thing = {
  id: string;
  name: string;
  /** Another name it goes by, for whoever searches. */
  also: string;
  type: Shelf;
  kind: string;
  story: string;
  /** Where it stands among the stars (J2000). */
  at: THREE.Vector3;
  /** Whether it is one of the well known ones, which carry their name on the dome. */
  known: boolean;
  /** What is known besides the story: a constellation's brightest star, and who wrote it down and when it is high. */
  more?: string;
  since?: string;
};
export type SkyItem = { id: string; name: string; kind: string; up: boolean };
export type SkyState = {
  ready: boolean;
  time: number;
  speed: number;
  lines: boolean;
  names: boolean;
  grid: boolean;
  /** The shower of meteors that is falling. */
  shower: { id: string; name: string; line: string; story: string } | null;
  /** Which stop of how many, or null when nobody guides. */
  tour: { stop: number; of: number } | null;
  selected:
    | (SkyItem & {
        type: Shelf;
        story: string;
        where: string;
        more: string;
        /** How close it is brought (0 to 1), and how much of the dome it fills; null if it stays a point. */
        zoom: number | null;
        fill: number;
        /** When the light we see set out. */
        ago: string;
        /** From which side it is looked at, in degrees. */
        round: number | null;
        /** A planet and its moons, to go from one to the other. */
        family: { id: string; name: string }[];
        /** Who made the picture, or that it is drawn by us. */
        source: string;
      })
    | null;
};

const RAD = Math.PI / 180,
  LAT = -4.84 * RAD,
  EAST = 119.55,
  /** An hour of the sky in a quarter of a minute. */
  FAST = 240,
  /** Words hang flat, so they stay a little inside the round of the dome. */
  NEAR = 0.88,
  /** What one brings closer grows from 2 degrees to 72 on either side: four fifths of the dome. */
  halfOf = (zoom: number) => 2 * 36 ** zoom;
const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const equator = (ra: number, dec: number) =>
  new THREE.Vector3(
    Math.cos(dec * RAD) * Math.cos(ra * RAD),
    Math.cos(dec * RAD) * Math.sin(ra * RAD),
    Math.sin(dec * RAD),
  );
const toGalaxy = new THREE.Matrix3().set(
  ...([
    [-0.0548756, -0.8734371, -0.483835],
    [0.4941094, -0.4448296, 0.7469822],
    [-0.8676661, -0.1980764, 0.4559838],
  ].flat() as [number, number, number, number, number, number, number, number, number]),
);
/** Turns the stars to where they stand over Pangkep: x is east, y up, and north lies along -z. */
const standing = (time: number, into: THREE.Matrix3) => {
  const days = time / 86400000 + 2440587.5 - 2451545,
    lst = ((18.697374558 + 24.06570982441908 * days) * 15 + EAST) * RAD,
    [ct, st, cl, sl] = [Math.cos(lst), Math.sin(lst), Math.cos(LAT), Math.sin(LAT)];
  return into.set(-st, ct, 0, cl * ct, cl * st, sl, sl * ct, sl * st, -cl);
};

export function skyShow({
  radius: R,
  centre,
  eye,
  show,
  galaxy,
  leave,
  photo,
  coarse,
  renderer,
}: {
  radius: number;
  centre: THREE.Vector3;
  /** Where the guest lies. */
  eye: THREE.Vector3;
  show: { value: number };
  galaxy: { value: THREE.Matrix3 };
  /** How far one has left the earth, and its air, behind. */
  leave: { value: number };
  /** How far the reckoned Milky Way has come in, over the one drawn on the dome. */
  photo: { value: number };
  coarse: boolean;
  renderer: THREE.WebGLRenderer;
}) {
  const group = new THREE.Group(),
    f = (n: number) => n.toFixed(4),
    turn = { value: new THREE.Matrix3() },
    lines = { value: 0 },
    names = { value: 0 },
    grid = { value: 0 },
    chosen = { value: -1 },
    px = { value: 1 },
    now = { value: 0 },
    /** 1 on earth, 0 far away from it. */
    home = { value: 1 },
    /** How far the sky has stepped back behind a large picture. */
    calm = { value: 0 },
    /** While one races through space the stars crowd together ahead. */
    ahead = { value: new THREE.Vector3() },
    /** From the middle of the dome to the eye: pictures are laid out so that they look right from there. */
    seat = { value: new THREE.Vector3() },
    // Nothing is thrown below the horizon.
    clear = 'float clearOf(vec3 d){ return smoothstep(0., .05, d.y); }',
    dome = `uniform mat3 turn; uniform vec3 ahead; varying float vUp; ${clear}
      vec4 throwOn(vec3 v, float r){ vec3 d = turn * normalize(v + ahead); vUp = clearOf(d);
        return modelViewMatrix * vec4(d * r + vec3(${f(centre.x)}, ${f(centre.y)}, ${f(centre.z)}), 1.); }`,
    ether = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  group.visible = false;

  const things = new Map<string, Thing>(),
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    /** How the stars stand over Pangkep. `turn` is the same, tipped so that a large picture is well up. */
    stand = new THREE.Matrix3(),
    /** Where a thing stands over Pangkep, as a direction in the room. */
    toward = (thing: Thing, into = v) => into.copy(thing.at).applyMatrix3(stand),
    /** Where it is seen on the dome, from wherever the journey has come to. */
    seenAt = (thing: Thing, into = v) => {
      const globe = thing.type === 'figure' ? null : globeOf(thing.id);
      into.copy(globe ? globe.way : thing.at).applyMatrix3(turn.value);
      if (!globe || !port || globe.host !== port.id) return into;
      // Around what is chosen the angles are right for the eye, not for the middle of the dome.
      into.applyQuaternion(swing);
      const b = into.dot(seat.value);
      return into
        .multiplyScalar(Math.sqrt(Math.max(0, b * b - seat.value.lengthSq() + R * R)) - b)
        .add(seat.value)
        .normalize();
    },
    /** From the middle of the dome to the eye, for what is chosen and all around it. */
    swing = new THREE.Quaternion(),
    /** The same spot on the dome, as a direction from the eye. */
    sight = (d: THREE.Vector3) => d.multiplyScalar(R).sub(seat.value).normalize();

  // ---- points of light: one material for the stars, and the planets
  const points = (
    at: number[],
    tint: number[],
    mag: number[],
    /** The constellation a star draws, or -1. */
    whose = mag.map(() => -1),
    fade = { value: 1 },
  ) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    g.setAttribute('mag', new THREE.Float32BufferAttribute(mag, 1));
    g.setAttribute('whose', new THREE.Float32BufferAttribute(whose, 1));
    const all = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        ...ether,
        uniforms: { turn, ahead, calm, px, show, now, chosen, fade },
        // A projector draws bright stars larger; the faint ones only fade. The stars of a constellation
        // stand out from those between them, so that one finds the figure without its lines.
        vertexShader:
          dome +
          ` attribute vec3 tint; attribute float mag, whose; uniform float px, now, chosen, calm; varying vec3 vTint; varying float vSharp;
          void main(){ gl_Position = projectionMatrix * throwOn(position, ${f(R - 0.05)});
            float light = pow(10., -.4 * (mag - 2.)), seen = smoothstep(.0085, .024, light);
            float own = step(-.5, whose), me = own * step(abs(whose - chosen), .5);
            float size = (clamp(2. + 2.9 * pow(light, .42), 2., mix(22., 9., calm)) + own * 2.1 + me * 1.6) * (1. - .48 * calm);
            gl_PointSize = size * px;
            // Low stars twinkle through more air.
            float shake = 1. - .3 * (1. - smoothstep(.1, .9, (turn * position).y)) * (.5 + .5 * sin(now * (3. + fract(position.x * 91.) * 4.) + position.z * 300.));
            vTint = tint * seen * clamp(.3 + .95 * pow(light, .4), 0., 1.8) * mix(.62, 1.35 + .7 * me, own) * shake * (1. - .3 * calm);
            vSharp = mix(5., 4., own);
            if (mag > 20. || seen < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
        fragmentShader: `uniform float show, fade; varying vec3 vTint; varying float vUp, vSharp; void main(){ float r = length(gl_PointCoord * 2. - 1.);
          float a = exp(-r * r * vSharp) * (1. - smoothstep(.7, 1., r)); gl_FragColor = vec4(vTint, a * show * vUp * fade); }`,
      }),
    );
    all.frustumCulled = false;
    group.add(all);
    return all;
  };
  const c = new THREE.Color(),
    w2 = new THREE.Color(),
    wanderers = points(
      BODIES.flatMap(() => [0, 0, -1]),
      BODIES.flatMap((b) => c.setHex(b.tint).toArray()),
      BODIES.map(() => 99),
      BODIES.map(() => 999),
      home,
    );

  // ---- words on the dome
  const words: {
    thing?: Thing;
    sprite: THREE.Sprite;
    size: THREE.Vector3;
    /** A fixed place in the room, or one among the stars. */
    at?: THREE.Vector3;
    among?: THREE.Vector3;
    drop: number;
  }[] = [];
  const word = (text: string, tall: number, colour: string, wide = 0) => {
    const canvas = document.createElement('canvas'),
      x = canvas.getContext('2d')!,
      font = `600 44px ${getComputedStyle(document.body).fontFamily}`;
    x.font = font;
    x.letterSpacing = wide + 'px';
    canvas.width = Math.ceil(x.measureText(text).width) + 24;
    canvas.height = 64;
    x.font = font;
    x.letterSpacing = wide + 'px';
    x.textBaseline = 'middle';
    x.fillStyle = colour;
    x.fillText(text, 12, 34);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        transparent: true,
        depthWrite: false,
        fog: false,
        opacity: 0,
      }),
    );
    sprite.scale.set((tall * canvas.width) / canvas.height, tall, 1).multiplyScalar(NEAR);
    sprite.renderOrder = 4;
    sprite.visible = false;
    group.add(sprite);
    return { sprite, size: sprite.scale.clone() };
  };
  /** Words still to be written: a few with every picture, so that nothing stutters. */
  const unwritten: (() => void)[] = [];
  const nameAll = () => {
    for (const [text, az] of [
      ['Utara', 0],
      ['Timur', 90],
      ['Selatan', 180],
      ['Barat', 270],
    ] as const)
      unwritten.push(() => {
        const up = 3 * RAD;
        words.push({
          ...word(text, 0.2, '#ffb27a', 3),
          at: new THREE.Vector3(
            Math.sin(az * RAD) * Math.cos(up),
            Math.sin(up),
            -Math.cos(az * RAD) * Math.cos(up),
          ),
          drop: 0,
        });
      });
    for (const thing of things.values())
      if (thing.known)
        unwritten.push(() =>
          words.push({
            thing,
            ...(thing.type === 'body'
              ? word(thing.name, 0.19, '#ffe2ae')
              : thing.type === 'moon'
                ? word(thing.name, 0.15, '#cfe0ff')
                : word(thing.name.toUpperCase(), 0.13, '#93b8ff', 9)),
            drop: thing.type === 'figure' ? 0 : 0.14,
          }),
        );
    for (const [text, colour, slant] of [
      ['Jalur Matahari', '#ffcf7a', 23.44],
      ['Khatulistiwa langit', '#7fd8d0', 0],
    ] as const)
      for (let i = 0; i < 6; i++)
        unwritten.push(() =>
          words.push({ ...word(text, 0.12, colour), among: circle(i * 60 + 10, slant), drop: 0.1 }),
        );
  };

  // ---- pictures thrown on the round of the dome: the Moon, the Sun, the planets and their moons
  const loader = new THREE.TextureLoader(),
    shape = capShape();
  const picture = (
    id: string,
    look: { uniforms: Record<string, THREE.IUniform>; fragment: string },
  ) => {
    const u = {
        axis: { value: new THREE.Vector3(0, 1, 0) },
        ex: { value: new THREE.Vector3(1, 0, 0) },
        ey: { value: new THREE.Vector3(0, 0, 1) },
        half_: { value: 0.1 },
        glow: { value: 0 },
        seat,
        ...look.uniforms,
      } as Record<string, THREE.IUniform>,
      mesh = new THREE.Mesh(
        shape,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: u,
          // A cone from the eye, not from the middle: only so does a globe look round from every place.
          vertexShader: `uniform vec3 axis, ex, ey, seat; uniform float half_; varying vec2 vAt; varying vec3 vDir;
            void main(){ vec2 p = position.xy; float r = length(p), a = r * half_; vAt = p;
              vec3 ray = cos(a) * axis + (r > 1e-4 ? sin(a) / r : half_) * (p.x * ex + p.y * ey);
              float b = dot(seat, ray); vDir = seat + ray * (sqrt(max(0., b * b - dot(seat, seat) + ${f((R - 0.07) ** 2)})) - b);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(vDir + vec3(${f(centre.x)}, ${f(centre.y)}, ${f(centre.z)}), 1.); }`,
          fragmentShader: `uniform vec3 axis, ex, ey; uniform float glow, half_; varying vec2 vAt; varying vec3 vDir; ${clear}
            ${look.fragment}
            void main(){ vec4 c = paint(vAt); c.a *= glow * clearOf(normalize(vDir)); if (c.a < .003) discard; gl_FragColor = c;
              #include <colorspace_fragment>
            }`,
        }),
      );
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.visible = false;
    group.add(mesh);
    return {
      id,
      mesh,
      u,
      room: ROOM[id] ?? 1.02,
      /** Half as wide as it looks (degrees), how far it has come up, and where it is seen among the stars. */
      half: 0.06,
      lit: 0,
      way: new THREE.Vector3(0, 0, -1),
      away: 1,
      /** Where it stands by its planet, and how big it is, counted in halves of the planet's width. */
      by: new THREE.Vector3(),
      size: 1,
      pole: new THREE.Vector3(0, 0, 1),
      sun: new THREE.Vector3(0, 1, 0),
      asked: false,
      fine: false,
    };
  };
  const planets = BODIES.map((b) => ({
      ...picture(b.id, bodyLook(b.id)),
      host: b.id as string,
      map: b.map,
      sharp: b.fine,
    })),
    moons = MOONS.map((m) => ({
      ...picture(m.id, moonLook(m.id, m.tint, m.shape)),
      host: m.host as string,
      size: m.size / SIZES[m.host],
      own: m,
      baked: null as THREE.WebGLRenderTarget | null,
    })),
    globes = [...planets, ...moons];
  type Globe = (typeof globes)[number];
  const byId = new Map<string, Globe>(globes.map((g) => [g.id, g])),
    globeOf = (id: string) => byId.get(id)!,
    /** The glow of the Milky Way was measured (a survey of the whole sky, with its stars taken out). */
    glowMap = { value: null as THREE.Texture | null },
    shine = { value: 0 };
  const dress = (g: (typeof planets)[number], url = g.map, slot = 'map') =>
    loader.load(
      url,
      (map) => {
        map.colorSpace = THREE.SRGBColorSpace;
        map.wrapS = THREE.RepeatWrapping;
        map.anisotropy = 8;
        g.u[slot as 'glow'].value = map as never;
        (g.u as Record<string, THREE.IUniform>).dressed.value = 1;
      },
      undefined,
      () => (g.asked = false),
    );
  /** Lets go of the face of a moon that is left behind. */
  const bare = (m: (typeof moons)[number]) => {
    m.baked?.dispose();
    m.baked = m.u.map.value = null;
    m.u.dressed.value = 0;
  };
  /** From which side one asks to look, and how far one has come round. */
  let round = 0,
    turned = 0;

  // ---- the catalogue, the figures drawn between its stars, and the reckoning of the planets
  let astro: typeof Astronomy | null = null,
    asked = false,
    gone = false;
  /** A circle around the whole sky, such as the path of the Sun: how far along, and how it slants. */
  const circle = (along: number, slant: number) => {
    const [a, s] = [along * RAD, slant * RAD];
    return new THREE.Vector3(Math.cos(a), Math.sin(a) * Math.cos(s), Math.sin(a) * Math.sin(s));
  };
  const strokes = (at: number[], whose: number[], tint: string, lit: string) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('whose', new THREE.Float32BufferAttribute(whose, 1));
    const net = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        ...ether,
        uniforms: { turn, ahead, lines, show, chosen, grid, home },
        vertexShader:
          dome +
          ` attribute float whose; uniform float chosen, lines, grid, home; varying float vLit; varying vec3 vTint;
          void main(){ vLit = (${lit}); vTint = ${tint}; gl_Position = projectionMatrix * throwOn(position, ${f(R - 0.05)}); }`,
        fragmentShader: `uniform float show; varying float vUp, vLit; varying vec3 vTint; void main(){ if (vLit < .01) discard; gl_FragColor = vec4(vTint * vLit, show * vUp); }`,
      }),
    );
    net.frustumCulled = false;
    group.add(net);
  };
  const load = () => {
    if (asked) return;
    asked = true;
    loader.load(`/sky/milkyway-glow${coarse ? '-hp' : ''}.webp?v=1`, (it) => {
      if (gone) return it.dispose();
      it.wrapS = THREE.RepeatWrapping;
      it.generateMipmaps = false;
      it.minFilter = THREE.LinearFilter;
      glowMap.value = it;
    });
    void Promise.all([
      fetch('/sky/stars.json').then((r): Promise<Star[]> => {
        if (!r.ok) throw new Error('stars');
        return r.json();
      }),
      import('astronomy-engine'),
      import('./sky-history'),
      import('./sky-lines'),
    ])
      .then(([all, engine, told, { LINES }]) => {
        if (gone) return;
        astro = engine;
        const order = Object.keys(LINES),
          drawn = order.map((id) =>
            LINES[id].split(' ').flatMap((run) => {
              const stops = run.split('-').map(Number);
              return stops.slice(1).map((to, k) => [stops[k], to]);
            }),
          ),
          member = new Map<number, number>();
        drawn.forEach((pairs, k) =>
          pairs.flat().forEach((id) => !member.has(id) && member.set(id, k)),
        );
        for (const b of BODIES)
          things.set(b.id, {
            ...b,
            also: b.id,
            type: 'body',
            story: told.BODY_STORY[b.id],
            at: new THREE.Vector3(0, 0, -1),
            known: true,
          });
        for (const m of MOONS)
          things.set(m.id, {
            id: m.id,
            name: m.name,
            also: '',
            type: 'moon',
            kind: `Satelit ${things.get(m.host)!.name}`,
            story: m.story,
            // Seen from here it stands where its planet stands.
            at: things.get(m.host)!.at,
            known: true,
            more: `lebar ${Math.round(m.size * 2 * Math.cbrt((m.shape ?? [1]).reduce((n, x) => n * x, 1))).toLocaleString('id')} km`,
          });
        const at: number[] = [],
          tint: number[] = [],
          mag: number[] = [],
          whose: number[] = [],
          hip = new Map<number, [THREE.Vector3, number]>(),
          /** The brightest star of every constellation that has a name. */
          best = new Map<string, [string, number]>();
        for (const [id, ra, dec, m, hue, called, of] of all) {
          const p = equator(ra, dec);
          hip.set(id, [p, m]);
          if (/^[A-Z][a-z]/.test(called) && m < (best.get(of)?.[1] ?? 9)) best.set(of, [called, m]);
          at.push(p.x, p.y, p.z);
          // From blue over white to orange, the way hot and cool stars look.
          c.setHex(0x9fc0ff)
            .lerp(w2.setHex(0xfffaf0), THREE.MathUtils.smoothstep(hue, -0.25, 0.45))
            .lerp(w2.setHex(0xffb070), THREE.MathUtils.smoothstep(hue, 0.6, 1.75));
          tint.push(...c.toArray());
          mag.push(m);
          whose.push(member.get(id) ?? -1);
        }
        points(at, tint, mag, whose);

        const line: number[] = [],
          of: number[] = [],
          fame = drawn.map((pairs) =>
            [...new Set(pairs.flat())].reduce((sum, id) => sum + 10 ** (-0.4 * hip.get(id)![1]), 0),
          ),
          least = [...fame].sort((a, b) => b - a)[46];
        drawn.forEach((pairs, k) => {
          const middle = new THREE.Vector3();
          for (const [a, b] of pairs) {
            const [p, q] = [hip.get(a)![0], hip.get(b)![0]];
            middle.add(p).add(q);
            // The line stops just short of either star, and bends with the dome.
            const long = p.angleTo(q),
              n = Math.max(1, Math.ceil(long / 0.05)),
              gap = Math.min(0.3, 0.014 / Math.max(0.03, long)),
              spot = (t: number) =>
                p
                  .clone()
                  .lerp(q, gap + t * (1 - 2 * gap))
                  .normalize();
            for (let i = 0; i < n; i++) {
              line.push(...spot(i / n).toArray(), ...spot((i + 1) / n).toArray());
              of.push(k, k);
            }
          }
          const id = order[k],
            [name, latin, story] = told.FIGURES[id];
          things.set(id, {
            id,
            name,
            also: latin,
            type: 'figure',
            kind: `Rasi bintang, ${latin}`,
            story,
            at: middle.normalize(),
            known: fame[k] >= least,
            more: best.has(id) ? `bintang paling terang ${best.get(id)![0]}` : '',
          });
          const it = things.get(id)!,
            year = new Date().getUTCFullYear(),
            high = MONTHS.map((_, i) => heightAt(it, Date.UTC(year, i, 15, 13)));
          it.since = `${told.since(id)}. Paling tinggi pukul 21.00 di bulan ${MONTHS[high.indexOf(Math.max(...high))]}`;
        });
        strokes(
          line,
          of,
          'vec3(.36, .58, 1.)',
          '(abs(whose - chosen) < .5 ? 1.7 : lines * (chosen > -.5 ? .3 : .6)) * home',
        );
        // The path of the Sun and the equator of the sky, dashed.
        const round: number[] = [],
          which: number[] = [];
        for (const [k, slant] of [23.44, 0].entries())
          for (let i = 0; i < 360; i += 2) {
            round.push(...circle(i, slant).toArray(), ...circle(i + 1.2, slant).toArray());
            which.push(k, k);
          }
        strokes(
          round,
          which,
          'whose < .5 ? vec3(1., .72, .34) : vec3(.36, .82, .78)',
          'grid * .75 * home',
        );

        nameAll();
        reckon();
      })
      .catch(() => (asked = false));
  };
  // ---- the Milky Way on the round of the dome, and its single stars, which stay sharp
  const way = new THREE.Mesh(
    new THREE.SphereGeometry(R - 0.03, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.ShaderMaterial({
      ...ether,
      side: THREE.BackSide,
      uniforms: {
        map: glowMap,
        shine,
        galaxy,
        show,
        calm,
      },
      vertexShader:
        'varying vec3 vOut; void main(){ vOut = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform mat3 galaxy; uniform float show, shine, calm; varying vec3 vOut; ${clear} ${LOOKUP}
        void main(){ vec3 d = normalize(vOut), g = galaxy * d;
          gl_FragColor = vec4(grade(shine * way(map, g)), show * (1. - .9 * calm) * clearOf(d) * smoothstep(0., .16, d.y)); }`,
    }),
  );
  way.position.copy(centre);
  way.renderOrder = -0.5;
  group.add(way);
  /** The way ahead, as the galaxy counts. */
  const aheadG = { value: new THREE.Vector3() },
    sand = new THREE.Points(
      strewn(coarse),
      new THREE.ShaderMaterial({
        ...ether,
        uniforms: { map: glowMap, galaxy, aheadG, show, shine, calm, px },
        vertexShader: `uniform sampler2D map; uniform mat3 galaxy; uniform vec3 aheadG; uniform float shine, calm, px; attribute vec3 look; varying vec3 vTint; ${clear} ${LOOKUP}
          void main(){ vec3 g = normalize(position + aheadG), d = g * galaxy; gl_Position = projectionMatrix * modelViewMatrix * vec4(d * ${f(R - 0.05)} + vec3(${f(centre.x)}, ${f(centre.y)}, ${f(centre.z)}), 1.);
            // They thin out where the dust is, and crowd where the band is bright.
            float bright = dot(way(map, g), vec3(.33)), here_ = smoothstep(look.y * .5, look.y * .5 + .22, bright + .05);
            vTint = mix(vec3(1., .8, .62), vec3(.74, .85, 1.), look.z) * (.3 + 1. * look.x) * here_ * shine * clearOf(d) * (1. - .7 * calm); gl_PointSize = (1.25 + 1.7 * look.x) * px;
            if (here_ * shine < .02) gl_Position = vec4(2., 2., 2., 1.); }`,
        fragmentShader:
          'uniform float show; varying vec3 vTint; void main(){ float r = length(gl_PointCoord * 2. - 1.); gl_FragColor = vec4(vTint * exp(-r * r * 2.), show * (1. - smoothstep(.8, 1., r))); }',
      }),
    );
  sand.frustumCulled = false;
  group.add(sand);
  // ---- the clock and the guide
  let time = 0,
    speed = 1,
    reckoned = NaN,
    wantLines = true,
    wantNames = true,
    wantGrid = false,
    selected: Thing | null = null,
    zoom = 0.4,
    more = '',
    ago = '',
    free = true,
    journey: { from: number; to: number; at: number } | null = null,
    tour: { stops: string[]; k: number; left: number } | null = null,
    greeted = false,
    /** How fast the journey goes now (0 to 1). */
    rush = 0,
    rolled = 0,
    /** The shower that falls: which, and for how long still. */
    shower: { k: number; left: number; look: boolean } | null = null,
    lone = 5,
    due = 0;
  /** Where the Moon and the planets stand among the stars at this moment. */
  const reckon = () => {
    if (!astro) return;
    reckoned = time;
    const A = astro,
      date = new Date(time),
      here = new A.Observer(-4.8499, 119.5885, 10),
      { position, mag } = wanderers.geometry.attributes,
      sunAt = A.Equator(A.Body.Sun, date, here, false, true);
    planets.forEach((g, i) => {
      const body = A.Body[g.id as Body],
        eq = A.Equator(body, date, here, false, true),
        thing = things.get(g.id)!;
      thing.at.set(eq.vec.x, eq.vec.y, eq.vec.z).normalize();
      position.setXYZ(i, thing.at.x, thing.at.y, thing.at.z);
      // The Moon and the Sun are pictures from the start.
      const point = g.id !== 'Moon' && g.id !== 'Sun';
      mag.setX(i, point ? A.Illumination(body, date).mag : 99);
      const north = A.RotationAxis(body, date).north;
      g.pole.set(north.x, north.y, north.z);
      g.sun.set(sunAt.vec.x - eq.vec.x, sunAt.vec.y - eq.vec.y, sunAt.vec.z - eq.vec.z).normalize();
      if (selected?.type === 'body' && selected.id === g.id)
        more =
          g.id === 'Moon'
            ? `${Math.round(A.Illumination(body, date).phase_fraction * 100)}% terang`
            : `${Math.round(eq.dist * 149.598).toLocaleString('id-ID')} juta km dari Bumi`;
      if (selected && selected.type !== 'figure' && globeOf(selected.id).host === g.id) {
        const minutes = eq.dist * 8.317;
        ago = `Cahayanya berangkat ${
          minutes < 0.5
            ? `${(minutes * 60).toFixed(1).replace('.', ',')} detik`
            : minutes < 90
              ? `${Math.round(minutes)} menit`
              : `${(minutes / 60).toFixed(1).replace('.', ',')} jam`
        } lalu`;
      }
    });
    position.needsUpdate = mag.needsUpdate = true;
    // The four of Galilei stand where they really are; the others go round at their true pace.
    const four = A.JupiterMoons(date);
    for (const m of moons) {
      const planet = globeOf(m.host),
        { id, out, days, slant = 0 } = m.own;
      m.sun.copy(planet.sun);
      if (m.host === 'Jupiter') {
        const { x, y, z } = four[id.toLowerCase() as 'io'];
        m.by.set(x, y, z).multiplyScalar(A.KM_PER_AU / SIZES.Jupiter);
        m.pole.copy(planet.pole);
        continue;
      }
      const along = THREE.MathUtils.euclideanModulo(
        ((time / 86400000) * (m.host === 'Uranus' ? -1 : 1)) / days +
          ((id.charCodeAt(1) * 7) % 11) / 11,
        1,
      );
      v.set(planet.pole.y, -planet.pole.x, 0).normalize();
      m.pole.copy(planet.pole).applyAxisAngle(v, slant * RAD);
      m.by
        .copy(v)
        .applyAxisAngle(m.pole, along * Math.PI * 2)
        .multiplyScalar(out / SIZES[m.own.host]);
      // What goes round backwards still has its north above.
      if (slant > 90) m.pole.negate();
    }
  };
  const spun = new THREE.Matrix3(),
    /** How high (in degrees) a thing stands at another moment. */
    heightAt = (thing: Thing, when: number) =>
      Math.asin(w.copy(thing.at).applyMatrix3(standing(when, spun)).y) / RAD,
    height = (thing: Thing) => Math.asin(toward(thing).y) / RAD,
    /** The next moment at which it stands well over the horizon, at night if that can be. */
    nextUp = (thing: Thing) => {
      const steps = Array.from({ length: 144 }, (_, i) => time + (i + 1) * 600000),
        look = (some: number[]) => {
          const best = Math.max(...some.map((t) => heightAt(thing, t)));
          return best < 8 ? null : some.find((t) => heightAt(thing, t) > Math.min(38, best - 2))!;
        };
      return (thing.id === 'Sun' ? null : look(steps.filter(dark))) ?? look(steps);
    },
    pictured = (thing: Thing | null) => !!thing && thing.type !== 'figure';
  // ---- the journey: to a planet, from there to its moons, and home
  const trip = {
      at: 1,
      time: 1,
      /** What is flown to, and where from: counted from there, in halves of the planet's width. */
      centre: null as Globe | null,
      from: new THREE.Vector3(),
      near: false,
    },
    /** Where the guest is, counted from the planet whose sky they are in. */
    guest = new THREE.Vector3(),
    /** Which way one looks at what is chosen, among the stars. */
    stance = new THREE.Vector3(),
    /** How far from a planet one is when it still looks as small as it does from the Earth. */
    afar = (id: string) => 1 / Math.sin((id === 'Moon' || id === 'Sun' ? 0.8 : 0.06) * RAD);
  /** The planet one is at, and how close one has asked to be: that follows smoothly. */
  let port: Globe | null = null,
    near_ = 0.6;
  const stopAt = (g: Globe) => g.size / Math.sin(Math.min(72, halfOf(near_) / g.room) * RAD),
    /** The best side to see a moon from: in the light, with its planet beside it in the sky. */
    lookAt = (g: Globe, host: Globe) => {
      const to = g.by.clone().normalize().negate(),
        // Beside it or half behind it, but never out of sight.
        beside = Math.min(
          Math.asin(1 / g.by.length()) / RAD + halfOf(zoom) + 4,
          innerWidth < innerHeight ? 15 : 30,
        ),
        one = new THREE.Vector3(),
        right = new THREE.Vector3();
      let best = -9;
      for (let i = 0; i < 400; i++) {
        const y = 1 - (2 * i + 1) / 400,
          a = i * 2.399963;
        one.set(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
        right.crossVectors(one, host.pole);
        const good =
          1.4 * THREE.MathUtils.smoothstep(-one.dot(g.sun), -0.35, 0.5) +
          Math.exp(-(((one.angleTo(to) / RAD - beside) / 9) ** 2)) * 1.3 +
          (right.dot(to) > 0 ? 0.6 : 0) -
          0.6 * Math.abs(one.dot(host.pole));
        if (good > best) {
          best = good;
          stance.copy(one);
        }
      }
    },
    setOff = () => {
      const goal = pictured(selected) ? globeOf(selected!.id) : null;
      near_ = zoom;
      turned = 0;
      trip.near = true;
      if (goal) {
        const host = globeOf(goal.host);
        if (port !== host) {
          port = host;
          guest.copy(things.get(host.id)!.at).multiplyScalar(-afar(host.id));
          trip.near = false;
        }
        if (goal !== host) lookAt(goal, host);
      }
      trip.centre = goal ?? port;
      if (!trip.centre) return;
      trip.from.copy(guest).sub(trip.centre.by);
      trip.time = goal ? (trip.near ? 3 : 3.6) : 2.6;
      trip.at = 0;
    };
  const pickOut = (id: string | null) => {
    selected = (id && things.get(id)) || null;
    if (selected) shower = null;
    more = selected?.more ?? '';
    ago = selected?.since ?? '';
    free = !selected;
    round = 0;
    chosen.value =
      selected?.type === 'figure'
        ? [...things.values()].filter((t) => t.type === 'figure').indexOf(selected)
        : -1;
    if (!selected || !pictured(selected)) {
      if (port) setOff();
      if (!selected) return;
    } else {
      zoom = selected.id === 'Saturn' ? 0.84 : selected.type === 'moon' ? 0.62 : 0.68;
      // A narrow screen shows less of the dome.
      if (innerWidth < innerHeight) zoom -= 0.1;
      const there = port?.id === globeOf(selected.id).host;
      reckon();
      setOff();
      if (there) return;
    }
    if (height(selected) < 7) {
      // Under the horizon: the sky turns on until it has risen.
      const to = nextUp(selected);
      if (to) journey = { from: time, to, at: 0 };
    }
    reckon();
  };
  const step = (by: number) => {
    if (!tour) return;
    const k = tour.k + by;
    if (k >= tour.stops.length) {
      tour = null;
      return pickOut(null);
    }
    tour.k = Math.max(0, k);
    pickOut(tour.stops[tour.k]);
    tour.left = 18 + (selected?.story.length ?? 0) * 0.055;
  };
  const item = (thing: Thing): SkyItem => ({
    id: thing.id,
    name: thing.name,
    kind: thing.kind,
    up: height(thing) > 4,
  });
  /** The middle of a picture on the dome: a large one climbs, so that it does not sink in the floor. */
  const lift = (d: THREE.Vector3, half: number) => {
    const up = Math.max(
        Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)),
        half * 0.9 * RAD,
        50 * RAD * THREE.MathUtils.smoothstep(half, 0.9, 9),
      ),
      flat = Math.hypot(d.x, d.z) || 1;
    return d.set((d.x / flat) * Math.cos(up), Math.sin(up), (d.z / flat) * Math.cos(up));
  };
  const familyOf = (thing: Thing) => {
    if (thing.type === 'figure') return [];
    const host = globeOf(thing.id).host,
      own = MOONS.filter((m) => m.host === host);
    return own.length ? [things.get(host)!, ...own].map(({ id, name }) => ({ id, name })) : [];
  };
  const guide = {
    state(): SkyState {
      let chosenNow: SkyState['selected'] = null;
      if (selected) {
        const up = height(selected),
          az = Math.atan2(v.x, -v.z) / RAD;
        chosenNow = {
          ...item(selected),
          type: selected.type,
          story: selected.story,
          where: up > 0 ? `${Math.round(up)}° di atas ufuk ${heading(az)}` : 'Sedang di bawah ufuk',
          more,
          ago,
          zoom: pictured(selected) ? zoom : null,
          fill: Math.round((halfOf(zoom) / 90) * 100),
          round: pictured(selected) ? round : null,
          family: familyOf(selected),
          source: !pictured(selected)
            ? ''
            : selected.type === 'moon'
              ? `Bola 3D. Permukaannya dilukis mengikuti ciri aslinya. ${
                  globeOf(selected.id).host === 'Jupiter'
                    ? 'Letaknya sesuai malam ini.'
                    : 'Jarak dan ukurannya asli, letak di orbitnya perkiraan.'
                }`
              : selected.id === 'Moon'
                ? 'Bola 3D. Peta permukaan: NASA SVS, LROC'
                : 'Bola 3D. Peta permukaan: Solar System Scope, CC BY 4.0',
        };
      }
      return {
        ready: astro !== null,
        time,
        speed,
        lines: wantLines,
        names: wantNames,
        grid: wantGrid,
        shower: shower && SHOWERS[shower.k],
        tour: tour && tour.k >= 0 ? { stop: tour.k + 1, of: tour.stops.length } : null,
        selected: chosenNow,
      };
    },
    /** Goes to another moment; `gently` turns the sky there. */
    goTo(when: number, gently = false) {
      if (gently) journey = { from: time, to: when, at: 0 };
      else {
        journey = null;
        time = when;
        reckon();
      }
    },
    /** Lets a shower of meteors fall, on the next night it comes; or stops it. */
    shower(id: string | null) {
      const k = SHOWERS.findIndex((one) => one.id === id);
      tour = null;
      pickOut(null);
      shower = null;
      if (k < 0) return;
      const { ra, dec } = SHOWERS[k],
        night = nextPeak(SHOWERS[k], Date.now()),
        hours = Array.from({ length: 40 }, (_, i) => night + (i - 4) * 900000).filter(dark),
        high = (when: number) => w.copy(equator(ra, dec)).applyMatrix3(standing(when, spun)).y,
        to = hours.reduce((a, b) => (high(b) > high(a) ? b : a)),
        // Many nights pass at once: only the rest of the way does the sky turn.
        day = 86164090.5;
      journey = { from: to + ((((time - to) % day) + day * 1.5) % day) - day / 2, to, at: 0 };
      speed = 1;
      shower = { k, left: 80, look: true };
      due = 3;
    },
    spin(on: boolean) {
      speed = on ? FAST : 1;
      if (on) tour = null;
    },
    draw(what: 'lines' | 'names' | 'grid', on: boolean) {
      if (what === 'lines') wantLines = on;
      else if (what === 'names') wantNames = on;
      else wantGrid = on;
    },
    select(id: string | null) {
      tour = null;
      pickOut(id);
    },
    /** Brings what is chosen closer: 0 is small, 1 fills four fifths of the dome. */
    zoom(to: number) {
      if (!pictured(selected)) return;
      zoom = THREE.MathUtils.clamp(to, 0, 1);
      free = false;
      // Whoever looks closely is not hurried on.
      if (tour) tour.left = Math.max(tour.left, 12);
    },
    /** Goes round it, from -180 to 180 degrees. */
    turnTo(to: number) {
      round = THREE.MathUtils.clamp(to, -180, 180);
      if (tour) tour.left = Math.max(tour.left, 12);
    },
    /** Steps back from the planet until its moons are all around it. */
    moonsOf(id: string) {
      if (selected?.id !== id) guide.select(id);
      const [far, next = far] = moons
          .filter((m) => m.host === id && m.id !== 'Iapetus')
          .map((m) => m.by.length())
          .sort((a, b) => b - a),
        half =
          (Math.asin(
            Math.min(
              1,
              Math.tan((innerWidth < innerHeight ? 10 : 21) * RAD) / Math.sqrt(far * next),
            ),
          ) /
            RAD) *
          globeOf(id).room;
      guide.zoom(Math.log(half / 2) / Math.log(36));
    },
    zoomBy(by: number) {
      guide.zoom(zoom + by);
    },
    /** How wide the picture is now, in degrees to either side. */
    spread: () =>
      selected && pictured(selected) ? globeOf(selected.id).half * globeOf(selected.id).room : 0,
    /** How fast the journey goes, from 0 to 1. */
    rush: () => rush,
    /** Everything on one shelf of the catalogue, what stands over Pangkep first. */
    shelf: (type: Shelf) =>
      [...things.values()]
        .filter((t) => t.type === type)
        .map(item)
        .sort((a, b) => +b.up - +a.up || (type !== 'figure' ? 0 : a.name.localeCompare(b.name))),
    find(text: string) {
      const q = text.trim().toLowerCase();
      if (!q) return [];
      const rank = (t: Thing) =>
        Math.min(
          ...[t.name, t.also].map((s) => {
            const i = s.toLowerCase().indexOf(q);
            return i < 0 ? 99 : i ? 1 : 0;
          }),
        );
      return [...things.values()]
        .map((t) => [rank(t), t] as const)
        .filter(([r]) => r < 9)
        .sort((a, b) => a[0] - b[0])
        .slice(0, 14)
        .map(([, t]) => item(t));
    },
    /** Starts the guided show, or stops it. */
    guideMe(on: boolean) {
      if (!on) {
        tour = null;
        return;
      }
      speed = 1;
      journey = null;
      // Another tour every night: the Moon if it is up, two planets and one moon in turn, and five
      // constellations of those that stand high now, the well known ones and the others by turns.
      const night = Math.floor(noon(time) / 86400000),
        high = [...things.values()].filter(
          (t) => t.type !== 'moon' && t.id !== 'Sun' && height(t) > 20,
        ),
        some = (all: Thing[], many: number) =>
          Array.from(
            { length: Math.min(many, all.length) },
            (_, i) => all[(((night * many + i) % all.length) + all.length) % all.length].id,
          ),
        bodies = high.filter((t) => t.type === 'body' && t.id !== 'Moon'),
        around = moons.filter((m) => bodies.some((b) => b.id === m.host)),
        drawn = high.filter((t) => t.type === 'figure'),
        stops = [
          ...new Set([
            ...high.filter((t) => t.id === 'Moon').map((t) => t.id),
            ...some(bodies, 2),
            ...some(
              drawn.filter((t) => t.known),
              3,
            ),
            ...some(
              drawn.filter((t) => !t.known),
              2,
            ),
          ]),
        ],
        moon = around.length
          ? around[((night % around.length) + around.length) % around.length]
          : null;
      // One round over the dome, from the north by way of the east.
      const round = (id: string) => {
        toward(things.get(id)!);
        return Math.atan2(v.x, -v.z) + (v.x < 0 ? Math.PI * 2 : 0);
      };
      stops.sort((a, b) => round(a) - round(b));
      // The moon comes right after its planet.
      if (moon) {
        const k = stops.indexOf(moon.host);
        if (k < 0) stops.push(moon.host, moon.id);
        else stops.splice(k + 1, 0, moon.id);
      }
      tour = { stops, k: -1, left: 0 };
      if (stops.length) step(1);
      else tour = null;
    },
    step,
    /** Whoever drags looks where they like. */
    letGo() {
      free = true;
      if (shower) shower.look = false;
    },
    /** The thing nearest to a direction from the middle of the dome. */
    pick(way: THREE.Vector3) {
      // Pressing the picture itself brings it closer.
      const wide = guide.spread();
      if (selected && wide > 3 && sight(seenAt(selected)).angleTo(sight(w.copy(way))) / RAD < wide)
        return guide.zoomBy(0.16);
      let best: Thing | null = null,
        near = 1;
      for (const thing of things.values()) {
        const globe = thing.type === 'figure' ? null : globeOf(thing.id),
          here = !!globe && !!port && globe.host === port.id;
        // From a planet one can press what belongs to it; from the Earth everything but the moons.
        if (!here && (home.value < 0.4 || thing.type === 'moon')) continue;
        seenAt(thing);
        if (v.y < 0.01) continue;
        const reach = globe ? Math.max(here ? 2.5 : 4, here ? globe.half : 0) : 9,
          far = v.angleTo(way) / RAD / reach + (thing.type === 'figure' ? 0.35 : 0);
        if (far < near) {
          near = far;
          best = thing;
        }
      }
      if (best) {
        tour = null;
        pickOut(best.id);
      }
    },
    /** Which way from the eye the guest should be looking, or nothing if they look around freely. */
    aim() {
      if (show.value < 0.5) return null;
      if (shower?.look) {
        // A little beside the place they come from: there the trails are long.
        const { ra, dec } = SHOWERS[shower.k];
        return lift(w.copy(equator(ra, dec)).applyMatrix3(turn.value), 9)
          .multiplyScalar(R)
          .sub(seat.value);
      }
      return free || !selected ? null : seenAt(selected, w).multiplyScalar(R).sub(seat.value);
    },
  };

  const flight = {
      rush: { value: 0 },
      gone: { value: 0 },
      heading: { value: new THREE.Matrix3() },
    },
    drive = warpDrive({ radius: R, centre, coarse, show, ...flight }),
    falling = meteors({ radius: R, centre, coarse, show, home });
  group.add(drive.group, falling.mesh, horizon({ radius: R, centre, show, home }));
  /** Moves the guest through space towards what is chosen, or home to the earth. */
  const travel = (dt: number, still: boolean) => {
    const goal = pictured(selected) ? globeOf(selected!.id) : null,
      half = guide.spread(),
      old = trip.at;
    trip.at = still ? 1 : Math.min(1, trip.at + dt / trip.time);
    const // The last of the way takes longest, so that one glides in.
      s = THREE.MathUtils.smoothstep(1 - (1 - trip.at) ** 1.4, 0, 1),
      pace =
        trip.at < 1 && dt
          ? ((trip.at - old) * trip.time * 6 * trip.at * (1 - trip.at)) / dt / 1.5
          : 0;
    near_ += (zoom - near_) * (still ? 1 : 1 - Math.exp(-dt * 5));
    turned += (round - turned) * (still ? 1 : 1 - Math.exp(-dt * 5));
    if (port && trip.centre) {
      const { centre } = trip,
        at = things.get(port.id)!.at;
      // To where one wants to look from: near what is chosen, or back to where the Earth is.
      if (goal === port) stance.copy(at);
      if (goal)
        ray
          .copy(stance)
          .applyAxisAngle(port.pole, turned * RAD)
          .multiplyScalar(-stopAt(goal));
      else ray.copy(at).multiplyScalar(-afar(port.id));
      const [a, b] = [trip.from.length(), ray.length()];
      dash.copy(trip.from).normalize();
      // Round it on the way, and evenly to the eye: twice as near takes as long everywhere.
      rolls.setFromUnitVectors(dash, ray.normalize());
      aside.identity().slerp(rolls, THREE.MathUtils.smoothstep(s, 0.05, 0.9));
      guest
        .copy(dash.applyQuaternion(aside))
        .multiplyScalar(a ** (1 - s) * b ** s)
        .add(centre.by);
      if (centre !== port && guest.length() < 1.25) guest.setLength(1.25);
      if (!goal && trip.at === 1) port = null;
    }
    calm.value +=
      (THREE.MathUtils.smoothstep(half, 5, 17) - calm.value) * (still ? 1 : 1 - Math.exp(-dt * 4));
    const most = port ? afar(port.id) : 1,
      near = port
        ? 1 - THREE.MathUtils.smoothstep(Math.log(guest.length() / most), -2.1, -0.36)
        : 0;
    home.value = 1 - near;
    leave.value = near;
    for (const p of globes) {
      if (!port || p.host !== port.id) continue;
      p.way.copy(p.by).sub(guest);
      p.away = p.way.length();
      p.way.divideScalar(p.away);
    }
    // Large pictures climb, and the whole sky with them: so everything still streams out from there.
    upright.identity();
    const lifted = Math.max(half, goal ? 9 * THREE.MathUtils.smoothstep(s, 0.02, 0.3) : 0);
    if (lifted > 1 && goal && port) {
      const from = v.copy(goal.way).applyMatrix3(stand);
      upright.setFromUnitVectors(from, lift(w.copy(from), lifted));
      // Out there the poles of the planet are up and down, and its moons lie to the left and the right.
      const top = dash.copy(port.pole).applyMatrix3(stand).applyQuaternion(upright),
        up = ray.set(0, 1, 0),
        // As it looks from the seat, not from the middle of the dome.
        to = sight(face.copy(w));
      top.applyQuaternion(aside.setFromUnitVectors(w, to));
      top.addScaledVector(to, -top.dot(to));
      up.addScaledVector(to, -up.dot(to));
      if (up.lengthSq() < 0.01) up.set(0, 0, -1).addScaledVector(to, to.z);
      if (top.lengthSq() > 0.02)
        upright.premultiply(
          rolls.setFromAxisAngle(
            w,
            Math.atan2(v.crossVectors(top, up).dot(to), top.dot(up)) *
              THREE.MathUtils.smoothstep(near, 0, 0.9),
          ),
        );
    }
    tip.slerp(upright, still ? 1 : 1 - Math.exp(-dt * 3.4));
    turn.value
      .copy(stand)
      .premultiply(tipped.setFromMatrix4(whole.makeRotationFromQuaternion(tip)));
    const main = goal ?? port;
    if (main) {
      face.copy(main.way).applyMatrix3(turn.value);
      swing.setFromUnitVectors(face, sight(w.copy(face)));
    }
    if (!still || dt) {
      const ease = still ? 1 : 1 - Math.exp(-dt * 2.4);
      shine.value += ((glowMap.value ? 1 : 0) - shine.value) * ease;
      photo.value = shine.value;
    }
    const strong =
      (goal ? (trip.near ? 0.26 : 0.46) : 0.2) *
      (1 - THREE.MathUtils.smoothstep(trip.at, 0.5, 0.74));
    rush +=
      (THREE.MathUtils.smoothstep(pace, 0.12, 0.95) * strong - rush) * (1 - Math.exp(-dt * 9));
    flight.rush.value = rush;
    rolled = (rolled + dt * rush * 0.34) % 1;
    flight.gone.value = rolled;
    drive.group.visible = rush > 0.015;
    if (trip.at < 1 && trip.centre) {
      // Everything streams out of the very spot where the goal stands.
      ahead.value.copy(trip.centre.way);
      // That is the third axis of the dust.
      dash.copy(ahead.value).applyMatrix3(turn.value).normalize();
      const side = v.set(dash.y, dash.z, dash.x).cross(dash).normalize(),
        other = w.crossVectors(dash, side);
      flight.heading.value.set(
        ...([side.x, other.x, dash.x, side.y, other.y, dash.y, side.z, other.z, dash.z] as const),
      );
    }
    ahead.value.setLength(Math.max(1e-6, 0.55 * THREE.MathUtils.smoothstep(rush, 0.2, 0.7)));
    aheadG.value.copy(ahead.value).applyMatrix3(toGalaxy);
  };
  const d = new THREE.Vector3(),
    aside = new THREE.Quaternion(),
    tip = new THREE.Quaternion(),
    upright = new THREE.Quaternion(),
    tipped = new THREE.Matrix3(),
    whole = new THREE.Matrix4(),
    dash = new THREE.Vector3(),
    rolls = new THREE.Quaternion(),
    ray = new THREE.Vector3(),
    pole = new THREE.Vector3(),
    face = new THREE.Vector3();
  return {
    group,
    load,
    guide,
    run(dt: number, on: boolean, still: boolean, ratio: number) {
      px.value = ratio;
      seat.value.copy(eye).sub(centre);
      group.visible = show.value > 0.002;
      if (!on && !group.visible) {
        time = 0;
        tour = null;
        greeted = false;
        tip.identity();
        rush = calm.value = 0;
        trip.at = 1;
        port = trip.centre = null;
        shower = null;
        falling.clear();
        for (const p of globes) p.lit = 0;
        moons.forEach(bare);
        if (selected) pickOut(null);
        return;
      }
      if (!time) {
        time = evening(Date.now());
        speed = 1;
        journey = null;
        turn.value.copy(standing(time, stand));
        reckon();
      }
      if (journey) {
        journey.at = still ? 1 : Math.min(1, journey.at + dt / 2.2);
        const t = THREE.MathUtils.smootherstep(journey.at, 0, 1);
        time = journey.from + (journey.to - journey.from) * t;
        if (journey.at === 1) journey = null;
      } else time += dt * 1000 * speed;
      standing(time, stand);
      travel(dt, still);
      galaxy.value.copy(turn.value).transpose().premultiply(toGalaxy);
      if (!still) now.value += dt;
      if (Math.abs(time - reckoned) > 90000) reckon();
      if (astro && show.value > 0.3) for (let i = 0; i < 5; i++) unwritten.shift()?.();
      // Once the stars are out, the tour begins by itself.
      if (astro && !greeted && on && show.value > 0.98) {
        greeted = true;
        if (!selected) guide.guideMe(true);
      }
      if (tour && !journey && on && (tour.left -= dt) < 0) step(1);

      // Now and then one meteor; in a shower one after the other, more and more and then fewer.
      falling.run(dt);
      if (on && show.value > 0.9 && home.value > 0.9 && !journey) {
        if (shower) {
          const { ra, dec, many, swift } = SHOWERS[shower.k];
          due -= dt;
          shower.left -= dt;
          if (due < 0) {
            const full = Math.sin(
              Math.PI * THREE.MathUtils.clamp(1 - shower.left / 80, 0.12, 0.94),
            );
            falling.fall(w.copy(equator(ra, dec)).applyMatrix3(turn.value), swift);
            if (Math.random() < 0.18 * many) falling.fall(w, swift);
            due = (0.15 + Math.random() * 0.9) / (many * full);
          }
          if (shower.left < 0) shower = null;
        } else if (!still && (lone -= dt) < 0) {
          falling.fall(null, 1);
          lone = 8 + Math.random() * 14;
        }
      }

      const ease = still ? 1 : 1 - Math.exp(-dt * 3);
      lines.value += ((wantLines ? 1 : 0) - lines.value) * ease;
      names.value += ((wantNames ? 1 : 0) - names.value) * ease;
      grid.value += ((wantGrid ? 1 : 0) - grid.value) * ease;
      const open = (at: THREE.Vector3) => THREE.MathUtils.smoothstep(at.y, 0.015, 0.08);

      // The pictures: each as large as it looks from where one is, on the dome around the place it stands at.
      let hide = 0,
        baking = false;
      const reach_ = port ? THREE.MathUtils.smoothstep(port.half, 0.25, 1.2) : 0;
      for (const p of globes) {
        const thing = things.get(p.id);
        if (!thing) continue;
        const mine = selected === thing,
          always = p.id === 'Moon' || p.id === 'Sun',
          here = !!port && p.host === port.id,
          planet = 'map' in p ? p : null,
          moon = 'own' in p ? p : null,
          u = p.u as Record<string, THREE.IUniform>;
        if (here) {
          p.half = Math.asin(Math.min(0.999, p.size / p.away)) / RAD;
          // From afar they are points of light.
          if (moon) p.half = Math.max(p.half, 0.14);
          p.lit += ((moon && !mine ? reach_ : 1) - p.lit) * (still ? 1 : 1 - Math.exp(-dt * 5));
        } else {
          p.way.copy(thing.at);
          if (always) {
            p.half = 0.8;
            p.lit = home.value;
          } else {
            p.half *= Math.exp(-dt * 2.2);
            p.lit *= still ? 0 : Math.exp(-dt * 3);
            if (moon && p.lit < 0.01) bare(moon);
          }
        }
        if (planet) {
          if ((here || (always && on)) && !p.asked) {
            p.asked = true;
            dress(planet);
            if (p.id === 'Saturn') dress(planet, '/sky/planets/2k_saturn_ring_alpha.png', 'ring');
          }
          // Greater detail only for what one travels to, and only where the screen can show it.
          if (mine && u.dressed.value && !p.fine) {
            p.fine = true;
            const url = coarse ? (p.id === 'Moon' ? '/sky/moon-lroc-4k.jpg' : null) : planet.sharp;
            if (url) dress(planet, url);
            if (url && p.id === 'Saturn') dress(planet, '/sky/planets/4k_saturn_ring.webp', 'ring');
          }
        } else if (moon && here && !moon.baked && !baking && (mine || p.half > 0.9)) {
          baking = true;
          moon.baked = moonFace(renderer, p.id, coarse);
          u.map.value = moon.baked.texture;
          u.dressed.value = 1;
        }
        seenAt(thing, d);
        p.mesh.visible =
          (!!moon || !!u.dressed.value) && p.lit > 0.01 && p.half > 0.03 && (mine || open(d) > 0);
        if (!p.mesh.visible) continue;
        if (mine) hide = p.half * RAD;
        // What is nearer hides what is farther.
        p.mesh.renderOrder = here ? 3.9 - Math.min(0.8, Math.log(1 + p.away) * 0.08) : 3;
        u.half_.value = Math.min(100, p.half * p.room) * RAD;
        u.glow.value = show.value * p.lit * THREE.MathUtils.smoothstep(p.half, 0.03, 0.2);
        face.copy(d);
        sight(d);
        // From where one sits, the dome's middle being elsewhere, it still shows the same side.
        if (here) aside.copy(swing);
        else aside.setFromUnitVectors(face, d);
        u.axis.value.copy(d);
        pole.copy(p.pole).applyMatrix3(turn.value).applyQuaternion(aside).normalize();
        u.ey.value.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
        u.ex.value.crossVectors(d, u.ey.value).normalize();
        u.pole.value.copy(pole);
        // The moons always turn the same side to their planet, and our Moon to us; the others slowly turn.
        if (moon) face.copy(p.by).negate().applyMatrix3(turn.value).applyQuaternion(aside);
        else if (p.id === 'Moon')
          face.copy(thing.at).negate().applyMatrix3(turn.value).applyQuaternion(aside);
        else face.set(pole.y, pole.z, pole.x);
        face.addScaledVector(pole, -face.dot(pole)).normalize();
        if (!moon && p.id !== 'Moon') face.applyAxisAngle(pole, now.value * 0.03);
        u.face.value.copy(face);
        u.side.value.crossVectors(face, pole);
        u.sun.value.copy(p.sun).applyMatrix3(turn.value).applyQuaternion(aside);
      }

      const hung: THREE.Sprite[] = [];
      for (const { thing, sprite, size, at, among, drop } of words) {
        const spot = thing
            ? seenAt(thing)
            : at
              ? v.copy(at)
              : v.copy(among!).applyMatrix3(turn.value),
          globe = thing && thing.type !== 'figure' ? globeOf(thing.id) : null,
          here = !!globe && !!port && globe.host === port.id,
          mine = !!thing && thing === selected,
          covered =
            hide > 0.05 &&
            selected &&
            sight(w.copy(spot)).angleTo(sight(seenAt(selected, face))) < hide;
        const seen =
          show.value *
          (at
            ? 0.8 * home.value
            : among
              ? grid.value * 0.9 * home.value
              : mine
                ? +!pictured(thing!)
                : names.value *
                  (globe
                    ? here
                      ? Math.max(home.value * +(thing!.type === 'body'), reach_ * 0.95)
                      : thing!.type === 'body'
                        ? home.value
                        : 0
                    : home.value) *
                  (selected && !here ? 0.4 : 1) *
                  (globe ? 0.92 : 0.62)) *
          (covered ? 0 : at ? 1 : open(spot));
        sprite.visible = seen > 0.01;
        if (!sprite.visible) continue;
        sprite.material.opacity = seen;
        sprite.position
          .copy(spot)
          .multiplyScalar(R * NEAR)
          .add(centre);
        // The same size to the eye wherever it hangs.
        const wide = sprite.position.distanceTo(eye) / R;
        sprite.scale.copy(size).multiplyScalar(wide);
        if (!here) {
          sprite.position.y -= drop * wide;
          continue;
        }
        // Below the globe; and where names would lie on each other, the later one goes lower.
        const to = sight(v.copy(spot)),
          along = w.set(-to.z, 0, to.x).normalize(),
          up = dash.crossVectors(along, to);
        sprite.position.addScaledVector(
          up,
          -(drop + R * Math.tan(Math.min(40, globe!.half) * RAD)) * wide,
        );
        for (let i = 0; i < 8; i++) {
          if (
            !hung.some((one) => {
              const by = ray.copy(one.position).sub(sprite.position);
              return (
                Math.abs(by.dot(along)) < (one.scale.x + sprite.scale.x) * 0.46 &&
                Math.abs(by.dot(up)) < sprite.scale.y * 0.62
              );
            })
          )
            break;
          sprite.position.addScaledVector(up, -sprite.scale.y * 0.35);
        }
        hung.push(sprite);
      }
    },
    dispose: () => {
      gone = true;
      moons.forEach(bare);
      glowMap.value?.dispose();
      sand.geometry.dispose();
    },
  };
}
export type SkyGuide = ReturnType<typeof skyShow>['guide'];
