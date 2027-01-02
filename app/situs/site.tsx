'use client';
// The café's website: what there is to drink, what there is to read, the member card, and how to
// get here. It follows the clock at the café: light by day, dark once the lamps in the bar are on.
import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Coffee, IdCard, MapPin, Moon, Sun } from 'lucide-react';
import type { Row } from '@/lib/model';
import type { PublicBook } from '@/lib/public-books';
import { cafeDay, cafeHour, openNow } from '@/lib/hours';
import { Hero } from './hero';
import { MenuBoard } from './menu-board';
import { Shelf } from './shelf';
import { Stamps } from './stamps';
import { Corners } from './corners';
import { Visit } from './visit';
import styles from './site.module.css';

export type PublicData = {
  settings: Row[];
  categories: Row[];
  products: Row[];
  books: PublicBook[];
  bestSellers: (Row & { rank: number })[];
};

/** From here on the lamps are on and the page is dark. */
const DUSK = 18,
  DAWN = 6;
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

  const at = chosen ?? clock,
    night = at >= DUSK || at < DAWN,
    profile: Row = data?.settings?.[0] || { id: '' },
    open = data ? openNow(profile) : null;
  return (
    <div className={styles.site} data-night={night || undefined}>
      <a className={styles.skip} href="#menu">
        Langsung ke menu
      </a>
      <header className={styles.head}>
        <a href="#atas" className={styles.logo} aria-label="Winds Space, ke atas" />
        <nav className={styles.links} aria-label="Bagian halaman">
          {LINKS.map(([href, name]) => (
            <a key={href} href={href}>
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
        <MenuBoard data={data} failed={failed} onRetry={load} />
        <Corners />
        <Shelf books={data?.books || []} />
        <Stamps />
        <Visit profile={profile} today={today} />
      </main>
      <footer className={styles.foot}>
        <span className={styles.logo} role="img" aria-label="Winds Space" />
        <p>
          © {new Date().getFullYear()} Winds Space{profile.address ? ', Pangkep' : ''}
        </p>
        <a href="/login">Area staf</a>
      </footer>
      <nav className={styles.thumb} aria-label="Pintasan">
        {LINKS.map(([href, name, Icon]) => (
          <a key={href} href={href}>
            <Icon size={20} aria-hidden />
            {name}
          </a>
        ))}
      </nav>
    </div>
  );
}
