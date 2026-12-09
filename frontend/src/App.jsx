import React, { useEffect, useRef, useState } from 'react';
import {
  sites,
  medicines,
  clinics,
  siteFor,
  medFor,
  clinicFor,
  rows,
  alerts,
  routes,
  daysLeft,
  batchStatus,
  remainingFor,
  dateAt,
} from './domain.js';
import { useLedger } from './useLedger.js';
import './App.css';

const number = (n) => Number(n).toLocaleString('en-US');
const calendarDate = (v) =>
  new Date(v).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  box: 'm3 7 9-5 9 5v10l-9 5-9-5Z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
  route: 'M4 17h9a4 4 0 0 0 0-8H9a3 3 0 0 1 0-6h10 M17 1l3 2-3 3 M4 14v6',
  trace: 'M5 6h14 M5 18h14 M5 6v12 M19 6v12 M3 4h4v4H3z M17 4h4v4h-4z M3 16h4v4H3z M17 16h4v4h-4z',
  bell: 'M5 16h14l-2-3V9a5 5 0 0 0-10 0v4z M10 19a2 2 0 0 0 4 0',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  arrow: 'm9 6 6 6-6 6',
  plus: 'M12 5v14 M5 12h14',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M15 15l6 6',
  layers: 'm3 7 9-5 9 5-9 5z M3 12l9 5 9-5 M3 17l9 5 9-5',
  flag: 'M5 21V3c5-4 9 4 14 0v10c-5 4-9-4-14 0',
  x: 'M5 5l14 14 M19 5 5 19',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l3 2',
  download: 'M12 3v12 M8 11l4 4 4-4 M4 16v5h16v-5',
  activity: 'M2 12h5l3-7 4 14 3-7h5',
};
function Icon({ name, size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
const tabs = [
  ['Overview', 'grid'],
  ['Inventory', 'box'],
  ['Orders', 'route'],
  ['Traceability', 'trace'],
  ['Alerts', 'bell'],
];
function Badge({ children }) {
  const tones = {
    Recalled: 'red',
    'Recall notice': 'red',
    Expired: 'red',
    'Low stock': 'amber',
    'Near expiry': 'amber',
    Released: 'green',
    Delivered: 'green',
    'In transit': 'blue',
    Open: 'violet',
    Acknowledged: 'neutral',
  };
  return <span className={'badge ' + (tones[children] || 'neutral')}>{children}</span>;
}
function Select({ label, value, onChange, options }) {
  return (
    <label className="field">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
function Heading({ title, children }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      <div className="actions">{children}</div>
    </div>
  );
}
function Search({ value, onChange, label }) {
  return (
    <label className="search">
      <Icon name="search" />
      <input
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
function Empty({ children }) {
  return <p className="empty">{children}</p>;
}
function Metric({ icon, label, value, note, tone }) {
  return (
    <article className="metric">
      <div className="metric-title">
        <span>{label}</span>
        <span className={'icon-chip ' + tone}>
          <Icon name={icon} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}
function Overview({ s, now, go, showLot, selectSite, goAlerts }) {
  const stock = rows(s),
    inbox = alerts(s, now).filter((a) => !a.ack);
  const total = stock.reduce((n, r) => n + r.qty, 0);
  const holds = stock
    .filter((r) => ['Recalled', 'Expired'].includes(batchStatus(r.lot, now)))
    .reduce((n, r) => n + r.qty, 0);
  const bySite = sites.map((site) => ({
    ...site,
    qty: stock.filter((r) => r.site === site.id).reduce((n, r) => n + r.qty, 0),
  }));
  const recent = s.events.slice(-4).reverse();
  return (
    <>
      <div className="metrics">
        <Metric
          icon="box"
          label="Stock on hand"
          value={number(total)}
          note={number(total - holds) + ' units available to ship'}
          tone="violet"
        />
        <Metric
          icon="layers"
          label="Tracked batches"
          value={s.lots.length}
          note={medicines.length + ' medicines across ' + sites.length + ' hubs'}
          tone="blue"
        />
        <Metric
          icon="route"
          label="Open orders"
          value={s.orders.filter((o) => o.status === 'Open').length}
          note={s.orders.filter((o) => o.status === 'In transit').length + ' shipments in transit'}
          tone="teal"
        />
        <Metric
          icon="bell"
          label="Unacknowledged alerts"
          value={inbox.length}
          note={inbox.filter((a) => a.tier === 0).length + ' requiring priority review'}
          tone="orange"
        />
      </div>
      <div className="split">
        <section className="panel">
          <Heading title="Stock by site">
            <button className="textbtn" onClick={() => go('Inventory')}>
              View inventory
            </button>
          </Heading>
          <p className="sub">Physical units across distribution hubs</p>
          <div className="site-bars">
            {bySite.map((site, i) => (
              <button className="site-row" key={site.id} onClick={() => selectSite(site.id)}>
                <span className={'site-code site-' + i}>{site.id}</span>
                <span className="site-track">
                  <span className="between">
                    <strong>{site.city}</strong>
                    <b>{number(site.qty)}</b>
                  </span>
                  <i>
                    <em
                      style={{
                        width: (100 * site.qty) / Math.max(1, ...bySite.map((x) => x.qty)) + '%',
                        background: ['#7048bf', '#9b7ad4', '#b397d9'][i],
                      }}
                    />
                  </i>
                  <small>{site.country}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="panel">
          <Heading title="Priority inbox">
            <button className="textbtn" onClick={() => go('Alerts')}>
              View all
            </button>
          </Heading>
          <p className="sub">Open exceptions by urgency</p>
          {inbox.slice(0, 3).map((a) => (
            <button
              className="inbox-row"
              key={a.id}
              onClick={() => (a.lot ? showLot(a.lot) : goAlerts(a))}
            >
              <span className={'issue-icon ' + (a.tier === 0 ? 'red' : 'amber')}>
                <Icon name={a.tier === 0 ? 'flag' : 'clock'} />
              </span>
              <span>
                <strong>{a.title}</strong>
                <small>
                  {a.category} · {a.owner}
                </small>
              </span>
              <Icon name="arrow" size={15} />
            </button>
          ))}
          {!inbox.length && <Empty>All current alerts have been acknowledged.</Empty>}
        </section>
      </div>
      <section className="panel">
        <Heading title="Recent batch activity">
          <button className="textbtn" onClick={() => go('Traceability')}>
            Open traceability
          </button>
        </Heading>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                {['Event', 'Batch', 'Location', 'Units', 'Date (UTC)'].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recent.map((e) => (
                <tr key={e.id}>
                  <td>
                    <strong>{e.kind}</strong>
                  </td>
                  <td>
                    <button className="lotlink" onClick={() => showLot(e.lot)}>
                      {e.lot}
                    </button>
                  </td>
                  <td>{e.place}</td>
                  <td>{e.qty === null ? '—' : number(e.qty)}</td>
                  <td>{calendarDate(e.time)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
function Inventory({ s, now, site, setSite, showLot, open }) {
  const [query, search] = useState(''),
    [status, setStatus] = useState('All statuses');
  const list = rows(s).filter(
    (r) =>
      (site === 'All sites' || r.site === site) &&
      (status === 'All statuses' || batchStatus(r.lot, now) === status) &&
      [r.lot.id, medFor(r.lot.med).name, r.lot.source, siteFor(r.site).city]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase())
  );
  return (
    <section className="panel">
      <Heading title="Batch inventory">
        <button onClick={() => open('receive')}>
          <Icon name="plus" />
          Record receipt
        </button>
      </Heading>
      <div className="filters">
        <Search value={query} onChange={search} label="Search medicine, batch or site" />
        <Select
          label="Distribution site"
          value={site}
          onChange={setSite}
          options={[['All sites', 'All sites'], ...sites.map((x) => [x.id, x.city])]}
        />
        <Select
          label="Batch status"
          value={status}
          onChange={setStatus}
          options={['All statuses', 'Released', 'Near expiry', 'Recalled', 'Expired'].map((x) => [x, x])}
        />
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              {['Medicine / batch', 'Site', 'On hand', 'Available', 'Expiry (UTC)', 'Status'].map(
                (t) => (
                  <th key={t}>{t}</th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const stat = batchStatus(r.lot, now);
              return (
                <tr key={r.lot.id + r.site}>
                  <td>
                    <strong>{medFor(r.lot.med).name}</strong>
                    <button className="lotlink block" onClick={() => showLot(r.lot.id)}>
                      {r.lot.id}
                    </button>
                  </td>
                  <td>{siteFor(r.site).city}</td>
                  <td>{number(r.qty)}</td>
                  <td>{['Expired', 'Recalled'].includes(stat) ? 0 : number(r.qty)}</td>
                  <td>{calendarDate(r.lot.expiry)}</td>
                  <td>
                    <Badge>{stat}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!list.length && <Empty>No batches match these filters.</Empty>}
      <p className="table-note">{list.length} site and batch records</p>
    </section>
  );
}
function Orders({ s, now, open, showLot }) {
  const [selected, setSelected] = useState(s.orders[0]?.id),
    [stateFilter, filter] = useState('All orders');
  const list = s.orders.filter((o) => stateFilter === 'All orders' || o.status === stateFilter);
  const order = list.find((o) => o.id === selected) || list[0];
  const options = routes(s, order, now);
  return (
    <div className="workgrid">
      <section className="panel">
        <Heading title="Order queue">
          <button onClick={() => open('order')}>
            <Icon name="plus" />
            New order
          </button>
        </Heading>
        <Select
          label="Status"
          value={stateFilter}
          onChange={filter}
          options={['All orders', 'Open', 'In transit', 'Delivered'].map((x) => [x, x])}
        />
        <div className="queue">
          {list.map((o) => (
            <button
              className={'queue-item ' + (order?.id === o.id ? 'chosen' : '')}
              key={o.id}
              onClick={() => setSelected(o.id)}
            >
              <span className="between">
                <b className="mono">{o.id}</b>
                <Badge>{o.status}</Badge>
              </span>
              <strong>{clinicFor(o.clinic).name}</strong>
              <small>
                {medFor(o.med).name} · {number(o.qty)} units
              </small>
            </button>
          ))}
        </div>
        {!list.length && <Empty>No orders have this status.</Empty>}
      </section>
      {order && (
        <section className="panel">
          <Heading title={order.id}>
            <Badge>{order.status}</Badge>
          </Heading>
          <h3>{clinicFor(order.clinic).name}</h3>
          <div className="facts">
            <div>
              <small>Medicine</small>
              <strong>{medFor(order.med).name}</strong>
            </div>
            <div>
              <small>Requested</small>
              <strong>{number(order.qty)} units</strong>
            </div>
            <div>
              <small>Deliver by</small>
              <strong>{calendarDate(order.due)}</strong>
            </div>
            <div>
              <small>Handling</small>
              <strong>{medFor(order.med).cold ? 'Cold chain' : 'Ambient'}</strong>
            </div>
          </div>
          {order.status === 'Open' ? (
            <>
              <h3>Shipping recommendations</h3>
              <p className="sub">
                Lowest estimated cost first. Each option meets the delivery date and handling
                requirements.
              </p>
              {!options.length && (
                <Empty>No single hub can fulfil this order on time with eligible stock.</Empty>
              )}
              {options.map((p, i) => (
                <div className={'route-option ' + (i === 0 ? 'top' : '')} key={p.id}>
                  <div className="between">
                    <strong>
                      {siteFor(p.site).city} · {p.mode}
                    </strong>
                    <b>€{p.price}</b>
                  </div>
                  <small>
                    {i === 0 ? 'Recommended · ' : ''}Arrives {calendarDate(p.arrival)} · {p.days}{' '}
                    {p.days === 1 ? 'day' : 'days'}
                  </small>
                  <div className="picks">
                    {p.picks.map((x) => (
                      <button className="lotlink" onClick={() => showLot(x.lot)} key={x.lot}>
                        {x.lot} × {number(x.qty)}
                      </button>
                    ))}
                  </div>
                  <button
                    className={i === 0 ? '' : 'secondary'}
                    onClick={() => open('dispatch', { order: order.id, route: p.id })}
                  >
                    Dispatch order
                  </button>
                </div>
              ))}
            </>
          ) : (
            <>
              <h3>Shipment</h3>
              <p>
                {siteFor(order.plan.site).name} · {order.plan.mode} · €{order.plan.price}
              </p>
              {order.plan.picks.map((p) => {
                const left = remainingFor(s, order, p);
                const lot = s.lots.find((x) => x.id === p.lot);
                return (
                  <div className="allocation" key={p.lot}>
                    <div>
                      <button className="lotlink" onClick={() => showLot(p.lot)}>
                        {p.lot}
                      </button>
                      <small>
                        {number(p.qty)} shipped
                        {order.status === 'Delivered' ? ' · ' + number(left) + ' at care site' : ''}
                      </small>
                    </div>
                    <Badge>{batchStatus(lot, now)}</Badge>
                    {order.status === 'Delivered' &&
                      left > 0 &&
                      !lot.recall &&
                      lot.expiry > dateAt(now) && (
                        <button
                          className="secondary"
                          onClick={() => open('dispense', { order: order.id, lot: p.lot })}
                        >
                          Record dispensing
                        </button>
                      )}
                  </div>
                );
              })}
              {order.status === 'In transit' && (
                <button onClick={() => open('deliver', { order: order.id })}>
                  Confirm care-site receipt
                </button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
function Trace({ s, now, chosen, choose, open }) {
  const [query, search] = useState('');
  const list = s.lots.filter((l) =>
    [l.id, l.source, medFor(l.med).name].join(' ').toLowerCase().includes(query.toLowerCase())
  );
  const lot = list.find((l) => l.id === chosen) || list[0];
  const events = s.events
    .filter((e) => e.lot === lot?.id)
    .sort((a, b) => a.time.localeCompare(b.time) || a.id - b.id);
  const shipments = s.orders.filter((o) => o.plan?.picks.some((p) => p.lot === lot?.id));
  return (
    <div className="workgrid">
      <section className="panel">
        <Heading title="Batch register" />
        <Search label="Find a batch or medicine" value={query} onChange={search} />
        <div className="queue">
          {list.map((l) => (
            <button
              key={l.id}
              className={'queue-item ' + (l.id === lot?.id ? 'chosen' : '')}
              onClick={() => choose(l.id)}
            >
              <span className="between">
                <b className="mono">{l.id}</b>
                <Badge>{batchStatus(l, now)}</Badge>
              </span>
              <strong>{medFor(l.med).name}</strong>
              <small>{l.source}</small>
            </button>
          ))}
        </div>
        {!list.length && <Empty>No matching batches.</Empty>}
      </section>
      {lot && (
        <section className="panel">
          <Heading title={lot.id}>
            <Badge>{batchStatus(lot, now)}</Badge>
          </Heading>
          <h3>{medFor(lot.med).name}</h3>
          <p className="sub">
            {lot.source} · Expires {calendarDate(lot.expiry)}
          </p>
          <div className="trace-head">
            <h3>Chain of custody</h3>
            {!lot.recall && (
              <button className="danger-outline" onClick={() => open('recall', { lot: lot.id })}>
                Initiate recall
              </button>
            )}
          </div>
          {lot.recall && (
            <div className="recall-note">
              <b>Recall active across all sites</b>
              <span>
                {lot.recall.reason} · {calendarDate(lot.recall.time)}
              </span>
            </div>
          )}
          <ol className="timeline">
            {events.map((e) => (
              <li key={e.id}>
                <i />
                <div>
                  <strong>{e.kind}</strong>
                  <small>
                    {calendarDate(e.time)} · {e.place}
                  </small>
                  <span>
                    {[
                      e.qty === null ? null : number(e.qty) + ' units',
                      e.order,
                      e.patient,
                      e.to && 'To ' + e.to,
                      e.from && 'From ' + e.from,
                      e.reason,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              </li>
            ))}
          </ol>
          <h3>{lot.recall ? 'Recall scope' : 'Distribution footprint'}</h3>
          <div className="footprint">
            {Object.entries(lot.stock).map(([id, qty]) => (
              <p key={id}>
                <b>{siteFor(id).city}</b>
                <span>
                  {number(qty)} {lot.recall ? 'on hold' : 'on hand'}
                </span>
              </p>
            ))}
            {shipments.map((o) => {
              const p = o.plan.picks.find((x) => x.lot === lot.id);
              const remaining = remainingFor(s, o, p);
              const patients = [
                ...new Set(
                  events.filter((e) => e.kind === 'Dispensed' && e.order === o.id).map((e) => e.patient)
                ),
              ];
              return (
                <div key={o.id}>
                  <p>
                    <b>{clinicFor(o.clinic).name}</b>
                    <span>
                      {o.id} ·{' '}
                      {o.status === 'In transit'
                        ? number(p.qty) + ' in transit'
                        : number(remaining) + ' at care site'}
                    </span>
                  </p>
                  {patients.length > 0 && (
                    <small>
                      Dispensed to {patients.join(', ')} · {number(p.qty - remaining)} units
                    </small>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
function Inbox({ s, now, showLot, selectSite, open, owner, setOwner }) {
  const [status, setStatus] = useState('Open only');
  const all = alerts(s, now);
  const opt = [...new Set(all.map((a) => a.owner))].sort();
  const list = all.filter(
    (a) =>
      (owner === 'All owners' || a.owner === owner) &&
      (status === 'All alerts' || (status === 'Open only' ? !a.ack : !!a.ack))
  );
  return (
    <section className="panel">
      <Heading title="Alert inbox" />
      <div className="filters">
        <Select
          label="Assigned recipient"
          value={owner}
          onChange={setOwner}
          options={['All owners', ...new Set([...opt, ...(owner === 'All owners' ? [] : [owner])])].map(
            (x) => [x, x]
          )}
        />
        <Select
          label="Acknowledgement"
          value={status}
          onChange={setStatus}
          options={['Open only', 'Acknowledged', 'All alerts'].map((x) => [x, x])}
        />
      </div>
      {list.map((a) => (
        <div className="alert-row" key={a.id}>
          <div>
            <Badge>{a.category}</Badge>
            <strong>{a.title}</strong>
            <span>{a.detail}</span>
            <small>
              {a.owner} · {siteFor(a.site).city}
            </small>
          </div>
          <div className="actions">
            <button className="secondary" onClick={() => (a.lot ? showLot(a.lot) : selectSite(a.site))}>
              {a.lot ? 'Trace batch' : 'View stock'}
            </button>
            {a.ack ? (
              <Badge>Acknowledged</Badge>
            ) : (
              <button onClick={() => open('ack', { alert: a.id })}>Acknowledge</button>
            )}
          </div>
        </div>
      ))}
      {!list.length && <Empty>No alerts match this inbox.</Empty>}
    </section>
  );
}
const names = {
  receive: 'Record stock receipt',
  order: 'Create order',
  dispatch: 'Confirm dispatch',
  deliver: 'Confirm care-site receipt',
  dispense: 'Record dispensing',
  recall: 'Initiate batch recall',
  ack: 'Acknowledge alert',
};
function ActionDialog({ action, s, now, close, commit, finish }) {
  const { type, data, version } = action;
  const dialog = useRef(null),
    inFlight = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [mode, setMode] = useState('existing');
  useEffect(() => {
    const node = dialog.current;
    if (typeof node.showModal === 'function') node.showModal();
    else node.setAttribute('open', '');
    return () => {
      if (node.open && node.close) node.close();
    };
  }, []);
  const eligible = s.lots.filter((l) => !l.recall && l.expiry > dateAt(now));
  const order = s.orders.find((o) => o.id === data.order);
  const route = routes(s, order, now).find((p) => p.id === data.route);
  const alert = type === 'ack' && alerts(s, now).find((a) => a.id === data.alert);
  const select = (name, label, opts) => (
    <label className="field">
      {label}
      <select name={name} required>
        {opts.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const quantity = (
    <label className="field">
      Quantity in units
      <input
        name="qty"
        type="number"
        min="1"
        max="10000000"
        step="1"
        required
        defaultValue={type === 'dispense' ? 1 : undefined}
      />
    </label>
  );
  async function submit(e) {
    e.preventDefault();
    if (inFlight.current) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if ('qty' in values) values.qty = Number(values.qty);
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await commit(
        { type: type === 'receive' && mode === 'new' ? 'register' : type, ...data, ...values },
        version
      );
      finish();
    } catch (ex) {
      setError(ex.message || 'The action could not be completed.');
      setBusy(false);
      inFlight.current = false;
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      aria-labelledby="modal-heading"
    >
      <form onSubmit={submit}>
        <div className="between">
          <h2 id="modal-heading">{names[type]}</h2>
          <button
            className="iconbtn"
            type="button"
            aria-label="Close dialog"
            disabled={busy}
            onClick={close}
          >
            <Icon name="x" />
          </button>
        </div>
        {type === 'receive' && (
          <>
            <Select
              label="Receipt type"
              value={mode}
              onChange={setMode}
              options={[
                ['existing', 'Existing batch'],
                ['new', 'New batch'],
              ]}
            />
            {mode === 'existing' ? (
              select(
                'lot',
                'Released batch',
                eligible.map((l) => [l.id, l.id + ' · ' + medFor(l.med).name])
              )
            ) : (
              <>
                <label className="field">
                  New batch ID
                  <input name="lot" required maxLength={31} placeholder="AR-2501" />
                </label>
                {select(
                  'med',
                  'Medicine',
                  medicines.map((m) => [m.id, m.name])
                )}
                <label className="field">
                  Manufacturer
                  <input name="source" required minLength={2} maxLength={120} />
                </label>
                <label className="field">
                  Expiry date (UTC)
                  <input type="date" name="expiry" min={dateAt(now, 1)} required />
                </label>
              </>
            )}
            {select(
              'site',
              'Receiving site',
              sites.map((x) => [x.id, x.name])
            )}
            {quantity}
          </>
        )}
        {type === 'order' && (
          <>
            {select(
              'med',
              'Medicine',
              medicines.map((x) => [x.id, x.name])
            )}
            {select(
              'clinic',
              'Destination',
              clinics.map((x) => [x.id, x.name])
            )}
            {quantity}
            <label className="field">
              Required delivery date (UTC)
              <input name="due" type="date" min={dateAt(now)} defaultValue={dateAt(now, 3)} required />
            </label>
          </>
        )}
        {type === 'dispatch' && (
          <p>
            {route
              ? order.id +
                ' will ship ' +
                number(order.qty) +
                ' units from ' +
                siteFor(route.site).city +
                ' to ' +
                clinicFor(order.clinic).name +
                ' by ' +
                route.mode.toLowerCase() +
                ' for an estimated €' +
                route.price +
                '.'
              : 'The route has changed. Close this dialog and review the order.'}
          </p>
        )}
        {type === 'deliver' && (
          <p>
            Record receipt of {order?.id} at {order && clinicFor(order.clinic).name}.
          </p>
        )}
        {type === 'dispense' && (
          <>
            <p>
              {data.order} · Batch {data.lot} · {order && clinicFor(order.clinic).name}
            </p>
            <label className="field">
              Fictional patient reference
              <input
                name="patient"
                placeholder="PX-2048"
                pattern="PX-[A-Za-z0-9]{3,16}"
                required
                maxLength={19}
              />
            </label>
            {quantity}
          </>
        )}
        {type === 'recall' && (
          <>
            <p>
              Place batch <b>{data.lot}</b> on hold at every site, block further dispatch and dispensing,
              and add notices to affected inboxes.
            </p>
            <label className="field">
              Reason for recall
              <textarea
                name="reason"
                required
                minLength={5}
                maxLength={240}
                placeholder="Describe the issue with this batch"
              />
            </label>
          </>
        )}
        {type === 'ack' && (
          <p>
            Mark <b>{alert?.title}</b> as reviewed in the inbox for {alert?.owner}.
          </p>
        )}
        {error && (
          <p role="alert" className="formerror">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className={type === 'recall' ? 'danger' : ''}
            disabled={busy || (type === 'dispatch' && !route)}
          >
            {busy
              ? 'Saving…'
              : {
                  order: 'Create order',
                  receive: 'Save receipt',
                  dispense: 'Save dispensing',
                  recall: 'Confirm recall',
                  ack: 'Acknowledge',
                  deliver: 'Confirm receipt',
                  dispatch: 'Confirm dispatch',
                }[type]}
          </button>
        </div>
      </form>
    </dialog>
  );
}

const descriptions = {
  Overview: [
    'Supply chain command center',
    'Inventory, shipments and batch exceptions across your distribution network.',
  ],
  Inventory: [
    'Site and batch inventory',
    'Inspect physical stock, availability and expiry at each distribution hub.',
  ],
  Orders: ['Shipment planning', 'Compare eligible routes and follow each order through dispensing.'],
  Traceability: [
    'Batch traceability',
    'Follow medicine batches from manufacturer to care site and patient.',
  ],
  Alerts: ['Operations alerts', 'Review stock and quality exceptions with the teams responsible.'],
};
export default function App() {
  const { state: s, connection, commit, demo } = useLedger();
  const [tab, go] = useState('Overview'),
    [site, setSite] = useState('All sites'),
    [chosen, choose] = useState('LY-3086'),
    [owner, setOwner] = useState('All owners');
  const [action, setAction] = useState(null),
    [notice, announce] = useState(''),
    [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => announce(''), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  const showLot = (id) => {
    choose(id);
    go('Traceability');
  };
  const selectSite = (id) => {
    setSite(id);
    go('Inventory');
  };
  const open = (type, data = {}) => {
    announce('');
    setAction({ type, data, version: s.version });
  };
  const finish = () => {
    announce(
      {
        receive: 'Receipt recorded.',
        order: 'Order created.',
        dispatch: 'Order dispatched.',
        deliver: 'Care-site receipt recorded.',
        dispense: 'Dispensing recorded.',
        recall: 'Batch recalled. Affected inboxes updated.',
        ack: 'Alert acknowledged.',
      }[action.type]
    );
    setAction(null);
  };
  return (
    <div className="app">
      <header>
        <div className="mast">
          <div className="brand">
            <i className="brandmark" aria-hidden="true">
              <em />
              <em />
              <em />
            </i>
            <span>
              Solvana <b>Pharma</b>
            </span>
          </div>
          <div className="mast-right">
            <span className="env">Distribution operations</span>
            <span className={'signal ' + (connection === 'Reconnecting' ? 'warn' : '')}>
              <i />
              {connection}
            </span>
          </div>
        </div>
        <nav aria-label="Main navigation">
          <div>
            {tabs.map(([name, icon]) => (
              <button
                aria-current={tab === name ? 'page' : undefined}
                className={tab === name ? 'active' : ''}
                key={name}
                onClick={() => go(name)}
              >
                <Icon name={icon} size={17} />
                {name}
              </button>
            ))}
          </div>
        </nav>
      </header>
      <main>
        <div className="hero">
          <div>
            <div className="eyebrow">
              <i />
              {tab === 'Overview' ? 'Network overview' : 'Distribution operations'}
            </div>
            <h1>{descriptions[tab][0]}</h1>
            <p>{descriptions[tab][1]}</p>
          </div>
          <div className="asof">
            <Icon name="clock" size={16} />
            <span>
              {calendarDate(now)}
              <small>Network time · UTC</small>
            </span>
          </div>
        </div>
        {!s ? (
          <section className="panel" role="status">
            Connecting to the inventory service…
          </section>
        ) : (
          <>
            {tab === 'Overview' && (
              <Overview
                s={s}
                now={now}
                go={go}
                showLot={showLot}
                selectSite={selectSite}
                goAlerts={(a) => {
                  setOwner(a.owner);
                  go('Alerts');
                }}
              />
            )}
            {tab === 'Inventory' && (
              <Inventory s={s} now={now} site={site} setSite={setSite} showLot={showLot} open={open} />
            )}
            {tab === 'Orders' && <Orders s={s} now={now} open={open} showLot={showLot} />}
            {tab === 'Traceability' && (
              <Trace s={s} now={now} chosen={chosen} choose={choose} open={open} />
            )}
            {tab === 'Alerts' && (
              <Inbox
                s={s}
                now={now}
                showLot={showLot}
                selectSite={selectSite}
                open={open}
                owner={owner}
                setOwner={setOwner}
              />
            )}
          </>
        )}
      </main>
      <footer>
        <span>
          <b>Solvana Pharma</b> · Fictional distribution network
        </span>
        {demo && window.downloadSolvana && (
          <button className="textbtn" onClick={() => window.downloadSolvana()}>
            <Icon name="download" size={15} />
            Download React project (.zip)
          </button>
        )}
      </footer>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {s && action && (
        <ActionDialog
          action={action}
          s={s}
          now={now}
          close={() => setAction(null)}
          commit={commit}
          finish={finish}
        />
      )}
    </div>
  );
}
