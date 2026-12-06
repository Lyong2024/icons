import type { IconifyJSON } from '@iconify/types'
import type { IconLicense } from './icon-svg.ts'
import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildIconSvg, iconSvgSegments, licenseComment, parseIconSvgUrl } from './icon-svg.ts'

/** This file lives in `server/`, so the repo root is its parent. */
export function repoRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '..')
}

const collections = new Map<string, IconifyJSON>()
const MAX_COLLECTIONS = 2
const licenseCache = new Map<string, Record<string, IconLicense>>()
const licenseLoading = new Map<string, Promise<Record<string, IconLicense>>>()

/** Stops a published-file fetch from calling this route again. */
const LOOKUP = 'x-icon-svg-lookup'

async function readJson(root: string, prefix: string, request: Request): Promise<IconifyJSON | null> {
  const key = `${root}\0${prefix}`
  const cached = collections.get(key)
  if (cached) {
    collections.delete(key)
    collections.set(key, cached)
    return cached
  }
  const data = await loadCollection(root, prefix, request)
  if (!data)
    return null
  collections.set(key, data)
  while (collections.size > MAX_COLLECTIONS) {
    const oldest = collections.keys().next().value
    if (oldest)
      collections.delete(oldest)
  }
  return data
}

async function loadCollection(root: string, prefix: string, request: Request): Promise<IconifyJSON | null> {
  for (const file of [
    join(root, 'json', `${prefix}.json`),
    join(root, 'public', 'collections', `${prefix}.json`),
    join(root, 'dist', 'collections', `${prefix}.json`),
    join(root, 'collections', `${prefix}.json`),
  ]) {
    const data = await readLocalJson(file)
    if (data !== undefined)
      return data as IconifyJSON
  }
  const remote = await fetchPublishedJson(request, `/collections/${prefix}.json`)
  if (remote === undefined)
    return null
  return remote as IconifyJSON
}

function licenseTable(root: string, request: Request): Promise<Record<string, IconLicense>> {
  const cached = licenseCache.get(root)
  if (cached)
    return Promise.resolve(cached)
  const pending = licenseLoading.get(root)
  if (pending)
    return pending
  const loading = loadLicenseTable(root, request).then((table) => {
    licenseLoading.delete(root)
    if (!table)
      return {}
    licenseCache.set(root, table)
    return table
  }, (error: unknown) => {
    licenseLoading.delete(root)
    throw error
  })
  licenseLoading.set(root, loading)
  return loading
}

async function loadLicenseTable(root: string, request: Request): Promise<Record<string, IconLicense> | undefined> {
  for (const file of [
    join(root, 'collections.json'),
    join(root, 'public', 'collections.json'),
    join(root, 'dist', 'collections.json'),
  ]) {
    const data = await readLocalJson(file)
    if (data !== undefined)
      return normalizeLicenses(data)
  }
  const remote = await fetchPublishedJson(request, '/collections.json')
  if (remote === undefined)
    return undefined
  return normalizeLicenses(remote)
}

/** Missing files are undefined. Any other read or parse error fails the request. */
async function readLocalJson(file: string): Promise<unknown> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  }
  catch (error) {
    if (isEnoent(error))
      return undefined
    throw error
  }
  return JSON.parse(text) as unknown
}

function isEnoent(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error as { code?: unknown }).code === 'ENOENT'
}

/**
 * Read a static JSON file from this site when the function bundle does not contain it.
 * Only http(s) origins. Never request the icon SVG; that calls this route again.
 */
async function fetchPublishedJson(request: Request, pathname: string): Promise<unknown> {
  if (request.headers.get(LOOKUP) === '1')
    return undefined
  if (!pathname.startsWith('/') || pathname.toLowerCase().endsWith('.svg'))
    return undefined
  let incoming: URL
  try {
    incoming = new URL(request.url)
  }
  catch {
    return undefined
  }
  if (incoming.protocol !== 'http:' && incoming.protocol !== 'https:')
    return undefined
  const target = new URL(pathname, incoming.origin)
  if (target.origin !== incoming.origin || target.pathname === incoming.pathname)
    return undefined
  if (target.pathname.toLowerCase().endsWith('.svg'))
    return undefined
  const response = await fetch(target, {
    redirect: 'manual',
    headers: {
      accept: 'application/json',
      [LOOKUP]: '1',
    },
  })
  if (!response.ok)
    return undefined
  // A missing file falls through to the SPA, which is HTML with status 200.
  const type = response.headers.get('content-type') || ''
  if (!/json/i.test(type))
    return undefined
  return await response.json() as unknown
}

function normalizeLicenses(data: unknown): Record<string, IconLicense> {
  const table: Record<string, IconLicense> = {}
  if (Array.isArray(data)) {
    for (const entry of data) {
      if (!isRecord(entry))
        continue
      const id = asString(entry.id)
      if (id)
        table[id] = licenseFrom(entry)
    }
    return table
  }
  if (isRecord(data)) {
    for (const [prefix, entry] of Object.entries(data)) {
      if (isRecord(entry))
        table[prefix] = licenseFrom(entry)
    }
  }
  return table
}

function licenseFrom(entry: Record<string, unknown>): IconLicense {
  return {
    name: asString(entry.name),
    author: personName(entry.author),
    title: licenseTitle(entry.license),
    url: licenseUrl(entry),
  }
}

function personName(value: unknown): string | undefined {
  if (typeof value === 'string')
    return value
  if (isRecord(value))
    return asString(value.name)
  return undefined
}

function licenseTitle(value: unknown): string | undefined {
  if (typeof value === 'string')
    return value
  if (isRecord(value))
    return asString(value.title)
  return undefined
}

function licenseUrl(entry: Record<string, unknown>): string | undefined {
  if (isRecord(entry.license))
    return asString(entry.license.url) || asString(entry.licenseUrl)
  return asString(entry.licenseUrl)
}

function asString(value: unknown): string | undefined {
  if (typeof value !== 'string')
    return undefined
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export async function renderIconSvg(request: Request, root = repoRoot()): Promise<Response> {
  const url = new URL(request.url)
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: cors(),
    })
  }
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return text(405, 'Method not allowed')

  const query = parseIconSvgUrl(url)
  if (!query) {
    const pair = iconSvgSegments(url.pathname)
    if (pair.length === 2 && pair[1]?.endsWith('.svg'))
      return text(400, 'Invalid icon URL. Use /{prefix}/{name}.svg')
    return text(404, 'Not found')
  }

  const collection = await readJson(root, query.prefix, request)
  if (!collection)
    return text(404, `Unknown collection "${query.prefix}". See /collections.json`)

  const table = await licenseTable(root, request)
  const info = table[query.prefix]
  const license: IconLicense = {
    name: info?.name,
    author: info?.author,
    title: info?.title,
    url: info?.url,
  }
  const svg = buildIconSvg(collection, query.name, {
    color: query.color,
    height: query.height,
    license,
  })
  if (!svg)
    return text(404, `Unknown icon "${query.prefix}:${query.name}". See /collections/${query.prefix}-meta.json`)

  return new Response(request.method === 'HEAD'
    ? null
    : svg, {
    status: 200,
    headers: {
      ...cors(),
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': 'public, max-age=604800',
      ...licenseHeaders(license),
    },
  })
}

/** Fetch header values must be Latin-1. The SVG body keeps the original UTF-8 comment. */
function licenseHeaders(license: IconLicense): Record<string, string> {
  const headers: Record<string, string> = {}
  const fields: Record<string, string> = {
    'x-icon-license': license.title || '',
    'x-icon-license-url': license.url || '',
    'x-icon-comment': licenseComment(license),
  }
  for (const [name, value] of Object.entries(fields)) {
    if (isLatin1(value))
      headers[name] = value
  }
  return headers
}

function isLatin1(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    if (value.charCodeAt(i) > 0xFF)
      return false
  }
  return true
}

function cors(): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, HEAD, OPTIONS',
  }
}

function text(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: {
      ...cors(),
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  })
}
