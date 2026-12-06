import { loadNodeIcon } from '@iconify/utils/lib/loader/node-loader'
import { describe, expect, it } from 'vitest'
import { collections } from '../unocss.config'

const samples = [
  ['carbon', 'search'],
  ['lucide', 'search'],
  ['ph', 'star-fill'],
  ['logos', 'pnpm'],
  ['la', 'search'],
] as const

describe('presetIcons local collections', () => {
  it('returns a non-empty svg for one icon in each chrome set', async () => {
    for (const [prefix, name] of samples) {
      const svg = await loadNodeIcon(prefix, name, { customCollections: collections })
      expect(svg, `${prefix}:${name}`).toContain('<svg')
    }
  })
})
