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
    line: 'Panggung akustik Winds Space',
    text: 'Panggung kecil untuk live acoustic di kafe kami. Geser untuk melihat dari sisi lain.',
    action: 'Putar musik',
  },
  {
    id: 'windstopia',
    name: 'Windstopia',
    line: 'Game kecil bersama Luna',
    text: 'Pulau kecil tempat Luna hidup dan menjaga satu-satunya kafe di sana. Geser untuk berkeliling, atau tekan pulaunya untuk mendekat.',
    action: 'Masuk ke pulaunya',
  },
  {
    id: 'member',
    name: 'Member Room',
    line: 'Kumpulkan stamp, dapat minuman gratis',
    text: 'Stamp ke-5 potongan Rp5.000, stamp ke-10 minuman gratis. Daftarnya gratis: tekan tombol di atas meja.',
    action: 'Buka kartuku',
  },
  {
    id: 'telescope',
    name: 'Windstronout',
    line: 'Planetarium virtual',
    text: 'Planetarium berkubah 12 meter. Rebahan di karpet tebal, bersandar di undakannya, redupkan lampunya, dan lihat langit malam Pangkep di atasmu. Geser untuk melihat sekeliling.',
    action: 'Lihat langit',
  },
];
