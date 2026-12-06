import { describe, expect, it } from 'vitest'
import { localizeRootUrls, pageHtml, relativeBase, staticRoutes } from '../scripts/static-pages.ts'

describe('static pages', () => {
  it('points each nested page back at the site root', () => {
    expect(relativeBase('')).toBe('./')
    expect(relativeBase('settings')).toBe('../')
    expect(relativeBase('collection/mdi')).toBe('../../')
  })

  it('writes a directory for every collection plus the fixed screens', () => {
    expect(staticRoutes(['mdi', 'NOT OK', 'carbon'])).toEqual([
      '',
      'settings',
      'bag',
      'collection/all',
      'collection/recent',
      'collection/mdi',
      'collection/carbon',
    ])
  })

  it('inserts a relative base and stops root URLs from ignoring it', () => {
    const shell = '<head><link rel="icon" href="/favicon.svg"><script type="module" src="./assets/app.js"></script></head>'
    const html = pageHtml(shell, 'collection/mdi')
    expect(html).toContain('<base href="../../">')
    expect(html).toContain('href="favicon.svg"')
    expect(html).not.toContain('href="/favicon.svg"')
    expect(html).toContain('src="./assets/app.js"')
  })

  it('leaves protocol-relative and already-relative URLs alone', () => {
    expect(localizeRootUrls('<a href="//cdn.example/a" src="./assets/a.js">')).toBe('<a href="//cdn.example/a" src="./assets/a.js">')
  })
})
