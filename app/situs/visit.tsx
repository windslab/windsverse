'use client';
import { MessageCircle, Navigation, Star } from 'lucide-react';
import type { Row } from '@/lib/model';
import { DAY_LABEL, hoursRange } from '@/lib/hours';
import { reviewLink } from '../review-button';
import TrackOrder from '../track-order';
import { Rise } from './words';
import styles from './site.module.css';

const waNumber = (value: string) => value.replace(/\D/g, '').replace(/^0/, '62');

export function Visit({ profile, today }: { profile: Row; today: string }) {
  const hours = hoursRange(profile),
    closed: string[] = profile.closedDays || [],
    wa = waNumber(profile.whatsapp || ''),
    review = reviewLink(profile as { reviewUrl?: string; mapsUrl?: string });
  return (
    <section className={styles.block} id="lokasi" aria-labelledby="judul-lokasi">
      <div className={styles.blockHead}>
        <Rise id="judul-lokasi" text="Lokasi dan jam buka" />
      </div>
      <div className={styles.visit}>
        <div className={styles.where}>
          {profile.address && <p className={styles.address}>{profile.address}</p>}
          {hours && (
            <>
              <ul className={styles.days} data-move="arrive">
                {Object.entries(DAY_LABEL).map(([day, name], i) => (
                  <li
                    key={day}
                    style={{ '--i': i / 7 } as React.CSSProperties}
                    data-closed={closed.includes(day) || undefined}
                    data-today={day === today || undefined}
                  >
                    <span>{name}</span>
                    <b>{closed.includes(day) ? 'Tutup' : hours}</b>
                  </li>
                ))}
              </ul>
              <small>Waktu Indonesia Tengah (WITA). Belum ada reservasi meja.</small>
            </>
          )}
          <div className={styles.actions}>
            {profile.mapsUrl && (
              <a
                className={styles.primary}
                href={profile.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Navigation size={17} aria-hidden /> Petunjuk arah
              </a>
            )}
            {wa.length >= 9 && (
              <a
                className={styles.second}
                href={'https://wa.me/' + wa}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={17} aria-hidden /> WhatsApp
              </a>
            )}
            {review && (
              <a className={styles.second} href={review} target="_blank" rel="noopener noreferrer">
                <Star size={17} aria-hidden /> Beri ulasan
              </a>
            )}
          </div>
        </div>
        {profile.mapsEmbed && (
          <iframe
            className={styles.map}
            src={profile.mapsEmbed}
            title="Peta lokasi Winds Space"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        )}
      </div>
      <div className={styles.track} id="pesanan" data-move="arrive">
        <TrackOrder />
      </div>
    </section>
  );
}
