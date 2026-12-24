import { SHEETS } from './menu-leaf';
import { PIECES } from './pieces';

// What is printed in the menu book: the café's own menu, one kind on every page. Both sides of a
// sheet are used, so an open book shows two kinds side by side, in the order of the café's menu.

export type Product = { name: string; price: number; status: string; category?: string };
export type Category = { id: string; name: string };
export type Item = { name: string; price: number | null; note?: string; out: boolean };
export type Motif =
  | 'star'
  | 'iced'
  | 'cup'
  | 'lemon'
  | 'cocoa'
  | 'milk'
  | 'kettle'
  | 'shake'
  | 'berry'
  | 'skewer'
  | 'telescope'
  | 'scorpion';
export type BookPage = {
  /** A small line over the title: what kind of page this is. */
  over: string;
  title: string;
  items: Item[];
  motif: Motif;
};

/** Pages one can look at: both sides of every sheet, and the sky inside the back cover. */
export const FACES = SHEETS * 2 + 1;
/** Room for kinds of the menu: not the first page, nor the last two. */
const KINDS = SHEETS * 2 - 2;

const MOTIFS: [RegExp, Motif][] = [
  [/snack|food|makan|camilan/i, 'skewer'],
  [/hot.*(coffee|kopi)|kopi panas/i, 'cup'],
  [/coffee|kopi/i, 'iced'],
  [/hot|panas/i, 'kettle'],
  [/choco|cokelat|coklat/i, 'cocoa'],
  [/shake/i, 'shake'],
  [/yogh?urt/i, 'berry'],
  [/milk|susu/i, 'milk'],
  [/fresh|tea|teh|segar/i, 'lemon'],
];
const item = (p: Product): Item => ({
  name: p.name.trim().replace(/\s+/g, ' '),
  price: p.price,
  out: p.status !== 'tersedia',
});

/** The pages in reading order: the front of the first sheet, its back, the front of the next… */
export function bookPages(categories: Category[], products: Product[], motto = ''): BookPage[] {
  const pages: BookPage[] = categories
    .map((c) => {
      const title = c.name.trim(),
        motif = MOTIFS.find(([kind]) => kind.test(title))?.[1] ?? 'star';
      return {
        over: motif === 'skewer' ? 'Camilan' : /cup|iced/.test(motif) ? 'Coffee' : 'Non Coffee',
        title,
        items: products.filter((p) => p.category === c.id).map(item),
        motif,
      };
    })
    .filter((page) => page.items.length);
  // More kinds than pages: the two shortest neighbours share one.
  while (pages.length > KINDS) {
    let at = 0;
    for (let i = 1; i < pages.length - 1; i++)
      if (
        pages[i].items.length + pages[i + 1].items.length <
        pages[at].items.length + pages[at + 1].items.length
      )
        at = i;
    const [a, b] = pages.slice(at, at + 2);
    pages.splice(at, 2, {
      ...a,
      title: `${a.title} & ${b.title}`,
      items: [...a.items, ...b.items],
    });
  }
  // Fewer: a plate with a drawing takes the free page, just before the last kind.
  while (pages.length && pages.length < KINDS)
    pages.splice(pages.length - 1, 0, {
      over: motto,
      title: 'Winds Space',
      items: [],
      motif: 'telescope',
    });
  return [
    {
      over: 'Paling disukai',
      title: 'Best Seller',
      motif: 'star',
      items: PIECES.map((one) => {
        const p = products.find((q) => one.find.test(q.name.trim()));
        return {
          name: one.name,
          price: p?.price ?? null,
          note: one.line,
          out: !!p && p.status !== 'tersedia',
        };
      }),
    },
    ...pages,
    {
      over: 'Lahir di bawah rasi Scorpio',
      title: 'Winds Space',
      items: [],
      motif: 'scorpion',
    },
    { over: '', title: 'Rasi Scorpio', items: [], motif: 'star' },
  ];
}
