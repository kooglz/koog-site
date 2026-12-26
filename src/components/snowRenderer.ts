import { snowBanks, winterScene, type Edge } from './winterScene';

export function mountSnow(layer: HTMLCanvasElement) {
  const sky = layer.parentElement!;
  const ctx = layer.getContext('2d');
  if (!ctx || !window.IntersectionObserver || !window.Path2D) return;

  const root = document.documentElement;
  const nav = sky.querySelector('.site-nav');
  const targets = sky.querySelectorAll('.site-nav, .hero-carousel, .portfolio-grid .project-card-art');
  const edges = new Map<Element, Edge>();
  const visible = new Set<Element>();
  const active: Edge[] = [];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
    },
    { rootMargin: '24px' }
  );

  targets.forEach((target, index) => {
    const kind = target.matches('.site-nav') ? 'bar' : target.matches('.hero-carousel') ? 'hero' : 'card';
    edges.set(target, { kind, index, rect: { top: 0, left: 0, width: 0, height: 0 }, banks: [] });
    observer.observe(target);
  });

  let scene: ReturnType<typeof winterScene>;
  let frameId = 0,
    last = 0;
  let small: boolean | undefined;
  const resize = () => {
    const width = layer.clientWidth,
      height = layer.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3600000 / (width * height)));
    layer.width = Math.round(width * ratio);
    layer.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    scene = winterScene(width, height);
    // Mobile browser chrome changes the viewport height repeatedly during a scroll.
    const nextSmall = width < 768;
    if (small === nextSmall) return;
    small = nextSmall;
    for (const edge of edges.values()) edge.banks = snowBanks(edge.kind, edge.index, small);
  };
  const draw = (now: number) => {
    frameId = requestAnimationFrame(draw);
    if (now - last < 31 || document.querySelector('dialog[open]')) return;
    const dt = Math.min((now - last) / 1000, 0.065);
    last = now;
    active.length = 0;
    for (const target of visible) {
      const edge = edges.get(target)!;
      edge.rect = target.getBoundingClientRect();
      active.push(edge);
    }
    scene.frame(ctx, active, root.dataset.theme === 'dark', dt);
    if (active.length && !sky.hasAttribute('data-snow-ready')) sky.setAttribute('data-snow-ready', '');
    const menu = nav?.querySelector('.theme-options, .nav-drawer');
    if (menu) {
      const { left, top, width, height } = menu.getBoundingClientRect();
      ctx.clearRect(left, top, width, height);
    }
  };
  const contrast = matchMedia('(forced-colors: active)');
  const sync = () => {
    cancelAnimationFrame(frameId);
    if (!contrast.matches && !document.hidden) frameId = requestAnimationFrame(draw);
  };
  const brush = (event: PointerEvent) => scene.brush(active, event.clientX, event.clientY);
  resize();
  sync();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', brush, { passive: true });
  window.addEventListener('pointerdown', brush, { passive: true });
  document.addEventListener('visibilitychange', sync);
  contrast.addEventListener('change', sync);
  return () => {
    cancelAnimationFrame(frameId);
    sky.removeAttribute('data-snow-ready');
    observer.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', brush);
    window.removeEventListener('pointerdown', brush);
    document.removeEventListener('visibilitychange', sync);
    contrast.removeEventListener('change', sync);
  };
}
