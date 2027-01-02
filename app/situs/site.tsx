'use client';
// The café's website: what there is to drink, what there is to read, the member card, and how to
// get here. It follows the clock at the café: light by day, dark once the lamps in the bar are on.
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Coffee, IdCard, MapPin, Moon, Sun } from 'lucide-react';
import type { Row } from '@/lib/model';
import type { PublicBook } from '@/lib/public-books';
import { cafeDay, cafeHour, openNow } from '@/lib/hours';
import { Hero } from './hero';
import { MenuBoard } from './menu-board';
import { Shelf } from './shelf';
import { Stamps } from './stamps';
import { Have, Photos, Poem, Ticker } from './corners';
import { MenuBook } from './menu-book';
import { isNight } from './day';
import { useMotion } from './motion';
import { Visit } from './visit';
import styles from './site.module.css';

export type PublicData = {
  settings: Row[];
  categories: Row[];
  products: Row[];
  books: PublicBook[];
  bestSellers: (Row & { rank: number })[];
};

const LINKS = [
  ['#menu', 'Menu', Coffee],
  ['#buku', 'Buku', BookOpen],
  ['#member', 'Member', IdCard],
  ['#lokasi', 'Lokasi', MapPin],
] as const;

export default function Site({
  first,
  hour,
  day,
}: {
  first: PublicData | null;
  hour: number;
  day: string;
}) {
  const [data, setData] = useState(first),
    [failed, setFailed] = useState(false),
    [clock, setClock] = useState(hour),
    [today, setToday] = useState(day),
    // The hour the guest slid to; null follows the clock.
    [chosen, setChosen] = useState<number | null>(null);
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/public', { cache: 'no-store' });
      if (!res.ok) throw Error();
      setData(await res.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    const now = first ? 0 : window.setTimeout(load, 0);
    const timer = setInterval(() => {
      setClock(cafeHour());
      setToday(cafeDay());
      if (!document.hidden) void load();
    }, 60_000);
    return () => {
      clearTimeout(now);
      clearInterval(timer);
    };
  }, [first, load]);

  const page = useRef<HTMLDivElement>(null),
    [here, setHere] = useState(''),
    [away, setAway] = useState(false);
  useMotion(page);
  // Which part one is in, for the bars at the top and bottom.
  useEffect(() => {
    const mark = () => {
      const middle = innerHeight * 0.45;
      setAway(scrollY > innerHeight * 0.5);
      setHere(
        LINKS.findLast(([href]) => {
          const part = document.querySelector(href);
          return part && part.getBoundingClientRect().top < middle;
        })?.[0] || '',
      );
    };
    mark();
    addEventListener('scroll', mark, { passive: true });
    return () => removeEventListener('scroll', mark);
  }, []);

  const at = chosen ?? clock,
    night = isNight(at),
    profile: Row = data?.settings?.[0] || { id: '' },
    open = data ? openNow(profile) : null;
  return (
    <div className={styles.site} ref={page} data-night={night || undefined}>
      <a className={styles.skip} href="#menu">
        Langsung ke menu
      </a>
      <header className={styles.head} data-away={away || undefined}>
        <a href="#atas" className={styles.logo} aria-label="Winds Space, ke atas" />
        <nav className={styles.links} aria-label="Bagian halaman">
          {LINKS.map(([href, name]) => (
            <a key={href} href={href} aria-current={here === href || undefined}>
              {name}
            </a>
          ))}
        </nav>
        {open !== null && (
          <span className={styles.status} data-open={open || undefined}>
            {open ? 'Buka sekarang' : 'Sedang tutup'}
          </span>
        )}
        <button
          type="button"
          className={styles.light}
          aria-label={night ? 'Ganti ke tampilan siang' : 'Ganti ke tampilan malam'}
          onClick={() => setChosen(night ? 13 : 20)}
        >
          {night ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </header>
      <main id="atas">
        <Hero
          profile={profile}
          at={at}
          now={clock}
          following={chosen === null}
          onSlide={setChosen}
        />
        <Ticker
          names={(data?.products || [])
            .filter((p) => p.image)
            .slice(0, 18)
            .map((p) => p.name)}
          cups={(data?.bestSellers || []).map((p) => p.image).filter(Boolean)}
        />
        <Poem />
        <MenuBook data={data} />
        <MenuBoard data={data} failed={failed} onRetry={load} />
        <Have />
        <Photos />
        <Shelf books={data?.books || []} />
        <Stamps />
        <Visit profile={profile} today={today} />
      </main>
      <footer className={styles.foot}>
        <span className={styles.logo} role="img" aria-label="Winds Space" data-move="arrive" />
        <div>
          <p>© {new Date().getFullYear()} Winds Space, Pangkep</p>
          <a href="/login">Area staf</a>
        </div>
      </footer>
      <nav className={styles.thumb} aria-label="Pintasan">
        {LINKS.map(([href, name, Icon]) => (
          <a key={href} href={href} aria-current={here === href || undefined}>
            <Icon size={20} aria-hidden />
            {name}
          </a>
        ))}
      </nav>
    </div>
  );
}
