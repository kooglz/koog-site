import { clientsClaim, setCacheNameDetails } from 'workbox-core';
import { cleanupOutdatedCaches, PrecacheController, PrecacheRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly, StaleWhileRevalidate } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';

setCacheNameDetails({ prefix: 'koogdesign-v1.1.1' });
// Let existing clients finish before taking over. Older KOOG pages reload
// on controllerchange, so forcing activation can restart a live opening.
clientsClaim();
cleanupOutdatedCaches();

// Both controllers use the existing revisioned cache. Only the entry, application
// bundles and offline catalogue gate installation. Cleanup must see ALL revisions.
const entries = self.__WB_MANIFEST;
const essential = ({ url }) => url === 'index.html' || url === 'content/works.json?offline=1' ||
  /^assets\/.*\.(?:js|css)$/.test(url);
const shell = new PrecacheController();
shell.addToCacheList(entries.filter(essential));
self.addEventListener('install', shell.install);
const all = new PrecacheController();
all.addToCacheList(entries);
self.addEventListener('activate', all.activate);

const brandVersions = new Map(entries.filter(entry => entry.version).map(({ url, version }) =>
  [new URL(url, self.registration.scope).href, version]));

// Earlier background fetches could save an old CDN response under a new
// revision. Only evict demonstrably mismatched icons, never valid offline data.
async function checkLegacyIcons() {
  const cache = await caches.open(all.strategy.cacheName);
  for (const [url, version] of brandVersions) {
    const key = all.getCacheKeyForURL(url);
    const response = await cache.match(key);
    if (!response?.url || response.url === url + '?v=' + version) continue;
    const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
    const hash = Array.from(new Uint8Array(digest, 0, 6), byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== version) await cache.delete(key);
  }
}
self.addEventListener('activate', event => event.waitUntil(checkLegacyIcons()));

const options = { ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/] };
registerRoute(new PrecacheRoute(shell, options));
registerRoute(new NavigationRoute(shell.createHandlerBoundToURL('index.html'), {
  denylist: [/\/admin(?:\/|$)/],
}));
registerRoute(/\/admin\//, new NetworkOnly());

// An image requested before the background pass reaches it must be saved under
// exactly the same Workbox revision as a prefetched image, including ?v= links.
const media = new CacheFirst({
  cacheName: all.strategy.cacheName,
  plugins: [{
    cacheKeyWillBeUsed: ({ params }) => params.cacheKey,
    cacheWillUpdate: ({ response }) => response.status === 200 ? response : null,
  }],
});
registerRoute(new PrecacheRoute(all, options).match, media);

let warming;
async function warmMedia(event) {
  const cache = await caches.open(all.strategy.cacheName);
  const cached = new Set((await cache.keys()).map(request => request.url));
  for (const [url, cacheKey] of all.getURLsToCacheKeys()) {
    if (cached.has(cacheKey) || shell.getCacheKeyForURL(url)) continue;
    try {
      const version = brandVersions.get(url);
      const request = new Request(version ? url + '?v=' + version : url, { cache: 'reload', priority: 'low' });
      const [response] = await Promise.all(media.handleAll({ event, request, params: { cacheKey } }));
      if (response.status >= 500) break;
    } catch {
      // Resume from the missing keys on the next connection or launch.
      break;
    }
  }
}
self.addEventListener('message', event => {
  if (event.data?.type !== 'KOOG_WARM_MEDIA') return;
  warming ??= warmMedia(event).finally(() => { warming = undefined; });
  event.waitUntil(warming);
});

// Keep the long-lived runtime caches for uploads not yet in this build.
const day = 86400;
const cached = (cacheName, maxEntries, days) => new CacheFirst({
  cacheName,
  plugins: [
    new ExpirationPlugin({ maxEntries, maxAgeSeconds: days * day }),
    new CacheableResponsePlugin({ statuses: [0, 200] }),
  ],
});
registerRoute(/^https:\/\/fonts\.googleapis\.com\//i, cached('google-fonts-css-cache', 5, 365));
registerRoute(/^https:\/\/fonts\.gstatic\.com\//i, cached('google-fonts-woff2-cache', 60, 365));
registerRoute(/^https:\/\/identity\.netlify\.com\//i, new NetworkOnly());
registerRoute(({ url }) => /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/i.test(url.pathname), cached('images-cache', 100, 30));
registerRoute(({ url }) => /\.(?:js|css)$/i.test(url.pathname), new StaleWhileRevalidate({
  cacheName: 'static-resources',
  plugins: [new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 7 * day })],
}));
registerRoute(/^https:\/\/.*\.cloudfront\.net\//i, cached('cdn-cache', 100, 30));
registerRoute(/\/icons\//i, cached('icons-cache', 20, 365));
