# Icônes 单应用融合设计：内嵌 Iconify JSON

| 项 | 值 |
| --- | --- |
| Author | Grok |
| Date | 2026-12-06 |
| Status | Draft |
| 受众 | 熟悉这两个源码树的资深工程师 |
| 目标仓库 | `C:\Users\Administrator\Downloads\icons`（工作区根，下文称根） |
| 源（只读，不修改，不删除） | `temp/icones`、`temp/icon-sets` |

本轮只交付设计。实现时把本文原样复制到 `docs/design.md`。不要 `git init`，不要提交，不要部署。

## Overview

把 Anthony Fu 的 Icônes（Vue 3 + Vite SPA）和 `@iconify/json` 2.2.565 的图标数据合成**根目录上的一个 TypeScript 应用**。包名保持 `icones`，`private: true`，产品名保持 Icônes，UI 保持英文。不再是 pnpm workspace，也不再发布 `@iconify/json`。

数据仍走今天的 prepare-copy 模型。`scripts/prepare.ts` 不再读 `node_modules/@iconify/json`，改为通过应用内的 Node 专用模块 `src/icon-data/index.ts` 读取根上的 `json/` 与 `collections.json`，并写出与现在相同的 `public/collections/**`、`public/collections-meta.json`、`public/collections.json`、`public/llms.txt` 和 `src/data/collections-info.json`。全部 294 个 JSON 文件都拷进仓库（约 799 MB）。生成物再占约 800 MB，继续视为生成文件（写入 `.gitignore` 与 ESLint `ignores`，即使本轮不初始化 git）。

`locate`、`loadCollection`、`lookupCollection`、`lookupCollections`、`dir` 的行为留在应用内，只给 `prepare` 和 Vitest 用。不发出 CJS/ESM 包，不保留 `.cjs` / `.mjs` / PHP。Vue 客户端继续用 `fetch` 读 `public/`，禁止把 `node:fs` 打进浏览器包。`@iconify/utils` 补成直接依赖。脚本用 `cross-env`，在 Windows PowerShell 上可运行。包管理器只使用 pnpm `12.23.0`。

## Background & Motivation

今天有两棵互不引用的源码，都躺在 `temp/` 里，根上只有 `.codegraph` 和 `temp/`。

**Icônes**（`temp/icones`）是静态 SPA。`package.json` 的 `postinstall` 和 `build` 都会跑 `scripts/prepare.ts`。该脚本把数据目录写死为 npm 包：

```31:48:temp/icones/scripts/prepare.ts
  const dir = path.resolve(__dirname, '../node_modules/@iconify/json')
  const collectionsDir = path.resolve(__dirname, '../public/collections')

  const raw = await readJSON(path.join(dir, 'collections.json'))
  await fsp.mkdir(collectionsDir, { recursive: true })

  const collections = Object
    .entries(raw)
    .map(([id, v]) => ({
      ...(v as any),
      id,
      category: (v as any).hidden ? 'Deprecated / Unavailable' : (v as any).category,
    }))

  const collectionsMeta = []

  for (const info of collections) {
    const setData = await readJSON(path.join(dir, 'json', `${info.id}.json`))
```

`devDependencies` 里的 `@iconify/json` 是 `^2.2.559`。工作区里这份快照是 **2.2.565**，而且 `temp/icones` 还没有 `node_modules`。`build` 脚本是 Unix 赋值 `NODE_ENV=production`，`dev-pwa` 是 `SW_DEV=true`。宿主是 Windows PowerShell、Node `v26.13.0`、pnpm `12.23.0`。`package.json` 里的 `packageManager` 仍是 `pnpm@12.21.0`，没有 `engines`。

客户端并不 import 那个 npm 包。`src/data/index.ts` 的 `downloadAndInstall`、`getCollectionMeta`、`getFullMeta` 对 `staticPath` 下的 JSON 做 `fetch`。`src/sw.ts` 用 `@iconify/utils` 的 `getIcons` 把 Iconify API 形态的请求改写成对 `/collections/{name}.json` 的读取。`src/utils/svg/transformers.ts` 用 `encodeSvgForCss`。这两个符号都**没有**出现在 `package.json` 的 `dependencies` 里；锁文件里 `@iconify/utils@3.1.7` 只是 `@unocss/preset-icons` 的传递依赖。`pnpm-workspace.yaml` 打开了 `shamefullyHoist: true`，所以今天能解析到。这不是稳定边界。

**icon-sets**（`temp/icon-sets`）是数据加一个很小的 Node API。`src/index.ts` 导出 `dir`、`locate`、`loadCollection`、`lookupCollection`、`lookupCollections`。`dir` 由 `import.meta.url` 再向上一级得到包根（文件在 `src/index.ts`）。测试在 `src/locate.test.ts` 和 `src/loadCollection.test.ts`，用 Vitest 的 globals（`vitest.config.mjs` 里 `globals: true`，`include: ['src/*.test.ts']`），另外还有一份 CJS 配置。`package.json` 用 unbuild 同时发 CJS 和 ESM，并带 PHP Finder（`lib/Finder.php`、`composer.json`）。这些都不进入新产品。它自己的 `node_modules` 实测 115.83 MB、8596 个文件，还有 `.git` 和 `package-lock.json`，都不拷。

实测数据：

| 项 | 值 |
| --- | --- |
| `temp/icon-sets/json/*.json` | **294** 个文件，**798,688,409** 字节（798.69 MB，761.69 MiB） |
| `collections.json` | 156,109 字节，**289** 个顶层集合 |
| `collections.md` | 109,221 字节 |
| `total` 字段之和 | **590,165** 个图标 |
| `hidden: true` | 16 |
| 最大文件 | `fluent-emoji.json` 98.9 MB，其次 `xero-emoji.json` 54.3 MB、`uix-solid.json` 33.6 MB |
| 在 `json/` 中、但不在 `collections.json` 中 | `bubbles`、`devicon-line`、`devicon-original`、`emblemicons`、`streamline-guidance` |
| Icônes 源码树（不含 `.git`） | 141 个文件，约 3.55 MB |

294 与 289 的差是事实，不是抽样误差。`prepare` 的循环以 `collections.json` 为清单，只为这 289 个 id 写 `public/`。多出来的 5 个文件仍然是快照的一部分，`locate` 必须能按文件名找到它们，但不要给它们编造元数据，也不要硬塞进 UI。

`prepare` 的 `writeJSON` 使用无缩进的 `JSON.stringify`。源 JSON 是带 tab 的格式化文本，所以 `public/collections/{prefix}.json` 是同一份 IconifyJSON 的紧凑第二副本，再加上每个集合的 `*-meta.json`，以及 `AGENTS.md` 和 `vite.config.ts` 都写明的约 7.5 MB 的 `collections-meta.json`。磁盘按 **`public/` 再增加约 800 MB** 规划。Vite 生产构建还会把 `public/` 拷进 `dist/`，那是第三份大体量目录。

许可证不是单一的 MIT。`collections.json` 的 `license.title` 计数：MIT 153、CC BY 4.0 57、Apache 2.0 32、Open Font License 12、CC0 1.0 6、CC BY-SA 4.0 6、ISC 4、GPL 4，其余还有 CC BY-NC 4.0、GPL 2.0、GPL 3.0 等。Iconify 查找器代码和 Icônes 应用代码是 MIT。图标作品不随这次合并重新授权。

## Goals & Non-Goals

### Goals

1. 根目录一个应用：一个 `package.json`、一个 `pnpm-lock.yaml`、一套 Vitest。不添加 `packages:` workspace。
2. 保留 Icônes 的全部用户可见行为：fzf + `gpu-icons-search`、bag + `svg-packer`、SVG transformers、Sekiso 三套主题（`original`、`washi`、`geist`）、PWA（`src/sw.ts`）、VS Code webview（`src/env.ts`）、WebMCP（`src/utils/agent-tools.ts`）、分类、暗色模式、`AGENTS.md` 里写明的 URL 状态、`netlify.toml`。
3. 全量内嵌 2.2.565 快照。`prepare` 的输出文件名和字段与现在一致。
4. 在应用内保留上述五个 TypeScript API 符号，供 `prepare` 与 Vitest 使用。把两份 API 测试移植为 TypeScript Vitest，且不开启 globals。
5. 新代码和改动过的代码只使用 TypeScript。补上直接依赖 `@iconify/utils`。脚本在 Windows 上可运行。
6. 实现完成后，任何脚本、import、配置都不得引用 `temp/` 或 `node_modules/@iconify/json`。`temp/` 原样留下。
7. 本轮实现的完成定义见 Rollout Plan。`pnpm build` 要定义清楚；完整 Vite 生产构建不和第一次全量 `prepare` 放在同一条验收门槛里。

### Non-Goals

- 发布到 npm，部署到 Netlify，改 UI，中文界面，新功能，PHP，保留任一方的 git 历史，删除 `temp/`，重建 `.codegraph`。
- 不把 `css/`、`jest/`、unbuild、`sync-version.cjs`、Composer 或 icon-sets 的 npm 使用说明带进应用。
- 不引入 Git LFS，不 `git init`。
- 不把 294 个集合改成抽样，也不把 5 个孤儿文件写成新的产品集合。

## Proposed Design

### 目标布局

```text
icons/
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml          # 现有 pnpm 设置，不是 packages workspace
  json/                        # 294 个文件，从 temp/icon-sets/json 拷贝
  collections.json             # 289 个集合的元数据
  collections.md               # 按集合的许可证与归属，原样拷贝
  src/icon-data/index.ts       # Node 专用，移植 temp/icon-sets/src/index.ts
  src/icon-data/index.test.ts  # locate + loadCollection 两份测试合并
  src/icon-data/license.txt    # 来自 temp/icon-sets/lib/license.txt
  scripts/prepare.ts           # 只通过 icon-data 读数据
  public/                      # 生成的 collections 继续被忽略
  src/data/collections-info.json  # prepare 生成，客户端打包这一份小索引
  netlify.toml
  docs/design.md               # 本文的实现副本
  # 其余为 temp/icones 的源码、测试、sekiso、vite、uno、eslint、.github、.vscode
```

`temp/` 与 `.codegraph` 留在原地。不要把 `temp/icon-sets` 整目录合并进根：那会把 `node_modules`、`.git`、`package-lock.json`、PHP 和 CJS 配置铺到应用里。Icônes 用排除 `.git` 的树拷贝；icon-sets 只做上面列出的选择性拷贝。

### 运行时边界

```mermaid
flowchart TB
  subgraph source [源数据，约 799 MB，不进客户端包]
    JSON["json/294 个 IconifyJSON"]
    META["collections.json，289 个集合"]
  end

  subgraph nodeOnly [只在 Node 里执行]
    API["src/icon-data/index.ts<br/>dir locate loadCollection lookupCollection lookupCollections"]
    PREP["scripts/prepare.ts"]
  end

  subgraph generated [生成物，约加 800 MB，gitignore]
    PUB["public/collections/{prefix}.json<br/>public/collections/{prefix}-meta.json"]
    AGG["public/collections-meta.json<br/>public/collections.json<br/>public/llms.txt"]
    INFO["src/data/collections-info.json"]
  end

  subgraph client [浏览器包，禁止 node:fs]
    DATA["src/data/index.ts<br/>fetch + IndexedDB"]
    SW["src/sw.ts<br/>getIcons from @iconify/utils"]
    UI["Vue / Sekiso / fzf / gpu-icons-search / svg-packer"]
  end

  JSON --> API
  META --> API
  API --> PREP
  PREP --> PUB
  PREP --> AGG
  PREP --> INFO
  INFO --> DATA
  PUB --> DATA
  PUB --> SW
  DATA --> UI
  SW --> UI
```

客户端今天没有任何 `fs` import（已在 `temp/icones/src` 下确认）。这条边界要变成 ESLint 规则，而不能只靠约定。见 PR Plan 的第三个包。

`loadCollection` 这个名字已经存在于两处，语义不同，都不要改名：

| 符号 | 模块 | 作用 |
| --- | --- | --- |
| `loadCollection(path)` | `src/icon-data/index.ts` | `fs.readFile` + `JSON.parse`，Node |
| `loadCollection(id)` | `src/store/indexedDB.ts` | 读浏览器里缓存的已安装集合 |
| `downloadAndInstall(id)` | `src/data/index.ts` | `fetch(\`${staticPath}/collections/${id}.json\`)` |

`src/data/index.ts` 继续从 `../store/indexedDB` import `loadCollection`。它不得 import `src/icon-data`。

### 数据管线

`pnpm install` 的 `postinstall` 仍然跑 prepare。顺序保持今天的单线程 `for` 循环：一次只解析一个集合。不要 `Promise.all` 全部 289 个文件。`fluent-emoji.json` 单文件 98.9 MB，并行解析会把堆打爆。

```mermaid
sequenceDiagram
  participant P as pnpm postinstall
  participant S as scripts/prepare.ts
  participant A as src/icon-data
  participant D as json/ 与 collections.json
  participant O as public/ 与 src/data/collections-info.json

  P->>S: cross-env NODE_OPTIONS=--max-old-space-size=4096 tsx scripts/prepare.ts
  S->>A: lookupCollections()
  A->>D: readFile(dir/collections.json)
  D-->>S: 289 个 IconifyInfo
  loop 每个 id，顺序执行
    S->>A: lookupCollection(id)
    A->>D: readFile(dir/json/id.json)
    D-->>S: IconifyJSON
    S->>O: collections/id.json 与 id-meta.json
    Note over S: sampleIcons、logos 的 9 个固定样本、非正方形集合只留 6 个、prepacked、humanFileSize
  end
  S->>O: writeAgentFiles：collections.json 与 llms.txt
  S->>O: collections-meta.json 与 src/data/collections-info.json
```

必须原样保留的 prepare 行为（都在 `temp/icones/scripts/prepare.ts`）：

- `hidden` 的集合，`category` 改成 `Deprecated / Unavailable`。
- 默认 `sampleIcons = icons.slice(0, 9)`。`logos` 使用写死的 9 个名字：`vue`、`vitejs`、`vitest`、`rollupjs`、`github-icon`、`eslint`、`esbuild`、`typescript-icon`、`netlify-icon`。
- `flag`、`flagpack`、`cif`、`fa`、`fontisto`、`et`、`ps` 的样本再截成 6 个。
- `prepacked` 只带样本图标的 `prefix`、`width`、`height`、`icons`。
- `info.size` 是写出文件的 `stat` 结果，经 `humanFileSize`。
- `writeAgentFiles` 的站点常量仍是 `https://icones.js.org`。`llms.txt` 的 URL 形态、fzf 说明和 WebMCP 工具名不改。
- 5 个孤儿 JSON 不在 `collections.json` 里，循环不会读它们，也不会为它们生成 `public/` 文件。

`writeJSON` 继续 `JSON.stringify(data)`，不加空格。不要改成把源文件 `copyFile` 过去：元数据文件不是源文件的字节副本，全量文件也要经过 parse，以便 `prepacked` 从同一对象取图标。parse 失败或 `ENOENT` 时让进程以非零退出，不要吞掉单个坏集合。

堆上限写进脚本而不是靠人记得设环境变量：

```json
{
  "postinstall": "cross-env NODE_OPTIONS=--max-old-space-size=4096 tsx scripts/prepare.ts",
  "dev": "vite --port 3333 --open",
  "dev-pwa": "cross-env SW_DEV=true vite --port 3333",
  "typecheck": "vue-tsc --noEmit",
  "build": "cross-env NODE_OPTIONS=--max-old-space-size=4096 tsx scripts/prepare.ts && cross-env NODE_ENV=production vite build",
  "test": "vitest",
  "lint": "eslint .",
  "check:themes": "tsx node_modules/@sekiso/cli/src/cli.ts check --root src/sekiso"
}
```

`vite.config.ts` 在加载配置时读 `process.env.NODE_ENV` 和 `process.env.SW_DEV`（`PWA` 的 `define`，以及 `VitePWA.devOptions.enabled`）。Windows 的 PowerShell 不会执行 `NODE_ENV=production vite build` 这种前缀。`pnpm-workspace.yaml` 虽有 `shellEmulator: true`，仍用 `cross-env`，这样不依赖模拟器是否认 POSIX 赋值。`cross-env` 使用 `^10.1.0`（与 icon-sets 里已有的主版本一致），放在 `devDependencies`。`postinstall` 时 pnpm 已经装完 devDependencies，解析得到。

`"test"` 保持 `vitest`，不要改成 `vitest run`。本地验收显式加 `--run`。CI 里 Vitest 自己不会进入 watch。

### `src/icon-data` 如何定位根目录

现文件在 `temp/icon-sets/src/index.ts`，`dir = join(dirname(import.meta.url), '/..')`，包根与 `json/` 相邻。新文件在 `src/icon-data/index.ts`，必须再向上两级。不要用 `process.cwd()`，也不要写 `temp/`。

CJS 分支（`typeof import.meta !== "undefined" ? ... : __dirname`）是给 unbuild 的 `emitCJS` 用的。没有 CJS 产物，就删掉它，避免 ESM 里悬空的 `__dirname`。

版权头保留，并把 `temp/icon-sets/lib/license.txt` 放到 `src/icon-data/license.txt`，让头注释里的 “this file's directory” 仍然为真。风格改成仓库的 Antfu 规则（无分号、单引号）。`pnpm lint` 不会为这个文件网开一面。

```ts
/**
 * This file is part of the iconify.design libraries.
 *
 * (c) Vjacheslav Trushkin <cyberalien@gmail.com>
 *
 * @license MIT
 *
 * For the full copyright and license information, please view the license.txt
 * file that is available in this file's directory.
 */
import type { PathLike } from 'node:fs'
import type { IconifyInfo, IconifyJSON } from '@iconify/types'
import { promises as fs } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'pathe'

/** Upstream @iconify/json snapshot copied into json/. Not the version of this app. */
export const iconSetsSnapshot = '2.2.565'

export type IconifyMetaDataCollection = {
  [prefix: string]: IconifyInfo
}

const moduleDir = dirname(fileURLToPath(import.meta.url))

/** App root. This module lives at src/icon-data/index.ts. */
export const dir = join(moduleDir, '../..')

export const locate = (name: string): PathLike =>
  join(dir, 'json', `${name}.json`)

export const loadCollection = async (path: PathLike): Promise<IconifyJSON> => {
  return JSON.parse(await fs.readFile(path, 'utf8'))
}

export const lookupCollection = async (name: string): Promise<IconifyJSON> => {
  return await loadCollection(locate(name))
}

export const lookupCollections = async (): Promise<IconifyMetaDataCollection> => {
  return JSON.parse(await fs.readFile(join(dir, 'collections.json'), 'utf8'))
}
```

`pathe` 必须留下，版本 `^2.0.3`。原测试用 `pathe` 的 `normalize` / `resolve`，在 Windows 上得到正斜杠。改成 `node:path` 会在本机得到反斜杠，和现有断言不一致。`pathe` 只放在 `devDependencies`：它不进浏览器包。`@iconify/types` 用 `^2.0.0`（Icônes 锁文件里 `@unocss/preset-icons` 已经解析到 `2.0.0`），同样只是 `import type`，放 `devDependencies`。`@types/node` 用 `^25.9.5`，放 `devDependencies`。

`tsconfig.json` 的 `compilerOptions.types` 是显式列表（`vite/client`、`vite-plugin-pages/client`、`vite-plugin-pwa/client`）。这只限制自动注入的全局类型，不阻止 `import type { PathLike } from 'node:fs'`。因此 `@types/node` 不会把 `process` 灌进 Vue 文件的全局作用域，同时 `vue-tsc` 仍能检查 `src/icon-data`。不要为了这个模块再拆一个 `tsconfig.node.json`，也不要把它排除出 `vue-tsc`：漏检比多一个配置更糟。`noUnusedLocals: true` 对移植代码同样有效。

`prepare` 的数据入口改成：

```ts
import { lookupCollection, lookupCollections } from '../src/icon-data'

async function prepareJSON() {
  const collectionsDir = path.resolve(__dirname, '../public/collections')
  const raw = await lookupCollections()
  await fsp.mkdir(collectionsDir, { recursive: true })
  // 下面的 map、sampleIcons、prepacked、writeAgentFiles 保持不变
  const setData = await lookupCollection(info.id)
}
```

删掉 `path.resolve(__dirname, '../node_modules/@iconify/json')`。`prepare` 自己仍用 `node:fs` 写 `public/` 和 `src/data/collections-info.json`，这是脚本，不是客户端。

### 客户端路径

搜索、打包、主题、webview、WebMCP 以及 `src/sw.ts` 的 fetch 拦截都不改控制流。下面先固定这些文件，避免实现时“顺手重构”。PWA 只有一处必须改：`includeAssets` 不能再枚举整个 `public/`。这不是等构建报错后再收窄。

| 能力 | 落点 | 保持不变的事实 |
| --- | --- | --- |
| 模糊搜索 | `src/hooks/search.ts` 的 `useSearch`，`fzf` 的 `asyncExtendedMatch` / `AsyncFzf` | 查询在 `?s=`。扩展语法由 `/[ '^$!]/` 触发 |
| 同义词 | `src/utils/predict.ts` 的 `predictWords` | 动态 `import('gpu-icons-search')`，失败则 `gpu-icons-search/fallback` |
| 集合列表 | `src/data/index.ts` | `import infoJSON from './collections-info.json'`，`preInstall()` 把 `prepacked` 交给 `iconify-icon` 的 `addCollection` |
| 全量集合 | `downloadAndInstall` | `fetch(\`${staticPath}/collections/${id}.json\`)`，非 webview 时 `saveCollection` |
| 分类 | `getCollectionMeta`、`getIconCategories`、`src/data/variant-category.ts` | `?category=` 与 `?variant=` |
| Bag | `src/store/localstorage.ts`、`src/utils/pack.ts`、`src/utils/worker/index.ts` | worker 里 `import('svg-packer')` 后调用 `SvgPacker`。`vite.config.ts` 的 `SvgPackerVitePlugin()` 同时挂在主配置和 `worker.plugins` |
| SVG 变换 | `src/utils/svg/transformers.ts` | `encodeSvgForCss` 来自 `@iconify/utils`。快照在 `test/transformers.test.ts` |
| 主题 | `src/sekiso/themes/{original,washi,geist}`，`src/sekiso/app.ts` 的 `themeOrder` | `washi` 与 `geist` `extends: original`。`?theme=` 写入 `useStorage('icones-theme')`（`src/store/theme.ts`） |
| 暗色 | `src/store/dark.ts` 的 `preferDark` / `isDark` | `useDark({ storageKey: 'icones-schema' })`，类名打在 `documentElement` |
| PWA | `src/sw.ts`，`vite-plugin-pwa` 的 `injectManifest` | `getIcons(collection, icons)` 与三个 API 主机的 `*.json?icons=` 拦截不改。变的是下面的 `includeAssets` 白名单 |
| Webview | `src/env.ts` | `isVSCode = location.protocol === 'vscode-webview:'`。`basePath` / `staticPath` 来自 `window.baseURI` / `window.staticURI` |
| WebMCP | `src/utils/agent-tools.ts` 的 `createAgentTools` / `registerAgentTools` | 工具名：`list_collections`、`get_collection`、`search_icons`、`get_icon`、`open_icon`、`get_bag`、`add_to_bag`、`remove_from_bag` |
| URL | `AGENTS.md` 的 URLs 一节 | `/collection/all?s=home`、`/collection/mdi?s=arrow&category=Navigation`、`/collection/mdi?icon=mdi:home`、`/bag#mdi:home,carbon:add`、`/?theme=washi`。bag 继续只放在 hash 里 |

`index.html` 的 `lang="en"`、标题 `Icônes`、`/llms.txt`、OpenSearch `search.xml` 不改。`src/sekiso/locales/en.json` 仍是唯一文案。不要加中文 locale。

PWA 的 precache 分成两条互不相干的入口，不要用其中一条去约束另一条。

- `injectManifest.globPatterns` 保持 `**/*.{js,css,html}` 和 `assets/*.{bin,json}`。这只覆盖构建产物里的脚本、样式、HTML，以及 gpu-icons-search 的模型与别名表。它匹配不到 `public/collections/*.json`。
- `injectManifest.maximumFileSizeToCacheInBytes` 保持 `10 * 1024 * 1024`。它只作用于 Workbox 自己按 `globPatterns` 扫到的、还没有 `revision` 的文件。
- `includeAssets` 不走这条体积检查。`vite-plugin-pwa` 在 `resolveOptions` 之前调用 `integration.configureOptions`。`configureStaticAssets` 给每个 include 到的 public 文件算好 hash，并写入 `injectManifest.additionalManifestEntries`。这些条目已经带 `revision`，Workbox 不再对它们套用 `maximumFileSizeToCacheInBytes`。因此今天的 `fg.sync('**/*.*', { cwd: public })` 会在 `prepare` 之后把 289 个集合正文（含 `fluent-emoji.json`，103,675,099 字节）和每集 `*-meta.json` 写进 precache 清单。`src/sw.ts` 的 `precacheAndRoute(self.__WB_MANIFEST)` 会在安装时把它们下载下来。构建不会因为 10 MiB 上限而失败。这不是“上游部署成功所以集合正文已被排除”；现有 glob 并没有排除它们。

`command === 'build'` 时把 `includeAssets` 改成显式白名单，排除 `collections/**`。开发服务器冒烟不受影响，因为 `configureOptions` 在 `command !== 'build'` 时不改这个字段。

```ts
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
```

`collections-meta.json`（约 7.5 MB）、小索引 `collections.json` 和 `llms.txt` 今天能进 precache，只是因为 `**/*.*` 把它们算进去了。白名单必须继续点名这三份，不能只留图标和 `search.xml`。全量 `{prefix}.json` 与 `{prefix}-meta.json` 仍在 `public/collections/` 下，由 `getCollection` 按需 `fetch`，不进安装期 precache。不要把 10 MiB 上限抬高，也不要改 `globPatterns` 去“补偿”这份白名单。

`fast-glob` 只被 `vite.config.ts` 的 `fg.sync` 使用。改成数组后删掉 `import fg from 'fast-glob'`，并从 `devDependencies` 去掉 `fast-glob`。不要留一个能再扫进 `collections/**` 的 glob。

### 包清单

`package.json` 在 Icônes 的基础上改这些字段，其它依赖版本不动：

| 字段 | 结果 |
| --- | --- |
| `name` / `private` / `version` / `license` | `icones` / `true` / `0.0.0` / `MIT`（只覆盖应用代码和移植的查找器代码） |
| `packageManager` | `pnpm@12.23.0`（替换 `pnpm@12.21.0`） |
| `engines.node` | `>=24`。Netlify 的 `NODE_VERSION = "24"` 不动。宿主 v26 满足该范围 |
| 删除 | `devDependencies["@iconify/json"]`。不要出现 `package-lock.json` |
| `dependencies` | 增加 `@iconify/utils` `^3.1.7`。锁文件里现用版本就是 `3.1.7` |
| `devDependencies` | 增加 `cross-env` `^10.1.0`、`pathe` `^2.0.3`、`@iconify/types` `^2.0.0`、`@types/node` `^25.9.5` |
| `exports` | 不新增。这不是要发布的库，`src/icon-data` 没有公开入口 |

`pnpm-workspace.yaml` 原样保留：`ignoreWorkspaceRootCheck`、`shamefullyHoist`、`trustPolicy`、`overrides`、`allowBuilds`。不要添加 `packages:` 数组。里面的 `pnpm: 11.5.0` override 是依赖覆盖，不是包管理器版本；包管理器以 `packageManager` 字段为准。

`pnpm-lock.yaml` 从 Icônes 拷来后，由 PR 1 的 `pnpm install` 重写。不要手改，不要合并 icon-sets 的 `package-lock.json`。

`.github/renovate.json` 只删第二条规则，也就是 `matchPackagePatterns: ["^@iconify/json"]` 且 `automerge: true` 的每日更新。第一条不是“@iconify/json 规则”：它是 `matchPackagePatterns: ["*"]` 的每周分组，`excludePackageNames: ["@iconify/json"]` 只是把那个包排除出分组。删掉整条会丢掉所有非 major 依赖的每周分组。保留这条分组，删掉 `excludePackageNames`，并把 description 从 “Group all non-major updates weekly except @iconify/json” 改成 “Group all non-major updates weekly”。第三条 major 更新规则不动。本轮没有 git remote，Renovate 不会跑；这条编辑是为了配置在依赖删除之后仍然正确。`.github/workflows/ci.yml` 保留。它的 `build` job 会跑 `pnpm run build`，因此 `includeAssets` 白名单是生产路径的一部分，不是假设情况。本地验收仍不要求把这次 `pnpm build` 跑完。

### 忽略规则

本轮不 `git init`。因此不能假设 ESLint 会读 `.gitignore`。`eslint.config.ts` 的 `ignores` 必须显式写上，否则 `eslint .` 会走进约 800 MB 的 JSON（`formatters: true` 会格式化 json 和 markdown）：

- 已有：`**/public/collections`、`**/collections-info.json`、`**/collections-meta.json`、`**/public/collections.json`、`**/public/llms.txt`，以及 `dist` / `dev-dist` 由默认忽略或 `.gitignore` 覆盖。为了无 git 时也稳，把 `dist`、`dev-dist`、`node_modules` 也写进 `ignores`。
- 新增：`json/**`、`collections.json`、`collections.md`。后两个是上游数据与归属清单，不是给 stylistic 规则重排的源码。

`.gitignore` 继续忽略生成物，**不要**忽略 `json/`、`collections.json`、`collections.md`。源快照是应用的一部分；`public/collections/**` 才是生成物。现有条目已经覆盖 `public/collections`、`collections-info.json`、`collections-meta.json`、`public/collections.json`、`public/llms.txt`。保持即可。

`src/data/index.ts` 对 `./collections-info.json` 的 import 在文件生成之前会让 `vue-tsc` 和 Vite 失败。不要提交一份假的空数组来“先过类型检查”。没有这份文件就说明 `prepare` 没跑成。

### 测试移植

新建 `src/icon-data/index.test.ts`，覆盖原来的两个文件。Icônes 的测试从 `vitest` 具名导入（见 `test/license.test.ts`），没有 globals。移植后同样具名导入，不新增 `vitest.config.ts`。Vitest 5 的默认 `include` 能匹配 `src/**/*.test.ts`，并使用现有的 `vite.config.ts`。

断言：

1. `locate('mdi')` 规范化后等于 `join(dir, 'json', 'mdi.json')`。用 `dir`，不用 `pathe.resolve('./json/mdi.json')`。原测试依赖进程 cwd 恰好是包根；`dir` 来自 `import.meta.url`，在 Windows 上和 cwd 漂移时仍然测的是同一条契约。
2. `lookupCollections()` 的 key 数量大于 0。实现时这就是 289，但断言保持 `toBeGreaterThan(0)`，与原测试相同，避免把快照计数写死进测试。
3. `lookupCollection('mdi'|'websymbol'|'fa')` 的 `prefix` 分别是 `mdi`、`websymbol`、`fa`。

这三份集合文件都在 294 里，且都在 289 的索引里。测试读源 `json/`，不读 `public/`，所以不依赖 `prepare` 的输出。它们仍是集成测试：缺文件就该失败。

原 `locate.test.ts` 的 `describe` 标题误写成 `lookupCollection and lookupCollections`。合并后的文件用 `locate` 与 `lookupCollection and lookupCollections` 两个 `describe`。断言语义不变。

现有 `test/*.test.ts` 与 `test/__snapshots__/transformers.test.ts.snap` 原样保留。`test/license.test.ts` 对 `../src/data` 是 `import type`，不会去加载 `collections-info.json`。`variant-category.test.ts` import 的是 `src/data/variant-category.ts`，同样不加载该 JSON。`vue-tsc` 会加载它，所以类型检查必须排在 `prepare` 之后。

### 归属

- 根上的 `LICENSE` 仍是 Anthony Fu 2020 的 MIT，只代表 Icônes 应用代码。
- `src/icon-data/license.txt` 是 Vjacheslav Trushkin 的 MIT，只代表查找器代码。
- 每个图标集的 `author`、`license.title`、`license.spdx`、`license.url` 留在 `collections.json` 里。`prepare` 已经把 `license.title` 和 `licenseUrl` 写进 `public/collections.json`，并把许可证写进 `llms.txt`。`getLicenseComment`（`src/utils/svg/loader.ts`，由 `test/license.test.ts` 覆盖）继续在拷贝出的 SVG 注释里带上作者和许可证。
- `collections.md` 放在根上，作为人读的许可证目录。不要把它翻译或收成“全部 MIT”。
- `README.md` 的 License 节在现有 “MIT - Anthony Fu 2020” 下加一段英文：图标数据来自 Iconify icon sets 2.2.565 的本地快照，各集许可证见 `collections.md`，本次合并不改变这些许可证。不要改功能列表，不要翻译 README。

### 风险

| 严重度 | 风险 | 缓解 |
| --- | --- | --- |
| 高 | `eslint .` 或编辑器扫进 `json/**`（最大 98.9 MB）和生成后的 `public/collections`，lint 挂死或 OOM | `eslint.config.ts` 显式 `ignores`。不依赖 `.gitignore`，因为没有 `.git` |
| 高 | 磁盘：源 799 MB + `public/` 约 800 MB + `node_modules`（数百 MB）+ 可选 `dist/` 再约 800 MB | 本轮验收不做生产构建。实现机至少留出约 3 GB。不拷 icon-sets 的 `node_modules`（115.83 MB） |
| 高 | `prepare` 解析大 JSON 时堆溢出 | 保持顺序循环。脚本固定 `NODE_OPTIONS=--max-old-space-size=4096` |
| 中 | `@iconify/utils` 只靠 hoist 解析，换 pnpm 设置就断 `sw.ts` 和 transformers | 直接依赖 `^3.1.7` |
| 中 | `node:fs` 被 Vue 图误引入。深层相对路径（`src/utils/svg/transformers.ts` 的 `../../../icon-data`，`src/sekiso/themes/original/index.ts` 同理）不会被只写 `../icon-data` 的规则拦住 | `no-restricted-imports` 使用 `**/icon-data`、`**/icon-data/**`、`pathe`、`pathe/**`，并 `ignores: ['src/icon-data/**']`。规则作为参数追加到现有的 `antfu(...)`，不能换成一份独立配置 |
| 高 | `includeAssets` 的 `**/*.*` 把约 800 MB 集合正文写进 `additionalManifestEntries`。这些条目自带 `revision`，10 MiB 上限不会让 `pnpm build` 失败，`precacheAndRoute` 会在 SW 安装时下载它们 | PR 1 就改成上面的九项白名单，排除 `collections/**`。不要等构建抛错。不要提高 `maximumFileSizeToCacheInBytes` |
| 中 | Windows 上 `NODE_ENV=` / `SW_DEV=` 前缀无效，PWA 的 `define` 判断错 | `cross-env` |
| 低 | 5 个孤儿 JSON 不出现在 UI，被当成数据丢失 | 文件仍在 `json/`，`locate` 能找到。UI 只展示 `collections.json` 的 289 项，与今天的 prepare 一致 |
| 低 | 声明过的 `^2.2.559` 与快照 `2.2.565` 不一致 | 以拷贝进来的 2.2.565 为准，记在 `iconSetsSnapshot`。不再依赖 npm 上的 `@iconify/json` |
| 低 | 两处 `loadCollection` 被“整理”成一个函数 | 禁止合并。见上表 |
| 低 | 将来有人 `git init` 后把 799 MB 提交进普通 git | 本轮不做。`json/` 不进 gitignore。不在本设计里引入 LFS |

## API / Interface Changes

没有新的 HTTP API，也没有新的 npm exports。对外的浏览器 URL 与 WebMCP 工具名不变。

### 删除的包接口

`@iconify/json` 的这些入口不再存在，调用方只有 `prepare` 和测试：

```ts
import { locate } from '@iconify/json'
```

PHP `\Iconify\IconsJSON\Finder::locate` 不移植。`package.json` 的 `exports`（`dist/index.cjs`、`dist/index.mjs`）不保留。

### 应用内接口

模块路径：`src/icon-data/index.ts`。只允许 `scripts/prepare.ts` 和 `src/icon-data/index.test.ts` import 它。

```ts
export const iconSetsSnapshot: '2.2.565'
export const dir: string
export const locate: (name: string) => PathLike
export const loadCollection: (path: PathLike) => Promise<IconifyJSON>
export const lookupCollection: (name: string) => Promise<IconifyJSON>
export const lookupCollections: () => Promise<IconifyMetaDataCollection>
```

`IconifyJSON` 与 `IconifyInfo` 来自 `@iconify/types`，与 icon-sets 的 `src/index.ts` 相同。客户端继续从 `iconify-icon` 引用自己的 `IconifyJSON`（`src/data/index.ts` 已如此）。不要强行换成同一个 import，避免把 `@iconify/types` 拉进浏览器图。

### 客户端 import 约束

`no-restricted-imports` 匹配的是 import 说明符原文，不是解析后的绝对路径。只写 `'../icon-data'` 和 `'./icon-data'` 能挡住 `src/data/index.ts`、`src/store/indexedDB.ts`，挡不住更深层的文件：

| 文件 | 指向 `src/icon-data` 的说明符 |
| --- | --- |
| `src/utils/svg/transformers.ts` | `../../../icon-data` |
| `src/pages/collection/[id].vue` | `../../icon-data` |
| `src/sekiso/themes/original/index.ts` | `../../../icon-data` |

`pathe` 不写 `pathe/**` 时，同样漏掉子路径。这些 import 一旦存在，Vite 仍会把 `node:fs` 打进客户端包。

`temp/icones/eslint.config.ts` 的出口是 `antfu(...)`，后面展开 `sekiso.configs.recommended`。新的配置对象必须作为再一个参数追加进去。把它写成一份顶层 `export default` 会替换 Antfu 和 Sekiso。`ignores: ['src/icon-data/**']` 只作用于这个对象，这样 `src/icon-data/index.ts` 仍可 import `node:fs`、`node:url` 和 `pathe`。

```ts
import antfu from '@antfu/eslint-config'
import sekiso from 'eslint-plugin-sekiso'

export default antfu(
  {
    ignores: [
      // 现有生成物忽略，加上 json/**、collections.json、collections.md、dist、dev-dist、node_modules
    ],
    formatters: true,
  },
  ...sekiso.configs.recommended,
  {
    files: ['src/**/*.{ts,vue,tsx}'],
    ignores: ['src/icon-data/**'],
    rules: {
      'no-restricted-imports': ['error', {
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
      }],
    },
  },
)
```

`**/icon-data` 能匹配任意段数的 `../`，包括 `../../../icon-data`。`scripts/prepare.ts` 不在 `files` 里，它 import `../src/icon-data` 仍然合法。不要为这个规则新建 `eslint.config.mjs`，也不要在 `src/icon-data` 上关规则。

### 脚本接口

| 命令 | 行为 |
| --- | --- |
| `pnpm install` | 安装依赖，`postinstall` 全量 prepare |
| `pnpm exec tsx scripts/prepare.ts` | 可单独重跑生成。正常验收不需要再跑一遍，除非要证明脚本本身 |
| `pnpm dev` | Vite，端口 3333，并 `--open` |
| `pnpm dev-pwa` | 同上，且打开 SW。本地冒烟不要用这个，也不要 `--open` |
| `pnpm lint` | `eslint .` |
| `pnpm typecheck` | `vue-tsc --noEmit` |
| `pnpm test --run` | 一次跑完旧测试 + `src/icon-data/index.test.ts` |
| `pnpm check:themes` | 保留。本轮不改 `src/sekiso`，不放进必过门槛 |
| `pnpm build` | 再跑一次 prepare，然后 `NODE_ENV=production vite build`，输出 `dist/`。定义见 Rollout，本轮验收不要求它成功结束 |

`AGENTS.md` 的 Commands 和 Generated data 两节要改成：数据来自仓库根的 `json/` 与 `collections.json`，经 `src/icon-data`；`build` / `dev-pwa` 通过 `cross-env` 设环境变量；Node 要求 `>=24`；pnpm 为 `12.23.0`。不要改 URL、主题和 Agent support 三节的产品规则。

## Data Model Changes

没有数据库 schema。磁盘上的模型如下。

### 输入（拷贝一次，之后不再读 `temp/`）

- `json/{prefix}.json`：IconifyJSON。294 个文件，字节数见上表。字段至少有 `prefix` 与 `icons`；许多文件还有 `aliases`、`width`、`height`、`info`、`categories`。
- `collections.json`：`Record<prefix, IconifyInfo>`，289 项。`prepare` 会读到的运行时字段包括 `name`、`total`、`author`、`license`、`samples`、`height`、`category`、`tags`、`palette`、`hidden`。类型上用 `IconifyInfo`，不要在 `lookupCollections` 里挑字段，否则 `license.spdx` 等额外属性会在写出索引时丢。
- `collections.md`：人读目录，不参与 prepare。

版本差：Icônes 声明 `^2.2.559`，快照是 `2.2.565`。嵌入 2.2.565 的字节，不回退，也不再 `pnpm add @iconify/json`。

### 输出（`prepare` 生成，被忽略）

与 `temp/icones/AGENTS.md` 的 Generated data 一节相同：

| 文件 | 内容 |
| --- | --- |
| `public/collections/{id}.json` | 该集的完整 IconifyJSON，紧凑 JSON |
| `public/collections/{id}-meta.json` | info 加上 `icons: string[]` 与 `categories` |
| `public/collections-meta.json` | 全部集合的 meta 数组，约 7.5 MB |
| `public/collections.json` | 给人和代理的小索引：`id`、`name`、`total`、`category`、`author`、`license`、`licenseUrl`、`palette`、`deprecated` |
| `public/llms.txt` | `writeAgentFiles` 生成的说明 |
| `src/data/collections-info.json` | 打进客户端的集合列表，含 `sampleIcons` 与 `prepacked`，不含全量 SVG |

289 次循环。5 个孤儿文件没有对应的 `public/collections/*.json`。这是正确结果，不是漏拷。

### 浏览器内缓存（不改）

`src/store/indexedDB.ts` 的 `saveCollection(id, data)` / `loadCollection(id)` 仍缓存用户打开过的集合。它不是源数据，`prepare` 不读它，清站点数据即可重建。

### 迁移

没有在线迁移。步骤是一次性文件拷贝，然后 `prepare` 生成派生文件。以后若要换图标快照，替换 `json/`、`collections.json`、`collections.md`，改 `iconSetsSnapshot`，再跑 `prepare`。不要接回 icon-sets 的自动更新或 Renovate 对 `@iconify/json` 的每日合并。

拷贝手段在实现者的 shell 里执行，不要把带 `temp/` 的脚本留在仓库：

- 从 `temp/icones` 拷整棵树到根，排除 `.git`。根上已有的 `.codegraph` 与 `temp` 不要覆盖或删除。
- 从 `temp/icon-sets` 只拷 `json/`、`collections.json`、`collections.md`，以及 `lib/license.txt` → `src/icon-data/license.txt`。
- 不拷：`.git`、`node_modules`、`package-lock.json`、`package.json`、`composer.json`、`lib/Finder.php`、`src/`（由新的 `src/icon-data` 代替）、`vitest.config.cjs`、`vitest.config.mjs`、`sync-version.cjs`、`build.config.ts`、`css/`、`jest/`、`.eslintrc.json`、`.eslintignore`、`.npmignore`、`.prettierrc`、`.prettierignore`、`.editorconfig`、`renovate.json`、`CONTRIBUTING.md`、`readme.md`。

## Alternatives Considered

### 1. pnpm monorepo：`apps/icones` + `packages/icon-sets`

把查找器做成 workspace 包，Icônes 用 `workspace:*` 依赖它，JSON 仍放在包里。

被拒绝。产品决定是**一个应用**，不是多包仓库。多一个包就会把 `exports`、unbuild 或至少一条 workspace 协议带回来，`prepare` 还要决定依赖的是包的 `dir` 还是拷进 `public/` 的文件。`pnpm-workspace.yaml` 今天没有 `packages:` 字段，就是单包加 pnpm 设置；加上 `packages:` 会直接违反这个决定。

代价是 `src/icon-data` 不能被别的仓库当 `@iconify/json` 安装。这是可接受的：本应用 `private: true`，非目标里明确不发布。

### 2. 直接伺服 `json/`，不再复制到 `public/`

Vite 可以把 `json/` 挂成静态目录，或者 `prepare` 只生成 meta 与 `collections-info.json`，全量文件用源文件本身。能省下约 800 MB 的第二份拷贝，也少一次全量 `JSON.parse`。

被拒绝。产品决定保持 copy-to-public。客户端、SW 和 `llms.txt` 的 URL 都是 `/collections/{prefix}.json` 与 `/collections/{prefix}-meta.json`，不是 `/json/{prefix}.json`。源文件是格式化 JSON，还没有 `sampleIcons`、`prepacked`、`size`、改写后的 `category`。这些派生字段是 UI 的输入（`src/data/index.ts` 的 `CollectionInfo`）。不复制就要改 fetch 路径和 SW 的 `collectionUrl`，等于改产品 URL。

省磁盘的做法（符号链接、`copyFile` 不 parse）也会让 `prepacked` 失去与写出文件同一对象的保证，并在 Windows 上引入连接权限问题。保持 parse 后 `JSON.stringify` 的现有写路径。

### 3. 保留 unbuild 的 CJS+ESM 和 PHP

icon-sets 今天的 `build.config.ts` 用 unbuild，`rollup.emitCJS: true`，`package.json` 同时指向 `dist/index.cjs` 和 `dist/index.mjs`。测试分 `vitest.config.cjs` 与 `vitest.config.mjs`。PHP 走 `lib/Finder.php`。

被拒绝。要求是严格的单一 TypeScript 应用：不发第二份包，不新增 JavaScript、CJS 或 PHP 源文件。CJS 的 `__dirname` 回退和双 Vitest 配置只为那个发包形态服务。API 行为由 `src/icon-data` 的 ESM 源码和一份 TypeScript 测试覆盖。`tsx` 已经是 Icônes 跑 `prepare` 的方式，不需要 unbuild。

### 顺带放弃的做法

把 `public/collections` 符号链接到 `json/`：与方案 2 同样违背 copy-to-public，且 meta 文件根本不是源文件。不采用。

## Security & Privacy Considerations

这是一个没有账号体系的静态站点。没有新的服务端、没有新的密钥、没有新的遥测。

**图标不是可执行代码，但 SVG 正文会进 DOM。** Iconify 的上游说明称这些集已经去掉 script、事件、外链和光栅图（`temp/icon-sets/readme.md` 的 Validation 一节）。这次合并不重新清洗 294 个文件，也不新增 `innerHTML` 入口。已有的 `src/utils/pack.ts` 用 `innerHTML` 把 SVG 放进 `<symbol>`，这是现存行为，本设计不扩大它。不要把 `json/` 里的文件以字符串形式 `eval` 或塞进 `<script>`。

**许可证与隐私是同一件事的两面：不要把不是 MIT 的作品标成 MIT。** `package.json` 的 `"license": "MIT"` 不得被理解成图标作品的许可证。GPL、CC BY-SA、CC BY-NC、OFL 都在目录里。归属字段从 `collections.json` 原样流到 `public/collections.json`、`llms.txt` 和 `getLicenseComment`。bag 的分享链接继续只含 hash 里的图标 id（`/bag#mdi:home,carbon:add`），id 不作为查询串发到服务器。本设计不把 hash 改到 query。

**Service Worker 的来源。** `src/sw.ts` 只拦截三个 Iconify API 主机上的 `*.json?icons=` 请求，并用本地集合回答。不要扩大 `fetchRegex` 的主机列表，不要缓存 POST，不要把 `access-control-allow-origin: *` 套到导航请求上。`buildCollectionResponseHeaders` 里的 CORS 头是现有行为，只用于这个 JSON 子集响应。

**依赖边界。** `@iconify/utils` 成为直接依赖后，客户端不再靠 `shamefullyHoist` 碰到传递包。`pnpm-workspace.yaml` 的 `trustPolicy: no-downgrade` 与 `trustPolicyExclude` 保持不变。不要为了装 `@iconify/json` 关闭 trust policy。

**`temp/` 不是运行时依赖。** 它含有两边的 `.git` 和 icon-sets 的 `node_modules`。脚本若回读 `temp/`，就会把废弃的 2.2.559 声明、PHP 树或另一份 JSON 混进生成物。验收时在根上搜索脚本与配置（排除 `temp/`、`.codegraph/`、`docs/`）不得出现 `temp/` 或 `node_modules/@iconify/json`。

**PWA 存储。** 把约 800 MB 在 SW 安装时预缓存进浏览器是拒绝服务，不是离线功能。`maximumFileSizeToCacheInBytes` 管不到 `includeAssets`，所以不能靠它拒绝 `fluent-emoji.json`（103,675,099 字节）。白名单只 precache 图标、`search.xml`、`collections-meta.json`、`collections.json` 和 `llms.txt`。全量集合与每集 meta 仍由 `getCollection` 按需 `fetch`，用户打开后再进入运行时 Cache Storage / IndexedDB。

## Observability

没有服务端进程，因此没有集中日志、指标或告警。可观察性是本地命令的退出码和 prepare 的失败方式。

- `prepare` 保持顺序循环。某个 id 缺文件或 JSON 非法时，异常冒泡，`tsx` 以非零退出。不要 catch 后继续，否则 UI 会悄悄少一个集合。
- 不新加日志框架。允许在循环里对 stdout 打一行进度（`index/total id`），便于判断 799 MB 的读取是不是还活着。这一行不是产品功能，不得写入 `public/`。若不加，至少不要把 `console` 重定向掉。预计耗时是数分钟，取决于磁盘，本设计不写死一个秒数。
- 客户端已有的可观察点保持：`src/utils/predict.ts` 在 WebGPU 模型失败时 `console.warn('[icones] ...')`。不要把搜索失败改成静默。
- 冒烟是两条 HTTP 检查，而不是新的指标：`/` 返回 200 且 HTML 里有 `Icônes`；`/collections/mdi-meta.json` 返回 200 且 JSON 里能看到 `mdi` 与图标名列表。这证明 `prepare` 的派生文件被 Vite 的 `public/` 映射伺服，而不是证明生产 SW 已注册。
- `pnpm lint`、`pnpm typecheck`、`pnpm test --run` 的退出码就是这轮的质量门。没有远程 CI 需要打通。仓库里的 `.github/workflows/ci.yml` 若将来在别的机器上跑，`build` job 会执行重的 `pnpm build`；那是预期，不是本轮本地门禁。

## Rollout Plan

没有功能开关，没有线上分阶段，没有要回滚的部署。`temp/` 是回滚副本：实现搞砸时删掉根上除 `temp/` 和 `.codegraph` 以外的新文件即可，不要动 `temp/`。

实现顺序就是文末 PR Plan。PR 1 之后，运行时已经只读根上的 `json/`，并且 `vite.config.ts` 的 `includeAssets` 已是白名单。后续包只改根上的测试和 ESLint，不再读 `temp/`。

### 本轮完成定义

按这个顺序，在根上执行。全部在 Windows PowerShell 下通过 pnpm 启动，不依赖 Git Bash。

1. `pnpm install`  
   安装依赖并经由 `postinstall` 做全量 prepare。结束时必须存在 `public/collections/mdi.json`、`public/collections/mdi-meta.json`、`public/collections-meta.json`、`public/collections.json`、`public/llms.txt`、`src/data/collections-info.json`。`public/collections` 下应有 289 个 `{id}.json` 和 289 个 `{id}-meta.json`（共 578 个文件），外加目录外的那三份聚合文件。不应出现只为 5 个孤儿 id 生成的 meta。
2. `pnpm lint`
3. `pnpm typecheck`  
   必须在第 1 步之后。`src/data/index.ts` 要解析 `collections-info.json`。
4. `pnpm test --run`  
   包含原 `test/*.test.ts` 和 `src/icon-data/index.test.ts`。
5. 开发服务器冒烟，不要用带 `--open` 的 `pnpm dev`：  
   `pnpm exec vite --port 3333 --strictPort`  
   请求 `http://127.0.0.1:3333/` 与 `http://127.0.0.1:3333/collections/mdi-meta.json`，确认前者是 Icônes 的 HTML、后者是该集的 meta。然后停掉进程。不要留一个后台 Vite。
6. 边界检查：在根上搜索，排除 `temp/`、`.codegraph/` 和 `docs/`。`package.json`、`scripts/`、`src/`、`vite.config.ts`、`netlify.toml`、`eslint.config.ts`、`tsconfig.json`、`pnpm-workspace.yaml`、`.github/renovate.json` 中不得出现 `temp/` 或 `@iconify/json`。`src/` 里除 `src/icon-data/` 外不得 import `node:fs` 或 `pathe`。`vite.config.ts` 的 `includeAssets` 必须正好是 `favicon.svg`、`favicon-dark.svg`、`apple-touch-icon.png`、`android-chrome-192x192.png`、`android-chrome-512x512.png`、`search.xml`、`collections-meta.json`、`collections.json`、`llms.txt`，不得残留 `fg.sync`，也不得匹配 `collections/**`。`.github/renovate.json` 仍须保留每周的 `all non-major dependencies` 分组，且没有 `excludePackageNames` 和每日 automerge。

### `pnpm build` 的定义（本轮不作为同一条门槛）

```text
pnpm build
= cross-env NODE_OPTIONS=--max-old-space-size=4096 tsx scripts/prepare.ts
  && cross-env NODE_ENV=production vite build
```

它会把 `prepare` 再跑一遍，再让 Vite 把约 800 MB 的 `public/` 复制进 `dist/`（静态发布仍要这些文件），并做 PWA `injectManifest`。复制进 `dist/` 和写进 SW precache 不是一回事：磁盘上的 `dist/collections/**` 继续存在，precache 清单只含白名单。这和“刚刚跑完的全量 prepare”叠在一起，时间和磁盘都不适合作为同一次验收的必过项。命令必须存在且在 Windows 上语法正确。不要把“构建没因 10 MiB 报错”理解成集合正文没有进 precache；那个上限本来就不会拒绝 `includeAssets`。白名单在 PR 1 里就改好，不挂在某次构建失败之后。不要提高 10 MiB 上限，也不要关掉 PWA。

`netlify.toml` 保持 `command = "pnpm run build"`、`publish = "dist"`、`NODE_VERSION = "24"`、SPA `/*` → `/index.html` 200。不执行部署。

## Open Questions

无。

## References

- `temp/icones/AGENTS.md`：命令、生成文件、URL、Sekiso 分层、WebMCP。
- `temp/icones/package.json`：脚本、`@iconify/json` `^2.2.559`、`packageManager` `pnpm@12.21.0`。
- `temp/icones/scripts/prepare.ts`：`prepareJSON`、`writeAgentFiles`、`humanFileSize`，以及 `node_modules/@iconify/json` 路径。
- `temp/icones/vite.config.ts`：`VitePWA`、`maximumFileSizeToCacheInBytes`、`SvgPackerVitePlugin`、`__BUILD_TIME__`。
- `temp/icones/src/sw.ts`：`getIcons`、`getCollection`、`fetchRegex`。
- `temp/icones/src/utils/svg/transformers.ts`：`encodeSvgForCss`。
- `temp/icones/src/env.ts`：`isVSCode`、`staticPath`。
- `temp/icones/src/data/index.ts`：`downloadAndInstall`、`getCollectionMeta`、`getFullMeta`、`preInstall`。
- `temp/icones/src/store/indexedDB.ts`：另一份 `loadCollection` / `saveCollection`。
- `temp/icones/src/store/dark.ts`、`src/store/theme.ts`、`src/sekiso/app.ts`：暗色与三套主题。
- `temp/icones/src/hooks/search.ts`、`src/utils/predict.ts`、`src/utils/agent-tools.ts`、`src/utils/worker/index.ts`。
- `temp/icones/eslint.config.ts`、`.gitignore`、`netlify.toml`、`pnpm-workspace.yaml`、`.github/workflows/ci.yml`、`.github/renovate.json`。
- `temp/icones/pnpm-lock.yaml`：`@iconify/utils@3.1.7` 来自 `@unocss/preset-icons`。
- `temp/icon-sets/package.json`：版本 `2.2.565`，unbuild 双格式，`test:cjs` / `test:esm`。
- `temp/icon-sets/src/index.ts`：`dir`、`locate`、`loadCollection`、`lookupCollection`、`lookupCollections`。
- `temp/icon-sets/src/locate.test.ts`、`src/loadCollection.test.ts`、`vitest.config.mjs`。
- `temp/icon-sets/lib/license.txt`、`collections.md`、`collections.json`。
- IconifyJSON 格式：<https://iconify.design/docs/types/iconify-json.html>
- WebMCP（代码注释已引用）：<https://webmachinelearning.github.io/webmcp/>

## Key Decisions

1. **一个应用，落在仓库根。** 不是 pnpm 多包，也不是继续发布的 `@iconify/json`。用户已确认。一个 `package.json` 让 `prepare`、Vitest 和 Vite 共享同一份 TypeScript，没有 workspace 协议要维护。
2. **保持 prepare-copy，全量 294 个文件。** 用户已确认。客户端和 SW 的 URL 是 `/collections/...`，派生的 `prepacked` 与 meta 也不是源文件。直接伺服 `json/` 会改这些 URL。
3. **API 留在 `src/icon-data`，不发 CJS/ESM，不留 PHP。** 用户要求全局 TypeScript。五个导出的运行时行为保留；unbuild、`.cjs`、`.mjs`、`Finder.php` 只为已取消的发包形态服务。
4. **用户可见行为全部保留，含 Netlify 配置。** 不部署、不翻译、不改名。包名 `icones`，`private: true`。避免融合演变成一次 UI 重写。
5. **只用 pnpm `12.23.0`，`engines.node` 为 `>=24`。** 与已安装的 pnpm 和 Netlify 的 Node 24 对齐，同时允许宿主的 Node 26。删除 `package-lock.json` 这一路。`cross-env` 让 `build` 与 `dev-pwa` 在 PowerShell 下生效。
6. **`temp/` 只是一次性拷贝源。** 拷贝之后任何脚本、import、配置都不引用它，也不删除它，不 `git init`，不提交。避免两份数据源。
7. **验收与生产构建分开。** 本轮必过的是 `pnpm install`、`lint`、`typecheck`、`test --run`、全量 prepare（含在 install 里）和开发服务器冒烟。`pnpm build` 定义清楚，但因为 `dist/` 会再复制约 800 MB，不和这次 prepare 绑成同一条门槛。
8. **新代码与改动代码只使用 TypeScript。** 不新增 JS、CJS、PHP。
9. **`dir` 用 `import.meta.url` 向上两级，不用 cwd，不留 CJS `__dirname` 回退。** 文件从 `src/index.ts` 挪到 `src/icon-data/index.ts` 后，原来的 `../` 会指到 `src/` 而不是根，那是错的。cwd 在 Vite 或测试改变工作目录时会漂。没有 CJS 构建，回退分支是死代码。
10. **路径库继续用 `pathe`。** 原 API 在 Windows 上返回正斜杠。换成 `node:path` 会改变 `locate` 的字符串值。
11. **`@iconify/utils` 设为直接依赖 `^3.1.7`。** `getIcons` 和 `encodeSvgForCss` 已在客户端使用，却只存在于传递依赖里。hoist 不是依赖声明。
12. **查找器类型用 `@iconify/types`，客户端仍用 `iconify-icon`。** 与各自现有 import 一致，避免为了类型统一去改 Vue 文件。
13. **两份 `loadCollection` 共存、不改名。** 一个读磁盘，一个读 IndexedDB。改名会让移植后的测试和现有客户端同时偏离已有名字。
14. **289 个集合进 UI，294 个文件进 `json/`。** `prepare` 的清单是 `collections.json`。不为 `bubbles`、`devicon-line`、`devicon-original`、`emblemicons`、`streamline-guidance` 编造条目。
15. **快照版本记为 `iconSetsSnapshot = '2.2.565'`。** 应用版本仍是 `0.0.0`。两者不是同一个数。
16. **prepare 顺序执行，并用 4096 MB 的 Node 堆。** 最大单文件 98.9 MB。并行解析没有收益，只有 OOM。
17. **ESLint 显式忽略 `json/**`、`collections.json`、`collections.md` 和生成物。** 没有 git 目录时不能指望 gitignore 集成。`formatters: true` 扫进这些文件会毁掉 lint。
18. **`json/` 不进 `.gitignore`，`public/collections/**` 继续忽略。** 源与生成物必须能区分。本轮仍然不初始化 git。
19. **客户端禁止 import `src/icon-data`、`node:fs` 和 `pathe`，并且模式覆盖任意相对深度。** `no-restricted-imports` 的 `group` 使用 `**/icon-data`、`**/icon-data/**`、`pathe`、`pathe/**`，外加 `node:fs`、`node:fs/*`、`node:url`、`fs`、`fs/*`。`ignores` 为 `src/icon-data/**`。这个对象追加为现有 `antfu(...)` 的参数，不替换 Antfu / Sekiso。只列 `../icon-data` 会放过 `src/utils/**` 和 `src/sekiso/**`。
20. **测试不启用 Vitest globals，并且 `locate` 相对 `dir` 断言。** 与 `test/*.test.ts` 的写法一致，又不再依赖 cwd。断言强度与原来的“指向 `json/mdi.json`”相同。
21. **许可证分层保留。** 应用与查找器是 MIT；图标集以 `collections.md` 和 `collections.json` 为准。不重新授权。`README.md` 用一段英文说明这一点。
22. **只删除 Renovate 里针对 `@iconify/json` 的每日 automerge 规则。** 每周的 `matchPackagePatterns: ["*"]` 分组保留，并去掉 `excludePackageNames` 和 “except @iconify/json” 描述。删掉整条每周规则会让所有依赖失去分组。图标快照仍改为手动替换，本轮不做自动同步。
23. **`includeAssets` 在 PR 1 收成九项白名单，不等待体积错误。** 列表是两个 favicon、三张 PWA/apple 图标、`search.xml`、`collections-meta.json`、`collections.json`、`llms.txt`。排除 `collections/**`。`maximumFileSizeToCacheInBytes` 保持 10 MiB，且它不约束 `includeAssets`（条目进入 `additionalManifestEntries` 时已经有 `revision`）。`globPatterns` 不改。集合正文继续走 `getCollection`。
24. **`pnpm-workspace.yaml` 保持为设置文件，不变成 workspace。** 现有 hoist、trust policy 和 overrides 是 Icônes 能安装的条件之一，不在这次融合里重调。

## PR Plan

没有 git remote，也不会开 GitHub PR。下面的包是实现顺序。每个包都只改根上的文件。PR 1 完成之后，任何包都不得在运行时读取 `temp/`。

### PR 1

- **PR title:** `chore: fuse icones into one root app and embed icon JSON`
- **Files/components affected:**
  - 从 `temp/icones` 拷入根的整棵应用树（排除 `.git`）：`src/**`（尚不含 `icon-data`）、`test/**`、`public/**` 静态图标、`scripts/prepare.ts`、`index.html`、`vite.config.ts`、`uno.config` 即 `unocss.config.ts`、`tsconfig.json`、`eslint.config.ts`、`netlify.toml`、`AGENTS.md`、`README.md`、`LICENSE`、`pnpm-workspace.yaml`、`.vscode/**`、`.github/**`、现有 `.gitignore`、`pnpm-lock.yaml`
  - 从 `temp/icon-sets` 选择性拷贝：`json/**`（294）、`collections.json`、`collections.md`、`lib/license.txt` → `src/icon-data/license.txt`
  - 新写：`src/icon-data/index.ts`、`docs/design.md`（本文副本）
  - 修改：`scripts/prepare.ts`（改为 `lookupCollections` / `lookupCollection`）、`package.json`（`packageManager`、`engines`、脚本、`cross-env`、`@iconify/utils`、`pathe`、`@iconify/types`、`@types/node`，删除 `@iconify/json`；`fast-glob` 随 `vite.config.ts` 的改动从 devDependencies 删除）、`vite.config.ts`（`includeAssets` 改为九项白名单，删掉 `fg` import；`globPatterns` 与 10 MiB 上限不动）、`eslint.config.ts`（数据文件 ignores）、`AGENTS.md`（数据来源与命令）、`README.md`（许可证段落）、`.github/renovate.json`（只删每日 `@iconify/json` automerge；每周分组去掉 `excludePackageNames`，保留 `groupName`）
  - 由 `pnpm install` 生成或刷新：`pnpm-lock.yaml`、`public/collections/**`、`public/collections-meta.json`、`public/collections.json`、`public/llms.txt`、`src/data/collections-info.json`
  - 明确不加入：icon-sets 的 `node_modules`、`.git`、`package-lock.json`、PHP、`vitest.config.*`、`build.config.ts`、`sync-version.cjs`、`css/`、`jest/`
- **Dependencies:** 无。必须第一个做。
- **Brief description:** 立起单包骨架，把 2.2.565 快照放到根上，让 `prepare` 只通过 `src/icon-data` 读 `json/` 与 `collections.json`，并把 Windows 可运行的脚本和直接依赖一次写进 `package.json`。同一包里把 `vite.config.ts` 的 `includeAssets` 改成显式白名单（favicon、PWA 图标、`search.xml`、`collections-meta.json`、`collections.json`、`llms.txt`），排除 `collections/**`。不要等 `pnpm build` 抛出体积错误；10 MiB 上限不会拒绝已经带 `revision` 的 `additionalManifestEntries`。Renovate 只删每日 automerge 那一条。结束后 `postinstall` 能生成与今天相同的 `public/` 输出。不在这一包里移植 API 测试，也不在这一包里加客户端 import 禁令（数据文件的 ignores 要加，否则 lint 会扫进 `json/`）。
- **Parallel:** 否。后续包都依赖这棵树已经不再指向 `temp/`。

### PR 2

- **PR title:** `test: port icon-sets locate and loadCollection tests`
- **Files/components affected:** `src/icon-data/index.test.ts`（新文件）。不改 `src/icon-data/index.ts`，除非断言暴露出路径拼接错误，那时只修 `locate` / `dir` 的实现偏差，不改导出名称。
- **Dependencies:** PR 1。
- **Brief description:** 把 `temp/icon-sets/src/locate.test.ts` 与 `src/loadCollection.test.ts` 合并成一份具名导入的 Vitest 测试。`locate('mdi')` 相对 `dir` 断言；`lookupCollections` 非空；`mdi`、`websymbol`、`fa` 的 `prefix` 正确。测试读 `json/`，不读 `public/`，不读 `temp/`。
- **Parallel:** 可以与 PR 3 并行。两者不改同一文件。

### PR 3

- **PR title:** `build: keep node:fs out of the Vue client bundle`
- **Files/components affected:** `eslint.config.ts`（把 `no-restricted-imports` 追加为 `antfu(...)` 的最后一个参数）。不改 `vite.config.ts`（白名单已在 PR 1）。不要把违规 import 留在树里。
- **Dependencies:** PR 1。
- **Brief description:** 在现有 `antfu(...)` 调用末尾追加一条 flat config：`files` 为 `src/**/*.{ts,vue,tsx}`，`ignores` 为 `src/icon-data/**`，`group` 含 `**/icon-data`、`**/icon-data/**`、`pathe`、`pathe/**`，以及 `node:fs`、`node:fs/*`、`node:url`、`fs`、`fs/*`。不要只写 `../icon-data` 或 `./icon-data`。合入前用一次嵌套路径夹具确认模式匹配的是说明符而不是只匹配一层 `../`：对 `src/sekiso/themes/original/index.ts` 或 `src/utils/svg/transformers.ts` 喂一条 `import '../../../icon-data'`（以及一条 `import 'pathe/utils'`），ESLint 必须报 `no-restricted-imports`；然后删掉夹具，不把这个 import 留在仓库里。再跑 `pnpm lint`，确认 `src/icon-data/index.ts` 自己的 `node:fs`、`node:url`、`pathe` import 仍然通过。
- **Parallel:** 可以与 PR 2 并行。两者不改同一文件。
