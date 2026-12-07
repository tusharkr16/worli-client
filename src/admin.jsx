import { useEffect, useMemo, useState } from 'react';
import {
  Bike, Download, Gauge, LogOut, MessageSquareWarning, Package, Search, Settings as SettingsIcon, Tag, Truck, Users,
} from 'lucide-react';
import { addDays, api, fmtDate, fmtDateTime, fmtHM, fmtTime, freqLabel, istToday, rupees } from './api.js';
import { Sheet, useAction, useLoad, useToast } from './ui.jsx';

const I = { size: 16, strokeWidth: 1.5 };
const NAV = [
  ['today', 'Today', Gauge], ['demand', 'Demand sheet', Truck], ['customers', 'Customers', Users], ['riders', 'Riders', Bike],
  ['products', 'Products', Package], ['offers', 'Offers', Tag], ['complaints', 'Complaints', MessageSquareWarning], ['settings', 'Settings', SettingsIcon],
];

export default function Admin({ logout }) {
  const [page, setPage] = useState(() => location.hash.slice(1) || 'today');
  useEffect(() => { location.hash = page; }, [page]);
  const Page = { today: Today, demand: Demand, customers: Customers, riders: Riders, products: Products, offers: Offers, complaints: Complaints, settings: Settings }[page] || Today;
  return (
    <div className="admin">
      <aside className="side">
        <img src="/img/logo.webp" alt="Worli Dairy" className="side-logo" />
        <nav>
          {NAV.map(([k, label, Icon]) => (
            <button key={k} className={page === k ? 'on' : ''} onClick={() => setPage(k)}><Icon {...I} />{label}</button>
          ))}
        </nav>
        <button className="side-out" onClick={logout}><LogOut {...I} />Sign out</button>
      </aside>
      <main className="admin-main"><Page /></main>
    </div>
  );
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function Today() {
  const [d, reload] = useLoad(() => api('/admin/overview'));
  useEffect(() => { const t = setInterval(reload, 5000); return () => clearInterval(t); }, [reload]);
  if (!d) return null;
  const tot = d.routes.reduce((a, r) => ({ delivered: a.delivered + (r.delivered || 0), pending: a.pending + (r.pending || 0), nd: a.nd + (r.not_delivered || 0) }), { delivered: 0, pending: 0, nd: 0 });
  const all = tot.delivered + tot.pending + tot.nd;
  const minsLeft = Math.round((d.lockoutAt - d.now) / 60000);
  return (
    <>
      <header className="page-head">
        <div><h1>{fmtDate(d.today, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
          <p className="muted">Updates every 5 seconds · lockout {fmtHM(d.lockout)}{minsLeft > 0 ? `, ${minsLeft > 90 ? Math.floor(minsLeft / 60) + ' h' : minsLeft + ' min'} left` : ', passed'}</p></div>
      </header>
      <section className="hero-metric card">
        <div>
          <small className="muted">Delivered before lockout</small>
          <div className="num metric">{pct(tot.delivered, all)}%</div>
          <p className="muted">{tot.delivered} of {all} homes got their milk today</p>
        </div>
        <div className="split-bar" aria-hidden="true">
          <span className="seg delivered" style={{ flex: tot.delivered }} />
          <span className="seg pending" style={{ flex: tot.pending }} />
          <span className="seg nd" style={{ flex: tot.nd }} />
        </div>
        <div className="metric-legend">
          <span><i className="swatch delivered" />Delivered <b className="num">{tot.delivered}</b></span>
          <span><i className="swatch scheduled" />Pending <b className="num">{tot.pending}</b></span>
          <span><i className="swatch not_delivered" />Not delivered <b className="num">{tot.nd}</b></span>
        </div>
      </section>

      <div className="grid-2-1">
        <section className="card">
          <h2>Routes</h2>
          <table className="table">
            <thead><tr><th>Rider</th><th className="r">Delivered</th><th className="r">Pending</th><th className="r">Not delivered</th><th>Progress</th><th className="r">Last update</th></tr></thead>
            <tbody>
              {d.routes.map((r) => {
                const n = (r.delivered || 0) + (r.pending || 0) + (r.not_delivered || 0);
                return (
                  <tr key={r.id}>
                    <td>{r.name}<small className="muted block">{r.phone}</small></td>
                    <td className="r num">{r.delivered || 0}</td><td className="r num">{r.pending || 0}</td><td className="r num">{r.not_delivered || 0}</td>
                    <td><div className="thin-bar"><span style={{ width: `${pct((r.delivered || 0) + (r.not_delivered || 0), n)}%` }} /></div></td>
                    <td className="r muted nowrap">{r.last_update ? fmtTime(r.last_update) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {d.unassigned > 0 && <p className="warn-line small">{d.unassigned} orders today have no rider. Assign them under Customers</p>}
        </section>
        <section className="card">
          <h2>Last 7 days</h2>
          <table className="table compact">
            <thead><tr><th>Day</th><th className="r">Delivered</th><th className="r">Missed</th><th className="r">Miss rate</th></tr></thead>
            <tbody>
              {d.week.map((w) => (
                <tr key={w.date}><td className="nowrap">{fmtDate(w.date)}</td><td className="r num">{w.delivered}</td><td className="r num">{w.missed + w.failed}</td><td className="r num">{pct(w.missed + w.failed, w.total)}%</td></tr>
              ))}
            </tbody>
          </table>
          <div className="kv"><span className="muted">Revenue today</span><span className="num">{rupees(d.revenue)}</span></div>
          <div className="kv"><span className="muted">Active subscribers</span><span className="num">{d.activeSubscribers}</span></div>
        </section>
      </div>
    </>
  );
}

function Demand() {
  const today = istToday();
  const [date, setDate] = useState(addDays(today, 1));
  const [d, reload] = useLoad(() => api(`/admin/demand?date=${date}`), [date]);
  const toast = useToast();
  useEffect(() => { const t = setInterval(reload, 10000); return () => clearInterval(t); }, [reload]);
  const csv = async () => {
    const res = await api(`/admin/demand?date=${date}&format=csv`, { raw: true });
    if (!res.ok) return toast('Could not export', 'error');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await res.blob()), download: `demand-${date}.csv` });
    a.click();
  };
  return (
    <>
      <header className="page-head">
        <div><h1>Demand sheet</h1><p className="muted">What to procure and pack for each morning</p></div>
        <div className="head-actions">
          <div className="segmented">
            <button className={date === today ? 'on' : ''} onClick={() => setDate(today)}>Today</button>
            <button className={date === addDays(today, 1) ? 'on' : ''} onClick={() => setDate(addDays(today, 1))}>Tomorrow</button>
          </div>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="btn" onClick={csv}><Download {...I} />CSV</button>
        </div>
      </header>
      {d && (
        <section className="card">
          <div className="card-head">
            <div><h2>{fmtDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
              <p className="muted">{d.orders} homes{d.failed ? ` · ${d.failed} not packed for low wallet balance` : ''}</p></div>
            <span className={`status-pill ${d.locked ? 'locked' : 'live'}`}>{d.locked ? `Locked at ${fmtHM(d.cutoff)} the evening before` : `Live, locks at ${fmtDateTime(d.lockAt)}`}</span>
          </div>
          <table className="table">
            <thead><tr><th>Product</th><th>Unit</th><th className="r">Quantity</th><th className="r">Homes</th></tr></thead>
            <tbody>
              {d.rows.map((r) => <tr key={r.product_id}><td>{r.name}</td><td className="muted">{r.unit}</td><td className="r num strong">{r.qty}</td><td className="r num">{r.customers}</td></tr>)}
              {!d.rows.length && <tr><td colSpan={4} className="muted">No orders for this day</td></tr>}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

function Customers() {
  const [list, reload] = useLoad(() => api('/admin/customers'));
  const [riders] = useLoad(() => api('/admin/riders'));
  const [q, setQ] = useState('');
  const [wallet, setWallet] = useState(null);
  const [run] = useAction();
  const rows = useMemo(() => (list || []).filter((c) => !q || `${c.name} ${c.phone} ${c.area}`.toLowerCase().includes(q.toLowerCase())), [list, q]);
  const assign = (c, rider_id, stop_order) => run(() => api(`/admin/customers/${c.id}/route`, { method: 'PUT', body: { rider_id, stop_order } }), reload);
  return (
    <>
      <header className="page-head">
        <div><h1>Customers</h1><p className="muted">{list?.length ?? ''} customers · route and stop order decide the rider's list</p></div>
        <label className="search"><Search {...I} /><input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </header>
      <section className="card flush">
        <table className="table">
          <thead><tr><th>Customer</th><th>Plan</th><th className="r">Wallet</th><th>Rider</th><th className="r">Stop</th><th /></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>{c.name || <span className="muted">No name yet</span>}<small className="muted block">{c.phone} · {c.area || 'no address'}</small></td>
                <td>{c.subscriptions.length ? c.subscriptions.map((s, i) => <div key={i} className="small">{s.qty} × {s.name} {s.unit} <span className="muted">{freqLabel(s).toLowerCase()}</span></div>) : <span className="muted">None</span>}
                  {c.paused ? <small className="tag">Skipping tomorrow · {c.paused}</small> : null}</td>
                <td className={`r num ${c.balance < 20000 ? 'neg' : ''}`}>{rupees(c.balance)}</td>
                <td>
                  <select value={c.rider_id || ''} onChange={(e) => assign(c, e.target.value || null)}>
                    <option value="">Unassigned</option>
                    {riders?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </td>
                <td className="r">{c.rider_id ? <input className="stop-input" type="number" min="1" defaultValue={c.stop_order} onBlur={(e) => Number(e.target.value) !== c.stop_order && assign(c, c.rider_id, Number(e.target.value))} /> : '—'}</td>
                <td className="r"><button className="btn btn-sm" onClick={() => setWallet(c)}>Wallet</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {wallet && <WalletAdjust c={wallet} onClose={() => setWallet(null)} done={() => { setWallet(null); reload(); }} />}
    </>
  );
}

function WalletAdjust({ c, onClose, done }) {
  const [dir, setDir] = useState(1);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [run, busy] = useAction();
  return (
    <Sheet title={`Adjust wallet · ${c.name}`} onClose={onClose}>
      <p className="muted">Current balance {rupees(c.balance)}. The customer sees the reason on their statement.</p>
      <div className="segmented">
        <button className={dir === 1 ? 'on' : ''} onClick={() => setDir(1)}>Credit</button>
        <button className={dir === -1 ? 'on' : ''} onClick={() => setDir(-1)}>Debit</button>
      </div>
      <label className="field"><span>Amount (₹)</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <label className="field"><span>Reason</span><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Bottle leaked on 4 Dec" /></label>
      <button className="btn btn-primary full" disabled={busy || !(Number(amount) > 0) || reason.trim().length < 3}
        onClick={() => run(() => api(`/admin/customers/${c.id}/wallet`, { method: 'POST', body: { amount: dir * Number(amount), reason } }), done)}>
        {dir === 1 ? 'Credit' : 'Debit'} {amount ? rupees(Number(amount) * 100) : ''}
      </button>
    </Sheet>
  );
}

function Riders() {
  const [list, reload] = useLoad(() => api('/admin/riders'));
  const [f, setF] = useState({ name: '', phone: '' });
  const [run, busy] = useAction();
  return (
    <>
      <header className="page-head"><div><h1>Riders</h1><p className="muted">Riders sign in with their phone number. Assign homes to them under Customers</p></div></header>
      <div className="grid-2-1">
        <section className="card flush">
          <table className="table">
            <thead><tr><th>Name</th><th>Phone</th><th className="r">Homes on route</th></tr></thead>
            <tbody>{list?.map((r) => <tr key={r.id}><td>{r.name}</td><td className="num">{r.phone}</td><td className="r num">{r.customers}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="card">
          <h2>Add a rider</h2>
          <label className="field"><span>Name</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label className="field"><span>Mobile</span><input inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></label>
          <button className="btn btn-primary full" disabled={busy} onClick={() => run(() => api('/admin/riders', { method: 'POST', body: f }), () => { setF({ name: '', phone: '' }); reload(); })}>Add rider</button>
        </section>
      </div>
    </>
  );
}

function Products() {
  const [list, reload] = useLoad(() => api('/admin/products'));
  const [edit, setEdit] = useState(null);
  return (
    <>
      <header className="page-head">
        <div><h1>Products</h1><p className="muted">Inactive products leave the catalogue and stop appearing on new orders</p></div>
        <button className="btn btn-primary" onClick={() => setEdit({ name: '', unit: '', price: '', category: 'dairy', image: '', returnable: false, active: true })}>Add product</button>
      </header>
      <section className="card flush">
        <table className="table">
          <thead><tr><th /><th>Product</th><th>Unit</th><th className="r">Price</th><th>Type</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list?.map((p) => (
              <tr key={p.id} className={p.active ? '' : 'dim'}>
                <td className="thumb-cell">{p.image && <img src={p.image} alt="" />}</td>
                <td>{p.name}</td><td className="muted">{p.unit}</td><td className="r num">{rupees(p.price)}</td>
                <td className="muted">{p.category === 'milk' ? 'Milk' : 'Dairy'}{p.returnable ? ' · bottle' : ''}</td>
                <td>{p.active ? 'Active' : <span className="muted">Inactive</span>}</td>
                <td className="r"><button className="btn btn-sm" onClick={() => setEdit({ ...p, price: p.price / 100, returnable: !!p.returnable, active: !!p.active })}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {edit && <ProductForm p={edit} onClose={() => setEdit(null)} done={() => { setEdit(null); reload(); }} />}
    </>
  );
}

function ProductForm({ p, onClose, done }) {
  const [f, setF] = useState(p);
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <Sheet title={p.id ? 'Edit product' : 'Add product'} onClose={onClose}>
      <label className="field"><span>Name</span><input value={f.name} onChange={set('name')} /></label>
      <div className="two">
        <label className="field"><span>Unit</span><input value={f.unit} onChange={set('unit')} placeholder="500 ml" /></label>
        <label className="field"><span>Price (₹)</span><input inputMode="decimal" value={f.price} onChange={set('price')} /></label>
      </div>
      <label className="field"><span>Type</span><select value={f.category} onChange={set('category')}><option value="milk">Milk</option><option value="dairy">Other dairy</option></select></label>
      <label className="field"><span>Image URL</span><input value={f.image || ''} onChange={set('image')} placeholder="/img/milk.webp" /></label>
      <label className="check"><input type="checkbox" checked={f.returnable} onChange={set('returnable')} />Comes in a returnable glass bottle</label>
      <label className="check"><input type="checkbox" checked={f.active} onChange={set('active')} />Active</label>
      <button className="btn btn-primary full" disabled={busy}
        onClick={() => run(() => api(p.id ? `/admin/products/${p.id}` : '/admin/products', { method: p.id ? 'PUT' : 'POST', body: f }), done)}>Save</button>
    </Sheet>
  );
}

const OFFER_TYPES = { recharge_bonus: 'Recharge bonus', intro_price: 'Intro price for milk' };

function Offers() {
  const [list, reload] = useLoad(() => api('/admin/offers'));
  const [edit, setEdit] = useState(null);
  const blank = { name: '', type: 'recharge_bonus', value: '', min_amount: '', eligibility: 'all', starts: istToday(), ends: addDays(istToday(), 30), usage_limit: 1, active: true, description: '' };
  return (
    <>
      <header className="page-head">
        <div><h1>Offers</h1><p className="muted">Calculated on the server at payment and delivery time. Customers can't go past the usage limit</p></div>
        <button className="btn btn-primary" onClick={() => setEdit(blank)}>New offer</button>
      </header>
      <section className="card flush">
        <table className="table">
          <thead><tr><th>Offer</th><th>Rule</th><th>Runs</th><th className="r">Limit</th><th className="r">Customers</th><th className="r">Uses</th><th className="r">Discount given</th><th /></tr></thead>
          <tbody>
            {list?.map((o) => (
              <tr key={o.id} className={o.active ? '' : 'dim'}>
                <td>{o.name}<small className="muted block">{OFFER_TYPES[o.type]}{o.eligibility === 'new' ? ' · new customers' : ''}{o.active ? '' : ' · off'}</small></td>
                <td className="small">{o.type === 'recharge_bonus' ? `${rupees(o.value)} on ${rupees(o.min_amount)}+` : `Milk at ${rupees(o.value)} a bottle`}</td>
                <td className="small muted">{o.starts ? fmtDate(o.starts) : 'Now'} to {o.ends ? fmtDate(o.ends) : 'open'}</td>
                <td className="r num">{o.usage_limit}</td><td className="r num">{o.customers}</td><td className="r num">{o.uses}</td><td className="r num strong">{rupees(o.discount)}</td>
                <td className="r"><button className="btn btn-sm" onClick={() => setEdit({ ...o, value: o.value / 100, min_amount: o.min_amount / 100, active: !!o.active })}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {edit && <OfferForm o={edit} onClose={() => setEdit(null)} done={() => { setEdit(null); reload(); }} />}
    </>
  );
}

function OfferForm({ o, onClose, done }) {
  const [f, setF] = useState(o);
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const bonus = f.type === 'recharge_bonus';
  return (
    <Sheet title={o.id ? 'Edit offer' : 'New offer'} onClose={onClose}>
      <label className="field"><span>Name customers see</span><input value={f.name} onChange={set('name')} placeholder="₹100 bonus on ₹2,000" /></label>
      <label className="field"><span>Type</span><select value={f.type} onChange={set('type')}>{Object.entries(OFFER_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <div className="two">
        <label className="field"><span>{bonus ? 'Bonus (₹)' : 'Price per milk bottle (₹)'}</span><input inputMode="decimal" value={f.value} onChange={set('value')} /></label>
        {bonus && <label className="field"><span>Minimum recharge (₹)</span><input inputMode="decimal" value={f.min_amount} onChange={set('min_amount')} /></label>}
      </div>
      <div className="two">
        <label className="field"><span>Starts</span><input type="date" value={f.starts || ''} onChange={set('starts')} /></label>
        <label className="field"><span>Ends</span><input type="date" value={f.ends || ''} onChange={set('ends')} /></label>
      </div>
      <div className="two">
        <label className="field"><span>{bonus ? 'Uses per customer' : 'Discounted deliveries per customer'}</span><input type="number" min="1" value={f.usage_limit} onChange={(e) => setF({ ...f, usage_limit: Number(e.target.value) })} /></label>
        <label className="field"><span>Who</span><select value={f.eligibility} onChange={set('eligibility')}><option value="all">Everyone</option><option value="new">New customers only</option></select></label>
      </div>
      <label className="field"><span>Short description</span><input value={f.description || ''} onChange={set('description')} /></label>
      <label className="check"><input type="checkbox" checked={f.active} onChange={set('active')} />On</label>
      <button className="btn btn-primary full" disabled={busy}
        onClick={() => run(() => api(o.id ? `/admin/offers/${o.id}` : '/admin/offers', { method: o.id ? 'PUT' : 'POST', body: f }), done)}>Save offer</button>
    </Sheet>
  );
}

function Complaints() {
  const [list, reload] = useLoad(() => api('/admin/complaints'));
  const [open, setOpen] = useState(null);
  return (
    <>
      <header className="page-head"><div><h1>Complaints</h1><p className="muted">Resolve with or without a refund to the customer's wallet</p></div></header>
      <section className="card flush">
        <table className="table">
          <thead><tr><th>Customer</th><th>Delivery</th><th>Problem</th><th>Raised</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list?.map((c) => (
              <tr key={c.id} className={c.status === 'resolved' ? 'dim' : ''}>
                <td>{c.name}<small className="muted block">{c.phone}</small></td>
                <td>{fmtDate(c.date)}</td>
                <td>{c.kind}<small className="muted block">{c.note}</small></td>
                <td className="muted small">{fmtDateTime(c.created_at)}</td>
                <td>{c.status === 'resolved' ? (c.refund ? `Refunded ${rupees(c.refund)}` : 'Resolved') : 'Open'}</td>
                <td className="r">{c.status === 'open' && <button className="btn btn-sm" onClick={() => setOpen(c)}>Resolve</button>}</td>
              </tr>
            ))}
            {list && !list.length && <tr><td colSpan={6} className="muted">No complaints</td></tr>}
          </tbody>
        </table>
      </section>
      {open && <Resolve c={open} onClose={() => setOpen(null)} done={() => { setOpen(null); reload(); }} />}
    </>
  );
}

function Resolve({ c, onClose, done }) {
  const [refund, setRefund] = useState('');
  const [run, busy] = useAction();
  return (
    <Sheet title={`${c.kind} · ${fmtDate(c.date)}`} onClose={onClose}>
      <p>{c.note || <span className="muted">No details</span>}</p>
      {c.photo && <img className="photo-preview" src={c.photo} alt="Customer photo" />}
      <label className="field"><span>Refund to wallet (₹, optional)</span><input inputMode="decimal" value={refund} onChange={(e) => setRefund(e.target.value)} /></label>
      <button className="btn btn-primary full" disabled={busy} onClick={() => run(() => api(`/admin/complaints/${c.id}/resolve`, { method: 'POST', body: { refund: Number(refund) || 0 } }), done)}>
        {Number(refund) > 0 ? `Refund ${rupees(Number(refund) * 100)} and resolve` : 'Resolve without refund'}
      </button>
    </Sheet>
  );
}

function Settings() {
  const [s, reload] = useLoad(() => api('/admin/settings'));
  const [f, setF] = useState(null);
  const [run, busy] = useAction();
  useEffect(() => { if (s) setF({ cutoff: s.cutoff, lockout: s.lockout }); }, [s]);
  if (!f) return null;
  return (
    <>
      <header className="page-head"><div><h1>Settings</h1><p className="muted">All times are IST. It is {fmtHM(s.istTime)} in Bengaluru now</p></div></header>
      <section className="card narrow">
        <label className="field"><span>Order cutoff</span><input type="time" value={f.cutoff} onChange={(e) => setF({ ...f, cutoff: e.target.value })} />
          <small className="muted">Changes for tomorrow close at this time the evening before, and tomorrow's demand sheet locks</small></label>
        <label className="field"><span>Rider lockout</span><input type="time" value={f.lockout} onChange={(e) => setF({ ...f, lockout: e.target.value })} />
          <small className="muted">After this, no stop can be marked delivered and open stops close as missed. Moving it later reopens today's missed stops</small></label>
        <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api('/admin/settings', { method: 'PUT', body: f }), () => { reload(); })}>Save settings</button>
      </section>
    </>
  );
}
