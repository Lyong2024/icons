# AGENTS.md

Icons is a local icon explorer for a vendored Iconify snapshot. It is a Vue 3 + Vite single-page app. It can be deployed as static files, and it also runs inside a VS Code webview (`isVSCode` in `src/env.ts`).

The app and the icon snapshot are one package. There is no `@iconify/json` dependency.

## Commands

Use pnpm 12.23.0. Node >= 24.

- `pnpm install`: installs dependencies. `postinstall` runs `scripts/prepare.ts` with a 4 GB Node heap (`cross-env NODE_OPTIONS=--max-old-space-size=4096`).
- `pnpm dev`: Vite on port 3000.
- `pnpm dev-pwa`: same server with the service worker (`cross-env SW_DEV=true`).
- `pnpm build`: prepare, then `vite build` to `dist/`.
- `pnpm test --run`: Vitest once.
- `pnpm lint`: ESLint (`@antfu/eslint-config`).
- `pnpm typecheck`: `vue-tsc --noEmit`.
- `pnpm check:themes`: check each theme in `src/sekiso/themes` against `src/sekiso/schema.ts`.

Before you finish a change, run `pnpm lint`, `pnpm typecheck`, and `pnpm test --run`. If you change `src/sekiso`, also run `pnpm check:themes`.

## One icon for agents

`GET /{prefix}/{name}.svg` returns one SVG from `json/{prefix}.json`. Example: `/mdi/home.svg`. Optional `color` and `height`. The license is in the SVG comment and in `X-Icon-License`. This is not a REST API. Agents that only need names still use `/collections/{prefix}-meta.json`. `/llms.txt` lists the same addresses with relative paths.

## Data

`scripts/prepare.ts` reads the root `json/` directory and `collections.json` through `src/icon-data`. It writes generated files. They are gitignored. Do not edit them by hand.

- `public/collections/{prefix}.json`: one full icon set.
- `public/collections/{prefix}-meta.json`: names and categories for that set.
- `public/collections-meta.json`: names of all icons in all sets (about 16 MB).
- `public/collections.json` and `public/llms.txt`: the small index and the agent guide.
- `src/data/collections-info.json`: the set list bundled into the client, with sample icons.

`collections.json` lists 289 sets. `json/` also contains five files that are not in that index (`bubbles`, `devicon-line`, `devicon-original`, `emblemicons`, `streamline-guidance`). Prepare does not publish them. That is expected.

If the generated files are missing, run `pnpm exec tsx scripts/prepare.ts`.

`src/icon-data` is Node-only. It exports `dir`, `locate`, `loadCollection`, `lookupCollection`, `lookupCollections`, and `iconSetsSnapshot` (`2.2.565`). The Vue client must not import it, `node:fs`, or `pathe`. ESLint enforces that everywhere under `src/` except `src/icon-data/**`. `scripts/prepare.ts` is allowed to import it.

`src/store/indexedDB.ts` has its own `loadCollection`. That one reads the browser database. Do not merge the two functions.

Theme chrome icons (`carbon`, `lucide`, `ph`, `logos`, `la`) resolve from `json/` in `unocss.config.ts`.

## Themes (Sekiso)

The UI uses [Sekiso](https://github.com/vercel-labs/sekiso). A theme changes look and layout. Layers live in `src/sekiso`:

- `behavior/`: state and actions. No markup, text, or styles.
- `views/`: neutral JSX. Text comes from `t()` in `locales/en.json`.
- `themes/<name>/`: `original`, plus `washi` and `geist`, which extend `original`.
- `schema.ts`: icons, roles, and tokens every theme provides.

The theme is stored in `localStorage` (`src/store/theme.ts`). `?theme=` on any page sets it. Vue files in `src/pages` and `src/components` only connect stores to views. The icon grid (`Icons.vue`) stays a native component for speed.

## URLs

- `/collection/all?s=home`: search all sets.
- `/collection/mdi?s=arrow&category=Navigation`: one set, one category.
- `/collection/mdi?icon=mdi:home`: one icon.
- `/bag#mdi:home,carbon:add`: a shared bag. Icons are in the hash.
- `/?theme=washi`: `original`, `washi`, or `geist`.

Keep new filters in the URL. Search uses fzf syntax. In `/collection/all`, names are prefixed with the set id, so `^mdi: home` searches only in `mdi`.

## Agent support

- If you change what users can do, update the WebMCP tools in `src/utils/agent-tools.ts` and `writeAgentFiles()` in `scripts/prepare.ts`.
- Icon-only buttons need an accessible name (`label` on `IconButton` and `FAB`, or `aria-label`). Use `<button>` for actions.
- Toggles use `aria-pressed`.

Tools registered in the page: `list_collections`, `get_collection`, `search_icons`, `get_icon`, `open_icon`, `get_bag`, `add_to_bag`, `remove_from_bag`.

## Conventions

- Commit messages follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
- Do not commit generated data, `dist`, or `dev-dist`.
- Do not relicense icon sets. Per-set terms stay in `collections.md`.
