import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';

const I = { size: 18, strokeWidth: 1.5 };

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const show = useCallback((text, tone = 'default') => setToast({ text, tone, key: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {toast && <div key={toast.key} className={`toast toast-${toast.tone}`} role="status">{toast.text}</div>}
    </ToastCtx.Provider>
  );
}

export function Sheet({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet ${wide ? 'sheet-wide' : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} strokeWidth={1.5} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 10, label = 'Quantity' }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Less">−</button>
      <span className="num">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="More">+</button>
    </div>
  );
}

// Load data, expose reload; errors land in the toast.
export function useLoad(fn, deps = []) {
  const [data, setData] = useState(null);
  const toast = useToast();
  const reload = useCallback(() => fn().then(setData).catch((e) => toast(e.message, 'error')), deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return [data, reload, setData];
}

// Wrap an async action: disables while running, toasts the server message or error.
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (fn, after) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r?.message) toast(r.message);
      await after?.(r);
      return r;
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return [run, busy];
}

// Offer carousel: swipe on phones, arrows on desktop, pauses on hover.
export function Banner({ slides, compact }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const downX = useRef(null);
  const n = slides.length;
  const go = (k) => setI((k + n) % n);
  useEffect(() => {
    if (n < 2 || hold) return;
    const t = setTimeout(() => go(i + 1), 6000);
    return () => clearTimeout(t);
  }, [i, n, hold]);
  const swipe = (e) => {
    const dx = e.clientX - (downX.current ?? e.clientX);
    downX.current = null;
    if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
  };
  return (
    <section className={`l-banner ${compact ? 'compact' : ''} on-${slides[i % n].tone}`} aria-roledescription="carousel"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onPointerDown={(e) => { downX.current = e.clientX; }} onPointerUp={swipe}>
      <div className="l-track" style={{ transform: `translateX(-${(i % n) * 100}%)` }}>
        {slides.map((s, k) => (
          <div key={s.key} className={`l-slide ${s.tone}`} aria-hidden={k !== i}>
            <div className="l-banner-text">
              <h1><span>{s.title}</span> {s.line}</h1>
              <p>{s.sub}</p>
              <button className="btn btn-lg l-banner-cta" tabIndex={k === i ? 0 : -1} onClick={s.go}>{s.cta}<ArrowRight {...I} /></button>
            </div>
            <div className="l-banner-art"><img src={s.img} alt="" draggable={false} /></div>
          </div>
        ))}
      </div>
      {n > 1 && (
        <>
          <div className="l-dots">
            {slides.map((x, k) => <button key={x.key} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={`Slide ${k + 1}`} />)}
          </div>
          <div className="l-arrows">
            <button onClick={() => go(i - 1)} aria-label="Previous slide"><ChevronLeft {...I} /></button>
            <button onClick={() => go(i + 1)} aria-label="Next slide"><ChevronRight {...I} /></button>
          </div>
        </>
      )}
    </section>
  );
}
