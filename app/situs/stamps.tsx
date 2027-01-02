'use client';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { ArrowRight } from 'lucide-react';
import { useScroll } from './motion';
import { Rise } from './words';
import styles from './site.module.css';

const MemberDialog = dynamic(() => import('../member/member-dialog'), { ssr: false });
const TOTAL = 10;

const Leaf = () => (
  <svg viewBox="0 0 32 32" aria-hidden>
    <path
      d="M15 27C14 19 15 14 18 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path d="M17 12C10 11 8 7 9 2c5 2 8 5 8 10Z" fill="currentColor" />
    <path d="M17 16c2-6 7-8 12-7-1 5-6 8-12 7Z" fill="currentColor" />
  </svg>
);

/** The card leans towards the pointer. */
const tilt = (e: React.PointerEvent<HTMLElement>) => {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
  e.currentTarget.style.setProperty('--y', ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
};
const rest = (e: React.PointerEvent<HTMLElement>) => {
  e.currentTarget.style.setProperty('--x', '0');
  e.currentTarget.style.setProperty('--y', '0');
};

/** The stamp card to try out: press a visit and see what it brings. */
export function Stamps() {
  const section = useRef<HTMLElement>(null),
    touched = useRef(false);
  const [count, setCount] = useState(3),
    [card, setCard] = useState(false);
  // The card is stamped as one scrolls past, until the guest presses a stamp.
  useScroll(section, 'pass', (p) => {
    if (!touched.current) setCount(Math.max(1, Math.min(TOTAL, Math.round((p - 0.3) * 26))));
  });
  const left = (count < 5 ? 5 : TOTAL) - count;
  return (
    <section className={styles.member} id="member" ref={section} aria-labelledby="judul-member">
      <div>
        <Rise id="judul-member" text="Kunjungan kesepuluh, minumannya gratis." />
        <p>
          Kartu member tidak dipungut biaya. Satu stamp per hari, untuk pembelian minimal satu
          minuman atau makanan mulai Rp15.000.
        </p>
        <div className={styles.actions}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- next/link cannot prefetch here */}
          <a className={styles.primary} href="/member/daftar">
            Daftar member <ArrowRight size={18} aria-hidden />
          </a>
          <button type="button" className={styles.second} onClick={() => setCard(true)}>
            Buka kartuku
          </button>
        </div>
      </div>
      <div className={styles.card} data-move="arrive" onPointerMove={tilt} onPointerLeave={rest}>
        <div className={styles.cardTop}>
          <span className={styles.logo} aria-hidden />
          <span>Contoh kartu</span>
        </div>
        <div className={styles.stamps} role="group" aria-label="Coba isi kartunya">
          {Array.from({ length: TOTAL }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              data-on={n <= count || undefined}
              aria-pressed={n === count}
              aria-label={'Kunjungan ke-' + n}
              onClick={() => {
                touched.current = true;
                setCount(n);
              }}
            >
              {n <= count ? <Leaf /> : n === 5 ? 'Rp5rb' : n === TOTAL ? 'Gratis' : n}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {count === 5
            ? 'Stamp ke-5: potongan Rp5.000.'
            : count === TOTAL
              ? 'Stamp ke-10: satu minuman gratis, pilih yang mana saja.'
              : `Stamp ke-${count}. ${left} lagi untuk ${count < 5 ? 'potongan Rp5.000' : 'minuman gratis'}.`}
        </p>
      </div>
      {/* Outside this page's own styles: the dialog has its own. */}
      {card && createPortal(<MemberDialog onClose={() => setCard(false)} />, document.body)}
    </section>
  );
}
