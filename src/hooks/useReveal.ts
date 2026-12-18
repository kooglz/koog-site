import { useEffect } from 'react';

export function useReveal(page: string, count: number) {
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (!('IntersectionObserver' in window) || reduced.matches) return;

    // The studio and contact sections also participate, outside the mounted grid or gallery.
    const elements = document.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-copy] :is(p, h3, dl)');
    const observer = new IntersectionObserver(entries => {
      let slot = 0;
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        const depth = (entry.rootBounds?.bottom ?? innerHeight) - entry.boundingClientRect.top;
        // Pending only arms the animation. Nothing is hidden while waiting for the observer.
        if (!entry.isIntersecting && depth <= 0) {
          element.classList.add('reveal-pending');
          continue;
        }
        observer.unobserve(element);
        const armed = element.classList.contains('reveal-pending');
        element.classList.remove('reveal-pending');
        // Leave the first screen, fast jumps and history restoration immediately readable.
        if (!armed || !entry.isIntersecting || depth > 88 || reduced.matches) continue;
        // A row crosses the edge in DOM order, regardless of the current column count.
        const order = Number(element.dataset.revealIndex ?? slot);
        slot++;
        element.style.setProperty('--reveal-delay', `${Math.min(order, 3) * 40}ms`);
        element.classList.add('reveal-enter');
      }
    });
    elements.forEach(element => observer.observe(element));
    const stop = () => {
      observer.disconnect();
      elements.forEach(element => {
        element.classList.remove('reveal-pending', 'reveal-enter');
        element.style.removeProperty('--reveal-delay');
      });
    };
    reduced.addEventListener('change', stop, { once: true });
    return () => {
      reduced.removeEventListener('change', stop);
      stop();
    };
  }, [page, count]);
}
