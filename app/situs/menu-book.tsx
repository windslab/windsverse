'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { bookPages, type Category, type Product } from '../gallery/menu-pages';
import type { BookStage } from './book-stage';
import type { PublicData } from './site';
import { clamp01, smooth } from './day';
import { useScroll, useStage } from './motion';
import styles from './site.module.css';

const SHEETS = 6;

/** The café's menu book in 3D: scrolling opens it, a finger or the arrows turn its leaves. */
export function MenuBook({ data }: { data: PublicData | null }) {
  const section = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    arrived = useRef(0);
  const [place, setPlace] = useState({ leaf: 0, side: 1 }),
    [shown, setShown] = useState<'wait' | 'on' | 'none'>('wait');
  const pages = useMemo(
    () =>
      data ? bookPages(data.categories as Category[], data.products as unknown as Product[]) : [],
    [data],
  );
  const note = (made: BookStage) => setPlace({ leaf: made.leaf, side: made.side });
  const follow = (made: BookStage, p: number) => {
    made.arrive(smooth(0.02, 0.4, p));
    if (p > 0.5 && !made.leaf) made.turn(1);
    else if (p < 0.34 && made.leaf) made.turn(0);
    else return;
    note(made);
  };
  const stage = useStage<BookStage>(
    canvas,
    async (el, reduced) => (await import('./book-stage')).bookStage(el, reduced),
    (made) => {
      made.fill(pages);
      made.resize();
      follow(made, arrived.current);
      setShown('on');
    },
    () => setShown('none'),
  );
  useEffect(() => stage.current?.fill(pages), [pages, stage]);
  useScroll(section, 'pass', (p) => {
    // From coming in at the bottom until it stands still, and a little further.
    const box = section.current;
    if (!box) return;
    const vh = innerHeight,
      in_ = clamp01((p * (vh + box.offsetHeight)) / (vh * 1.7));
    arrived.current = in_;
    box.style.setProperty('--p', in_.toFixed(4));
    if (stage.current) follow(stage.current, in_);
  });

  const step = (by: 1 | -1) => {
    const made = stage.current;
    if (!made) return;
    made.step(by);
    note(made);
  };
  const held = useRef<{ id: number; x: number; y: number; by: number } | null>(null);
  const first = place.leaf === 0,
    last = place.leaf === SHEETS + 1;
  if (shown === 'none') return null;
  return (
    <section className={styles.book} ref={section} aria-label="Buku menu">
      <div className={styles.bookStick}>
        <p className={styles.bookName} aria-hidden>
          <span>Buku</span> <span>menu</span>
        </p>
        <canvas
          ref={canvas}
          tabIndex={0}
          role="img"
          aria-label="Buku menu Winds Space. Tekan panah kiri atau kanan untuk membalik halaman. Daftar lengkapnya ada di bagian berikutnya."
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') step(1);
            if (e.key === 'ArrowLeft') step(-1);
          }}
          onPointerDown={(e) => {
            held.current = { id: e.pointerId, x: e.clientX, y: e.clientY, by: 0 };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect(),
              made = stage.current,
              h = held.current;
            made?.lean(
              ((e.clientX - box.left) / box.width) * 2 - 1,
              ((e.clientY - box.top) / box.height) * 2 - 1,
            );
            if (h?.id !== e.pointerId || !made) return;
            h.by = (e.clientX - h.x) / Math.min(box.width * 0.7, 620);
            // On a phone a swipe may only go to the other page, without a leaf to turn.
            if (!made.narrow && Math.abs(h.by) > 0.02) made.drag(Math.max(-1, Math.min(1, h.by)));
          }}
          onPointerUp={(e) => {
            const h = held.current,
              made = stage.current,
              box = e.currentTarget.getBoundingClientRect();
            held.current = null;
            if (!h || !made) return;
            made.drop();
            if (Math.abs(h.by) > 0.12) step(h.by < 0 ? 1 : -1);
            else if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 8) {
              const hit = made.hit(
                (e.clientX - box.left) / box.width,
                (e.clientY - box.top) / box.height,
              );
              if (hit) step(made.narrow && made.leaf ? 1 : hit);
            }
          }}
          onPointerCancel={() => {
            held.current = null;
            stage.current?.drop();
          }}
        />
        <div className={styles.bookBar}>
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            disabled={first}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={22} />
          </button>
          <p aria-live="polite">
            {first ? 'Tekan bukunya untuk membuka' : 'Geser atau tekan halamannya'}
          </p>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            disabled={last}
            onClick={() => step(1)}
          >
            <ChevronRight size={22} />
          </button>
        </div>
      </div>
    </section>
  );
}
