import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronDown, CloudOff, MapPin, Navigation, Phone, RefreshCw, X } from 'lucide-react';
import { api, compressImage, fmtDate, fmtHM } from './api.js';
import { Sheet, Stepper, useToast } from './ui.jsx';

/*
 * Offline model
 * - The route is cached in localStorage, so the app opens and works with no network.
 * - Every tap becomes an action { id: uuid, delivery_id, status, at, ... } appended to a queue in localStorage
 *   and applied to the screen at once.
 * - The queue is sent to /rider/sync whenever we are online (on tap, on the browser's "online" event, every 15 s).
 *   The server stores each action id, so a resend after a dropped response is answered, never re-applied.
 * - `at` is the phone clock corrected by the offset to server time measured at the last successful fetch.
 *   The server still checks it against its own clock (see server/rules.js judgeDelivered).
 */
const I = { size: 20, strokeWidth: 1.5 };
const store = {
  get: (k, d) => JSON.parse(localStorage.getItem(k) || 'null') ?? d,
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export default function Rider({ logout }) {
  const toast = useToast();
  const [day, setDay] = useState('today');
  const [route, setRoute] = useState(() => store.get('rider-route', null));
  const [preview, setPreview] = useState(null);
  const [queue, setQueue] = useState(() => store.get('rider-queue', []));
  const [online, setOnline] = useState(navigator.onLine);
  const [open, setOpen] = useState(null);
  const [tick, setTick] = useState(Date.now());
  const offset = useRef(store.get('rider-offset', 0));
  const pos = useRef(null); // last GPS fix, kept warm so a tap never waits for the GPS
  useEffect(() => {
    if (!navigator.geolocation) return;
    const w = navigator.geolocation.watchPosition((p) => { pos.current = { lat: p.coords.latitude, lng: p.coords.longitude }; }, () => {}, { enableHighAccuracy: true, maximumAge: 30000 });
    return () => navigator.geolocation.clearWatch(w);
  }, []);
  const flushing = useRef(false);

  const saveQueue = (q) => { store.set('rider-queue', q); setQueue(q); };

  const fetchRoute = useCallback(async () => {
    try {
      const r = await api('/rider/route');
      offset.current = r.now - Date.now();
      store.set('rider-offset', offset.current);
      store.set('rider-route', r);
      setRoute(r);
    } catch (e) {
      if (e.status) toast(e.message, 'error');
    }
  }, [toast]);

  const flush = useCallback(async () => {
    const q = store.get('rider-queue', []);
    if (!q.length || flushing.current || !navigator.onLine) return;
    flushing.current = true;
    try {
      const { results } = await api('/rider/sync', { method: 'POST', body: { actions: q } });
      const done = new Set(results.map((r) => r.id));
      for (const r of results) if (!r.ok && !r.duplicate) toast(r.error, 'error');
      // keep anything queued while the request was in flight
      saveQueue(store.get('rider-queue', []).filter((a) => !done.has(a.id)));
      await fetchRoute();
    } catch {
      /* still offline or server unreachable: keep the queue, try again later */
    } finally {
      flushing.current = false;
    }
  }, [fetchRoute, toast]);

  useEffect(() => {
    fetchRoute().then(flush);
    const on = () => { setOnline(true); flush(); };
    const off = () => setOnline(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    const i = setInterval(() => { setTick(Date.now()); flush(); }, 15000);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); clearInterval(i); };
  }, [fetchRoute, flush]);

  useEffect(() => {
    if (day === 'tomorrow') api('/rider/route?day=tomorrow').then(setPreview).catch((e) => toast(e.message, 'error'));
  }, [day, toast]);

  const act = (stop, status, extra = {}) => {
    const a = { id: uuid(), delivery_id: stop.id, status, at: Date.now() + offset.current, ...(pos.current || {}), ...extra };
    saveQueue([...store.get('rider-queue', []), a]);
    setOpen(null);
    if (!navigator.onLine) toast('Saved on this phone. It will sync when you have network');
    flush();
  };

  const signOut = () => {
    if (store.get('rider-queue', []).length && !confirm('Some stops have not synced yet. Signing out deletes them from this phone. Sign out anyway?')) return;
    ['rider-route', 'rider-queue', 'rider-offset'].forEach((k) => localStorage.removeItem(k));
    logout();
  };

  if (!route) return <div className="rider app-loading">{online ? 'Loading route' : 'No network and no saved route yet'}</div>;

  const serverNow = tick + offset.current;
  const lockedOut = route.date === new Date(serverNow + 330 * 60000).toISOString().slice(0, 10) && serverNow >= route.lockoutAt;
  // What the rider sees = server state with queued actions laid on top
  const pending = Object.fromEntries(queue.map((a) => [a.delivery_id, a]));
  const stops = route.stops.map((s) => (pending[s.id] ? { ...s, status: pending[s.id].status, reason: pending[s.id].reason, unsynced: true } : s));
  const done = stops.filter((s) => s.status !== 'pending').length;
  const minsLeft = Math.round((route.lockoutAt - serverNow) / 60000);
  const shown = day === 'today' ? stops : preview?.stops || [];
  const load = day === 'today' ? route.load : preview?.load || {};

  return (
    <div className="rider">
      <header className="rider-top">
        <div>
          <small>{route.rider.name} · {fmtDate(day === 'today' ? route.date : preview?.date || route.date)}</small>
          <h1>{day === 'today' ? `${done} of ${stops.length} stops done` : `${shown.length} stops planned`}</h1>
        </div>
        <button className="icon-btn" onClick={signOut} aria-label="Sign out"><X {...I} /></button>
      </header>

      <div className={`rider-status ${lockedOut ? 'over' : minsLeft < 30 ? 'soon' : ''}`}>
        <span>{lockedOut ? `Locked at ${fmtHM(route.lockout)}. Open stops closed as missed` : `Lockout ${fmtHM(route.lockout)} · ${minsLeft > 90 ? `${Math.floor(minsLeft / 60)} h ${minsLeft % 60} min` : `${minsLeft} min`} left`}</span>
        <span className={`net ${online ? '' : 'off'}`}>
          {online ? <RefreshCw size={14} strokeWidth={1.5} /> : <CloudOff size={14} strokeWidth={1.5} />}
          {queue.length ? `${queue.length} to sync` : online ? 'Synced' : 'Offline'}
        </span>
      </div>

      <div className="rider-tabs">
        <button className={day === 'today' ? 'on' : ''} onClick={() => setDay('today')}>Today</button>
        <button className={day === 'tomorrow' ? 'on' : ''} onClick={() => setDay('tomorrow')}>Tomorrow</button>
      </div>

      <section className="load">
        <h2>{day === 'today' ? 'Pick up from the hub' : `Tomorrow's load${preview && preview.stops[0]?.status === 'planned' ? `, final at ${fmtHM(preview.cutoff)}` : ''}`}</h2>
        <ul>
          {Object.entries(load).sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k}><span>{k}</span><span className="num">{n}</span></li>)}
        </ul>
      </section>

      <ol className="stops">
        {shown.map((s, i) => (
          <li key={s.id ?? s.user_id} className={`stop ${s.status}`}>
            <button className="stop-head" onClick={() => day === 'today' && setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
              <span className="stop-no num">{i + 1}</span>
              <div className="stop-body">
                <strong>{s.name}</strong>
                <span className="addr">{s.address}</span>
                <span className="stop-items">{s.items.map((it) => `${it.qty} × ${it.name} ${it.unit}`).join(' · ')}</span>
                {s.instructions && <span className="instr">{s.instructions}</span>}
              </div>
              <span className={`stop-state ${s.status}`}>
                {s.status === 'delivered' ? <><Check size={16} strokeWidth={2} />Done</> : s.status === 'not_delivered' ? 'Not delivered' : s.status === 'planned' ? '' : <ChevronDown size={18} strokeWidth={1.5} />}
                {s.unsynced && <small>Not synced</small>}
              </span>
            </button>
            {s.status === 'not_delivered' && s.reason && <p className="stop-reason">{s.reason}</p>}
            {day === 'today' && open === s.id && s.id != null && <StopActions stop={s} lockedOut={lockedOut} reasons={route.reasons} onAct={act} />}
          </li>
        ))}
      </ol>
      {day === 'today' && !stops.length && <p className="rider-empty">No stops on your route today</p>}
    </div>
  );
}

function StopActions({ stop, lockedOut, reasons, onAct }) {
  const [bottles, setBottles] = useState(stop.items.filter((i) => i.returnable).reduce((n, i) => n + i.qty, 0));
  const [photo, setPhoto] = useState(null);
  const [why, setWhy] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = (status, extra) => { setBusy(true); onAct(stop, status, { bottles, photo, ...extra }); };
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}`;
  return (
    <div className="stop-actions">
      <div className="stop-links">
        <a className="btn-dark" href={maps} target="_blank" rel="noreferrer"><Navigation {...I} />Navigate</a>
        <a className="btn-dark" href={`tel:+91${stop.phone}`}><Phone {...I} />Call</a>
      </div>
      <div className="stop-extra">
        <div className="field-row"><span>Empty bottles collected</span><Stepper value={bottles} onChange={setBottles} min={0} max={20} label="Bottles collected" /></div>
        <label className="photo-btn">
          <Camera {...I} />{photo ? 'Photo added' : 'Photo proof (optional)'}
          <input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => e.target.files[0] && setPhoto(await compressImage(e.target.files[0], 640))} />
        </label>
        <small className="gps"><MapPin size={14} strokeWidth={1.5} />Time and GPS are saved with every tap</small>
      </div>
      {stop.status === 'delivered' ? <p className="stop-reason">Delivered and charged. Call the office to undo</p> : (
        <div className="big-actions">
          <button className="btn-nd" disabled={busy} onClick={() => setWhy(true)}>Not delivered</button>
          <button className="btn-done" disabled={busy || lockedOut} onClick={() => go('delivered')}>
            <Check size={22} strokeWidth={2} />{lockedOut ? 'Locked' : 'Delivered'}
          </button>
        </div>
      )}
      {why && (
        <Sheet title="Why not delivered" onClose={() => setWhy(false)}>
          <div className="reason-list">
            {reasons.map((r) => <button key={r} className="btn btn-lg full" onClick={() => { setWhy(false); go('not_delivered', { reason: r }); }}>{r[0].toUpperCase() + r.slice(1)}</button>)}
          </div>
          <p className="muted small">The customer isn't charged and gets a message straight away.</p>
        </Sheet>
      )}
    </div>
  );
}

