import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import type { HtmlTagDescriptor, Plugin } from 'vite'

// Portrait CSS dimensions and scale. iOS needs a PNG at the actual pixel size.
const screens = [
  [320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3],
  [414, 896, 2], [414, 896, 3], [360, 780, 3], [390, 844, 3],
  [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3],
  [440, 956, 3], [420, 912, 3],
  [744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2],
  [834, 1112, 2], [834, 1194, 2], [834, 1210, 2], [1024, 1366, 2],
  [1032, 1376, 2],
]

// iOS displays a static PNG while WebKit starts. Render only the opening
// star and its halo, at the exact size of the inline SVG in index.html.
function firstFrame() {
  const svg = readFileSync('src/assets/koog-opening.svg', 'utf8')
  const halo = svg.match(/<radialGradient id="koog-halo"[\s\S]*?<\/radialGradient>/)?.[0]
  const star = svg.match(/<g class="star">[\s\S]*?<\/g>/)?.[0]
  if (!halo || !star) throw new Error('Opening SVG is missing the launch star or halo')
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 640">
    <defs>${halo}</defs>${star}</svg>`)
}

export function launchScreens(base: string): Plugin {
  const files = new Map<string, Buffer>()
  const links: HtmlTagDescriptor[] = []
  let build = false
  return {
    name: 'koog-apple-launch-screens',
    configResolved(config) { build = config.command === 'build' },
    async buildStart() {
      if (!files.size) {
        const frame = firstFrame()
        for (const [w, h, scale] of screens) {
          // iOS 27 can use the Safari viewport height when choosing a launch
          // image (WebKit 326500). Only disambiguate shared width/scale pairs.
          const ambiguous = screens.some(([width, height, ratio]) =>
            width === w && ratio === scale && height !== h)
          const heightQuery = ambiguous ? ` and (device-height: ${h}px)` : ''
          const device = `(device-width: ${w}px)${heightQuery} and (-webkit-device-pixel-ratio: ${scale})`
          for (const orientation of ['portrait', 'landscape']) {
            const [width, height] = orientation === 'portrait' ? [w * scale, h * scale] : [h * scale, w * scale]
            const path = `startup/${width}x${height}-star-dark.png`
            const size = Math.round(Math.min(width * .2963, height * .16667))
            const mark = await sharp(frame).resize(size).png().toBuffer()
            const data = await sharp({ create: { width, height, channels: 3, background: '#000000' } })
              .composite([{input: mark, gravity: 'centre'}])
              .png({ palette: true, colours: 32, dither: 0, compressionLevel: 9 }).toBuffer()
            files.set(path, data)
            const version = createHash('sha256').update(data).digest('hex').slice(0, 12)
            const media = `${device} and (orientation: ${orientation})`
            links.push({ tag: 'link', attrs: {
              rel: 'apple-touch-startup-image', media, href: `${base}${path}?v=${version}`,
            }, injectTo: 'head' })
          }
        }
      }
      if (build) {
        for (const [fileName, source] of files) this.emitFile({ type: 'asset', fileName, source })
      }
    },
    transformIndexHtml() { return links },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const data = files.get((req.url || '').split('?')[0].slice(base.length))
        if (!data) return next()
        res.setHeader('Content-Type', 'image/png')
        res.end(data)
      })
    },
  }
}
