'use client';
import { ArrowDown, Navigation } from 'lucide-react';
import type { Row } from '@/lib/model';
import { hoursRange, openDays } from '@/lib/hours';
import styles from './site.module.css';

const FROM = 10,
  TO = 24;
const clockText = (at: number) => {
  const minutes = Math.round(at * 60);
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') + '.' + String(minutes % 60).padStart(2, '0')
  );
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mood = (at: number) =>
  at < 6 || at >= 22
    ? 'Malam sudah larut.'
    : at < 15
      ? 'Halaman masih terang.'
      : at < 17.25
        ? 'Matahari mulai turun.'
        : at < 18.5
          ? 'Lampu bar mulai menyala.'
          : 'Halaman sudah gelap, bar masih terang.';

export function Hero({
  profile,
  at,
  now,
  following,
  onSlide,
}: {
  profile: Row;
  at: number;
  now: number;
  following: boolean;
  onSlide: (at: number | null) => void;
}) {
  const hours = hoursRange(profile),
    dark = at < 6 ? 1 : smooth(16.75, 18.75, at),
    // The low sun just before dusk.
    gold = smooth(15, 17.25, at) * (1 - smooth(17.5, 18.75, at)),
    slid = Math.min(TO, Math.max(FROM, at < 6 ? TO : at));
  return (
    <section className={styles.hero} aria-labelledby="judul">
      <div className={styles.heroCopy}>
        <h1 id="judul">Kopi, buku, dan halaman hijau di Pangkep.</h1>
        {hours && (
          <p>
            Buka {hours} WITA. {openDays(profile)}.
          </p>
        )}
        <div className={styles.actions}>
          <a className={styles.primary} href="#menu">
            Lihat menu <ArrowDown size={18} aria-hidden />
          </a>
          {profile.mapsUrl && (
            <a
              className={styles.second}
              href={profile.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={17} aria-hidden /> Petunjuk arah
            </a>
          )}
        </div>
      </div>
      <div className={styles.bar}>
        <div className={styles.barView}>
          <img
            src="/gallery/memoirs/7.webp?v=1"
            alt="Jendela bar Winds Space dengan deretan tanaman pot"
            width={960}
            height={1200}
            fetchPriority="high"
          />
          <img src="/situs/bar-malam.webp?v=1" alt="" style={{ opacity: dark }} />
          <i style={{ opacity: gold * 0.5 }} />
        </div>
        <div className={styles.hours}>
          <p>
            <strong>{clockText(at)}</strong> {mood(at)}
          </p>
          <input
            type="range"
            min={FROM}
            max={TO}
            step={0.25}
            value={slid}
            aria-label="Geser jam untuk melihat suasana bar"
            aria-valuetext={'Pukul ' + clockText(slid)}
            style={{ '--at': (slid - FROM) / (TO - FROM) } as React.CSSProperties}
            onChange={(e) => onSlide(Number(e.target.value))}
          />
          {following ? (
            <small>Geser jamnya</small>
          ) : (
            <button type="button" onClick={() => onSlide(null)}>
              Kembali ke jam sekarang, {clockText(now)}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
