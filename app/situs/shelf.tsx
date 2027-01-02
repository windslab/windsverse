'use client';
import { useRef, useState } from 'react';
import { Search, Shuffle } from 'lucide-react';
import { anyOf } from '@/lib/drink-picker';
import { availabilityText } from '@/lib/library';
import type { PublicBook } from '@/lib/public-books';
import made from './covers.json';
import { Rise } from './words';
import styles from './site.module.css';

const SMALL = new Set(made);
/** The small copy of a cover where there is one (scripts/situs/sampul.mjs), else the upload itself. */
const coverOf = (image: string) => {
  const id = image.split('/').pop() || '';
  return SMALL.has(id) ? `/situs/buku/${id}.webp?v=1` : image;
};

/** The books one can read at the café: search them, or have one pulled from the shelf. */
export function Shelf({ books }: { books: PublicBook[] }) {
  const [query, setQuery] = useState(''),
    [picked, setPicked] = useState<string | null>(null);
  const row = useRef<HTMLDivElement>(null);
  if (!books.length) return null;
  const term = query.trim().toLocaleLowerCase('id'),
    shown = books.filter((b) =>
      [b.title, b.author, b.category].some((v) => v?.toLocaleLowerCase('id').includes(term)),
    ),
    book = shown.find((b) => b.id === picked) || null;

  const pull = () => {
    const from = shown.filter((b) => b.availability === 'tersedia' && b.id !== picked);
    const one = anyOf(from);
    if (!one) return;
    setPicked(one.id);
    const shelf = row.current,
      cover = shelf?.querySelector<HTMLElement>(`[data-id="${CSS.escape(one.id)}"]`);
    if (shelf && cover)
      shelf.scrollTo({
        left: cover.offsetLeft - shelf.clientWidth / 2 + cover.offsetWidth / 2,
        behavior: 'smooth',
      });
  };
  return (
    <section className={styles.block} id="buku" aria-labelledby="judul-buku">
      <div className={styles.blockHead}>
        <Rise id="judul-buku" text={books.length + ' buku untuk dibaca di sini'} />
      </div>
      <div className={styles.find}>
        <label>
          <Search size={18} aria-hidden />
          <input
            type="search"
            placeholder="Cari judul, penulis, atau kategori"
            aria-label="Cari buku"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button type="button" className={styles.primary} onClick={pull}>
          <Shuffle size={17} aria-hidden /> Ambilkan satu
        </button>
      </div>
      <div className={styles.shelf} ref={row} data-move="arrive">
        {shown.map((b, i) => (
          <button
            key={b.id}
            type="button"
            data-id={b.id}
            style={{ '--i': Math.min(i, 9) / 10 } as React.CSSProperties}
            aria-pressed={b.id === picked}
            aria-label={b.title + (b.author ? ', ' + b.author : '')}
            onClick={() => setPicked(b.id === picked ? null : b.id)}
          >
            <span>{b.title}</span>
            {b.image && <img src={coverOf(b.image)} alt="" loading="lazy" />}
          </button>
        ))}
        {!shown.length && <p className={styles.note}>Tidak ada buku yang cocok. Coba kata lain.</p>}
      </div>
      <div className={styles.about} aria-live="polite">
        {book ? (
          <>
            <h3>{book.title}</h3>
            <p>
              {[book.author, book.category].filter(Boolean).join(' · ')}
              {book.synopsis && <span>{book.synopsis}</span>}
            </p>
            <p>
              {book.shelfLocation && <b>{book.shelfLocation}</b>} {availabilityText(book)}
            </p>
          </>
        ) : (
          <p>
            {term ? shown.length + ' buku cocok. ' : ''}Tekan sampulnya untuk tahu letak raknya.
          </p>
        )}
      </div>
    </section>
  );
}
