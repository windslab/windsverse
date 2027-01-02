import type { Metadata } from 'next';
import Gallery from '../gallery/gallery';

// "winds verse 3D": the gallery that was the front page until January 2027, kept whole and working.
// To put it back, let app/page.tsx return <Gallery /> again (see CATATAN_PERUBAHAN_CLAUDE.md, 106).
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'winds verse 3D', robots: { index: false } };
export default function Windsverse3D() {
  return <Gallery />;
}
