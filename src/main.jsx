import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight } from 'lucide-react';
import { api, session } from './api.js';
import { ToastProvider, useAction } from './ui.jsx';
import Consumer from './consumer.jsx';
import Rider from './rider.jsx';
import Admin from './admin.jsx';
import './styles.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');

function Login({ onDone }) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [sent, setSent] = useState(false);
  const [run, busy] = useAction();
  const submit = (e) => {
    e.preventDefault();
    if (!sent) return run(() => api('/auth/otp', { method: 'POST', body: { phone } }), () => setSent(true));
    run(() => api('/auth/verify', { method: 'POST', body: { phone, otp } }), (s) => { session.set(s); onDone(s); });
  };
  return (
    <div className="login">
      <div className="login-art" aria-hidden="true">
        <img src="/img/silvercap.webp" alt="" />
      </div>
      <form className="login-card" onSubmit={submit}>
        <img className="logo" src="/img/logo.webp" alt="Worli Dairy" />
        <h1>Fresh A2 milk at your door by 7 AM</h1>
        <p className="muted">Sign in with your mobile number. Riders and the Worli team use the same screen.</p>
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
        <button className="btn btn-primary btn-lg" disabled={busy || phone.length !== 10 || (sent && otp.length !== 4)}>
          {sent ? 'Verify and continue' : 'Get OTP'} <ArrowRight size={18} strokeWidth={1.5} />
        </button>
        {sent && <button type="button" className="btn-link" onClick={() => { setSent(false); setOtp(''); }}>Change number</button>}
      </form>
    </div>
  );
}

function App() {
  const [s, setS] = useState(session.get());
  const logout = () => { api('/auth/logout', { method: 'POST' }).catch(() => {}); session.set(null); setS(null); };
  if (!s) return <Login onDone={setS} />;
  if (s.user.role === 'rider') return <Rider logout={logout} />;
  if (s.user.role === 'admin') return <Admin logout={logout} />;
  return <Consumer logout={logout} />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider><App /></ToastProvider>
  </StrictMode>,
);
