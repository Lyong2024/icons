import type { IconifyJSON } from '@iconify/types'
import { getIconData, iconToSVG } from '@iconify/utils'

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGB = /^rgba?\(\s*\d{1,3}(?:\.\d+)?%?(?:\s*,\s*\d{1,3}(?:\.\d+)?%?){2}(?:\s*,\s*(?:(?:0|1)(?:\.\d+)?|0?\.\d+))?\s*\)$/i
const WORD = /^[a-z]{1,32}$/i

export interface IconSvgQuery {
  prefix: string
  name: string
  color?: string
  height?: number
}

export interface IconLicense {
  name?: string
  author?: string
  title?: string
  url?: string
}

/** Path segments after an optional `/.netlify/functions/icon-svg` prefix. */
export function iconSvgSegments(pathname: string): string[] {
  const parts = pathname.split('/').filter(Boolean)
  if (parts[0] === '.netlify' && parts[1] === 'functions' && parts[2] === 'icon-svg')
    return parts.slice(3)
  return parts
}

/** Pull prefix, name, color and height out of an icon URL. Anything else is not this route. */
export function parseIconSvgUrl(url: URL): IconSvgQuery | null {
  const pair = iconSvgSegments(url.pathname)
  if (pair.length !== 2)
    return null
  let [prefix, file] = pair
  if (!file.endsWith('.svg'))
    return null
  prefix = prefix.toLowerCase()
  const name = file.slice(0, -'.svg'.length).toLowerCase()
  if (!NAME.test(prefix) || !NAME.test(name) || prefix.length > 128 || name.length > 128)
    return null

  const colorRaw = url.searchParams.get('color')
  let color: string | undefined
  if (colorRaw != null && colorRaw !== '') {
    const value = colorRaw.trim()
    if (!HEX.test(value) && !RGB.test(value) && !WORD.test(value))
      return null
    color = value
  }

  const heightRaw = url.searchParams.get('height')
  let height: number | undefined
  if (heightRaw != null && heightRaw !== '') {
    if (!/^\d{1,4}$/.test(heightRaw))
      return null
    height = Number(heightRaw)
    if (height < 1 || height > 512)
      return null
  }

  return { prefix, name, color, height }
}

export function buildIconSvg(collection: IconifyJSON, name: string, options: { color?: string, height?: number, license?: IconLicense } = {}): string | null {
  const icon = getIconData(collection, name)
  if (!icon)
    return null
  const built = iconToSVG(icon, options.height
    ? { height: options.height }
    : {})
  const attrs = Object.entries(built.attributes)
    .filter((entry): entry is [string, string] => entry[1] != null)
    .map(([key, value]) => `${key}="${escapeAttr(String(value))}"`)
    .join(' ')
  let body = built.body
  if (options.color)
    body = body.replaceAll('currentColor', options.color)
  const comment = licenseComment(options.license)
  return `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${comment}${body}</svg>`
}

export function licenseComment(license: IconLicense | undefined): string {
  if (!license?.name && !license?.title)
    return ''
  let text = `Icon from ${license.name || 'this set'}`
  if (license.author)
    text += ` by ${license.author}`
  if (license.title)
    text += ` - ${license.title}`
  if (license.url)
    text += ` (${license.url})`
  return `<!-- ${text.replaceAll('--', '')} -->`
}

function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
}
