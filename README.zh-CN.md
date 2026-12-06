# Icons

[English](./README.md) | 简体中文

在浏览器里即时搜索 [Iconify](https://iconify.design) 收录的开源图标。这个仓库是 Lyong2024 自己改过的备份：https://github.com/Lyong2024/icons

搜索本身不会请求 Iconify 的接口。复制出来的 URL 和 CSS 片段仍可能指向 https://api.iconify.design。在本应用里，单个图标是 `GET /{prefix}/{name}.svg`，由 Vite 的 dev/preview 服务器和 Netlify function 响应。纯静态的 `dist/` 里没有这些 SVG 文件，那里用 `/collections/{prefix}.json`。

<p align="center">
  <img src="./screenshots/1.png" alt="图标集合" width="720">
</p>

## 功能

- 对已索引的图标集做模糊搜索，支持 [fzf 语法](https://github.com/junegunn/fzf#search-syntax)：`'exact`、`^prefix`、`suffix$`、`!exclude`、`a | b`。
- 图标袋可以把选中的图标打成字体，也可以复制 SVG、Vue、React、Svelte、CSS 用法。
- 分类、收藏、暗色模式，以及三套主题：`original`、`washi`、`geist`。
- 状态写在 URL 里。图标袋放在 hash 中，名称不会发给服务器。
- 带 PWA、VS Code webview，以及给浏览器里的智能体用的 WebMCP 工具。

集合网格的尺寸是 32、40、48、64、80（默认 32）。首页的分类卡片保持各主题自己的尺寸，不跟随这项设置。

## 环境

- Node.js 24 或更高
- pnpm 12.23.0（以 `package.json` 的 `packageManager` 为准）

## 开始

```bash
pnpm install
pnpm dev
```

`pnpm install` 会执行 `scripts/prepare.ts`。它读取 `json/` 和 `collections.json`，写出 `public/` 下的静态文件和 `src/data/collections-info.json`。第一次安装大约需要数 GB 磁盘。脚本已经把 Node 堆设为 4 GB。

开发服务器在 3000 端口。

推送一个 git tag 会打出静态站点，并把 `icons-static.zip` 挂到该 GitHub release 上。解压后在 `dist` 目录执行 `python -m http.server`，或把 nginx 的站点根目录指到同一文件夹并保持默认的 `index.html`。首页、设置、图标袋和每个分类都是真实页面，资源地址相对这个文件夹。

### Docker

在要提供服务的机器上先执行 `pnpm install`，再启动：

```bash
docker run -d --name icones --restart unless-stopped \
  -v "$PWD":/app -w /app -p 3000:3000 \
  node:24-bookworm-slim \
  node ./node_modules/vite/bin/vite.js --host 0.0.0.0 --port 3000
```

镜像里不需要再放一份 `json/`。目录挂载就是应用本身。`node_modules` 必须在那台机器的架构上安装。

| 命令                | 作用                               |
| ------------------- | ---------------------------------- |
| `pnpm dev`          | 在 3000 端口启动 Vite              |
| `pnpm dev-pwa`      | 同时启用 Service Worker            |
| `pnpm lint`         | ESLint                             |
| `pnpm typecheck`    | `vue-tsc --noEmit`                 |
| `pnpm test --run`   | 跑一遍 Vitest                      |
| `pnpm build`        | 生成数据并构建到 `dist/`           |
| `pnpm check:themes` | 按 `src/sekiso/schema.ts` 检查主题 |

## 目录

```text
json/                  Iconify JSON 快照（294 个文件）
collections.json       prepare 使用的集合索引
collections.md         各图标集的许可证说明
src/icon-data/         Node API：locate、loadCollection、lookupCollection
src/                   Vue 应用
scripts/prepare.ts     从快照生成 public/collections
public/collections/    由快照生成
```

浏览器不会加载 `src/icon-data`。那个模块会读磁盘。

## 图标数据

快照版本是 Iconify icon sets **2.2.565**（`src/icon-data/index.ts` 里的 `iconSetsSnapshot`）。`prepare` 会发布 `collections.json` 里的 289 个集合。另外 5 个 JSON 文件留在磁盘上，不出现在界面里。

以后要换快照，替换 `json/`、`collections.json` 和 `collections.md`，改 `iconSetsSnapshot`，再执行 `pnpm exec tsx scripts/prepare.ts`。

主题用到的 `carbon`、`lucide`、`ph`、`logos`、`la` 在构建时从这份快照读取，不依赖 npm 上的 `@iconify/json`。

## 地址

- `/collection/all?s=home` 搜索全部集合
- `/collection/mdi?s=arrow&category=Navigation` 在一个集合的一个分类里搜索
- `/collection/mdi?icon=mdi:home` 打开一个图标
- `/bag#mdi:home,carbon:add` 打开分享的图标袋
- `/?theme=washi` 选择主题（`original`、`washi`、`geist`）

## 来源

浏览器基于 Anthony Fu 的 [Icônes](https://github.com/antfu/icones)。图标集和查找函数来自 Vjacheslav Trushkin 的 [Iconify](https://github.com/iconify/icon-sets)。这个仓库把二者收成一个应用。

## 许可证

应用代码和查找模块是 MIT，见 [LICENSE](./LICENSE) 和 `src/icon-data/license.txt`。

图标本身并不都是 MIT。每个集合的许可证写在 [`collections.md`](./collections.md) 和 `collections.json` 里。使用前请核对。有的许可证要求署名。
