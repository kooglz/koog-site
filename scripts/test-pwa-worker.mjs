// Run the actual generated worker against an in-memory network and CacheStorage.
// This exercises Workbox routing after bundling, including subpath deployments.
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

function workerProbe(worker, scope) {
  const location = new URL('sw.js', scope);
  const cacheName = 'koogdesign-v1.1.1-precache-v2-' + scope;
  const listeners = {};
  const storage = new Map();
  const network = [];
  const lookups = [];
  const key = request => request.url || request;
  const caches = {
    async open(name) {
      if (!storage.has(name)) storage.set(name, new Map());
      const data = storage.get(name);
      return {
        async keys() { return [...data.keys()].map(url => new Request(url)); },
        async match(request) { return data.get(key(request))?.clone(); },
        async put(request, response) { data.set(key(request), response); },
        async delete(request) { return data.delete(key(request)); },
      };
    },
    async match(request, { cacheName }) {
      lookups.push([cacheName, request.url]);
      return (await this.open(cacheName)).match(request);
    },
    async keys() { return [...storage.keys()]; },
  };
  class FetchEvent {
    pending = [];
    waitUntil(promise) { this.pending.push(promise); }
    respondWith(response) { this.response = response; }
  }
  // A window running the previous release reloads when its controller changes.
  const opening = {
    url: new URL('?v=1.1.1', scope).href,
    navigate() { assert.fail('Activation navigated an open page'); },
  };
  const env = {
    caches, location, registration: { scope, active: { state: 'activated' } },
    URL, Request, Response, Headers, FetchEvent, setTimeout, clearTimeout, console,
    clients: { claim() {}, async matchAll() { return [opening]; } },
    skipWaiting() { assert.fail('Update took over a running opening'); },
    addEventListener(type, handler) { (listeners[type] ??= []).push(handler); },
    async fetch(request) {
      network.push(request.url);
      // Never allow this build check to reach the network or write a runtime entry.
      return new Response('mock', { status: request.url.includes('new-upload') ? 404 : 200 });
    },
  };
  env.self = env;
  runInNewContext(worker, env, { timeout: 2000, filename: 'dist/sw.js' });
  async function dispatch(type, values = {}) {
    const event = Object.assign(new FetchEvent(), { type }, values);
    for (const handler of listeners[type] || []) handler(event);
    const result = await event.response;
    for (const promise of event.pending) await promise;
    return result;
  }
  async function request(url) {
    lookups.length = network.length = 0;
    return dispatch('fetch', { request: new Request(new URL(url, scope)) });
  }
  return { cacheName, caches, network, lookups, dispatch, request };
}

export async function checkWorker(worker, scope, manifest, revisions) {
  const { cacheName, caches, network, lookups, dispatch, request } = workerProbe(worker, scope);
  const absolute = path => new URL(path, scope).href;
  const cache = await caches.open(cacheName);
  const expected = new Map(manifest.map(({ url, revision }) => {
    const key = new URL(url, scope);
    if (revision) key.searchParams.set('__WB_REVISION__', revision);
    return [url, key.href];
  }));
  await dispatch('install');
  assert.ok(network.includes(absolute('index.html')));
  assert.ok(network.includes(absolute('content/works.json?offline=1')));
  assert.ok(network.every(url => /\.(html|js|css)$|\/content\/works.json\?offline=1$/.test(url)),
    'Media must not hold up installation');
  const shell = new Set((await cache.keys()).map(r => r.url));
  for (const [path, key] of expected) {
    if (/^assets\/.*\.(js|css)$/.test(path)) assert.ok(shell.has(key), 'Missing app bundle: '+path);
    if (!shell.has(key)) await cache.put(key, new Response('existing'));
  }
  const path = 'koog-glass.svg';
  const obsolete = absolute(path + '?__WB_REVISION__=prior-release');
  await cache.put(obsolete, new Response('superseded'));
  await dispatch('activate');
  assert.equal(await cache.match(obsolete), undefined, 'Obsolete revision survived activation');
  assert.equal((await cache.keys()).length, expected.size, 'Activation discarded current revisions');
  await request('?v=1.1.1');
  assert.deepEqual(lookups, [[cacheName, expected.get('index.html')]]);
  assert.equal(network.length, 0, 'Installed launch requires a connection');
  await request('content/works.json?offline=1');
  assert.deepEqual(lookups, [[cacheName, expected.get('content/works.json?offline=1')]]);
  assert.equal(network.length, 0, 'Offline catalogue requires a connection');
  await request('content/works.json?v=123');
  assert.equal(lookups.length, 0, 'Live CMS query was intercepted');
  for (const [path, version] of Object.entries(revisions)) {
    await request(path+'?v='+version);
    assert.deepEqual(lookups, [[cacheName, expected.get(path)]], 'Wrong cache key: '+path);
    assert.equal(network.length, 0, 'Cached artwork was downloaded again: '+path);
  }
  // A missing revision is filled in the background, without fetching existing ones.
  // A visible image requested before the background pass is cached on demand.
  const onDemand = 'apple-touch-icon.png';
  await cache.delete(expected.get(onDemand));
  const link = onDemand + '?v=' + revisions[onDemand];
  await request(link);
  assert.deepEqual(network, [absolute(link)]);
  await request(link);
  assert.equal(network.length, 0, 'New revision did not persist on first view');
  const artwork = Object.keys(revisions).find(name => name.startsWith('works/'));
  await cache.delete(expected.get(artwork));
  await cache.delete(expected.get(path));
  await dispatch('message', { data: { type: 'KOOG_WARM_MEDIA' } });
  assert.deepEqual(network.sort(), [absolute(artwork), absolute(path + '?v=' + revisions[path])].sort());
  assert.ok(await cache.match(expected.get(path)), 'Failed to resume media precache');
  for (const ext of ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'ico', 'JPG']) {
    const url = absolute('works/new-upload.'+ext+'?v=content-hash');
    await request(url);
    assert.deepEqual(lookups, [['images-cache', url]], 'Missing runtime image cache: '+ext);
    assert.deepEqual(network, [url]);
  }
  await request('admin/test.png?v=x');
  assert.equal(lookups.length, 0, 'Admin request used image cache');
  assert.deepEqual(network, [absolute('admin/test.png?v=x')]);
}
