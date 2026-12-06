import { resolve } from 'node:path'
import process from 'node:process'
import Vue from '@vitejs/plugin-vue'
import { SvgPackerVitePlugin } from 'svg-packer/vite'
import UnoCSS from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import Pages from 'vite-plugin-pages'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { iconSvgPlugin } from './server/icon-svg-plugin.ts'

const staticSite = process.env.ICONS_STATIC === '1'

const pwa = VitePWA({
  strategies: 'injectManifest',
  srcDir: 'src',
  filename: 'sw.ts',
  registerType: 'autoUpdate',
  manifest: {
    name: 'Icons',
    short_name: 'Icons',
    icons: [
      {
        src: '/android-chrome-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/android-chrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  },
  injectManifest: {
    // `.bin` and `.json` assets cover the gpu-icons-search model and alias table
    globPatterns: ['**/*.{js,css,html}', 'assets/*.{bin,json}'],
    // collections-meta.json ~16MB
    maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
  },
  integration: {
    configureOptions(viteConfig, options) {
      if (viteConfig.command === 'build') {
        // These become additionalManifestEntries with a revision.
        // maximumFileSizeToCacheInBytes does not apply to this list.
        options.includeAssets = [
          'favicon.svg',
          'favicon-dark.svg',
          'apple-touch-icon.png',
          'android-chrome-192x192.png',
          'android-chrome-512x512.png',
          'search.xml',
          'collections-meta.json',
          'collections.json',
          'llms.txt',
        ]
      }
    },
  },
  devOptions: {
    enabled: process.env.SW_DEV === 'true',
    /* when using generateSW the PWA plugin will switch to classic */
    type: 'module',
    navigateFallback: 'index.html',
  },
})

export default defineConfig({
  // Tag builds are copied into any folder and served as files. `./` keeps asset URLs relative.
  base: staticSite ? './' : '/',
  test: {
    include: [
      'test/**/*.test.ts',
      'src/**/*.test.ts',
    ],
  },
  plugins: [
    iconSvgPlugin(),
    Vue({
      customElement: [
        'iconify-icon',
      ],
      template: {
        compilerOptions: {
          isCustomElement: tag => tag === 'iconify-icon',
        },
      },
    }),
    Pages({
      importMode: 'sync',
    }),
    Components({
      dts: 'src/components.d.ts',
    }),
    AutoImport({
      imports: [
        'vue',
        'vue-router',
        '@vueuse/core',
      ],
      dts: 'src/auto-imports.d.ts',
    }),
    SvgPackerVitePlugin(),
    // A service worker asks the server to fall back to one index.html. The static snapshot does not.
    ...(staticSite
      ? []
      : [pwa]),
    UnoCSS(),
  ],
  oxc: {
    // Sekiso views are neutral JSX, see `src/sekiso/views`
    jsx: { runtime: 'automatic', importSource: '@sekiso/core' },
  },
  define: {
    // ISO with timezone, formatted in the visitor's timezone at runtime
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    PWA: staticSite
      ? false
      : process.env.NODE_ENV === 'production' || process.env.SW_DEV === 'true',
  },
  server: {
    port: 3000,
    strictPort: true,
  },
  preview: {
    port: 3000,
    strictPort: true,
  },
  resolve: {
    alias: {
      'iconify-icon': resolve(import.meta.dirname, 'node_modules/iconify-icon/dist/iconify-icon.mjs'),
    },
  },
  worker: {
    format: 'es',
    rollupOptions: {
      treeshake: true,
    },
    plugins: () => [
      SvgPackerVitePlugin(),
    ],
  },
})
