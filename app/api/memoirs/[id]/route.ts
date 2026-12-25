import { env } from 'cloudflare:workers';

/** The file itself. Safari only plays a film that can be asked for in parts. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params,
    missing = () => new Response('Not found', { status: 404 });
  if (!/^[a-f0-9-]{36}$/.test(id)) return missing();
  const key = 'memoir/' + id + (new URL(req.url).searchParams.get('thumb') ? '/thumb' : ''),
    asked = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  const headers = new Headers({
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'",
  });
  if (asked) {
    const head = await env.BUCKET?.head(key);
    if (!head) return missing();
    const from = Number(asked[1]),
      to = Math.min(asked[2] ? Number(asked[2]) : head.size - 1, head.size - 1);
    if (from > to)
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': 'bytes */' + head.size },
      });
    const part = await env.BUCKET!.get(key, { range: { offset: from, length: to - from + 1 } });
    if (!part) return missing();
    headers.set('Content-Type', head.httpMetadata?.contentType || 'application/octet-stream');
    headers.set('Content-Range', `bytes ${from}-${to}/${head.size}`);
    headers.set('Content-Length', String(to - from + 1));
    return new Response(part.body, { status: 206, headers });
  }
  const whole = await env.BUCKET?.get(key);
  if (!whole) return missing();
  headers.set('Content-Type', whole.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Content-Length', String(whole.size));
  return new Response(whole.body, { headers });
}
