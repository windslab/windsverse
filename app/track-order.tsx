'use client';
import { useCallback, useEffect, useState } from 'react';
import { Coffee, LoaderCircle, Search, ShoppingBag, Utensils } from 'lucide-react';

const statusText: Record<string, string> = {
  menunggu_pembayaran: 'Menunggu konfirmasi',
  diproses: 'Pesanan diterima',
  sedang_dibuat: 'Sedang disiapkan',
  siap_disajikan: 'Siap disajikan',
  selesai: 'Pesanan selesai',
  dibatalkan: 'Pesanan dibatalkan',
};

/** A guest looks up their order by first name or the number on the receipt. */
export default function TrackOrder() {
  const [number, setNumber] = useState(''),
    [tracking, setTracking] = useState<any>(null),
    [searching, setSearching] = useState(false),
    [trackError, setTrackError] = useState('');
  const lookup = useCallback(async (orderNo: string) => {
    if (!orderNo.trim()) return;
    setSearching(true);
    setTrackError('');
    try {
      const res = await fetch('/api/public?track=' + encodeURIComponent(orderNo.trim()), {
          cache: 'no-store',
        }),
        data: any = await res.json();
      if (!res.ok) throw Error(data.error || 'Status pesanan belum dapat dimuat.');
      setTracking(data.found ? data : null);
      if (!data.found)
        setTrackError(
          /^WS-/i.test(orderNo.trim())
            ? 'Nomor pesanan tidak ditemukan. Periksa kembali nomor pada struk.'
            : 'Belum ada pesanan hari ini dengan nama itu. Coba ejaan lain atau nomor struk.',
        );
    } catch (e: any) {
      setTrackError(e.message || 'Status pesanan belum dapat dimuat.');
    } finally {
      setSearching(false);
    }
  }, []);
  useEffect(() => {
    if (!tracking || !number.trim()) return;
    const t = setInterval(() => void lookup(number), 12000);
    return () => clearInterval(t);
  }, [tracking, number, lookup]);
  return (
    <article className="track-card">
      <div className="track-icon">
        <ShoppingBag size={21} />
      </div>
      <div className="track-content">
        <span className="landing-kicker">PESANANMU</span>
        <h2>Sudah siap?</h2>
        <p>Ketik namamu atau nomor pesanan dari struk untuk melihat status terbaru.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(number);
          }}
        >
          <label className="sr-only" htmlFor="tracking-number">
            Nama atau nomor pesanan
          </label>
          <input
            id="tracking-number"
            autoComplete="off"
            placeholder="Nama (mis. Rina) atau WS-20261010-A1B2C3D4"
            value={number}
            maxLength={40}
            onChange={(e) => {
              const v = e.target.value;
              setNumber(/^ws-/i.test(v) ? v.toUpperCase() : v);
              setTracking(null);
              setTrackError('');
            }}
          />
          <button
            className="button primary"
            disabled={searching || !number.trim()}
            aria-label="Cari pesanan"
          >
            {searching ? <LoaderCircle size={17} className="spin" /> : <Search size={17} />}
            Lacak
          </button>
        </form>
        {trackError && (
          <p role="alert" className="track-error">
            {trackError}
          </p>
        )}
        {tracking?.found &&
          tracking.matches?.map((m: any, i: number) => (
            <div
              key={i}
              className={'track-result ' + (m.status === 'siap_disajikan' ? 'ready' : '')}
            >
              <span className="track-pulse" />
              <div>
                <strong>
                  {m.name} · {statusText[m.status] || 'Status diperbarui'}
                </strong>
                <small>
                  {m.queue ? 'Antrean ke-' + m.queue + ' · ' : ''}
                  {m.orderType === 'dine_in' ? 'Makan di tempat' : 'Bawa pulang'}
                </small>
              </div>
              <span className="track-status">
                {m.status === 'siap_disajikan' ? <Utensils size={18} /> : <Coffee size={18} />}
              </span>
            </div>
          ))}
        {tracking?.found && !tracking.matches && (
          <div className={'track-result ' + (tracking.status === 'siap_disajikan' ? 'ready' : '')}>
            <span className="track-pulse" />
            <div>
              <strong>{statusText[tracking.status] || 'Status diperbarui'}</strong>
              <small>
                {tracking.orderType === 'dine_in' ? 'Pesanan dine-in' : 'Pesanan take away'}
              </small>
            </div>
            <span className="track-status">
              {tracking.status === 'siap_disajikan' ? <Utensils size={18} /> : <Coffee size={18} />}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
