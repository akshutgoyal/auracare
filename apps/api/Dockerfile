# syntax=docker/dockerfile:1

# ─────────────────────────────────────────────────────────────
# AuraCare API — Express + Prisma
#
# Multi-stage: the builder compiles the TypeScript packages and the
# runtime stage carries only the API's production dependencies.
# ─────────────────────────────────────────────────────────────

ARG NODE_VERSION=22

# ── Stage 1: dependencies ────────────────────────────────────
FROM node:${NODE_VERSION}-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /repo

RUN corepack enable && corepack prepare pnpm@12.11.2 --activate

# Copy only manifests first so this layer is cached until dependencies change.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/config/package.json ./packages/config/
COPY packages/validation/package.json ./packages/validation/
COPY packages/ui/package.json ./packages/ui/
COPY packages/database/package.json ./packages/database/
COPY apps/website/package.json ./apps/website/
COPY apps/admin/package.json ./apps/admin/

RUN pnpm install --frozen-lockfile

# ── Stage 2: build ───────────────────────────────────────────
FROM deps AS build
WORKDIR /repo

# Prisma needs the schema before it can generate a client.
COPY packages/database ./packages/database
COPY packages/shared-types ./packages/shared-types
COPY packages/config ./packages/config
COPY packages/validation ./packages/validation
COPY packages/ui ./packages/ui
COPY apps/api ./apps/api

# Shared packages must be built before the API: it imports their dist output.
RUN pnpm --filter @auracare/database build \
 && pnpm --filter @auracare/shared-types build \
 && pnpm --filter @auracare/config build \
 && pnpm --filter @auracare/validation build \
 && pnpm --filter @auracare/ui build \
 && pnpm --filter @auracare/api build

# Produce a self-contained directory: compiled output plus every workspace
# dependency it needs, with production node_modules only. Source and test
# files are dropped — they are never read at runtime and only bloat the image.
RUN pnpm --filter @auracare/api deploy --prod /out \
 && rm -rf /out/src /out/test /out/tsconfig.json /out/tsconfig.build.json /out/vitest.config.ts

# `pnpm deploy` lays down a fresh @prisma/client stub, discarding the client
# generated earlier. Regenerate against the deployed tree, or the container
# dies at startup with "did not initialize yet".
RUN cd /out \
 && cp -r /repo/packages/database/prisma ./prisma-tmp \
 && npx prisma generate --schema=./prisma-tmp/schema.prisma \
 && mkdir -p ./prisma \
 && cp ./prisma-tmp/schema.prisma ./prisma/schema.prisma \
 && cp -r ./prisma-tmp/migrations ./prisma/migrations \
 && rm -rf ./prisma-tmp

# ── Stage 3: runtime ─────────────────────────────────────────
FROM node:${NODE_VERSION}-alpine AS runtime
RUN apk add --no-cache openssl dumb-init

ENV NODE_ENV=production
ENV PORT=4000

# Run unprivileged. The node image already ships a `node` user.
WORKDIR /app

COPY --from=build --chown=node:node /out ./

# Prisma needs the schema at runtime for `migrate deploy`.
RUN mkdir -p /app/prisma && chown node:node /app/prisma
COPY --from=build --chown=node:node /repo/packages/database/prisma/schema.prisma /app/prisma/schema.prisma
COPY --from=build --chown=node:node /repo/packages/database/prisma/migrations /app/prisma/migrations

USER node

EXPOSE 4000

# dumb-init reaps zombies and forwards SIGTERM so the graceful shutdown in
# server.ts actually runs.
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.js"]
