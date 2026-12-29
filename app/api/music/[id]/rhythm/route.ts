import { env } from 'cloudflare:workers';
import { getTrack } from '@/lib/music';

/** The beats of a song, for the musicians in the Noisegasm room. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const track = await getTrack((await params).id),
    notes = track?.rhythm ? await env.BUCKET?.get('rhythm/' + track.id) : null;
  if (!notes) return new Response('Not found', { status: 404 });
  return new Response(notes.body, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
