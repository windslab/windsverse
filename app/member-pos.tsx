'use client';
// The member box in the till (Kasir POS): find a member by phone, code or name, sign up a new one,
// see their card at a glance, use a free drink, and see what this order will earn. Gifts need the
// card's whole code (typed or scanned from the member's own card), not just a name or number.
import { useEffect, useMemo, useState } from 'react';
import { CupSoda, Gift, Ticket, UserPlus, X } from 'lucide-react';
import { money, type Row, type State } from '@/lib/model';
import {
  claimStatus,
  memberCard,
  memberRules,
  normalizePhone,
  orderEarnings,
  stampRule,
  upcomingReward,
  voucherFits,
  voucherValue,
  freeDrinkLabel,
  STAMPS_PER_CARD,
} from '@/lib/member';
import { normalizeMemberCode } from '@/lib/member-code';

export type MemberFree = { voucherId: string; productId: string; code: string } | null;

export default function MemberPos({
  s,
  busy,
  memberId,
  memberFree,
  cart,
  discount,
  live,
  day,
  onMember,
  onFree,
  act,
}: {
  s: State;
  busy: boolean;
  memberId: string;
  memberFree: MemberFree;
  cart: Row[];
  discount: number;
  /** A live order (not one entered for a past shift): only these use a stamp reward at once. */
  live: boolean;
  /** The café day the order lands on. */
  day: string;
  onMember: (id: string, name: string) => void;
  onFree: (free: MemberFree) => void;
  act: (action: string, payload: Record<string, unknown>, success?: string) => Promise<unknown>;
}) {
  const [query, setQuery] = useState(''),
    [signup, setSignup] = useState(false),
    [form, setForm] = useState({ name: '', phone: '', birthday: '', inviteCode: '' }),
    // The member whose whole card code was entered, and what is being typed to check it.
    [verified, setVerified] = useState(''),
    [codeInput, setCodeInput] = useState('');
  const rules = memberRules(s);
  // The stamp counts for the day the order lands on: today, or the past date chosen.
  const dayName = live
    ? 'hari ini'
    : new Date(day + 'T12:00:00+08:00').toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Makassar',
      });
  const member = s.members.find((m) => m.id === memberId);
  const card = useMemo(() => (member ? memberCard(s, member) : null), [s, member]);
  // Rewards the cashier took off by hand ("batal pakai"): not put back on by themselves.
  const [declined, setDeclined] = useState<string[]>([]);
  // The stamp 5 or 10 this very order earns: its reward comes off this order (it goes first).
  const upcoming =
    live && member && card && cart.length
      ? upcomingReward(
          s,
          member,
          cart.map((i) => ({ productId: i.id, quantity: i.quantity, price: i.price })),
          day,
        )
      : null;
  const offers = [
    ...(upcoming
      ? [{ id: upcoming.id, type: upcoming.type, slot: upcoming.slot, expiresAt: '', now: true }]
      : []),
    ...(card?.vouchers ?? [])
      .filter((v) => v.status === 'tersedia')
      .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt))
      .map((v) => ({ id: v.id, type: v.type, slot: 0, expiresAt: v.expiresAt, now: false })),
  ];
  // A stamp reward (Rp5.000 off at stamp 5, a drink at stamp 10) is used by itself once the
  // whole card code is in: the one expiring first that fits this order, a free drink on the
  // dearest drink in the cart. Its value shows in the Diskon box. A drink taken out of the cart
  // moves the reward to another, or to nothing.
  const autoFree = ((): MemberFree => {
    if (!member || !card || member.status !== 'aktif' || verified !== member.id || !cart.length)
      return null;
    const open = offers.filter((v) => !declined.includes(member.id + ':' + v.id));
    for (const v of open) {
      if (v.type === 'potongan') return { voucherId: v.id, productId: '', code: member.code };
      const drink = cart
        .filter((i) =>
          voucherFits(
            s.products.find((p) => p.id === i.id),
            rules,
          ),
        )
        .sort((a, b) => b.price - a.price)[0];
      if (drink) return { voucherId: v.id, productId: drink.id, code: member.code };
    }
    return null;
  })();
  const freeKey = JSON.stringify(memberFree);
  const autoKey = JSON.stringify(autoFree);
  const keepChosen =
    !!memberFree &&
    offers.some((v) => v.id === memberFree.voucherId) &&
    (!memberFree.productId || cart.some((i) => i.id === memberFree.productId));
  useEffect(() => {
    if (!keepChosen && freeKey !== autoKey) onFree(autoFree);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keepChosen, freeKey, autoKey]);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const phone = normalizePhone(q);
    return s.members
      .filter(
        (m) =>
          m.code.toLowerCase().includes(q) ||
          (phone.length >= 4 && m.phone.includes(phone.replace(/^0/, ''))) ||
          m.name.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, s.members]);
  const upcomingId = upcoming?.id ?? '';
  // What this order will earn, worked out the same way the card does.
  const preview = (() => {
    if (!member || !cart.length) return null;
    const freeItem = memberFree?.productId ? cart.find((i) => i.id === memberFree.productId) : null;
    const items = cart.map((i) => ({ productId: i.id, quantity: i.quantity, price: i.price }));
    const subtotal = items.reduce((v, i) => v + i.price * i.quantity, 0);
    const order = {
      id: 'preview',
      items,
      subtotal,
      discount:
        discount +
        (!memberFree
          ? 0
          : memberFree.productId
            ? freeItem
              ? voucherValue(rules, subtotal, freeItem.price)
              : 0
            : voucherValue(rules, subtotal)),
      memberFree: freeItem
        ? {
            productId: freeItem.id,
            value: voucherValue(rules, subtotal, freeItem.price),
            immediate: memberFree?.voucherId === upcomingId,
          }
        : undefined,
    };
    return orderEarnings(s, order, rules);
  })();

  if (!member)
    return (
      <div className="member-pos">
        <label>
          Member (opsional)
          <input
            value={query}
            placeholder="Scan QR, kode WSM-…, nomor HP, atau nama"
            autoComplete="off"
            onChange={(e) => {
              // A scanned QR (or the whole code typed) picks the card straight away.
              const exact = s.members.find((m) => m.code === normalizeMemberCode(e.target.value));
              if (exact) {
                onMember(exact.id, exact.name);
                setVerified(exact.id);
                setCodeInput('');
                setQuery('');
              } else setQuery(e.target.value);
            }}
          />
        </label>
        {matches.length > 0 && (
          <ul className="member-matches">
            {matches.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    onMember(m.id, m.name);
                    setVerified(normalizeMemberCode(query) === m.code ? m.id : '');
                    setCodeInput('');
                    setQuery('');
                  }}
                >
                  <b>{m.name}</b>
                  <small>
                    {m.code} · {m.phone}
                    {m.status === 'menunggu' ? ' · menunggu aktivasi' : ''}
                    {m.status === 'nonaktif' ? ' · nonaktif' : ''}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim().length >= 2 && !matches.length && (
          <small className="muted">Belum ada member dengan data itu.</small>
        )}
        {!signup ? (
          <button type="button" className="button" onClick={() => setSignup(true)}>
            <UserPlus size={15} /> Daftar member baru
          </button>
        ) : (
          <div className="member-signup">
            <input
              placeholder="Nama"
              value={form.name}
              maxLength={40}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              placeholder="Nomor HP"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <input
              placeholder="Kode ajak teman (opsional, AJAK-…)"
              value={form.inviteCode}
              maxLength={12}
              autoComplete="off"
              onChange={(e) => setForm({ ...form, inviteCode: e.target.value.toUpperCase() })}
            />
            <label>
              Tanggal lahir (opsional)
              <input
                type="date"
                value={form.birthday}
                onChange={(e) => setForm({ ...form, birthday: e.target.value })}
              />
            </label>
            <div className="row">
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={async () => {
                  const result = (await act('member.create', form, 'Member terdaftar')) as
                    | { id?: string }
                    | false;
                  if (result && result.id) {
                    onMember(result.id, form.name);
                    setVerified(result.id);
                    setForm({ name: '', phone: '', birthday: '', inviteCode: '' });
                    setSignup(false);
                  }
                }}
              >
                Daftarkan
              </button>
              <button type="button" className="button" onClick={() => setSignup(false)}>
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    );

  const pendingClaims = card!.claims.filter((c) => claimStatus(c) === 'menunggu');
  const codeOk = verified === member.id;
  const stamps = card!.current.stamps.length;
  const link = typeof location !== 'undefined' ? `${location.origin}/member/${member.token}` : '';
  const whatsapp =
    'https://wa.me/' +
    member.phone.replace(/^0/, '62') +
    '?text=' +
    encodeURIComponent(
      `Halo ${member.name}! Ini kartu member Winds Space kamu (${member.code}): ${link}`,
    );
  return (
    <div className="member-pos" data-selected>
      <div className="row between">
        <div>
          <strong>{member.name}</strong>
          <small className="muted">
            {' '}
            {member.code}
            {member.status === 'menunggu' && ' · aktif setelah transaksi ini memenuhi syarat'}
          </small>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Lepas member"
          onClick={() => {
            onMember('', '');
            onFree(null);
          }}
        >
          <X size={16} />
        </button>
      </div>
      {member.status === 'nonaktif' ? (
        <small className="warning">Kartu ini dinonaktifkan admin.</small>
      ) : (
        <>
          <div className="member-glance">
            <span>
              Kartu {card!.current.no}: {stamps}/{STAMPS_PER_CARD} stamp
            </span>
            <span>{card!.points.toLocaleString('id-ID')} poin</span>
            <span>{card!.fullCards} kartu penuh</span>
          </div>
          {!codeOk && (offers.length > 0 || pendingClaims.length > 0) && (
            <label className="member-code-check">
              Untuk memakai hadiah, scan QR atau ketik kode kartu lengkap dari HP member
              <input
                value={codeInput}
                placeholder="WSM-XXXX"
                autoComplete="off"
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (normalizeMemberCode(e.target.value) === member.code) setVerified(member.id);
                }}
              />
              {normalizeMemberCode(codeInput) && normalizeMemberCode(codeInput) !== member.code && (
                <small className="warning">Kode tidak cocok dengan kartu ini.</small>
              )}
            </label>
          )}
          {offers.map((v) => {
            const fitting = cart.filter((i) =>
              voucherFits(
                s.products.find((p) => p.id === i.id),
                rules,
              ),
            );
            const using = memberFree?.voucherId === v.id;
            const unavailable = member.status !== 'aktif' || !codeOk || (!!memberFree && !using);
            return (
              <div key={v.id} className="member-voucher" data-using={using || undefined}>
                {v.type === 'potongan' ? <Ticket size={15} /> : <CupSoda size={15} />}
                <span>
                  {v.now && <b>Stamp ke-{v.slot} dari pesanan ini: </b>}
                  {v.id.startsWith('r') && <b>Bonus ajak teman: </b>}
                  {v.type === 'potongan'
                    ? `Potongan ${money(rules.voucherDiscount)}`
                    : 'M' + freeDrinkLabel(rules.freeDrinkMax).slice(1)}
                </span>
                {using ? (
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      setDeclined((d) => [...d, member.id + ':' + v.id]);
                      onFree(null);
                    }}
                  >
                    batal pakai
                  </button>
                ) : v.type === 'potongan' ? (
                  <button
                    type="button"
                    className="button"
                    disabled={unavailable || !cart.length}
                    onClick={() => {
                      setDeclined((d) => d.filter((x) => x !== member.id + ':' + v.id));
                      onFree({ voucherId: v.id, productId: '', code: member.code });
                    }}
                  >
                    pakai
                  </button>
                ) : fitting.length ? (
                  <select
                    aria-label="Pakai minuman gratis untuk"
                    value=""
                    disabled={unavailable}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setDeclined((d) => d.filter((x) => x !== member.id + ':' + v.id));
                      onFree({ voucherId: v.id, productId: e.target.value, code: member.code });
                    }}
                  >
                    <option value="">pakai untuk…</option>
                    {fitting.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({money(i.price)}
                        {rules.freeDrinkMax > 0 && i.price > rules.freeDrinkMax
                          ? `, bayar selisih ${money(i.price - rules.freeDrinkMax)}`
                          : ''}
                        )
                      </option>
                    ))}
                  </select>
                ) : (
                  <small className="muted">tambahkan menu minuman dulu</small>
                )}
              </div>
            );
          })}
          {pendingClaims.map((c) => (
            <div key={c.id} className="member-voucher" data-gift>
              <Gift size={15} />
              <span>{c.name}: diklaim lewat kartu</span>
              <button
                type="button"
                className="button primary"
                disabled={busy || !codeOk}
                onClick={() =>
                  act('member.handover', { id: c.id, code: member.code }, `${c.name} diserahkan`)
                }
              >
                Serahkan
              </button>
            </div>
          ))}
          {preview && (
            <small className={preview.qualifies ? 'member-earn' : 'muted'}>
              {preview.qualifies
                ? card!.stampDays.includes(day)
                  ? `Stamp ${dayName} sudah didapat. Transaksi ini: +${preview.points} poin`
                  : `Transaksi ini: +1 stamp${live ? '' : ` untuk ${dayName}`}, +${preview.points} poin`
                : `Belum dapat stamp: ${stampRule(rules).replace(/^1 stamp per hari untuk transaksi dengan /, 'butuh ')} yang dibayar.`}
            </small>
          )}
          <div className="row">
            <a className="button" href={link} target="_blank" rel="noreferrer">
              Buka kartu
            </a>
            <a className="button" href={whatsapp} target="_blank" rel="noreferrer">
              Kirim via WhatsApp
            </a>
          </div>
        </>
      )}
    </div>
  );
}
