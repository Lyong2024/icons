// Edge runtime only. Do not import server/icon-svg-http.ts; it reads the filesystem.

interface EdgeContext {
  next: () => Response | Promise<Response>
  rewrite: (path: string) => Response | Promise<Response>
}

/** Send real icon SVGs to the function. Every other two-segment path stays on the SPA. */
export default function handler(request: Request, context: EdgeContext): Response | Promise<Response> {
  const url = new URL(request.url)
  const parts = url.pathname.split('/').filter(Boolean)
  const file = parts[1]
  if (parts.length !== 2 || !file?.toLowerCase().endsWith('.svg'))
    return context.next()
  return context.rewrite(`/.netlify/functions/icon-svg/${parts[0]}/${file}${url.search}`)
}

export const config = {
  path: '/:prefix/:name',
}
