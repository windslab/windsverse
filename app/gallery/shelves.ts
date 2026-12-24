/**
 * Where a book stands in the library of the gallery. Every genre has shelves of its own; a book from
 * the café's collection finds its place by the genres written with it, so new ones need no work.
 */
export type Section = { id: string; name: string; where: string };

const LOW = 'di bawah mezzanine',
  STAIRS = 'di sepanjang tangga',
  HIGH = 'di atas mezzanine';
/** The first three are under the gallery, then six up the stairs, and three on the gallery. */
export const SECTIONS: Section[] = [
  { id: 'anak', name: 'Buku Anak', where: LOW },
  { id: 'sastra', name: 'Sastra & Fiksi', where: LOW },
  { id: 'agama', name: 'Agama & Spiritualitas', where: LOW },
  { id: 'komedi', name: 'Komik & Komedi', where: STAIRS },
  { id: 'misteri', name: 'Misteri & Horor', where: STAIRS },
  { id: 'fantasi', name: 'Fantasi & Petualangan', where: STAIRS },
  { id: 'remaja', name: 'Fiksi Remaja', where: STAIRS },
  { id: 'romansa', name: 'Romansa', where: STAIRS },
  { id: 'biografi', name: 'Biografi & Memoar', where: STAIRS },
  { id: 'sejarah', name: 'Sejarah & Budaya', where: HIGH },
  { id: 'diri', name: 'Diri & Kesehatan', where: HIGH },
  { id: 'pengetahuan', name: 'Pengetahuan & Panduan', where: HIGH },
];

// The genres are typed by hand and a book often has several; the first rule that fits decides.
const RULES: [RegExp, string][] = [
  [/(buku|cerita|bacaan|edukasi)[^,]{0,12} anak/i, 'anak'],
  [/fiksi sejarah|^sastra/i, 'sastra'],
  [/islam(?!i)|agama|religi|tasawuf|sufi/i, 'agama'],
  [/komik|komedi(?! romantis)|humor/i, 'komedi'],
  [/misteri(?! ringan)|horr?or|kriminal|thriller|detektif/i, 'misteri'],
  [/fantasi|fiksi ilmiah|^aksi/i, 'fantasi'],
  [/biografi|memoar/i, 'biografi'],
  [/pengembangan diri|kesehatan|penerimaan diri|motivasi|psikologi populer/i, 'diri'],
  [/remaja|teenlit/i, 'remaja'],
  [/romansa|romantis|romance|lovers/i, 'romansa'],
  [/sejarah|budaya|politik|antropologi/i, 'sejarah'],
  [
    /non-?fiksi|pendidikan|bahasa|bisnis|peternakan|panduan|perjalanan|sains|referensi/i,
    'pengetahuan',
  ],
];

export function sectionOf(category: string) {
  const id = RULES.find(([rule]) => rule.test(category.trim()))?.[1] ?? 'sastra';
  return SECTIONS.findIndex((one) => one.id === id);
}
