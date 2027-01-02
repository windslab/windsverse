'use client';
import { useEffect, useRef, useState } from 'react';
import { GalleryHorizontalEnd, List, Shuffle } from 'lucide-react';
import { money, type Row } from '@/lib/model';
import { anyOf, drinksFor } from '@/lib/drink-picker';
import type { PublicData } from './site';
import { Rise } from './words';
import styles from './site.module.css';

/** The whole menu, a kind at a time: a row of pictures to swipe through, or a plain list of prices. */
export function MenuBoard({
  data,
  failed,
  onRetry,
}: {
  data: PublicData | null;
  failed: boolean;
  onRetry: () => void;
}) {
  const products = data?.products || [],
    categories = (data?.categories || []).filter((c) => products.some((p) => p.category === c.id)),
    ranks = new Map((data?.bestSellers || []).map((b) => [b.id, b.rank]));
  const [category, setCategory] = useState<string | null>(null),
    [listed, setListed] = useState(false),
    [coffee, setCoffee] = useState(true),
    [hot, setHot] = useState(false),
    /** The drink the page chose for the guest. */
    [advised, setAdvised] = useState<string | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const shown = category ?? categories[0]?.id,
    list = products.filter((p) => p.category === shown);

  const go = (id: string) => {
    setCategory(id);
    // Only the row of kinds moves, not the page.
    const row = tabs.current,
      tab = row?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    if (row && tab)
      row.scrollTo({
        left: tab.offsetLeft - row.clientWidth / 2 + tab.offsetWidth / 2,
        behavior: 'smooth',
      });
  };
  const advise = () => {
    const fits = drinksFor(products, categories, { coffee, hot }),
      others = fits.filter((p) => p.id !== advised),
      one = anyOf(others.length ? others : fits);
    if (!one) return;
    setAdvised(one.id);
    setListed(false);
    go(one.category);
  };
  return (
    <section className={styles.menu} id="menu" aria-labelledby="judul-menu">
      <div className={styles.blockHead}>
        <Rise id="judul-menu" text="Mau minum apa?" />
        {data && !!products.length && (
          <div className={styles.choice} role="group" aria-label="Tampilan menu">
            <button type="button" aria-pressed={!listed} onClick={() => setListed(false)}>
              <GalleryHorizontalEnd size={17} aria-hidden /> Gambar
            </button>
            <button type="button" aria-pressed={listed} onClick={() => setListed(true)}>
              <List size={17} aria-hidden /> Daftar
            </button>
          </div>
        )}
      </div>
      {!data && (
        <p className={styles.note} role="status">
          {failed ? 'Menu belum bisa dimuat.' : 'Memuat menu…'}
          {failed && (
            <button type="button" className={styles.second} onClick={onRetry}>
              Coba lagi
            </button>
          )}
        </p>
      )}
      {data && !products.length && <p className={styles.note}>Menu belum diisi.</p>}
      {shown && (
        <>
          <div className={styles.tabs} ref={tabs} role="group" aria-label="Kategori menu">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                data-id={c.id}
                aria-pressed={c.id === shown}
                onClick={() => {
                  go(c.id);
                  setAdvised(null);
                }}
              >
                {c.name}
              </button>
            ))}
          </div>
          {listed ? (
            <ul className={styles.list}>
              {list.map((p, i) => (
                <li key={p.id} style={{ '--i': i } as React.CSSProperties}>
                  <span>
                    {p.name}
                    {ranks.has(p.id) && <em>Terlaris</em>}
                    {p.status !== 'tersedia' && <em data-out>Habis</em>}
                  </span>
                  <b>{money(p.price)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <Deck key={shown + (advised || '')} items={list} ranks={ranks} advised={advised} />
          )}
          <div className={styles.advise} data-move="arrive">
            <p>Bingung? Jawab dua hal ini.</p>
            <Choice
              label="Jenis minuman"
              value={coffee}
              options={['Kopi', 'Tanpa kopi']}
              onChange={setCoffee}
            />
            <Choice
              label="Suhu"
              value={!hot}
              options={['Dingin', 'Panas']}
              onChange={(v) => setHot(!v)}
            />
            <button type="button" className={styles.primary} onClick={advise}>
              <Shuffle size={17} aria-hidden /> Pilihkan untukku
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Cards side by side; the one in the middle stands up straight, the others lean away from it. */
function Deck({
  items,
  ranks,
  advised,
}: {
  items: Row[];
  ranks: Map<string, number>;
  advised: string | null;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [middle, setMiddle] = useState(0);
  const lay = () => {
    const el = row.current;
    if (!el) return;
    const centre = el.scrollLeft + el.clientWidth / 2;
    let best = 0,
      least = Infinity;
    [...el.children].forEach((child, i) => {
      const card = child as HTMLElement,
        d = (card.offsetLeft + card.offsetWidth / 2 - centre) / card.offsetWidth;
      card.style.setProperty('--d', Math.max(-3, Math.min(3, d)).toFixed(3));
      if (Math.abs(d) < least) [least, best] = [Math.abs(d), i];
    });
    setMiddle(best);
  };
  const show = (i: number, smooth = true) => {
    const el = row.current,
      card = el?.children[i] as HTMLElement | undefined;
    if (el && card)
      el.scrollTo({
        left: card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2,
        behavior: smooth ? 'smooth' : 'instant',
      });
  };
  useEffect(() => {
    const at = items.findIndex((p) => p.id === advised);
    // A chosen drink is found by running past the others.
    show(
      at < 0 ? Math.min(1, items.length - 1) : at < items.length / 2 ? items.length - 1 : 0,
      false,
    );
    lay();
    const timer = at < 0 ? 0 : window.setTimeout(() => show(at), 120);
    addEventListener('resize', lay);
    return () => {
      clearTimeout(timer);
      removeEventListener('resize', lay);
    };
    // Laid out anew for every kind (see its key), not when prices are refreshed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // With a mouse one drags the row.
  const held = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  return (
    <div
      className={styles.deck}
      ref={row}
      tabIndex={0}
      role="group"
      aria-label="Gambar menu, geser ke samping"
      onScroll={lay}
      onKeyDown={(e) => {
        const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!by) return;
        e.preventDefault();
        show(Math.max(0, Math.min(items.length - 1, middle + by)));
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse')
          held.current = { x: e.clientX, from: e.currentTarget.scrollLeft, moved: false };
      }}
      onPointerMove={(e) => {
        const h = held.current;
        if (!h) return;
        if (Math.abs(e.clientX - h.x) > 6) {
          h.moved = true;
          e.currentTarget.dataset.held = '';
        }
        if (h.moved) e.currentTarget.scrollLeft = h.from - (e.clientX - h.x);
      }}
      onPointerUp={(e) => {
        const moved = held.current?.moved;
        held.current = null;
        delete e.currentTarget.dataset.held;
        if (moved) show(middle);
      }}
      onPointerLeave={(e) => {
        held.current = null;
        delete e.currentTarget.dataset.held;
      }}
    >
      {items.map((p, i) => (
        <article key={p.id} data-here={i === middle || undefined} onClick={() => show(i)}>
          {p.image ? (
            <img src={p.image} alt="" loading="lazy" draggable={false} />
          ) : (
            <span aria-hidden>{p.name}</span>
          )}
          <div>
            {p.status !== 'tersedia' ? (
              <small>Habis</small>
            ) : p.id === advised ? (
              <small>Coba yang ini</small>
            ) : (
              ranks.has(p.id) && <small>Terlaris #{ranks.get(p.id)}</small>
            )}
            <h3>{p.name}</h3>
            <b>{money(p.price)}</b>
          </div>
        </article>
      ))}
    </div>
  );
}

/** Two answers, one of them on. `value` is whether the first one is. */
function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: boolean;
  options: [string, string];
  onChange: (first: boolean) => void;
}) {
  return (
    <div className={styles.choice} role="group" aria-label={label}>
      {options.map((name, i) => (
        <button
          key={name}
          type="button"
          aria-pressed={value === (i === 0)}
          onClick={() => onChange(i === 0)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
