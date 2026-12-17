import mediaRevisions from './generated/media-revisions.json';

// 获取基础路径，自动适配 GitHub Pages 或本地环境
export const getAssetUrl = (path: string) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;

  // 移除 path 开头的 /
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;

  // 获取 Vite 注入的 base url (在 vite.config.ts 中配置)
  const baseUrl = import.meta.env.BASE_URL;

  // 确保 baseUrl 以 / 结尾，cleanPath 不以 / 开头
  const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

  const revision = (mediaRevisions as Record<string, string>)[cleanPath.split(/[?#]/)[0]];
  const version = revision ? `${cleanPath.includes('?') ? '&' : '?'}v=${revision}` : '';
  return `${cleanBase}${cleanPath}${version}`;
};
