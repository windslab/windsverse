import { PIECES } from './pieces';

// What is printed in the menu book: the café's own menu, shared out over its six sheets.

export type Product = { name: string; price: number; status: string; category?: string };
export type Category = { id: string; name: string };
type Item = { name: string; price: number | null; note?: string; out: boolean };
type Group = { name: string; items: Item[] };
export type BookPage = { title: string; groups: Group[] };

/** The drawings the pages are printed on; the drinks without coffee share the middle ones. */
export const SHEETS = 6;
const OTHERS = SHEETS - 3;

const item = (p: Product): Item => ({
  name: p.name.trim().replace(/\s+/g, ' '),
  price: p.price,
  out: p.status !== 'tersedia',
});
/** Lines a group takes, its heading included. */
const lines = (groups: Group[]) => groups.reduce((n, g) => n + g.items.length + 1.6, 0);

/** Shares the groups out in their own order, so that the fullest page is as empty as possible. */
function share(groups: Group[], pages: number): Group[][] {
  if (pages === 1) return [groups];
  let best: Group[][] = [],
    least = Infinity;
  for (let cut = 1; cut <= groups.length - pages + 1; cut++) {
    const all = [groups.slice(0, cut), ...share(groups.slice(cut), pages - 1)],
      most = Math.max(...all.map(lines));
    if (most < least) [best, least] = [all, most];
  }
  return best;
}

export function bookPages(categories: Category[], products: Product[]): BookPage[] {
  const groups = categories
      .map((c) => ({
        name: c.name.trim(),
        items: products.filter((p) => p.category === c.id).map(item),
      }))
      .filter((g) => g.items.length),
    isFood = (g: Group) => /snack|food|makan|camilan/i.test(g.name),
    isCoffee = (g: Group) => !isFood(g) && /coffee|kopi/i.test(g.name),
    others = groups.filter((g) => !isFood(g) && !isCoffee(g));
  // Too few kinds of drinks for the pages there are: the longest runs on over the next one.
  while (others.length < OTHERS) {
    const long = others.reduce((a, b) => (b.items.length > a.items.length ? b : a), {
      name: '',
      items: [],
    } as Group);
    if (long.items.length < 2) break;
    const half = Math.ceil(long.items.length / 2);
    others.splice(
      others.indexOf(long),
      1,
      { name: long.name, items: long.items.slice(0, half) },
      { name: long.name, items: long.items.slice(half) },
    );
  }
  while (others.length < OTHERS) others.push({ name: '', items: [] });
  return [
    {
      title: 'Best Seller',
      groups: [
        {
          name: '',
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
      ],
    },
    { title: 'Coffee', groups: groups.filter(isCoffee) },
    ...share(others, OTHERS).map((g) => ({ title: 'Non Coffee', groups: g })),
    { title: 'Snack & Food', groups: groups.filter(isFood) },
  ];
}
