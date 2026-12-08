export const session = {
  get: () => JSON.parse(localStorage.getItem('session') || 'null'),
  set: (s) => (s ? localStorage.setItem('session', JSON.stringify(s)) : localStorage.removeItem('session')),
};

export class ApiError extends Error {
  constructor(message, status, body) { super(message); this.status = status; this.body = body; }
}

// The backend can live on another host (worli-backend); set VITE_API_URL at build time.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api';

export async function api(path, { method = 'GET', body, raw } = {}) {
  const s = session.get();
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(s ? { authorization: 'Bearer ' + s.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) return res;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && s) { session.set(null); location.reload(); }
  if (!res.ok) throw new ApiError(data.error || 'Something went wrong', res.status, data);
  return data;
}

export const rupees = (paise, { decimals = false } = {}) =>
  '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals ? 2 : 0 });

// Business dates are plain YYYY-MM-DD strings in IST; format them without letting the device time zone shift them.
export const fmtDate = (d, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });
export const fmtTime = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
export const fmtDateTime = (ms) => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
export const fmtHM = (hm) => {
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export const freqLabel = (s) =>
  s.frequency === 'daily' ? 'Every day' : s.frequency === 'alternate' ? 'Alternate days'
    : s.weekdays.split(',').map((d) => 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[d]).join(', ');

// Shrink a camera photo to a small JPEG data URL (fits in the offline queue and the API limit).
export function compressImage(file, max = 720) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
