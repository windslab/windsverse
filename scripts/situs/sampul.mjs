// Small copies of the book covers for the front page (the uploaded ones weigh about 300 KB each).
// Run after adding books: node scripts/situs/sampul.mjs. A book without a small copy shows its upload.
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const SITE = 'https://windsverse.com',
  OUT = 'public/situs/buku/';
const { books } = await (await fetch(SITE + '/api/public?books=1')).json(),
  waiting = books.map((b) => b.image?.match(/^\/api\/files\/([a-f0-9-]{36})$/)?.[1]).filter(Boolean);
const work = async () => {
  for (let id = waiting.pop(); id; id = waiting.pop()) {
    if (existsSync(OUT + id + '.webp')) continue;
    const res = await fetch(`${SITE}/api/files/${id}`);
    if (!res.ok) continue;
    await sharp(Buffer.from(await res.arrayBuffer()))
      .rotate()
      .resize(264, 392, { fit: 'cover' })
      .webp({ quality: 74 })
      .toFile(OUT + id + '.webp');
  }
};
await Promise.all(Array.from({ length: 6 }, work));
const made = readdirSync(OUT).map((name) => name.replace('.webp', '')).sort();
writeFileSync('app/situs/covers.json', JSON.stringify(made, null, 2) + '\n');
console.log(made.length + ' sampul');
