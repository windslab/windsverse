// The Memoirs room: photos, films and paintings the owner puts up, in R2 (`memoir/<id>` and a small
// `memoir/<id>/thumb`) with a `records` row (kind 'memoir') each. Unlike the guests' camera photos
// they never expire.
import { env } from 'cloudflare:workers';
import { database } from './store';
import { Fault } from './engine';
import type { Memoir, MemoirType } from './memoir-types';

export type MemoirRecord = {
  id: string;
  type: MemoirType;
  title: string;
  mime: string;
  createdAt: string;
};

export async function listMemoirs(): Promise<Memoir[]> {
  const rows = await database()
    .prepare(
      "SELECT data FROM records WHERE kind='memoir' ORDER BY json_extract(data,'$.createdAt') DESC LIMIT 200",
    )
    .all<{ data: string }>();
  return rows.results.map((row) => {
    const { id, type, title } = JSON.parse(row.data) as MemoirRecord;
    return { id, type, title, src: '/api/memoirs/' + id, thumb: '/api/memoirs/' + id + '?thumb=1' };
  });
}

/** What a file really is, told by its first bytes. */
export function mediaType(bytes: Uint8Array): string {
  const text = (from: number, to: number) => new TextDecoder().decode(bytes.slice(from, to));
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  if (text(4, 8) === 'ftyp') return 'video/mp4';
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)
    return 'video/webm';
  return '';
}

export async function addMemoir(
  record: Omit<MemoirRecord, 'id' | 'createdAt'>,
  file: ArrayBuffer,
  thumb: ArrayBuffer,
  thumbMime: string,
) {
  if (!env.BUCKET) throw new Fault('Penyimpanan belum tersedia.', 503);
  const row: MemoirRecord = {
    ...record,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  await Promise.all([
    env.BUCKET.put('memoir/' + row.id, file, { httpMetadata: { contentType: row.mime } }),
    env.BUCKET.put('memoir/' + row.id + '/thumb', thumb, {
      httpMetadata: { contentType: thumbMime },
    }),
  ]);
  await database()
    .prepare("INSERT INTO records(id,kind,data) VALUES(?,'memoir',?)")
    .bind(row.id, JSON.stringify(row))
    .run();
}

export async function removeMemoir(id: string) {
  await database().prepare("DELETE FROM records WHERE id=? AND kind='memoir'").bind(id).run();
  await env.BUCKET?.delete(['memoir/' + id, 'memoir/' + id + '/thumb']);
}
