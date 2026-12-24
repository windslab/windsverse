'use client';
// The screen on the post in the library: finds a book of the café's collection and its shelf.
import { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { availabilityText } from '@/lib/library';
import type { PublicBook } from '@/lib/public-books';
import { SECTIONS, sectionOf } from './shelves';
import styles from './gallery.module.css';

export type Found = { books: PublicBook[]; loaded: boolean; error: boolean };

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('id');

export function Finder({
  books,
  loaded,
  error,
  onBook,
  onSection,
  onBack,
}: Found & {
  onBook: (book: PublicBook) => void;
  onSection: (i: number) => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState('');
  const terms = plain(query).split(/\s+/).filter(Boolean),
    hits = useMemo(
      () =>
        books.map((book) => ({
          book,
          at: sectionOf(book.category),
          text: plain([book.title, book.author, book.category].join(' ')),
        })),
      [books],
    ),
    shown = terms.length ? hits.filter((one) => terms.every((t) => one.text.includes(t))) : [];
  return (
    <div className={styles.finder}>
      <label className={styles.search}>
        <Search size={18} />
        <span className={styles.hidden}>Cari judul, penulis, atau genre</span>
        <input
          type="search"
          value={query}
          placeholder="Judul, penulis, atau genre"
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <p className={styles.count} role="status">
        {error && !loaded
          ? 'Koleksi buku belum bisa dimuat. Dicoba lagi sebentar lagi.'
          : !loaded
            ? 'Memuat koleksi…'
            : !terms.length
              ? `${books.length} judul. Atau pilih raknya:`
              : shown.length
                ? `${shown.length} judul ditemukan`
                : 'Tidak ada buku yang cocok. Coba kata lain.'}
      </p>
      <ul className={styles.books}>
        {terms.length
          ? shown.map(({ book, at }) => (
              <li key={book.id}>
                <button type="button" onClick={() => onBook(book)}>
                  <strong>{book.title}</strong>
                  <span>
                    {book.author && book.author + ' · '}Rak {SECTIONS[at].name}
                  </span>
                </button>
              </li>
            ))
          : SECTIONS.map((one, i) => (
              <li key={one.id}>
                <button type="button" onClick={() => onSection(i)}>
                  <strong>{one.name}</strong>
                  <span>{hits.filter(({ at }) => at === i).length} judul</span>
                </button>
              </li>
            ))}
      </ul>
      <div className={styles.actions}>
        <button type="button" className={styles.quiet} onClick={onBack}>
          <ArrowLeft size={18} /> Kembali ke ruangan
        </button>
      </div>
    </div>
  );
}

/** The books of one genre; pressing one brings it forward on its shelf. */
export function ShelfList({
  books,
  loaded,
  section,
  found,
  onBook,
}: Found & { section: number; found: PublicBook | null; onBook: (book: PublicBook) => void }) {
  const own = books.filter((book) => sectionOf(book.category) === section);
  if (!loaded) return null;
  return own.length ? (
    <ul className={styles.books}>
      {own.map((book) => (
        <li key={book.id}>
          <button type="button" aria-pressed={found?.id === book.id} onClick={() => onBook(book)}>
            <strong>{book.title}</strong>
            <span>
              {book.author && book.author + ' · '}
              {availabilityText(book)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  ) : (
    <p className={styles.count}>Belum ada judul di rak ini.</p>
  );
}
