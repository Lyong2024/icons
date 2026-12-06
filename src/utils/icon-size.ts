/** Display sizes, in px. Each stop is one gear in Settings and on a collection. */
export const ICON_SIZE_STOPS = [32, 40, 48, 64, 80] as const

export const ICON_SIZE_MIN = ICON_SIZE_STOPS[0]
export const ICON_SIZE_MAX = ICON_SIZE_STOPS[ICON_SIZE_STOPS.length - 1]
/** One step up from the old 24px default. */
export const ICON_SIZE_DEFAULT = 32

const legacyIconSizes: Record<string, number> = {
  'text-2xl': 24,
  'text-3xl': 32,
  'text-4xl': 36,
}

export function clampIconSize(size: number) {
  return Math.min(ICON_SIZE_MAX, Math.max(ICON_SIZE_MIN, Math.round(size)))
}

/** The gear closest to `size`. A tie picks the larger gear. */
export function snapIconSize(size: number) {
  const clamped = clampIconSize(size)
  return ICON_SIZE_STOPS.reduce((best, stop) => {
    const bestDistance = Math.abs(best - clamped)
    const distance = Math.abs(stop - clamped)
    return distance < bestDistance || (distance === bestDistance && stop > best)
      ? stop
      : best
  })
}

export function stepIconSize(size: number, direction: -1 | 1) {
  const current = snapIconSize(size)
  const index = ICON_SIZE_STOPS.indexOf(current)
  const next = Math.min(ICON_SIZE_STOPS.length - 1, Math.max(0, index + direction))
  return ICON_SIZE_STOPS[next]
}

export function parseIconSize(value: string) {
  const size = Number(value)
  if (value && Number.isFinite(size))
    return snapIconSize(size)
  return snapIconSize(legacyIconSizes[value] ?? ICON_SIZE_DEFAULT)
}
