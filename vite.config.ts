import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { VitePWA } from 'vite-plugin-pwa'
import { launchScreens } from './scripts/launch-screens'
import catalogue from './public/content/works.json'
import sheets from './src/components/illustration-layers.json'
import revisions from './src/generated/media-revisions.json'

const base = process.env.GITHUB_PAGES === 'true' ? '/koog-site/' : '/';

// Inline the complete mark before first paint, without a media or script request.
function inlineOpening(): Plugin {
  const file = resolve(__dirname, 'src/assets/koog-opening.svg');
  return {
    name: 'inline-koog-opening',
    buildStart() { this.addWatchFile(file); },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const share = 'icons/pwa-512x512.png';
        const host = process.env.GITHUB_PAGES === 'true' ? 'https://kooglz.github.io' : 'https://www.koogdesign.top';
        return html
          .replace('<!--koog-opening-->', () => readFileSync(file, 'utf8'))
          .replaceAll('https://www.koogdesign.top/' + share, host + base + share + '?v=' + revisions[share])
          // Fetch the app CSS in parallel with the first paint of the inline SVG.
          .replace(/<link rel="stylesheet" crossorigin href="([^"]+\.css)">/g,
            '<link rel="stylesheet" crossorigin href="$1" data-app-css fetchpriority="high" media="print" onload="this.media=\'all\'">');
      },
    },
  };
}

// Start the first scene during the opening, before React fetches the catalogue.
// Mirror sheetFor's source guard so an edited CMS poster never preloads an old atlas.
function preloadHero(): Plugin {
  return {
    name: 'preload-home-illustration',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler() {
        const poster = catalogue.hero_images[0]?.image.replace(/^\/+/, '');
        if (!poster || !Object.hasOwn(revisions, poster)) return;
        const key = poster.split('/').pop() as keyof typeof sheets;
        const sheet = Object.hasOwn(sheets, key) ? sheets[key] : undefined;
        const path = sheet && sheet.revision === revisions[poster as keyof typeof revisions]
          ? sheet.src.replace(/^\/+/, '') : poster;
        const url = base + path + '?v=' + revisions[path as keyof typeof revisions];
        return [{
          tag: 'script', injectTo: 'head',
          children: `if (!location.pathname.includes('/share/') && !location.hash.startsWith('#work')) {
            const art = document.createElement('link');
            art.rel = 'preload';
            art.as = 'image';
            art.fetchPriority = 'high';
            art.href = ${JSON.stringify(url).replace(/</g, '\\u003c')};
            document.head.append(art);
          }`,
        }];
      },
    },
  };
}

// Vite's SPA fallback otherwise serves the portfolio at /admin/ during local editing.
const adminEntry = (): Plugin => {
  const install = (server: { middlewares: { use: (handler: (req: { url?: string }, res: { writeHead: (status: number, headers: Record<string, string>) => void; end: () => void }, next: () => void) => void) => void } }) => {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/admin') { res.writeHead(302, { Location: '/admin/' }); res.end(); return; }
      if (req.url?.split('?')[0] === '/admin/') req.url = req.url.replace('/admin/', '/admin/index.html');
      next();
    });
  };
  return { name: 'local-admin-entry', configureServer: install, configurePreviewServer: install };
};

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8081',
        changeOrigin: true,
        secure: false,
      },
    },
    fs: {
      allow: ['..'],
    },
  },
  plugins: [
    react(),
    adminEntry(),
    inlineOpening(),
    preloadHero(),
    launchScreens(base),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico', 
        'apple-touch-icon.png', 
        'apple-touch-icon-precomposed.png',
        'icons/*.png', 
        'icons/*.ico',
        'og-share.jpg'
      ],
      manifest: {
        id: 'koogdesign-v1', // 保留已安装 PWA 的稳定身份
        name: 'KOOG DESIGN',
        short_name: 'KOOG',
        description: 'KOOG DESIGN - 创意设计工作室',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/?v=1.1.1', // 已安装 PWA 的稳定启动入口，普通发布不修改
        icons: [
          {
            src: '/icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/icons/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        importScripts: process.env.NODE_ENV === 'production' ? ['sw-upgrade.js'] : [],
        navigateFallbackDenylist: [/\/admin(?:\/|$)/],
        // Keep the legacy splash MP4 available to old pages without caching it on new installs.
        globIgnores: ['**/admin/**', '**/*.mp4'],
        cacheId: 'koogdesign-v1.1.1', // 复用现有缓存，普通发布只按文件 revision 更新
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true, // 自动清理旧缓存
        // Artwork URLs use stable ?v=content-hash values. Reuse the same revisioned
        // precache as the original URLs instead of downloading every image twice.
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/],
        // Keep a separate offline entry. Live CMS requests with ?v= must always go to the network.
        additionalManifestEntries: [{
          url: 'content/works.json?offline=1',
          revision: createHash('sha256').update(JSON.stringify(catalogue)).digest('hex').slice(0, 12),
        }],
        globPatterns: [
          '**/*.{js,css,html,ico,png,svg,woff2,mp4,jpg,jpeg,webp,gif}',
        ],
        maximumFileSizeToCacheInBytes: 50 * 1024 * 1024,
        runtimeCaching: [
          { urlPattern: /\/admin\//, handler: 'NetworkOnly' },
          // Google Fonts CSS (Inter + Noto Sans SC)
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-css-cache',
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1年
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          // Google Fonts 字体文件 (woff2)
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-woff2-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1年
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/identity\.netlify\.com\/.*/i,
            handler: 'NetworkOnly',
          },
          {
            // Match pathname: testing the complete URL misses ?v=... uploads.
            urlPattern: ({ url }) => /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ url }) => /\.(?:js|css)$/i.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'static-resources',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
            },
          },
          {
            urlPattern: /^https:\/\/.*\.cloudfront\.net\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'cdn-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          // Cache PWA icons
          {
            urlPattern: /\/icons\//i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'icons-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
  base,
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
      },
    },
  },
})
