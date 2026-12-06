export const isVSCode = location.protocol === 'vscode-webview:'
export const isLocalMode = isVSCode

/** Directory of this deployment, with no trailing slash. Empty when the site is at the host root. */
export function publishedPrefix(): string {
  if (typeof document === 'undefined')
    return ''
  const href = document.querySelector('base')?.getAttribute('href')
  if (!href)
    return ''
  const path = new URL(href, location.href).pathname
  if (path === '/')
    return ''
  if (path.endsWith('/'))
    return path.slice(0, -1)
  return path
}

const prefix = publishedPrefix()

function historyBase(): string {
  if (isVSCode)
    return window.baseURI || '/'
  if (!prefix)
    return '/'
  return `${prefix}/`
}

export const basePath = historyBase()
export const staticPath = isVSCode ? window.staticURI : prefix
