'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { HOUSE_PHOTOS } from '../gallery/album';
import { useScroll } from './motion';
import { Rise } from './words';
import styles from './site.module.css';

const POEM = [
  'sebuah gerak panjang',
  'yang menolak runtuh',
  'yang memilih hidup',
  'sekali lagi',
  'dan lagi.',
];
const WORDS = POEM.join(' ').split(' ').length;

/** The words on the cover of the menu: they are inked in as one scrolls. */
export function Poem() {
  return (
    <section className={styles.poem} aria-label="Puisi">
      <blockquote data-move="pass">
        {POEM.map((line, i) => {
          const before = POEM.slice(0, i).join(' ').split(' ').filter(Boolean).length;
          return (
            <p key={line}>
              {line.split(' ').map((word, k) => (
                <span key={k} style={{ '--i': (before + k) / WORDS } as React.CSSProperties}>
                  {word}{' '}
                </span>
              ))}
            </p>
          );
        })}
        <footer>winds, dari sampul buku menu kami</footer>
      </blockquote>
    </section>
  );
}

const HAVE = [
  ['WiFi dan colokan', 'Bawa laptop atau sekadar mengisi daya HP. Dua-duanya ada.', 8],
  ['Tempat parkir', 'Kendaraanmu bisa diparkir di sini selama kamu duduk.', 3],
  ['Buku dan teleskop', 'Ambil buku dari raknya, atau lihat teleskop di sudut tata surya.', 2],
] as const;

/** What one finds here: cards that come to lie on top of each other. */
export function Have() {
  return (
    <section className={styles.have} aria-labelledby="judul-ada">
      <div className={styles.blockHead}>
        <Rise id="judul-ada" text="Betah lama-lama di sini" />
      </div>
      <ul>
        {HAVE.map(([name, text, photo], i) => (
          <li key={name} data-move="cover" style={{ '--i': i } as React.CSSProperties}>
            <div>
              <div>
                <h3>{name}</h3>
                <p>{text}</p>
              </div>
              <img src={HOUSE_PHOTOS[photo - 1].src} alt="" loading="lazy" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The café's own photos: they slide past sideways while the page stands still. */
export function Photos() {
  const [open, setOpen] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null),
    section = useRef<HTMLElement>(null),
    rail = useRef<HTMLDivElement>(null);
  useScroll(section, 'pin', (p) => {
    const row = rail.current;
    if (!row || row.parentElement?.scrollWidth === undefined) return;
    row.style.translate = -p * Math.max(0, row.scrollWidth - innerWidth) + 'px 0';
  });
  // The section is as tall as the row is long, so that it moves as fast as the page would.
  useEffect(() => {
    const fit = () => {
      const long = Math.max(0, (rail.current?.scrollWidth || 0) - innerWidth);
      section.current?.style.setProperty('--long', Math.round(long * 0.8) + 'px');
    };
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  const turn = (way: 1 | -1) =>
    setOpen((i) => (i + way + HOUSE_PHOTOS.length) % HOUSE_PHOTOS.length);
  return (
    <section className={styles.photos} ref={section} aria-labelledby="judul-suasana">
      <div>
        <div className={styles.blockHead}>
          <Rise id="judul-suasana" text="Suasana siang hari" />
        </div>
        <div className={styles.rail} ref={rail}>
          {HOUSE_PHOTOS.map((photo, i) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => {
                setOpen(i);
                dialog.current?.showModal();
              }}
            >
              <img src={photo.src} alt="" width={960} height={1200} loading="lazy" />
              <span>{photo.title}</span>
            </button>
          ))}
        </div>
      </div>
      <dialog
        ref={dialog}
        className={styles.photo}
        aria-label="Foto Winds Space"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') turn(1);
          if (e.key === 'ArrowLeft') turn(-1);
        }}
      >
        <img src={HOUSE_PHOTOS[open].src} alt={HOUSE_PHOTOS[open].title} loading="lazy" />
        <div>
          <button type="button" aria-label="Foto sebelumnya" onClick={() => turn(-1)}>
            <ChevronLeft size={20} />
          </button>
          <p>{HOUSE_PHOTOS[open].title}</p>
          <button type="button" aria-label="Foto berikutnya" onClick={() => turn(1)}>
            <ChevronRight size={20} />
          </button>
          <button type="button" aria-label="Tutup foto" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
      </dialog>
    </section>
  );
}

/** Two rows of what is on the menu, moving against each other as one scrolls. */
export function Ticker({ names, cups }: { names: string[]; cups: string[] }) {
  if (names.length < 6) return null;
  const half = Math.ceil(names.length / 2);
  return (
    <div className={styles.ticker} data-move="pass" aria-hidden>
      {[names.slice(0, half), names.slice(half)].map((row, r) => (
        <p key={r}>
          {row.map((name, i) => (
            <span key={name}>
              {name}
              {cups.length > 0 && i % 2 === 0 && (
                <img src={cups[(i / 2 + r * 3) % cups.length]} alt="" loading="lazy" />
              )}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
