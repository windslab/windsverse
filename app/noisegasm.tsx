'use client';
// Noisegasm: background music for the landing page, played on a 3D toon gramophone.
//
// Plays uploaded songs (an <audio> element through a gain node, so the volume knob also works on
// iPhone) or a YouTube playlist (the official iframe player, kept visible in the mini player as
// YouTube requires). Browsers block sound until the visitor interacts, so if autoplay is refused
// the music starts on the first tap, click or key press anywhere on the page.
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import styles from './noisegasm.module.css';

const Gramophone3D = dynamic(() => import('./gramophone-3d'), {
  ssr: false,
  loading: () => <span className={styles.stageLoading}>Menyiapkan gramofon…</span>,
});

type Track = { id: string; title: string; artist: string; src: string; rhythm?: number };
type Config = { source: 'upload' | 'youtube'; youtube: string; autoplay: boolean; volume: number };

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  nextVideo(): void;
  previousVideo(): void;
  setVolume(v: number): void;
  isMuted?(): boolean;
  unMute?(): void;
  getPlayerState?(): number;
  setShuffle?(on: boolean): void;
  getPlaylist?(): string[] | null;
  cuePlaylist?(o: { listType: 'playlist'; list: string; index?: number }): void;
  loadPlaylist?(o: { listType: 'playlist'; list: string; index?: number }): void;
  getVideoData(): { title?: string; author?: string };
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    options: {
      width: number;
      height: number;
      videoId?: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}
let youtubeApi: Promise<YTNamespace> | undefined;
function loadYouTube() {
  youtubeApi ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(window.YT!);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
  });
  return youtubeApi;
}

const PAUSED_KEY = 'noisegasm-paused',
  VOLUME_KEY = 'noisegasm-volume',
  TUCKED_KEY = 'noisegasm-tucked',
  SHUFFLE_KEY = 'noisegasm-shuffle';
const session = {
  get(key: string) {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      /* Optional. */
    }
  },
};

export type MusicState = {
  has: boolean;
  playing: boolean;
  title: string;
  artist: string;
  /** Where the beats of the uploaded song are, if somebody has listened to it. */
  rhythm: string;
};
/** For a page that shows the player in its own way. Call these from a click. */
export type MusicRemote = {
  play: () => void;
  toggle: () => void;
  step: (dir: 1 | -1) => void;
  /** How far the uploaded song is, in seconds, as it is heard. */
  time: () => number;
};

export default function Noisegasm({
  open,
  onOpenChange,
  remote,
  onState,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  remote?: Ref<MusicRemote>;
  onState?: (state: MusicState) => void;
}) {
  const [config, setConfig] = useState<Config | null>(null),
    [tracks, setTracks] = useState<Track[]>([]),
    [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [volume, setVolumeState] = useState(0.5),
    [nowPlaying, setNowPlaying] = useState({ title: '', artist: '' }),
    [waiting, setWaiting] = useState(false),
    // The browser would not let the page start YouTube: a tap on the little video does.
    [stuck, setStuck] = useState(false),
    // Tucked to the screen edge so it covers nothing; the music keeps playing.
    [tucked, setTucked] = useState(() => session.get(TUCKED_KEY) === '1'),
    // Songs in random order (the playlist or the uploaded songs).
    [shuffle, setShuffleState] = useState(() => session.get(SHUFFLE_KEY) === '1');
  const audio = useRef<HTMLAudioElement>(null),
    graph = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null),
    yt = useRef<YTPlayer | null>(null),
    skipped = useRef(0),
    ytHost = useRef<HTMLDivElement>(null),
    wantPlay = useRef(false),
    volumeRef = useRef(0.5);
  const youtube = config?.source === 'youtube' && !!config.youtube;
  const hasMusic = youtube || tracks.length > 0;

  useEffect(() => {
    void fetch('/api/music', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ config: Config; tracks: Track[] }>)
      .then((data) => {
        const saved = Number(session.get(VOLUME_KEY));
        const v = Number.isFinite(saved) && session.get(VOLUME_KEY) ? saved : data.config.volume;
        volumeRef.current = v;
        setVolumeState(v);
        setConfig(data.config);
        setTracks(data.tracks);
      })
      .catch(() => {});
  }, []);

  const applyVolume = useCallback((v: number) => {
    volumeRef.current = v;
    if (graph.current) graph.current.gain.gain.value = v;
    else if (audio.current) audio.current.volume = v;
    yt.current?.setVolume(Math.round(v * 100));
  }, []);
  const setVolume = (v: number) => {
    const next = Math.min(1, Math.max(0, v));
    setVolumeState(next);
    session.set(VOLUME_KEY, String(next));
    applyVolume(next);
  };

  /** Route the <audio> element through a gain node (needs a user gesture on iPhone). */
  const ensureGraph = () => {
    if (graph.current || !audio.current) return;
    try {
      const ctx = new AudioContext(),
        gain = ctx.createGain();
      ctx.createMediaElementSource(audio.current).connect(gain).connect(ctx.destination);
      gain.gain.value = volumeRef.current;
      audio.current.volume = 1;
      graph.current = { ctx, gain };
    } catch {
      /* Falls back to element volume. */
    }
  };

  const start = useCallback(async () => {
    wantPlay.current = true;
    if (youtube) {
      const player = yt.current;
      // Before the player is ready its methods do not exist yet; onReady starts it instead.
      if (typeof player?.playVideo === 'function') {
        player.playVideo();
        if (player.isMuted?.()) player.unMute?.();
      }
      // Some browsers (iPhone and iPad above all) only let YouTube start from a tap on the video
      // itself: if nothing plays in a moment, say so.
      window.setTimeout(() => {
        if (wantPlay.current && yt.current?.getPlayerState?.() !== 1) setStuck(true);
      }, 1500);
      return true;
    }
    const el = audio.current;
    if (!el || !el.src) return false;
    try {
      await graph.current?.ctx.resume();
      await el.play();
      return true;
    } catch {
      return false;
    }
  }, [youtube]);

  const pause = () => {
    wantPlay.current = false;
    session.set(PAUSED_KEY, '1');
    if (youtube) yt.current?.pauseVideo();
    else audio.current?.pause();
  };
  const toggle = () => {
    if (playing) return pause();
    session.set(PAUSED_KEY, '');
    ensureGraph();
    void start();
  };
  const step = (dir: 1 | -1) => {
    if (youtube) {
      if (dir > 0) yt.current?.nextVideo();
      else yt.current?.previousVideo();
      return;
    }
    if (!tracks.length) return;
    wantPlay.current = true;
    ensureGraph();
    setIndex((i) => {
      // Shuffled: any other song next (going back too, like a shuffled radio).
      if (shuffle && tracks.length > 1) {
        const pick = Math.floor(Math.random() * (tracks.length - 1));
        return pick >= i ? pick + 1 : pick;
      }
      return (i + dir + tracks.length) % tracks.length;
    });
  };
  const toggleShuffle = () => {
    const on = !shuffle;
    setShuffleState(on);
    session.set(SHUFFLE_KEY, on ? '1' : '');
    yt.current?.setShuffle?.(on);
  };
  const shuffleRef = useRef(shuffle);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  // Uploaded songs: load the current track and keep playing if music was on.
  useEffect(() => {
    const el = audio.current,
      track = tracks[index];
    if (youtube || !el || !track) return;
    el.src = track.src;
    setNowPlaying({ title: track.title, artist: track.artist });
    if (wantPlay.current) void el.play().catch(() => {});
  }, [tracks, index, youtube]);

  // YouTube: build the official player once the playlist is known.
  useEffect(() => {
    if (!youtube || !config || !ytHost.current) return;
    let cancelled = false;
    const [kind, id] = config.youtube.split(':');
    void loadYouTube().then((YT) => {
      if (cancelled || !ytHost.current) return;
      const el = document.createElement('div');
      ytHost.current.replaceChildren(el);
      yt.current = new YT.Player(el, {
        width: 160,
        height: 90,
        // A playlist plays as the "videoseries" video: without it the embed address has no video
        // at all, which iPhone shows as "This video is unavailable".
        videoId: kind === 'video' ? id : 'videoseries',
        playerVars: {
          playsinline: 1,
          rel: 0,
          ...(kind === 'list' ? { listType: 'playlist', list: id } : { loop: 1, playlist: id }),
        },
        events: {
          onReady: () => {
            yt.current?.setVolume(Math.round(volumeRef.current * 100));
            if (shuffleRef.current) yt.current?.setShuffle?.(true);
            if (wantPlay.current) yt.current?.playVideo();
          },
          // A song that can't play here (removed, private, or not allowed outside YouTube) is
          // skipped instead of stopping the music; a whole playlist of those gives up.
          onError: () => {
            skipped.current += 1;
            const player = yt.current;
            if (skipped.current >= 25 || !player) return setStuck(true);
            // Before the playlist is known (iPhone, nothing played yet) next does nothing: jump
            // to the following song by its place in the playlist instead.
            if (kind === 'list' && !player.getPlaylist?.()?.length) {
              const o = { listType: 'playlist' as const, list: id, index: skipped.current };
              if (wantPlay.current) player.loadPlaylist?.(o);
              else player.cuePlaylist?.(o);
            } else player.nextVideo();
          },
          onStateChange: (e) => {
            const data = yt.current?.getVideoData();
            if (data?.title) setNowPlaying({ title: data.title, artist: data.author ?? '' });
            if (e.data === YT.PlayerState.PLAYING) {
              setPlaying(true);
              setWaiting(false);
              setStuck(false);
              skipped.current = 0;
            } else if (e.data === YT.PlayerState.PAUSED) setPlaying(false);
          },
        },
      });
    });
    return () => {
      cancelled = true;
      yt.current?.destroy();
      yt.current = null;
    };
  }, [youtube, config]);

  // Autoplay: try right away; if the browser refuses, start on the first interaction.
  useEffect(() => {
    if (!config?.autoplay || !hasMusic || session.get(PAUSED_KEY)) return;
    let done = false;
    const begin = () => {
      if (done) return;
      done = true;
      remove();
      ensureGraph();
      void start();
    };
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    const remove = () => events.forEach((e) => window.removeEventListener(e, begin, true));
    wantPlay.current = true;
    if (!youtube)
      void start().then((ok) => {
        if (ok) {
          done = true;
          remove();
        } else setWaiting(true);
      });
    else setWaiting(true);
    events.forEach((e) => window.addEventListener(e, begin, { capture: true, passive: true }));
    return remove;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per loaded config
  }, [config, hasMusic]);

  useImperativeHandle(remote, () => ({
    play: () => {
      if (!playing && hasMusic) toggle();
    },
    toggle: () => {
      if (hasMusic) toggle();
    },
    step,
    time: () => (audio.current?.currentTime ?? 0) - (graph.current?.ctx.outputLatency || 0),
  }));
  const current = youtube ? undefined : tracks[index],
    rhythm = current?.rhythm ? `/api/music/${current.id}/rhythm?v=${current.rhythm}` : '';
  useEffect(() => {
    if (config) onState?.({ has: hasMusic, playing, rhythm, ...nowPlaying });
  }, [config, hasMusic, playing, rhythm, nowPlaying, onState]);

  if (!config) return null;
  if (!hasMusic)
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Noisegasm</DialogTitle>
          <DialogDescription>Belum ada musik yang dipasang. Coba lagi nanti, ya.</DialogDescription>
        </DialogContent>
      </Dialog>
    );
  const title = nowPlaying.title || (youtube ? 'YouTube' : 'Noisegasm');

  return (
    <>
      <audio
        ref={audio}
        preload="none"
        onPlay={() => {
          setPlaying(true);
          setWaiting(false);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => step(1)}
        onVolumeChange={() => {}}
      />
      <div
        className={styles.mini + ' noisegasm-mini'}
        data-on={playing || undefined}
        data-youtube={youtube || undefined}
        data-tucked={(tucked && !stuck) || undefined}
        data-stuck={(stuck && !playing) || undefined}
      >
        <div className={styles.miniVideo} ref={ytHost} hidden={!youtube} />
        {/* Phones that only let YouTube start from a tap on the video: it grows above the
            pill with a hint, and shrinks back once the music plays. */}
        {stuck && !playing && youtube && (
          <span className={styles.tapHint}>Ketuk video untuk memutar ↓</span>
        )}
        <button className={styles.miniMain} onClick={() => onOpenChange(true)}>
          <span className={styles.bars} aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className={styles.miniText}>
            <small>NOISEGASM</small>
            <span>
              {stuck && !playing
                ? 'Ketuk video kecil untuk memutar'
                : waiting && !playing
                  ? 'Ketuk di mana saja untuk musik'
                  : title}
            </span>
          </span>
        </button>
        <button
          className={styles.miniToggle}
          aria-label={playing ? 'Jeda musik' : 'Putar musik'}
          onClick={toggle}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button
          className={styles.miniTuck}
          aria-label={
            tucked ? 'Tampilkan pemutar musik' : 'Sembunyikan pemutar (musik tetap jalan)'
          }
          aria-expanded={!tucked}
          onClick={() => {
            session.set(TUCKED_KEY, tucked ? '' : '1');
            setTucked(!tucked);
          }}
        >
          {tucked ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={styles.dialog}>
          <DialogTitle className="sr-only">Noisegasm</DialogTitle>
          <DialogDescription className="sr-only">
            Gramofon musik Winds Space. Atur volume, jeda, atau ganti lagu.
          </DialogDescription>
          <div className={styles.player} data-on={playing || undefined}>
            <div className={styles.stage}>
              <Gramophone3D playing={playing} />
            </div>
            <div className={styles.plaque} aria-live="polite">
              <small>NOISEGASM</small>
              <div className={styles.marquee}>
                <span data-scroll={title.length > 26 || undefined}>
                  {title}
                  {nowPlaying.artist ? ' — ' + nowPlaying.artist : ''}
                </span>
              </div>
            </div>
            <div className={styles.knobs}>
              <Knob value={volume} onChange={setVolume} label="VOLUME" />
              <div className={styles.keys}>
                <button aria-label="Lagu sebelumnya" onClick={() => step(-1)}>
                  <SkipBack size={16} />
                </button>
                <button
                  aria-label={playing ? 'Jeda' : 'Putar'}
                  aria-pressed={playing}
                  onClick={toggle}
                >
                  {playing ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button aria-label="Lagu berikutnya" onClick={() => step(1)}>
                  <SkipForward size={16} />
                </button>
                <button
                  aria-label={shuffle ? 'Matikan putar acak' : 'Putar acak'}
                  aria-pressed={shuffle}
                  className={styles.shuffle}
                  onClick={toggleShuffle}
                >
                  <Shuffle size={15} />
                </button>
              </div>
            </div>
            <small className={styles.dragHint}>Geser gramofon untuk melihat dari sisi lain</small>
          </div>
          {youtube && (
            <p className={styles.note}>Diputar dari YouTube. Videonya tampil di pemutar kecil.</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Rotary knob: drag up/down or around, scroll, or use the arrow keys. */
function Knob({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const drag = useRef<{ y: number; start: number } | null>(null);
  const angle = -135 + value * 270;
  return (
    <div className={styles.knobWrap}>
      <div
        className={styles.knob}
        role="slider"
        tabIndex={0}
        aria-label="Volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, start: value };
        }}
        onPointerMove={(e) => {
          if (drag.current) onChange(drag.current.start + (drag.current.y - e.clientY) / 160);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onWheel={(e) => onChange(value - e.deltaY / 1500)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') onChange(value + 0.05);
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') onChange(value - 0.05);
        }}
      >
        <i style={{ transform: `rotate(${angle}deg)` }} />
      </div>
      <small>
        {label} {Math.round(value * 100)}
      </small>
    </div>
  );
}
