import React, { useState, useEffect, useEffectEvent, useRef } from 'react';
import {
  ArrowUpRight, Share2
} from 'lucide-react';
import { flushSync } from 'react-dom';
import ContactSection, { StudioTitle, type FooterContent } from './components/ContactSection';
import Snowfall from './components/Snowfall';
import SiteNav from './components/SiteNav';
import { WishDialog } from './components/SpringWishes';
import { isFilter, studioFilter, type Filter } from './components/portfolioFilters';
import PortfolioGrid from './components/PortfolioGrid';
import ProjectGallery from './components/ProjectGallery';
import { getAssetUrl } from './assetUrl';
import { copyProject, projectPath, projectUrl, sharedProject, sitePath, updatePreview } from './projectShare';
import ReactMarkdown from 'react-markdown';
import HeroCarousel, { type HeroSlide } from './components/HeroCarousel';

// --- 类型定义 ---
interface NavContent {
  home: string;
  works: string;
  services: string;
  inquiry: string;
}

interface HeroContent {
  tag: string;
  title: string[];
  desc: string;
  cta: string;
  stamp: string;
}

interface WorkItem {
  id: string | number;
  title: string;
  title_en?: string;
  category_en?: string;
  discipline?: string;
  client_en?: string;
  description_en?: string;
  category: string;
  image: string;
  desc?: string;
  description?: string;
  fullDesc?: string;
  client?: string;
  collaboration?: boolean;
  independent?: boolean;
  year?: string;
  detail_content?: {
    show_cover?: boolean;
    video?: string;
    video_aspect?: '3:4' | '9:16';
    video_duration?: string;
    full_desc?: string;
    full_desc_en?: string;
    images?: { url: string; alt?: string; alt_en?: string; caption?: string; caption_en?: string; width?: number; height?: number }[];
  };
}

interface ShareContent {
  title: string;
  defaultTitle: string;
  viewDetail: string;
  shareToWechat: string;
  shareToXhs: string;
  copyLink: string;
  linkCopied: string;
}

interface LanguageContent {
  nav: NavContent;
  hero: HeroContent;
  works: {
    title: string;
    subtitle: string;
    back: string;
    viewProject: string;
    client: string;
    year: string;
    category: string;
  };
  footer: FooterContent;
  share: ShareContent;
  meta: {
    siteTitle: string;
    siteDesc: string;
  };
}

type LangMode = 'cn' | 'en';

// Keep live CMS reads fresh. Only use the installed release when a live read fails.
async function readContent(name: 'site' | 'works') {
  const read = async (query: string) => {
    const response = await fetch(getAssetUrl(`content/${name}.json?${query}`));
    if (!response.ok) throw new Error(`${name}.json HTTP ${response.status}`);
    return response.json();
  };
  try {
    return await read(`v=${Date.now()}`);
  } catch (error) {
    if (!navigator.serviceWorker?.controller) throw error;
    return read('offline=1');
  }
}

function snowPreference() {
  try { return localStorage.getItem('koog-snow') !== 'off'; } catch { return true; }
}

const localizeWork = (work: WorkItem, language: LangMode): WorkItem => language === 'cn' ? work : ({
  ...work,
  title: work.title_en || work.title,
  category: work.category_en || work.category,
  client: work.client_en || work.client,
  description: work.description_en || work.description,
  detail_content: work.detail_content ? {
    ...work.detail_content,
    full_desc: work.detail_content.full_desc_en || work.detail_content.full_desc,
    images: work.detail_content.images?.map(image => ({
      ...image, alt: image.alt_en || image.alt, caption: image.caption_en || image.caption,
    }))
  } : undefined
});

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<'home' | 'works' | 'detail'>(() => {
    if (location.hash.startsWith('#work-') || sharedProject()) return 'detail';
    return location.hash === '#works' ? 'works' : 'home';
  });
  const [selectedProjectId, setSelectedProjectId] = useState<string | number | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [allWorks, setAllWorks] = useState<WorkItem[]>([]);
  const [language, setLanguage] = useState<LangMode>(() => sharedProject()?.language ?? (document.documentElement.dataset.lang === 'en' ? 'en' : 'cn'));
  const selectedSource = allWorks.find(work => work.id === selectedProjectId);
  const selectedProject = selectedSource ? localizeWork(selectedSource, language) : null;
  const [showShareMenu, setShowShareMenu] = useState<boolean>(false);
  const [shareCopied, setShareCopied] = useState<boolean>(false);

  const [manualLink, setManualLink] = useState('');
  const pageTransition = useRef<{ skipTransition: () => void } | null>(null);

  const copyShareLink = async (includeTitle = false) => {
    if (!selectedProject) return;
    const url = projectUrl(selectedProject.id, language);
    const copied = await copyProject(includeTitle ? selectedProject.title + ' · KOOG DESIGN\n' + url : url);
    setShowShareMenu(false);
    setManualLink(copied ? '' : url);
    setShareCopied(copied);
    if (copied) setTimeout(() => setShareCopied(false), 2200);
  };

  const shareToWechat = async () => {
    if (!selectedProject) return;
    // Keep native share within the tap event. A URL alone gives the receiving
    // app a resolvable page, without a second copy of the link in the text.
    const data = { title: selectedProject.title + ' · KOOG DESIGN', url: projectUrl(selectedProject.id, language) };
    setShowShareMenu(false);
    setManualLink('');
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
        await navigator.share(data);
        return;
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
    }
    await copyShareLink();
  };

  const shareToXiaohongshu = () => {
    void copyShareLink(true);
    window.open('https://www.xiaohongshu.com', '_blank', 'noopener');
  };

  const [heroImages, setHeroImages] = useState<HeroSlide[]>([]);
  const [siteSettings, setSiteSettings] = useState<{ logo?: string; springFestival?: boolean; nav?: Record<string, string>; hero?: Record<string, string>; footer?: Record<string, string> } | null>(null);
  const [wishOpen, setWishOpen] = useState(false);
  const [snow, setSnow] = useState(snowPreference);
  const [stillSnow, setStillSnow] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setStillSnow(motion.matches);
    motion.addEventListener('change', sync);
    return () => motion.removeEventListener('change', sync);
  }, []);
  const festival = siteSettings?.springFestival && currentPage !== 'detail';
  const wishes = festival
    ? allWorks.find(work => work.id === 'black-ram')?.detail_content?.images : undefined;

  // 加载作品数据
  useEffect(() => {
    readContent('site')
      .then(setSiteSettings)
      .catch(err => console.error('Failed to load site settings:', err));

    readContent('works')
      .then(data => {
        if (data.works) {
          // 处理作品图片路径，确保兼容 GitHub Pages
          const processedWorks = data.works.map((work: WorkItem) => ({
            ...work,
            image: work.image.startsWith('http') ? work.image : getAssetUrl(work.image)
          }));
          setAllWorks(processedWorks);
        }
        if (data.hero_images) {
          // 处理轮播图路径
          setHeroImages(data.hero_images.map((item: HeroSlide) => ({
            ...item, image: getAssetUrl(item.image)
          })));
        }
      })
      .catch(err => console.error('Failed to load works:', err));
  }, []);

  // 多语言配置
  const content: Record<LangMode, LanguageContent> = {
    cn: {
      nav: {
        home: siteSettings?.nav?.home_cn || "首页",
        works: siteSettings?.nav?.works_cn || "作品",
        services: siteSettings?.nav?.services_cn || "服务",
        inquiry: siteSettings?.nav?.inquiry_cn || "咨询合作"
      },
      hero: {
        tag: siteSettings?.hero?.tag_cn || "南京 · 2011 年成立",
        title: [
          siteSettings?.hero?.title1_cn || "KOOG 设计工作室",
          siteSettings?.hero?.title2_cn || "商业插画 · 品牌设计 · 角色 IP"
        ],
        desc: siteSettings?.hero?.desc_cn || "为怡宝设计冬日礼盒纹样，我们从一朵杭白菊画起。给烫头鸭画表情，我们先想它会怎样接住第一片雪。",
        cta: siteSettings?.hero?.cta_cn || "浏览作品",
        stamp: siteSettings?.hero?.stamp_cn || "KOOG STUDIO • EST 2011 • DESIGN & ART "
      },
      works: {
        title: "精选项目",
        subtitle: "PORTFOLIO",
        back: "返回作品",
        viewProject: "查看项目",
        client: "客户",
        year: "年份",
        category: "类别",
      },
      footer: {
        tagline: siteSettings?.footer?.tagline_cn || "邮件或微信都可以。告诉我们你想做什么、用在哪里、什么时候需要。",
        cta: siteSettings?.footer?.cta_cn || "聊聊你的项目",
        xhsTitle: siteSettings?.footer?.xhsTitle_cn || "小红书 / RED",
        wechatTitle: siteSettings?.footer?.wechatTitle_cn || "微信 / WECHAT",
        location: siteSettings?.footer?.location_cn || "中国 / 南京",
        copied: "✓ 已复制小红书号！",
        xhsLabel: "小红书：KOOG（插画设计）2632739343",
      },
      share: {
        title: "【KOOG DESIGN】",
        defaultTitle: "精选作品",
        viewDetail: "点击查看完整作品详情",
        shareToWechat: "分享到微信",
        shareToXhs: "分享到小红书",
        copyLink: "复制链接",
        linkCopied: "链接已复制",
      },
      meta: {
        siteTitle: "KOOG DESIGN - 创意设计工作室",
        siteDesc: "KOOG DESIGN · 专业插画设计与品牌视觉解决方案。精选作品集展示。",
      }
    },
    en: {
      nav: {
        home: siteSettings?.nav?.home_en || "Home",
        works: siteSettings?.nav?.works_en || "Works",
        services: siteSettings?.nav?.services_en || "Services",
        inquiry: siteSettings?.nav?.inquiry_en || "Inquiry"
      },
      hero: {
        tag: siteSettings?.hero?.tag_en || "Nanjing · Est. 2011",
        title: [
          siteSettings?.hero?.title1_en || "KOOG Design Studio",
          siteSettings?.hero?.title2_en || "Illustration · Brand identity · Characters"
        ],
        desc: siteSettings?.hero?.desc_en || "A single chrysanthemum inspired our pattern for C’estbon’s winter gift box. For Tangtouya’s stickers, we imagined how a duck might catch the first snowflake.",
        cta: siteSettings?.hero?.cta_en || "Explore Works",
        stamp: siteSettings?.hero?.stamp_en || "KOOG STUDIO • EST 2011 • DESIGN & ART "
      },
      works: {
        title: "Selected Projects",
        subtitle: "PORTFOLIO",
        back: "All work",
        viewProject: "View Project",
        client: "Client",
        year: "Year",
        category: "Category",
      },
      footer: {
        tagline: siteSettings?.footer?.tagline_en || "Email us or send a WeChat message with your idea, where it will appear and your timeline.",
        cta: siteSettings?.footer?.cta_en || "Let’s talk",
        xhsTitle: siteSettings?.footer?.xhsTitle_en || "Xiaohongshu / RED",
        wechatTitle: siteSettings?.footer?.wechatTitle_en || "WeChat",
        location: siteSettings?.footer?.location_en || "CHINA / NANJING",
        copied: "✓ Xiaohongshu ID copied!",
        xhsLabel: "Xiaohongshu: KOOG (Illustration) 2632739343",
      },
      share: {
        title: "【KOOG DESIGN】",
        defaultTitle: "Selected Work",
        viewDetail: "Click to view full project details",
        shareToWechat: "Share to WeChat",
        shareToXhs: "Share to Xiaohongshu",
        copyLink: "Copy Link",
        linkCopied: "Link copied",
      },
      meta: {
        siteTitle: "KOOG DESIGN - Creative Design Studio",
        siteDesc: "KOOG DESIGN · Professional illustration and brand visual solutions. Featured portfolio.",
      }
    }
  };

  const t = content[language];
  // 切换语言时同步更新 document 的 data-lang 属性（用于字体切换）
  useEffect(() => {
    document.documentElement.setAttribute('data-lang', language);
    document.body.setAttribute('data-lang', language);
    document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
    try { localStorage.setItem('koog-language', language); } catch { /* Keep switching available without storage. */ }
  }, [language]);

  useEffect(() => {
    // Keep the initial server-rendered metadata while works.json is loading.
    if (currentPage === 'detail' && selectedProjectId === null) return;
    const project = selectedProjectId === null ? null : allWorks.find(work => work.id === selectedProjectId);
    updatePreview(project ? localizeWork(project, language) : null, language, t.meta.siteTitle, t.meta.siteDesc);
  }, [language, currentPage, selectedProjectId, allWorks, t.meta.siteTitle, t.meta.siteDesc]);

  const toggleLanguage = () => {
    const next = language === 'cn' ? 'en' : 'cn';
    if (selectedProject) history.replaceState(history.state, '', projectPath(selectedProject.id, next));
    setLanguage(next);
    setManualLink('');
  };

  // Keep the listing entry under its project, so browser Back and edge swipes
  // restore the same filter, card and scroll offset as the visible back button.
  const selectFilter = (value: Filter) => {
    history.replaceState({ filter: value }, '');
    setFilter(value);
  };

  const navigateTo = (page: 'home' | 'works' | 'detail', project: WorkItem | null = null,
    { restore = false, category = 'all' }: { restore?: boolean; category?: Filter } = {}) => {
    const target = page === 'detail' && project
      ? projectPath(project.id, language)
      : sitePath + (page === 'works' ? '#works' : '');
    if (!restore) {
      if (page === 'works' && currentPage === 'detail' && history.state?.fromGrid) {
        history.back();
        return;
      }
      const card = project && document.querySelector<HTMLElement>('[data-work-id="' + CSS.escape(String(project.id)) + '"]');
      if (currentPage !== 'detail') {
        history.replaceState({
          filter, scroll: window.scrollY, card: card?.dataset.workId, offset: card?.getBoundingClientRect().top,
        }, '');
      }
      const next = page === 'works' ? { filter: category } : { fromGrid: page === 'detail' && currentPage === 'works' };
      if (location.pathname + location.hash === target || currentPage === 'detail') history.replaceState(next, '', target);
      else history.pushState(next, '', target);
    }

    const previous = restore ? history.state : null;
    const update = () => {
      setWishOpen(false);
      setCurrentPage(page);
      setSelectedProjectId(project?.id ?? null);
      setFilter(isFilter(previous?.filter) ? previous.filter : category);
      setShowShareMenu(false);
      setShareCopied(false);
      setManualLink('');
    };
    const position = () => {
      if (!restore && location.pathname + location.hash !== target) return;
      const card = previous?.card && document.querySelector<HTMLElement>('[data-work-id="' + CSS.escape(previous.card) + '"]');
      const top = card ? window.scrollY + card.getBoundingClientRect().top - previous.offset : previous?.scroll;
      window.scrollTo({ top: top || 0, behavior: 'instant' });
      if (card) card.focus({ preventScroll: true });
    };
    pageTransition.current?.skipTransition();
    if (!restore && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden) {
      const transition = document.startViewTransition(() => {
        flushSync(update);
        position();
      });
      pageTransition.current = transition;
      void transition.finished.catch(() => {});
    } else {
      update();
      requestAnimationFrame(position);
    }
  };

  const readRoute = useEffectEvent(() => {
    const hash = location.hash;
    if (hash === '#contact' && !sharedProject()) return;
    const route = sharedProject();
    const id = hash.startsWith('#work-') ? hash.slice(6) : route?.id;
    if (id && hash !== '#works') {
      const work = allWorks.find(w => String(w.id) === id);
      if (work) {
        if (route) setLanguage(route.language);
        // Upgrade pre-existing #work- links so sharing from Safari's toolbar also works.
        if (hash.startsWith('#work-') && location.protocol !== 'file:') {
          history.replaceState(history.state, '', projectPath(work.id, route?.language ?? language));
        }
        navigateTo('detail', work, { restore: true });
        return;
      }
      history.replaceState(null, '', sitePath + '#works');
    }
    navigateTo(location.hash === '#works' ? 'works' : 'home', null, { restore: true });
  });
  useEffect(() => {
    if (!allWorks.length) return;
    const oldScroll = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    readRoute();
    let lastUrl = '';
    const route = () => {
      if (location.href === lastUrl) return;
      readRoute();
      lastUrl = location.href;
      setTimeout(() => { lastUrl = ''; }, 0);
    };
    window.addEventListener('popstate', route);
    window.addEventListener('hashchange', route);
    return () => {
      history.scrollRestoration = oldScroll;
      window.removeEventListener('popstate', route);
      window.removeEventListener('hashchange', route);
    };
  }, [allWorks]);

  const showContact = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (currentPage === 'home') return;
    // Preserve the project URL and its history entry while reading contact details.
    event.preventDefault();
    document.getElementById('contact')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  const projectCredit = selectedProject?.collaboration
    ? (language === 'cn' ? '合作方' : 'In collaboration with')
    : selectedProject?.independent ? (language === 'cn' ? '项目性质' : 'Project type') : t.works.client;

  const openProject = (id: string | number) => {
    const project = allWorks.find(work => String(work.id) === String(id));
    if (project) navigateTo('detail', project);
  };

  return (
    <div data-snow={festival && snow ? 'on' : undefined}
      className={'min-h-screen w-full bg-surface text-ink font-sans selection:bg-[#E61919] selection:text-white antialiased overflow-x-clip' + (festival ? ' spring-sky' : '')}>
      {festival && snow && !stillSnow && allWorks.length > 0 && <Snowfall key={currentPage + filter}/>}
      <SiteNav page={currentPage} language={language} labels={{ ...t.nav, back: t.works.back }}
        logo={getAssetUrl(siteSettings?.logo || 'koog-glass.svg')} onNavigate={navigateTo}
        snow={festival ? { enabled: snow, toggle: () => {
          setSnow(!snow);
          try { localStorage.setItem('koog-snow', snow ? 'off' : 'on'); } catch { /* Memory-only preference. */ }
        }} : undefined}
        onWish={wishes?.length ? () => setWishOpen(true) : undefined}
        onLanguage={toggleLanguage} onContact={showContact}/>
      {wishOpen && wishes?.length ? (
        <WishDialog cards={wishes} cn={language === 'cn'} onDismiss={() => setWishOpen(false)}
          onProject={() => openProject('black-ram')} />
      ) : null}

      <main className="page-content w-full">
        {currentPage === 'home' && (
          <header className="site-hero">
            <HeroCarousel
              obscured={wishOpen}
              slides={heroImages.map(slide => {
                const work = allWorks.find(w => String(w.id) === slide.project_id);
                return {
                  ...slide,
                  alt: language === 'en' ? slide.alt_en || slide.alt : slide.alt,
                  category: language === 'en' ? work?.category_en : work?.category,
                  description: language === 'en' ? slide.description_en || work?.description_en : slide.description || work?.description,
                };
              })}
              language={language}
              onOpen={openProject}
              onBrowse={() => navigateTo('works')}
              browseLabel={t.hero.cta}
            />
          </header>
        )}
        {currentPage !== 'detail' && (
          <PortfolioGrid works={allWorks} language={language} featured={currentPage === 'home'}
            selected={filter} onSelect={selectFilter} onOpen={openProject} onAll={() => navigateTo('works')} />
        )}
        {currentPage === 'home' && (
          <section className="studio-profile" aria-labelledby="studio-title">
            <div className="studio-signature reveal-item" data-reveal>
              <p>{t.hero.tag}</p>
              <StudioTitle title={t.hero.title[0]} />
            </div>
            <div className="studio-bio reveal-item" data-reveal data-reveal-index="2">
              <div className="studio-services" role="group" aria-label={language === 'cn' ? '按服务查看作品' : 'Explore work by service'}>
                {t.hero.title[1].split(/\s*[·•]\s*/).filter(Boolean).map(label => {
                  const category = studioFilter(label);
                  return category ? (
                    <button type="button" key={label} onClick={() => navigateTo('works', null, { category })}>
                      {label}<ArrowUpRight aria-hidden="true" size={16} />
                    </button>
                  ) : <strong key={label}>{label}</strong>;
                })}
              </div>
              <p>{t.hero.desc}</p>
            </div>
            <a className="studio-seal reveal-item" href="#contact" aria-label={t.nav.inquiry} data-reveal data-reveal-index="3">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <defs><path id="seal-ring" d="M50 50m-42 0a42 42 0 1 1 84 0a42 42 0 1 1-84 0"/></defs>
                <text><textPath href="#seal-ring" textLength="260">{t.hero.stamp}</textPath></text>
              </svg>
              <span aria-hidden="true"><ArrowUpRight strokeWidth={1.8}/></span>
            </a>
          </section>
        )}

        {currentPage === 'detail' && selectedProject && (
          <article key={selectedProject.id} className="project-detail">
            <ProjectGallery
              slides={heroImages.filter(slide => slide.project_id === String(selectedProject.id))}
              title={selectedProject.title}
              category={selectedProject.category}
              language={language}
              film={selectedProject.detail_content?.video ? {
                src: getAssetUrl(selectedProject.detail_content.video),
                aspect: selectedProject.detail_content.video_aspect,
                duration: selectedProject.detail_content.video_duration,
                poster: selectedProject.image,
              } : undefined}
              images={[
                ...(selectedProject.detail_content?.show_cover === false ? [] : [{ url: selectedProject.image, alt: selectedProject.title }]),
                ...(selectedProject.detail_content?.images || []).map(image => ({
                  ...image, url: getAssetUrl(image.url), width: image.width || 1600, height: image.height || 1400,
                })),
              ]}
            >
              {selectedProject.description && <p className="project-intro">{selectedProject.description}</p>}
              {(selectedProject.detail_content?.full_desc || selectedProject.fullDesc)?.trim() !== selectedProject.description?.trim() && (
                <div className={`prose prose-neutral dark:prose-invert max-w-none ${/^### .+[?？]$/m.test(selectedProject.detail_content?.full_desc || selectedProject.fullDesc || '') ? 'project-qa' : ''}`}>
                  <ReactMarkdown>{selectedProject.detail_content?.full_desc || selectedProject.fullDesc}</ReactMarkdown>
                </div>
              )}
              <dl className="project-facts">
                {selectedProject.client?.trim() && selectedProject.client.trim() !== '—' && (
                  <div><dt>{projectCredit}</dt><dd>{selectedProject.client}</dd></div>
                )}
                {selectedProject.year && selectedProject.year !== '—' && (
                  <div><dt>{t.works.year}</dt><dd>{selectedProject.year}</dd></div>
                )}
              </dl>

              <div className="pt-7">
                <button
                  type="button"
                  aria-expanded={showShareMenu}
                  onClick={() => setShowShareMenu(!showShareMenu)}
                  className="w-full md:w-auto flex items-center justify-center gap-2.5 px-6 py-3.5 bg-ink text-surface hover:text-white rounded-full hover:bg-[#E61919] transition-colors font-bold text-sm touch-manipulation"
                >
                  <Share2 size={16} />
                  <span aria-live="polite">{shareCopied ? t.share.linkCopied : (language === 'cn' ? '分享作品' : 'Share project')}</span>
                </button>

                {manualLink && (
                  <input readOnly value={manualLink} onFocus={e => e.currentTarget.select()}
                    aria-label={t.share.copyLink} className="w-full mt-3 p-3 text-base bg-surface border border-line rounded-lg"/>
                )}
                {showShareMenu && (
                  <div className="mt-6 animate-in slide-in-from-bottom-2 duration-300">
                    {selectedProject && (
                      <div className="flex items-center gap-3 pb-4">
                        <img alt="" width="52" height="52" className="rounded-xl"
                          src={getAssetUrl('share-images/' + selectedProject.id + '.png')} />
                        <div className="text-sm font-bold">{selectedProject.title}
                          <p className="text-xs text-muted font-medium mt-1">KOOG DESIGN</p>
                        </div>
                      </div>
                    )}
                    {/MicroMessenger/i.test(navigator.userAgent) && (
                      <p className="text-sm pb-4">{language === 'cn' ? '点微信右上角的「···」，选择「发送给朋友」。' : 'Open the WeChat menu (···) and choose Send to Chat.'}</p>
                    )}
                    {/* 移动端：垂直堆叠的大按钮 */}
                    <div className="md:hidden space-y-3">
                      <button
                        onClick={shareToWechat}
                        className="w-full flex items-center justify-center gap-4 px-6 py-5 bg-surface border-2 border-line rounded-2xl hover:border-[#07C160] hover:bg-[#07C160]/5 transition-all active:scale-[0.98] touch-manipulation group"
                      >
                        <div className="w-12 h-12 rounded-full bg-[#07C160]/10 flex items-center justify-center group-hover:bg-[#07C160]/20 transition-colors">
                          <svg className="w-7 h-7 text-[#07C160]" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178A1.17 1.17 0 0 1 4.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178 1.17 1.17 0 0 1-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 0 1 .598.082l1.584.926a.272.272 0 0 0 .14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 0 1-.023-.156.49.49 0 0 1 .201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-6.656-6.088V8.89c-.135-.01-.27-.027-.407-.03zm-2.53 3.274c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.969-.982z"/>
                          </svg>
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-base text-ink">{language === 'cn' ? '微信' : 'WeChat'}</p>
                          <p className="text-xs text-muted mt-0.5">{language === 'cn' ? '发送给好友' : 'Send to a friend'}</p>
                        </div>
                      </button>

                      <button
                        onClick={shareToXiaohongshu}
                        className="w-full flex items-center justify-center gap-4 px-6 py-5 bg-surface border-2 border-line rounded-2xl hover:border-[#FF2442] hover:bg-[#FF2442]/5 transition-all active:scale-[0.98] touch-manipulation group"
                      >
                        <div className="w-12 h-12 rounded-full bg-[#FF2442]/10 flex items-center justify-center group-hover:bg-[#FF2442]/20 transition-colors">
                          <svg className="w-7 h-7 text-[#FF2442]" viewBox="0 0 24 24" fill="#FF2442">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-.01 16c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.68 6-6 6z"/>
                            <path d="M12 7.5c-2.49 0-4.5 2.01-4.5 4.5s2.01 4.5 4.5 4.5 4.5-2.01 4.5-4.5-2.01-4.5-4.5-4.5zm0 7.5c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z" fill="white"/>
                            <circle cx="12" cy="12" r="1.5" fill="white"/>
                          </svg>
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-base text-ink">{language === 'cn' ? '小红书' : 'Xiaohongshu'}</p>
                          <p className="text-xs text-muted mt-0.5">{language === 'cn' ? '发布笔记' : 'Create a post'}</p>
                        </div>
                      </button>

                      <button
                        onClick={() => void copyShareLink()}
                        className="w-full flex items-center justify-center gap-4 px-6 py-5 bg-surface border-2 border-line rounded-2xl hover:border-ink hover:bg-surface-alt transition-all active:scale-[0.98] touch-manipulation group"
                      >
                        <div className="w-12 h-12 rounded-full bg-surface-raised flex items-center justify-center group-hover:bg-surface-raised transition-colors">
                          <svg className="w-7 h-7 text-body" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                          </svg>
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-base text-ink">{language === 'cn' ? '复制链接' : 'Copy link'}</p>
                          <p className="text-xs text-muted mt-0.5">{shareCopied ? t.share.linkCopied : (language === 'cn' ? '复制作品链接' : 'Copy project link')}</p>
                        </div>
                      </button>
                    </div>

                    {/* 桌面端：水平排列的紧凑按钮 */}
                    <div className="hidden md:flex flex-wrap items-center gap-3">
                      <button
                        onClick={shareToWechat}
                        className="flex items-center gap-2 px-5 py-3 border border-line rounded-lg hover:border-[#07C160] hover:text-[#07C160] hover:bg-[#07C160]/5 transition-all text-sm font-semibold active:scale-[0.98]"
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178A1.17 1.17 0 0 1 4.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178 1.17 1.17 0 0 1-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 0 1 .598.082l1.584.926a.272.272 0 0 0 .14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 0 1-.023-.156.49.49 0 0 1 .201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-6.656-6.088V8.89c-.135-.01-.27-.027-.407-.03zm-2.53 3.274c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.969-.982z"/>
                        </svg>
                        {language === 'cn' ? '微信' : 'WeChat'}
                      </button>

                      <button
                        onClick={shareToXiaohongshu}
                        className="flex items-center gap-2 px-5 py-3 border border-line rounded-lg hover:border-[#FF2442] hover:text-[#FF2442] hover:bg-[#FF2442]/5 transition-all text-sm font-semibold active:scale-[0.98]"
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#FF2442">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-.01 16c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.68 6-6 6z"/>
                          <path d="M12 7.5c-2.49 0-4.5 2.01-4.5 4.5s2.01 4.5 4.5 4.5 4.5-2.01 4.5-4.5-2.01-4.5-4.5-4.5zm0 7.5c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z" fill="white"/>
                          <circle cx="12" cy="12" r="1.5" fill="white"/>
                        </svg>
                        {language === 'cn' ? '小红书' : 'Xiaohongshu'}
                      </button>

                      <button
                        onClick={() => void copyShareLink()}
                        className="flex items-center gap-2 px-5 py-3 border border-line rounded-lg hover:border-ink hover:bg-surface-alt transition-all text-sm font-semibold active:scale-[0.98]"
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                        </svg>
                        {shareCopied ? t.share.linkCopied : t.share.copyLink}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </ProjectGallery>
          </article>
        )}
      </main>

      <ContactSection labels={t.footer} settings={siteSettings?.footer} cn={language === 'cn'}/>
    </div>
  );
};

export default App;
