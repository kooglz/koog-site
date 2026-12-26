import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, RefreshCw, X } from 'lucide-react';
import { getAssetUrl } from '../assetUrl';
import './spring-wishes.css';

export function WishButton({ cn, onOpen }: { cn: boolean; onOpen: () => void }) {
  const id = useId();
  const label = cn ? '新春福签' : 'New Year wishes';
  return (
    <button type="button" className="wish-trigger" aria-haspopup="dialog"
      aria-label={label} title={cn ? '拆开新春福签' : 'Open a New Year wish'}
      onClick={event => {
        // A dialog restores the focused control on close. Only keyboard and
        // assistive activations should return focus to the packet.
        if (event.detail > 0) event.currentTarget.blur();
        onOpen();
      }}>
      <span className="wish-icon" aria-hidden="true">
        <svg className="wish-packet" viewBox="0 0 36 44">
          <defs>
            <linearGradient id={id} x2=".65" y2="1">
              <stop stopColor="#ff7c3a"/><stop offset=".46" stopColor="#ff382a"/><stop offset="1" stopColor="#d60832"/>
            </linearGradient>
            <linearGradient id={id + '-gold'} x2=".4" y2="1">
              <stop stopColor="#fff9bf"/><stop offset=".52" stopColor="#ffdf60"/><stop offset="1" stopColor="#ffa71d"/>
            </linearGradient>
          </defs>
          <rect x="2" y="5" width="32" height="37" rx="5" fill="#b70628"/>
          <g className="wish-slip">
            <rect x="5" y="2" width="26" height="30" rx="3" fill={`url(#${id}-gold)`}/>
            <path d="M9 8H27M13 12H23" stroke="#f58c28" strokeWidth="1.8" strokeLinecap="round"/>
          </g>
          <path d="M2 10Q18 26 34 10V37Q34 42 29 42H7Q2 42 2 37Z" fill={`url(#${id})`}/>
          <path d="M2 10Q18 26 34 10" fill="none" stroke="#ffb33c" strokeWidth="1.4"/>
          <circle cx="18" cy="23" r="7.4" fill="#c61522"/>
          <circle cx="18" cy="22" r="7.4" fill={`url(#${id}-gold)`}/>
          <rect x="15.2" y="19.2" width="5.6" height="5.6" rx="1" fill="#e64216"/>
          <path d="M6 32V35Q6 38 9 38H13" fill="none" stroke="#ff8953" strokeWidth="1.6" strokeLinecap="round"/>
        </svg>
      </span>
      <span className="wish-label">{label}</span>
    </button>
  );
}

interface WishProps {
  cards: { url: string; alt?: string; alt_en?: string }[];
  cn: boolean;
  onDismiss: () => void;
  onProject: () => void;
}

export function WishDialog({ cards, cn, onDismiss, onProject }: WishProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(() => Math.floor(Math.random() * cards.length));
  const card = cards[index];
  const title = cn ? card.alt : card.alt_en || card.alt;
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog className="wish-dialog" ref={dialog} aria-label={cn ? '新春福签' : 'New Year wishes'}
      onCancel={event => { event.preventDefault(); onDismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
      <div className="wish-sheet">
        <header>
          <span>2027</span>
          <span aria-hidden="true">·</span>
          <span>{cn ? '丁未新春' : 'Year of the Goat'}</span>
          <button type="button" onClick={onDismiss} aria-label={cn ? '关闭' : 'Close'}><X size={18}/></button>
        </header>
        <div className="wish-art" aria-live="polite" aria-atomic="true">
          <span className="sr-only">{title}</span>
          <div key={card.url} className="wish-print">
            <span aria-hidden="true">{title}</span>
            <img src={getAssetUrl(card.url)} alt="" width="1536" height="2048" decoding="async"
              onLoad={event => event.currentTarget.classList.add('is-ready')} />
          </div>
        </div>
        <footer>
          <button type="button" onClick={onProject}>
            {cn ? '查看系列' : 'View series'}<ArrowUpRight size={16} aria-hidden="true"/>
          </button>
          {cards.length > 1 &&
            <button type="button" className="wish-next" onClick={() => setIndex(i => (i + 1) % cards.length)}>
              <RefreshCw size={15} aria-hidden="true"/>{cn ? '换一张' : 'Next wish'}
            </button>}
        </footer>
      </div>
    </dialog>
  );
}
