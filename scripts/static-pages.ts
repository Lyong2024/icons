import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** How many `../` segments a page needs to reach the site root. The root page uses `./`. */
export function relativeBase(route: string): string {
  const depth = route.split('/').filter(Boolean).length
  if (depth === 0)
    return './'
  return '../'.repeat(depth)
}

/** One directory per screen. Query strings stay on the collection page, so they are not separate files. */
export function staticRoutes(collectionIds: readonly string[]): string[] {
  const ids = collectionIds.filter(id => ID.test(id))
  return [
    '',
    'settings',
    'bag',
    'collection/all',
    'collection/recent',
    ...ids.map(id => `collection/${id}`),
  ]
}

/** Root-absolute URLs ignore <base>. Drop the leading slash so they resolve against it. */
export function localizeRootUrls(html: string): string {
  return html.replace(/(\s(?:href|src)=")\/(?!\/)/g, '$1')
}

export function pageHtml(shell: string, route: string): string {
  const base = `<base href="${relativeBase(route)}">`
  const localized = localizeRootUrls(shell)
  if (localized.includes('<base '))
    return localized.replace(/<base href="[^"]*">/, base)
  return localized.replace('<head>', `<head>\n    ${base}`)
}

function writePages(dist: string, shell: string, routes: readonly string[]) {
  for (const route of routes) {
    const html = pageHtml(shell, route)
    if (!route) {
      writeFileSync(path.join(dist, 'index.html'), html)
      continue
    }
    const dir = path.join(dist, ...route.split('/'))
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'index.html'), html)
  }
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const dist = path.join(root, 'dist')
  const shell = readFileSync(path.join(dist, 'index.html'), 'utf8')
  const index = JSON.parse(readFileSync(path.join(root, 'collections.json'), 'utf8')) as Record<string, unknown>
  const routes = staticRoutes(Object.keys(index))
  writePages(dist, shell, routes)
  console.log(`Wrote ${routes.length} static pages into ${dist}`)
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invoked)
  main()
