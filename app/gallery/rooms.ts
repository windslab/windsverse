/** The rooms of the gallery at windsverse.com, in the order a guest walks past them. */
export type RoomId =
  | 'menu'
  | 'library'
  | 'memoirs'
  | 'camera'
  | 'radio'
  | 'windstopia'
  | 'member'
  | 'telescope';
export type Room = { id: RoomId; name: string; line: string; text: string; action: string };

export const ROOMS: Room[] = [
  {
    id: 'menu',
    name: 'Menu',
    line: 'Minuman, makanan, dan harganya',
    text: 'Tiga minuman terlaris dan dua camilan. Semua menu ada di buku di depannya.',
    action: 'Lihat semua menu',
  },
  {
    id: 'library',
    name: 'Library',
    line: 'Buku yang bisa dibaca di kafe',
    text: 'Cari buku di rak kami, baca sinopsisnya, dan cek apakah bukunya tersedia. Geser untuk melihat sekeliling.',
    action: 'Buka rak buku',
  },
  {
    id: 'memoirs',
    name: 'Memoirs',
    line: 'Kenangan Winds Space di TV tabung',
    text: 'Kenangan Winds Space diputar di TV tabung tua. Tekan salah satunya untuk mendekat, atau geser untuk berkeliling.',
    action: 'Lihat albumnya',
  },
  {
    id: 'camera',
    name: 'Story of Winds',
    line: 'Studio foto dan kamera Fujifilm',
    text: 'Studio foto dengan koleksi kamera dari masa ke masa. Kamera Fujifilm di meja boleh kamu pakai.',
    action: 'Ambil kameranya',
  },
  {
    id: 'radio',
    name: 'Noisegasm',
    line: 'Studio musik dan rekaman',
    text: 'Studio musik Winds Space. Tekan jendela bulat untuk masuk ke ruang rekaman, atau geser untuk berkeliling.',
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
    line: 'Planetarium virtual',
    text: 'Lihat bulan, planet, dan bintang di langit Pangkep dari ruangan yang gelap.',
    action: 'Lihat langit',
  },
];
