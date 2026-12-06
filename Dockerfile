FROM node:24-bookworm-slim

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@12.23.0 --activate

EXPOSE 3000

# The icon snapshot is hundreds of megabytes. Mount the repo at /app
# and run `pnpm install` once so prepare can write public/collections.
CMD ["node", "node_modules/vite/bin/vite.js", "--host", "0.0.0.0", "--port", "3000"]
