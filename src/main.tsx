import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

if ('serviceWorker' in navigator) {
  const workers = navigator.serviceWorker;
  const standalone = window.matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone;
  // A short standalone visit should be enough to save the next opening.
  registerSW({
    immediate: standalone || !!workers.controller,
    // Override the plugin's default reload. The next navigation picks up
    // the new shell without replaying the opening or losing the current page.
    onNeedReload: () => {},
  });

  // Use the active registration even when the launch was offline.
  void workers.ready.then(registration => {
    // Only start warming the gallery after the opening. An interrupted pass
    // can resume when the app is brought back online.
    const warm = () => {
      if (!document.hidden && navigator.onLine) registration.active?.postMessage({ type: 'KOOG_WARM_MEDIA' });
    };
    const splash = document.querySelector('#splash-screen:not(.hidden)');
    if (splash) splash.addEventListener('koog:reveal', warm, { once: true });
    else warm();
    window.addEventListener('online', warm);
    document.addEventListener('visibilitychange', warm);
    let checking = false;
    let timer: number;
    const check = async () => {
      if (document.hidden || !navigator.onLine) return;
      if (checking || registration.installing || registration.waiting) return;
      checking = true;
      try {
        await registration.update();
      } catch {
        // Keep the current worker and retry on the next wake or connectivity change.
      } finally {
        checking = false;
      }
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(check, 150);
    };
    window.addEventListener('online', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', schedule);
    if (standalone) {
      window.setInterval(check, 60_000);
    }
    schedule();
  });
}


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
