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
export const SHELF = 110;
export const isShelf = (i: number | null): i is number => i !== null && i >= SHELF;

/** What a piece is called in the address, and which piece belongs to an address. */
export const pieceId = (i: number) =>
  i === BOOK
    ? BOOK_ID
    : i === DISPLAY
      ? DISPLAY_ID
      : i === MONITOR
        ? 'cari'
        : i === HISTORY
          ? 'sejarah'
          : isShelf(i)
            ? 'rak-' + SECTIONS[i - SHELF].id
            : PIECES[i].id;
export const pieceAt = (room: string, id: string | undefined): number | null => {
  const all =
      room === 'menu'
        ? [...PIECES.keys(), BOOK, DISPLAY]
        : room === 'library'
          ? [MONITOR, HISTORY, ...SECTIONS.map((_, i) => SHELF + i)]
          : [],
    at = all.find((i) => pieceId(i) === id);
  return at ?? null;
};
