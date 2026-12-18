import { getAssetUrl } from './assetUrl';

type Lang = 'cn' | 'en';
type Project = { id: string | number; title: string; description?: string };
export const sitePath = location.protocol === 'file:' ? location.pathname : import.meta.env.BASE_URL;

export function sharedProject() {
  const route = location.pathname.match(/\/share\/(cn|en)\/([a-zA-Z0-9_-]+)\.html$/);
  return route ? { language: route[1] as Lang, id: route[2] } : null;
}

export function projectPath(id: Project['id'], language: Lang) {
  return location.protocol === 'file:' ? sitePath + '#work-' + id : sitePath + 'share/' + language + '/' + id + '.html';
}

const absolute = (path: string) => new URL(path, location.href).href;
export const projectUrl = (id: Project['id'], language: Lang) => absolute(projectPath(id, language));

const meta = (key: 'name' | 'property' | 'itemprop', name: string, value: string) => {
  let el = document.querySelector<HTMLMetaElement>('meta[' + key + '="' + name + '"]');
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(key, name);
    document.head.appendChild(el);
  }
  el.content = value;
};

function link(rel: string, href: string, sizes?: string) {
  let el = document.querySelector<HTMLLinkElement>('link[rel="' + rel + '"]');
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  if (sizes) el.sizes.value = sizes;
  if (el.href !== href) el.href = href;
}

// Keep the project identity when a share sheet closes or a link is copied.
export function updatePreview(project: Project | null, language: Lang, siteTitle: string, siteDescription: string) {
  const name = project?.title || siteTitle;
  const title = project ? name + ' · KOOG DESIGN' : siteTitle;
  const description = project?.description || siteDescription;
  const path = project ? projectUrl(project.id, language) : absolute(sitePath);
  const image = absolute(getAssetUrl(project ? 'share-images/' + project.id + '.jpg' : 'og-share.jpg'));
  const icon = absolute(getAssetUrl(project ? 'share-images/' + project.id + '.png' : 'apple-touch-icon.png'));
  document.title = title;
  for (const [key, value] of Object.entries({
    title, description, image, url:path, locale: language === 'en' ? 'en_US' : 'zh_CN',
    type:project ? 'article' : 'website', 'image:alt':name, 'image:type':'image/jpeg',
    'image:width':project ? '512' : '1200', 'image:height':project ? '512' : '630',
  })) meta('property','og:'+key,value);
  for (const [key,value] of Object.entries({name:title, description, image})) meta('itemprop',key,value);
  for (const [key,value] of Object.entries({
    description, 'twitter:title':title, 'twitter:description':description, 'twitter:image':image,
    'twitter:image:alt':name, 'apple-mobile-web-app-title':project ? name : 'KOOG',
  })) meta('name',key,value);
  link('canonical',path);
  link('image_src',image);
  link('apple-touch-icon', icon, '180x180');
  link('apple-touch-icon-precomposed', icon);
  const icons = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]');
  if (icons.length !== 1 || icons[0].href !== icon) {
    icons.forEach(el => el.remove());
    link('icon',icon,'180x180');
  }
  document.querySelector('img[data-share-cover]')?.remove();
}

// Clipboard API may be unavailable in a webview. Keep the URL selectable.
export async function copyProject(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const input = document.createElement('textarea');
    input.readOnly = true;
    input.value = text;
    input.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
    document.body.appendChild(input);
    try {
      input.select();
      input.setSelectionRange(0,text.length);
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      input.remove();
    }
  }
}
