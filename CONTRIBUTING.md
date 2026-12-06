# Contributing

English. 中文说明见 [README.zh-CN.md](./README.zh-CN.md)。

## Setup

Use Node.js 24+ and the pnpm version in `package.json` (`packageManager`).

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test --run
```

`pnpm install` generates the static icon files. If those files are missing, `vue-tsc` and Vite fail on `src/data/collections-info.json`. Run prepare instead of committing a stub:

```bash
pnpm exec tsx scripts/prepare.ts
```

## What not to commit

- `node_modules/`, `dist/`, `dev-dist/`
- `public/collections/**`, `public/collections-meta.json`, `public/collections.json`, `public/llms.txt`
- `src/data/collections-info.json`
- `temp/` and `.codegraph/`

`json/`, `collections.json`, and `collections.md` are the snapshot. They belong in the tree.

## Changing UI

New screens go through Sekiso (`src/sekiso`): behavior, a neutral view, then the themes. Vue files under `src/pages` and `src/components` only connect stores to those views. Put filters and selection in the URL, the same way search and the bag already work.

If a change adds something a person or an agent can do, update `src/utils/agent-tools.ts` and `writeAgentFiles()` in `scripts/prepare.ts`.

After a Sekiso change, run `pnpm check:themes` as well as lint, typecheck, and test.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`.

## Icons

Do not add a set by dropping a file only into `public/`. Add the Iconify JSON under `json/`, describe it in `collections.json` and `collections.md`, then run prepare. Keep the upstream license. Do not mark a set as MIT unless that set already is.
