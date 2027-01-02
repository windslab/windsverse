'use client';
import { useRef, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { money } from '@/lib/model';
import { anyOf, drinksFor } from '@/lib/drink-picker';
import type { PublicData } from './site';
import styles from './site.module.css';

/** The whole menu: a category at a time, with the picture of the drink that is pointed at. */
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
    [picked, setPicked] = useState<string | null>(null),
    [coffee, setCoffee] = useState(true),
    [hot, setHot] = useState(false),
    [advised, setAdvised] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  const shown = category ?? categories[0]?.id,
    list = products.filter((p) => p.category === shown),
    current = products.find((p) => p.id === picked) || list.find((p) => p.image) || list[0];

  const go = (id: string) => {
    setCategory(id);
    // Only the row of tabs moves, not the page.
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
      others = fits.filter((p) => p.id !== current?.id),
      one = anyOf(others.length ? others : fits);
    if (!one) return;
    setPicked(one.id);
    setAdvised(true);
    go(one.category);
  };
  return (
    <section className={styles.block} id="menu" aria-labelledby="judul-menu">
      <div className={styles.blockHead}>
        <h2 id="judul-menu">Menu</h2>
        {data && <p>{products.length} pilihan. Tekan namanya untuk melihat gambarnya.</p>}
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
      {current && (
        <>
          <div className={styles.advise}>
            <span>Bingung?</span>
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
          <div className={styles.tabs} ref={tabs} role="group" aria-label="Kategori menu">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                data-id={c.id}
                aria-pressed={c.id === shown}
                onClick={() => {
                  go(c.id);
                  setPicked(null);
                  setAdvised(false);
                }}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className={styles.board}>
            <div className={styles.cup} aria-live="polite">
              {current.image ? (
                <img key={current.id} src={current.image} alt={'Lukisan ' + current.name} />
              ) : (
                <span className={styles.noCup} aria-hidden />
              )}
              <div>
                {advised && picked === current.id ? (
                  <small>Coba yang ini</small>
                ) : (
                  ranks.has(current.id) && (
                    <small>Terlaris #{ranks.get(current.id)} minggu ini</small>
                  )
                )}
                <h3>{current.name}</h3>
                {current.description && <p>{current.description}</p>}
                <strong>{money(current.price)}</strong>
              </div>
            </div>
            <ul className={styles.list}>
              {list.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={p.id === current.id}
                    onClick={() => {
                      setPicked(p.id);
                      setAdvised(false);
                    }}
                  >
                    <span>
                      {p.name}
                      {ranks.has(p.id) && <em>Terlaris</em>}
                      {p.status !== 'tersedia' && <em data-out>Habis</em>}
                    </span>
                    <b>{money(p.price)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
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
