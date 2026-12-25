'use client';
// Signing up on the enchanted paper at the bar of the Member Room. The paper asks, one question at
// a time; what the guest types appears on it as ink and is drunk by it. After the last yes the
// paper turns into their member card. The questions and fields here are ordinary HTML, so it
// works just as well with a keyboard or a screen reader.
import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { drawFront, loadImage, TEXTURE_HEIGHT, TEXTURE_WIDTH } from '../member/card-art';
import { cardFace, TOKEN_KEY, type PublicCard } from '../member/member-card';
import type { Line } from './ink-paper';
import type { GalleryApi } from './scene';
import styles from './gallery.module.css';

type Step = 'name' | 'phone' | 'birthday' | 'check' | 'sending' | 'card';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const longDate = (iso: string) => {
  const day = new Date(iso + 'T00:00:00Z');
  return isNaN(+day)
    ? ''
    : day.toLocaleDateString('id-ID', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
};

export default function JoinPaper({
  api,
  ready,
  onBack,
}: {
  api: React.RefObject<GalleryApi | null>;
  ready: boolean;
  onBack: () => void;
}) {
  const [step, setStep] = useState<Step>('name'),
    [name, setName] = useState(''),
    [phone, setPhone] = useState(''),
    [birthday, setBirthday] = useState(''),
    [invite, setInvite] = useState(''),
    [asked, setAsked] = useState(false),
    [agree, setAgree] = useState(false),
    [error, setError] = useState(''),
    [token, setToken] = useState(''),
    [shown, setShown] = useState(false),
    [lift, setLift] = useState(0);
  const field = useRef<HTMLInputElement>(null),
    title = useRef<HTMLHeadingElement>(null),
    alive = useRef(true),
    first = name.trim().split(/\s+/)[0] || '';

  // What the paper says, and what the guest has written on it so far.
  useEffect(() => {
    if (!ready || step === 'card') return;
    const own = (key: string, text: string, y: number, size = 0.08): Line => ({
        key,
        text,
        y,
        size,
        own: true,
      }),
      answer = (key: string, text: string, y: number, size = 0.105): Line[] =>
        text ? [{ key, text, y, size }] : [];
    const lines: Line[] =
      step === 'name'
        ? [
            own('hello', 'Halo. Aku kertas Winds Space.', 0.17),
            own('name?', 'Siapa namamu?', 0.29, 0.1),
            ...answer('name', name, 0.52, 0.14),
          ]
        : step === 'phone'
          ? [
              own('met', `Senang bertemu, ${first}.`, 0.17),
              own('phone?', 'Berapa nomor WhatsApp-mu?', 0.29, 0.088),
              ...answer('phone', phone, 0.52, 0.12),
            ]
          : step === 'birthday'
            ? [
                own('noted', 'Sudah kuingat.', 0.17),
                own('birthday?', 'Kapan ulang tahunmu?', 0.29, 0.1),
                ...answer('birthday', birthday && longDate(birthday), 0.52, 0.11),
              ]
            : step === 'check'
              ? [
                  own('right?', 'Apakah semua ini benar?', 0.17, 0.09),
                  ...answer('name=', name.trim(), 0.37, 0.12),
                  ...answer('phone=', phone.trim(), 0.52, 0.105),
                  ...answer('birthday=', birthday && longDate(birthday), 0.66, 0.095),
                  ...answer('invite=', invite, 0.79, 0.08),
                ]
              : [];
    api.current?.write(lines);
  }, [api, ready, step, name, phone, birthday, invite, first]);
  useEffect(() => {
    alive.current = true;
    const gallery = api.current;
    return () => {
      alive.current = false;
      gallery?.write([]);
      gallery?.become(null);
      gallery?.typing(false);
    };
  }, [api, ready]);
  // On a phone the keyboard lies over the page: the words move up with it, and so does the paper.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const fit = () => {
      const covered = Math.max(0, innerHeight - view.height - view.offsetTop);
      setLift(covered > 120 ? covered : 0);
      api.current?.typing(covered > 120);
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
    };
  }, [api]);
  useEffect(() => {
    // The camera is still on its way at first; focusing must not scroll the page along.
    (field.current ?? title.current)?.focus({ preventScroll: true });
  }, [step, shown]);

  const send = async () => {
    setError('');
    setStep('sending');
    try {
      const drunk = wait(1900),
        response = await fetch('/api/public', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            action: 'member.signup',
            name: name.trim(),
            phone: phone.trim(),
            birthday,
            inviteCode: invite.trim(),
          }),
        }),
        made = (await response.json()) as { token?: string; error?: string };
      if (!response.ok || !made.token) throw Error(made.error || 'Pendaftaran belum berhasil.');
      try {
        localStorage.setItem(TOKEN_KEY, made.token);
      } catch {}
      if (!alive.current) return;
      setToken(made.token);
      // The card itself, as the member sees it from now on. Should it not load, the member has it anyway.
      const card = await fetch('/api/public?member=' + encodeURIComponent(made.token), {
          cache: 'no-store',
        })
          .then((r) => (r.ok ? (r.json() as Promise<PublicCard>) : null))
          .catch(() => null),
        art = card && (await loadImage(card.design.front));
      await drunk;
      if (!alive.current) return;
      setStep('card');
      if (!card || !api.current) return setShown(true);
      const canvas = document.createElement('canvas');
      canvas.width = TEXTURE_WIDTH;
      canvas.height = TEXTURE_HEIGHT;
      drawFront(canvas, cardFace(card), card.design, art);
      api.current.become(canvas, () => alive.current && setShown(true));
    } catch (e) {
      if (!alive.current) return;
      setError(e instanceof TypeError ? 'Koneksi terputus. Coba lagi.' : (e as Error).message);
      setStep('check');
    }
  };
  const next = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (step === 'name') {
      if (name.trim().length < 2) return setError('Tulis namamu, minimal 2 huruf.');
      setStep('phone');
    } else if (step === 'phone') {
      if (phone.replace(/\D/g, '').length < 9) return setError('Nomornya belum lengkap.');
      setStep('birthday');
    } else if (step === 'birthday') setStep('check');
    else if (step === 'check') {
      if (!agree) return setError('Centang persetujuannya dulu, ya.');
      void send();
    }
  };
  const input =
    step === 'name'
      ? {
          label: 'Namamu',
          value: name,
          set: setName,
          rest: {
            type: 'text',
            maxLength: 40,
            autoComplete: 'name',
            enterKeyHint: 'next' as const,
          },
        }
      : step === 'phone'
        ? {
            label: 'Nomor WhatsApp',
            value: phone,
            set: setPhone,
            rest: {
              type: 'tel',
              maxLength: 20,
              autoComplete: 'tel',
              placeholder: '0812 3456 7890',
              enterKeyHint: 'next' as const,
            },
          }
        : step === 'birthday'
          ? {
              label: 'Tanggal lahir (boleh dilewati)',
              value: birthday,
              set: setBirthday,
              rest: { type: 'date', autoComplete: 'bday' },
            }
          : null;

  return (
    <section
      className={styles.room + ' ' + styles.join}
      aria-labelledby="room-name"
      style={lift ? { bottom: lift + 10 } : undefined}
      data-typing={lift ? true : undefined}
    >
      <h2
        id="room-name"
        ref={title}
        tabIndex={-1}
        className={step === 'card' && shown ? undefined : styles.hidden}
      >
        {step === 'card' ? `Selamat datang, ${first}` : 'Daftar jadi member'}
      </h2>
      {step === 'sending' || (step === 'card' && !shown) ? (
        <p role="status">
          {step === 'card' ? 'Kertasnya berubah…' : 'Kertasnya sedang mengingat…'}
        </p>
      ) : step === 'card' ? (
        <>
          <p>Kartumu aktif setelah transaksi pertama di kasir.</p>
          <div className={styles.actions}>
            <a className={styles.primary} href={'/member/' + token}>
              Buka kartuku
            </a>
            <button type="button" className={styles.quiet} onClick={onBack}>
              Kembali ke ruangan
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={next} noValidate>
          {input ? (
            <label className={styles.line}>
              <span>{input.label}</span>
              <input
                key={step}
                ref={field}
                value={input.value}
                onChange={(e) => input.set(e.target.value)}
                aria-invalid={!!error || undefined}
                aria-describedby={error ? 'join-error' : undefined}
                {...input.rest}
              />
            </label>
          ) : (
            <>
              <label className={styles.agree}>
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                />
                <span>
                  Nama dan nomor HP-ku dipakai hanya untuk kartu member Winds Space. Aku bisa minta
                  datanya dihapus kapan saja.
                </span>
              </label>
              {asked && (
                <label className={styles.line}>
                  <span>Kode ajak teman</span>
                  <input
                    ref={field}
                    value={invite}
                    onChange={(e) => setInvite(e.target.value.toUpperCase())}
                    placeholder="AJAK-XXXX"
                    maxLength={12}
                    autoComplete="off"
                  />
                </label>
              )}
            </>
          )}
          {error && (
            <p id="join-error" role="alert" className={styles.wrong}>
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <button className={styles.primary}>
              {step === 'check' ? (
                'Ya, buat kartuku'
              ) : (
                <>
                  {step === 'birthday' && !birthday ? 'Lewati' : 'Lanjut'} <ArrowRight size={18} />
                </>
              )}
            </button>
            {step === 'name' ? (
              <button type="button" className={styles.quiet} onClick={onBack}>
                Kembali ke ruangan
              </button>
            ) : (
              <button
                type="button"
                className={styles.quiet}
                onClick={() => {
                  setError('');
                  setStep(step === 'phone' ? 'name' : step === 'birthday' ? 'phone' : 'name');
                }}
              >
                {step === 'check' ? 'Ada yang salah' : 'Sebelumnya'}
              </button>
            )}
            {step === 'check' && !asked && (
              <button type="button" className={styles.quiet} onClick={() => setAsked(true)}>
                Punya kode ajak?
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
