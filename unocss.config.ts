import { defineConfig, presetAttributify, presetIcons, presetWind3, transformerDirectives, transformerVariantGroup } from 'unocss'
import { lookupCollection } from './src/icon-data'

const chromePrefixes = [
  'carbon',
  'lucide',
  'ph',
  'logos',
  'la',
] as const

// loadIcon calls this per icon name. The set does not depend on that name, so parse each prefix once.
const collectionLoads = new Map<string, ReturnType<typeof lookupCollection>>()

function loadChromeSet(prefix: string) {
  return () => {
    let pending = collectionLoads.get(prefix)
    if (!pending) {
      pending = lookupCollection(prefix)
      collectionLoads.set(prefix, pending)
    }
    return pending
  }
}

export const collections = Object.fromEntries(
  chromePrefixes.map(prefix => [
    prefix,
    loadChromeSet(prefix),
  ]),
)

export default defineConfig({
  shortcuts: {
    // The colors come from the tokens of the active Sekiso theme, see `src/sekiso/schema.ts`
    'border-base': 'border-[var(--k-line)]',
    'border-dark-only': 'border-transparent dark:border-[var(--k-line)]',
    'bg-base': 'bg-[var(--k-surface)]',
    'color-base': 'text-[var(--k-fg)]',
    'color-fade': 'text-[var(--k-muted)]',
    'icon-button': 'op50 hover:op100 my-auto shrink-0',
  },
  presets: [
    presetWind3(),
    presetIcons({
      warn: true,
      collections,
    }),
    presetAttributify(),
  ],
  transformers: [
    transformerVariantGroup(),
    transformerDirectives(),
  ],
  theme: {
    colors: {
      primary: 'var(--k-accent)',
      dark: {
        100: '#222',
        200: '#333',
        300: '#444',
        400: '#555',
        500: '#666',
        600: '#777',
        700: '#888',
        800: '#999',
        900: '#aaa',
      },
    },
  },
})
