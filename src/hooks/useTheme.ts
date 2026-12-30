import { useEffect, useLayoutEffect, useState } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';
const savedTheme = (): ThemeMode => {
  try {
    const value = localStorage.getItem('koog-theme');
    return value === 'dark' || value === 'light' ? value : 'system';
  } catch { return 'system'; }
};

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(savedTheme);
  const [system, setSystem] = useState<'light' | 'dark'>(() => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const theme = mode === 'system' ? system : mode;
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystem(media.matches ? 'dark' : 'light');
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const tint = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!tint) return;
    const pageTint = () => { tint.content = theme === 'dark' ? '#111214' : '#ffffff'; };
    const splash = document.querySelector('#splash-screen:not(.hidden)');
    if (!splash) return pageTint();
    // Keep the browser chrome in sync with the native background until the fade.
    tint.content = theme === 'dark' ? '#000000' : '#fafbfd';
    splash.addEventListener('koog:reveal', pageTint, { once: true });
    return () => splash.removeEventListener('koog:reveal', pageTint);
  }, [theme]);
  const setThemeMode = (next: ThemeMode) => {
    setMode(next);
    try { localStorage.setItem('koog-theme', next); } catch { /* Preferences remain usable without storage. */ }
  };
  return { theme, mode, setThemeMode };
}
