import type { Plugin } from 'vite'
import { renderIconSvg } from './icon-svg-http.ts'

/** Serve /{prefix}/{name}.svg from the local icon snapshot during dev and preview. */
export function iconSvgPlugin(): Plugin {
  return {
    name: 'icon-svg',
    configureServer(server) {
      server.middlewares.use(attach(server.config.root))
    },
    configurePreviewServer(server) {
      server.middlewares.use(attach(server.config.root))
    },
  }
}

function attach(root: string) {
  return (req: { url?: string, method?: string }, res: { statusCode: number, setHeader: (name: string, value: string) => void, end: (body?: string) => void }, next: () => void) => {
    const url = req.url || ''
    if (!url.includes('.svg'))
      return next()
    const request = new Request(new URL(url, 'http://icons.local'), { method: req.method })
    renderIconSvg(request, root).then(async (response) => {
      if (response.status === 404 && (await response.clone().text()) === 'Not found')
        return next()
      res.statusCode = response.status
      response.headers.forEach((value, key) => res.setHeader(key, value))
      res.end(await response.text())
    }).catch((error: unknown) => {
      res.statusCode = 500
      res.setHeader('content-type', 'text/plain; charset=utf-8')
      res.end(error instanceof Error
        ? error.message
        : 'Icon render failed')
    })
  }
}
