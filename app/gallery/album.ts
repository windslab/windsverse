import type { Memoir } from '@/lib/memoir-types';

/** The café's own photos: they play in the Memoirs room until the owner has put up enough. */
const HOUSE = [
  'Taman di halaman',
  'Teleskop di bawah jendela atap',
  'Halaman depan',
  'Dinding tata surya',
  'Bangku di bawah pohon',
  'Tanaman dalam pot',
  'Jendela bar',
  'Meja di halaman',
  'Sudut bar',
  'Barisan tanaman',
];
// Uploaded pictures first; past this many of them the house photos make room.
const ENOUGH = 20;

export const HOUSE_PHOTOS: Memoir[] = HOUSE.map((title, i) => ({
  id: 'winds-' + (i + 1),
  type: 'photo',
  title,
  src: `/gallery/memoirs/${i + 1}.webp?v=1`,
  thumb: `/gallery/memoirs/${i + 1}-s.webp?v=1`,
}));

/** What the televisions play, and what hangs between them. */
export function programme(items: Memoir[]) {
  const reel = items.filter((one) => one.type !== 'painting'),
    art = items.filter((one) => one.type === 'painting');
  // Paintings beyond the frames on the wall are shown on the televisions.
  return {
    reel: [...reel, ...art.slice(FRAMES), ...(reel.length < ENOUGH ? HOUSE_PHOTOS : [])],
    art: art.slice(0, FRAMES),
  };
}
/** How many paintings the walls have room for. */
export const FRAMES = 6;
