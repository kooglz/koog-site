import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import type { Selection } from './focusGeometry';
import './artwork-focus.css';

interface Props {
  selection: Selection;
  cn: boolean;
  title: string;
  onDismiss: () => void;
  onOpen: () => void;
}
const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
const noCrop = [0, 0, 100, 100];

export default function ArtworkFocus({selection, cn, title, onDismiss, onOpen}: Props) {
  const {items} = selection;
  const [active, setActive] = useState(selection.index);
  const [zoom, setZoom] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const art = useRef<HTMLButtonElement>(null);
  const start = useRef<{x: number; y: number} | null>(null);
  const closing = useRef(false);
  const item = items[active];
  const label = item.label?.[cn ? 0 : 1] || title;
  const [x,y,w,h] = item.crop || noCrop;

  function origin() {
    const a = item.bounds(), b = art.current!.getBoundingClientRect();
    const dx = a.left + a.width/2 - b.left - b.width/2;
    const dy = a.top + a.height/2 - b.top - b.height/2;
    const scale = Math.min(a.width/b.width, a.height/b.height);
    return 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (item.rotation || 0) + 'deg) scale(' + scale + ')';
  }

  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    if (motion()) {
      art.current!.animate([
        { transform: origin(), opacity: .7 },
        { transform: 'none', opacity: 1 }
      ], {duration: 490, easing: 'cubic-bezier(.2,.82,.18,1)'});
    }
    return () => dialog.close();
    // The shared image makes this trip once per open, not on arrow presses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (!art.current || !motion()) return onDismiss();
    modal.current!.classList.add('is-returning');
    const animation = art.current.animate([
      {transform: getComputedStyle(art.current).transform},
      {transform: origin(), opacity: .4}
    ], { duration: 315, easing: 'cubic-bezier(.4,0,.25,1)', fill: 'forwards' });
    void animation.finished.then(onDismiss, onDismiss);
  };

  const step = (dir: number) => {
    if (items.length < 2 || closing.current) return;
    setZoom(false);
    setActive(i => (i + dir + items.length) % items.length);
    if (motion()) art.current?.animate([
      {opacity: .3, transform: 'translateX(' + 44*dir + 'px) scale(.96)'},
      {opacity: 1, transform: 'none'}
    ], { duration: 320, easing: 'cubic-bezier(.2,.75,.2,1)' });
  };

  return (
    <dialog className="art-focus" ref={modal} aria-label={title}
      onCancel={e => { e.preventDefault(); close(); }}
      onKeyDown={e => {
        e.stopPropagation();
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
      }}
      onTouchStart={e => {
        e.stopPropagation();
        const t = e.touches[0];
        start.current = e.touches.length === 1 && !zoom ? {x: t.clientX, y: t.clientY} : null;
      }}
      onTouchEnd={e => {
        e.stopPropagation();
        if (!start.current) return;
        const dx = e.changedTouches[0].clientX - start.current.x, dy = e.changedTouches[0].clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) > Math.max(44, Math.abs(dy)*1.4)) step(dx > 0 ? -1 : 1);
        if (dy > Math.max(88, Math.abs(dx)*1.6)) close();
      }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <header>
        <strong>{title}</strong>
        <button type="button" aria-label={cn ? '关闭放大图' : 'Close preview'} onClick={close}><X size={20}/></button>
      </header>
      <div className="focus-stage" onClick={e => { if (e.target === e.currentTarget) close(); }}>
        <button type="button" ref={art} className={'focus-object' + (item.transparent ? ' cutout' : '')}
          aria-label={zoom ? (cn ? '缩小' : 'Zoom out') : (cn ? '放大细节' : 'Zoom in')}
          style={{width: 'min(100cqw,' + 100*item.ratio + 'cqh)', aspectRatio: item.ratio}}
          onClick={e => {
            if (!zoom) {
              const r = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--point', e.detail ?
                ((e.clientX-r.left)*100/r.width)+'% '+((e.clientY-r.top)*100/r.height)+'%' : 'center');
            }
            setZoom(!zoom);
          }}>
          <span className={zoom ? 'is-large' : ''}>
            {item.underlayX !== undefined && <img alt="" src={item.src} draggable={false}
              style={{width: (10000/w)+'%', height: (10000/h)+'%', left: (-100*item.underlayX/w)+'%', top: (-100*y/h)+'%'}} />}
            <img key={item.src} alt={label} src={item.src} draggable={false}
              style={{width: (10000/w)+'%', height: (10000/h)+'%', left: (-100*x/w)+'%', top: (-100*y/h)+'%'}} />
            {item.upgrade && <img key={item.upgrade} className="focus-hd" alt="" src={item.upgrade} draggable={false}
              onLoad={e => e.currentTarget.classList.add('loaded')} />}
          </span>
        </button>
      </div>
      <footer>
        <div className="focus-pager">
          {items.length > 1 && <button type="button" onClick={() => step(-1)} aria-label={cn ? '上一个元素' : 'Previous element'}><ArrowLeft size={19}/></button>}
          <div aria-live="polite">
            <strong>{label}</strong>
            {items.length > 1 && <small>{active+1} / {items.length}</small>}
          </div>
          {items.length > 1 && <button type="button" onClick={() => step(1)} aria-label={cn ? '下一个元素' : 'Next element'}><ArrowRight size={19}/></button>}
        </div>
        <button type="button" className="focus-project" onClick={onOpen}>
          {cn ? '查看项目' : 'View project'} <ArrowUpRight size={17}/>
        </button>
      </footer>
    </dialog>
  );
}
