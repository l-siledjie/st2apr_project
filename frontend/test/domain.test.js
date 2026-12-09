import test from 'node:test';
import assert from 'node:assert/strict';
import {
  seed,
  apply,
  routes,
  alerts,
  batchStatus,
  rows,
  remainingFor,
  dateAt,
  DAY,
} from '../src/domain.js';
const now = Date.parse('2026-12-02T09:00:00Z');
const fresh = () => seed(now);
const count = (state) => rows(state).reduce((n, r) => n + r.qty, 0);
const placeOrder = (state, fields = {}) =>
  apply(
    state,
    { type: 'order', med: 'ARV', clinic: 'VER', qty: 1500, due: dateAt(now, 4), ...fields },
    now
  );

test('seeded recall reaches the clinic and patient with conserved quantities', () => {
  const s = fresh(),
    o = s.orders.find((x) => x.id === 'SO-1040'),
    p = o.plan.picks[0];
  assert.equal(remainingFor(s, o, p), 38);
  assert.equal(s.events.find((e) => e.kind === 'Dispensed').patient, 'PX-2048');
  assert.ok(alerts(s, now).some((a) => a.owner === 'Verlaine Clinic' && a.category === 'Recall notice'));
  assert.ok(
    !routes(s, { ...o, status: 'Open', due: dateAt(now, 6) }, now).some((r) =>
      r.picks.some((p) => p.lot === 'LY-3086')
    )
  );
});
test('route ranking respects cost, promised date and temperature', () => {
  const s = fresh(),
    o = s.orders.find((o) => o.id === 'SO-1043'),
    list = routes(s, o, now);
  assert.ok(list.length > 0);
  assert.equal(list[0].mode, 'Priority courier');
  assert.ok(
    list.every((r, i) => r.cold && r.arrival <= o.due && (i === 0 || r.price >= list[i - 1].price))
  );
  assert.equal(routes(s, { ...o, due: dateAt(now) }, now).length, 0);
  assert.equal(routes(s, { ...o, qty: 999999 }, now).length, 0);
});
test('a single hub splits an order across eligible lots in expiry order', () => {
  const s = placeOrder(fresh()),
    o = s.orders[0],
    p = routes(s, o, now)[0];
  assert.deepEqual(p.picks, [
    { lot: 'AR-2402', qty: 1300 },
    { lot: 'AR-2401', qty: 200 },
  ]);
  const next = apply(s, { type: 'dispatch', order: o.id, route: p.id }, now);
  assert.equal(count(s) - count(next), 1500);
  assert.equal(next.events.filter((e) => e.order === o.id && e.kind === 'Dispatched').length, 2);
  assert.throws(() => apply(next, { type: 'dispatch', order: o.id, route: p.id }, now));
});
test('a lot expiring on arrival is skipped', () => {
  const s = placeOrder(fresh()),
    o = s.orders[0];
  s.lots.find((l) => l.id === 'AR-2402').expiry = dateAt(now, 1);
  assert.ok(routes(s, o, now).every((p) => p.picks.every((x) => x.lot !== 'AR-2402')));
});
test('recall holds the same lot across hubs and stops dispensing after delivery', () => {
  let s = placeOrder(fresh()),
    o = s.orders[0],
    p = routes(s, o, now)[0];
  s = apply(s, { type: 'dispatch', order: o.id, route: p.id }, now);
  s = apply(s, { type: 'recall', lot: 'AR-2402', reason: 'Label verification' }, now);
  s = apply(s, { type: 'deliver', order: o.id }, now);
  assert.throws(() =>
    apply(s, { type: 'dispense', order: o.id, lot: 'AR-2402', qty: 1, patient: 'PX-222' }, now)
  );
  assert.throws(() => apply(s, { type: 'receive', lot: 'AR-2402', site: 'YUL', qty: 1 }, now));
  assert.ok(alerts(s, now).some((a) => a.owner === 'Verlaine Clinic' && a.lot === 'AR-2402'));
});
test('patient dispensing is limited to the delivered quantity', () => {
  let s = placeOrder(fresh(), { qty: 6 });
  const o = s.orders[0],
    p = routes(s, o, now)[0];
  s = apply(s, { type: 'dispatch', order: o.id, route: p.id }, now);
  const c = { type: 'dispense', order: o.id, lot: p.picks[0].lot, qty: 6, patient: 'PX-1234' };
  assert.throws(() => apply(s, c, now));
  s = apply(s, { type: 'deliver', order: o.id }, now);
  assert.throws(() => apply(s, { ...c, patient: 'Jane' }, now));
  s = apply(s, c, now);
  assert.throws(() => apply(s, c, now));
  assert.equal(remainingFor(s, s.orders[0], p.picks[0]), 0);
});
test('stock alerts clear on receipt and reopen when stock falls again', () => {
  let s = fresh();
  const id = 'stock/DLA/ARV';
  s = apply(s, { type: 'ack', alert: id }, now);
  assert.ok(alerts(s, now).find((a) => a.id === id).ack);
  s = apply(s, { type: 'receive', lot: 'AR-2401', site: 'DLA', qty: 400 }, now);
  assert.ok(!alerts(s, now).some((a) => a.id === id));
  const o = s.orders.find((x) => x.id === 'SO-1044');
  s = apply(s, { type: 'dispatch', order: o.id, route: routes(s, o, now)[0].id }, now);
  assert.equal(alerts(s, now).find((a) => a.id === id).ack, null);
});
test('new batch intake validates quantities, expiry, uniqueness and source', () => {
  const s = fresh(),
    c = {
      type: 'register',
      lot: 'ZZ-903',
      source: 'Fictional supplier',
      site: 'PAR',
      med: 'ARV',
      qty: 12,
      expiry: dateAt(now, 30),
    };
  const next = apply(s, c, now);
  assert.equal(batchStatus(next.lots.at(-1), now), 'Near expiry');
  assert.equal(batchStatus(next.lots.at(-1), now + 30 * DAY), 'Expired');
  assert.equal(rows(next).at(-1).qty, 12);
  for (const qty of [-1, 0, 1.5, NaN]) assert.throws(() => apply(s, { ...c, qty }, now));
  assert.throws(() => apply(next, c, now));
  assert.throws(() => apply(s, { ...c, expiry: dateAt(now) }, now));
  assert.throws(() => apply(s, { ...c, source: '' }, now));
});
