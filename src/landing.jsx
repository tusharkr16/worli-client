import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, Clock, MapPin, Milk, Search, ShieldCheck } from 'lucide-react';
import { api, rupees, session } from './api.js';
import { ProductGrid } from './consumer.jsx';
import { Sheet, useAction, useLoad } from './ui.jsx';

const I = { size: 18, strokeWidth: 1.5 };
const AREAS = ['HSR Layout', 'Koramangala', 'BTM Layout', 'Bellandur'];
const CATEGORIES = [
  ['milk', 'Milk', '/img/milk.webp', (p) => p.category === 'milk'],
  ['paneer', 'Paneer', '/img/paneer.webp', (p) => /paneer/i.test(p.name)],
  ['butter', 'Butter', '/img/butter.webp', (p) => /butter/i.test(p.name)],
  ['ghee', 'Ghee', '/img/ghee.webp', (p) => /ghee/i.test(p.name)],
  ['smoothies', 'Yogurt smoothies', '/img/mango.webp', (p) => /smoothie/i.test(p.name)],
];

// Public home: browse everything first, sign in only when you want to order.
export default function Landing({ onSignedIn }) {
  const [products] = useLoad(() => api('/products'));
  const [offers] = useLoad(() => api('/offers'));
  const [signIn, setSignIn] = useState(null); // null | { product?, reason? }
  const [area, setArea] = useState(() => localStorage.getItem('area') || AREAS[0]);
  const [cat, setCat] = useState(null);
  const [q, setQ] = useState('');
  const intro = offers?.find((o) => o.type === 'intro_price');
  const bonus = offers?.filter((o) => o.type === 'recharge_bonus').sort((a, b) => a.min_amount - b.min_amount)[0];

  const shown = useMemo(() => (products || []).filter((p) => {
    const c = CATEGORIES.find(([k]) => k === cat);
    return (!c || c[3](p)) && (!q || `${p.name} ${p.unit}`.toLowerCase().includes(q.toLowerCase()));
  }), [products, cat, q]);

  const pick = (p) => setSignIn({ product: p, reason: `Sign in to ${p.category === 'milk' ? 'subscribe to' : 'order'} ${p.name} ${p.unit}` });
  const start = () => setSignIn({ reason: intro ? `${intro.name}. ${intro.description}` : undefined });
  const toProducts = () => document.getElementById('products').scrollIntoView({ behavior: 'smooth' });

  const slides = [
    { key: 'fresh', title: 'Desi A2 milk', line: 'at your door before 7\u00a0AM', sub: 'From our farm in glass bottles, tested every day', cta: 'Start a subscription', img: '/img/pasture.webp', go: start },
    intro && { key: 'intro', title: 'First week', line: `at ${rupees(intro.value)} a bottle`, sub: intro.description, cta: 'Claim the offer', img: '/img/milk.webp', go: start },
    bonus && { key: 'bonus', title: `${rupees(bonus.value)} extra`, line: `on a ${rupees(bonus.min_amount)} recharge`, sub: bonus.description, cta: 'See products', img: '/img/ghee.webp', go: toProducts },
  ].filter(Boolean);

  return (
    <div className="landing">
      <header className="l-header">
        <div className="l-header-row">
          <img src="/img/logo.webp" alt="Worli Dairy" className="l-logo" />
          <label className="l-area">
            <small className="muted">Deliver in</small>
            <span className="l-area-select">
              <select value={area} onChange={(e) => { setArea(e.target.value); localStorage.setItem('area', e.target.value); }} aria-label="Delivery area">
                {AREAS.map((a) => <option key={a}>{a}</option>)}
              </select>
              <ChevronDown size={16} strokeWidth={1.5} />
            </span>
          </label>
          <label className="l-search">
            <Search {...I} />
            <input placeholder="Search for milk, paneer, ghee" value={q} onChange={(e) => { setQ(e.target.value); setCat(null); }} onFocus={toProducts} />
          </label>
          <button className="btn btn-primary l-header-cta" onClick={start}>{intro ? 'Get milk at ₹1' : 'Subscribe'}</button>
        </div>
        <nav className="l-links">
          <a href="#categories">Categories</a>
          <a href="#products">Products</a>
          <a href="#how">How it works</a>
          {offers?.length > 0 && <a href="#offers">Offers</a>}
          <button className="btn-link" onClick={() => setSignIn({})}>Sign in</button>
        </nav>
      </header>

      <main className="l-main">
        <Banner slides={slides} />

        <section className="l-section" id="categories">
          <h2>Explore categories</h2>
          <div className="l-cats">
            {CATEGORIES.map(([k, label, img]) => (
              <button key={k} className={`l-cat ${cat === k ? 'on' : ''}`} onClick={() => { setCat(cat === k ? null : k); setQ(''); toProducts(); }}>
                <span className="l-cat-img"><img src={img} alt="" /></span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="l-section" id="products">
          <div className="l-section-head">
            <h2>{cat ? CATEGORIES.find(([k]) => k === cat)[1] : q ? `Results for "${q}"` : 'All products'}</h2>
            {(cat || q) && <button className="btn-link" onClick={() => { setCat(null); setQ(''); }}>Show all</button>}
          </div>
          {products && (shown.length ? <ProductGrid products={shown} onPick={pick} intro={intro} compact /> : <p className="muted">Nothing matches that. Try milk, paneer or ghee.</p>)}
        </section>

        <section className="l-section" id="how">
          <h2>How it works</h2>
          <ol className="l-steps">
            <li><Milk {...I} /><h3>Choose your plan</h3><p className="muted">Milk and extras, every day, alternate days or the days you pick. Pay from a prepaid wallet.</p></li>
            <li><Clock {...I} /><h3>Wake up to it</h3><p className="muted">The rider leaves it at your door, on the gate or with security between 5 and 7 AM, and takes back empty bottles.</p></li>
            <li><ShieldCheck {...I} /><h3>Change until 8 PM</h3><p className="muted">Skip tomorrow, pause for a holiday or add curd for guests until 8 PM the night before.</p></li>
          </ol>
        </section>

        {offers?.length > 0 && (
          <section className="l-section" id="offers">
            <h2>Offers</h2>
            <div className="l-offers">
              {offers.map((o) => (
                <button key={o.id} className="l-offer" onClick={start}>
                  <strong>{o.name}</strong>
                  <span className="muted">{o.description}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="l-foot">
        <div><img src="/img/logo.webp" alt="" /><p className="muted"><MapPin size={14} strokeWidth={1.5} /> Delivering in {AREAS.join(', ')}, Bengaluru</p></div>
        <div className="l-foot-links">
          <button className="btn-link" onClick={() => setSignIn({ reason: 'Riders and the Worli team sign in with their registered number' })}>Rider or team sign in</button>
          <small className="muted">Demo build with dummy data</small>
        </div>
      </footer>

      {signIn && <SignIn {...signIn} onClose={() => setSignIn(null)} onDone={onSignedIn} />}
    </div>
  );
}

function Banner({ slides }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const t = setTimeout(() => setI((i + 1) % slides.length), 7000);
    return () => clearTimeout(t);
  }, [i, slides.length]);
  const s = slides[i % slides.length];
  return (
    <section className="l-banner" aria-roledescription="carousel">
      <div className="l-banner-text" key={s.key}>
        <h1><span>{s.title}</span> {s.line}</h1>
        <p>{s.sub}</p>
        <button className="btn btn-lg l-banner-cta" onClick={s.go}>{s.cta}<ArrowRight {...I} /></button>
      </div>
      <div className="l-banner-art" key={s.key + 'img'}><img src={s.img} alt="" /></div>
      {slides.length > 1 && (
        <div className="l-dots">
          {slides.map((x, k) => <button key={x.key} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={`Slide ${k + 1}`} />)}
        </div>
      )}
    </section>
  );
}

function SignIn({ product, reason, onClose, onDone }) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [sent, setSent] = useState(false);
  const [run, busy] = useAction();
  const submit = (e) => {
    e.preventDefault();
    if (!sent) return run(() => api('/auth/otp', { method: 'POST', body: { phone } }), () => setSent(true));
    run(() => api('/auth/verify', { method: 'POST', body: { phone, otp } }), (s) => {
      // Remember what they were about to order, so the app opens it right after sign-in.
      if (product) sessionStorage.setItem('intent', String(product.id));
      session.set(s);
      onDone(s);
    });
  };
  return (
    <Sheet title="Sign in" onClose={onClose}>
      {product && (
        <div className="signin-product"><img src={product.image} alt="" /><div><strong>{product.name}</strong><span className="muted">{product.unit} · {rupees(product.price)}</span></div></div>
      )}
      <p className="muted signin-reason">{reason || 'Use your mobile number. New here? The same step creates your account.'}</p>
      <form onSubmit={submit}>
        <label className="field">
          <span>Mobile number</span>
          <div className="phone-input">
            <span className="muted">+91</span>
            <input inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} disabled={sent}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} placeholder="98765 43210" autoFocus />
          </div>
        </label>
        {sent && (
          <label className="field">
            <span>OTP sent to {phone}</span>
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="4 digits" autoFocus />
            <small className="muted">Demo build: the OTP is always 1234</small>
          </label>
        )}
        <button className="btn btn-primary btn-lg full" disabled={busy || phone.length !== 10 || (sent && otp.length !== 4)}>
          {sent ? 'Verify and continue' : 'Get OTP'}
        </button>
        {sent && <button type="button" className="btn-link signin-change" onClick={() => { setSent(false); setOtp(''); }}>Change number</button>}
      </form>
    </Sheet>
  );
}
