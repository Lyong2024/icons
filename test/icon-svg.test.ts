import type { IconifyJSON } from '@iconify/types'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderIconSvg, repoRoot } from '../server/icon-svg-http.ts'
import { buildIconSvg, parseIconSvgUrl } from '../server/icon-svg.ts'

const fixture: IconifyJSON = {
  prefix: 'demo',
  icons: {
    home: {
      body: '<path fill="currentColor" d="M1 1h2"/>',
      width: 24,
      height: 24,
    },
  },
  aliases: {
    house: { parent: 'home' },
  },
}

const roots: string[] = []

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => {
    throw new Error('icon svg tests must not use the network')
  }))
})

afterEach(async () => {
  vi.unstubAllGlobals()
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })))
})

async function fixtureRoot(files: Record<string, unknown>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'icon-svg-'))
  roots.push(root)
  for (const [rel, data] of Object.entries(files)) {
    const file = join(root, rel)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify(data))
  }
  return root
}

describe('parseIconSvgUrl', () => {
  it('reads a public icon path', () => {
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/home.svg'))).toEqual({
      prefix: 'mdi',
      name: 'home',
    })
  })

  it('accepts color and height', () => {
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/home.svg?color=%23ff0000&height=48'))).toMatchObject({
      color: '#ff0000',
      height: 48,
    })
  })

  it('accepts an rgba alpha of 1.0', () => {
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/home.svg?color=rgba(255%2C0%2C0%2C1.0)'))).toMatchObject({
      color: 'rgba(255,0,0,1.0)',
    })
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/home.svg?color=rgba(255%2C0%2C0%2C0.5)'))).toMatchObject({
      color: 'rgba(255,0,0,0.5)',
    })
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/home.svg?color=url(https%3A%2F%2Fevil.test)'))).toBeNull()
  })

  it('rejects a dotted name and markup in the query', () => {
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/ho.me.svg'))).toBeNull()
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/home.svg?color=%22%3E%3Cscript%3E'))).toBeNull()
    expect(parseIconSvgUrl(new URL('http://icons.local/mdi/home.svg?height=9999'))).toBeNull()
    expect(parseIconSvgUrl(new URL('http://icons.local/favicon.svg'))).toBeNull()
  })
})

describe('buildIconSvg', () => {
  it('resolves an alias and writes the license comment', () => {
    const svg = buildIconSvg(fixture, 'house', {
      license: {
        name: 'Demo',
        author: 'Ada',
        title: 'MIT',
        url: 'https://example.com/license',
      },
    })
    expect(svg).toContain('<svg')
    expect(svg).toContain('<path')
    expect(svg).toContain('MIT')
    expect(svg).toContain('Ada')
  })

  it('replaces currentColor only with an allowed color', () => {
    const svg = buildIconSvg(fixture, 'home', { color: '#ff0000', height: 32 })
    expect(svg).toContain('fill="#ff0000"')
    expect(svg).toContain('height="32"')
    expect(svg).not.toContain('currentColor')
  })
})

describe('renderIconSvg', () => {
  it('serves mdi:home from the snapshot', async () => {
    const response = await renderIconSvg(new Request('http://icons.local/mdi/home.svg'), repoRoot())
    const body = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('image/svg+xml')
    expect(response.headers.get('x-icon-license')).toMatch(/Apache/i)
    expect(body.startsWith('<svg')).toBe(true)
    expect(body).toContain('Apache')
  })

  it('404s an unknown name', async () => {
    const response = await renderIconSvg(new Request('http://icons.local/mdi/this-icon-does-not-exist.svg'), repoRoot())
    expect(response.status).toBe(404)
  })

  it('returns 400 for an invalid height on the function path', async () => {
    const message = 'Invalid icon URL. Use /{prefix}/{name}.svg'
    const direct = await renderIconSvg(new Request('http://icons.local/mdi/home.svg?height=9999'), repoRoot())
    const proxied = await renderIconSvg(new Request('http://icons.local/.netlify/functions/icon-svg/mdi/home.svg?height=9999'), repoRoot())
    expect(direct.status).toBe(400)
    expect(proxied.status).toBe(400)
    expect(await direct.text()).toBe(message)
    expect(await proxied.text()).toBe(message)
  })

  it('returns svg when the author name contains ł', async () => {
    const root = await fixtureRoot({
      'json/pawel.json': {
        ...fixture,
        prefix: 'pawel',
      },
      'collections.json': {
        pawel: {
          name: 'Tabler Icons',
          author: { name: 'Paweł Kuna' },
          license: { title: 'MIT', url: 'https://example.com/mit' },
        },
      },
    })
    const response = await renderIconSvg(new Request('http://icons.local/pawel/home.svg'), root)
    const body = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('image/svg+xml')
    expect(response.headers.get('x-icon-license')).toBe('MIT')
    expect(response.headers.get('x-icon-comment')).toBeNull()
    expect(body).toContain('Paweł')
    expect(body).toContain('MIT')
  })

  it('resolves a title from an array-shaped license table', async () => {
    const root = await fixtureRoot({
      'json/demo.json': fixture,
      'collections.json': [
        {
          id: 'demo',
          name: 'Demo',
          author: 'Ada',
          license: 'MIT',
          licenseUrl: 'https://example.com/license',
        },
      ],
    })
    const response = await renderIconSvg(new Request('http://icons.local/demo/home.svg'), root)
    const body = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get('x-icon-license')).toBe('MIT')
    expect(response.headers.get('x-icon-license-url')).toBe('https://example.com/license')
    expect(body).toContain('Ada')
    expect(body).toContain('MIT')
  })

  it('does not skip a collection file that is not valid json', async () => {
    const root = await fixtureRoot({
      'json/demo.json': fixture,
      'public/collections/demo.json': fixture,
    })
    await writeFile(join(root, 'json', 'demo.json'), '{')
    await expect(renderIconSvg(new Request('http://icons.local/demo/home.svg'), root)).rejects.toThrow(SyntaxError)
  })

  it('fetches a published collection when local files are missing', async () => {
    const root = await fixtureRoot({})
    const calls: string[] = []
    vi.stubGlobal('fetch', vi.fn((input: unknown) => {
      const url = input instanceof URL
        ? input.href
        : input instanceof Request
          ? input.url
          : String(input)
      calls.push(url)
      if (url.endsWith('/collections/demo.json')) {
        return Promise.resolve(new Response(JSON.stringify(fixture), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }))
      }
      if (url.endsWith('/collections.json')) {
        return Promise.resolve(new Response(JSON.stringify([
          {
            id: 'demo',
            name: 'Demo',
            author: 'Ada',
            license: 'ISC',
            licenseUrl: 'https://example.com/isc',
          },
        ]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }))
      }
      return Promise.resolve(new Response('missing', { status: 404 }))
    }))
    const response = await renderIconSvg(new Request('http://icons.local/demo/home.svg'), root)
    const body = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get('x-icon-license')).toBe('ISC')
    expect(body).toContain('Ada')
    expect(calls.length).toBeGreaterThan(0)
    expect(calls.every(url => !url.includes('.svg'))).toBe(true)
  })
})
