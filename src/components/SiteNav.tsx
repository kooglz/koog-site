import { useEffect, useRef, useState, type MouseEventHandler } from 'react';
import { ArrowUpRight, ChevronLeft, Languages } from 'lucide-react';
import { getAssetUrl } from '../assetUrl';
import NavLogoLight from './NavLogoLight';
import { WishButton } from './SpringWishes';
import ThemeToggle, { type SnowSetting } from './ThemeToggle';
import { useTheme } from '../hooks/useTheme';
import './site-nav.css';

interface Props {
  page: 'home' | 'works' | 'detail';
  language: 'cn' | 'en';
  labels: { home: string; works: string; inquiry: string; back: string };
  logo: string;
  onNavigate: (to: 'home' | 'works') => void;
  onLanguage: () => void;
  snow?: SnowSetting;
  onWish?: () => void;
  onContact: MouseEventHandler<HTMLAnchorElement>;
}

export default function SiteNav({ page, language, labels, logo, onNavigate, onLanguage, onContact, onWish, snow }: Props) {
  const [menu, setMenu] = useState(false);
  const [failedLogo, setFailedLogo] = useState('');
  const bar = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { theme, mode, setThemeMode } = useTheme();
  const cn = language === 'cn';
  const home = page === 'home';

  // Hysteresis keeps the toolbar steady during small scrolls and iOS edge bounce.
  // Only two threshold crossings change the DOM. The gallery never re-renders on scroll.
  useEffect(() => {
    const nav = bar.current!;
    const sync = () => {
      if (window.scrollY > 40 && !nav.hasAttribute('data-compact')) nav.setAttribute('data-compact', '');
      else if (window.scrollY < 10 && nav.hasAttribute('data-compact')) nav.removeAttribute('data-compact');
    };
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    return () => window.removeEventListener('scroll', sync);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const desktop = matchMedia('(min-width: 768px)');
    const close = () => setMenu(false);
    const outside = (e: Event) => {
      if (!bar.current?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); trigger.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('popstate', close);
    desktop.addEventListener('change', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('popstate', close);
      desktop.removeEventListener('change', close);
    };
  }, [menu]);

  const go = (to: 'home' | 'works') => {
    setMenu(false);
    if (home && to === 'home' && !location.hash) {
      window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    } else onNavigate(to);
  };
  const pages = (['home', 'works'] as const).map(to => (
    <button key={to} type="button" aria-current={page === to ? 'page' : undefined}
      onClick={() => go(to)}>{labels[to]}</button>
  ));
  const contact = <a href="#contact" className="nav-contact" onClick={e => { setMenu(false); onContact(e); }}>
    {labels.inquiry}<ArrowUpRight size={16} aria-hidden="true"/>
  </a>;

  return (
    <nav className="site-nav" aria-label={cn ? '主导航' : 'Main navigation'} ref={bar} data-page={page} data-festival={onWish ? 'spring' : undefined}>
      <div className={'nav-identity' + (page === 'detail' ? ' has-back' : '')}>
        <button type="button" className="brand-home" aria-label={labels.home + ' · KOOG DESIGN'} onClick={() => go('home')}>
          <span className="brand-icon">
            {logo === failedLogo ? 'K' : <img src={logo} alt="" width="44" height="44" onError={() => setFailedLogo(logo)}/>}
            {logo !== failedLogo && logo === getAssetUrl('koog-glass.svg') && <NavLogoLight/>}
          </span>
          <span className="brand-name">KOOG<small>DESIGN</small></span>
        </button>
        {onWish && <WishButton cn={cn} onOpen={() => { setMenu(false); onWish(); }} />}
        {page === 'detail' && (
          <button type="button" className="project-back" onClick={() => go('works')}>
            <ChevronLeft size={18} aria-hidden="true"/>{labels.back}
          </button>
        )}
      </div>
      <div className="nav-pages">{pages}</div>
      <div className="nav-tools">
        <div className="nav-settings" onClickCapture={() => setMenu(false)}>
          <ThemeToggle snow={snow} mode={mode} theme={theme} language={language} onChange={setThemeMode}/>
          <button type="button" className="nav-language" onClick={onLanguage} aria-label={cn ? '切换英文' : 'Switch to Chinese'}>
            <Languages size={16} aria-hidden="true"/>{cn ? 'EN' : '中'}
          </button>
        </div>
        {contact}
        <button type="button" className="nav-menu-toggle" ref={trigger} aria-expanded={menu}
          aria-controls={menu ? 'nav-drawer' : undefined}
          aria-label={cn ? (menu ? '关闭菜单' : '打开菜单') : (menu ? 'Close menu' : 'Open menu')}
          onClick={() => setMenu(open => !open)}>
          <span/><span/>
        </button>
      </div>
      {menu && <div className="nav-drawer" id="nav-drawer">{pages}{contact}</div>}
    </nav>
  );
}
