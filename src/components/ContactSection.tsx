import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Maximize2, X } from 'lucide-react';
import { getAssetUrl } from '../assetUrl';
import { copyProject } from '../projectShare';
import './contact-section.css';

export interface FooterContent {
  tagline: string;
  cta: string;
  xhsTitle: string;
  wechatTitle: string;
  location: string;
  copied: string;
  xhsLabel: string;
}

interface Props {
  labels: FooterContent;
  settings?: Record<string, string>;
  cn: boolean;
}

// Unlike the one-time page reveal, glass and lettering light up on every visit.
function useLightInView<T extends HTMLElement>(threshold = 0) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      el.toggleAttribute('data-lit', true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      el.toggleAttribute('data-lit', entry.isIntersecting && entry.intersectionRatio >= threshold);
    }, { threshold });
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);
  return ref;
}

export function StudioTitle({ title }: { title: string }) {
  const heading = useLightInView<HTMLHeadingElement>(.65);
  const lettering = title.startsWith('KOOG ') ? (
    <><span className="studio-wordmark">KOOG</span>{' '}{title.slice(5)}</>
  ) : title;

  return (
    <h2 ref={heading} id="studio-title">
      {lettering}
      <span className="studio-sheen" aria-hidden="true">{lettering}</span>
    </h2>
  );
}

function ContactCard({ title, account, qr, cn }: { title: string; account: string; qr: string; cn: boolean }) {
  const preview = useRef<HTMLDialogElement>(null);
  const src = getAssetUrl(qr);
  const alt = title + (cn ? ' 二维码' : ' QR code');
  const [feedback, setFeedback] = useState<'copied' | 'manual' | null>(null);
  const reset = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(reset.current), []);

  const copy = async () => {
    const copied = await copyProject(account);
    setFeedback(copied ? 'copied' : 'manual');
    window.clearTimeout(reset.current);
    reset.current = window.setTimeout(() => setFeedback(null), 2000);
  };

  return (
    <>
      <div className="contact-card">
        <button type="button" className="contact-qr" aria-haspopup="dialog"
          aria-label={(cn ? '放大' : 'Enlarge ') + alt}
          onClick={event => {
            event.currentTarget.focus({ preventScroll: true });
            // WebKit can apply :focus-visible to the dialog's first button even after a tap.
            preview.current?.toggleAttribute('data-pointer', event.detail > 0);
            preview.current?.showModal();
          }}>
          <img loading="lazy" decoding="async" src={src} alt={alt} width="72" height="72" />
          <Maximize2 aria-hidden="true"/>
        </button>
        <div>
          <p>{title}</p>
          <button type="button" className="contact-copy" onClick={copy}
            aria-label={(cn ? '复制' : 'Copy ') + title + ' ' + account}>
            <b>{account}</b>
            {feedback === 'copied' ? <Check aria-hidden="true"/> : <Copy aria-hidden="true"/>}
          </button>
          <small role="status">
            {feedback === 'copied' && (cn ? '已复制' : 'Copied')}
            {feedback === 'manual' && (cn ? '长按复制' : 'Select ID')}
          </small>
        </div>
      </div>
      <dialog ref={preview} className="contact-preview" aria-label={alt}
        onKeyDown={event => event.currentTarget.removeAttribute('data-pointer')}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div>
          <button type="button" className="contact-close" aria-label={cn ? '关闭' : 'Close'}
            onClick={() => preview.current?.close()}><X size={16} strokeWidth={2.25} aria-hidden="true"/></button>
          <p>{title}</p>
          <img loading="lazy" src={src} width="400" height="400" alt={alt}/>
          <strong>{account}</strong>
        </div>
      </dialog>
    </>
  );
}

export default function ContactSection({ labels, settings, cn }: Props) {
  const email = settings?.email || 'kooglz@foxmail.com';
  const [copied, setCopied] = useState(false);

  const contact = useLightInView<HTMLElement>();

  const copyXhsInfo = () => {
    const text = cn ? '小红书号：2632739343（KOOG插画设计）' : 'Xiaohongshu ID: 2632739343 (KOOG Illustration)';
    void copyProject(text).then(ok => {
      setCopied(ok);
      if (ok) window.setTimeout(() => setCopied(false), 2000);
    });
    window.open('https://www.xiaohongshu.com', '_blank', 'noopener');
  };

  return (
    <footer className="site-footer">
      <section ref={contact} id="contact" className="contact-section" aria-labelledby="contact-title">
        <div className="contact-intro reveal-item" data-reveal>
          <span className="contact-location">{labels.location}</span>
          <h2 id="contact-title">{labels.cta}</h2>
          <a href={'mailto:' + email}>{email}<ArrowUpRight aria-hidden="true"/></a>
          <p>{labels.tagline}</p>
        </div>
        <div className="contact-channels reveal-item" data-reveal data-reveal-index="1">
          <ContactCard title={labels.wechatTitle} account={settings?.wechatID || 'kooglz'}
            qr={settings?.wechatQR || 'qrcode/wechat.jpg'} cn={cn} />
          <ContactCard title={labels.xhsTitle} account="2632739343"
            qr={settings?.xhsQR || 'qrcode/xhs.jpg'} cn={cn} />
        </div>
      </section>
      <div className="contact-legal">
        <button type="button" onClick={copyXhsInfo}>
          <span>{copied ? labels.copied : labels.xhsLabel}</span>
          {!copied && <ArrowUpRight size={13} aria-hidden="true"/>}
        </button>
        <p>© 2026 koogdesign &nbsp; Nanjing Yuerantu Technology Co., Ltd.</p>
      </div>
    </footer>
  );
}
