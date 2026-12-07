import { useEffect, useMemo, useState } from 'react';
import {
  Bell, CalendarDays, ChevronLeft, ChevronRight, Clock, Home as HomeIcon, Lock, Milk, Plus, ShoppingBag,
  TriangleAlert, User, Wallet as WalletIcon,
} from 'lucide-react';
import { addDays, api, compressImage, fmtDate, fmtDateTime, fmtHM, freqLabel, istToday, rupees } from './api.js';
import { Banner, Sheet, Stepper, useAction, useLoad, useToast } from './ui.jsx';
import JarStory from './story.jsx';

const I = { size: 18, strokeWidth: 1.5 };
const TABS = [
  ['home', 'Home', HomeIcon], ['shop', 'Products', ShoppingBag], ['calendar', 'Calendar', CalendarDays],
  ['wallet', 'Wallet', WalletIcon], ['account', 'Account', User],
];

export default function Consumer({ logout }) {
  const [tab, setTab] = useState('home');
  const [me, reload] = useLoad(() => api('/me'));
  const [products] = useLoad(() => api('/products'));
  const [bell, setBell] = useState(false);
  const [product, setProduct] = useState(null);
  useEffect(() => { scrollTo(0, 0); }, [tab]);
  // Picked a product on the public home page before signing in: open it now.
  useEffect(() => {
    const id = sessionStorage.getItem('intent');
    if (!products || !id) return;
    sessionStorage.removeItem('intent');
    setProduct(products.find((p) => String(p.id) === id) || null);
  }, [products]);
  if (!me) return <div className="app-loading">Loading</div>;
  const needsProfile = !me.user.address;
  const props = { me, reload, go: setTab, products, openProduct: setProduct };
  return (
    <div className="consumer">
      <header className="topbar">
        <img src="/img/logo.webp" alt="Worli Dairy" className="topbar-logo" />
        <nav className="topnav">
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} aria-current={tab === k}>{label}</button>
          ))}
        </nav>
        <button className={`wallet-chip num ${me.lowBalance ? 'low' : ''}`} onClick={() => setTab('wallet')}><WalletIcon size={16} strokeWidth={1.5} />{rupees(me.balance)}</button>
        <button className="icon-btn bell" onClick={() => setBell(true)} aria-label={`Notifications${me.unread ? `, ${me.unread} new` : ''}`}>
          <Bell {...I} />{me.unread > 0 && <span className="dot" />}
        </button>
      </header>
      <main className="screen">
        {needsProfile && tab !== 'account' ? <Profile me={me} reload={reload} first /> : (
          <>
            {tab === 'home' && <Home {...props} />}
            {tab === 'shop' && <Shop {...props} />}
            {tab === 'calendar' && <CalendarView {...props} />}
            {tab === 'wallet' && <Wallet {...props} />}
            {tab === 'account' && <Account {...props} logout={logout} />}
          </>
        )}
      </main>
      <nav className="tabbar">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} aria-current={tab === k}>
            <Icon {...I} /><span>{label}</span>
          </button>
        ))}
      </nav>
      {bell && <Notifications onClose={() => { setBell(false); reload(); }} />}
      {product && (needsProfile
        ? <Sheet title="Add your address first" onClose={() => setProduct(null)}><p>We need to know where to deliver before you subscribe.</p><button className="btn btn-primary full" onClick={() => setProduct(null)}>Add address</button></Sheet>
        : <ProductSheet product={product} me={me} onClose={() => setProduct(null)} reload={reload} />)}
    </div>
  );
}

const pauseOn = (me, date) => me.pauses.find((p) => date >= p.from_date && date <= p.to_date);

function OrderItems({ items }) {
  return (
    <ul className="items">
      {items.map((i, k) => (
        <li key={k}>
          <img src={i.image} alt="" />
          <div><div>{i.name}</div><small className="muted">{i.unit}{i.addon ? (i.free ? ' · streak reward' : ' · one time') : ''}</small></div>
          <span className="num">{i.qty} ×</span>
          <span className="num price">{i.free ? 'Free' : rupees(i.price * i.qty)}</span>
        </li>
      ))}
    </ul>
  );
}

function Home({ me, reload, go, products, openProduct }) {
  const [skipping, setSkipping] = useState(false);
  const [editing, setEditing] = useState(null);
  const [run, busy] = useAction();
  const t = me.tomorrowOrder;
  const tomorrowPause = pauseOn(me, me.tomorrow);
  const undo = (p) => run(() => api(`/pauses/${p.id}`, { method: 'DELETE' }), reload);
  const next = me.milestones.find((m) => !m.won && m.days > me.streak);
  const hasPlan = me.subscriptions.length > 0;
  const [offers] = useLoad(() => api('/offers'));
  const bySlug = (slug) => products?.find((p) => p.slug === slug);
  const bonus = offers?.filter((o) => o.type === 'recharge_bonus').sort((a, b) => a.min_amount - b.min_amount)[0];
  const slides = [
    me.introOffer && { key: 'intro', tone: 'navy', title: 'First week', line: `at ${rupees(me.introOffer.value)} a bottle`, sub: me.introOffer.description, cta: 'Choose your milk', img: '/img/milk.webp', go: () => openProduct(bySlug('milk-500')) },
    bonus && { key: 'bonus', tone: me.introOffer ? 'sand' : 'navy', title: `${rupees(bonus.value)} extra`, line: `on a ${rupees(bonus.min_amount)} recharge`, sub: bonus.description, cta: 'Recharge', img: '/img/pasture.webp', go: () => go('wallet') },
    { key: 'ghee', tone: 'navy', title: 'A2 Bilona ghee', line: 'churned from curd', sub: 'Add a jar to tomorrow morning', cta: 'Add ghee', img: '/img/ghee.webp', go: () => openProduct(bySlug('ghee')) },
    { key: 'smoothie', tone: 'sand', title: 'Yogurt smoothies', line: `from ${rupees(7000)}`, sub: 'Mango, blueberry, gud elaichi and kesar badam', cta: 'See smoothies', img: '/img/mango.webp', go: () => go('shop') },
  ].filter(Boolean);

  return (
    <>
    {products && <Banner slides={slides} compact />}
    <div className="home-grid">
      <div className="stack">
      {(hasPlan || t.items.length > 0) && <section className="card order-card">
        <div className="card-head">
          <div>
            <small className="muted">Tomorrow, 5 to 7 AM</small>
            <h2>{fmtDate(me.tomorrow, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>
          </div>
          {t.items.length > 0 && (
            <div className="total-wrap">
              <span className="num total">{rupees(t.amount - (t.saving || 0))}</span>
              {t.saving > 0 && <small className="saving-tag">{t.offer} · saves {rupees(t.saving)}</small>}
            </div>
          )}
        </div>
        {t.status === 'payment_failed' ? (
          <p className="warn-line"><TriangleAlert {...I} />Not packed: your wallet couldn't cover it. Recharge to restart</p>
        ) : t.items.length ? <OrderItems items={t.items} /> : (
          <p className="empty-line">{tomorrowPause ? 'Skipped. Nothing will be delivered' : hasPlan ? 'Nothing scheduled for this day' : 'No milk planned yet'}</p>
        )}
        <div className={`cutoff ${me.cutoffPassed ? 'locked' : ''}`}>
          {me.cutoffPassed ? <Lock size={16} strokeWidth={1.5} /> : <Clock size={16} strokeWidth={1.5} />}
          <span>{me.cutoffPassed ? `Locked at ${fmtHM(me.cutoff)}. Changes now apply from ${fmtDate(me.editableFrom)}` : `Changes lock at ${fmtHM(me.cutoff)} tonight`}</span>
        </div>
        {hasPlan && (
          <div className="row-actions">
            {tomorrowPause && !me.cutoffPassed
              ? <button className="btn" disabled={busy} onClick={() => undo(tomorrowPause)}>Undo skip</button>
              : <button className="btn" onClick={() => setSkipping(true)}>{me.cutoffPassed ? 'Skip a day' : 'Skip tomorrow'}</button>}
            <button className="btn btn-primary" onClick={() => document.getElementById('home-products')?.scrollIntoView({ behavior: 'smooth' })}><Plus {...I} />Add extra</button>
          </div>
        )}
      </section>}

      {me.cutoffPassed && me.nextEditableOrder?.items.length > 0 && (
        <section className="card slim">
          <div className="card-head">
            <div><small className="muted">Next you can change</small><h3>{fmtDate(me.editableFrom, { weekday: 'long', day: 'numeric', month: 'short' })}</h3></div>
            <span className="num">{rupees(me.nextEditableOrder.amount)}</span>
          </div>
          <OrderItems items={me.nextEditableOrder.items} />
        </section>
      )}

      {!hasPlan && (
        <section className="card intro">
          <img src="/img/milk.webp" alt="" />
          <div>
            <h3>{me.introOffer ? me.introOffer.name : 'Start a milk plan'}</h3>
            <p className="muted">{me.introOffer ? me.introOffer.description : 'Choose a bottle, how often, and from which morning.'}</p>
            <button className="btn btn-primary" onClick={() => openProduct(products?.find((p) => p.category === 'milk'))}>Choose your milk</button>
          </div>
        </section>
      )}

      {products && (
        <section id="home-products">
          <div className="section-head"><h3 className="section-title">{hasPlan ? 'Add to your morning' : 'Our products'}</h3><button className="btn-link" onClick={() => go('shop')}>See all</button></div>
          <ProductGrid products={products} onPick={openProduct} intro={me.introOffer} compact />
        </section>
      )}
      </div>

      <aside className="stack side-col">

      <section className={`card wallet-strip ${me.lowBalance ? 'low' : ''}`} onClick={() => go('wallet')} role="button">
        <div>
          <small className="muted">Wallet</small>
          <div className="num big">{rupees(me.balance)}</div>
        </div>
        <div className="wallet-strip-side">
          {me.lowBalance
            ? <span className="warn-line"><TriangleAlert size={16} strokeWidth={1.5} />Less than 2 days of milk left</span>
            : me.daysLeft != null && <span className="muted">About {me.daysLeft} days of milk</span>}
          <span className="btn btn-sm">{me.lowBalance ? 'Recharge now' : 'Recharge'}</span>
        </div>
      </section>

      <section className="card streak">
        <div className="streak-num">
          <span className="num">{me.streak}</span>
          <div><h3>{me.streak === 1 ? 'morning in a row' : 'mornings in a row'}</h3><small className="muted">Paused days don't break it</small></div>
        </div>
        <div className="milestones">
          {me.milestones.map((m) => (
            <div key={m.days} className={`milestone ${m.won ? 'won' : ''}`}>
              <div className="bar"><span style={{ width: `${Math.min(100, (me.streak / m.days) * 100)}%` }} /></div>
              <strong className="num">{m.days} days</strong>
              <small className="muted">{m.won ? 'Earned' : m.reward}</small>
            </div>
          ))}
        </div>
        {next && <p className="muted small">{next.days - me.streak} more {next.days - me.streak === 1 ? 'delivery' : 'deliveries'} to your {next.reward.toLowerCase()}</p>}
      </section>

      {hasPlan && (
        <section>
          <h3 className="section-title">Your plan</h3>
          <div className="card list">
            {me.subscriptions.map((s) => (
              <button key={s.id} className="list-row" onClick={() => setEditing(s)}>
                <img src={s.image} alt="" />
                <div><div>{s.name} <span className="muted">{s.unit}</span></div><small className="muted">{s.qty} × {freqLabel(s).toLowerCase()}{s.start_date > istToday() ? ` · from ${fmtDate(s.start_date)}` : ''}</small></div>
                <span className="num">{rupees(s.price * s.qty)}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      </aside>

      {skipping && <SkipSheet me={me} onClose={() => setSkipping(false)} after={reload} />}
      {editing && <EditSub sub={editing} me={me} onClose={() => setEditing(null)} reload={reload} />}
    </div>
    <JarStory />
    </>
  );
}

function EditSub({ sub, me, onClose, reload }) {
  const [qty, setQty] = useState(sub.qty);
  const [run, busy] = useAction();
  const done = () => { onClose(); reload(); };
  return (
    <Sheet title={`${sub.name} ${sub.unit}`} onClose={onClose}>
      <p className="muted">{freqLabel(sub)} · {rupees(sub.price)} each</p>
      <div className="field-row"><span>Bottles per delivery</span><Stepper value={qty} onChange={setQty} /></div>
      <p className="note"><Clock size={16} strokeWidth={1.5} />Changes apply from {fmtDate(me.editableFrom, { weekday: 'long', day: 'numeric', month: 'short' })}{me.cutoffPassed ? ', because tomorrow is already locked' : ''}</p>
      <div className="row-actions">
        <button className="btn btn-danger-quiet" disabled={busy} onClick={() => confirm('Stop this subscription?') && run(() => api(`/subscriptions/${sub.id}`, { method: 'DELETE' }), done)}>Stop</button>
        <button className="btn btn-primary" disabled={busy || qty === sub.qty} onClick={() => run(() => api(`/subscriptions/${sub.id}`, { method: 'PUT', body: { qty } }), done)}>Save</button>
      </div>
    </Sheet>
  );
}

function Shop({ me, products, openProduct }) {
  if (!products) return null;
  return (
    <div className="stack">
      {me.introOffer && (
        <div className="offer-banner"><strong>{me.introOffer.name}</strong><span>{me.introOffer.description}</span></div>
      )}
      <ProductGrid products={products} onPick={openProduct} intro={me.introOffer} />
    </div>
  );
}

const CATEGORIES = [['all', 'All'], ['milk', 'Milk'], ['dairy', 'Curd, smoothies and more']];

// Shared by the public home page and the signed-in app.
export function ProductGrid({ products, onPick, intro, compact }) {
  const [cat, setCat] = useState('all');
  const list = products.filter((p) => cat === 'all' || p.category === cat);
  return (
    <>
      {!compact && (
        <div className="chips cat-chips">
          {CATEGORIES.map(([k, l]) => <button key={k} className={`chip ${cat === k ? 'on' : ''}`} onClick={() => setCat(k)}>{l}</button>)}
        </div>
      )}
      <div className="product-grid">
        {list.map((p) => (
          <button key={p.id} className="product" onClick={() => onPick(p)}>
            <div className="product-img"><img src={p.image} alt="" loading="lazy" /></div>
            <div className="product-name">{p.name}</div>
            <div className="product-meta"><span className="muted">{p.unit}</span><span className="num">{rupees(p.price)}</span></div>
            {intro && p.category === 'milk' && <div className="product-offer">First 7 at {rupees(intro.price ?? intro.value)}</div>}
            <span className="product-cta">{p.category === 'milk' ? 'Subscribe' : 'Add'}</span>
          </button>
        ))}
      </div>
    </>
  );
}

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function ProductSheet({ product: p, me, onClose, reload }) {
  const [mode, setMode] = useState(p.category === 'milk' ? 'subscribe' : 'once');
  const [qty, setQty] = useState(1);
  const [frequency, setFrequency] = useState('daily');
  const [days, setDays] = useState([1, 3, 5]);
  const [start, setStart] = useState(me.editableFrom);
  const [run, busy] = useAction();
  const done = () => { onClose(); reload(); };
  const intro = me.introOffer && p.category === 'milk' && mode === 'subscribe';
  const saving = intro ? Math.max(0, p.price - me.introOffer.price) * qty * 7 : 0;
  const submit = () => mode === 'subscribe'
    ? run(() => api('/subscriptions', { method: 'POST', body: { product_id: p.id, qty, frequency, weekdays: days.sort().join(','), start_date: start } }), done)
    : run(() => api('/addons', { method: 'POST', body: { product_id: p.id, qty } }), done);
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="product-hero"><img src={p.image} alt="" /><div><div className="num big">{rupees(p.price)}</div><span className="muted">{p.unit}{p.returnable ? ' · glass bottle, returned to the rider' : ''}</span></div></div>
      <div className="segmented">
        <button className={mode === 'subscribe' ? 'on' : ''} onClick={() => setMode('subscribe')}>Subscribe</button>
        <button className={mode === 'once' ? 'on' : ''} onClick={() => setMode('once')}>Add once</button>
      </div>
      <div className="field-row"><span>Quantity</span><Stepper value={qty} onChange={setQty} /></div>
      {mode === 'subscribe' ? (
        <>
          <div className="field">
            <span>How often</span>
            <div className="chips">
              {[['daily', 'Every day'], ['alternate', 'Alternate days'], ['weekdays', 'Pick days']].map(([k, l]) => (
                <button key={k} className={`chip ${frequency === k ? 'on' : ''}`} onClick={() => setFrequency(k)}>{l}</button>
              ))}
            </div>
          </div>
          {frequency === 'weekdays' && (
            <div className="weekdays">
              {WEEK.map((d, i) => (
                <button key={i} className={days.includes(i) ? 'on' : ''} aria-label={'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ')[i]}
                  onClick={() => setDays(days.includes(i) ? days.filter((x) => x !== i) : [...days, i])}>{d}</button>
              ))}
            </div>
          )}
          <label className="field"><span>First delivery</span>
            <input type="date" value={start} min={me.editableFrom} onChange={(e) => setStart(e.target.value)} />
          </label>
          {intro && <p className="saving">{me.introOffer.name}: your first 7 deliveries cost {rupees(me.introOffer.price * qty)} instead of {rupees(p.price * qty)}. You save {rupees(saving)}</p>}
        </>
      ) : (
        <p className="note"><Clock size={16} strokeWidth={1.5} />{me.cutoffPassed ? `Tomorrow is locked, so this comes on ${fmtDate(me.editableFrom)}` : 'Comes with tomorrow\'s delivery'} · {rupees(p.price * qty)} from your wallet</p>
      )}
      <button className="btn btn-primary btn-lg full" disabled={busy || (mode === 'subscribe' && frequency === 'weekdays' && !days.length)} onClick={submit}>
        {mode === 'subscribe' ? `Subscribe · ${rupees(p.price * qty)} a delivery` : `Add to ${me.cutoffPassed ? fmtDate(me.editableFrom, { weekday: 'short', day: 'numeric' }) : 'tomorrow'}`}
      </button>
    </Sheet>
  );
}

const STATUS = { delivered: 'Delivered', skipped: 'Skipped', not_delivered: 'Not delivered', scheduled: 'Scheduled' };

function CalendarView({ me, reload }) {
  const [month, setMonth] = useState(istToday().slice(0, 7));
  const [cal, reloadCal] = useLoad(() => api(`/calendar?month=${month}`), [month]);
  const [picked, setPicked] = useState(null);
  const [skipping, setSkipping] = useState(false);
  const [run, busy] = useAction();
  const shift = (n) => { const d = new Date(month + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); setPicked(null); };
  const after = () => { reload(); reloadCal(); };
  const counts = useMemo(() => cal?.days.reduce((a, d) => (d.status && d.date <= cal.today ? { ...a, [d.status]: (a[d.status] || 0) + 1 } : a), {}) || {}, [cal]);
  if (!cal) return null;
  const lead = new Date(month + '-01T00:00:00Z').getUTCDay();
  const p = cal.days.find((d) => d.date === picked);
  return (
    <div className="stack two-col">
      <section className="card">
        <div className="month-head">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft {...I} /></button>
          <h2>{fmtDate(month + '-01', { month: 'long', year: 'numeric' })}</h2>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month"><ChevronRight {...I} /></button>
        </div>
        <div className="cal">
          {WEEK.map((d, i) => <span key={i} className="cal-wd">{d}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={'x' + i} />)}
          {cal.days.map((d) => (
            <button key={d.date} className={`cal-day ${d.status || ''} ${d.date === cal.today ? 'today' : ''} ${picked === d.date ? 'picked' : ''}`}
              onClick={() => setPicked(d.date)} aria-label={`${fmtDate(d.date)}: ${STATUS[d.status] || 'nothing'}`}>
              <span className="num">{Number(d.date.slice(8))}</span>
            </button>
          ))}
        </div>
        <div className="legend">
          {Object.entries(STATUS).map(([k, l]) => <span key={k}><i className={`swatch ${k}`} />{l}{counts[k] ? <b className="num"> {counts[k]}</b> : ''}</span>)}
        </div>
        {p && <p className="picked-line"><strong>{fmtDate(p.date, { weekday: 'long', day: 'numeric', month: 'long' })}</strong> · {STATUS[p.status] || 'No delivery'}{p.reason ? ` (${p.reason})` : ''}</p>}
      </section>

      <section className="card">
        <h3>Skip or go away</h3>
        <p className="muted small">Skip one morning or pause for a trip. You aren't charged, and skipped days don't break your streak.</p>
        <button className="btn btn-primary full" onClick={() => setSkipping(true)}>Choose dates</button>
        {me.pauses.length > 0 && (
          <ul className="plain-list">
            {me.pauses.map((x) => (
              <li key={x.id}>
                <span>{x.from_date === x.to_date ? fmtDate(x.from_date) : `${fmtDate(x.from_date)} to ${fmtDate(x.to_date)}`}{x.reason && <small className="muted block">{x.reason}</small>}</span>
                {x.to_date >= me.editableFrom && <button className="btn-link" disabled={busy} onClick={() => run(() => api(`/pauses/${x.id}`, { method: 'DELETE' }), after)}>Resume</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {skipping && <SkipSheet me={me} onClose={() => setSkipping(false)} after={after} />}
    </div>
  );
}

const AMOUNTS = [500, 1000, 2000, 5000];

function Wallet({ me, reload }) {
  const [w, reloadW] = useLoad(() => api('/wallet'));
  const [amount, setAmount] = useState(2000);
  const [quote, setQuote] = useState(null);
  const [run, busy] = useAction();
  const toast = useToast();
  useEffect(() => {
    if (!(amount >= 100)) return setQuote(null);
    const t = setTimeout(() => api(`/wallet/quote?amount=${amount}`).then(setQuote).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [amount]);
  const pay = () => run(async () => {
    const o = await api('/wallet/order', { method: 'POST', body: { amount } });
    if (!window.Razorpay) throw new Error('Payment page did not load. Check your connection');
    await new Promise((resolve, reject) => {
      const rz = new window.Razorpay({
        key: o.keyId, amount: o.amount, currency: 'INR', order_id: o.orderId, name: 'Worli Dairy', description: 'Wallet recharge',
        prefill: { contact: o.phone, name: o.name || '' }, theme: { color: '#101B52' },
        handler: (resp) => api('/wallet/verify', { method: 'POST', body: resp }).then(resolve, reject),
        modal: { ondismiss: () => reject(new Error('Payment cancelled')) },
      });
      rz.on('payment.failed', (r) => reject(new Error(r.error?.description || 'Payment failed')));
      rz.open();
    });
    toast(`${rupees(o.amount + o.bonus)} added to your wallet`);
    reload(); reloadW();
  });
  const months = useMemo(() => {
    const m = new Map();
    for (const t of w?.txns || []) {
      const k = new Date(t.created_at + 330 * 60000).toISOString().slice(0, 7);
      const g = m.get(k) || { added: 0, spent: 0, saved: 0, list: [] };
      if (t.amount > 0) g.added += t.amount; else g.spent -= t.amount;
      g.saved += t.saving;
      g.list.push(t);
      m.set(k, g);
    }
    return [...m];
  }, [w]);
  if (!w) return null;
  return (
    <div className="two-col wallet-grid">
      <div className="stack">
      <section className="card balance-card">
        <small className="muted">Balance</small>
        <div className="num huge">{rupees(w.balance)}</div>
        {me.dailyCost > 0 && <p className={me.lowBalance ? 'warn-line' : 'muted'}>{me.lowBalance && <TriangleAlert size={16} strokeWidth={1.5} />}Your plan costs about {rupees(me.dailyCost)} a day{me.daysLeft != null ? `, so this lasts ${me.daysLeft} ${me.daysLeft === 1 ? 'day' : 'days'}` : ''}</p>}
      </section>

      <section className="card">
        <h3>Add money</h3>
        <div className="chips amounts">
          {AMOUNTS.map((a) => <button key={a} className={`chip ${amount === a ? 'on' : ''}`} onClick={() => setAmount(a)}>{rupees(a * 100)}</button>)}
        </div>
        <label className="field"><span>Amount</span>
          <div className="phone-input"><span className="muted">₹</span><input inputMode="numeric" value={amount || ''} onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '')))} /></div>
        </label>
        <div className="pay-summary">
          <div><span>You pay</span><span className="num">{rupees((amount || 0) * 100)}</span></div>
          {quote?.bonus > 0 && <div className="saving-row"><span>{quote.offer.name}</span><span className="num">+ {rupees(quote.bonus)}</span></div>}
          <div className="strong"><span>Wallet gets</span><span className="num">{rupees((amount || 0) * 100 + (quote?.bonus || 0))}</span></div>
        </div>
        <button className="btn btn-primary btn-lg full" disabled={busy || !(amount >= 100)} onClick={pay}>Pay with UPI or card</button>
        {!w.razorpayKey && <p className="muted small">Payments are not configured on this server yet</p>}
        {w.offers.filter((o) => o.type === 'recharge_bonus').length > 0 && (
          <ul className="offer-list">
            {w.offers.filter((o) => o.type === 'recharge_bonus').map((o) => <li key={o.id}><strong>{o.name}</strong><span className="muted">{o.description}</span></li>)}
          </ul>
        )}
      </section>

      </div>

      <section className="statement-col">
        <h3 className="section-title">Statement</h3>
        {months.map(([k, g]) => (
          <div key={k} className="card statement">
            <div className="statement-head">
              <strong>{fmtDate(k + '-01', { month: 'long', year: 'numeric' })}</strong>
              <small className="muted num">In {rupees(g.added)} · Out {rupees(g.spent)}{g.saved ? ` · Saved ${rupees(g.saved)}` : ''}</small>
            </div>
            {g.list.map((t) => (
              <div key={t.id} className="txn">
                <div>
                  <div>{t.type === 'delivery' ? 'Delivery' : t.type === 'recharge' ? 'Recharge' : t.type === 'offer' ? 'Offer bonus' : t.type === 'reward' ? 'Streak reward' : t.type === 'refund' ? 'Refund' : 'Adjustment'}</div>
                  <small className="muted">{fmtDateTime(t.created_at)} · {t.note}{t.reason ? ` · ${t.reason}` : ''}</small>
                  {t.saving > 0 && t.type === 'delivery' && <small className="saving-tag">Saved {rupees(t.saving)}</small>}
                </div>
                <span className={`num ${t.amount > 0 ? 'pos' : ''}`}>{t.amount > 0 ? '+' : '−'}{rupees(Math.abs(t.amount))}</span>
              </div>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}

const INSTRUCTION_CHIPS = ['Ring the bell', 'Leave at the door', 'Hang the bag on the gate', 'Hand to security'];

function Profile({ me, reload, first }) {
  const [f, setF] = useState({ name: me.user.name || '', address: me.user.address || '', area: me.user.area || '', instructions: me.user.instructions || '' });
  const [run, busy] = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <section className="card">
      <h3>{first ? 'Where should we deliver' : 'Delivery details'}</h3>
      {first && <p className="muted small">Riders come between 5 and 7 AM, often before you're up, so tell them how to leave it.</p>}
      <label className="field"><span>Name</span><input value={f.name} onChange={set('name')} autoComplete="name" /></label>
      <label className="field"><span>Flat, building, street</span><textarea rows={2} value={f.address} onChange={set('address')} autoComplete="street-address" /></label>
      <label className="field"><span>Area</span><input value={f.area} onChange={set('area')} placeholder="HSR Layout" /></label>
      <div className="field">
        <span>Delivery instructions</span>
        <div className="chips">{INSTRUCTION_CHIPS.map((c) => <button key={c} type="button" className={`chip ${f.instructions === c ? 'on' : ''}`} onClick={() => setF({ ...f, instructions: c })}>{c}</button>)}</div>
        <input value={f.instructions} onChange={set('instructions')} placeholder="Or write your own" />
      </div>
      <button className="btn btn-primary full" disabled={busy} onClick={() => run(() => api('/me', { method: 'PUT', body: f }), reload)}>Save</button>
    </section>
  );
}

function Account({ me, reload, logout }) {
  const [complaints, reloadC] = useLoad(() => api('/complaints'));
  const [raise, setRaise] = useState(false);
  return (
    <div className="stack account-grid">
      <section className="card account-head">
        <div><h2>{me.user.name}</h2><small className="muted">+91 {me.user.phone}</small></div>
        <button className="btn btn-sm" onClick={logout}>Sign out</button>
      </section>
      <section className="card bottles">
        <Milk {...I} />
        <div><strong className="num">{me.bottlesDue} {me.bottlesDue === 1 ? 'bottle' : 'bottles'}</strong><small className="muted">to hand back. Leave empties out and the rider collects them</small></div>
      </section>
      <section className="card">
        <h3>Badges</h3>
        <div className="badges">
          {me.milestones.map((m) => (
            <div key={m.days} className={`badge ${m.won ? 'won' : ''}`}>
              <span className="num">{m.days}</span>
              <strong>{m.label}</strong>
              <small className="muted">{m.won ? 'Earned' : `${m.reward}`}</small>
            </div>
          ))}
        </div>
      </section>
      <Profile me={me} reload={reload} />
      <section className="card">
        <div className="card-head"><h3>Problems with a delivery</h3><button className="btn btn-sm" onClick={() => setRaise(true)}>Report</button></div>
        {complaints?.length ? (
          <ul className="plain-list">
            {complaints.map((c) => (
              <li key={c.id}><span>{fmtDate(c.date)} · {c.kind}</span><span className="muted">{c.status === 'resolved' ? (c.refund ? `Refunded ${rupees(c.refund)}` : 'Resolved') : 'Open'}</span></li>
            ))}
          </ul>
        ) : <p className="muted small">Spoilt, leaked or missed? Tell us with a photo and we refund to your wallet.</p>}
      </section>
      {raise && <Complaint onClose={() => setRaise(false)} done={() => { setRaise(false); reloadC(); }} />}
    </div>
  );
}

function Complaint({ onClose, done }) {
  const today = istToday();
  const [date, setDate] = useState(today);
  const [kind, setKind] = useState('spoilt');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  const [run, busy] = useAction();
  return (
    <Sheet title="Report a problem" onClose={onClose}>
      <label className="field"><span>Delivery date</span><input type="date" value={date} max={today} min={addDays(today, -14)} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="field"><span>What went wrong</span>
        <div className="chips">{[['spoilt', 'Spoilt'], ['leaked', 'Leaked'], ['missed', 'Not delivered']].map(([k, l]) => <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{l}</button>)}</div>
      </div>
      <label className="field"><span>Details</span><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <label className="field"><span>Photo</span>
        <input type="file" accept="image/*" capture="environment" onChange={async (e) => e.target.files[0] && setPhoto(await compressImage(e.target.files[0]))} />
      </label>
      {photo && <img className="photo-preview" src={photo} alt="Your photo" />}
      <button className="btn btn-primary btn-lg full" disabled={busy} onClick={() => run(() => api('/complaints', { method: 'POST', body: { date, kind, note, photo } }), done)}>Send</button>
    </Sheet>
  );
}

function Notifications({ onClose }) {
  const [list] = useLoad(() => api('/notifications'));
  return (
    <Sheet title="Notifications" onClose={onClose}>
      {!list ? null : list.length ? (
        <ul className="notif-list">
          {list.map((n) => <li key={n.id} className={n.read ? '' : 'unread'}><span>{n.text}</span><small className="muted">{fmtDateTime(n.created_at)}</small></li>)}
        </ul>
      ) : <p className="muted">Nothing yet. You'll hear from us when your milk arrives.</p>}
    </Sheet>
  );
}

const QUICK = [[1, 'One day'], [3, '3 days'], [7, 'A week']];

// One sheet for "skip tomorrow" and "going away": dates, then why.
function SkipSheet({ me, onClose, after }) {
  const first = me.editableFrom;
  const [from, setFrom] = useState(first);
  const [to, setTo] = useState(first);
  const [reason, setReason] = useState(null);
  const [run, busy] = useAction();
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  const day = (d) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });
  const submit = () => run(() => api('/pauses', { method: 'POST', body: { from, to, reason } }), () => { onClose(); after(); });
  return (
    <Sheet title="Skip deliveries" onClose={onClose}>
      {me.cutoffPassed && (
        <p className="cutoff locked"><Lock size={16} strokeWidth={1.5} /><span>Tomorrow is already packed (orders lock at {fmtHM(me.cutoff)}). The earliest you can skip is {day(first)}</span></p>
      )}
      <div className="field">
        <span>For how long</span>
        <div className="chips">
          {QUICK.map(([n, label]) => <button key={n} type="button" className={`chip ${days === n ? 'on' : ''}`} onClick={() => setTo(addDays(from, n - 1))}>{label}</button>)}
        </div>
      </div>
      <div className="two">
        <label className="field"><span>From</span><input type="date" value={from} min={first} onChange={(e) => { const v = e.target.value || first; setFrom(v); if (to < v) setTo(v); }} /></label>
        <label className="field"><span>To</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value || from)} /></label>
      </div>
      <div className="field">
        <span>Why are you skipping</span>
        <div className="chips">
          {me.skipReasons.map((x) => <button key={x} type="button" className={`chip ${reason === x ? 'on' : ''}`} onClick={() => setReason(x)}>{x}</button>)}
        </div>
      </div>
      <p className="muted small">{days === 1 ? `No delivery on ${day(from)}` : `No deliveries from ${day(from)} to ${day(to)}, ${days} days`}. You won't be charged and your streak stays.</p>
      <button className="btn btn-primary btn-lg full" disabled={busy || !reason || to < from} onClick={submit}>
        {days === 1 ? `Skip ${day(from)}` : `Skip ${days} days`}
      </button>
    </Sheet>
  );
}
