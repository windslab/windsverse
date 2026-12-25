import { errorResponse } from '@/lib/store';
import { Fault } from '@/lib/engine';
import { filmName } from '@/lib/film-ids';
import { addMemoir, listMemoirs, mediaType, removeMemoir } from '@/lib/memoirs';
import {
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MEMOIR_TITLE,
  type Memoir,
  type MemoirType,
} from '@/lib/memoir-types';
import { adminOrNull, listPhotos } from '@/lib/photos';

export const dynamic = 'force-dynamic';
const adminOnly = async (req: Request) => {
  if (
    req.headers.get('origin') !== new URL(req.url).origin ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  )
    throw new Fault('Permintaan harus berasal dari aplikasi ini.', 403);
  if (!(await adminOrNull(req))) throw new Fault('Hanya admin yang dapat mengubah Memoirs.', 403);
};

/** Everything on show, newest first; `own=1` leaves out the guests' camera photos. */
export async function GET(req: Request) {
  try {
    const own = new URL(req.url).searchParams.get('own') === '1',
      [memoirs, photos] = await Promise.all([
        listMemoirs(),
        own ? [] : listPhotos({ memoirs: true }),
      ]),
      guests: Memoir[] = photos.slice(0, 24).map((p) => ({
        id: p.id,
        type: 'photo',
        title: 'Story of Winds, film ' + filmName(p.film),
        src: '/api/photos/' + p.id,
        thumb: '/api/photos/' + p.id,
      }));
    return Response.json(
      { items: [...memoirs, ...guests] },
      { headers: { 'Cache-Control': own ? 'no-store' : 'public, max-age=60' } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    await adminOnly(req);
    if (Number(req.headers.get('content-length')) > MAX_VIDEO_BYTES + 1024 * 1024)
      throw new Fault('Video maksimal 30 MB.', 413);
    const form = await req.formData(),
      file = form.get('file'),
      thumb = form.get('thumb'),
      type = String(form.get('type')) as MemoirType,
      title = String(form.get('title') || '')
        .trim()
        .slice(0, MEMOIR_TITLE);
    if (!(file instanceof File) || !(thumb instanceof File)) throw new Fault('Pilih filenya dulu.');
    if (!['photo', 'video', 'painting'].includes(type)) throw new Fault('Jenisnya tidak dikenali.');
    const [bytes, small] = await Promise.all([file.arrayBuffer(), thumb.arrayBuffer()]),
      mime = mediaType(new Uint8Array(bytes.slice(0, 16))),
      thumbMime = mediaType(new Uint8Array(small.slice(0, 16)));
    if (!mime.startsWith(type === 'video' ? 'video/' : 'image/'))
      throw new Fault(
        type === 'video' ? 'Gunakan video MP4 atau WebM.' : 'Gunakan gambar JPEG atau WebP.',
      );
    if (bytes.byteLength > (type === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES))
      throw new Fault('Filenya terlalu besar.', 413);
    if (!thumbMime.startsWith('image/') || small.byteLength > 1024 * 1024)
      throw new Fault('Pratinjaunya tidak valid.');
    await addMemoir({ type, title, mime }, bytes, small, thumbMime);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request) {
  try {
    await adminOnly(req);
    const id = new URL(req.url).searchParams.get('id') || '';
    if (!/^[a-f0-9-]{36}$/.test(id)) throw new Fault('Tidak ditemukan.', 404);
    await removeMemoir(id);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
