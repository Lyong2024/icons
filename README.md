# Icons

English | [简体中文](./README.zh-CN.md)

Instant, local icon search across the open-source sets published by [Iconify](https://iconify.design). This repository is Lyong2024's own modified backup: https://github.com/Lyong2024/icons

Search itself does not call the Iconify API. Copied URL and CSS snippets can still point at https://api.iconify.design. One icon on this app is `GET /{prefix}/{name}.svg`, answered by the Vite dev/preview server and by the Netlify function. A plain static `dist/` host does not contain those SVG files; use `/collections/{prefix}.json` there.

<p align="center">
  <img src="./screenshots/1.png" alt="Collection grid" width="720">
</p>

## Features

- Fuzzy search over every indexed set, in the browser, with [fzf syntax](https://github.com/junegunn/fzf#search-syntax): `'exact`, `^prefix`, `suffix$`, `!exclude`, and `a | b`.
- A bag that packs the icons you pick into a font, plus copy-paste snippets for SVG, Vue, React, Svelte, and CSS.
- Categories, collection bookmarks, dark mode, and three themes: `original`, `washi`, and `geist`.
- Shareable URLs. The bag lives in the URL hash, so those names are not sent to the server.
- A PWA, a VS Code webview mode, and WebMCP tools for agents in the browser.

Collection grids use the sizes 32, 40, 48, 64, and 80 (default 32). Home category cards keep each theme's own size and do not follow that setting.

## Requirements

- Node.js 24 or newer
- pnpm 12.23.0 (`packageManager` in `package.json`)

## Quick start

```bash
pnpm install
pnpm dev
```

`pnpm install` runs `scripts/prepare.ts`. That step reads `json/` and `collections.json`, then writes the static files under `public/` and `src/data/collections-info.json`. The first install needs a few gigabytes of disk and a Node heap of 4 GB, which the script already sets.

The dev server listens on port 3000.

Pushing a git tag runs the static build and attaches `icons-static.zip` to that GitHub release. Unzip it and serve the `dist` folder with `python -m http.server`, or point nginx at the same folder and leave `index` as `index.html`. Home, settings, the bag, and every collection are real pages, and the asset URLs are relative to that folder.

### Docker

After `pnpm install` on the machine that will serve the app:

```bash
docker run -d --name icones --restart unless-stopped \
  -v "$PWD":/app -w /app -p 3000:3000 \
  node:24-bookworm-slim \
  node ./node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000
```

The image does not need its own copy of `json/`. The volume is the app. `node_modules` must be installed for that machine's architecture.

| Command             | What it does                                       |
| ------------------- | -------------------------------------------------- |
| `pnpm dev`          | Vite on port 3000                                  |
| `pnpm dev-pwa`      | Same server with the service worker enabled        |
| `pnpm lint`         | ESLint                                             |
| `pnpm typecheck`    | `vue-tsc --noEmit`                                 |
| `pnpm test --run`   | Vitest once                                        |
| `pnpm build`        | Prepare, then a production build into `dist/`      |
| `pnpm check:themes` | Check Sekiso themes against `src/sekiso/schema.ts` |

## Layout

```text
json/                  Iconify JSON snapshot (294 files)
collections.json       Set index used by prepare
collections.md         Human-readable licenses for each set
src/icon-data/         Node API: locate, loadCollection, lookupCollection
src/                   Vue application
scripts/prepare.ts     Builds public/collections from the snapshot
public/collections/    Generated from the snapshot
```

The browser never imports `src/icon-data`. That module reads the filesystem.

## Icon data

The snapshot is Iconify icon sets **2.2.565** (`iconSetsSnapshot` in `src/icon-data/index.ts`). `prepare` publishes the 289 sets listed in `collections.json`. Five extra JSON files stay on disk and are not shown in the UI.

To replace the snapshot later, swap `json/`, `collections.json`, and `collections.md`, update `iconSetsSnapshot`, and run `pnpm exec tsx scripts/prepare.ts`.

The themes draw their own interface icons (`carbon`, `lucide`, `ph`, `logos`, `la`) from this snapshot at build time. They do not depend on the `@iconify/json` npm package.

## URLs

- `/collection/all?s=home` searches every set
- `/collection/mdi?s=arrow&category=Navigation` searches one set and category
- `/collection/mdi?icon=mdi:home` opens one icon
- `/bag#mdi:home,carbon:add` opens a shared bag
- `/?theme=washi` selects a theme (`original`, `washi`, `geist`)

## Credits

The explorer is based on [Icônes](https://github.com/antfu/icones) by Anthony Fu. The icon sets and the lookup helpers started from [Iconify](https://github.com/iconify/icon-sets) by Vjacheslav Trushkin. This tree vendors both into one application.

## License

The application code and the lookup module are MIT. See [LICENSE](./LICENSE) and `src/icon-data/license.txt`.

The icons themselves are not all MIT. Each set keeps the license recorded in [`collections.md`](./collections.md) and `collections.json`. Check that license before you ship an icon. Some require attribution.
