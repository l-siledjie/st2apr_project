export const sites = [
  {
    id: 'FR',
    city: 'Lyon',
    name: 'Lyon distribution hub',
    country: 'France',
    region: 'Europe',
    owner: 'Camille Laurent',
  },
  {
    id: 'DE',
    city: 'Frankfurt',
    name: 'Frankfurt distribution hub',
    country: 'Germany',
    region: 'Europe',
    owner: 'Hans Mueller',
  },
  {
    id: 'US',
    city: 'Memphis',
    name: 'Memphis distribution hub',
    country: 'United States',
    region: 'North America',
    owner: 'Alex Roy',
  },
];
export const medicines = [
  { id: 'ARV', name: 'Arvella', form: 'Tablets', cold: false, min: 900 },
  { id: 'NVR', name: 'Nevora', form: 'Refrigerated vials', cold: true, min: 400 },
  { id: 'LYS', name: 'Lysora', form: 'Oral solution', cold: false, min: 500 },
];
export const clinics = [
  { id: 'VER', name: 'Verlaine Clinic', city: 'Lyon', hub: 'FR' },
  { id: 'MEI', name: 'Meinschaft Medical Centre', city: 'Frankfurt', hub: 'DE' },
  { id: 'LAU', name: 'Laurentide Clinic', city: 'Memphis', hub: 'US' },
];
export const QA = 'Quality assurance';
export const DAY = 86400000;
export const dateAt = (time, days = 0) =>
  new Date(new Date(time).getTime() + days * DAY).toISOString().slice(0, 10);
export const daysLeft = (date, time) => (Date.parse(date) - Date.parse(dateAt(time))) / DAY;
export const siteFor = (id) => sites.find((x) => x.id === id);
export const medFor = (id) => medicines.find((x) => x.id === id);
export const clinicFor = (id) => clinics.find((x) => x.id === id);
const copy = (value) => JSON.parse(JSON.stringify(value));
function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}
function units(value) {
  requireThat(
    Number.isSafeInteger(value) && value > 0 && value <= 10000000,
    'Enter a whole quantity from 1 to 10,000,000.'
  );
  return value;
}
function clean(value, max = 120) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function record(state, lot, kind, place, qty, time, details = {}) {
  state.events.push({
    id: state.events.length + 1,
    lot,
    kind,
    place,
    qty,
    time: new Date(time).toISOString(),
    ...details,
  });
}
export function batchStatus(lot, time) {
  if (lot.recall) return 'Recalled';
  const days = daysLeft(lot.expiry, time);
  return days <= 0 ? 'Expired' : days <= 30 ? 'Near expiry' : 'Released';
}
export function rows(state) {
  return state.lots.flatMap((lot) =>
    Object.entries(lot.stock).map(([site, qty]) => ({ lot, site, qty }))
  );
}
function siteQuantity(state, site, med, time) {
  return state.lots
    .filter((l) => l.med === med && !l.recall && l.expiry > dateAt(time))
    .reduce((n, l) => n + (l.stock[site] || 0), 0);
}
export function routes(state, order, time) {
  if (!order || order.status !== 'Open') return [];
  const cold = medFor(order.med).cold;
  const destination = clinicFor(order.clinic);
  const plans = [];
  for (const site of sites) {
    const local = destination.hub === site.id;
    const lanes = local
      ? [
          { mode: 'Ground courier', days: 2, cost: 36, cold: false },
          { mode: 'Priority courier', days: 1, cost: 64, cold: true },
        ]
      : [
          { mode: 'Air freight', days: 4, cost: 180, cold: true },
          { mode: 'Express air', days: 2, cost: 265, cold: true },
        ];
    for (const lane of lanes) {
      const arrival = dateAt(time, lane.days);
      if ((cold && !lane.cold) || arrival > order.due) continue;
      const candidates = state.lots
        .filter((l) => l.med === order.med && !l.recall && l.expiry > arrival && l.stock[site.id] > 0)
        .sort((a, b) => a.expiry.localeCompare(b.expiry) || a.id.localeCompare(b.id));
      let remaining = order.qty;
      const picks = [];
      for (const lot of candidates) {
        const qty = Math.min(remaining, lot.stock[site.id]);
        picks.push({ lot: lot.id, qty });
        remaining -= qty;
        if (!remaining) break;
      }
      if (remaining) continue;
      const price = lane.cost + (cold ? 18 : 0) + Math.ceil(order.qty / 200) * (local ? 2 : 5);
      plans.push({
        id: site.id + '/' + lane.mode,
        site: site.id,
        mode: lane.mode,
        days: lane.days,
        price,
        arrival,
        picks,
        cold,
      });
    }
  }
  return plans.sort((a, b) => a.price - b.price || a.days - b.days || a.site.localeCompare(b.site));
}
export function alerts(state, time) {
  const list = [];
  for (const site of sites) {
    for (const med of medicines) {
      const qty = siteQuantity(state, site.id, med.id, time);
      if (qty < med.min)
        list.push({
          id: 'stock/' + site.id + '/' + med.id,
          category: 'Low stock',
          title: med.name + ' below reorder level',
          detail: qty.toLocaleString('en-US') + ' available · Reorder level ' + med.min,
          owner: site.owner,
          team: 'Inventory',
          site: site.id,
          med: med.id,
          tier: 2,
        });
    }
  }
  for (const lot of state.lots) {
    const status = batchStatus(lot, time);
    for (const [site, qty] of Object.entries(lot.stock)) {
      if (!qty || status === 'Released') continue;
      const recall = status === 'Recalled';
      list.push({
        id: status + '/' + lot.id + '/' + site,
        category: status,
        title: medFor(lot.med).name + ' · ' + lot.id,
        detail: recall
          ? lot.recall.reason
          : 'Expiry ' + lot.expiry + ' · ' + qty.toLocaleString('en-US') + ' on hand',
        owner: QA + ' / ' + siteFor(site).city,
        team: 'Quality',
        site,
        lot: lot.id,
        tier: recall || status === 'Expired' ? 0 : 1,
      });
    }
    if (lot.recall) {
      for (const clinic of clinics) {
        if (
          state.orders.some((o) => o.clinic === clinic.id && o.plan?.picks.some((p) => p.lot === lot.id))
        ) {
          list.push({
            id: 'notify/' + lot.id + '/' + clinic.id,
            category: 'Recall notice',
            title: lot.id + ' · ' + clinic.name,
            detail: lot.recall.reason,
            owner: clinic.name,
            team: 'Care sites',
            lot: lot.id,
            site: clinic.hub,
            tier: 0,
          });
        }
      }
    }
  }
  return list
    .sort((a, b) => a.tier - b.tier || a.title.localeCompare(b.title))
    .map((a) => ({ ...a, ack: state.acks[a.id] || null }));
}
export function remainingFor(state, order, pick) {
  return (
    pick.qty -
    state.events
      .filter((e) => e.order === order.id && e.lot === pick.lot && e.kind === 'Dispensed')
      .reduce((n, e) => n + e.qty, 0)
  );
}
export function apply(state, cmd, time = Date.now()) {
  const s = copy(state);
  const lot = s.lots.find((x) => x.id === cmd.lot);
  const order = s.orders.find((x) => x.id === cmd.order);
  const stamp = new Date(time).toISOString();
  switch (cmd.type) {
    case 'register': {
      const id = clean(cmd.lot, 32).toUpperCase();
      requireThat(
        /^[A-Z0-9][A-Z0-9-]{2,30}$/.test(id) && !s.lots.some((x) => x.id === id),
        'Choose a unique batch ID using letters, numbers and dashes.'
      );
      const source = clean(cmd.source);
      requireThat(
        source.length >= 2 && medFor(cmd.med) && siteFor(cmd.site),
        'Enter the manufacturer, medicine and receiving site.'
      );
      requireThat(
        typeof cmd.expiry === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(cmd.expiry) &&
          Number.isFinite(Date.parse(cmd.expiry)) &&
          dateAt(cmd.expiry) === cmd.expiry &&
          cmd.expiry > dateAt(time),
        'Expiry must be a valid future date.'
      );
      const qty = units(cmd.qty);
      s.lots.push({
        id,
        med: cmd.med,
        source,
        expiry: cmd.expiry,
        stock: { [cmd.site]: qty },
        recall: null,
      });
      record(s, id, 'Manufacturer identified', source, null, time);
      record(s, id, 'Received', siteFor(cmd.site).name, qty, time, { from: source });
      break;
    }
    case 'receive': {
      requireThat(lot && siteFor(cmd.site), 'Choose a batch and a site.');
      requireThat(!lot.recall && lot.expiry > dateAt(time), 'This batch is blocked.');
      const qty = units(cmd.qty);
      lot.stock[cmd.site] = (lot.stock[cmd.site] || 0) + qty;
      record(s, lot.id, 'Received', siteFor(cmd.site).name, qty, time, { from: lot.source });
      break;
    }
    case 'order': {
      requireThat(medFor(cmd.med) && clinicFor(cmd.clinic), 'Choose a medicine and care site.');
      requireThat(
        typeof cmd.due === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(cmd.due) &&
          Number.isFinite(Date.parse(cmd.due)) &&
          dateAt(cmd.due) === cmd.due &&
          cmd.due >= dateAt(time),
        'Choose a valid delivery date from today onward.'
      );
      const qty = units(cmd.qty);
      s.orders.unshift({
        id: 'SO-' + ++s.nextOrder,
        med: cmd.med,
        clinic: cmd.clinic,
        qty,
        due: cmd.due,
        status: 'Open',
        created: stamp,
      });
      break;
    }
    case 'dispatch': {
      const plan = routes(s, order, time).find((p) => p.id === cmd.route);
      requireThat(plan, 'This route is no longer available. Review current stock and deadlines.');
      order.plan = plan;
      order.status = 'In transit';
      for (const pick of plan.picks) {
        s.lots.find((l) => l.id === pick.lot).stock[plan.site] -= pick.qty;
        record(s, pick.lot, 'Dispatched', siteFor(plan.site).name, pick.qty, time, {
          order: order.id,
          to: clinicFor(order.clinic).name,
        });
      }
      break;
    }
    case 'deliver': {
      requireThat(order?.status === 'In transit', 'Only in-transit orders can be received.');
      order.status = 'Delivered';
      for (const pick of order.plan.picks)
        record(s, pick.lot, 'Delivered', clinicFor(order.clinic).name, pick.qty, time, {
          order: order.id,
        });
      break;
    }
    case 'dispense': {
      requireThat(order?.status === 'Delivered', 'Record delivery first.');
      const pick = order.plan.picks.find((x) => x.lot === cmd.lot);
      requireThat(
        pick && lot && !lot.recall && lot.expiry > dateAt(time),
        'This batch cannot be dispensed.'
      );
      const qty = units(cmd.qty);
      requireThat(
        qty <= remainingFor(s, order, pick),
        'Quantity exceeds remaining units at this care site.'
      );
      const patient = clean(cmd.patient, 50).toUpperCase();
      requireThat(/^PX-[A-Z0-9]{3,16}$/.test(patient), 'Use a fictional reference such as PX-2048.');
      record(s, lot.id, 'Dispensed', clinicFor(order.clinic).name, qty, time, {
        order: order.id,
        patient,
      });
      break;
    }
    case 'recall': {
      const reason = clean(cmd.reason, 240);
      requireThat(
        lot && !lot.recall && reason.length >= 5,
        'Select an active batch and enter a recall reason of at least five characters.'
      );
      lot.recall = { reason, time: stamp };
      record(s, lot.id, 'Recall opened', QA, null, time, { reason });
      break;
    }
    case 'ack': {
      requireThat(
        alerts(s, time).some((a) => a.id === cmd.alert && !a.ack),
        'This alert has changed.'
      );
      s.acks[cmd.alert] = stamp;
      break;
    }
    default:
      throw new Error('Unknown action.');
  }
  const active = new Set(alerts(s, time).map((a) => a.id));
  for (const id of Object.keys(s.acks)) if (!active.has(id)) delete s.acks[id];
  s.version++;
  s.updated = stamp;
  return s;
}
export function seed(time = Date.now()) {
  const s = {
    version: 1,
    nextOrder: 1044,
    updated: new Date(time).toISOString(),
    lots: [],
    events: [],
    orders: [],
    acks: {},
  };
  const specs = [
    ['AR-2401', 'ARV', 180, 'Valenne Manufacturing', { PAR: 5200, DLA: 680, YUL: 1550 }],
    ['AR-2402', 'ARV', 22, 'Valenne Manufacturing', { PAR: 1300, YUL: 660 }],
    ['NV-7138', 'NVR', 14, 'Nordelle Biologics', { PAR: 620, DLA: 920 }],
    ['NV-7142', 'NVR', 240, 'Nordelle Biologics', { YUL: 1100, DLA: 380 }],
    ['LY-3090', 'LYS', 270, 'Lysander Laboratories', { PAR: 1400, DLA: 1200, YUL: 280 }],
    ['LY-3086', 'LYS', 120, 'Lysander Laboratories', { PAR: 190, DLA: 60 }],
  ];
  for (const [id, med, days, source, stock] of specs) {
    s.lots.push({ id, med, expiry: dateAt(time, days), source, stock: { ...stock }, recall: null });
    record(s, id, 'Released by manufacturer', source, null, time - 28 * DAY);
    for (const [site, qty] of Object.entries(stock))
      record(s, id, 'Received', siteFor(site).name, qty, time - 22 * DAY, { from: source });
  }
  const demo = {
    id: 'SO-1040',
    med: 'LYS',
    qty: 40,
    clinic: 'VER',
    due: dateAt(time, -2),
    status: 'Open',
    created: new Date(time - 9 * DAY).toISOString(),
  };
  s.orders.push(demo);
  const plan = routes(s, demo, time - 6 * DAY).find((p) => p.site === 'PAR');
  let next = apply(s, { type: 'dispatch', order: demo.id, route: plan.id }, time - 6 * DAY);
  next = apply(next, { type: 'deliver', order: demo.id }, time - 4 * DAY);
  next = apply(
    next,
    { type: 'dispense', order: demo.id, lot: 'LY-3086', qty: 2, patient: 'PX-2048' },
    time - 3 * DAY
  );
  next = apply(next, { type: 'recall', lot: 'LY-3086', reason: 'Packaging seal review' }, time - DAY);
  next.orders.unshift(
    ...[
      ['SO-1044', 'ARV', 460, 'WOU', 3],
      ['SO-1043', 'NVR', 280, 'VER', 2],
      ['SO-1042', 'LYS', 600, 'LAU', 6],
    ].map(([id, med, qty, clinic, days]) => ({
      id,
      med,
      qty,
      clinic,
      due: dateAt(time, days),
      created: new Date(time - DAY).toISOString(),
      status: 'Open',
    }))
  );
  next.version = 1;
  next.updated = new Date(time).toISOString();
  return next;
}
