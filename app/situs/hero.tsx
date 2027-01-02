'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Moon, Navigation, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import type { Row } from '@/lib/model';
import { hoursRange, openDays } from '@/lib/hours';
import type { CafeStage } from './cafe-stage';
import { clockText, dayAt, FIRST, isNight, LAST, mood } from './day';
import { useScroll, useStage } from './motion';
import styles from './site.module.css';

const css = (c: number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
/** The sky of the whole day, for the track of the slider. */
const TRACK = Array.from({ length: 19 }, (_, i) => {
  const d = dayAt(FIRST + i);
  return css(d.top.map((v, k) => (v + d.low[k]) / 2));
}).join(', ');
const PAPER: Record<string, [number, number, number]> = {
  day: [250 / 255, 249 / 255, 245 / 255],
  night: [18 / 255, 20 / 255, 17 / 255],
};
/** What one is looking at, from the left side to the right. */
const SIDES = ['Halaman', 'Depan', 'Lantai atas'];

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
    section = useRef<HTMLElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    sides = useRef<HTMLOListElement>(null),
    view = useRef({ scrolled: 0, dragged: 0 });
  const [shown, setShown] = useState<'wait' | 'on' | 'photo'>('wait'),
    [playing, setPlaying] = useState(false);
  const night = isNight(at),
    d = dayAt(at),
    slid = at < 5.5 ? LAST : Math.max(FIRST, at);

  const aim = (stage: CafeStage | null) => {
    const { scrolled, dragged } = view.current,
      turn = Math.max(-1, Math.min(1, -0.62 + scrolled * 1.62 + dragged));
    stage?.turnTo(turn);
    stage?.setAside(1 - scrolled * 3.2);
    const list = sides.current;
    if (!list) return;
    list.style.setProperty('--turn', ((turn + 1) / 2).toFixed(3));
    const here = turn < -0.34 ? 0 : turn < 0.34 ? 1 : 2;
    [...list.children].forEach((one, i) => one.toggleAttribute('data-here', i === here));
  };
  const stage = useStage<CafeStage>(
    canvas,
    async (el, reduced) => (await import('./cafe-stage')).cafeStage(el, reduced),
    (made) => {
      made.setHour(at);
      made.setGround(PAPER[night ? 'night' : 'day']);
      aim(made);
      setShown('on');
    },
    () => setShown('photo'),
  );
  useEffect(() => {
    stage.current?.setHour(at);
    stage.current?.setGround(PAPER[night ? 'night' : 'day']);
  }, [at, night, stage]);
  useScroll(section, 'pin', (p) => {
    view.current.scrolled = p;
    section.current?.style.setProperty('--p', p.toFixed(4));
    aim(stage.current);
  });

  // A whole day in twelve seconds.
  const slide = useRef(onSlide);
  useEffect(() => {
    slide.current = onSlide;
  });
  useEffect(() => {
    if (!playing) return;
    let hour = slid >= LAST - 0.1 ? FIRST : slid,
      last = performance.now(),
      loop = requestAnimationFrame(function step(t) {
        hour += ((t - last) / 1000) * 1.5;
        last = t;
        slide.current(Math.min(LAST, hour));
        if (hour >= LAST) setPlaying(false);
        else loop = requestAnimationFrame(step);
      });
    return () => cancelAnimationFrame(loop);
    // (Starts from where the slider stood when the button was pressed.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  // Sideways one walks round the café; up and down still scrolls the page.
  const held = useRef<{ id: number; x: number; from: number } | null>(null);
  return (
    <section className={styles.hero} ref={section} aria-labelledby="judul">
      <div className={styles.scene}>
        <div
          className={styles.air}
          style={{ background: `linear-gradient(${css(d.top)}, ${css(d.low)} 62%, var(--ground))` }}
        />
        <canvas
          ref={canvas}
          className={styles.cafe}
          data-on={shown === 'on' || undefined}
          role="img"
          aria-label="Kafe Winds Space dalam 3D. Geser ke samping untuk melihat sisi lainnya."
          onPointerDown={(e) => {
            held.current = { id: e.pointerId, x: e.clientX, from: view.current.dragged };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const h = held.current;
            if (h?.id !== e.pointerId) return;
            view.current.dragged = Math.max(
              -1.8,
              Math.min(1.8, h.from - ((e.clientX - h.x) / innerWidth) * 2.2),
            );
            aim(stage.current);
          }}
          onPointerUp={() => (held.current = null)}
          onPointerCancel={() => (held.current = null)}
        />
        {shown === 'photo' && (
          <img
            className={styles.cafePhoto}
            src={night ? '/situs/bar-malam.webp?v=1' : '/gallery/memoirs/7.webp?v=1'}
            alt="Bar Winds Space"
          />
        )}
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
        <div className={styles.hours}>
          <ol className={styles.sides} ref={sides} aria-hidden>
            {SIDES.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ol>
          <button
            type="button"
            className={styles.play}
            aria-label={playing ? 'Hentikan' : 'Putar satu hari, dari pagi sampai malam'}
            onClick={() => setPlaying(!playing)}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div>
            <p>
              <strong>{clockText(at)}</strong> <span>{mood(at)}</span>
              {!following && !playing && (
                <button type="button" onClick={() => onSlide(null)}>
                  <RotateCcw size={14} aria-hidden /> Jam sekarang, {clockText(now)}
                </button>
              )}
            </p>
            <label
              style={
                { '--at': (slid - FIRST) / (LAST - FIRST), '--track': TRACK } as React.CSSProperties
              }
            >
              <input
                type="range"
                min={FIRST}
                max={LAST}
                step={0.05}
                value={slid}
                aria-label="Geser jam untuk melihat kafe dari pagi sampai malam"
                aria-valuetext={'Pukul ' + clockText(slid)}
                onChange={(e) => {
                  setPlaying(false);
                  onSlide(Number(e.target.value));
                }}
              />
              <i aria-hidden>{night ? <Moon size={17} /> : <Sun size={17} />}</i>
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
