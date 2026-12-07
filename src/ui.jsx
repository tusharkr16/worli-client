import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { X } from 'lucide-react';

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
