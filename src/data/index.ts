import type { IconifyJSON } from 'iconify-icon'
import { notNullish } from '@antfu/utils'
import { AsyncFzf } from 'fzf'
import { addCollection } from 'iconify-icon'
import { isLocalMode, staticPath } from '../env'
import { loadCollection, saveCollection } from '../store/indexedDB'
import {
  favoritedCollectionIds,
  isExcludedCollection,
  recentCollectionIds,
} from '../store/localstorage'
import { inProgress, progressMessage } from '../store/progress'
import infoJSON from './collections-info.json'
import { getVariantCategories } from './variant-category'

export const specialTabs = ['all', 'recent']

export type PresentType = 'favorite' | 'recent' | 'normal'

export interface CollectionInfo {
  id: string
  name: string
  author?: { name: string, url: string }
  license?: { title: string, url: string }
  url?: string
  sampleIcons?: string[]
  category?: string
  palette?: string
  total?: number
  prepacked?: IconifyJSON
  /**
   * The icon set was deprecated and is no longer available
   */
  hidden?: boolean
}

export interface CollectionMeta extends CollectionInfo {
  icons: string[]
  categories?: Record<string, string[]>
  variants?: Record<string, string[]>
}

const loadedMeta = ref<CollectionMeta[]>([])
const installed = ref<string[]>([])

export const collections = infoJSON.map(c => Object.freeze(c as any as CollectionInfo))
export const enabledCollections = computed(() => collections.filter(c => !isExcludedCollection(c)))

export const categories = Array.from(new Set(collections.map(i => i.category).filter(notNullish)))

export const categorySearch = ref('')

const fzf = new AsyncFzf(collections, {
  casing: 'case-insensitive',
  fuzzy: 'v1',
  selector: v => `${v.name} ${v.id} ${v.category} ${v.author?.name}`,
})

export const filteredCollections = ref<CollectionInfo[]>(enabledCollections.value)

watch([categorySearch, enabledCollections], ([q]) => {
  if (!q) {
    filteredCollections.value = enabledCollections.value
  }
  else {
    fzf.find(q).then((result) => {
      filteredCollections.value = result.map(i => i.item)
    }).catch(() => {
      // The search is canceled
    })
  }
})

function indexMap(ids: string[]) {
  return new Map(ids.map((id, index) => [id, index]))
}

const favoritedIndex = computed(() => indexMap(favoritedCollectionIds.value))
const recentIndex = computed(() => indexMap(recentCollectionIds.value))

export const sortedCollectionsInfo = computed(() => {
  const index = favoritedIndex.value
  // Copy before sorting, to keep `filteredCollections` in the fzf order
  return [...filteredCollections.value]
    .sort((a, b) => (index.get(b.id) ?? -1) - (index.get(a.id) ?? -1))
})

export const favoritedCollections = computed(() => {
  const index = favoritedIndex.value
  return filteredCollections.value.filter(i => index.has(i.id))
    .sort((a, b) => index.get(b.id)! - index.get(a.id)!)
})

export const recentCollections = computed(() => {
  const index = recentIndex.value
  return filteredCollections.value.filter(i => index.has(i.id))
    .sort((a, b) => index.get(b.id)! - index.get(a.id)!)
})

export function isInstalled(id: string) {
  return installed.value.includes(id)
}
export function isMetaLoaded(id: string) {
  return loadedMeta.value.some(i => i.id === id)
}

// install the preview icons on the homepage
export function preInstall() {
  for (const collection of collections) {
    if (collection.prepacked)
      addCollection(collection.prepacked as any)
  }
}

export async function tryInstallFromLocal(id: string) {
  if (specialTabs.includes(id))
    return false

  if (isLocalMode)
    return true

  if (installed.value.includes(id))
    return true

  const result = await loadCollection(id)
  if (!result || !result.data)
    return false

  addCollection(result.data as IconifyJSON)
  installed.value.push(id)

  return true
}

// load full iconset
export async function downloadAndInstall(id: string) {
  if (specialTabs.includes(id))
    return false

  if (installed.value.includes(id))
    return true

  const response = await fetch(`${staticPath}/collections/${id}.json`)
  if (!response.ok)
    throw new Error(`Failed to download collection ${id} (${response.status})`)

  const data = Object.freeze(await response.json())

  addCollection(data)
  installed.value.push(id)

  // A cache write must not undo the in-memory install.
  if (!isLocalMode) {
    try {
      await saveCollection(id, data)
    }
    catch (error) {
      console.warn(`Failed to cache collection ${id}`, error)
    }
  }

  return true
}

export async function cacheCollection(id: string) {
  progressMessage.value = 'Downloading...'
  inProgress.value = true
  try {
    await nextTick()
    await downloadAndInstall(id)
  }
  finally {
    inProgress.value = false
  }
}

/**
 * Variant groups are derived on the client. A frozen meta cannot be patched,
 * so a missing `variants` field is replaced with a shallow copy.
 */
function withVariants(meta: CollectionMeta): CollectionMeta {
  if (meta.variants)
    return meta
  const variants = getVariantCategories(meta)
  if (!variants)
    return meta
  if (Object.isFrozen(meta))
    return { ...meta, variants }
  meta.variants = variants
  return meta
}

function commitMeta(meta: CollectionMeta) {
  const list = loadedMeta.value
  const index = list.findIndex(item => item.id === meta.id)
  if (index === -1) {
    if (Object.isFrozen(list)) {
      const next = [...list, meta]
      Object.freeze(next)
      loadedMeta.value = next
    }
    else {
      list.push(meta)
    }
    return meta
  }
  if (list[index] === meta)
    return meta
  if (Object.isFrozen(list)) {
    const next = list.slice()
    next[index] = meta
    Object.freeze(next)
    loadedMeta.value = next
  }
  else {
    list[index] = meta
  }
  return meta
}

function storeMeta(meta: CollectionMeta) {
  const ready = withVariants(meta)
  // The list freeze is shallow. Freeze a meta only once its variants exist.
  const stored = ready.variants && !Object.isFrozen(ready)
    ? Object.freeze(ready)
    : ready
  return commitMeta(stored)
}

export async function getCollectionMeta(id: string): Promise<CollectionMeta | null> {
  const cached = loadedMeta.value.find(item => item.id === id)
  if (cached)
    return storeMeta(cached)

  const meta = await fetch(`${staticPath}/collections/${id}-meta.json`).then(r => r.json())

  if (!meta)
    return null

  return storeMeta(meta)
}

/**
 * Names of the categories that contain an icon, for example `['Home Automation', 'Places']` for `mdi:home`.
 */
export async function getIconCategories(icon: string): Promise<string[]> {
  const [prefix, name] = icon.split(':')
  const meta = await getCollectionMeta(prefix).catch(() => null)
  return Object.entries(meta?.categories || {})
    .filter(([, icons]) => icons.includes(name))
    .map(([category]) => category)
}

export async function getFullMeta() {
  if (loadedMeta.value.length === collections.length)
    return loadedMeta.value

  const previous = new Map(loadedMeta.value.map(meta => [meta.id, meta]))
  const incoming = await fetch(`${staticPath}/collections-meta.json`).then(r => r.json()) as CollectionMeta[]
  // The file has no variant groups. Keep groups already computed for an id.
  const merged = incoming.map((meta) => {
    if (meta.variants)
      return meta
    const variants = previous.get(meta.id)?.variants
    if (!variants)
      return meta
    if (Object.isFrozen(meta))
      return { ...meta, variants }
    meta.variants = variants
    return meta
  })

  Object.freeze(merged)
  loadedMeta.value = merged
  return loadedMeta.value
}

preInstall()
