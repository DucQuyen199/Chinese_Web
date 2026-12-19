import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/styles.css';
import './styles/admin.css';
import './styles/hub.css';
import './styles/explore.css';
import './styles/dark.css';
import './styles/sidebar.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Installable app: the service worker only adds an offline page, every request still goes to the network.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
