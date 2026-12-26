import { useEffect, useRef } from 'react';
import './snowfall.css';

// Static snow is present immediately. Keep canvas allocation, layout reads and
// the renderer download out of the opening animation and first-page load.
export default function Snowfall() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const layer = canvas.current!;
    const splash = document.getElementById('splash-screen');
    let cleanup: (() => void) | undefined;
    let disposed = false;
    const observer = new MutationObserver(start);
    function start() {
      if (document.readyState !== 'complete' || document.hidden ||
          (splash?.isConnected && !splash.classList.contains('hidden'))) return;
      stopWaiting();
      import('./snowRenderer').then(({ mountSnow }) => {
        if (!disposed) cleanup = mountSnow(layer);
      }).catch(() => {
        // A failed optional download must leave the gallery and static snow usable.
      });
    }
    function stopWaiting() {
      observer.disconnect();
      window.removeEventListener('load', start);
      document.removeEventListener('visibilitychange', start);
    }
    if (splash) observer.observe(splash, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('load', start);
    document.addEventListener('visibilitychange', start);
    start();
    return () => {
      disposed = true;
      stopWaiting();
      cleanup?.();
    };
  }, []);
  return <canvas ref={canvas} width="1" height="1" aria-hidden="true" className="koog-snow" />;
}
