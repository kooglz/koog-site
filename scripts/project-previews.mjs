// The social image and the Apple icon are derivatives only. Never rewrite the cover.
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import sharp from 'sharp';

const { works } = JSON.parse(readFileSync('public/content/works.json', 'utf8'));
const digest = data => createHash('sha256').update(data).digest('hex').slice(0, 12);
const directory = 'public/share-images';
const manifest = 'src/generated/share-sources.json';
const ids = new Set();
for (const { id } of works) {
  if ((typeof id !== 'string' && typeof id !== 'number') ||
      !/^[a-zA-Z0-9_-]+$/.test(String(id)) || ids.has(String(id))) throw Error('Invalid project ID: ' + id);
  ids.add(String(id));
}

async function previews() {
  mkdirSync(directory, {recursive:true});
  mkdirSync('src/generated', {recursive:true});
  const previous = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {};
  const records = Object.create(null);
  for (const { id, image } of works) {
    const file = resolve('public', image.split(/[?#]/)[0].replace(/^\/+/, ''));
    if (!file.startsWith(resolve('public') + sep)) throw Error('Invalid project cover: ' + image);
    const input = readFileSync(file);
    const source = digest(input);
    const jpg = directory + '/' + id + '.jpg';
    const png = directory + '/' + id + '.png';
    const old = previous[id];
    if (old?.source === source && existsSync(jpg) && existsSync(png)
      && old.jpg === digest(readFileSync(jpg)) && old.png === digest(readFileSync(png))) {
      records[id] = old;
      continue;
    }
    // Frame a tall poster intact. Extend its own colours into the side margins.
    const cover = sharp(input).rotate().flatten({background:'#fff'});
    const inset = await cover.clone().resize(512,512,{fit:'inside'}).png().toBuffer();
    const square = await cover.clone().resize(512,512).blur(20)
      .composite([{input:inset,gravity:'centre'}]).png().toBuffer();
    await sharp(square).jpeg({quality:82,mozjpeg:true}).toFile(jpg);
    await sharp(square).resize(180).png({compressionLevel:9,adaptiveFiltering:true}).toFile(png);
    records[id] = {source,jpg:digest(readFileSync(jpg)),png:digest(readFileSync(png))};
  }
  writeFileSync(manifest, JSON.stringify(records,null,2)+'\n');
}

const escape = text => String(text).replaceAll('&','&amp;').replaceAll('"','&quot;')
  .replaceAll('<','&lt;').replaceAll('>','&gt;');

function pages() {
  // Build after Vite: crawlers get HTML immediately, browsers run the same SPA.
  // Keep entry pages out of the artwork precache.
  const shell = readFileSync('dist/index.html','utf8');
  const root = process.env.GITHUB_PAGES === 'true'
    ? 'https://kooglz.github.io/koog-site/' : 'https://www.koogdesign.top/';
  const versions = JSON.parse(readFileSync('src/generated/media-revisions.json','utf8'));
  const asset = path => {
    if (!versions[path]) throw Error('Missing share preview: '+path);
    return root+path+'?v='+versions[path];
  };
  for (const lang of ['cn','en']) {
    const folder = 'share/'+lang+'/';
    mkdirSync('dist/'+folder,{recursive:true});
    for (const work of works) {
      const name = escape(lang==='cn' ? work.title : work.title_en);
      const title = name+' · KOOG DESIGN';
      const desc = escape((lang==='cn' ? work.description : work.description_en) || '');
      const path = folder + work.id + '.html';
      const url = root+path;
      const image = asset('share-images/'+work.id+'.jpg');
      const icon = asset('share-images/'+work.id+'.png');
      const tags = [
        '<title>'+title+'</title>',
        ...Object.entries({description:desc,'apple-mobile-web-app-title':name,
          'twitter:title':title,'twitter:description':desc,'twitter:image':image,'twitter:image:alt':name,
        }).map(([k,v])=>'<meta name="'+k+'" content="'+v+'">'),
        ...Object.entries({'og:title':title,'og:description':desc,'og:url':url,'og:type':'article',
          'og:locale':lang==='cn'?'zh_CN':'en_US','og:site_name':'KOOG DESIGN',
          'og:image':image,'og:image:width':512,'og:image:height':512,'og:image:type':'image/jpeg','og:image:alt':name,
        }).map(([k,v])=>'<meta property="'+k+'" content="'+v+'">'),
        '<meta itemprop="name" content="'+title+'">',
        '<meta itemprop="description" content="'+desc+'">',
        '<meta itemprop="image" content="'+image+'">',
        '<link rel="canonical" href="'+url+'">',
        '<link rel="image_src" href="'+image+'">',
        '<link rel="apple-touch-icon" sizes="180x180" href="'+icon+'">',
        '<link rel="apple-touch-icon-precomposed" href="'+icon+'">',
        '<link rel="icon" type="image/png" sizes="180x180" href="'+icon+'">',
      ];
      const html = shell
        .replace(/<meta (?:property="og:[^"]+"|itemprop="[^"]+"|name="(?:twitter:(?:title|description|image(?::alt)?)|apple-mobile-web-app-title|description)")[^>]*>/gi,'')
        .replace(/<link rel="(?:icon|apple-touch-icon(?:-precomposed)?|mask-icon|image_src|canonical)"[^>]*>/gi,'')
        .replace('<html lang="zh-CN">','<html lang="'+(lang==='cn'?'zh-CN':'en')+'">')
        .replace(/<title>.*?<\/title>/,'')
        .replace(/<head>(?:\s*<meta charset=[^>]*>)?/i, start => start+'\n    '+tags.join('\n    '))
        .replace('<body>',()=>'<body>\n    <img data-share-cover hidden loading="lazy" alt="" width="512" height="512" src="'+image+'">');
      if (!html.includes('<title>'+title+'</title>') || html.includes('og-share.jpg')) throw Error('Invalid share page '+path);
      writeFileSync('dist/'+path,html);
    }
  }
  console.log('Generated '+works.length*2+' bilingual project entry pages.');
}

if (process.argv[2] === 'images') await previews();
else if (process.argv[2] === 'pages') pages();
else throw Error('Expected images or pages');
