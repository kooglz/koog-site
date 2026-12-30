import { createHash } from 'node:crypto'
import sharp from 'sharp'
import type { HtmlTagDescriptor, Plugin } from 'vite'

const light = '#fafbfd'
const dark = '#000000'
// One stable manifest. Clients without dark overrides get the light canvas.
export const launchColors = {
  background_color: light,
  theme_color: light,
  color_scheme_dark: { background_color: dark, theme_color: dark },
}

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

// The first frame is empty. A one-bit solid palette keeps each file around
// half a kilobyte and avoids flashing a second logo before the animated mark.
export function launchScreens(base: string): Plugin {
  const files = new Map<string, Buffer>()
  const links: HtmlTagDescriptor[] = []
  let build = false
  return {
    name: 'koog-apple-launch-screens',
    configResolved(config) { build = config.command === 'build' },
    async buildStart() {
      if (!files.size) {
        for (const [w, h, scale] of screens) {
          const device = `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${scale})`
          for (const orientation of ['portrait', 'landscape']) {
            const [width, height] = orientation === 'portrait' ? [w * scale, h * scale] : [h * scale, w * scale]
            for (const [scheme, background] of Object.entries({ light, dark })) {
              const path = `startup/${width}x${height}-${scheme}.png`
              const data = await sharp({ create: { width, height, channels: 3, background } })
                .png({ palette: true, colours: 2, dither: 0, compressionLevel: 9 }).toBuffer()
              files.set(path, data)
              const version = createHash('sha256').update(data).digest('hex').slice(0, 12)
              const media = `${device} and (orientation: ${orientation}) and (prefers-color-scheme: ${scheme})`
              links.push({ tag: 'link', attrs: {
                rel: 'apple-touch-startup-image', media, href: `${base}${path}?v=${version}`,
              }, injectTo: 'head' })
            }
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
