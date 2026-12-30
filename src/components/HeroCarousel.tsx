import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Pause, Play, ZoomIn } from 'lucide-react';
import HeroArtwork from './HeroArtwork';
import HeroAtmosphere from './HeroAtmosphere';
import { sceneFor, sceneStyle, titleArt } from './heroScenes';
import { getAssetUrl } from '../assetUrl';
import { artworkSource, isLayered, sheetFor } from './heroAssets';
import ArtworkFocus from './ArtworkFocus';
import { selectArtwork, type Selection } from './focusGeometry';
import './hero-carousel.css';
import './koi.css';
import './meadow.css';

export interface HeroSlide {
  image: string;
  alt?: string;
  alt_en?: string;
  project_id?: string;
  category?: string;
  description?: string;
  description_en?: string;
}

interface Props {
  obscured: boolean;
  slides: HeroSlide[];
  language: 'cn' | 'en';
  onOpen: (id: string) => void;
  onBrowse: () => void;
  browseLabel: string;
}

const number = (value: number) => String(value).padStart(2, '0');
const motionQuery = '(prefers-reduced-motion: reduce)';
// Include phones in landscape, where the layout can be wider than 767px.
const phoneQuery = '(max-width: 767px), (pointer: coarse) and (max-height: 540px)';
const slideIntervalMs = 2800;

// Keep the full collection in the native picker and show a small sliding window.
function SlideDots({ active, count }: { active: number; count: number }) {
  const length = Math.min(5, count);
  const start = Math.max(0, Math.min(active - 2, count - length));
  return (
    <span className="hero-dots" aria-hidden="true">
      {Array.from({ length }, (_, i) => {
        const index = start + i;
        const edge = (i === 0 && start > 0) || (i === length - 1 && index < count - 1);
        return <i key={index} className={index === active ? 'is-current' : edge ? 'is-edge' : undefined}/>;
      })}
    </span>
  );
}

export default function HeroCarousel({ slides, language, onOpen, onBrowse, browseLabel, obscured }: Props) {
  const [position, setPosition] = useState(0);
  const [paused, setPaused] = useState(() => matchMedia(motionQuery).matches);
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [hovered, setHovered] = useState(false);
  const [touching, setTouching] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [directOpen, setDirectOpen] = useState(() => matchMedia(phoneQuery).matches);
  const [ready, setReady] = useState(!document.querySelector('#splash-screen:not(.hidden)'));
  const [loadedSheet, setLoadedSheet] = useState('');
  const [selection, setSelection] = useState<Selection | null>(null);
  const [departing, setDeparting] = useState<number | null>(null);
  const [backward, setBackward] = useState(false);
  const region = useRef<HTMLElement>(null);
  const nextImage = useRef<HTMLImageElement>(null);
  const start = useRef<{x: number; y: number} | null>(null);
  const dragged = useRef(false);
  const count = slides.length;
  const active = position % (count || 1);
  const current = slides[active];
  const sheet = current && sheetFor(current.image);
  const cycleMs = sheet?.cycleMs;
  // On a slow first visit the opening may finish before the static sheet.
  // Keep full-resolution WebP loops off the network until that sheet is ready.
  const hasLoops = sheet?.layers.some(layer => layer.carouselMotion);
  const motionReady = !hasLoops || loadedSheet === current.image;
  // Let the cast return to its starting pose before fading to the next slide.
  const dwellMs = cycleMs && (hasLoops ? cycleMs * 2 : cycleMs + 600);
  const cn = language === 'cn';
  // A pointer can hold the current slide without silencing the artwork.
  const playing = ready && visible && !hidden && !paused && !selection && !obscured;
  const running = count > 1 && playing && !hovered && !touching && !choosing;
  const move = useCallback((delta: number) => {
    if (selection || count < 2 || !delta) return;
    setBackward(delta < 0);
    setDeparting(matchMedia(motionQuery).matches ? null : active);
    setPosition((active + count + delta) % count);
  }, [active, count, selection]);

  useEffect(() => {
    const phone = matchMedia(phoneQuery);
    const updateTarget = () => {
      setDirectOpen(phone.matches);
      if (phone.matches) setSelection(null);
    };
    phone.addEventListener('change', updateTarget);
    return () => phone.removeEventListener('change', updateTarget);
  }, []);

  useEffect(() => {
    const query = matchMedia(motionQuery);
    const motion = () => {
      setPaused(query.matches);
      if (query.matches) setDeparting(null);
    };
    const visibility = () => setHidden(document.hidden);
    query.addEventListener('change', motion);
    document.addEventListener('visibilitychange', visibility);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (region.current) observer.observe(region.current);
    // Bring the artwork in during the splash fade, so it never disappears
    // and restarts its entrance after the opening screen has gone.
    const cover = document.getElementById('splash-screen');
    const splash = new MutationObserver(() => {
      if (cover?.classList.contains('hidden')) setReady(true);
    });
    if (cover && !cover.classList.contains('hidden')) {
      splash.observe(cover, { attributes: true, attributeFilter: ['class'] });
    } else {
      queueMicrotask(() => setReady(true));
    }
    return () => {
      observer.disconnect();
      splash.disconnect();
      query.removeEventListener('change', motion);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    // Reuse the adjacent preload. On slow connections keep the current frame
    // visible until the next one can paint. Manual navigation stays immediate.
    let cancelled = false;
    const advance = async () => {
      await nextImage.current?.decode?.().catch(() => {});
      if (!cancelled) move(1);
    };
    // Allow one complete cycle after loading. Slow or failed downloads
    // must never stall the carousel or delay a manual swipe.
    let timer: number;
    if (dwellMs && motionReady) {
      const animations = region.current?.querySelectorAll<HTMLImageElement>('.is-active .figure-loop') ?? [];
      const loaded = Promise.allSettled(Array.from(animations, img => img.decode?.()));
      const timeout = new Promise(resolve => { timer = window.setTimeout(resolve, 2500); });
      Promise.race([loaded, timeout]).then(() => {
        if (cancelled) return;
        clearTimeout(timer);
        timer = window.setTimeout(advance, dwellMs);
      });
    } else {
      // A failed sheet still gets a bounded dwell on its fallback poster.
      timer = window.setTimeout(advance, dwellMs || slideIntervalMs);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [running, move, dwellMs, motionReady]);

  const title = current?.alt || 'KOOG DESIGN';
  const compact = title.length > (cn ? 5 : 16);
  const name = current?.project_id;
  const toyTitle = cn && (name === 'warm-snow' && title === '暖雪镇' ? '/works/editions-26/warm-snow-type.webp'
    : name === 'yunmiemie' && title === '云咩咩' ? '/works/yun-26/yunmiemie-type.webp' : null);
  const lettering = cn && Object.hasOwn(titleArt, title) ? titleArt[title] : null;
  const graphic = current && (isLayered(current.image) || current.image.includes('/hero-'));
  const scene = sceneFor(name, current?.image);
  const previous = departing !== null && slides[departing];
  const zoom = cn ? '放大查看' : 'Enlarge artwork';
  const view = cn ? '查看项目' : 'View project';
  const choose = cn ? '选择轮播项目' : 'Choose a project';
  const artwork = current && <HeroArtwork image={current.image} alt={title} playMotion={playing && motionReady}
    onSheetReady={hasLoops ? setLoadedSheet : undefined} />;
  return (
    <section ref={region} className="hero-carousel" data-work={name} data-scene={scene} style={sceneStyle(scene)} data-backward={backward} data-cutout={graphic} data-ready={ready} data-playing={playing}
      aria-roledescription={cn ? '轮播' : 'carousel'} aria-label={cn ? '精选作品轮播' : 'Selected projects'}
      onKeyDown={event => {
        if (selection) return;
        if (event.target instanceof HTMLSelectElement) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
      onFocusCapture={event => {
        if (!selection && event.target.matches(':focus-visible:not([data-pointer])')) setPaused(true);
      }}
      onTouchStart={event => {
        if (selection) return;
        setTouching(true);
        dragged.current = event.touches.length !== 1;
        const touch = event.touches[0];
        start.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
      }}
      onTouchCancel={() => { setTouching(false); start.current = null; }}
      onTouchEnd={event => {
        setTouching(false);
        if (!start.current || selection) return;
        const dx = start.current.x - event.changedTouches[0].clientX;
        const dy = start.current.y - event.changedTouches[0].clientY;
        start.current = null;
        dragged.current = Math.max(Math.abs(dx), Math.abs(dy)) > 12;
        if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.45)) move(dx > 0 ? 1 : -1);
      }}>
      {current && <>
        <div className="hero-copy" aria-live={running ? 'off' : 'polite'}>
          <div className="hero-text" key={active}>
            {current.category && <p className="hero-category">{current.category}</p>}
            <h1 className={toyTitle ? 'snow-title' : compact ? 'is-long' : ''}>
              {title}
              {lettering && (
                <span aria-hidden="true" className="hero-lettering">
                  <img alt="" fetchPriority="high" src={getAssetUrl('/works/hero-26/title-' + lettering + '.svg')}
                    onLoad={event => event.currentTarget.classList.add('is-ready')} />
                </span>
              )}
              {toyTitle && (
                <img alt="" fetchPriority="high" src={getAssetUrl(toyTitle)}
                  onLoad={event => event.currentTarget.classList.add('is-ready')} />
              )}
            </h1>
            {cn && current.alt_en && <p lang="en" className="hero-en">{current.alt_en}</p>}
            <p className="hero-description">{current.description}</p>
          </div>
          {!directOpen && <div className="hero-actions">
            {name && <button type="button" className="hero-link" onClick={() => onOpen(name)}>{view}<ArrowUpRight size={17}/></button>}
            <button type="button" onClick={onBrowse}>{browseLabel}<ArrowRight size={16}/></button>
          </div>}
        </div>
        <div className={'hero-art' + (graphic ? ' is-cutout' : '')}
          onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }}
          onPointerLeave={() => setHovered(false)}>
          {previous && (
            <div key={'exit-' + previous.image} aria-hidden="true" inert
              className={'hero-departing' + (isLayered(previous.image) || previous.image.includes('/hero-') ? ' is-cutout' : '')}
              onAnimationEnd={e => { if (e.target === e.currentTarget) setDeparting(null); }}>
              <HeroArtwork image={previous.image} alt="" />
            </div>
          )}
          <HeroAtmosphere key={scene} scene={scene} />
          {directOpen ? (
            <span key={current.image} className="hero-carousel-card is-active" aria-hidden="true">{artwork}</span>
          ) : (
            <button key={current.image} type="button" className="hero-carousel-card is-active"
              aria-label={zoom + ' · ' + title} aria-haspopup="dialog" disabled={!name}
              onClick={e => setSelection(selectArtwork(e.currentTarget, e.target as HTMLElement, current.image, e.detail ? e : undefined))}>
              {artwork}
              <span className="hero-magnify" aria-hidden="true"><ZoomIn size={18}/><span>{zoom}</span></span>
            </button>
          )}
          {ready && motionReady && visible && !hidden && slides.map((slide, i) => i !== active &&
            (i === (active + 1) % count || i === (active + count - 1) % count) &&
            <img key={slide.image} ref={i === (active + 1) % count ? nextImage : null}
              hidden alt="" fetchPriority={playing && i === (active + 1) % count ? 'high' : 'low'} src={artworkSource(slide.image)} />
          )}
        </div>
        {/* One native target covers both image and title, below the independent controls. */}
        {directOpen && name && <button type="button" className="hero-project-target"
          aria-label={view + ' · ' + title}
          onPointerDown={() => { dragged.current = false; }}
          onClick={event => { if (!event.detail || !dragged.current) onOpen(name); }} />}
        {count > 1 && <div className="hero-controls" inert={!!selection}>
          <button type="button" className="hero-play" onClick={() => setPaused(value => !value)}
            aria-label={paused ? (cn ? '播放轮播' : 'Play slideshow') : (cn ? '暂停轮播' : 'Pause slideshow')}>
            {paused ? <Play size={13} fill="currentColor"/> : <Pause size={13} fill="currentColor"/>}
          </button>
          <label className="hero-picker" title={choose}>
            <SlideDots active={active} count={count}/>
            <select aria-label={choose} value={active}
              onPointerDown={e => { e.currentTarget.dataset.pointer = ''; setChoosing(true); }}
              onClick={() => setChoosing(false)}
              onKeyDown={e => { delete e.currentTarget.dataset.pointer; }}
              onBlur={e => { delete e.currentTarget.dataset.pointer; setChoosing(false); }}
              onChange={e => { setChoosing(false); move(Number(e.target.value) - active); }}>
              {slides.map((s,i) => <option value={i} key={s.image}>{number(i+1)} · {s.alt}</option>)}
            </select>
          </label>
        </div>}
        {selection && name && <ArtworkFocus selection={selection} title={title} cn={cn}
          onDismiss={() => setSelection(null)} onOpen={() => onOpen(name)} />}
      </>}
    </section>
  );
}
