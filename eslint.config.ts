import antfu from '@antfu/eslint-config'
import sekiso from 'eslint-plugin-sekiso'

export default antfu(
  {
    ignores: [
      '**/src/assets/collections.json',
      '**/public/collections',
      '**/public/lib',
      '**/release',
      '**/collections-info.json',
      '**/collections-meta.json',
      '**/public/collections.json',
      '**/public/llms.txt',
      'json/**',
      'collections.json',
      'collections.md',
      'docs/design.md',
      'dist',
      'dev-dist',
      'node_modules',
    ],
    formatters: true,
  },
  // Keeps each layer of `src/sekiso` to its own job: no markup or text in views, no styles in behavior
  ...sekiso.configs.recommended,
  {
    files: ['src/**/*.{ts,vue,tsx}'],
    ignores: ['src/icon-data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'node:fs',
                'node:fs/*',
                'node:url',
                'fs',
                'fs/*',
                'pathe',
                'pathe/**',
                '**/icon-data',
                '**/icon-data/**',
              ],
              message: 'Node icon data must not enter the Vue client bundle.',
            },
          ],
        },
      ],
    },
  },
)
