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
