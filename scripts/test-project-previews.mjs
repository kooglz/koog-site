import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 12);
const primary = 'https://www.koogdesign.top/';
const pages = 'https://kooglz.github.io/koog-site/';
const sample = id => ({
  id, image: '/works/' + id + '.png', title: '作品 ' + id, title_en: 'Work ' + id,
  description: '蓝色 & "绿色" <春>', description_en: 'Blue & "Green" <Spring>',
});

// Run the actual CLI in a disposable site. Only the script and its dependencies come from the repo.
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'koog-previews-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = file => join(cwd, file);
  for (const dir of ['public/content', 'public/works', 'dist']) mkdirSync(path(dir), { recursive: true });
  const read = file => readFileSync(path(file));
  const json = file => JSON.parse(read(file));
  const run = (script, args, github = false) => execFileSync(process.execPath, [
    fileURLToPath(new URL(script, import.meta.url)), ...args,
  ], { cwd, env: { ...process.env, GITHUB_PAGES: String(github) }, stdio: 'pipe' });
  const cover = async (id, background) => {
    const bytes = await sharp({ create: { width: 300, height: 400, channels: 3, background } }).png().toBuffer();
    writeFileSync(path('public/works/' + id + '.png'), bytes);
    return bytes;
  };
  const prepare = works => {
    writeFileSync(path('public/content/works.json'), JSON.stringify({ works }));
    run('project-previews.mjs', ['images']);
    run('generate-media-revisions.mjs', []);
    return json('src/generated/media-revisions.json');
  };
  const buildPages = (github = false) => {
    const entry = (github ? '/koog-site/' : '/') + 'assets/main.js';
    writeFileSync(path('dist/index.html'), [
      '<!doctype html><html lang="zh-CN"><head><title>Original</title>',
      '<meta property="og:title" content="Original"><meta property="og:image" content="/og-share.jpg">',
      '<meta name="twitter:image" content="/og-share.jpg"><meta itemprop="image" content="/og-share.jpg">',
      '<link rel="apple-touch-icon" href="/original.png"><link rel="canonical" href="/">',
      '<script type="module" src="' + entry + '"></script></head><body><div id="root"></div></body></html>',
    ].join('\n'));
    run('project-previews.mjs', ['pages'], github);
  };
  const thumbnail = (id, ext) => path('public/share-images/' + id + '.' + ext);
  // A deterministic regeneration produces identical bytes. Backdate files to detect even same-byte writes.
  const times = (id, backdate = false) => ['jpg', 'png'].map(ext => {
    const file = thumbnail(id, ext);
    if (backdate) utimesSync(file, 946684800, 946684800);
    return statSync(file).mtimeMs;
  });
  const html = (lang, id) => read('dist/share/' + lang + '/' + id + '.html').toString();
  return { read, cover, prepare, buildPages, html, times, thumbnail };
}

test('adding 01 alongside 1 creates separate bilingual links and revisioned JPEG and Apple PNG files', async t => {
  const site = fixture(t);
  const first = sample('1');
  const second = { ...sample('01'), title: '春 & "风" <花> $&', title_en: 'Spring & "Wind" <Bloom> $&' };
  const original = await site.cover('1', '#a21631');
  const before = site.prepare([first]);
  const untouched = site.times('1', true);
  const added = await site.cover('01', '#1b40f0');
  const versions = site.prepare([first, second]);
  assert.deepEqual(site.times('1'), untouched);
  assert.deepEqual(site.read('public/works/1.png'), original);
  assert.deepEqual(site.read('public/works/01.png'), added);
  for (const [ext, format, size] of [['jpg', 'jpeg', 512], ['png', 'png', 180]]) {
    const existing = 'share-images/1.' + ext;
    assert.equal(versions[existing], before[existing]);
    assert.notEqual(versions[existing], versions['share-images/01.' + ext]);
    for (const id of ['1', '01']) {
      const key = 'share-images/' + id + '.' + ext;
      const bytes = site.read('public/' + key);
      const info = await sharp(bytes).metadata();
      assert.deepEqual([info.format, info.width, info.height], [format, size, size]);
      assert.equal(versions[key], digest(bytes));
    }
  }
  for (const root of [primary, pages]) {
    site.buildPages(root === pages);
    for (const [lang, name, desc] of [
      ['cn', '春 &amp; &quot;风&quot; &lt;花&gt; $&amp;', '蓝色 &amp; &quot;绿色&quot; &lt;春&gt;'],
      ['en', 'Spring &amp; &quot;Wind&quot; &lt;Bloom&gt; $&amp;', 'Blue &amp; &quot;Green&quot; &lt;Spring&gt;'],
    ]) {
      const html = site.html(lang, '01');
      const url = root + 'share/' + lang + '/01.html';
      const image = root + 'share-images/01.jpg?v=' + versions['share-images/01.jpg'];
      const icon = root + 'share-images/01.png?v=' + versions['share-images/01.png'];
      const title = name + ' · KOOG DESIGN';
      assert.ok(site.html(lang, '1').includes(root + 'share/' + lang + '/1.html'));
      assert.deepEqual([...html.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]), [title]);
      assert.doesNotMatch(html, /Original|original\.png|og-share\.jpg/);
      assert.ok(html.includes('src="' + new URL(root).pathname + 'assets/main.js"'));
      for (const [attribute, value] of [
        ['property="og:title"', title], ['name="twitter:title"', title],
        ['property="og:description"', desc], ['property="og:url"', url],
        ['property="og:image"', image], ['itemprop="image"', image], ['name="twitter:image"', image],
        ['rel="canonical"', url], ['rel="apple-touch-icon"', icon],
      ]) {
        const tags = html.match(/<(?:meta|link)\b[^>]*>/g).filter(tag => tag.includes(attribute));
        assert.equal(tags.length, 1, attribute + ' in ' + url);
        assert.ok(tags[0].includes((attribute.startsWith('rel=') ? 'href="' : 'content="') + value + '"'), tags[0]);
      }
    }
  }
});

test('renaming changes both pages without rewriting thumbnails, replacing a cover updates only its own images', async t => {
  const site = fixture(t);
  const work = sample('new-work');
  const other = sample('01');
  await site.cover(work.id, '#d76c21');
  await site.cover(other.id, '#2645ae');
  const initial = site.prepare([work, other]);
  site.buildPages();
  const oldPages = ['cn', 'en'].map(lang => site.html(lang, work.id));
  const times = site.times(work.id, true);
  const otherTimes = site.times(other.id, true);
  const renamed = { ...work, title: '新标题', title_en: 'New title' };
  assert.deepEqual(site.prepare([renamed, other]), initial);
  site.buildPages();
  assert.deepEqual(site.times(work.id), times);
  for (const [index, lang] of ['cn', 'en'].entries()) {
    const html = site.html(lang, work.id);
    assert.notEqual(html, oldPages[index]);
    assert.ok(html.includes('<title>' + (lang === 'cn' ? renamed.title : renamed.title_en) + ' · KOOG DESIGN</title>'));
  }
  const replacement = await site.cover(work.id, '#22bc92');
  const updated = site.prepare([renamed, other]);
  site.buildPages();
  assert.deepEqual(site.read('public/works/new-work.png'), replacement);
  assert.deepEqual(site.times(other.id), otherTimes);
  for (const ext of ['jpg', 'png']) {
    const key = 'share-images/new-work.' + ext;
    assert.notEqual(updated[key], initial[key]);
    assert.equal(updated[key], digest(site.read('public/' + key)));
    assert.equal(updated['share-images/01.' + ext], initial['share-images/01.' + ext]);
    for (const lang of ['cn', 'en']) {
      const html = site.html(lang, work.id);
      assert.ok(html.includes(primary + key + '?v=' + updated[key]));
      assert.ok(!html.includes(initial[key]));
    }
  }
});

test('a repeated build skips intact thumbnails and repairs missing or corrupt files', async t => {
  const site = fixture(t);
  const works = [sample('01'), sample('1')];
  await site.cover('01', '#b04488');
  await site.cover('1', '#55bfbb');
  const initial = site.prepare(works);
  const times = works.map(work => site.times(work.id, true));
  assert.deepEqual(site.prepare(works), initial);
  assert.deepEqual(works.map(work => site.times(work.id)), times);
  rmSync(site.thumbnail('01', 'png'));
  assert.deepEqual(site.prepare(works), initial);
  writeFileSync(site.thumbnail('01', 'jpg'), 'corrupt');
  assert.deepEqual(site.prepare(works), initial);
  assert.deepEqual(site.times('1'), times[1]);
});
