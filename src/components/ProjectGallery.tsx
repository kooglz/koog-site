import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Maximize2, Play, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useReveal } from '../hooks/useReveal';
import CharacterShowcase from './CharacterShowcase';
import type { HeroSlide } from './HeroCarousel';
import './project-detail.css';

interface Props {
  slides: HeroSlide[];
  language: 'cn' | 'en';
  title: string;
  category: string;
  film?: { src: string; poster: string; aspect?: '3:4' | '9:16'; duration?: string };
  images: { url: string; alt?: string; caption?: string; width?: number; height?: number }[];
  children: ReactNode;
}

type Point = { x: number; y: number };
type Drag = Point & { id: number; origin: Point };

// Ignore the empty margins around a contained image when measuring the tap and pan limits.
function fitted(area: HTMLElement, image: HTMLImageElement) {
  const rect = area.getBoundingClientRect();
  const scale = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
  return {
    x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
    width: image.naturalWidth * scale, height: image.naturalHeight * scale,
  };
}

function travel(dialog: HTMLDialogElement, source: HTMLImageElement | null, closing = false) {
  if (dialog.dataset.travel === 'out') return;
  const image = dialog.querySelector('img');
  if (!image || !dialog.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (closing) dialog.close();
    return;
  }

  // After paging, the thumbnail may be far off screen. Avoid flying across the page.
  const options = { duration: closing ? 300 : 380, easing: 'cubic-bezier(.22,.72,.2,1)' };
  const thumb = source?.getBoundingClientRect();
  let origin = 'scale(.94)';
  if (source?.naturalWidth && source.src === image.src && image.parentElement && thumb?.width && thumb.bottom > 0 && thumb.top < innerHeight) {
    const frame = fitted(image.parentElement, source);
    const x = thumb.left + thumb.width / 2 - frame.x;
    const y = thumb.top + thumb.height / 2 - frame.y;
    origin = `translate(${x}px, ${y}px) scale(${thumb.width / frame.width})`;
    source.parentElement?.animate({ opacity: [0, 0] }, options);
  } else {
    image.animate({ opacity: closing ? [1, 0] : [0, 1] }, options);
  }
  const phase = closing ? 'out' : 'in';
  dialog.dataset.travel = phase;
  const from = closing ? getComputedStyle(image).transform : origin;
  image.animate({ transform: [from, closing ? origin : 'none'] }, options);
  // Fade the surrounding UI separately so the moving artwork never shows a second copy.
  dialog.querySelectorAll('header, footer').forEach(control => {
    control.animate({ opacity: closing ? [1, 0, 0] : [0, 0, 1] }, options);
  });
  const paper = getComputedStyle(dialog).backgroundColor;
  const fade = dialog.animate({
    backgroundColor: closing ? [paper, paper, 'transparent'] : ['transparent', paper, paper],
  }, options);
  fade.onfinish = () => {
    if (dialog.dataset.travel !== phase) return;
    delete dialog.dataset.travel;
    if (closing) dialog.close();
  };
}

export default function ProjectGallery({ slides, language, title, category, images, film, children }: Props) {
  const cn = language === 'cn';
  const [playFilm, setPlayFilm] = useState(false);
  const playLabel = cn ? (film?.duration ? '播放宣传片' : '播放短片') : 'Play film';
  const player = useRef<HTMLVideoElement>(null);
  const story = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLImageElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const moved = useRef(false);
  const offset = useRef<Point>({ x: 0, y: 0 });
  const [active, setActive] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const current = active === null ? null : images[active];
  useReveal('detail', images.length);

  useLayoutEffect(() => {
    const dialog = viewer.current;
    if (active === null || !dialog || dialog.open) return;
    dialog.showModal();
    travel(dialog, source.current);
  }, [active]);

  const close = () => {
    if (viewer.current) travel(viewer.current, source.current, true);
  };

  const move = (delta: number) => {
    if (images.length < 2 || viewer.current?.dataset.travel === 'out') return;
    drag.current = null;
    setZoomed(false);
    setActive(index => index === null ? null : (index + delta + images.length) % images.length);
  };

  // Pan on the compositor. A drag must not rerender the full gallery on every pointer event.
  const pan = (position: Point, tap = false) => {
    const area = stage.current;
    const image = area?.querySelector('img');
    if (!area || !image?.naturalWidth) return;
    const fit = fitted(area, image);
    const scale = Math.max(2.5, Math.min(5, 1.35 * area.clientWidth / fit.width));
    const limit = (value: number, extra: number) => Math.sign(value) * Math.min(Math.abs(value), Math.max(0, extra / 2));
    const x = limit(tap ? (fit.x - position.x) * scale : position.x, fit.width * scale - area.clientWidth);
    const y = limit(tap ? (fit.y - position.y) * scale : position.y, fit.height * scale - area.clientHeight);
    offset.current = { x, y };
    image.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  };

  const toggleZoom = (point?: Point) => {
    const image = stage.current?.querySelector('img');
    if (!image?.naturalWidth || viewer.current?.dataset.travel === 'out') return;
    if (zoomed) image.style.removeProperty('transform');
    else pan(point || { x: 0, y: 0 }, !!point);
    setZoomed(!zoomed);
  };

  useEffect(() => {
    if (!zoomed || !stage.current || !window.ResizeObserver) return;
    const observer = new ResizeObserver(() => pan(offset.current));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [zoomed]);

  // Long descriptions scroll into view before the column sticks beside the artwork.
  useEffect(() => {
    const column = story.current;
    if (!column || !window.ResizeObserver) return;
    const observer = new ResizeObserver(([entry]) => {
      column.style.setProperty('--story-height', `${entry.contentRect.height}px`);
    });
    observer.observe(column);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="project-layout">
      <div ref={story} className="project-story">
        <header className="project-heading">
          <p>{category}</p>
          <h1>{title.replaceAll(' · ', '\u00a0· ')}</h1>
        </header>
        <div className="project-copy" data-reveal-copy>{children}</div>
      </div>
      <div className="project-images">
        {film && (
          <div className="project-film" data-aspect={film.aspect}>
            {playFilm ? (
              <video ref={player} controls playsInline autoPlay preload="none" src={film.src}
                aria-label={title} poster={film.poster} />
            ) : (
              <button type="button" onClick={() => setPlayFilm(true)} aria-label={[playLabel, film.duration].filter(Boolean).join(' ')}>
                <img src={film.poster} width="900" height="1200" alt="" />
                <span>
                  <Play size={17} fill="currentColor"/>{film.aspect !== '3:4' && playLabel}
                  {film.duration && <small>{film.duration}</small>}
                </span>
              </button>
            )}
          </div>
        )}
        {images.map((image, index) => (
          <Fragment key={image.url + index}>
            <button
              type="button"
              className="project-image"
              aria-haspopup="dialog"
              aria-label={`${cn ? '放大查看' : 'Enlarge'} ${index + 1} / ${images.length} · ${image.alt || title}`}
              onClick={event => {
                player.current?.pause();
                event.currentTarget.focus({ preventScroll: true });
                source.current = event.currentTarget.querySelector('img');
                setActive(index);
              }}
            >
              <img className="reveal-item" data-reveal src={image.url} alt={image.alt || title} width={image.width} height={image.height}
                loading={index ? 'lazy' : 'eager'} decoding="async" />
              {image.caption && <small>{image.caption}</small>}
              <span><Maximize2 size={16} aria-hidden="true" /></span>
            </button>
            {index === 0 && slides.length > 0 && <CharacterShowcase slides={slides} cn={cn} obscured={active !== null} />}
          </Fragment>
        ))}
      </div>
      <dialog
        className="project-viewer"
        aria-label={title}
        ref={viewer}
        onCancel={event => { event.preventDefault(); close(); }}
        onClose={() => { drag.current = null; setActive(null); setZoomed(false); }}
        onKeyDown={event => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          if (['+', '=', '-', '0'].includes(event.key)) {
            event.preventDefault();
            if (!event.repeat && zoomed !== ['+', '='].includes(event.key)) toggleZoom();
            return;
          }
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          move(event.key === 'ArrowRight' ? 1 : -1);
        }}
      >
        <header>
          <div>
            <strong>{title}</strong>
            {current?.caption && <small>{current.caption}</small>}
          </div>
          <button type="button" aria-label={cn ? '关闭大图' : 'Close viewer'} onClick={close}>
            <X size={20} />
          </button>
        </header>
        {current && (
          <div ref={stage} className="project-viewer-stage">
            <button
              type="button"
              className={zoomed ? 'is-zoomed' : ''}
              aria-label={zoomed ? (cn ? '适应屏幕' : 'Fit to screen') : (cn ? '放大细节' : 'Zoom in')}
              onPointerDown={event => {
                if (!event.isPrimary) { drag.current = null; moved.current = true; return; }
                if (event.button !== 0) return;
                moved.current = false;
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: offset.current };
              }}
              onPointerMove={event => {
                const start = drag.current;
                if (!start || start.id !== event.pointerId) return;
                const dx = event.clientX - start.x;
                const dy = event.clientY - start.y;
                if (!moved.current && Math.hypot(dx, dy) < 7) return;
                moved.current = true;
                if (!zoomed) return;
                event.currentTarget.dataset.dragging = 'true';
                pan({ x: start.origin.x + dx, y: start.origin.y + dy });
              }}
              onPointerUp={event => {
                const start = drag.current;
                if (!start || start.id !== event.pointerId) return;
                drag.current = null;
                const dx = event.clientX - start.x;
                const dy = event.clientY - start.y;
                if (Math.hypot(dx, dy) >= 7) moved.current = true;
                if (!zoomed && Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1);
              }}
              onLostPointerCapture={event => {
                drag.current = null;
                delete event.currentTarget.dataset.dragging;
              }}
              onClick={event => {
                if (event.detail && moved.current) return;
                toggleZoom(event.detail ? { x: event.clientX, y: event.clientY } : undefined);
              }}
            >
              <img key={active} src={current.url} alt={current.alt || title} draggable={false} />
            </button>
          </div>
        )}
        <footer>
          {images.length > 1 && (
            <button type="button" onClick={() => move(-1)} aria-label={cn ? '上一张' : 'Previous image'}>
              <ArrowLeft size={19} />
            </button>
          )}
          <span aria-live="polite" aria-atomic="true">
            {active !== null && `${active + 1} / ${images.length}`}
            <span className="sr-only">{current?.alt}</span>
          </span>
          {images.length > 1 && (
            <button type="button" onClick={() => move(1)} aria-label={cn ? '下一张' : 'Next image'}>
              <ArrowRight size={19} />
            </button>
          )}
          <button type="button" onClick={() => toggleZoom()}
            aria-label={zoomed ? (cn ? '缩小' : 'Zoom out') : (cn ? '放大' : 'Zoom in')}>
            {zoomed ? <ZoomOut size={19} /> : <ZoomIn size={19} />}
          </button>
        </footer>
      </dialog>
    </div>
  );
}
