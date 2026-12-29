'use client';
// The front page: a door, a hall, and a room for every feature. The 3D picture is only the view;
// every room, button and piece of information is ordinary HTML on top of it, so it also works
// with a keyboard, a screen reader, or on a device that cannot draw the gallery.
import { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft, ArrowRight, LogOut, MapPin, ReceiptText, Search, Star } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { EMPTY_CAFE_ACTIVITY, type CafeActivity } from '@/lib/cafe-activity';
import { hoursRange, openNow } from '@/lib/hours';
import { availabilityText } from '@/lib/library';
import { money } from '@/lib/model';
import type { PublicBook } from '@/lib/public-books';
import LocationSection from '../location-section';
import { reviewLink } from '../review-button';
import TrackOrder from '../track-order';
import type { GalleryApi } from './scene';
import { SHEETS } from './menu-leaf';
import { bookPages, type Category, type Product } from './menu-pages';
import { Finder, ShelfList } from './finder';
import JoinScreen from './join';
import {
  CAMS,
  camAt,
  CCTV,
  GIFT,
  giftAt,
  GIFTS,
  CARPET,
  SHOW,
  SIGNUP,
  FUJI,
  LUNA,
  onStage,
  TABLET,
  BOOK,
  BOOK_ID,
  PIECES,
  DISPLAY,
  DISPLAY_ID,
  HISTORY,
  ALBUM,
  ART,
  isMemoir,
  isShelf,
  MONITOR,
  pieceAt,
  pieceId,
  SHELF,
} from './pieces';
import { SECTIONS, sectionOf } from './shelves';
import { programme } from './album';
import type { Memoir } from '@/lib/memoir-types';
import { STORY } from './story';
import SkyConsole, { SeatChooser } from './sky-console';
import { FIRST_SEAT } from './sky-seats';
import { ROOMS, type RoomId } from './rooms';
import LunaTour from './luna-tour';
import type { LunaState } from './wander';
import styles from './gallery.module.css';

const CafeScene = dynamic(() => import('../scene-3d'), {
  ssr: false,
  loading: () => <p className={styles.cafeLoading}>Memuat…</p>,
});
import { TOKEN_KEY } from '../member/card';
import type { MusicRemote, MusicState } from '../noisegasm';
import { unpack, type Notes } from '@/lib/rhythm';
const PublicLibrary = dynamic(() => import('../public-library'), { ssr: false });
const VintageCamera = dynamic(() => import('../vintage-camera'), { ssr: false });
const Noisegasm = dynamic(() => import('../noisegasm'), { ssr: false });
const MemberDialog = dynamic(() => import('../member/member-dialog'), { ssr: false });

const SEEN = 'winds-gallery-room';
const CLOSED = { open: false, tv: 0, explore: 0 };
const mark = () => ({ ...history.state, gallery: true });
type Sheet = 'track' | 'place' | null;
const LAST = ROOMS.length - 1;
/** The stop before the first room: at the round door, seen from inside. */
const EXIT = -1;
export default function Gallery() {
  const canvas = useRef<HTMLCanvasElement>(null),
    api = useRef<GalleryApi | null>(null);
  // First the closed door can be seen, and once everything behind it stands, one can go in.
  const [fronted, setFronted] = useState(false),
    [ready, setReady] = useState(false),
    // What was pressed before that.
    [chosen, setChosen] = useState<'luna' | 'quick' | null>(null),
    [hall, setHall] = useState<GalleryApi | null>(null),
    [failed, setFailed] = useState(false),
    [opened, setOpened] = useState(false),
    [arriving, setArriving] = useState(false),
    [leaving, setLeaving] = useState(false),
    // On the way through a doorway: the words wait until the hall is out of sight.
    [entering, setEntering] = useState(false),
    [stop, setStop] = useState(0),
    // Exploring with Luna: waiting for her, walking with her, and what she is doing.
    [calling, setCalling] = useState(false),
    [touring, setTouring] = useState(false),
    [luna, setLuna] = useState<LunaState | null>(null),
    [inside, setInside] = useState<number | null>(null),
    // What the guest is looking at closely on the menu table.
    [piece, setPiece] = useState<number | null>(null),
    [sheet, setSheet] = useState<Sheet>(null),
    [feature, setFeature] = useState<RoomId | null>(null),
    [cafe, setCafe] = useState(CLOSED),
    [diving, setDiving] = useState(false),
    [music, setMusic] = useState<MusicState | null>(null);
  const remote = useRef<MusicRemote>(null);
  const [seat, setSeat] = useState(FIRST_SEAT);
  const [books, setBooks] = useState<PublicBook[]>([]),
    [loaded, setLoaded] = useState(false),
    [unread, setUnread] = useState(false),
    // The book someone looked for, brought forward on its shelf.
    [found, setFound] = useState<PublicBook | null>(null);
  // What plays and hangs in the Memoirs room, and what the television in front of the guest shows.
  const [memoirs, setMemoirs] = useState<Memoir[] | null>(null),
    [channel, setChannel] = useState(0),
    album = useMemo(() => programme(memoirs || []), [memoirs]);
  const [profile, setProfile] = useState<any>(null),
    [products, setProducts] = useState<Product[]>([]),
    [categories, setCategories] = useState<Category[]>([]),
    // The leaf of the menu book that lies on top; 0 is its cover.
    [leaf, setLeaf] = useState(0),
    // The page of it in view on a phone (-1 left, 1 right), or 0 when both are.
    [activity, setActivity] = useState<CafeActivity>(EMPTY_CAFE_ACTIVITY);
  // What the scene needs to know if it finishes loading after the guest already moved on.
  const now = useRef({ opened, stop, inside, piece, touring });
  now.current = { opened, stop, inside, piece, touring };

  const passing = useRef(0),
    sinking = useRef(0);
  useEffect(() => () => window.clearTimeout(passing.current), []);

  const open = useCallback((at = 0, atOnce = false) => {
    setOpened(true);
    setStop(at);
    setArriving(!atOnce);
    api.current?.open(at, atOnce);
  }, []);
  const walk = useCallback((to: number) => {
    const next = Math.max(EXIT, Math.min(LAST, to));
    setStop(next);
    api.current?.walkTo(next);
  }, []);
  const wentOut = useCallback(() => {
    setLeaving(false);
    setOpened(false);
    setStop(0);
    try {
      sessionStorage.removeItem(SEEN);
    } catch {}
  }, []);
  const goOut = useCallback(() => {
    setLeaving(true);
    api.current?.exit();
  }, []);
  const tour = useCallback(async () => {
    setCalling(true);
    const came = await api.current?.explore(true);
    setCalling(false);
    // Without her the door still opens.
    if (!came) return void (now.current.opened || open());
    setTouring(true);
    setOpened(true);
    setArriving(false);
  }, [open]);
  /** One way in or the other: at once, or as soon as the rooms are ready. */
  const choose = useCallback(
    (way: 'luna' | 'quick') => {
      if (!ready) return setChosen(way);
      if (way === 'luna') void tour();
      else open();
    },
    [ready, tour, open],
  );
  useEffect(() => {
    if (!ready || !chosen) return;
    const soon = setTimeout(() => {
      setChosen(null);
      choose(chosen);
    });
    return () => clearTimeout(soon);
  }, [ready, chosen, choose]);
  /** On without Luna, from where she is. */
  const quick = useCallback(() => {
    setTouring(false);
    void api.current?.explore(false);
  }, []);
  const step = useCallback((i: number | null) => {
    if (i !== null) {
      setLeaving(false);
      setOpened(true);
      if (!now.current.opened) api.current?.open(i);
      setStop(i);
    }
    if (i !== null && now.current.inside === null && now.current.opened) {
      setEntering(true);
      window.clearTimeout(passing.current);
      passing.current = window.setTimeout(
        () => setEntering(false),
        now.current.touring ? 1900 : 3300,
      );
    }
    if (i === null) setEntering(false);
    setInside(i);
    setPiece(null);
    api.current?.enter(i);
  }, []);
  const show = useCallback((i: number | null, key?: string) => {
    setPiece(i);
    // Along the shelves the book that was found stays behind on its own.
    if (!key) setFound(null);
    if (i !== BOOK) setLeaf(0);
    api.current?.look(i, key);
  }, []);
  const turn = useCallback((by: -1 | 1) => api.current?.read(by), []);
  // A piece has its own address too (#menu/aren): Back returns to the table first.
  const look = useCallback(
    (i: number | null, key?: string) => {
      if (i === null && history.state?.piece) return history.back();
      const { inside: at, piece: before } = now.current;
      if (at === null) return;
      const room = '#' + ROOMS[at].id;
      if (i === null) history.replaceState(history.state, '', room);
      else if (before === null || (before === DISPLAY && i < PIECES.length))
        history.pushState({ ...mark(), piece: true }, '', room + '/' + pieceId(i));
      else history.replaceState(history.state, '', room + '/' + pieceId(i));
      show(i, key);
    },
    [show],
  );
  // Rooms are places in the address (#library, and #library/buka once something in it is open),
  // so the phone's own Back button leaves the feature, then the room, and only then the site.
  const enter = useCallback(
    (i: number) => {
      setSheet(null);
      const at = '#' + ROOMS[i].id;
      if (now.current.inside === null) history.pushState(mark(), '', at);
      else history.replaceState(history.state, '', at);
      step(i);
    },
    [step],
  );
  const leave = useCallback(() => {
    if (history.state?.gallery) history.back();
    else {
      history.replaceState(history.state, '', location.pathname);
      step(null);
    }
  }, [step]);
  const shut = useCallback(() => {
    clearTimeout(sinking.current);
    setDiving(false);
    setFeature(null);
    setCafe(CLOSED);
  }, []);
  useEffect(() => {
    const sync = () => {
      const [id, more] = location.hash.slice(1).split('/'),
        i = ROOMS.findIndex((r) => r.id === id);
      // Back to the room or to one of its pieces: whatever was open closes.
      if (more !== 'buka') shut();
      if ((i < 0 ? null : i) !== now.current.inside) step(i < 0 ? null : i);
      show(pieceAt(id, more));
    };
    // A link straight to a room, or the way back from the menu page.
    if (location.hash.endsWith('/buka'))
      history.replaceState(history.state, '', location.hash.replace('/buka', ''));
    sync();
    addEventListener('popstate', sync);
    return () => removeEventListener('popstate', sync);
  }, [show, shut, step]);
  /** The tablet on the piano: one steps up to it and the music starts; pressed again it pauses. */
  const press = () => {
    if (now.current.piece === TABLET) return remote.current?.toggle();
    look(TABLET);
    remote.current?.play();
  };
  /** Lies down on a place in the planetarium. */
  const sit = (i: number) => {
    api.current?.sit(i);
    setSeat(i);
    if (piece !== SHOW) look(CARPET);
  };
  // From where Luna lies one looks up at the sky from the same place.
  const wanted = useRef<number | null>(null);
  useEffect(() => {
    if (inside === null || wanted.current === null) return;
    const i = wanted.current;
    wanted.current = null;
    api.current?.sit(i);
    setSeat(i);
    look(CARPET);
  }, [inside, look]);
  const events = useRef({ enter, open, goOut, wentOut, press, sit });
  events.current = { enter, open, goOut, wentOut, press, sit };

  useEffect(() => {
    let alive = true;
    // Coming back from the menu page: the door is still open, at the room they left from.
    try {
      const saved = sessionStorage.getItem(SEEN);
      if (saved !== null && !location.hash) {
        const at = Math.max(0, Math.min(LAST, Number(saved) || 0));
        now.current = { ...now.current, opened: true, stop: at };
        setOpened(true);
        setStop(at);
      }
    } catch {}
    // (A link straight to a room has opened the door too, in the effect above.)
    const returning = now.current.opened || !!location.hash;
    void (async () => {
      try {
        const { createGallery } = await import('./scene');
        if (!alive || !canvas.current) return;
        const made = await createGallery(
          canvas.current,
          {
            onPick: (target) =>
              target !== 'door'
                ? events.current.enter(target)
                : now.current.opened
                  ? events.current.goOut()
                  : events.current.open(),
            onOut: () => events.current.wentOut(),
            // The hall's buttons wait until the guest has walked through the door.
            onArrived: () => setArriving(false),
            onStop: setStop,
            onPiece: (i) => (i === TABLET ? events.current.press() : look(i)),
            onSeat: (i) => events.current.sit(i),
            onLeaf: setLeaf,
            onTune: setChannel,
            onLuna: setLuna,
          },
          matchMedia('(prefers-reduced-motion: reduce)').matches,
          () => alive,
          Math.max(0, now.current.inside ?? now.current.stop),
          returning ? null : () => alive && setFronted(true),
        );
        if (!alive) return made.dispose();
        api.current = made;
        const at = now.current;
        if (at.opened) api.current.open(at.stop, returning);
        if (at.inside !== null) api.current.enter(at.inside);
        if (at.piece !== null) api.current.look(at.piece);
        await api.current.ready;
        if (alive) {
          setHall(api.current);
          setReady(true);
        }
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      api.current?.dispose();
      api.current = null;
    };
  }, [look]);
  useEffect(() => {
    if (!opened) return;
    try {
      sessionStorage.setItem(SEEN, String(Math.max(0, stop)));
    } catch {}
  }, [opened, stop]);

  // Nothing is drawn behind a full-screen feature.
  const covered = cafe.open || feature === 'camera';
  useEffect(() => api.current?.pause(covered), [covered, ready]);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch('/api/public', { cache: 'no-store' });
        if (!response.ok) return;
        const data: any = await response.json();
        setProfile(data.settings?.[0] || {});
        setProducts(data.products || []);
        setCategories(data.categories || []);
      } catch {}
    };
    void load();
    const timer = setInterval(() => !document.hidden && void load(), 60_000);
    return () => clearInterval(timer);
  }, []);
  const pages = useMemo(
    () => bookPages(categories, products, profile?.tagline),
    [categories, products, profile?.tagline],
  );
  useEffect(() => api.current?.print(pages), [pages, ready]);
  useEffect(() => {
    void fetch('/api/memoirs')
      .then((r) => (r.ok ? (r.json() as Promise<{ items: Memoir[] }>) : { items: [] }))
      .catch(() => ({ items: [] }))
      .then(({ items }) => setMemoirs(items));
  }, []);
  useEffect(() => {
    if (memoirs) api.current?.remember(album);
  }, [album, memoirs, ready]);
  // The live café is only asked for while it is being looked at.
  const watching = cafe.open;
  useEffect(() => {
    if (!watching) return;
    const load = async () => {
      try {
        const response = await fetch('/api/public?scene=1', { cache: 'no-store' });
        if (response.ok)
          setActivity({ ...EMPTY_CAFE_ACTIVITY, ...((await response.json()) as any) });
      } catch {}
    };
    void load();
    const timer = setInterval(() => !document.hidden && void load(), 3500);
    return () => clearInterval(timer);
  }, [watching]);

  // The collection, asked for once somebody stands in the library.
  const among = inside !== null && ROOMS[inside].id === 'library';
  useEffect(() => {
    if (!among) return;
    const load = async () => {
      try {
        const response = await fetch('/api/public?books=1', { cache: 'no-store' });
        if (!response.ok) throw Error();
        setBooks(((await response.json()) as { books?: PublicBook[] }).books || []);
        setLoaded(true);
        setUnread(false);
      } catch {
        setUnread(true);
      }
    };
    void load();
    const timer = setInterval(() => !document.hidden && void load(), 30_000);
    return () => clearInterval(timer);
  }, [among]);
  const fetchBook = (book: PublicBook) => {
    const at = SHELF + sectionOf(book.category);
    look(at, book.id);
    setFound(book);
  };
  /** The next genre, from the foot of the stairs to the end of the gallery and round again. */
  const shelfBy = useCallback(
    (by: number) =>
      look(SHELF + ((now.current.piece! - SHELF + by + SECTIONS.length) % SECTIONS.length)),
    [look],
  );

  const recalling = inside !== null && ROOMS[inside].id === 'memoirs' && isMemoir(piece),
    painting = recalling && piece! >= ART ? (album.art[piece! - ART] ?? null) : null;
  /** The next channel, or the next painting on the wall. */
  const flip = useCallback(
    (by: number) => {
      const at = now.current.piece!,
        count = album.art.length;
      if (at < ART) api.current?.tune(channel + by);
      else if (count) look(ART + ((at - ART + by + count) % count));
    },
    [album, channel, look],
  );

  useEffect(() => {
    if (!ready || !music) return;
    api.current?.play({
      title: music.title || 'Noisegasm',
      artist: music.has ? music.artist : 'Belum ada musik',
      playing: music.playing,
    });
  }, [ready, music]);
  // The musicians play along: to the beats of the song once they are known, evenly until then.
  const playsNow = !!music?.playing,
    beats = music?.rhythm ?? '',
    musicRoom = inside !== null && ROOMS[inside].id === 'radio';
  useEffect(() => {
    if (ready) api.current?.along({ playing: playsNow, time: () => remote.current?.time() ?? 0 });
  }, [ready, playsNow]);
  useEffect(() => {
    if (!ready) return;
    api.current?.hears(null);
    if (!beats || !musicRoom) return;
    let alive = true;
    void fetch(beats)
      .then((r) => (r.ok ? (r.json() as Promise<Notes | null>) : null))
      .then((n) => {
        if (alive && n) api.current?.hears(unpack(n));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready, beats, musicRoom]);

  const stargazing = inside !== null && ROOMS[inside].id === 'telescope' && !failed,
    showing = stargazing && piece === SHOW,
    clubbing = inside !== null && ROOMS[inside].id === 'member',
    joining = clubbing && piece === SIGNUP,
    gift = clubbing ? giftAt(piece) : undefined,
    cam = clubbing ? camAt(piece) : undefined;
  // Whether this device already holds a card: then the room offers that first.
  const [holder, setHolder] = useState(false);
  useEffect(() => {
    if (!clubbing) return;
    try {
      setHolder(!!localStorage.getItem(TOKEN_KEY));
    } catch {}
  }, [clubbing, piece, feature]);
  /** The next gift in the case, and round again. */
  const giftBy = useCallback(
    (by: number) => {
      const n = GIFTS.length - 1,
        at = now.current.piece! - GIFT;
      look(GIFT + 1 + (at ? (at - 1 + by + n) % n : by > 0 ? 0 : n - 1));
    },
    [look],
  );

  /** The next camera on the television, and round again. */
  const camBy = useCallback(
    (by: number) => {
      const at = now.current.piece! - CCTV;
      look(CCTV + 1 + (at ? (at - 1 + by + CAMS) % CAMS : by > 0 ? 0 : CAMS - 1));
    },
    [look],
  );

  const busy = !!sheet || !!feature || cafe.open;
  useEffect(() => {
    if (busy || !opened || leaving) return;
    const key = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === 'Escape' && piece !== null) look(null);
      else if (piece === BOOK && e.key === 'ArrowRight') turn(1);
      else if (piece === BOOK && e.key === 'ArrowLeft') turn(-1);
      else if (joining) return;
      else if (gift && /^Arrow(Left|Right)$/.test(e.key)) giftBy(e.key === 'ArrowRight' ? 1 : -1);
      else if (cam && /^Arrow(Left|Right)$/.test(e.key)) camBy(e.key === 'ArrowRight' ? 1 : -1);
      else if (recalling && /^Arrow(Left|Right)$/.test(e.key))
        flip(e.key === 'ArrowRight' ? 1 : -1);
      else if (piece !== null && piece >= MONITOR) {
        if (!isShelf(piece) || !/^Arrow(Left|Right)$/.test(e.key)) return;
        shelfBy(e.key === 'ArrowRight' ? 1 : -1);
      } else if (piece !== null && e.key === 'ArrowRight')
        look(piece === DISPLAY ? 0 : (piece + 1) % PIECES.length);
      else if (piece !== null && e.key === 'ArrowLeft')
        look(piece === DISPLAY ? PIECES.length - 1 : (piece + PIECES.length - 1) % PIECES.length);
      else if (e.key === 'Escape' && inside !== null) leave();
      else if (inside === null && touring) return;
      else if (inside === null && (e.key === 'ArrowRight' || e.key === 'ArrowUp')) walk(stop + 1);
      else if (inside === null && (e.key === 'ArrowLeft' || e.key === 'ArrowDown')) walk(stop - 1);
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [
    busy,
    opened,
    leaving,
    touring,
    inside,
    piece,
    stop,
    leave,
    look,
    shelfBy,
    turn,
    walk,
    recalling,
    flip,
    joining,
    gift,
    cam,
    camBy,
    giftBy,
  ]);
  const panel = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (inside !== null) panel.current?.focus({ preventScroll: true });
  }, [inside, piece]);

  const start = (id: RoomId) => {
    history.pushState(mark(), '', '#' + id + '/buka');
    if (id === 'memoirs') setCafe({ open: true, tv: 1, explore: 0 });
    else if (id === 'windstopia') {
      const play = () => setCafe({ open: true, tv: 0, explore: 1 });
      if (failed || matchMedia('(prefers-reduced-motion: reduce)').matches) return play();
      // Down into the island first; the game opens behind the clouds.
      api.current?.dive();
      setDiving(true);
      sinking.current = window.setTimeout(play, 2700);
    } else setFeature(id);
  };
  /** Closes what is open; a feature opened from inside the café only returns to the café. */
  const close = () => {
    if (!cafe.open && location.hash.endsWith('/buka')) history.back();
    else setFeature(null);
  };
  const reading = piece === BOOK && inside !== null,
    // The pages in view: the back of the leaf turned last and the front of the next one.
    faces = reading && leaf > 0 ? [leaf * 2 - 3, leaf * 2 - 2].filter((i) => pages[i]) : [],
    near = piece === DISPLAY && inside !== null,
    shown = piece !== null && piece < BOOK && inside !== null ? PIECES[piece] : null,
    // Its price and whether it can be ordered, from the café's own menu.
    offer = (one: (typeof PIECES)[number]) => products.find((p) => one.find.test(p.name.trim()));
  const posing = inside !== null && ROOMS[inside].id === 'camera' && piece === FUJI;
  const meeting = inside !== null && ROOMS[inside].id === 'windstopia' && piece === LUNA;
  const sounding = inside !== null && ROOMS[inside].id === 'radio',
    prop = sounding ? onStage(piece) : undefined,
    tablet = sounding && piece === TABLET;
  const searching = among && piece === MONITOR,
    story = among && piece === HISTORY,
    section = among && isShelf(piece) ? piece - SHELF : null,
    collection = { books, loaded, error: unread };
  const room = inside === null ? null : ROOMS[inside],
    atExit = stop === EXIT,
    here = atExit ? { name: 'Pintu keluar', line: 'Kembali ke halaman depan' } : ROOMS[stop],
    name = profile?.name || 'Winds Space',
    isOpen = profile ? openNow(profile) : null,
    hours = profile ? hoursRange(profile) : '',
    review = reviewLink(profile);

  return (
    <main
      className={styles.gallery}
      data-diving={diving || undefined}
      data-entering={(entering && !failed) || undefined}
      data-desk={searching || section !== null || undefined}
      data-reading={story ? 'story' : joining && !failed ? 'join' : reading || undefined}
      data-sky={showing || undefined}
      data-room={ROOMS[stop]?.id}
      data-stage={
        !opened || ((arriving || leaving) && !room)
          ? 'door'
          : room
            ? 'room'
            : touring
              ? 'luna'
              : 'hall'
      }
    >
      {!opened && !ready && !failed && <div className={styles.still} aria-hidden />}
      <canvas
        ref={canvas}
        className={styles.canvas}
        data-ready={fronted || ready || undefined}
        aria-hidden
      />
      <h1 className={styles.hidden}>{name}</h1>
      <header className={styles.top}>
        <a href="/" className={styles.brand} aria-label={name}>
          <BrandMark logo={profile?.logo} />
          {hours && (
            <span>
              {isOpen !== null && <b>{isOpen ? 'Buka sekarang' : 'Sedang tutup'}</b>}
              {hours} WITA
            </span>
          )}
        </a>
        <a href="/login" className={styles.staff}>
          Area staf
        </a>
      </header>

      {failed && !room && (
        <section className={styles.plain} aria-label="Semua ruangan">
          <RoomList onPick={enter} />
        </section>
      )}

      {!opened && !failed && (
        <section className={styles.door}>
          {/* Nothing tells the guest what the door does; only a keyboard or screen reader finds this. */}
          <button type="button" className={styles.knock} onClick={() => choose('quick')}>
            Buka pintu
          </button>
          <div className={styles.modes}>
            <button
              type="button"
              className={styles.primary}
              disabled={calling || !!chosen}
              aria-busy={calling || chosen === 'luna'}
              onPointerEnter={() => api.current?.summon()}
              onFocus={() => api.current?.summon()}
              onClick={() => choose('luna')}
            >
              {calling || chosen === 'luna' ? 'Memanggil Luna…' : 'Explore with Luna'}
            </button>
            <button
              type="button"
              className={styles.second}
              disabled={calling || !!chosen}
              aria-busy={chosen === 'quick'}
              onClick={() => choose('quick')}
            >
              {chosen === 'quick' ? 'Membuka pintu…' : 'Explore cepat'}
            </button>
          </div>
        </section>
      )}

      {touring && !room && !failed && hall && luna && (
        <LunaTour
          api={hall}
          state={luna}
          onLook={enter}
          onSky={(at) => {
            wanted.current = at;
            enter(LAST);
          }}
          onQuick={quick}
          onOut={() => {
            quick();
            goOut();
          }}
        />
      )}

      {opened && !touring && !room && !failed && (
        <section
          className={styles.hall}
          data-arriving={arriving || leaving || undefined}
          aria-label="Lorong galeri"
        >
          <div className={styles.caption} data-exit={atExit || undefined} aria-live="polite">
            <h2>{here.name}</h2>
            <p>{here.line}</p>
          </div>
          <div className={styles.steps}>
            <button
              type="button"
              className={styles.round}
              aria-label={stop === 0 ? 'Ke pintu keluar' : 'Ruangan sebelumnya'}
              disabled={atExit}
              onClick={() => walk(stop - 1)}
            >
              <ArrowLeft size={20} />
            </button>
            {atExit ? (
              <button type="button" className={styles.primary} onClick={goOut}>
                <LogOut size={18} /> Keluar
              </button>
            ) : (
              <button type="button" className={styles.primary} onClick={() => enter(stop)}>
                Masuk ruangan
              </button>
            )}
            <button
              type="button"
              className={styles.round}
              aria-label="Ruangan berikutnya"
              disabled={stop === LAST}
              onClick={() => walk(stop + 1)}
            >
              <ArrowRight size={20} />
            </button>
          </div>
          <button
            type="button"
            className={styles.along}
            disabled={calling || !ready}
            onClick={() => void tour()}
          >
            {calling ? 'Memanggil Luna…' : 'Explore with Luna'}
          </button>
          <nav className={styles.names} aria-label="Pilih ruangan">
            {ROOMS.map((r, i) => (
              <button
                key={r.id}
                type="button"
                aria-current={i === stop || undefined}
                onClick={() => walk(i)}
              >
                {r.name}
              </button>
            ))}
          </nav>
        </section>
      )}

      {room && reading && (
        <section className={styles.reading} aria-labelledby="room-name" key={BOOK_ID}>
          <button
            type="button"
            className={styles.round}
            aria-label="Halaman sebelumnya"
            disabled={leaf === 0}
            onClick={() => turn(-1)}
          >
            <ArrowLeft size={20} />
          </button>
          <h2 id="room-name" ref={panel} tabIndex={-1} aria-live="polite">
            {faces.length ? faces.map((i) => pages[i].title).join(' · ') : 'Buku menu'}
            <span>{!faces.length ? 'Tekan bukunya untuk membuka' : `${leaf} / ${SHEETS + 1}`}</span>
          </h2>
          <button
            type="button"
            className={styles.round}
            aria-label="Halaman berikutnya"
            disabled={leaf === SHEETS + 1}
            onClick={() => turn(1)}
          >
            <ArrowRight size={20} />
          </button>
          <button type="button" className={styles.quiet} onClick={() => look(null)}>
            Kembali ke meja
          </button>
          {/* The page itself is a picture: its text for those who cannot see it. */}
          {!!faces.length && (
            <ul className={styles.hidden}>
              {faces.flatMap((i) =>
                pages[i].items.map((one) => (
                  <li key={i + one.name}>
                    {one.name}
                    {one.price !== null && ', ' + money(one.price)}
                    {one.out && ' (sedang habis)'}
                  </li>
                )),
              )}
            </ul>
          )}
        </section>
      )}

      {room && story && (
        <section className={styles.reading} aria-labelledby="room-name" key="story">
          <h2 id="room-name" ref={panel} tabIndex={-1}>
            Sejarah Winds Space
            <span>Geser untuk membaca</span>
          </h2>
          <button type="button" className={styles.quiet} onClick={() => look(null)}>
            <ArrowLeft size={18} /> Kembali ke ruangan
          </button>
          <div className={styles.hidden} lang="en">
            {STORY.map((part) => (
              <p key={part}>{part}</p>
            ))}
          </div>
        </section>
      )}

      {room && (searching || section !== null) && (
        <section
          className={styles.room + ' ' + styles.desk}
          aria-labelledby="room-name"
          key={searching ? 'finder' : 'shelf'}
        >
          <h2 id="room-name" ref={panel} tabIndex={-1}>
            {searching ? 'Cari buku' : SECTIONS[section!].name}
          </h2>
          {searching ? (
            <Finder
              {...collection}
              onBook={fetchBook}
              onSection={(i) => look(SHELF + i)}
              onBack={() => look(null)}
            />
          ) : (
            <>
              <p aria-live="polite">
                {found ? (
                  <>
                    <strong>{found.title}</strong> ada di rak ini, {SECTIONS[section!].where}.{' '}
                    {availabilityText(found)}.
                  </>
                ) : (
                  <>Rak {SECTIONS[section!].where}. Geser untuk menyusuri rak.</>
                )}
              </p>
              <ShelfList {...collection} section={section!} found={found} onBook={fetchBook} />
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.round}
                  aria-label="Rak sebelumnya"
                  onClick={() => shelfBy(-1)}
                >
                  <ArrowLeft size={20} />
                </button>
                <button
                  type="button"
                  className={styles.round}
                  aria-label="Rak berikutnya"
                  onClick={() => shelfBy(1)}
                >
                  <ArrowRight size={20} />
                </button>
                <button type="button" className={styles.quiet} onClick={() => look(MONITOR)}>
                  <Search size={18} /> Cari buku
                </button>
                <button type="button" className={styles.quiet} onClick={() => look(null)}>
                  Kembali
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {room && recalling && (
        <section className={styles.room} aria-labelledby="room-name" key="memoir">
          <h2 id="room-name" ref={panel} tabIndex={-1}>
            {painting ? 'Lukisan' : 'Album'}
          </h2>
          <p aria-live="polite">
            {(painting ?? album.reel[channel])?.title || (painting ? '' : 'Winds Space')}
          </p>
          <p className={styles.count}>
            {painting ? piece! - ART + 1 : channel + 1} dari{' '}
            {painting ? album.art.length : album.reel.length}
          </p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.round}
              aria-label={painting ? 'Lukisan sebelumnya' : 'Gambar sebelumnya'}
              onClick={() => flip(-1)}
            >
              <ArrowLeft size={20} />
            </button>
            <button
              type="button"
              className={styles.round}
              aria-label={painting ? 'Lukisan berikutnya' : 'Gambar berikutnya'}
              onClick={() => flip(1)}
            >
              <ArrowRight size={20} />
            </button>
            <button type="button" className={styles.quiet} onClick={() => look(null)}>
              Kembali ke ruangan
            </button>
          </div>
        </section>
      )}

      {joining && !failed && (
        <JoinScreen key="join" api={api} ready={ready} onBack={() => look(null)} />
      )}

      {showing && <SkyConsole api={hall} seat={seat} onSeat={sit} onLights={() => look(CARPET)} />}
      {stargazing && !showing && (
        <SeatChooser
          seat={piece === CARPET ? seat : null}
          back={touring ? 'Kembali ke Luna' : 'Kembali ke lorong'}
          onSeat={sit}
          onStart={() => look(SHOW)}
          onLeave={() => {
            // From a place on the carpet, too, straight out into the hall.
            if (piece === null) return leave();
            history.replaceState(null, '', location.pathname + location.search);
            step(null);
          }}
        />
      )}

      {room &&
        !stargazing &&
        !reading &&
        !(joining && !failed) &&
        !recalling &&
        !(among && piece !== null) && (
          <section
            className={styles.room}
            aria-labelledby="room-name"
            key={
              room.id +
              (shown
                ? shown.id
                : near
                  ? DISPLAY_ID
                  : posing
                    ? 'fuji'
                    : meeting
                      ? 'luna'
                      : (gift?.id ?? (cam ? 'cctv' : prop?.id) ?? ''))
            }
          >
            <h2 id="room-name" ref={panel} tabIndex={-1}>
              {shown
                ? shown.name
                : near
                  ? 'Best Seller'
                  : posing
                    ? 'Fujifilm'
                    : meeting
                      ? 'Luna'
                      : tablet
                        ? music?.title || 'Noisegasm'
                        : (gift?.name ?? cam?.name ?? prop?.name ?? room.name)}
            </h2>
            <p>
              {shown
                ? shown.line
                : near
                  ? 'Tekan salah satu sajian untuk melihatnya dari dekat.'
                  : posing
                    ? 'Kamera digital dengan 12 film simulation. Hasil fotonya tersimpan 30 hari di sini.'
                    : meeting
                      ? 'Penjaga satu-satunya kafe di pulau ini. Jadilah Luna, lalu jelajahi pulaunya sampai ke puncak gunung.'
                      : tablet
                        ? !music?.has
                          ? 'Belum ada musik yang dipasang. Coba lagi nanti, ya.'
                          : music.artist || prop!.line
                        : (gift?.line ?? cam?.line ?? prop?.line ?? room.text)}
            </p>
            {shown && offer(shown) && (
              <p className={styles.price}>
                {money(offer(shown)!.price)}
                {offer(shown)!.status !== 'tersedia' && ' (sedang habis)'}
              </p>
            )}
            {among && !failed && (
              <ul className={styles.best}>
                <li>
                  <button type="button" onClick={() => look(MONITOR)}>
                    <span>Cari buku dan raknya</span>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => look(SHELF)}>
                    <span>Susuri rak per genre</span>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => look(HISTORY)}>
                    <span>Sejarah Winds Space</span>
                  </button>
                </li>
              </ul>
            )}
            {room.id === 'memoirs' && !failed && !!album.art.length && (
              <ul className={styles.best}>
                <li>
                  <button type="button" onClick={() => look(ART)}>
                    <span>Lukisan di dinding</span>
                  </button>
                </li>
              </ul>
            )}
            {clubbing && !failed && !cam && (!gift || gift === GIFTS[0]) && (
              <ul className={styles.best}>
                {gift ? (
                  GIFTS.slice(1).map((one, i) => (
                    <li key={one.id}>
                      <button type="button" onClick={() => look(GIFT + 1 + i)}>
                        <span>{one.name}</span>
                      </button>
                    </li>
                  ))
                ) : (
                  <>
                    <li>
                      <button type="button" onClick={() => look(GIFT)}>
                        <span>Hadiah member</span>
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => look(CCTV)}>
                        <span>Lihat CCTV</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => (holder ? look(SIGNUP) : start('member'))}
                      >
                        <span>{holder ? 'Daftarkan member baru' : 'Sudah punya kartu'}</span>
                      </button>
                    </li>
                  </>
                )}
              </ul>
            )}
            {room.id === 'menu' && !shown && (
              <ul className={styles.best}>
                {!failed && !near && (
                  <>
                    <li>
                      <button type="button" onClick={() => look(BOOK)}>
                        <span>Buku menu</span>
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => look(DISPLAY)}>
                        <span>Etalase best seller</span>
                      </button>
                    </li>
                  </>
                )}
                {(near || failed) &&
                  PIECES.map((one, i) => (
                    <li key={one.id}>
                      <button type="button" onClick={() => look(i)}>
                        <span>{one.name}</span>
                        {offer(one) && <span>{money(offer(one)!.price)}</span>}
                      </button>
                    </li>
                  ))}
              </ul>
            )}
            <div className={styles.actions}>
              {near ? (
                <button type="button" className={styles.quiet} onClick={() => look(null)}>
                  <ArrowLeft size={18} /> Kembali ke ruangan
                </button>
              ) : shown ? (
                <>
                  <button
                    type="button"
                    className={styles.round}
                    aria-label="Sajian sebelumnya"
                    onClick={() => look((piece! + PIECES.length - 1) % PIECES.length)}
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className={styles.round}
                    aria-label="Sajian berikutnya"
                    onClick={() => look((piece! + 1) % PIECES.length)}
                  >
                    <ArrowRight size={20} />
                  </button>
                  <button type="button" className={styles.quiet} onClick={() => look(null)}>
                    Kembali ke meja
                  </button>
                </>
              ) : cam ? (
                <>
                  <button
                    type="button"
                    className={styles.round}
                    aria-label="Kamera sebelumnya"
                    onClick={() => camBy(-1)}
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className={styles.round}
                    aria-label="Kamera berikutnya"
                    onClick={() => camBy(1)}
                  >
                    <ArrowRight size={20} />
                  </button>
                  <button
                    type="button"
                    className={styles.quiet}
                    onClick={() => look(piece === CCTV ? null : CCTV)}
                  >
                    {piece === CCTV ? 'Kembali ke ruangan' : 'Semua kamera'}
                  </button>
                </>
              ) : gift ? (
                <>
                  {gift !== GIFTS[0] && (
                    <>
                      <button
                        type="button"
                        className={styles.round}
                        aria-label="Hadiah sebelumnya"
                        onClick={() => giftBy(-1)}
                      >
                        <ArrowLeft size={20} />
                      </button>
                      <button
                        type="button"
                        className={styles.round}
                        aria-label="Hadiah berikutnya"
                        onClick={() => giftBy(1)}
                      >
                        <ArrowRight size={20} />
                      </button>
                    </>
                  )}
                  <button type="button" className={styles.quiet} onClick={() => look(null)}>
                    Kembali ke ruangan
                  </button>
                </>
              ) : tablet ? (
                <>
                  {music?.has && (
                    <>
                      <button
                        type="button"
                        className={styles.round}
                        aria-label="Lagu sebelumnya"
                        onClick={() => remote.current?.step(-1)}
                      >
                        <ArrowLeft size={20} />
                      </button>
                      <button
                        type="button"
                        className={styles.primary}
                        onClick={() => remote.current?.toggle()}
                      >
                        {music.playing ? 'Jeda' : 'Putar'}
                      </button>
                      <button
                        type="button"
                        className={styles.round}
                        aria-label="Lagu berikutnya"
                        onClick={() => remote.current?.step(1)}
                      >
                        <ArrowRight size={20} />
                      </button>
                    </>
                  )}
                  <button type="button" className={styles.quiet} onClick={() => look(null)}>
                    Kembali ke ruangan
                  </button>
                </>
              ) : (
                <>
                  {room.id === 'menu' ? (
                    <a className={styles.primary} href="/menu">
                      {room.action}
                    </a>
                  ) : failed && room.id === 'telescope' ? null : (
                    <button
                      type="button"
                      className={styles.primary}
                      onClick={() =>
                        failed
                          ? start(room.id)
                          : room.id === 'memoirs'
                            ? look(ALBUM)
                            : clubbing && !holder
                              ? look(SIGNUP)
                              : sounding
                                ? press()
                                : start(room.id)
                      }
                    >
                      {meeting
                        ? 'Main sebagai Luna'
                        : clubbing && !holder
                          ? 'Daftar jadi member'
                          : room.action}
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.quiet}
                    onClick={() => (posing || prop || meeting ? look(null) : leave())}
                  >
                    <ArrowLeft size={18} />{' '}
                    {failed
                      ? 'Semua ruangan'
                      : posing || prop || meeting
                        ? 'Kembali ke ruangan'
                        : touring
                          ? 'Kembali ke Luna'
                          : 'Kembali ke lorong'}
                  </button>
                </>
              )}
            </div>
          </section>
        )}

      <nav className={styles.bar} aria-label="Pintasan">
        <button type="button" onClick={() => setSheet('track')}>
          <ReceiptText size={18} /> Lacak pesanan
        </button>
        {(hours || profile?.address || profile?.mapsEmbed) && (
          <button type="button" onClick={() => setSheet('place')}>
            <MapPin size={18} /> Lokasi
          </button>
        )}
        {review && (
          <a href={review} target="_blank" rel="noopener noreferrer">
            <Star size={18} /> Beri ulasan
          </a>
        )}
      </nav>

      <Dialog open={!!sheet} onOpenChange={(on) => !on && setSheet(null)}>
        <DialogContent className={styles.sheet + (sheet === 'track' ? ' ' + styles.narrow : '')}>
          <DialogTitle className={styles.hidden}>
            {sheet === 'track' ? 'Lacak pesanan' : 'Lokasi'}
          </DialogTitle>
          <DialogDescription className={styles.hidden}>Winds Space</DialogDescription>
          {sheet === 'track' && <TrackOrder />}
          {sheet === 'place' && <LocationSection profile={profile} />}
        </DialogContent>
      </Dialog>

      {diving && <div className={styles.clouds} aria-hidden />}
      {cafe.open && (
        <div className={styles.cafe}>
          <CafeScene
            activity={activity}
            onExploreExit={() => history.back()}
            tvRequest={cafe.tv}
            exploreRequest={cafe.explore}
            onTelescopeClick={() => (location.hash = '#telescope/pertunjukan')}
            onBookshelfClick={() => setFeature('library')}
          />
          <button
            type="button"
            className={styles.exit}
            onClick={() => (location.hash.endsWith('/buka') ? history.back() : shut())}
          >
            <ArrowLeft size={18} /> Kembali ke galeri
          </button>
        </div>
      )}
      {feature === 'library' && <PublicLibrary open onOpenChange={close} />}
      {feature === 'camera' && <VintageCamera open onOpenChange={close} />}
      {feature === 'member' && <MemberDialog onClose={close} />}
      {/* The café's music starts behind the door and plays on through every room. */}
      {opened && (
        <Noisegasm
          remote={remote}
          onState={setMusic}
          open={feature === 'radio'}
          onOpenChange={(on: boolean) => (on ? setFeature('radio') : close())}
        />
      )}
    </main>
  );
}

function RoomList({ onPick }: { onPick: (i: number) => void }) {
  return (
    <ul className={styles.list}>
      {ROOMS.map((r, i) => (
        <li key={r.id}>
          <button type="button" onClick={() => onPick(i)}>
            <strong>{r.name}</strong>
            <span>{r.line}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
