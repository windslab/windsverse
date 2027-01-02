import test from 'node:test';
import assert from 'node:assert/strict';
import { drinkKind, drinksFor } from '../lib/drink-picker';
import { cafeDay, cafeHour } from '../lib/hours';

const categories = [
    { id: 'ice', name: 'Ice Coffee' },
    { id: 'hotc', name: 'Hot Coffee' },
    { id: 'milk', name: 'Milk Base' },
    { id: 'hot', name: 'Hot Series' },
    { id: 'snack', name: 'Snack & Food' },
  ],
  drink = (id: string, name: string, category: string, more = {}) => ({
    id,
    name,
    category,
    image: '/x.webp',
    status: 'tersedia',
    ...more,
  }),
  menu = [
    drink('aren', 'Iced Coffee Aren', 'ice'),
    drink('gone', 'Iced Americano', 'ice', { status: 'habis' }),
    drink('kopi', 'Hot Mochacino', 'hotc'),
    drink('shot', 'Espresso (extra shot)', 'hotc', { image: '' }),
    drink('taro', 'Taro', 'milk'),
    drink('milo', 'Hot Milo', 'hot'),
    drink('bakso', 'Bakso Goreng', 'snack'),
  ],
  ids = (coffee: boolean, hot: boolean) =>
    drinksFor(menu, categories, { coffee, hot }).map((p) => p.id);

test('a guest is only offered drinks that fit both answers and can be made', () => {
  assert.deepEqual(ids(true, false), ['aren']);
  assert.deepEqual(ids(true, true), ['kopi']);
  assert.deepEqual(ids(false, false), ['taro']);
  assert.deepEqual(ids(false, true), ['milo']);
  assert.equal(drinkKind(menu[6], 'Snack & Food').drink, false);
});
test('the clock of the page is the clock at the café', () => {
  const evening = new Date('2027-01-02T10:30:00Z'); // 18.30 WITA on a Saturday
  assert.equal(cafeHour(evening), 18.5);
  assert.equal(cafeDay(evening), 'sabtu');
  assert.equal(cafeDay(new Date('2027-01-02T17:00:00Z')), 'minggu');
});
