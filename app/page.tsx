import type { Metadata } from 'next';
import { GET } from './api/public/route';
import { cafeDay, cafeHour } from '@/lib/hours';
import Site, { type PublicData } from './situs/site';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Winds Space | Kopi, buku, dan halaman hijau di Pangkep',
  description:
    'Lihat menu dan harga, koleksi buku, kartu member, jam buka, dan lokasi kafe Winds Space di Pangkep, Sulawesi Selatan.',
};

/** The menu as the public address answers it (kept per data version there), so it is in the first page. */
async function load(): Promise<PublicData | null> {
  try {
    const res = await GET(new Request('https://windsverse.com/api/public'));
    return res.ok ? ((await res.json()) as PublicData) : null;
  } catch {
    return null;
  }
}
export default async function Home() {
  return <Site first={await load()} hour={cafeHour()} day={cafeDay()} />;
}
