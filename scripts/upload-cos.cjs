const COS = require('cos-nodejs-sdk-v5');
const fs = require('fs');
const path = require('path');
const { createHash } = require('node:crypto');
const { refresh } = require('./purge-cdn.cjs');

// 检查环境变量
const { SECRET_ID, SECRET_KEY, BUCKET, REGION } = process.env;
if (!SECRET_ID || !SECRET_KEY || !BUCKET || !REGION) {
  console.error('Missing required environment variables: SECRET_ID, SECRET_KEY, BUCKET, REGION');
  process.exit(1);
}

// 初始化 COS 实例
const cos = new COS({
  SecretId: SECRET_ID,
  SecretKey: SECRET_KEY,
});

// 遍历目录获取所有文件
function getAllFiles(dirPath, arrayOfFiles) {
  const files = fs.readdirSync(dirPath);
  arrayOfFiles = arrayOfFiles || [];

  files.forEach(function(file) {
    if (fs.statSync(dirPath + "/" + file).isDirectory()) {
      arrayOfFiles = getAllFiles(dirPath + "/" + file, arrayOfFiles);
    } else {
      arrayOfFiles.push(path.join(dirPath, "/", file));
    }
  });

  return arrayOfFiles;
}

// 简单的 MIME 类型映射
function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.webp': 'image/webp',
    '.mp4': 'video/mp4',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.eot': 'application/vnd.ms-fontobject',
    '.otf': 'font/otf',
    '.txt': 'text/plain',
    '.xml': 'text/xml',
    '.yml': 'text/yaml',
    '.pdf': 'application/pdf',
    '.zip': 'application/zip'
  };
  return mimeTypes[ext] || 'application/octet-stream';
}

// The website uses single-part PUTs. Keep the existing COS object (including
// Last-Modified and its CDN lifetime) when both size and content match.
async function listMedia() {
  const media = new Map();
  let marker;
  do {
    const page = await cos.getBucket({ Bucket: BUCKET, Region: REGION, Marker: marker, MaxKeys: 1000 });
    for (const object of page.Contents) {
      if (getMimeType(object.Key).startsWith('image/')) media.set(object.Key, object);
    }
    if (String(page.IsTruncated) !== 'true') break;
    if (!page.NextMarker || page.NextMarker === marker) throw Error('Missing COS continuation marker');
    marker = page.NextMarker;
  } while (marker);
  return media;
}

function unchangedMedia(file, object) {
  if (!object || Number(object.Size) !== fs.statSync(file).size) return false;
  const etag = String(object.ETag).replaceAll('"', '').toLowerCase();
  return /^[a-f0-9]{32}$/.test(etag) && createHash('md5').update(fs.readFileSync(file)).digest('hex') === etag;
}

// 上传文件
async function uploadFiles() {
  const distPath = path.resolve(__dirname, '../dist');
  if (!fs.existsSync(distPath)) {
    console.error('Dist directory not found!');
    process.exit(1);
  }

  // Publish dependent assets first, then content and HTML, and activate the new worker last.
  const rank = file => {
    const key = path.relative(distPath, file).replace(/\\/g, '/');
    // Keep the PWA shell and its worker adjacent, after all project share pages.
    if (key === 'sw.js') return 5;
    if (key === 'index.html') return 4;
    if (key.endsWith('.html')) return 3;
    if (key.startsWith('content/') || key.endsWith('.webmanifest')) return 2;
    return 1;
  };
  const files = getAllFiles(distPath).sort((a,b) => rank(a)-rank(b));
  console.log(`Found ${files.length} files to upload...`);
  const media = await listMedia();
  const changedIcons = [];

  let successCount = 0;
  let retainedCount = 0;
  let failCount = 0;

  for (const filePath of files) {
    // The worker also warms unversioned paths. Retire just the changed icon
    // and launch URLs before publishing a shell that would cache old bytes.
    if (rank(filePath) > 1 && changedIcons.length) {
      while (changedIcons.length) await refresh(changedIcons.splice(0, 100));
    }
    // 计算相对路径作为 Key
    const key = path.relative(distPath, filePath).replace(/\\/g, '/'); // Windows 路径兼容
    const mimeType = getMimeType(filePath);
    
    try {
      if (unchangedMedia(filePath, media.get(key))) {
        retainedCount++;
        continue;
      }
      const putObjectParams = {
        Bucket: BUCKET,
        Region: REGION,
        Key: key,
        Body: fs.createReadStream(filePath),
        ContentType: mimeType,
        CacheControl: key.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=2592000',
      };

      // Apple touch icons and social cards are linked with an explicit image format.
      if (key.startsWith('share-images/')) putObjectParams.CacheControl += ', no-transform';

      // 强制让浏览器/微信在线显示 HTML，而不是下载
      if (mimeType === 'text/html') {
        putObjectParams.ContentDisposition = 'inline';
        putObjectParams.CacheControl = 'no-cache, no-store, must-revalidate'; // 避免缓存导致测试不准
      }

      if (key === 'sw.js' || key === 'sw-upgrade.js' || key === 'registerSW.js' || key.startsWith('admin/') || key.startsWith('content/') || key.endsWith('.webmanifest')) {
        putObjectParams.CacheControl = 'no-cache, no-store, must-revalidate';
      }
      // Never activate an entrypoint after any dependency failed to upload.
      if (failCount > 0 && rank(filePath) > 1) throw new Error('Skipping entrypoint because an earlier upload failed');

      await new Promise((resolve, reject) => {
        cos.putObject(putObjectParams, function(err, data) {
          if (err) reject(err);
          else resolve(data);
        });
      });
      console.log(`✅ Uploaded: ${key} (${mimeType})`);
      if (/^(?:icons\/|startup\/|apple-touch-icon(?:-precomposed)?\.png$|favicon\.ico$|koog-glass\.svg$|new-logo\.png$)/.test(key)) {
        changedIcons.push('/' + key);
      }
      successCount++;
    } catch (err) {
      console.error(`❌ Failed: ${key}`, err);
      failCount++;
    }
  }

  console.log('-----------------------------------');
  console.log(`Upload finished. Success: ${successCount}, Failed: ${failCount}, Unchanged images retained: ${retainedCount}`);
  
  if (failCount > 0) process.exit(1);
}

uploadFiles().catch(error => {
  console.error('COS preflight failed before upload:', error.code || error.message);
  process.exitCode = 1;
});
