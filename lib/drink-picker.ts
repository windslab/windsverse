import type { Row } from './model';

/** What a drink is, read from the name of its category and its own name. */
export function drinkKind(product: Row, category: string) {
  return {
    drink: !/snack|food|makan|camilan/i.test(category),
    hot: /\bhot\b|panas/i.test(category + ' ' + product.name),
    coffee: /coffee|kopi|americano|mochac/i.test(category + ' ' + product.name),
  };
}

/** The drinks that fit a guest's two answers. Only ones with a picture: water and extra shots have none. */
export function drinksFor(
  products: Row[],
  categories: Row[],
  want: { coffee: boolean; hot: boolean },
): Row[] {
  const names = new Map(categories.map((c) => [c.id, String(c.name)]));
  return products.filter((p) => {
    const kind = drinkKind(p, names.get(p.category) || '');
    return (
      kind.drink &&
      !!p.image &&
      p.status === 'tersedia' &&
      kind.coffee === want.coffee &&
      kind.hot === want.hot
    );
  });
}

/** One of them by chance. */
export const anyOf = <T>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
