# syntax=docker/dockerfile:1

# ─────────────────────────────────────────────────────────────
# AuraCare Admin — Next.js 15
#
# Mirrors the website image, but on port 3001. This panel should sit
# behind Cloudflare Access (or an equivalent zero-trust proxy) so it is
# never publicly routable — see docs/DEPLOYMENT.md.
# ─────────────────────────────────────────────────────────────

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@12.11.2 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/admin/package.json ./apps/admin/
COPY apps/website/package.json ./apps/website/
COPY apps/api/package.json ./apps/api/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/config/package.json ./packages/config/
COPY packages/validation/package.json ./packages/validation/
COPY packages/ui/package.json ./packages/ui/
COPY packages/database/package.json ./packages/database/

RUN pnpm install --frozen-lockfile

FROM deps AS build
WORKDIR /repo

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_TELEMETRY_DISABLED=1

COPY packages/shared-types ./packages/shared-types
COPY packages/config ./packages/config
COPY packages/validation ./packages/validation
COPY packages/ui ./packages/ui
COPY apps/admin ./apps/admin

RUN pnpm --filter @auracare/shared-types build \
 && pnpm --filter @auracare/config build \
 && pnpm --filter @auracare/validation build \
 && pnpm --filter @auracare/ui build \
 && pnpm --filter @auracare/admin build

FROM node:${NODE_VERSION}-alpine AS runtime
RUN apk add --no-cache dumb-init
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=build --chown=node:node /repo/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/apps/admin/.next ./apps/admin/.next
COPY --from=build --chown=node:node /repo/apps/admin/package.json ./apps/admin/package.json
COPY --from=build --chown=node:node /repo/apps/admin/next.config.mjs ./apps/admin/next.config.mjs

USER node
WORKDIR /app/apps/admin

EXPOSE 3001
ENTRYPOINT ["dumb-init", "--"]
# $PORT is injected by hosts such as Render; 3001 is the local default.
CMD ["sh", "-c", "../../node_modules/.bin/next start -p ${PORT:-3001}"]
