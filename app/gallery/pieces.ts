import { ROOMS } from './rooms';
import { SECTIONS } from './shelves';

/** What stands on the table in the menu room, from left to right: drinks behind, snacks in front. */
export const PIECES = [
  {
    id: 'aren',
    name: 'Iced Coffee Aren',
    line: 'Es kopi susu dengan manisnya gula aren.',
    find: /^iced coffee aren$/i,
  },
  {
    id: 'chocolate',
    name: 'Winds Chocolate',
    line: 'Cokelat khas Winds Space, disajikan dingin.',
    find: /^winds chocolate$/i,
  },
  {
    id: 'apple',
    name: 'Green Apple Americano',
    line: 'Americano dingin yang segar dengan rasa apel hijau.',
    find: /^(green apple americano|americano green apple)$/i,
  },
  {
    id: 'bakso',
    name: 'Bakso Goreng',
    line: 'Berbalut saus, dengan wijen dan daun bawang.',
    find: /^bakso goreng$/i,
  },
  {
    id: 'tahu',
    name: 'Tahu Bakso',
    line: 'Tahu goreng isi bakso, dengan sambal tumis.',
    find: /^tahu (bakso|goreng)$/i,
  },
] as const;

/** The menu book beside the table comes after the pieces on it, with an address of its own. */
export const BOOK = PIECES.length;
export const BOOK_ID = 'buku';

/** The whole display, seen from close by. */
export const DISPLAY = BOOK + 1;
export const DISPLAY_ID = 'etalase';

/** In the library: the screen to look for a book, the banner, and the shelves of every genre. */
export const MONITOR = 100;
export const HISTORY = 101;
/** In the photo studio: the camera on the table. */
export const FUJI = 102;
/** On the floating island: Luna, in front of her café. */
export const LUNA = 103;
/** In the Member Room: the picture on the wall that signs one up, and the table with gifts. */
export const SIGNUP = 104;
/** In the planetarium: the show itself, seen from the carpet. */
export const SHOW = 105;
/** In the planetarium: lying on the carpet with the lamps still on, to choose a place. */
export const CARPET = 106;
export const GIFTS = [
  {
    id: 'hadiah',
    name: 'Hadiah member',
    line: 'Kumpulkan poin dari setiap transaksi, lalu tukar dengan hadiah di etalase ini.',
  },
  {
    id: 'tumbler',
    name: 'Tumbler',
    line: 'Tumbler putih 500 ml dengan logo Winds Space yang diukir di permukaannya.',
  },
  {
    id: 'stiker',
    name: 'Stiker',
    line: 'Stiker astronaut dan barista Winds Space, lebar 5,5 cm.',
  },
  {
    id: 'pembatas-buku',
    name: 'Pembatas buku',
    line: 'Panjang 23 cm, 3 cm lebih panjang dari buku novel. Di baliknya ada kutipan dari Winds.',
  },
  {
    id: 'pin',
    name: 'Pin',
    line: 'Pin bulat 6 cm dengan ilustrasi astronaut dan barista Winds Space.',
  },
  {
    id: 'kaos',
    name: 'Kaos',
    line: 'Hadiah dari Winds Space, disablon di studio WINDS LAB. Lengan panjang, cotton combed 24s. Geser untuk memutar manekinnya.',
  },
] as const;
/** The television in the Member Room: all cameras at once, and then each by itself. */
export const CCTV = 40;
export const CAMS = 9;
export const camAt = (i: number | null) =>
  i === null || i < CCTV || i > CCTV + CAMS
    ? undefined
    : i === CCTV
      ? {
          id: 'cctv',
          name: 'CCTV',
          line: 'Semua ruangan dalam satu layar. Tekan salah satu kamera untuk melihatnya penuh.',
        }
      : {
          id: 'cctv-' + (i - CCTV),
          name: ROOMS[i - CCTV - 1]?.name ?? 'Pintu masuk',
          line: `Kamera ${i - CCTV} dari ${CAMS}. Tekan layarnya untuk kembali ke semua kamera.`,
        };
export const GIFT = 60;
/** The shirt, on the mannequin that one can turn. */
export const SHIRT = GIFT + GIFTS.findIndex((one) => one.id === 'kaos');
export const giftAt = (i: number | null) => (i !== null && i >= GIFT ? GIFTS[i - GIFT] : undefined);
/** On the acoustic stage: what one can step up to, by the address it has. */
export const STAGE = [
  {
    id: 'mural',
    name: 'Solar System',
    line: 'Mural yang digambar tangan dengan spidol di dinding kafe.',
  },
  { id: 'ipad', name: 'iPad', line: 'Pemutar lagu Winds Space.' },
  { id: 'meja', name: 'Meja', line: 'Segelas Winds Chocolate dan catatan daftar lagu.' },
  { id: 'gitar', name: 'Gitar Akustik', line: 'Tergantung di dinding, siap dipetik kapan saja.' },
  { id: 'cajon', name: 'Cajon', line: 'Kotak kayu yang ditepuk, lengkap dengan pedalnya.' },
  { id: 'cymbal', name: 'Cymbal', line: 'Dipukul pelan dengan ujung jari sambil duduk di cajon.' },
  {
    id: 'chimes',
    name: 'Bar Chimes',
    line: 'Deretan batang logam yang gemerincing saat disapu tangan.',
  },
  { id: 'piano', name: 'Piano Digital', line: '88 tuts, dengan partitur dan iPad di sandarannya.' },
  { id: 'cello', name: 'Cello', line: 'Suaranya rendah dan hangat, dimainkan di bangku piano.' },
  {
    id: 'mic',
    name: 'Mikrofon',
    line: 'Berdiri di depan sofa, setinggi mulut penyanyi yang duduk.',
  },
] as const;
export const ON_STAGE = 80;
export const MURAL = ON_STAGE;
export const TABLET = ON_STAGE + 1;
/** What stands on the stage under a number, if it is one of those. */
export const onStage = (i: number | null) =>
  i !== null && i >= ON_STAGE ? STAGE[i - ON_STAGE] : undefined;
export const SHELF = 110;
export const isShelf = (i: number | null): i is number => i !== null && i >= SHELF;

/** In the Memoirs room: the televisions, and the paintings between them. */
export const TUBE = 200;
export const ART = 400;
/** The television opposite the door, wherever it stands. */
export const ALBUM = TUBE - 1;
export const isMemoir = (i: number | null): i is number => i !== null && i >= ALBUM;

/** What a piece is called in the address, and which piece belongs to an address. */
export const pieceId = (i: number) =>
  i >= ART
    ? 'lukisan-' + (i - ART + 1)
    : i >= ALBUM
      ? 'tv-' + (i - ALBUM)
      : i === BOOK
        ? BOOK_ID
        : i === DISPLAY
          ? DISPLAY_ID
          : i === MONITOR
            ? 'cari'
            : i === HISTORY
              ? 'sejarah'
              : i === FUJI
                ? 'fujifilm'
                : i === LUNA
                  ? 'luna'
                  : i === SIGNUP
                    ? 'daftar'
                    : i === SHOW
                      ? 'pertunjukan'
                      : i === CARPET
                        ? 'duduk'
                        : camAt(i)
                          ? camAt(i)!.id
                          : giftAt(i)
                            ? giftAt(i)!.id
                            : onStage(i)
                              ? onStage(i)!.id
                              : isShelf(i)
                                ? 'rak-' + SECTIONS[i - SHELF].id
                                : PIECES[i].id;
export const pieceAt = (room: string, id: string | undefined): number | null => {
  if (room === 'memoirs') {
    const [, kind, n] = /^(tv|lukisan)-(\d{1,2})$/.exec(id || '') || [];
    return !kind || (kind === 'lukisan' && !+n) ? null : +n + (kind === 'tv' ? ALBUM : ART - 1);
  }
  const all =
      room === 'menu'
        ? [...PIECES.keys(), BOOK, DISPLAY]
        : room === 'library'
          ? [MONITOR, HISTORY, ...SECTIONS.map((_, i) => SHELF + i)]
          : room === 'camera'
            ? [FUJI]
            : room === 'windstopia'
              ? [LUNA]
              : room === 'member'
                ? [
                    SIGNUP,
                    ...Array.from({ length: CAMS + 1 }, (_, i) => CCTV + i),
                    ...GIFTS.map((_, i) => GIFT + i),
                  ]
                : room === 'radio'
                  ? STAGE.map((_, i) => ON_STAGE + i)
                  : room === 'telescope'
                    ? [SHOW, CARPET]
                    : [],
    at = all.find((i) => pieceId(i) === id);
  return at ?? null;
};
