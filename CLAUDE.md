# Claude

Read [AGENTS.md](./AGENTS.md) before you change this repository. It is the source of truth for commands, generated data, URL rules, and the boundary between the Vue app and the Node icon snapshot.

Do not edit files under `public/collections/` or `src/data/collections-info.json`. Regenerate them with `pnpm exec tsx scripts/prepare.ts`.

Do not import `src/icon-data`, `node:fs`, or `pathe` from Vue files. That module is Node-only.

Icon licenses are per set. They live in `collections.md`. The MIT license at the root does not relicense the icons.
