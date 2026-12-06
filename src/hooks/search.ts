import type { Prediction } from 'gpu-icons-search'
import type { Ref } from 'vue'
import type { CollectionMeta } from '../data'
import type { RankTerm } from '../utils/rank'
import { asyncExtendedMatch, AsyncFzf } from 'fzf'
import { computed, markRaw, ref, watch } from 'vue'
import { specialTabs } from '../data'
import { predictWords } from '../utils/predict'
import { cleanupQuery } from '../utils/query'
import { rankIcons } from '../utils/rank'

type IconQuery = Record<string, string | undefined | null>

/** Latest filters to write. Route updates lag, so same-tick setters share this. */
let pendingQuery: IconQuery | undefined

function queueIconQuery(
  current: IconQuery,
  patch: IconQuery,
  replace: (query: IconQuery) => Promise<unknown>,
) {
  const next = cleanupQuery({
    ...(pendingQuery ?? current),
    ...patch,
  })
  pendingQuery = next
  void replace({ ...next }).then(() => {
    if (pendingQuery === next)
      pendingQuery = undefined
  }, () => {
    if (pendingQuery === next)
      pendingQuery = undefined
  })
}

function isAbortError(error: unknown) {
  if (error === 'search cancelled')
    return true
  if (typeof error !== 'object' || error === null || !('name' in error))
    return false
  return error.name === 'AbortError'
}

export function useSearch(collection: Ref<CollectionMeta | null>) {
  const route = useRoute()
  const router = useRouter()

  const category = computed({
    get() {
      return route.query.category as string || ''
    },
    set(value: string) {
      queueIconQuery(route.query as IconQuery, { category: value }, query => router.replace({ query }))
    },
  })
  const variant = computed({
    get() {
      return route.query.variant as string || ''
    },
    set(value: string) {
      queueIconQuery(route.query as IconQuery, { variant: value }, query => router.replace({ query }))
    },
  })
  const search = computed({
    get() {
      return route.query.s as string || ''
    },
    set(value: string) {
      queueIconQuery(route.query as IconQuery, { s: value }, query => router.replace({ query }))
    },
  })

  const isAll = computed(() => collection.value && specialTabs.includes(collection.value.id))
  const searchParts = computed(() => search.value.trim().toLowerCase().split(' ').filter(Boolean))

  // Matching any character used in extended match
  // https://github.com/junegunn/fzf#search-syntax
  const useExtendedMatch = computed(() => /[ '^$!]/.test(search.value))

  const iconSource = computed(() => {
    if (!collection.value)
      return []

    return (category.value && variant.value)
      ? arrayIntersection(
          collection.value.categories?.[category.value] || [],
          collection.value.variants?.[variant.value] || [],
        )
      : category.value
        ? (collection.value.categories?.[category.value] || [])
        : variant.value
          ? (collection.value.variants?.[variant.value] || [])
          : collection.value.icons
  })

  const fzf = computed(() => {
    return markRaw(new AsyncFzf(iconSource.value, {
      casing: 'case-insensitive',
      match: asyncExtendedMatch,
    }))
  })

  const fzfFast = computed(() => {
    return markRaw(new AsyncFzf(iconSource.value, {
      casing: 'case-insensitive',
      // v1 is faster
      // https://fzf.netlify.app/docs/latest#async-finder-considering-other-options-first
      fuzzy: 'v1',
    }))
  })

  const icons = ref<string[]>([])
  let controller: AbortController | undefined

  function filterAll(pattern: string) {
    return iconSource.value.filter(i => i.includes(pattern))
  }

  async function find(pattern: string, extended: boolean) {
    const finder = extended ? fzf : fzfFast
    const result = await finder.value.find(pattern)
    return result.map(i => i.item)
  }

  async function runSearch() {
    controller?.abort()
    controller = new AbortController()
    const signal = controller.signal

    const parts = searchParts.value
    if (!parts.length) {
      icons.value = iconSource.value
      return
    }

    const extended = useExtendedMatch.value
    const plain = isAll.value && !extended
    const typed = parts.join(' ')

    try {
      const results = plain
        ? filterAll(typed)
        : await find(typed, extended)
      if (signal.aborted)
        return

      // The user writes fzf syntax, keep the query as typed
      if (/['^$!|]/.test(typed)) {
        icons.value = results
        return
      }

      const matches: [RankTerm, string[]][] = [
        [
          { parts, weight: 1 },
          results,
        ],
      ]
      icons.value = rankIcons(matches)

      // Rank the matches of the predicted words together with the matches of the typed text.
      // A close match of a predicted word comes before a loose match of the typed text.
      const predictions = await predictWords(typed, signal)
      for (const prediction of predictions) {
        const index = parts.indexOf(prediction.from)
        const predictedParts = index < 0
          ? [prediction.word]
          : parts.map((part, i) => i === index
              ? prediction.word
              : part)
        const pattern = plain
          ? predictedParts.join(' ')
          // The quote makes fzf match the word exactly
          : predictedParts.map(part => part === prediction.word
              ? `'${part}`
              : part).join(' ')
        const found = plain
          ? filterAll(pattern)
          : await find(pattern, true)
        if (signal.aborted)
          return
        matches.push([
          {
            parts: predictedParts,
            weight: predictionWeight(prediction),
          },
          found,
        ])
      }
      if (predictions.length)
        icons.value = rankIcons(matches)
    }
    catch (error) {
      if (isAbortError(error))
        return
      console.warn(error)
    }
  }

  const debouncedSearch = useDebounceFn(runSearch, 200)
  let trackedQuery: string | null = null

  watch([
    category,
    variant,
    () => collection.value?.id,
  ], () => {
    runSearch()
  })

  watchEffect(() => {
    const query = search.value
    // Abort before the debounced find, or an older query writes over the newer one.
    if (trackedQuery !== null && query !== trackedQuery)
      controller?.abort()
    trackedQuery = query

    if (!query) {
      icons.value = iconSource.value
      return
    }

    // Show the plain matches at once, the predictions follow after the debounce
    if (isAll.value && !useExtendedMatch.value) {
      const parts = searchParts.value
      icons.value = rankIcons([
        [
          { parts, weight: 1 },
          filterAll(parts.join(' ')),
        ],
      ])
    }

    debouncedSearch()
  })

  return {
    collection,
    search,
    category,
    variant,
    icons,
  }
}

/**
 * A predicted word weighs less than the typed text, and a related word less than a correction.
 */
function predictionWeight(prediction: Prediction) {
  return (prediction.kind === 'related'
    ? 0.6
    : 0.7) + prediction.score * 0.3
}

// @unocss-include
export function getSearchHighlightHTML(
  text: string,
  search: string,
  baseClass = 'color-fade',
  activeClass = 'text-primary',
) {
  const start = text.indexOf(search || '')

  if (!search || start < 0)
    return `<span class="${baseClass}">${escapeHtml(text)}</span>`

  const end = start + search.length
  return `<span class="${baseClass}">${escapeHtml(text.slice(0, start))}<b class="${activeClass}">${escapeHtml(text.slice(start, end))}</b>${escapeHtml(text.slice(end))}</span>`
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function arrayIntersection<T>(a: T[], b: T[]) {
  const set = new Set(b)
  return a.filter(i => set.has(i))
}
