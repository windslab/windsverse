'use client';
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { HOUSE_PHOTOS } from '../gallery/album';
import styles from './site.module.css';

/** What the place looks like: the café's own photos, and the words printed on its menu. */
export function Corners() {
  const [open, setOpen] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null),
    strip = useRef<HTMLDivElement>(null);
  const slide = (way: 1 | -1) =>
    strip.current?.scrollBy({ left: way * strip.current.clientWidth * 0.7, behavior: 'smooth' });
  const turn = (way: 1 | -1) =>
    setOpen((i) => (i + way + HOUSE_PHOTOS.length) % HOUSE_PHOTOS.length);
  return (
    <section className={styles.corners} aria-labelledby="judul-suasana">
      <div className={styles.poem}>
        <img
          src="/gallery/book/cover.webp?v=1"
          alt="Lukisan bar dan teleskop Winds Space di sampul buku menu"
          loading="lazy"
        />
        <blockquote>
          <p>sebuah gerak panjang</p>
          <p>yang menolak runtuh</p>
          <p>yang memilih hidup</p>
          <p>sekali lagi</p>
          <p>dan lagi.</p>
          <footer>winds, dari sampul buku menu kami</footer>
        </blockquote>
      </div>
      <div className={styles.blockHead}>
        <h2 id="judul-suasana">Suasana</h2>
        <div className={styles.arrows}>
          <button type="button" aria-label="Foto sebelumnya" onClick={() => slide(-1)}>
            <ChevronLeft size={20} />
          </button>
          <button type="button" aria-label="Foto berikutnya" onClick={() => slide(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className={styles.strip} ref={strip}>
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
