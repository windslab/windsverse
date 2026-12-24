'use client';
import { useEffect, useState } from 'react';
import { ArrowRight, Coffee, Eye, EyeOff, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useStaffTheme } from './staff-look';
import Cafe from './cafe';
import { BrandMark } from '@/components/brand-mark';
export default function Login() {
  const look = useStaffTheme();
  const [ready, setReady] = useState(false),
    [signedIn, setSignedIn] = useState(false),
    [canActivate, setCanActivate] = useState(false),
    [activate, setActivate] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [show, setShow] = useState(false),
    [id, setId] = useState(''),
    [pin, setPin] = useState(''),
    [confirm, setConfirm] = useState(''),
    [setupCode, setSetupCode] = useState(''),
    [ownerName, setOwnerName] = useState(''),
    [logo, setLogo] = useState('');
  async function status() {
    try {
      const r = await fetch('/api/auth', { cache: 'no-store' }),
        d: any = await r.json();
      if (!r.ok) throw Error(d.error);
      setSignedIn(!!d.actor);
      setCanActivate(d.canActivate);
      setActivate(d.canActivate);
      setError('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    void status();
    fetch('/api/public', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: any) => setLogo(d.settings?.[0]?.logo || ''))
      .catch(() => {});
  }, []);
  if (!ready)
    return (
      <main className="login">
        <BrandMark logo={logo} />
        <p>Menyiapkan ruang kafe…</p>
      </main>
    );
  if (signedIn) return <Cafe name="" look={look} />;
  return (
    <main className="auth-page">
      {look.classic ? (
        <section className="auth-story">
          <div className="brand">
            <BrandMark logo={logo} />
            <div>
              <strong>WINDS SPACE</strong>
              <small>CAFE MANAGEMENT</small>
            </div>
          </div>
          <div>
            <p className="eyebrow">RUANG KERJA TIM KAFE</p>
            <h1>
              Setiap shift,
              <br />
              cerita baru.
            </h1>
            <p>
              Pesanan, jadwal, dan hasil kerja tim.
              <br />
              Semuanya dimulai dari sini.
            </p>
            <div className="auth-scene" aria-hidden="true">
              <span className="auth-steam">∿ ∿ ∿</span>
              <Coffee size={100} strokeWidth={1} />
              <div className="auth-counter" />
              <span className="auth-dot dot-one" />
              <span className="auth-dot dot-two" />
            </div>
          </div>
          <small>Coffee, Space & Conversation</small>
        </section>
      ) : (
        <header className="auth-top">
          <a className="brand" href="/">
            <BrandMark logo={logo} />
            <strong>Winds Space</strong>
          </a>
          <button
            type="button"
            className="icon-button"
            aria-label={look.theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            onClick={look.toggle}
          >
            {look.theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </header>
      )}
      <section className="auth-panel">
        <div className="auth-card">
          {look.classic ? (
            <>
              <span className="auth-icon">
                <ShieldCheck size={25} />
              </span>
              <p className="eyebrow">{activate ? 'AKTIVASI PEMILIK' : 'SELAMAT DATANG KEMBALI'}</p>
              <h2>{activate ? 'Buat akses admin.' : 'Masuk ke ruang kafe.'}</h2>
              <p className="muted">
                {activate
                  ? 'Masukkan kode penyiapan, lalu tentukan ID dan PIN milikmu. Setelah disimpan, gunakan keduanya untuk masuk dari perangkat mana pun.'
                  : 'Gunakan ID dan PIN yang diberikan admin. Admin dan karyawan masuk di halaman yang sama.'}
              </p>
            </>
          ) : (
            <>
              <h1>{activate ? 'Buat akses admin' : 'Masuk staf'}</h1>
              <p className="muted">
                {activate
                  ? 'Masukkan kode penyiapan, lalu tentukan ID dan PIN milikmu.'
                  : 'Pakai ID dan PIN dari admin.'}
              </p>
            </>
          )}
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (activate && pin !== confirm) {
                setError('Konfirmasi PIN belum sama.');
                return;
              }
              setBusy(true);
              setError('');
              try {
                const r = await fetch('/api/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: activate ? 'activate' : 'login',
                      loginId: id,
                      pin,
                      ...(activate ? { setupCode, name: ownerName } : {}),
                    }),
                  }),
                  d: any = await r.json();
                if (!r.ok) throw Error(d.error);
                setPin('');
                setConfirm('');
                setSetupCode('');
                window.location.replace('/login');
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {activate && (
              <>
                <div className="field">
                  <label htmlFor="setup-code">Kode penyiapan</label>
                  <input
                    id="setup-code"
                    type="password"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value)}
                  />
                  <small>Kode rahasia yang kamu simpan di pengaturan hosting.</small>
                </div>
                <div className="field">
                  <label htmlFor="owner-name">Nama pemilik</label>
                  <input
                    id="owner-name"
                    maxLength={60}
                    placeholder="Contoh: Winds"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>
              </>
            )}
            <div className="field">
              <label htmlFor="login-id">ID {activate ? 'admin' : 'karyawan / admin'}</label>
              <input
                id="login-id"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                minLength={3}
                maxLength={32}
                pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,31}"
                required
                placeholder={activate ? 'Contoh: winds.admin' : 'Masukkan ID kamu'}
                value={id}
                onChange={(e) => setId(e.target.value)}
              />
              {activate && <small>3–32 karakter; huruf, angka, titik, _ atau -.</small>}
            </div>
            <div className="field">
              <label htmlFor="login-pin">PIN {activate ? 'baru' : ''}</label>
              <div className="pin-input">
                <input
                  id="login-pin"
                  name="password"
                  type={show ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete={activate ? 'new-password' : 'current-password'}
                  minLength={8}
                  maxLength={12}
                  pattern="[0-9]{8,12}"
                  required
                  placeholder="8–12 angka"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={show ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {activate && <small>Hindari angka berurutan atau angka yang sama berulang.</small>}
            </div>
            {activate && (
              <div className="field">
                <label htmlFor="confirm-pin">Ulangi PIN baru</label>
                <input
                  id="confirm-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={12}
                  pattern="[0-9]{8,12}"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="button primary auth-submit" disabled={busy}>
              {busy ? 'Memproses…' : activate ? 'Aktifkan & masuk' : 'Masuk'}
              {look.classic && <ArrowRight size={18} />}
            </button>
          </form>
          {!activate && (
            <p className="auth-help">
              Lupa ID atau PIN? Hubungi admin kafe untuk mengatur ulang aksesmu.
            </p>
          )}
          {canActivate && (
            <button
              className="text-link"
              onClick={() => {
                setActivate(!activate);
                setError('');
                setPin('');
                setConfirm('');
              }}
            >
              {activate ? 'Sudah memiliki akun? Masuk' : 'Aktifkan login admin pertama'}
            </button>
          )}
          <div className="auth-footer">
            {look.classic ? (
              <>
                <a href="/menu" className="button auth-home-link">
                  Lihat menu kafe
                  <ArrowRight size={15} />
                </a>
                <a href="/" className="button auth-home-link">
                  Winds Verse
                  <ArrowRight size={15} />
                </a>
              </>
            ) : (
              <>
                <a href="/menu" className="text-link">
                  Menu kafe
                </a>
                <a href="/" className="text-link">
                  Halaman utama
                </a>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
