'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  Compass,
  Lightbulb,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { GalleryApi } from './scene';
import styles from './sky-console.module.css';
import { evening, nextPeak, noon, SHOWERS } from './sky-guide';
import { SEATS } from './sky-seats';
import type { Shelf, SkyState } from './sky-show';

const day = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }),
  clock = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    minute: '2-digit',
  });
const MINUTE = 60000,
  DAY = 1440 * MINUTE;
const SHELVES: [Shelf, string][] = [
  ['body', 'Planet'],
  ['moon', 'Satelit'],
  ['figure', 'Rasi'],
];

/** The carpet from above: every place can be pressed. */
function SeatMap({ seat, onSeat }: { seat: number | null; onSeat: (i: number) => void }) {
  return (
    <div className={styles.seats} role="group" aria-label="Denah tempat duduk">
      <svg viewBox="-6.2 -6.2 12.4 12.4" aria-hidden>
        <circle r="6" />
        <path d="M-1.25 5.87V2.6M1.25 5.87V2.6" />
        {[2.77, 4.37].map((r) => {
          const x = 1.25,
            y = Math.sqrt(r * r - x * x);
          return <path key={r} d={`M${x} ${y}A${r} ${r} 0 1 0 ${-x} ${y}`} />;
        })}
        {/* The stairs: up from the door, and to the rows on the left and the right. */}
        {[3.7, 4.1, 4.5, 4.9, 5.3].map((y) => (
          <path key={y} className={styles.step} d={`M-1.25 ${y}h2.5`} />
        ))}
        {[-1, 1].map((side) =>
          [2, 2.3, 2.6, 3.6, 3.9, 4.2].map((x) => (
            <path key={side * x} className={styles.step} d={`M${side * x} -.45v.9`} />
          )),
        )}
        <circle r=".56" className={styles.lens} />
        <circle r=".22" className={styles.lens} />
      </svg>
      <span className={styles.north}>Utara</span>
      <span className={styles.entry}>Pintu</span>
      {SEATS.map((one, i) => (
        <button
          key={one.id}
          type="button"
          aria-pressed={i === seat}
          aria-label={one.name}
          title={one.name}
          style={{ left: `${50 + one.x * 8.06}%`, top: `${50 + one.z * 8.06}%` }}
          onClick={() => onSeat(i)}
        />
      ))}
    </div>
  );
}

/** On entering the planetarium: first a place on the carpet, then the show. */
export function SeatChooser({
  seat,
  back,
  onSeat,
  onStart,
  onLeave,
}: {
  seat: number | null;
  back: string;
  onSeat: (i: number) => void;
  onStart: () => void;
  onLeave: () => void;
}) {
  return (
    <section className={styles.chooser} aria-labelledby="sky-room">
      <h2 id="sky-room">Windstronout</h2>
      <p aria-live="polite">
        {seat === null
          ? 'Planetarium berkubah 12 meter. Pilih tempat dudukmu di karpet.'
          : `${SEATS[seat].name}. Geser untuk melihat sekeliling.`}
      </p>
      <SeatMap seat={seat} onSeat={onSeat} />
      <div className={styles.row}>
        <button type="button" className={styles.start} onClick={onStart}>
          Mulai pertunjukan
        </button>
        <button type="button" className={styles.plain} onClick={onLeave}>
          <ArrowLeft size={18} /> {back}
        </button>
      </div>
    </section>
  );
}

/** The day over Pangkep as an arc from noon to noon, with the hour hanging on it. */
function Hours({ time, onTime }: { time: number; onTime: (minutes: number) => void }) {
  const at = Math.floor((time - noon(time)) / MINUTE),
    t = at / 1440,
    /** The arc runs from 52 at its ends to 10 in the middle. */
    high = (u: number) => 10 + 42 * (2 * u - 1) ** 2;
  return (
    <div className={styles.hours}>
      <svg viewBox="0 0 1000 64" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="sky-day">
            <stop offset="0" stopColor="#ffd9a0" stopOpacity=".75" />
            <stop offset=".25" stopColor="#ff9d6b" stopOpacity=".85" />
            <stop offset=".3" stopColor="#8fb4ff" />
            <stop offset=".7" stopColor="#8fb4ff" />
            <stop offset=".75" stopColor="#ff9d6b" stopOpacity=".85" />
            <stop offset="1" stopColor="#ffd9a0" stopOpacity=".75" />
          </linearGradient>
        </defs>
        <path d="M0 52Q500 -32 1000 52" stroke="url(#sky-day)" />
        {Array.from({ length: 23 }, (_, i) => {
          const u = (i + 1) / 24;
          return (
            <path
              key={i}
              className={styles.tick}
              d={`M${u * 1000} ${high(u) + 4}v${(i + 1) % 3 ? 4 : 8}`}
            />
          );
        })}
      </svg>
      {[15, 18, 21, 0, 3, 6, 9].map((h, i) => (
        <span
          key={h}
          data-minor={i % 2 ? undefined : true}
          style={{ left: `${(i + 1) * 12.5}%`, top: high((i + 1) / 8) + 15 }}
        >
          {String(h).padStart(2, '0')}
        </span>
      ))}
      <input
        type="range"
        min={0}
        max={1439}
        step={1}
        value={at}
        aria-label="Jam"
        aria-valuetext={clock.format(time)}
        onChange={(e) => onTime(+e.target.value)}
      />
      <i style={{ left: `${t * 100}%`, top: high(t) }} />
    </div>
  );
}

type Panel = 'find' | 'meteor' | 'view' | 'seat' | null;

const PANELS = {
  find: 'Katalog langit',
  meteor: 'Hujan meteor',
  view: 'Tampilan',
  seat: 'Tempat duduk',
};

/** The desk of the planetarium: tells about the sky, finds things in it and turns it in time. */
export default function SkyConsole({
  api,
  seat,
  onSeat,
  onLights,
}: {
  api: GalleryApi | null;
  seat: number;
  onSeat: (i: number) => void;
  onLights: () => void;
}) {
  const guide = api?.sky,
    [sky, setSky] = useState<SkyState | null>(null),
    [panel, setPanel] = useState<Panel>(null),
    [shelf, setShelf] = useState<Shelf>('body'),
    [text, setText] = useState(''),
    [told, setTold] = useState<string | null>(null),
    /** The showers of the year; the one that comes next stands first. */
    [coming, setComing] = useState(SHOWERS),
    [idle, setIdle] = useState(false),
    [long, setLong] = useState(false),
    tale = useRef<HTMLParagraphElement>(null),
    title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!guide) return;
    const read = () => setSky(guide.state()),
      first = window.setTimeout(read, 0),
      timer = window.setInterval(read, 200);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [guide]);
  // Left alone, the controls step back so that only the sky remains.
  useEffect(() => {
    let timer = 0;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 6000);
    };
    wake();
    const all = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const;
    all.forEach((name) => addEventListener(name, wake, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      all.forEach((name) => removeEventListener(name, wake));
    };
  }, []);
  useEffect(() => {
    if (!panel) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setPanel(null);
    addEventListener('keydown', close);
    return () => removeEventListener('keydown', close);
  }, [panel]);
  const chosen = sky?.selected ?? null,
    tour = sky?.tour ?? null,
    shower = sky?.shower ?? null,
    ready = !!sky?.ready && !!sky.time,
    // The list follows the sky from hour to hour, not from blink to blink.
    hour = Math.floor((sky?.time ?? 0) / (20 * MINUTE)),
    found = useMemo(
      () =>
        !guide || panel !== 'find' || !hour
          ? []
          : text.trim()
            ? guide.find(text)
            : guide.shelf(shelf),
      [guide, panel, text, shelf, hour],
    ),
    toggle = (one: Panel) => setPanel((now) => (now === one ? null : one)),
    choose = (id: string) => {
      guide?.select(id);
      if (innerWidth < 900) setPanel(null);
    },
    open = told === chosen?.id,
    id = chosen?.id;
  // Only a story that does not fit asks to be opened.
  useEffect(() => {
    const check = () => {
      const el = tale.current;
      if (el && !el.dataset.open) setLong(el.scrollHeight > el.clientHeight + 2);
    };
    const timer = window.setTimeout(check, 0);
    addEventListener('resize', check);
    return () => {
      window.clearTimeout(timer);
      removeEventListener('resize', check);
    };
  }, [id]);

  return (
    <section
      className={styles.sky}
      aria-labelledby="sky-name"
      data-idle={(idle && !panel) || undefined}
      data-panel={panel || undefined}
    >
      {ready && (
        <div className={styles.date}>
          <button
            type="button"
            aria-label="Hari sebelumnya"
            onClick={() => guide!.goTo(sky!.time - DAY, true)}
          >
            <ArrowLeft size={16} />
          </button>
          <p>
            <b>{clock.format(sky!.time)}</b> {day.format(sky!.time)}
          </p>
          <button
            type="button"
            aria-label="Hari berikutnya"
            onClick={() => guide!.goTo(sky!.time + DAY, true)}
          >
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      <div className={styles.caption} data-near={chosen && chosen.round !== null ? '' : undefined}>
        <h2 id="sky-name" ref={title} tabIndex={-1} key={chosen?.id ?? shower?.id ?? 'sky'}>
          {chosen?.name ?? shower?.name ?? 'Langit Pangkep'}
        </h2>
        {chosen ? (
          <>
            <p className={styles.facts}>
              {chosen.kind}
              <br />
              {[chosen.where, chosen.more].filter(Boolean).join(', ')}
            </p>
            {chosen.ago && <p className={styles.ago}>{chosen.ago}</p>}
            <p ref={tale} className={styles.story} data-open={open || undefined}>
              {chosen.story}
            </p>
            {(long || open) && (
              <button
                type="button"
                className={styles.more}
                aria-expanded={open}
                onClick={() => setTold(open ? null : chosen.id)}
              >
                {open ? 'Tutup kisahnya' : 'Baca kisahnya'}
              </button>
            )}
            {chosen.zoom !== null && (
              <div className={styles.zoom}>
                <button type="button" aria-label="Perkecil" onClick={() => guide!.zoomBy(-0.12)}>
                  <Minus size={18} />
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(chosen.zoom * 100)}
                  aria-label="Perbesar"
                  aria-valuetext={`${chosen.fill}% kubah`}
                  onChange={(e) => guide!.zoom(+e.target.value / 100)}
                />
                <button type="button" aria-label="Perbesar" onClick={() => guide!.zoomBy(0.12)}>
                  <Plus size={18} />
                </button>
                <span>{chosen.fill}% kubah</span>
              </div>
            )}
            {chosen.round !== null && (
              <div className={styles.tilt}>
                <span>Kelilingi</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={Math.round(chosen.round)}
                  aria-label="Sudut pandang"
                  aria-valuetext={`${Math.round(chosen.round)} derajat`}
                  onChange={(e) => guide!.turnTo(+e.target.value)}
                />
              </div>
            )}
            {chosen.family.length > 0 && (
              <div className={styles.family} role="group" aria-label="Planet dan satelitnya">
                {chosen.type === 'body' && (
                  <button type="button" onClick={() => guide!.moonsOf(chosen.id)}>
                    Semua satelit
                  </button>
                )}
                {chosen.family.map((one) => (
                  <button
                    key={one.id}
                    type="button"
                    aria-pressed={one.id === chosen.id}
                    onClick={() => guide!.select(one.id)}
                  >
                    {one.name}
                  </button>
                ))}
              </div>
            )}
            {chosen.source && <p className={styles.note}>{chosen.source}</p>}
          </>
        ) : shower ? (
          <>
            <p className={styles.facts}>{shower.line}</p>
            <p className={styles.story} data-open>
              {shower.story}
            </p>
            <p className={styles.note}>
              Dipercepat. Aslinya paling banyak satu atau dua per menit.
            </p>
            <div className={styles.row}>
              <button type="button" className={styles.plain} onClick={() => guide!.shower(null)}>
                Hentikan hujan meteor
              </button>
            </div>
          </>
        ) : (
          <p className={styles.story} data-open>
            {ready
              ? 'Geser untuk melihat sekeliling. Tekan planet atau rasi untuk mengenalnya.'
              : 'Lampu sedang diredupkan.'}
          </p>
        )}
        {!chosen && ready && (
          <p className={styles.note}>Cahaya Bima Sakti: ESO/S. Brunier, CC BY 4.0, diolah.</p>
        )}
        {(tour || chosen) && (
          <div className={styles.row}>
            {tour && (
              <>
                <button
                  type="button"
                  className={styles.round}
                  aria-label="Perhentian sebelumnya"
                  onClick={() => guide!.step(-1)}
                >
                  <ArrowLeft size={18} />
                </button>
                <span className={styles.stops}>
                  {tour.stop} dari {tour.of}
                </span>
                <button
                  type="button"
                  className={styles.round}
                  aria-label="Perhentian berikutnya"
                  onClick={() => guide!.step(1)}
                >
                  <ArrowRight size={18} />
                </button>
              </>
            )}
            <button type="button" className={styles.plain} onClick={() => guide!.select(null)}>
              {tour ? 'Jelajahi sendiri' : 'Lihat seluruh langit'}
            </button>
          </div>
        )}
      </div>

      {panel && (
        <div className={styles.panel} role="dialog" aria-label={PANELS[panel]}>
          <header>
            <h3>{PANELS[panel]}</h3>
            <button type="button" aria-label="Tutup" onClick={() => setPanel(null)}>
              <X size={20} />
            </button>
          </header>
          {panel === 'find' && (
            <>
              <label className={styles.search}>
                <Search size={18} aria-hidden />
                <input
                  type="search"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && found.length && choose(found[0].id)}
                  placeholder="Cari nama benda langit"
                  aria-label="Cari nama benda langit"
                />
              </label>
              {!text.trim() && (
                <div className={styles.tabs} role="group" aria-label="Jenis benda langit">
                  {SHELVES.map(([id, name]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={id === shelf}
                      onClick={() => setShelf(id)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <ul className={styles.list}>
                {found.map((one) => (
                  <li key={one.id}>
                    <button
                      type="button"
                      aria-pressed={one.id === chosen?.id}
                      onClick={() => choose(one.id)}
                    >
                      <b>{one.name}</b>
                      <span>{one.kind.replace('Rasi bintang, ', '')}</span>
                      {!one.up && <em>Belum terbit</em>}
                    </button>
                  </li>
                ))}
                {!found.length && <li className={styles.none}>Tidak ditemukan</li>}
              </ul>
            </>
          )}
          {panel === 'meteor' && (
            <ul className={styles.list}>
              {coming.map((one, i) => (
                <li key={one.id}>
                  <button
                    type="button"
                    aria-pressed={one.id === shower?.id}
                    onClick={() => {
                      guide?.shower(one.id);
                      if (innerWidth < 900) setPanel(null);
                    }}
                  >
                    <b>{one.name}</b>
                    <span>Sekitar {one.when}</span>
                    {!i && <em>Berikutnya</em>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {panel === 'view' && sky && (
            <div className={styles.switches}>
              {(
                [
                  ['Garis rasi', sky.lines, () => guide!.draw('lines', !sky.lines)],
                  ['Nama', sky.names, () => guide!.draw('names', !sky.names)],
                  [
                    'Jalur Matahari dan khatulistiwa',
                    sky.grid,
                    () => guide!.draw('grid', !sky.grid),
                  ],
                  ['Putar langit', sky.speed > 1, () => guide!.spin(sky.speed === 1)],
                ] as const
              ).map(([name, on, turn]) => (
                <button key={name} type="button" role="switch" aria-checked={on} onClick={turn}>
                  {name}
                  <i />
                </button>
              ))}
              <div className={styles.row}>
                <button
                  type="button"
                  className={styles.plain}
                  onClick={() => guide!.goTo(Date.now(), true)}
                >
                  Langit sekarang
                </button>
                <button
                  type="button"
                  className={styles.plain}
                  onClick={() => guide!.goTo(evening(Date.now()), true)}
                >
                  Langit malam ini
                </button>
              </div>
            </div>
          )}
          {panel === 'seat' && (
            <>
              <p className={styles.sitting}>{SEATS[seat].name}</p>
              <SeatMap seat={seat} onSeat={onSeat} />
            </>
          )}
        </div>
      )}

      <div className={styles.dock}>
        {ready && (
          <Hours
            time={sky!.time}
            onTime={(minutes) => guide!.goTo(noon(sky!.time) + minutes * MINUTE)}
          />
        )}
        <nav aria-label="Kendali planetarium">
          <button
            type="button"
            aria-pressed={!!tour}
            disabled={!ready}
            onClick={() => (tour ? guide!.select(null) : guide!.guideMe(true))}
          >
            <Compass size={21} /> Tur
          </button>
          <button
            type="button"
            aria-pressed={panel === 'find'}
            disabled={!ready}
            onClick={() => toggle('find')}
          >
            <Search size={21} /> Cari
          </button>
          <button
            type="button"
            aria-pressed={panel === 'meteor' || !!shower}
            disabled={!ready}
            onClick={() => {
              const now = Date.now();
              setComing([...SHOWERS].sort((a, b) => nextPeak(a, now) - nextPeak(b, now)));
              toggle('meteor');
            }}
          >
            <Sparkles size={21} /> Meteor
          </button>
          <button
            type="button"
            aria-pressed={panel === 'view'}
            disabled={!ready}
            onClick={() => toggle('view')}
          >
            <SlidersHorizontal size={21} /> Tampilan
          </button>
          <button type="button" aria-pressed={panel === 'seat'} onClick={() => toggle('seat')}>
            <Armchair size={21} /> Duduk
          </button>
          <button type="button" onClick={onLights}>
            <Lightbulb size={21} /> Lampu
          </button>
        </nav>
      </div>
    </section>
  );
}
