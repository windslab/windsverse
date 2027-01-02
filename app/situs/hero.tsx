'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Minus, Navigation, Orbit, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import type { Row } from '@/lib/model';
import { hoursRange, openDays } from '@/lib/hours';
import type { CafeStage } from './cafe-stage';
import { clockText, FIRST, isNight, LAST, mood } from './day';
import { calm, useStage } from './motion';
import styles from './site.module.css';

const PAPER: Record<string, [number, number, number]> = {
  day: [250 / 255, 249 / 255, 245 / 255],
  night: [18 / 255, 20 / 255, 17 / 255],
};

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
    canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState<'wait' | 'on' | 'photo'>('wait'),
    [playing, setPlaying] = useState(false),
    [walking, setWalking] = useState(true),
    [near, setNear] = useState(false);
  const night = isNight(at),
    slid = at < 5.5 ? LAST : Math.max(FIRST, at);

  const stage = useStage<CafeStage>(
    canvas,
    async (el, reduced) => (await import('./cafe-stage')).cafeStage(el, reduced),
    (made) => {
      made.setHour(at);
      made.setGround(PAPER[night ? 'night' : 'day']);
      if (calm()) setWalking(false);
      setShown('on');
    },
    () => setShown('photo'),
  );
  useEffect(() => {
    stage.current?.setHour(at);
    stage.current?.setGround(PAPER[night ? 'night' : 'day']);
  }, [at, night, stage]);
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

  const zoom = (by: number, x?: number, y?: number) => {
    const to = stage.current?.zoomBy(by, x, y) ?? 1;
    setNear(to > 1.05);
  };
  const home = () => {
    stage.current?.home();
    setNear(false);
  };
  const walk = (on: boolean) => {
    setWalking(on);
    stage.current?.setWalking(on);
  };
  /** A spot on the screen as the camera counts it: -1 to 1 both ways. */
  const spot = (x: number, y: number): [number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    return [((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2];
  };

  // The wheel scrolls the page as always. A pinch (or ctrl with the wheel) comes closer, and once
  // close the wheel does too. React's own wheel listener could not hold the page still.
  const act = useRef({ zoom, spot, near });
  useEffect(() => {
    act.current = { zoom, spot, near };
  });
  useEffect(() => {
    const el = canvas.current!;
    let last = 0;
    const wheel = (e: WheelEvent) => {
      const { zoom, spot, near } = act.current;
      if (!e.ctrlKey && !near) return;
      e.preventDefault();
      // The spot is chosen when the movement begins, not with every step of it.
      const fresh = e.timeStamp - last > 250;
      last = e.timeStamp;
      const by = Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.003));
      if (fresh && by > 1) zoom(by, ...spot(e.clientX, e.clientY));
      else zoom(by);
    };
    const two = (e: TouchEvent) => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault();
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('touchmove', two, { passive: false });
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('touchmove', two);
    };
  }, []);

  // One finger walks round, two fingers come closer and shift what one looks at.
  const fingers = useRef(new Map<number, { x: number; y: number }>()),
    moved = useRef(0);
  const lift = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId);
    if (!fingers.current.size) stage.current?.hold(false);
  };
  return (
    <section className={styles.hero} aria-labelledby="judul" data-near={near || undefined}>
      <div className={styles.scene}>
        <canvas
          ref={canvas}
          className={styles.cafe}
          data-on={shown === 'on' || undefined}
          role="img"
          aria-label="Kafe Winds Space dalam 3D. Geser untuk memutar, cubit atau ketuk dua kali untuk mendekat."
          onPointerDown={(e) => {
            if (!fingers.current.size) moved.current = 0;
            fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            e.currentTarget.setPointerCapture(e.pointerId);
            stage.current?.hold(true);
          }}
          onPointerMove={(e) => {
            const all = fingers.current,
              was = all.get(e.pointerId);
            if (!was) return;
            const dx = e.clientX - was.x,
              dy = e.clientY - was.y,
              { clientWidth: w, clientHeight: h } = e.currentTarget;
            all.set(e.pointerId, { x: e.clientX, y: e.clientY });
            moved.current += Math.abs(dx) + Math.abs(dy);
            const other = [...all].find(([id]) => id !== e.pointerId)?.[1];
            if (other) {
              const before = Math.hypot(was.x - other.x, was.y - other.y),
                after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
              if (before > 8)
                zoom(
                  after / before,
                  ...(near ? [] : spot((e.clientX + other.x) / 2, (e.clientY + other.y) / 2)),
                );
              stage.current?.shift(dx / 2 / w, dy / 2 / h);
            } else if (e.shiftKey) stage.current?.shift(dx / w, dy / h);
            else stage.current?.drag(dx / w, dy / h);
          }}
          onPointerUp={lift}
          onPointerCancel={lift}
          onDoubleClick={(e) => {
            if (moved.current < 12) zoom(2.4, ...spot(e.clientX, e.clientY));
          }}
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
        {shown === 'on' && (
          <div className={styles.lens} role="group" aria-label="Tampilan kafe 3D">
            {near && (
              <button type="button" aria-label="Kembali ke seluruh kafe" onClick={home}>
                <X size={19} aria-hidden />
              </button>
            )}
            <button type="button" aria-label="Perbesar" onClick={() => zoom(1.6)}>
              <Plus size={19} aria-hidden />
            </button>
            {near && (
              <button type="button" aria-label="Perkecil" onClick={() => zoom(1 / 1.6)}>
                <Minus size={19} aria-hidden />
              </button>
            )}
            <button
              type="button"
              aria-label="Putar kafe otomatis"
              aria-pressed={walking}
              onClick={() => walk(!walking)}
            >
              <Orbit size={19} aria-hidden />
            </button>
          </div>
        )}
        <div className={styles.hours}>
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
            <label style={{ '--at': (slid - FIRST) / (LAST - FIRST) } as React.CSSProperties}>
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
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
