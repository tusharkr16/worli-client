import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, session } from './api.js';
import { ToastProvider } from './ui.jsx';
import Landing from './landing.jsx';
import Consumer from './consumer.jsx';
import Rider from './rider.jsx';
import Admin from './admin.jsx';
import './styles.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');

function App() {
  const [s, setS] = useState(session.get());
  const logout = () => { api('/auth/logout', { method: 'POST' }).catch(() => {}); session.set(null); setS(null); };
  if (!s) return <Landing onSignedIn={setS} />;
  if (s.user.role === 'rider') return <Rider logout={logout} />;
  if (s.user.role === 'admin') return <Admin logout={logout} />;
  return <Consumer logout={logout} />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider><App /></ToastProvider>
  </StrictMode>,
);
