'use client';
// What lies over the picture while one explores with Luna: where she is, what she can do there, and a
// stick for the thumb.
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, LogOut } from 'lucide-react';
import type { GalleryApi } from './scene';
import type { LunaState } from './wander';
import { ROOMS } from './rooms';
import styles from './luna-tour.module.css';

function Stick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const pad = useRef<HTMLDivElement>(null),
    [knob, setKnob] = useState<[number, number]>([0, 0]),
    held = useRef<number | null>(null);
  const move = (e: React.PointerEvent) => {
      if (held.current !== e.pointerId || !pad.current) return;
      const r = pad.current.getBoundingClientRect(),
        half = r.width / 2;
      let x = (e.clientX - r.left - half) / (half * 0.72),
        y = (e.clientY - r.top - half) / (half * 0.72);
      const far = Math.max(1, Math.hypot(x, y));
      x /= far;
      y /= far;
      setKnob([x, y]);
      onMove(x, -y);
    },
    free = (e: React.PointerEvent) => {
      if (held.current !== e.pointerId) return;
      held.current = null;
      setKnob([0, 0]);
      onMove(0, 0);
    };
  useEffect(() => () => onMove(0, 0), [onMove]);
  return (
    <div
      ref={pad}
      className={styles.stick}
      aria-hidden
      onPointerDown={(e) => {
        held.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={free}
      onPointerCancel={free}
      onLostPointerCapture={free}
    >
      <i style={{ transform: `translate(${knob[0] * 65}%, ${knob[1] * 65}%)` }} />
    </div>
  );
}

export default function LunaTour({
  api,
  state,
  onLook,
  onSky,
  onQuick,
  onOut,
}: {
  api: GalleryApi;
  state: LunaState;
  onLook: (room: number) => void;
  onSky: (seat: number) => void;
  onQuick: () => void;
  onOut: () => void;
}) {
  const room = state.room === null ? null : ROOMS[state.room],
    resting = state.doing !== 'stand';
  // How to walk is told until she has been in her first room.
  const [told, setTold] = useState(false);
  if (room && !told) setTold(true);
  return (
    <section className={styles.tour} aria-label="Explore with Luna">
      <div className={styles.ways}>
        <button type="button" onClick={onQuick}>
          Explore cepat
        </button>
        <button type="button" onClick={onOut}>
          <LogOut size={16} /> Keluar
        </button>
      </div>
      {state.ready && <Stick onMove={api.stick} />}
      <div className={styles.where} aria-live="polite">
        {room ? (
          <h2>{room.name}</h2>
        ) : (
          state.ready &&
          !told && (
            <p>
              <span className={styles.keys}>WASD atau panah untuk berjalan, gulir untuk zoom</span>
              <span className={styles.thumb}>
                Geser lingkaran di kiri untuk berjalan, cubit untuk zoom
              </span>
            </p>
          )
        )}
        {state.ready && (room || resting) && (
          <div className={styles.acts}>
            {(resting || state.rest) && (
              <button type="button" onClick={api.rest}>
                {resting
                  ? state.high
                    ? 'Turun'
                    : 'Berdiri'
                  : { sit: 'Duduk', lie: 'Rebahan', climb: 'Naik ke jendela' }[state.rest!]}
              </button>
            )}
            {state.seat !== null ? (
              <button type="button" data-main onClick={() => onSky(state.seat!)}>
                Lihat langit
              </button>
            ) : (
              room && (
                <button type="button" data-main onClick={() => onLook(state.room!)}>
                  Lihat ruangan <ArrowRight size={18} />
                </button>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
}
