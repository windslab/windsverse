import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply, validateTiers } from '../lib/engine';
import { visible } from '../lib/visible';
import { estimatesFor, payrollEstimate } from '../lib/payroll-estimate';
import { initial, monthlyExpenses, ordersByDate, shiftTotals, type Actor } from '../lib/model';
const owner: Actor = {
  id: 'owner-identity',
  employeeId: 'owner',
  name: 'Pemilik',
  email: 'owner@test.example',
  role: 'admin',
};
const morning = new Date('2026-10-08T08:30:00+07:00');
const morningOut = new Date('2026-10-08T15:30:00+07:00');
function fixture() {
  const s = initial(owner);
  apply(s, owner, 'demo', {}, morning);
  const emp = apply(
    s,
    owner,
    'save',
    {
      kind: 'employees',
      data: {
        name: 'Barista',
        email: 'staff@test.example',
        role: 'karyawan',
        status: 'aktif',
        phone: '',
        joinedAt: '2026-10-08',
      },
    },
    morning,
  );
  const staff: Actor = {
    id: 'staff-identity',
    employeeId: emp.id,
    name: emp.name,
    email: emp.email,
    role: 'karyawan',
  };
  const shift = apply(
    s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Pagi',
        startAt: '2026-10-08T08:00:00+07:00',
        endAt: '2026-10-08T16:00:00+07:00',
        employeeIds: [staff.employeeId],
      },
    },
    morning,
  );
  apply(s, staff, 'attendance.in', { shiftId: shift.id }, morning);
  return { s, staff, shift };
}
function sell(f: ReturnType<typeof fixture>, quantity = 1) {
  return apply(
    f.s,
    f.staff,
    'order.create',
    {
      shiftId: f.shift.id,
      items: [{ productId: f.s.products[0].id, quantity }],
      discount: 0,
      taxEnabled: true,
      paymentMethod: 'tunai',
      cashPaid: 1e7,
      orderType: 'takeaway',
      paid: true,
    },
    morning,
  );
}
function finish(f: ReturnType<typeof fixture>, o: any) {
  for (const status of ['sedang_dibuat', 'siap_disajikan', 'selesai'])
    apply(f.s, f.staff, 'order.status', { id: o.id, status }, morning);
}
test('tier boundaries have no Rp200001–200999 gap', () => {
  const f = fixture();
  f.s.orders.push({
    id: 'test',
    shiftId: f.shift.id,
    paid: true,
    status: 'selesai',
    subtotal: 200001,
    discount: 0,
    hpp: 0,
    tax: 0,
  });
  assert.equal(shiftTotals(f.s, f.shift).wage, 25000);
  assert.throws(
    () =>
      validateTiers([
        { id: 'a', min: 0, max: 200000, wage: 20000 },
        { id: 'b', min: 201000, max: null, wage: 25000 },
      ]),
    /tanpa celah/,
  );
});
test('the admin switches the wage between profit and gross sales; a paid month stays', () => {
  const f = fixture();
  const closed = (id: string, date: string) => {
    const sh = {
      ...f.shift,
      id,
      date,
      status: 'closed',
      snapshot: { tiers: structuredClone(f.s.tiers) } as any,
    };
    f.s.shifts.push(sh);
    f.s.attendance.push({
      id: 'at-' + id,
      shiftId: id,
      employeeId: f.staff.employeeId,
      status: 'hadir',
    });
    f.s.orders.push({
      id: 'o-' + id,
      no: id,
      date,
      shiftId: id,
      paid: true,
      status: 'selesai',
      items: [],
      subtotal: 260000,
      discount: 9999,
      hpp: 150000,
      tax: 26000,
    });
    // As shifts closed before the choice existed were stored: without a wageBasis.
    const { wageBasis: _, ...totals } = shiftTotals(f.s, sh);
    sh.snapshot = {
      ...totals,
      tiers: sh.snapshot.tiers,
      employees: [{ employeeId: f.staff.employeeId, wage: totals.wage }],
    };
    return sh;
  };
  const paid = closed('paid', '2026-08-01'),
    due = closed('due', '2026-09-01');
  f.s.payrolls.push({ id: 'p', period: '2026-08', status: 'lunas' });
  f.s.payrolls.push({ id: 'q', period: '2026-09', status: 'belum_dibayar' });
  const wage = (sh: any) => sh.snapshot.employees[0].wage;
  assert.equal(wage(due), 20000);
  assert.throws(() => apply(f.s, f.staff, 'wage.basis', { basis: 'revenue' }), /Hanya admin/);
  apply(f.s, owner, 'wage.basis', { basis: 'revenue' }, morning);
  assert.equal(wage(due), 25000);
  assert.equal(due.snapshot.profit, 100001);
  assert.equal(wage(paid), 20000);
  assert.equal(shiftTotals(f.s, paid).wage, 20000);
  assert.deepEqual(
    f.s.payrolls.map((pr) => pr.id),
    ['p'],
  );
  assert.equal(visible(f.s, f.staff).settings[0].wageBasis, undefined);
  assert.equal(f.s.settings[0].wageBasis, 'revenue');
  apply(f.s, owner, 'wage.basis', { basis: 'profit' }, morning);
  assert.equal(wage(due), 20000);
});
test('server prices, HPP, stock and tax determine sale', () => {
  const f = fixture();
  const o = sell(f, 2);
  assert.equal(o.subtotal, 50000);
  assert.equal(o.hpp, 7240 * 2);
  assert.equal(o.tax, 5000);
  assert.equal(f.s.ingredients[0].stock, 4964);
  assert.equal(o.shiftId, f.shift.id);
});
test('shift profit excludes tax and deducts HPP and allocated costs', () => {
  const f = fixture();
  sell(f, 10);
  apply(
    f.s,
    owner,
    'save',
    {
      kind: 'expenses',
      data: {
        title: 'Es tambahan',
        amount: 10000,
        category: 'operasional',
        date: '2026-10-08',
        shiftId: f.shift.id,
        notes: '',
      },
    },
    morning,
  );
  const t = shiftTotals(f.s, f.shift);
  assert.equal(t.profit, 250000 - 72400 - 10000);
  assert.equal(t.wage, 20000);
});
test('a day of expenses is shared evenly by its shifts, whoever went shopping', () => {
  const f = fixture();
  const night = apply(f.s, owner, 'save', {
    kind: 'shifts',
    data: {
      name: 'Malam',
      startAt: '2026-10-08T17:00:00+08:00',
      endAt: '2026-10-08T23:00:00+08:00',
      employeeIds: [f.staff.employeeId],
    },
  });
  const spend = (title: string, amount: number, category: string, date = '2026-10-08') =>
    apply(f.s, owner, 'save', {
      kind: 'expenses',
      data: { title, amount, category, date, shiftId: f.shift.id },
    });
  spend('Es batu', 10000, 'operasional');
  spend('Gas', 5001, 'lainnya');
  assert.equal(f.s.expenses[0].shiftId, '');
  assert.equal(shiftTotals(f.s, f.shift).costs, 7501);
  assert.equal(shiftTotals(f.s, night).costs, 7500);
  spend('Beli susu', 100000, 'bahan_baku');
  spend('Sewa', 2000000, 'sewa');
  spend('Listrik', 300000, 'utilitas');
  assert.equal(shiftTotals(f.s, f.shift).costs, 7501);
  assert.equal(monthlyExpenses(f.s, '2026-10'), 2300000);
  // A day without any shift cannot be split, so it lowers the monthly bonus only.
  spend('Belanja hari libur', 40000, 'operasional', '2026-10-20');
  assert.equal(monthlyExpenses(f.s, '2026-10'), 2340000);
});
test('a closed shift pays its share again when a day expense or its sibling changes', () => {
  const f = fixture();
  finish(f, sell(f, 10));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  const before = f.shift.snapshot.profit;
  const night = apply(f.s, owner, 'save', {
    kind: 'shifts',
    data: {
      name: 'Malam',
      startAt: '2026-10-08T17:00:00+08:00',
      endAt: '2026-10-08T23:00:00+08:00',
      employeeIds: [f.staff.employeeId],
    },
  });
  apply(f.s, owner, 'save', {
    kind: 'expenses',
    data: { title: 'Es', amount: 10000, category: 'operasional', date: '2026-10-08', shiftId: '' },
  });
  assert.equal(f.shift.snapshot.profit, before - 5000);
  // The night shift never ran: removing it hands the whole day back to the morning shift.
  f.s.expenses[0].shiftId = night.id; // recorded before expenses became daily
  apply(f.s, owner, 'delete', { kind: 'shifts', id: night.id, reason: 'Tidak jadi buka' });
  assert.equal(f.shift.snapshot.profit, before - 10000);
  assert.equal(f.s.expenses.length, 1);
  assert.equal(f.s.expenses[0].shiftId, '');
});
test('stock purchase is not double-counted as HPP expense', () => {
  const f = fixture();
  sell(f);
  apply(
    f.s,
    owner,
    'save',
    {
      kind: 'expenses',
      data: {
        title: 'Beli susu',
        amount: 100000,
        category: 'bahan_baku',
        date: '2026-10-08',
        shiftId: f.shift.id,
        notes: '',
      },
    },
    morning,
  );
  assert.equal(shiftTotals(f.s, f.shift).costs, 0);
});
test('staff cannot escalate privileges or edit costs', () => {
  const f = fixture();
  assert.throws(() => apply(f.s, f.staff, 'save', { kind: 'employees', data: {} }), /Hanya admin/);
  assert.throws(() => apply(f.s, f.staff, 'tiers.replace', { rows: [] }), /Hanya admin/);
});
test('staff can maintain recipes, ingredients, books and expense notes', () => {
  const f = fixture();
  const ingredient = apply(
    f.s,
    f.staff,
    'save',
    {
      kind: 'ingredients',
      data: { name: 'Cokelat', unit: 'gram', unitCost: 100, stock: 1000, minStock: 100 },
    },
    morning,
  );
  assert.equal(ingredient.name, 'Cokelat');
  const recipe = apply(
    f.s,
    f.staff,
    'save',
    {
      kind: 'recipes',
      data: {
        productId: f.s.products[0].id,
        ingredients: [{ ingredientId: ingredient.id, amount: 10 }],
      },
    },
    morning,
  );
  assert.equal(recipe.ingredients[0].amount, 10);
  const book = apply(
    f.s,
    f.staff,
    'save',
    {
      kind: 'books',
      data: {
        title: 'Manual Barista',
        author: 'Tim',
        category: 'panduan',
        shelfLocation: 'Rak A',
        totalCopies: 1,
        status: 'tersedia',
      },
    },
    morning,
  );
  assert.equal(book.title, 'Manual Barista');
  const expense = apply(
    f.s,
    f.staff,
    'save',
    {
      kind: 'expenses',
      data: {
        title: 'Beli es',
        amount: 5000,
        category: 'bahan_baku',
        date: '2026-10-08',
        shiftId: f.shift.id,
        notes: 'Struk kasir',
      },
    },
    morning,
  );
  assert.equal(expense.amount, 5000);
  assert.throws(
    () => apply(f.s, f.staff, 'delete', { kind: 'expenses', id: expense.id }, morning),
    /Hanya admin/,
  );
});
test('bulk roster rotates groups weekly and skips selected days off', () => {
  const s = initial(owner);
  const a = apply(
    s,
    owner,
    'save',
    {
      kind: 'employees',
      data: { name: 'A', role: 'karyawan', status: 'aktif', joinedAt: '2026-10-01' },
    },
    morning,
  );
  const b = apply(
    s,
    owner,
    'save',
    {
      kind: 'employees',
      data: { name: 'B', role: 'karyawan', status: 'aktif', joinedAt: '2026-10-01' },
    },
    morning,
  );
  const result = apply(
    s,
    owner,
    'roster.bulk',
    {
      mode: 'rotasi',
      startDate: '2026-10-05',
      endDate: '2026-10-18',
      employeeIds: [a.id],
      rotationEmployeeIds: [b.id],
      offDays: ['0'],
      shiftAName: 'Shift pagi',
      shiftAStart: '08:00',
      shiftAEnd: '16:00',
      shiftBName: 'Shift malam',
      shiftBStart: '16:00',
      shiftBEnd: '23:00',
    },
    morning,
  );
  assert.equal(result.count, 24);
  assert.equal(
    s.shifts.find((sh) => sh.date === '2026-10-05' && sh.name === 'Shift pagi')?.employeeIds[0],
    a.id,
  );
  assert.equal(
    s.shifts.find((sh) => sh.date === '2026-10-12' && sh.name === 'Shift pagi')?.employeeIds[0],
    b.id,
  );
  assert.equal(
    s.shifts.some((sh) => sh.date === '2026-10-11'),
    false,
  );
  assert.equal(
    s.shifts.some((sh) => sh.date === '2026-10-18'),
    false,
  );
});
test('overlapping roster is rejected', () => {
  const f = fixture();
  assert.throws(
    () =>
      apply(f.s, owner, 'save', {
        kind: 'shifts',
        data: {
          name: 'Bentrok',
          startAt: '2026-10-08T15:00:00+07:00',
          endAt: '2026-10-08T23:00:00+07:00',
          employeeIds: [f.staff.employeeId],
        },
      }),
    /bertumpang tindih/,
  );
});
test('duplicate attendance and insufficient stock rejected', () => {
  const f = fixture();
  assert.throws(
    () => apply(f.s, f.staff, 'attendance.in', { shiftId: f.shift.id }, morning),
    /sudah tercatat/,
  );
  f.s.ingredients[0].stock = 1;
  assert.throws(() => sell(f), /tidak cukup/);
});
test('staff checks in only on a shift today; admin may backfill and edit past attendance', () => {
  const f = fixture();
  const past = new Date('2026-10-10T12:00:00+02:00');
  const old = apply(
    f.s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Shift lama',
        startAt: '2026-10-05T08:00:00+07:00',
        endAt: '2026-10-05T16:00:00+07:00',
        employeeIds: [f.staff.employeeId],
      },
    },
    morning,
  );
  assert.throws(() => apply(f.s, f.staff, 'attendance.in', { shiftId: old.id }, past), /hari ini/);
  const entry = apply(
    f.s,
    owner,
    'attendance.correct',
    {
      shiftId: old.id,
      employeeId: f.staff.employeeId,
      status: 'hadir',
      checkIn: '2026-10-05T08:05:00+07:00',
      checkOut: '2026-10-05T15:55:00+07:00',
      reason: 'Lupa check-in',
    },
    past,
  );
  const attendanceId = f.s.attendance.find(
    (x) => x.shiftId === old.id && x.employeeId === f.staff.employeeId,
  )?.id;
  assert.equal(
    f.s.attendance.find((x) => x.id === attendanceId)?.checkOut,
    '2026-10-05T15:55:00+07:00',
  );
  assert.equal(old.status, 'closed');
  apply(
    f.s,
    owner,
    'attendance.correct',
    {
      id: attendanceId,
      shiftId: old.id,
      employeeId: f.staff.employeeId,
      status: 'hadir',
      checkIn: '2026-10-05T08:10:00+07:00',
      checkOut: '2026-10-05T15:55:00+07:00',
      reason: 'Koreksi',
    },
    past,
  );
  assert.equal(
    f.s.attendance.find((x) => x.id === attendanceId)?.checkIn,
    '2026-10-05T08:10:00+07:00',
  );
  apply(f.s, owner, 'attendance.delete', { id: attendanceId, reason: 'Test' }, past);
  assert.equal(
    f.s.attendance.some((x) => x.id === attendanceId),
    false,
  );
});
test('current-day check-in automatically starts the shift and check-out automatically finishes it', () => {
  const s = initial(owner);
  apply(s, owner, 'demo', {}, morning);
  const emp = apply(
    s,
    owner,
    'save',
    {
      kind: 'employees',
      data: { name: 'Barista', role: 'karyawan', status: 'aktif', joinedAt: '2026-10-08' },
    },
    morning,
  );
  const staff: Actor = {
    id: 'staff-current',
    employeeId: emp.id,
    name: emp.name,
    email: '',
    role: 'karyawan',
  };
  const sh = apply(
    s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Pagi',
        startAt: '2026-10-08T08:00:00+07:00',
        endAt: '2026-10-08T16:00:00+07:00',
        employeeIds: [emp.id],
      },
    },
    morning,
  );
  apply(s, staff, 'attendance.in', { shiftId: sh.id }, morning);
  assert.equal(sh.status, 'open');
  apply(s, staff, 'attendance.out', { id: s.attendance[0].id }, morningOut);
  assert.equal(sh.status, 'closed');
  assert.equal(s.attendance[0].checkOut, morningOut.toISOString());
});
test('unpaid orders cannot enter production or count as income', () => {
  const f = fixture();
  const o = apply(
    f.s,
    f.staff,
    'order.create',
    {
      shiftId: f.shift.id,
      items: [{ productId: f.s.products[0].id, quantity: 1 }],
      orderType: 'takeaway',
      paid: false,
    },
    morning,
  );
  assert.equal(shiftTotals(f.s, f.shift).revenue, 0);
  assert.throws(
    () => apply(f.s, f.staff, 'order.status', { id: o.id, status: 'sedang_dibuat' }),
    /tidak valid/,
  );
});
test('cancellation restores stock once and removes recognized income', () => {
  const f = fixture();
  const before = f.s.ingredients[0].stock;
  const o = sell(f);
  assert.throws(
    () => apply(f.s, owner, 'order.status', { id: o.id, status: 'dibatalkan', reason: 'Salah' }),
    /pengembalian/,
  );
  apply(
    f.s,
    owner,
    'order.status',
    { id: o.id, status: 'dibatalkan', reason: 'Salah', refundRecorded: true },
    morning,
  );
  assert.equal(f.s.ingredients[0].stock, before);
  assert.equal(shiftTotals(f.s, f.shift).revenue, 0);
  assert.throws(
    () =>
      apply(f.s, owner, 'order.status', {
        id: o.id,
        status: 'dibatalkan',
        reason: 'Ulang',
        refundRecorded: true,
      }),
    /tidak diperbolehkan/,
  );
});
test('closed shift preserves historic HPP and refreshes admin cost corrections', () => {
  const f = fixture();
  const o = sell(f);
  finish(f, o);
  // The admin may close at any time; whoever is still checked in is checked out.
  apply(f.s, owner, 'shift.close', { id: f.shift.id }, morningOut);
  assert.equal(f.shift.status, 'closed');
  assert.equal(f.s.attendance[0].checkOut, morningOut.toISOString());
  const snap = f.shift.snapshot.profit;
  f.s.ingredients[0].unitCost = 99999;
  assert.equal(f.shift.snapshot.profit, snap);
  assert.equal(f.shift.snapshot.employees[0].wage, 20000);
  apply(
    f.s,
    owner,
    'save',
    {
      kind: 'expenses',
      data: {
        title: 'Terlambat',
        amount: 1000,
        date: '2026-10-08',
        category: 'operasional',
        shiftId: f.shift.id,
      },
    },
    morning,
  );
  assert.equal(f.shift.snapshot.profit, snap - 1000);
});
test('overnight shift retains business date, morning revenue is separate', () => {
  const f = fixture();
  finish(f, sell(f));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  const sh = apply(f.s, owner, 'save', {
    kind: 'shifts',
    data: {
      name: 'Malam',
      startAt: '2026-10-08T20:00:00+07:00',
      endAt: '2026-10-09T04:00:00+07:00',
      employeeIds: [f.staff.employeeId],
    },
  });
  const night = new Date('2026-10-09T00:30:00+07:00');
  apply(f.s, owner, 'shift.open', { id: sh.id }, night);
  apply(f.s, f.staff, 'attendance.in', { shiftId: sh.id }, night);
  const o = apply(
    f.s,
    f.staff,
    'order.create',
    {
      shiftId: sh.id,
      items: [{ productId: f.s.products[0].id, quantity: 13 }],
      orderType: 'takeaway',
      paid: true,
      paymentMethod: 'qris',
    },
    night,
  );
  assert.equal(o.date, '2026-10-08');
  assert.equal(shiftTotals(f.s, sh).wage, 25000);
  assert.equal(f.shift.snapshot.wage, 20000);
});
test('paid payroll cannot be regenerated', () => {
  const f = fixture();
  finish(f, sell(f));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  apply(f.s, owner, 'payroll.generate', { period: '2026-10' });
  assert.equal(f.s.payrolls[0].base, 20000);
  assert.equal(f.s.payrolls[0].bonus, 0);
  apply(f.s, owner, 'payroll.pay', { id: f.s.payrolls[0].id });
  assert.throws(() => apply(f.s, owner, 'payroll.generate', { period: '2026-10' }), /dikunci/);
});
test('loan return cannot increase stock twice', () => {
  const f = fixture();
  const b = apply(f.s, owner, 'save', {
    kind: 'books',
    data: {
      title: 'Kopi',
      author: 'Penulis',
      category: 'kopi',
      shelfLocation: 'A1',
      totalCopies: 1,
    },
  });
  apply(
    f.s,
    f.staff,
    'book.borrow',
    {
      bookId: b.id,
      borrowerName: 'Tamu',
      borrowerContact: 'Meja 1',
      borrowerType: 'pengunjung',
      dueDate: '2026-10-10',
    },
    morning,
  );
  assert.throws(
    () =>
      apply(
        f.s,
        f.staff,
        'book.borrow',
        {
          bookId: b.id,
          borrowerName: 'Lain',
          borrowerContact: '2',
          borrowerType: 'pengunjung',
          dueDate: '2026-10-10',
        },
        morning,
      ),
    /tidak tersedia/,
  );
  apply(f.s, f.staff, 'book.return', { id: f.s.loans[0].id }, morning);
  assert.throws(
    () => apply(f.s, f.staff, 'book.return', { id: f.s.loans[0].id }, morning),
    /sudah dikembalikan/,
  );
});
test('full backup restores operational history into an empty cafe', () => {
  const f = fixture();
  finish(f, sell(f));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  apply(f.s, owner, 'payroll.generate', { period: '2026-10' });
  const restored = initial(owner);
  apply(restored, owner, 'backup.restore', { backup: { format: 'winds-space-v1', data: f.s } });
  assert.equal(restored.orders.length, 1);
  assert.equal(restored.shifts[0].snapshot.profit, 17760);
  assert.equal(restored.payrolls[0].base, 20000);
  assert.equal(restored.employees.find((e) => e.id === 'owner')?.email, owner.email);
});
test('backup rejects tampered invoice totals and nonempty operational target', () => {
  const f = fixture();
  sell(f);
  const bad = structuredClone(f.s);
  bad.orders[0].total = 1;
  assert.throws(
    () =>
      apply(initial(owner), owner, 'backup.restore', {
        backup: { format: 'winds-space-v1', data: bad },
      }),
    /tidak cocok/,
  );
  assert.throws(
    () => apply(f.s, owner, 'backup.restore', { backup: { format: 'winds-space-v1', data: f.s } }),
    /Pemulihan aktif/,
  );
});
test('cost edits invalidate unpaid payroll', () => {
  const f = fixture();
  finish(f, sell(f));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  apply(f.s, owner, 'payroll.generate', { period: '2026-10' });
  assert.equal(f.s.payrolls.length, 1);
  apply(f.s, owner, 'save', {
    kind: 'expenses',
    data: { title: 'Listrik', amount: 1000, category: 'utilitas', date: '2026-10-08', shiftId: '' },
  });
  assert.equal(f.s.payrolls.length, 0);
});
test('admin can delete a test shift together with its activity', () => {
  const f = fixture();
  const stockBeforeSale = f.s.ingredients[0].stock;
  const order = sell(f);
  finish(f, order);
  apply(
    f.s,
    owner,
    'save',
    {
      kind: 'expenses',
      data: {
        title: 'Biaya tes',
        amount: 1000,
        category: 'operasional',
        date: '2026-10-08',
        shiftId: f.shift.id,
        notes: '',
      },
    },
    morning,
  );
  assert.equal(f.s.orders.length, 1);
  assert.equal(f.s.attendance.length, 1);
  assert.equal(f.s.expenses.length, 1);
  apply(f.s, owner, 'delete', { kind: 'shifts', id: f.shift.id, reason: 'Shift uji' }, morning);
  assert.equal(f.s.shifts.length, 0);
  assert.equal(f.s.orders.length, 0);
  assert.equal(f.s.attendance.length, 0);
  assert.equal(f.s.expenses.length, 1);
  assert.equal(f.s.expenses[0].shiftId, '');
  assert.equal(f.s.ingredients[0].stock, stockBeforeSale);
});
test('staff can record paid order on a past planned shift without opening it', () => {
  const s = initial(owner);
  apply(s, owner, 'demo', {}, morning);
  const emp = apply(
    s,
    owner,
    'save',
    {
      kind: 'employees',
      data: { name: 'Azwar', role: 'karyawan', status: 'aktif', joinedAt: '2026-10-01' },
    },
    morning,
  );
  const staff: Actor = {
    id: 'azwar-user',
    employeeId: emp.id,
    name: emp.name,
    email: '',
    role: 'karyawan',
  };
  const shift = apply(
    s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Shift pagi',
        startAt: '2026-10-05T08:00:00+07:00',
        endAt: '2026-10-05T16:00:00+07:00',
        employeeIds: [emp.id],
      },
    },
    morning,
  );
  const order = apply(
    s,
    staff,
    'order.create',
    {
      shiftId: shift.id,
      items: [{ productId: s.products[0].id, quantity: 1 }],
      discount: 0,
      taxEnabled: true,
      paymentMethod: 'tunai',
      cashPaid: 100000,
      orderType: 'takeaway',
      paid: true,
    },
    new Date('2026-10-10T12:00:00+02:00'),
  );
  assert.equal(order.date, '2026-10-05');
  assert.equal(order.status, 'selesai');
  assert.equal(order.historicalEntry, true);
  assert.equal(shift.status, 'closed');
  assert.equal(shift.snapshot.revenue, 25000);
});
test('deleting a shift invalidates unpaid payroll but keeps paid periods locked', () => {
  const f = fixture();
  finish(f, sell(f));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  apply(f.s, owner, 'payroll.generate', { period: '2026-10' }, morningOut);
  apply(f.s, owner, 'delete', { kind: 'shifts', id: f.shift.id, reason: 'Shift uji' }, morning);
  assert.equal(f.s.shifts.length, 0);
  assert.equal(f.s.payrolls.length, 0);
  const locked = fixture();
  finish(locked, sell(locked));
  apply(locked.s, locked.staff, 'attendance.out', { id: locked.s.attendance[0].id }, morningOut);
  apply(locked.s, owner, 'payroll.generate', { period: '2026-10' }, morning);
  apply(locked.s, owner, 'payroll.pay', { id: locked.s.payrolls[0].id }, morningOut);
  assert.throws(
    () =>
      apply(
        locked.s,
        owner,
        'delete',
        { kind: 'shifts', id: locked.shift.id, reason: 'Shift uji' },
        morning,
      ),
    /dibayar dan dikunci/,
  );
  assert.equal(locked.s.shifts.length, 1);
});
test('employees without email survive backup restore', () => {
  const s = initial(owner);
  for (const name of ['Pagi', 'Malam'])
    apply(s, owner, 'save', {
      kind: 'employees',
      data: { name, role: 'karyawan', status: 'aktif', joinedAt: '2026-10-09' },
    });
  const restored = initial(owner);
  apply(restored, owner, 'backup.restore', { backup: { format: 'winds-space-v1', data: s } });
  assert.equal(restored.employees.length, 3);
  assert.equal(restored.employees.filter((e) => e.email === '').length, 2);
});
test('admin cannot disable or demote their own account', () => {
  const s = initial(owner);
  for (const change of [{ role: 'karyawan' }, { status: 'nonaktif' }])
    assert.throws(
      () =>
        apply(s, owner, 'save', {
          kind: 'employees',
          id: 'owner',
          reason: 'Uji perubahan akun sendiri',
          data: { ...s.employees[0], ...change },
        }),
      /akunnya sendiri/,
    );
});

function rosterDay() {
  const s = initial(owner);
  apply(s, owner, 'demo', {}, morning);
  const hire = (name: string) => {
    const emp = apply(
      s,
      owner,
      'save',
      {
        kind: 'employees',
        data: { name, role: 'karyawan', status: 'aktif', joinedAt: '2026-10-08' },
      },
      morning,
    );
    return { id: name, employeeId: emp.id, name, email: '', role: 'karyawan' } as Actor;
  };
  const sari = hire('Sari'),
    budi = hire('Budi');
  const plan = (name: string, start: string, end: string, ids: string[]) =>
    apply(
      s,
      owner,
      'save',
      { kind: 'shifts', data: { name, startAt: start, endAt: end, employeeIds: ids } },
      morning,
    );
  const pagi = plan('Pagi', '2026-10-08T08:00:00+08:00', '2026-10-08T16:00:00+08:00', [
    sari.employeeId,
  ]);
  const malam = plan('Malam', '2026-10-08T16:00:00+08:00', '2026-10-08T23:00:00+08:00', [
    budi.employeeId,
  ]);
  const order = (who: Actor, at: Date) =>
    apply(
      s,
      who,
      'order.create',
      {
        items: [{ productId: s.products[0].id, quantity: 1 }],
        orderType: 'takeaway',
        paid: true,
        paymentMethod: 'tunai',
        cashPaid: 1e7,
      },
      at,
    );
  const done = (o: any, at: Date) => {
    for (const status of ['sedang_dibuat', 'siap_disajikan', 'selesai'])
      apply(s, owner, 'order.status', { id: o.id, status }, at);
  };
  return { s, sari, budi, pagi, malam, order, done };
}
const wita = (time: string, date = '2026-10-08') => new Date(`${date}T${time}:00+08:00`);
const open = (s: any, who: Actor) =>
  s.attendance.find((at: any) => at.employeeId === who.employeeId && !at.checkOut);

test('check-in works at any hour and picks the shift from the calendar', () => {
  const f = rosterDay();
  // Long before the morning shift starts, and without saying which shift.
  const sh = apply(f.s, f.sari, 'attendance.in', {}, wita('06:10'));
  assert.equal(sh.id, f.pagi.id);
  assert.equal(f.pagi.status, 'open');
  // The night employee checks in early too; both shifts may run at the same time.
  assert.equal(apply(f.s, f.budi, 'attendance.in', {}, wita('09:00')).id, f.malam.id);
  assert.equal(f.malam.status, 'open');
});

test('orders go to the author’s own shift, whenever they are entered', () => {
  const f = rosterDay();
  apply(f.s, f.sari, 'attendance.in', {}, wita('08:00'));
  apply(f.s, f.budi, 'attendance.in', {}, wita('16:00'));
  // Sari enters her morning sales late in the evening, from her notebook.
  const late = f.order(f.sari, wita('21:30'));
  const night = f.order(f.budi, wita('21:31'));
  assert.equal(late.shiftId, f.pagi.id);
  assert.equal(night.shiftId, f.malam.id);
  f.done(late, wita('21:40'));
  apply(f.s, f.sari, 'attendance.out', { id: open(f.s, f.sari).id }, wita('21:45'));
  assert.equal(f.pagi.status, 'closed');
  assert.equal(f.pagi.snapshot.orderCount, 1);
  assert.equal(f.malam.status, 'open');
});

test('someone checked into today’s shift can still record sales on their past shift', () => {
  const f = rosterDay();
  const yesterday = apply(
    f.s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Malam',
        startAt: '2026-10-07T16:00:00+08:00',
        endAt: '2026-10-07T23:00:00+08:00',
        employeeIds: [f.budi.employeeId],
      },
    },
    wita('08:00'),
  );
  apply(f.s, f.budi, 'attendance.in', {}, wita('16:00'));
  const sell = (shiftId: string, paid = true) =>
    apply(
      f.s,
      f.budi,
      'order.create',
      {
        shiftId,
        items: [{ productId: f.s.products[0].id, quantity: 1 }],
        discount: 0,
        taxEnabled: false,
        paymentMethod: 'qris',
        orderType: 'takeaway',
        paid,
      },
      wita('17:00'),
    );
  const past = sell(yesterday.id);
  assert.equal(past.date, '2026-10-07');
  assert.equal(past.shiftId, yesterday.id);
  assert.equal(past.status, 'selesai');
  assert.equal(past.historicalEntry, true);
  assert.equal(f.malam.status, 'open');
  // Without choosing a past shift, the order stays on the shift they are checked into.
  assert.equal(sell('').shiftId, f.malam.id);
  assert.throws(() => sell(f.pagi.id), /tidak dijadwalkan/);
  // Not someone else's past shift, and a past shift cannot take an unpaid order.
  assert.throws(() => sell(yesterday.id, false), /harus langsung dicatat sebagai lunas/);
  yesterday.employeeIds = [];
  assert.throws(() => sell(yesterday.id), /tidak dijadwalkan/);
  // The till reads only this month: a past shift from last month is not in it. The order is
  // refused (the server then reads the whole café again), never put on the running shift.
  yesterday.employeeIds = [f.budi.employeeId];
  const orders = f.s.orders.length;
  f.s.shifts = f.s.shifts.filter((x) => x.id !== yesterday.id);
  assert.throws(() => sell(yesterday.id), /tidak ditemukan/);
  assert.equal(f.s.orders.length, orders);
});

test('a past shift left open still receives the order chosen for its date', () => {
  const f = rosterDay();
  const yesterday = apply(
    f.s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Malam',
        startAt: '2026-10-07T16:00:00+08:00',
        endAt: '2026-10-07T23:00:00+08:00',
        employeeIds: [f.budi.employeeId],
      },
    },
    wita('08:00'),
  );
  yesterday.status = 'open';
  apply(f.s, f.budi, 'attendance.in', { shiftId: f.malam.id }, wita('16:00'));
  const sell = (shiftId: string, paid = true) =>
    apply(
      f.s,
      f.budi,
      'order.create',
      {
        shiftId,
        items: [{ productId: f.s.products[0].id, quantity: 1 }],
        discount: 0,
        taxEnabled: false,
        paymentMethod: 'qris',
        orderType: 'takeaway',
        paid,
      },
      wita('17:00'),
    );
  const past = sell(yesterday.id);
  assert.equal(past.date, '2026-10-07');
  assert.equal(past.status, 'selesai');
  assert.equal(past.historicalEntry, true);
  assert.throws(() => sell(yesterday.id, false), /harus langsung dicatat sebagai lunas/);
  const live = sell(f.malam.id);
  assert.equal(live.shiftId, f.malam.id);
  assert.equal(live.status, 'diproses');
});

test('a forgotten check-out ends when the employee checks into the next shift', () => {
  const f = rosterDay();
  apply(f.s, f.sari, 'attendance.in', {}, wita('08:00'));
  const tomorrow = apply(
    f.s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Pagi',
        startAt: '2026-10-09T08:00:00+08:00',
        endAt: '2026-10-09T16:00:00+08:00',
        employeeIds: [f.sari.employeeId],
      },
    },
    wita('08:00'),
  );
  const next = apply(f.s, f.sari, 'attendance.in', {}, wita('07:55', '2026-10-09'));
  assert.equal(next.id, tomorrow.id);
  assert.equal(f.pagi.status, 'closed');
  assert.equal(f.s.attendance.filter((at: any) => !at.checkOut).length, 1);
});

test('full day: one employee on both shifts is paid for each', () => {
  const f = rosterDay();
  apply(f.s, owner, 'roster.fullday', { date: '2026-10-08', employeeIds: [f.sari.employeeId] });
  assert.ok(f.malam.employeeIds.includes(f.sari.employeeId));
  assert.equal(apply(f.s, f.sari, 'attendance.in', {}, wita('08:00')).id, f.pagi.id);
  apply(f.s, f.sari, 'attendance.out', { id: open(f.s, f.sari).id }, wita('16:00'));
  // The second check-in of the day goes to the night shift.
  assert.equal(apply(f.s, f.sari, 'attendance.in', {}, wita('16:01')).id, f.malam.id);
  assert.throws(() => apply(f.s, f.sari, 'attendance.in', {}, wita('16:02')), /sudah/);
  apply(f.s, f.budi, 'attendance.in', {}, wita('16:05'));
  apply(f.s, f.sari, 'attendance.out', { id: open(f.s, f.sari).id }, wita('23:00'));
  apply(f.s, f.budi, 'attendance.out', { id: open(f.s, f.budi).id }, wita('23:00'));
  assert.equal(f.pagi.status, 'closed');
  assert.equal(f.malam.status, 'closed');
  const sariShifts = [f.pagi, f.malam].filter((sh) =>
    sh.snapshot.employees.some((e: any) => e.employeeId === f.sari.employeeId),
  );
  assert.equal(sariShifts.length, 2);
});

test('a stand-in chooses the shift and joins its roster', () => {
  const f = rosterDay();
  const extra = apply(
    f.s,
    owner,
    'save',
    {
      kind: 'employees',
      data: { name: 'Dewi', role: 'karyawan', status: 'aktif', joinedAt: '2026-10-08' },
    },
    morning,
  );
  const dewi = {
    id: 'dewi',
    employeeId: extra.id,
    name: 'Dewi',
    email: '',
    role: 'karyawan',
  } as Actor;
  assert.throws(
    () => apply(f.s, dewi, 'attendance.in', {}, wita('08:00')),
    (e: any) => e.code === 'not-rostered',
  );
  assert.throws(() => apply(f.s, dewi, 'attendance.in', { shiftId: f.pagi.id }, wita('08:00')));
  apply(f.s, dewi, 'attendance.in', { shiftId: f.pagi.id, standIn: true }, wita('08:00'));
  assert.ok(f.pagi.employeeIds.includes(dewi.employeeId));
  assert.match(open(f.s, dewi).notes, /Pengganti/);
});

test('a night shift past midnight still belongs to the day it started', () => {
  const f = rosterDay();
  apply(
    f.s,
    owner,
    'save',
    {
      kind: 'shifts',
      data: {
        name: 'Pagi',
        startAt: '2026-10-09T08:00:00+08:00',
        endAt: '2026-10-09T16:00:00+08:00',
        employeeIds: [f.budi.employeeId],
      },
    },
    morning,
  );
  // Budi is late for the night shift and arrives after midnight.
  assert.equal(apply(f.s, f.budi, 'attendance.in', {}, wita('00:40', '2026-10-09')).id, f.malam.id);
  apply(f.s, f.budi, 'attendance.out', { id: open(f.s, f.budi).id }, wita('02:00', '2026-10-09'));
});

test('per-employee roster: check morning, night, both or neither for each date', () => {
  const f = rosterDay();
  const times = {
    pagi: { name: 'Shift pagi', start: '08:00', end: '16:00' },
    malam: { name: 'Shift malam', start: '16:00', end: '23:00' },
  };
  const plan = (who: Actor, days: Record<string, { pagi: boolean; malam: boolean }>) =>
    apply(f.s, owner, 'roster.person', { employeeId: who.employeeId, days, ...times }, morning);
  const r = plan(f.budi, {
    '2026-10-08': { pagi: true, malam: true },
    '2026-10-09': { pagi: true, malam: false },
    '2026-10-10': { pagi: false, malam: false },
    '2026-10-11': { pagi: false, malam: true },
  });
  assert.equal(r.added, 3);
  // 8 Oct already had a morning (Sari) and a night (Budi) shift: Budi joins the morning one.
  assert.ok(f.pagi.employeeIds.includes(f.budi.employeeId));
  assert.equal(f.s.shifts.filter((sh: any) => sh.date === '2026-10-08').length, 2);
  const on = (d: string) =>
    f.s.shifts
      .filter((sh: any) => sh.date === d && sh.employeeIds.includes(f.budi.employeeId))
      .map((sh: any) => sh.name);
  assert.deepEqual(on('2026-10-09'), ['Shift pagi']);
  assert.deepEqual(on('2026-10-10'), []);
  assert.deepEqual(on('2026-10-11'), ['Shift malam']);
  // A second employee on the same date shares the shift instead of getting a new one.
  plan(f.sari, { '2026-10-09': { pagi: true, malam: false } });
  assert.equal(f.s.shifts.filter((sh: any) => sh.date === '2026-10-09').length, 1);
  // Unchecking removes the employee; an emptied shift disappears.
  const back = plan(f.budi, { '2026-10-11': { pagi: false, malam: false } });
  assert.equal(back.removed, 1);
  assert.equal(f.s.shifts.filter((sh: any) => sh.date === '2026-10-11').length, 0);
  // A shift someone already checked into is left alone.
  apply(f.s, f.sari, 'attendance.in', {}, wita('08:00'));
  const kept = plan(f.sari, { '2026-10-08': { pagi: false, malam: false } });
  assert.deepEqual(kept.skipped, ['2026-10-08']);
  assert.ok(f.pagi.employeeIds.includes(f.sari.employeeId));
});
test('midnight checks out only those from before the day change and closes their shift', () => {
  const f = fixture();
  const system: Actor = { ...owner, id: 'system', employeeId: 'system', role: 'system' };
  assert.throws(() => apply(f.s, owner, 'attendance.midnight', {}, morningOut), /sistem/);
  // Same calendar day: nothing happens yet.
  assert.deepEqual(apply(f.s, system, 'attendance.midnight', {}, morningOut), { checkedOut: 0 });
  assert.equal(f.s.attendance[0].checkOut, null);
  for (const o of f.s.orders) o.status = 'selesai';
  const justAfter = new Date('2026-10-09T00:00:20+08:00');
  assert.deepEqual(apply(f.s, system, 'attendance.midnight', {}, justAfter), { checkedOut: 1 });
  assert.equal(f.s.attendance[0].checkOut, '2026-10-08T16:00:00.000Z');
  assert.match(f.s.attendance[0].notes, /otomatis/);
  assert.equal(f.s.shifts.find((x) => x.id === f.shift.id)?.status, 'closed');
  assert.deepEqual(apply(f.s, system, 'attendance.midnight', {}, justAfter), { checkedOut: 0 });
});
test('midnight leaves a shift open while its order is unfinished', () => {
  const f = fixture();
  const system: Actor = { ...owner, id: 'system', employeeId: 'system', role: 'system' };
  f.s.orders.push({
    id: 'o-open',
    shiftId: f.shift.id,
    date: f.shift.date,
    status: 'diproses',
    items: [],
  });
  apply(f.s, system, 'attendance.midnight', {}, new Date('2026-10-09T00:00:20+08:00'));
  assert.ok(f.s.attendance[0].checkOut);
  assert.equal(f.s.shifts.find((x) => x.id === f.shift.id)?.status, 'open');
});
test('orders group by date then shift, newest first, counting only what was paid', () => {
  const s = initial(owner);
  s.shifts = [
    { id: 'pagi', name: 'Pagi', startAt: '2026-10-08T00:00:00Z' },
    { id: 'malam', name: 'Malam', startAt: '2026-10-08T08:00:00Z' },
  ] as any;
  const order = (id: string, date: string, shiftId: string, extra = {}) => ({
    id,
    date,
    shiftId,
    total: 10000,
    paid: true,
    status: 'selesai',
    ...extra,
  });
  const groups = ordersByDate(s, [
    order('a', '2026-10-08', 'pagi'),
    order('b', '2026-10-09', 'pagi'),
    order('c', '2026-10-08', 'malam'),
    order('d', '2026-10-08', 'malam', { status: 'dibatalkan' }),
  ]);
  assert.deepEqual(
    groups.map((d) => d.date),
    ['2026-10-09', '2026-10-08'],
  );
  assert.deepEqual(
    groups[1].shifts.map((g) => g.shiftId),
    ['malam', 'pagi'],
  );
  assert.equal(groups[1].count, 3);
  assert.equal(groups[1].total, 20000);
  assert.equal(groups[1].shifts[0].total, 10000);
});
test('payroll estimate matches the generated payroll, and staff see only their own', () => {
  const f = fixture();
  finish(f, sell(f));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  const estimate = payrollEstimate(f.s, '2026-10');
  apply(f.s, owner, 'payroll.generate', { period: '2026-10' });
  assert.deepEqual(
    estimate.map(({ employeeId, shifts, base, bonus, total }) => ({
      employeeId,
      shifts,
      base,
      bonus,
      total,
    })),
    f.s.payrolls.map(({ employeeId, shifts, base, bonus, total }) => ({
      employeeId,
      shifts,
      base,
      bonus,
      total,
    })),
  );
  assert.ok(estimatesFor(f.s, f.staff).every((e) => e.employeeId === f.staff.employeeId));
  assert.equal(estimatesFor(f.s, owner).length, estimate.length);
});

test('payroll is worked out from finished shifts while another is still open; paying waits', () => {
  const f = fixture();
  finish(f, sell(f));
  apply(f.s, f.staff, 'attendance.out', { id: f.s.attendance[0].id }, morningOut);
  // A second shift, opened and still running (nobody checked out yet).
  const sh = apply(f.s, owner, 'save', {
    kind: 'shifts',
    data: {
      name: 'Malam',
      startAt: '2026-10-08T20:00:00+07:00',
      endAt: '2026-10-09T04:00:00+07:00',
      employeeIds: [f.staff.employeeId],
    },
  });
  const night = new Date('2026-10-08T21:00:00+07:00');
  apply(f.s, owner, 'shift.open', { id: sh.id }, night);
  apply(f.s, f.staff, 'attendance.in', { shiftId: sh.id }, night);
  apply(f.s, owner, 'payroll.generate', { period: '2026-10' }, night);
  assert.equal(f.s.payrolls.length, 1);
  assert.equal(f.s.payrolls[0].shifts, 1);
  assert.equal(f.s.payrolls[0].base, 20000);
  assert.throws(
    () => apply(f.s, owner, 'payroll.pay', { id: f.s.payrolls[0].id }, night),
    /belum selesai/,
  );
});
import './drink-picker.test';
