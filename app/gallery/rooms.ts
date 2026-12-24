/** The rooms of the gallery at windsverse.com, in the order a guest walks past them. */
export type RoomId =
  | 'menu'
  | 'library'
  | 'memoirs'
  | 'camera'
  | 'radio'
  | 'windstopia'
  | 'member'
  | 'telescope'
  | 'kafe';
export type Room = { id: RoomId; name: string; line: string; text: string; action: string };

export const ROOMS: Room[] = [
  {
    id: 'menu',
    name: 'Menu',
    line: 'Minuman, makanan, dan harganya',
    text: 'Lihat semua minuman dan makanan kami beserta harganya, juga yang paling laris minggu ini.',
    action: 'Lihat menu',
  },
  {
    id: 'library',
    name: 'Library',
    line: 'Buku yang bisa dibaca di kafe',
    text: 'Cari buku di rak kami, baca sinopsisnya, dan cek apakah bukunya sedang tersedia.',
    action: 'Buka rak buku',
  },
  {
    id: 'memoirs',
    name: 'Memoirs',
    line: 'Album foto di TV kafe',
    text: 'Foto-foto kenangan yang diputar di TV Winds Space.',
    action: 'Lihat albumnya',
  },
  {
    id: 'camera',
    name: 'Story of Winds',
    line: 'Ambil foto dengan kamera klasik',
    text: 'Pakai kamera klasik kami untuk membuat fotomu sendiri dari Winds Space.',
    action: 'Ambil kameranya',
  },
  {
    id: 'radio',
    name: 'Noisegasm',
    line: 'Musik pilihan Winds Space',
    text: 'Putar musik yang menemani suasana kafe, dari gramofon kami.',
    action: 'Putar musik',
  },
  {
    id: 'windstopia',
    name: 'Windstopia',
    line: 'Game kecil bersama Luna',
    text: 'Jalan-jalan di pulau yang tenang bersama Luna, penjaga satu-satunya kafe di sana.',
    action: 'Mulai main',
  },
  {
    id: 'member',
    name: 'Kartu Member',
    line: 'Kumpulkan stamp, dapat minuman gratis',
    text: 'Gratis. Stamp ke-5 potongan Rp5.000, stamp ke-10 minuman gratis.',
    action: 'Buka kartu member',
  },
  {
    id: 'telescope',
    name: 'Windstronout',
    line: 'Intip langit malam lewat teleskop',
    text: 'Arahkan teleskop ke bulan, planet, dan bintang di atas Pangkep.',
    action: 'Lihat langit',
  },
  {
    id: 'kafe',
    name: 'Kafe 3D',
    line: 'Suasana kafe saat ini',
    text: 'Masuk ke Winds Space versi 3D dan lihat suasananya sekarang.',
    action: 'Masuk ke kafe',
  },
];
