import * as THREE from 'three';
import type { Body } from './sky-guide';

// The large moons of the planets: how big they are, how they go round, and what they look like. Their faces
// are worked out once by the graphics card from what is known of them (colours, the great craters, cracks and
// stripes where they really lie), not taken from photographs.

export type Moon = {
  id: string;
  name: string;
  host: Body;
  /** Half its width in kilometres, how far out it goes (km), and how many days one round takes. */
  size: number;
  out: number;
  days: number;
  /** How its path slants against the equator of the planet, in degrees. */
  slant?: number;
  tint: number;
  /** For the small ones, which are no globes: towards the planet, along the poles, along the way. */
  shape?: [number, number, number];
  story: string;
};
/** Half the width of the planets, in kilometres. */
export const SIZES: Record<Body, number> = {
  Sun: 695700,
  Moon: 1737.4,
  Mercury: 2439.7,
  Venus: 6051.8,
  Mars: 3396.2,
  Jupiter: 71492,
  Saturn: 60268,
  Uranus: 25559,
  Neptune: 24764,
};

export const MOONS: Moon[] = [
  {
    id: 'Phobos',
    name: 'Phobos',
    host: 'Mars',
    size: 13,
    out: 9376,
    days: 0.31891,
    tint: 0x9a8b7c,
    shape: [1, 0.7, 0.88],
    story:
      'Ditemukan Asaph Hall pada Agustus 1877. Namanya berarti "takut", salah satu anak dewa perang. Lebarnya hanya sekitar 22 km dan ia mengelilingi Mars tiga kali sehari. Phobos perlahan jatuh mendekati Mars, dan puluhan juta tahun lagi bisa hancur menjadi cincin.',
  },
  {
    id: 'Deimos',
    name: 'Deimos',
    host: 'Mars',
    size: 7.8,
    out: 23463,
    days: 1.26244,
    tint: 0xa89a88,
    shape: [1, 0.65, 0.77],
    story:
      'Ditemukan Asaph Hall enam hari sebelum Phobos, pada 1877. Namanya berarti "gentar". Lebarnya sekitar 12 km dan permukaannya halus karena tertutup debu tebal. Gravitasinya begitu lemah sehingga orang bisa melompat lepas darinya.',
  },
  {
    id: 'Io',
    name: 'Io',
    host: 'Jupiter',
    size: 1821.6,
    out: 421800,
    days: 1.769138,
    tint: 0xf0dc8a,
    story:
      'Tempat dengan gunung api paling aktif di Tata Surya, lebih dari 400 buah. Perutnya terus diremas gravitasi Jupiter sampai meleleh. Letusannya pertama kali terlihat oleh Linda Morabito pada foto Voyager 1, Maret 1979. Warna kuningnya berasal dari belerang.',
  },
  {
    id: 'Europa',
    name: 'Europa',
    host: 'Jupiter',
    size: 1560.8,
    out: 671100,
    days: 3.551181,
    tint: 0xe6dccb,
    story:
      'Kulitnya es yang retak-retak, dan di bawahnya diduga ada laut asin yang airnya lebih banyak daripada semua laut di Bumi. Itu sebabnya Europa menjadi salah satu tempat utama untuk mencari kehidupan. Pesawat Europa Clipper berangkat pada Oktober 2024 dan dijadwalkan tiba pada 2030.',
  },
  {
    id: 'Ganymede',
    name: 'Ganymede',
    host: 'Jupiter',
    size: 2634.1,
    out: 1070400,
    days: 7.154553,
    tint: 0xb9ab9b,
    story:
      'Satelit terbesar di Tata Surya, lebih besar daripada planet Merkurius, dan satu-satunya yang punya medan magnet sendiri. Galileo menemukannya pada Januari 1610. Namanya diambil dari penuang minuman para dewa, tokoh yang juga menjadi rasi Penuang Air.',
  },
  {
    id: 'Callisto',
    name: 'Callisto',
    host: 'Jupiter',
    size: 2410.3,
    out: 1882700,
    days: 16.689018,
    tint: 0x8d8073,
    story:
      'Salah satu permukaan tertua dan paling penuh kawah di Tata Surya, hampir tidak berubah selama empat miliar tahun. Lingkaran raksasa Valhalla adalah bekas tabrakan selebar ribuan kilometer. Dalam kisah Yunani, Callisto diubah menjadi rasi Beruang Besar.',
  },
  {
    id: 'Mimas',
    name: 'Mimas',
    host: 'Saturn',
    size: 198.2,
    out: 185540,
    days: 0.942422,
    tint: 0xd0cdc8,
    story:
      'Ditemukan William Herschel pada 1789. Kawah raksasanya, yang juga dinamai Herschel, lebarnya hampir sepertiga satelit ini. Tabrakannya nyaris memecahkan Mimas. Karena kawah itu ia mirip stasiun ruang angkasa di film.',
  },
  {
    id: 'Enceladus',
    name: 'Enceladus',
    host: 'Saturn',
    size: 252.1,
    out: 238040,
    days: 1.370218,
    tint: 0xf4f7fa,
    story:
      'Benda paling putih di Tata Surya karena tertutup es segar. Pada 2005 pesawat Cassini menemukan semburan air dari empat retakan di kutub selatannya, yang disebut garis harimau. Semburan itu datang dari laut di bawah es dan ikut membentuk salah satu cincin Saturnus.',
  },
  {
    id: 'Tethys',
    name: 'Tethys',
    host: 'Saturn',
    size: 531.1,
    out: 294670,
    days: 1.887802,
    tint: 0xe6e4df,
    story:
      'Ditemukan Giovanni Cassini pada 1684. Hampir seluruhnya es air. Kawah Odysseus selebar sekitar 445 km menganga di satu sisi, dan di sisi lain membentang Ithaca Chasma, ngarai yang panjangnya lebih dari dua ribu kilometer.',
  },
  {
    id: 'Dione',
    name: 'Dione',
    host: 'Saturn',
    size: 561.4,
    out: 377420,
    days: 2.736915,
    tint: 0xd6d2cb,
    story:
      'Ditemukan Cassini pada 1684, bersama Tethys. Goresan putih di satu sisinya dulu dikira embun beku. Pesawat Cassini memperlihatkan bahwa itu tebing-tebing es yang tingginya ratusan meter.',
  },
  {
    id: 'Rhea',
    name: 'Rhea',
    host: 'Saturn',
    size: 763.8,
    out: 527070,
    days: 4.5175,
    tint: 0xd2cdc5,
    story:
      'Satelit Saturnus terbesar kedua, ditemukan Cassini pada 1672. Bola es bercampur batu yang penuh kawah tua. Dalam mitologi Yunani, Rhea adalah istri Kronos, yaitu Saturnus, dan ibu dari Zeus.',
  },
  {
    id: 'Titan',
    name: 'Titan',
    host: 'Saturn',
    size: 2574.7,
    out: 1221870,
    days: 15.945421,
    tint: 0xe3a64c,
    story:
      'Satu-satunya satelit dengan udara tebal, lebih padat daripada udara Bumi. Di sana ada hujan, sungai, dan laut, tetapi isinya metana cair. Christiaan Huygens menemukannya pada 1655. Pada 14 Januari 2005 wahana bernama Huygens mendarat di permukaannya.',
  },
  {
    id: 'Iapetus',
    name: 'Iapetus',
    host: 'Saturn',
    size: 734.5,
    out: 3560840,
    days: 79.3215,
    slant: 15.5,
    tint: 0xa89c8c,
    story:
      'Setengah hitam, setengah putih. Cassini menemukannya pada 1671 dan heran karena satelit ini hanya terlihat di satu sisi Saturnus. Ia menebak dengan benar bahwa satu wajahnya gelap. Di khatulistiwanya ada punggung gunung setinggi sampai 20 km.',
  },
  {
    id: 'Miranda',
    name: 'Miranda',
    host: 'Uranus',
    size: 235.8,
    out: 129900,
    days: 1.413479,
    slant: 4.3,
    tint: 0xbab8b4,
    story:
      'Ditemukan Gerard Kuiper pada 1948. Permukaannya seperti tambalan potongan yang berbeda-beda. Tebing Verona Rupes tingginya diperkirakan sampai 20 km, salah satu yang tertinggi di Tata Surya. Namanya diambil dari tokoh drama Shakespeare, The Tempest.',
  },
  {
    id: 'Ariel',
    name: 'Ariel',
    host: 'Uranus',
    size: 578.9,
    out: 190900,
    days: 2.520379,
    tint: 0xc9c5be,
    story:
      'Ditemukan William Lassell pada 1851. Yang paling terang di antara satelit Uranus, dengan lembah-lembah panjang yang dasarnya pernah dibanjiri es cair. Hanya Voyager 2 yang pernah memotretnya dari dekat, pada Januari 1986.',
  },
  {
    id: 'Umbriel',
    name: 'Umbriel',
    host: 'Uranus',
    size: 584.7,
    out: 266000,
    days: 4.144177,
    tint: 0x7f7c79,
    story:
      'Ditemukan Lassell pada 1851. Yang paling gelap di antara satelit besar Uranus. Satu cincin terang di kawah Wunda menjadi tanda yang mencolok, dan penyebabnya belum pasti. Namanya diambil dari puisi Alexander Pope.',
  },
  {
    id: 'Titania',
    name: 'Titania',
    host: 'Uranus',
    size: 788.4,
    out: 436300,
    days: 8.705872,
    tint: 0xb3aaa0,
    story:
      "Satelit terbesar Uranus, ditemukan William Herschel pada 1787, enam tahun setelah ia menemukan planetnya. Ngarai Messina membelahnya sepanjang sekitar 1.500 km. Titania adalah ratu peri dalam drama A Midsummer Night's Dream.",
  },
  {
    id: 'Oberon',
    name: 'Oberon',
    host: 'Uranus',
    size: 761.4,
    out: 583500,
    days: 13.463239,
    tint: 0xa79b91,
    story:
      'Ditemukan Herschel pada malam yang sama dengan Titania, 11 Januari 1787. Permukaannya tua, kemerahan, dan penuh kawah yang sebagian dasarnya hitam. Oberon adalah raja peri, suami Titania.',
  },
  {
    id: 'Triton',
    name: 'Triton',
    host: 'Neptune',
    size: 1353.4,
    out: 354759,
    days: 5.876854,
    slant: 156.9,
    tint: 0xe2cfc4,
    story:
      'Ditemukan William Lassell pada 1846, hanya 17 hari setelah Neptunus. Satu-satunya satelit besar yang berputar melawan arah planetnya, jadi kemungkinan dulu ia benda lepas yang tertangkap. Suhunya minus 235 °C, tetapi Voyager 2 melihat semburan gelap keluar dari esnya.',
  },
];
MOONS.push({
  id: 'Proteus',
  name: 'Proteus',
  host: 'Neptune',
  size: 219,
  out: 117647,
  days: 1.122315,
  tint: 0x87837f,
  shape: [1, 0.93, 0.95],
  story:
    'Baru ditemukan pada 1989 lewat foto Voyager 2, karena terlalu dekat dengan Neptunus dan segelap jelaga. Bentuknya agak bersudut. Ukurannya mendekati batas terbesar sebuah benda es sebelum gravitasinya sendiri membulatkannya.',
});

/** What the faces are made of. Longitude is counted westwards from the middle of the side that faces the planet. */
const TOOLS = `varying vec2 vAt; const float PI = 3.14159265;
  float dice(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 dice3(vec3 p){ return vec3(dice(p), dice(p + 17.3), dice(p + 41.7)); }
  float soft(vec3 p){ vec3 i = floor(p), k = fract(p); k = k * k * (3. - 2. * k); return mix(mix(mix(dice(i), dice(i + vec3(1., 0., 0.)), k.x), mix(dice(i + vec3(0., 1., 0.)), dice(i + vec3(1., 1., 0.)), k.x), k.y),
    mix(mix(dice(i + vec3(0., 0., 1.)), dice(i + vec3(1., 0., 1.)), k.x), mix(dice(i + vec3(0., 1., 1.)), dice(i + vec3(1.)), k.x), k.y), k.z); }
  float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 7; i++) { s += a * soft(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
  vec3 spot(float west, float lat){ west *= PI / 180.; lat *= PI / 180.; return vec3(cos(lat) * cos(west), sin(lat), cos(lat) * sin(west)); }
  // One bowl with its rim: height in x, how much bright matter was thrown out in y.
  vec2 bowl(float d){ return d > 3. ? vec2(0.) : vec2(-(1. - smoothstep(.15, 1., d)) + .42 * exp(-(d - 1.02) * (d - 1.02) * 26.) + .1 * exp(-max(d - 1., 0.) * 3.) * step(1., d), exp(-max(d - .8, 0.) * 2.6)); }
  // Craters of one size, "much" of the places taken: height, matter, and the dark floor.
  vec3 pits(vec3 n, float many, float much, float seed){ vec3 p = n * many, i = floor(p), s = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 c = i + vec3(x, y, z), h = dice3(c + seed + SEED); if (dice(c + seed + SEED + 3.7) > much) continue; vec3 at = normalize(c + h); float r = (.16 + .4 * h.x * h.x) / many, d = length(n - at) / r; if (abs(length(c + h) - many) > .5) continue;
      vec2 b = bowl(d); s += vec3(b.x * r, b.y * step(.72, h.y), (1. - smoothstep(.4, .75, d)) * step(.6, h.z)); } return s; }
  vec3 land(vec3 n, float much){ return pits(n, 4., much * .5, 1.) + pits(n, 9., much * .7, 2.) + pits(n, 19., much, 3.) + pits(n, 41., much, 4.) + pits(n, 83., much, 5.); }
  float line(float x, float w){ return exp(-x * x / (w * w)); }`;
/** `c` is the colour, `h` the height as a share of the radius. */
const FACES: Record<string, string> = {
  Phobos: `vec3 k = land(n, .8); h = k.x + fbm(n * 3.) * .05; float d = length(n - spot(49., 1.)) / .42; vec2 b = bowl(d); h += b.x * .2; float g = 0.; for (float i = 0.; i < 9.; i++) g += line(dot(n, normalize(vec3(.3, .5 + .02 * i, .8))) - .5 + i * .11 + .02 * (fbm(n * 5.) - .5), .008); h -= g * .009;
    c = vec3(.47, .41, .36) * (.75 + .5 * fbm(n * 6.)) + b.y * .06 * vec3(.8, .9, 1.);`,
  Deimos: `vec3 k = land(n, .35); h = k.x * .45 + fbm(n * 2.5) * .05; c = vec3(.55, .48, .4) * (.8 + .4 * fbm(n * 4.)) + .1 * k.y * vec3(1., .95, .85);`,
  Io: `float a = fbm(n * 2.2 + 3.), b = fbm(n * 6. + a * 2.); c = mix(vec3(.93, .8, .4), vec3(.97, .93, .74), smoothstep(.42, .62, a)); c = mix(c, vec3(.83, .55, .24), smoothstep(.5, .72, b) * .7); c = mix(c, vec3(.5, .34, .2), smoothstep(.62, .95, abs(n.y) + (b - .5) * .3) * .8);
    vec3 p = n * 7., i = floor(p); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 q = i + vec3(x, y, z), r = dice3(q + 9.); if (dice(q + 5.) > .34) continue; float d = length(n - normalize(q + r)) * (18. + 30. * r.x) * (1. + .7 * (soft(n * 24. + r * 9.) - .5));
      c = mix(c, r.y > .5 ? vec3(.86, .42, .16) : vec3(.98, .95, .8), .55 * exp(-d * d * .16)); c = mix(c, vec3(.1, .07, .05), (1. - smoothstep(.35, .7, d)) * step(.45, r.z)); }
    float e = length(n - spot(255., -19.)); c = mix(c, vec3(.72, .24, .1), .75 * line(e - .33 + (b - .5) * .07, .055)); c = mix(c, vec3(.2, .12, .08), 1. - smoothstep(.05, .1, e)); e = length(n - spot(309., 13.)) + (b - .5) * .04; c = mix(c, vec3(.08, .06, .05), line(e - .07, .022)); h = b * .006 + .01 * pow(fbm(n * 13.), 4.);`,
  Europa: `float a = fbm(n * 2.4 + 5.), m = fbm(n * 9. + 2.); c = mix(vec3(.93, .9, .84), vec3(.72, .58, .45), smoothstep(.45, .75, a * .7 + m * .3 + .14 * dot(n, vec3(0., 0., -1.)))); h = m * .003; vec3 w = n + (vec3(fbm(n * 1.7), fbm(n * 1.7 + 9.), fbm(n * 1.7 + 19.)) - .5) * .38;
    for (float i = 0.; i < 34.; i++) { vec3 ax = normalize(dice3(vec3(i, 3., 7.)) - .5); float o = (dice(vec3(i, 9., 1.)) - .5) * 1.3, x = dot(w, ax) - o, wide = .004 + .012 * pow(dice(vec3(i, 2., 5.)), 3.), run = smoothstep(.35, .6, soft(n * 1.6 + i * 3.7)); c = mix(c, vec3(.5, .29, .18), .72 * line(x, wide) * run); c += .1 * line(x, wide * .28) * run; h += (line(x - wide * .7, wide * .4) + line(x + wide * .7, wide * .4)) * .003 * run; }
    c = mix(c, vec3(.58, .4, .28), .6 * smoothstep(.62, .7, m) * smoothstep(.5, .62, a)); vec3 k = pits(n, 14., .1, 3.); h += k.x * .3; c += .2 * k.y; float e = length(n - spot(271., -25.)); c += .3 * exp(-e * 12.) * (.5 + soft(n * 30.));`,
  Ganymede: `vec3 w = n + (vec3(fbm(n * 3.), fbm(n * 3. + 9.), fbm(n * 3. + 19.)) - .5) * .3; vec3 p = w * 2.6, i = floor(p); float near = 9., next = 9., own = 0.; vec3 ax = vec3(1.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 q = i + vec3(x, y, z), r = dice3(q + 2.); float d = length(p - q - r); if (d < near) { next = near; near = d; own = r.x; ax = normalize(r - .5); } else next = min(next, d); }
    float dark = max(step(own, .4) * smoothstep(.03, .1, next - near), 1. - smoothstep(.5, .56, length(w - spot(145., 32.)))); float groove = sin(dot(n, ax) * 170.) * (1. - dark); c = mix(vec3(.72, .68, .62) + groove * .025, vec3(.4, .34, .29), dark) * (.8 + .4 * fbm(n * 8.)); vec3 k = land(n, .32 + .35 * dark); h = k.x * .5 + groove * .0018 + .004 * fbm(n * 12.); c += k.y * .16 * vec3(.95, 1., 1.05);
    float e = length(n - spot(110., -39.)); float ray = pow(soft(normalize(n - spot(110., -39.)) * 9.), 2.); c += (.5 * exp(-e * 9.) + .5 * ray * exp(-e * 3.6)) * vec3(.9, .95, 1.); c = mix(c, vec3(.82, .84, .86), .5 * smoothstep(.66, .85, abs(n.y) + .1 * (fbm(n * 7.) - .5)));`,
  Callisto: `vec3 k = land(n, .95); h = k.x * .55 + .004 * fbm(n * 14.); c = vec3(.36, .31, .265) * (.7 + .6 * fbm(n * 5.)) + k.y * vec3(.24, .235, .22) - .05 * k.z; float e = length(n - spot(56., 15.)) + .02 * (fbm(n * 6.) - .5); c += .3 * exp(-e * e * 40.); float ring = 0.; for (float i = 1.; i < 11.; i++) ring += line(e - .1 - i * .05, .008) * (1. - i * .08); c += .07 * ring; h += .004 * ring; c += (dice(floor(n * 160.)) > .985 ? .12 : 0.);`,
  Mimas: `vec3 k = land(n, 1.); h = k.x * .8 + .006 * fbm(n * 14.); float e = length(n - spot(104., 0.)) / .33; vec2 b = bowl(e); h += b.x * .1 + .05 * exp(-e * e * 60.); c = vec3(.76, .75, .73) * (.86 + .28 * fbm(n * 6.));`,
  Enceladus: `float old = smoothstep(.1, .5, n.y + (fbm(n * 2.) - .5) * .7); vec3 k = land(n, .6 * old); h = k.x * .55 + .004 * fbm(n * 9.); vec3 w = n + (vec3(fbm(n * 3.), fbm(n * 3. + 9.), fbm(n * 3. + 19.)) - .5) * .2; float r = 0.; for (float i = 0.; i < 18.; i++) { vec3 ax = normalize(dice3(vec3(i, 4., 2.)) - .5); r += line(dot(w, ax) - (dice(vec3(i, 1., 8.)) - .5), .008) * smoothstep(.45, .65, soft(n * 2. + i)); } h -= r * .006; c = vec3(.93, .955, .98) - .07 * r * vec3(1., .6, .35) - .06 * fbm(n * 5.);
    float cap = smoothstep(-.72, -.86, n.y), t = 0.; for (float i = -1.5; i < 2.; i++) t += line(n.x * .8 + n.z * .6 - i * .15 + .03 * (fbm(n * 9.) - .5), .013) * smoothstep(.42, .3, abs(n.z * .8 - n.x * .6)); c = mix(c, vec3(.45, .68, .78), .75 * t * cap); h -= t * cap * .01;`,
  Tethys: `vec3 k = land(n, .85); h = k.x * .7 + .005 * fbm(n * 12.); vec3 o = spot(129., 33.); float e = length(n - o) / .42; vec2 b = bowl(e); h += b.x * .05 + .02 * exp(-e * e * 40.); float x = dot(n, o) + .03 * (fbm(n * 7.) - .5), t = line(x, .045) * smoothstep(-.2, .3, dot(n, spot(0., 0.))); h -= t * .03; c = vec3(.87, .86, .83) * (.88 + .24 * fbm(n * 5.)) - .05 * t; c *= 1. - .12 * smoothstep(.6, .95, n.z) * line(n.y, .3);`,
  Dione: `vec3 k = land(n, .75); h = k.x * .65 + .005 * fbm(n * 12.); float back = smoothstep(.0, -.6, n.z); c = vec3(.76, .74, .7) * (.85 + .3 * fbm(n * 5.)) * (1. - .3 * back); vec3 w = n + (vec3(fbm(n * 3.4), fbm(n * 3.4 + 9.), fbm(n * 3.4 + 19.)) - .5) * .4; float r = 0.; for (float i = 0.; i < 16.; i++) { vec3 ax = normalize(dice3(vec3(i, 6., 3.)) - vec3(.5, .5, .3)); r += line(dot(w, ax) + .25 - .5 * dice(vec3(i, 1., 4.)), .011) * smoothstep(.4, .6, soft(n * 2.5 + i * 2.)); } c += .34 * min(r, 1.3) * back; h -= r * back * .008;`,
  Rhea: `vec3 k = land(n, .95); h = k.x * .65 + .005 * fbm(n * 12.); float back = smoothstep(.1, -.7, n.z); c = vec3(.75, .72, .67) * (.84 + .32 * fbm(n * 5.)) * (1. - .22 * back); vec3 w = n + (vec3(fbm(n * 3.), fbm(n * 3. + 9.), fbm(n * 3. + 19.)) - .5) * .5; for (float i = 0.; i < 9.; i++) c += .15 * back * line(dot(w, normalize(dice3(vec3(i, 8., 3.)) - .5)) - .2 * dice(vec3(i)), .014); float e = length(n - spot(112., -14.)); c += .28 * exp(-e * 7.) * (.5 + soft(normalize(n - spot(112., -14.)) * 8.));`,
  Titan: `float a = fbm(vec3(n.x * 1.6, n.y * 3., n.z * 1.6) + 4.); c = mix(vec3(.89, .62, .25), vec3(.8, .5, .18), smoothstep(.35, .7, a) * .3); c = mix(c, vec3(.72, .5, .26), .3 * smoothstep(.55, .9, n.y)); h = 0.;`,
  Iapetus: `vec3 k = land(n, .95); h = k.x * .75 + .006 * fbm(n * 12.); h += .025 * line(n.y + .01 * (fbm(n * 20.) - .5), .018) * smoothstep(-.1, .3, n.z) * (.6 + .6 * soft(n * 14.)); float e = length(n - spot(35., 5.)) / .4; h += bowl(e).x * .035; float dark = smoothstep(-.12, .12, n.z - .55 * n.y * n.y * 1.6 + (fbm(n * 5.) - .5) * .5 + k.x * 4.); c = mix(vec3(.87, .84, .78) * (.86 + .28 * fbm(n * 6.)), vec3(.13, .095, .07) * (.7 + .6 * fbm(n * 8.)), dark);`,
  Miranda: `vec3 k = land(n, .75); h = k.x * .6 + .01 * fbm(n * 7.); c = vec3(.68, .67, .65) * (.82 + .36 * fbm(n * 5.)); vec3 w = n + (vec3(fbm(n * 3.), fbm(n * 3. + 9.), fbm(n * 3. + 19.)) - .5) * .12; for (int i = 0; i < 3; i++) { vec3 o = i == 0 ? spot(75., -28.) : i == 1 ? spot(325., -66.) : spot(258., -22.); vec3 q = w - o; float e = i == 1 ? max(abs(q.x) + abs(q.z) * .7, abs(q.z)) : pow(pow(abs(dot(q, normalize(cross(o, vec3(0., 1., 0.))))), 4.) + pow(abs(q.y), 4.), .25), in_ = 1. - smoothstep(.36, .41, e), g = sin(e * 95.); h = mix(h, g * .007 - .012, in_); c = mix(c, vec3(.6, .59, .57) + .13 * g, in_); }`,
  Ariel: `vec3 k = land(n, .6); h = k.x * .55 + .006 * fbm(n * 10.); vec3 w = n + (vec3(fbm(n * 2.4), fbm(n * 2.4 + 9.), fbm(n * 2.4 + 19.)) - .5) * .4; float t = 0.; for (float i = 0.; i < 15.; i++) t += line(dot(w, normalize(dice3(vec3(i, 5., 9.)) - .5)) - (dice(vec3(i, 2., 2.)) - .5) * .9, .02) * smoothstep(.45, .6, soft(n * 2. + i * 5.)); h -= min(t, 1.2) * .02; c = vec3(.76, .73, .69) * (.85 + .3 * fbm(n * 6.)) + .15 * k.y + .05 * t;`,
  Umbriel: `vec3 k = land(n, .9); h = k.x * .65 + .005 * fbm(n * 10.); c = vec3(.4, .39, .385) * (.82 + .36 * fbm(n * 4.)) + .03 * k.y; float e = length(n - spot(274., -8.)) / .11; h += bowl(e).x * .014; c += .42 * line(e - .72, .17) * (.6 + .6 * soft(n * 30.));`,
  Titania: `vec3 k = land(n, .75); h = k.x * .6 + .005 * fbm(n * 11.); vec3 w = n + (vec3(fbm(n * 2.6), fbm(n * 2.6 + 9.), fbm(n * 2.6 + 19.)) - .5) * .3; float t = line(dot(w, normalize(vec3(.6, .5, .6))) - .15, .028) * smoothstep(.1, .4, n.z + .3) + .7 * line(dot(w, normalize(vec3(.7, -.3, .4))) + .3, .018) * smoothstep(.4, .6, soft(n * 2.)); h -= t * .028; c = vec3(.64, .59, .54) * (.82 + .36 * fbm(n * 5.)) + .15 * k.y + .1 * t;`,
  Oberon: `vec3 k = land(n, .95); h = k.x * .65 + .005 * fbm(n * 11.); c = vec3(.58, .51, .465) * (.8 + .4 * fbm(n * 4.)) + .2 * k.y * vec3(1., .98, .94) - .2 * k.z * vec3(.9, 1., 1.05);`,
  Triton: `float a = fbm(n * 3.), edge = -.12 + (fbm(n * 6.) - .5) * .35, cap = smoothstep(.05, -.05, n.y - edge); vec3 p = n * 15., i = floor(p); float near = 9., next = 9.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 q = i + vec3(x, y, z); float d = length(p - q - dice3(q)); if (d < near) { next = near; near = d; } else next = min(next, d); } float rind = (1. - smoothstep(.0, .22, next - near)) * (1. - cap); h = rind * .006 + pits(n, 16., .12, 2.).x * .4 + .003 * fbm(n * 15.); c = mix(vec3(.7, .7, .66) * (.85 + .3 * a) + .06 * rind, vec3(.95, .83, .76) * (.86 + .28 * a), cap);
    for (float j = 0.; j < 26.; j++) { vec3 r = dice3(vec3(j, 7., 2.)); vec3 o = spot(r.x * 360., -18. - 50. * r.y), q = n - o, e = normalize(cross(vec3(0., 1., 0.), o)); float x = dot(q, e), y = dot(q, normalize(vec3(.0, 1., 0.) - o * o.y)); c *= 1. - .5 * smoothstep(0., .015, x) * exp(-max(x, 0.) * (9. + 12. * r.z)) * line(y - x * .35, .008 + .07 * max(x, 0.)); }`,
  Proteus: `vec3 k = land(n, .9); h = k.x * .8 + .05 * fbm(n * 1.8) + .006 * fbm(n * 10.); float e = length(n - spot(10., 10.)) / .55; h += bowl(e).x * .06; c = vec3(.46, .45, .435) * (.8 + .4 * fbm(n * 5.));`,
};

/** Works out the face of a moon: the colours, and the heights in the fourth number. */
export function moonFace(renderer: THREE.WebGLRenderer, id: string, coarse: boolean) {
  const wide = coarse ? 1024 : 2048,
    target = new THREE.WebGLRenderTarget(wide, wide / 2, {
      depthBuffer: false,
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping,
      anisotropy: 8,
    }),
    scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    page = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
        vertexShader:
          'varying vec2 vAt; void main(){ vAt = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `const float SEED = ${([...id].reduce((n, x) => n * 3 + x.charCodeAt(0), 0) % 97).toFixed(1)}; ${TOOLS} void main(){ float a = vAt.x * 2. * PI, b = (vAt.y - .5) * PI; vec3 n = vec3(-cos(a) * cos(b), sin(b), sin(a) * cos(b)), c = vec3(.5); float h = 0.;
          { ${FACES[id]} }
          gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(2.2)), h); }`,
      }),
    ),
    before = renderer.getRenderTarget(),
    shadows = renderer.shadowMap.autoUpdate;
  page.frustumCulled = false;
  scene.add(page);
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(before);
  renderer.shadowMap.autoUpdate = shadows;
  page.geometry.dispose();
  page.material.dispose();
  return target;
}
