'use client';
// Cafe Management → Story of Winds: what hangs and plays in the Memoirs room of the gallery.
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Trash2, Upload } from 'lucide-react';
import { MAX_VIDEO_BYTES, MEMOIR_TITLE, type Memoir, type MemoirType } from '@/lib/memoir-types';

const NAMES: Record<MemoirType, string> = { photo: 'Foto', video: 'Video', painting: 'Lukisan' };

/** Drawn again on the device: smaller, and without the place and time a phone hides in a photo. */
async function redraw(from: ImageBitmap | HTMLVideoElement, w: number, h: number, side?: number) {
  const canvas = document.createElement('canvas'),
    k = side ? Math.min(1, side / Math.max(w, h)) : Math.max(512 / w, 384 / h);
  canvas.width = side ? Math.round(w * k) : 512;
  canvas.height = side ? Math.round(h * k) : 384;
  canvas
    .getContext('2d')!
    .drawImage(from, (canvas.width - w * k) / 2, (canvas.height - h * k) / 2, w * k, h * k);
  return new Promise<Blob>((done, fail) =>
    canvas.toBlob((b) => (b ? done(b) : fail(Error('Gambar tidak terbaca.'))), 'image/jpeg', 0.86),
  );
}

async function firstFrame(file: File) {
  const video = document.createElement('video'),
    url = URL.createObjectURL(file);
  try {
    video.muted = video.playsInline = true;
    video.preload = 'auto';
    await new Promise<void>((done, fail) => {
      const no = () => fail(Error('Video ini tidak bisa diputar di browser. Pakai MP4 (H.264).'));
      video.onseeked = () => done();
      video.onloadeddata = () => {
        video.currentTime = Math.min(1, (video.duration || 0) / 2);
      };
      video.onerror = no;
      setTimeout(no, 15_000);
      video.src = url;
    });
    return await redraw(video, video.videoWidth, video.videoHeight);
  } finally {
    video.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

export default function MemoirsAdmin() {
  const [items, setItems] = useState<Memoir[] | null>(null),
    [type, setType] = useState<MemoirType>('photo'),
    [title, setTitle] = useState(''),
    [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/memoirs?own=1', { cache: 'no-store' });
      if (!res.ok) throw Error();
      setItems(((await res.json()) as { items: Memoir[] }).items);
    } catch {
      toast.error('Isi Memoirs belum dapat dimuat.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const add = async (files: File[]) => {
    let done = 0;
    for (const file of files) {
      setBusy(`Mengunggah ${done + 1} dari ${files.length}…`);
      try {
        const body = new FormData();
        body.set('type', type);
        body.set('title', title);
        if (type === 'video') {
          if (file.size > MAX_VIDEO_BYTES) throw Error(file.name + ' lebih dari 30 MB.');
          body.set('thumb', await firstFrame(file), 'thumb.jpg');
          body.set('file', file);
        } else {
          const bitmap = await createImageBitmap(file).catch(() => {
            throw Error(file.name + ' tidak terbaca. Pakai JPEG, PNG, atau WebP.');
          });
          body.set('thumb', await redraw(bitmap, bitmap.width, bitmap.height), 'thumb.jpg');
          body.set('file', await redraw(bitmap, bitmap.width, bitmap.height, 1600), 'foto.jpg');
          bitmap.close();
        }
        const res = await fetch('/api/memoirs', { method: 'POST', body });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw Error(data.error || 'Belum terunggah.');
        }
        done++;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Belum terunggah.');
      }
    }
    setBusy('');
    if (done) {
      toast.success(done + ' ' + NAMES[type].toLowerCase() + ' masuk ke Memoirs');
      setTitle('');
      void load();
    }
  };
  const remove = async (item: Memoir) => {
    if (!confirm('Hapus dari Memoirs? Tidak bisa dikembalikan.')) return;
    const res = await fetch('/api/memoirs?id=' + item.id, { method: 'DELETE' });
    if (!res.ok) return void toast.error('Belum terhapus.');
    setItems((list) => list && list.filter((one) => one.id !== item.id));
    toast.success('Dihapus dari Memoirs');
  };

  return (
    <section className="panel camera-admin-section">
      <h2>Isi ruangan Memoirs</h2>
      <p className="muted">
        Foto dan video diputar di TV tabung, lukisan digantung di dinding. Video paling besar 30 MB.
      </p>
      <div className="camera-admin-config">
        <label>
          Jenis
          <select value={type} onChange={(e) => setType(e.target.value as MemoirType)}>
            {Object.entries(NAMES).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Judul (boleh kosong)
          <input
            value={title}
            maxLength={MEMOIR_TITLE}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="button primary" aria-disabled={!!busy}>
          <Upload size={16} /> {busy || 'Pilih ' + NAMES[type].toLowerCase()}
          <input
            type="file"
            hidden
            multiple
            disabled={!!busy}
            accept={type === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/*'}
            onChange={(e) => {
              const files = [...(e.target.files || [])];
              e.target.value = '';
              if (files.length) void add(files);
            }}
          />
        </label>
      </div>
      {!!items?.length && (
        <div className="camera-photo-grid">
          {items.map((item) => (
            <figure key={item.id} className="camera-photo">
              <img
                src={item.thumb}
                alt={item.title || NAMES[item.type]}
                loading="lazy"
                style={{ aspectRatio: '4 / 3' }}
              />
              <figcaption>
                <small>
                  {NAMES[item.type]}
                  {item.title && ' · ' + item.title}
                </small>
                <button
                  className="icon-button"
                  aria-label={'Hapus ' + (item.title || NAMES[item.type])}
                  onClick={() => void remove(item)}
                >
                  <Trash2 size={16} />
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
