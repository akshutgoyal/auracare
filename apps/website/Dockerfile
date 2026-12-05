# syntax=docker/dockerfile:1

# ─────────────────────────────────────────────────────────────
# AuraCare Website — Next.js 15
#
# NEXT_PUBLIC_API_URL is inlined into the client bundle at BUILD time,
# so it must be supplied as a build arg, not just a runtime env var.
# ─────────────────────────────────────────────────────────────

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@12.11.2 --activate

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/website/package.json ./apps/website/
COPY apps/api/package.json ./apps/api/
COPY apps/admin/package.json ./apps/admin/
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
# When set, /api/* is proxied to this origin so the browser stays same-origin
# and the refresh cookie remains first-party.
ARG API_PROXY_TARGET
ENV API_PROXY_TARGET=${API_PROXY_TARGET}
ENV NEXT_TELEMETRY_DISABLED=1

COPY packages/shared-types ./packages/shared-types
COPY packages/config ./packages/config
COPY packages/validation ./packages/validation
COPY packages/ui ./packages/ui
COPY apps/website ./apps/website

RUN pnpm --filter @auracare/shared-types build \
 && pnpm --filter @auracare/config build \
 && pnpm --filter @auracare/validation build \
 && pnpm --filter @auracare/ui build \
 && pnpm --filter @auracare/website build

FROM node:${NODE_VERSION}-alpine AS runtime
RUN apk add --no-cache dumb-init
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

# `next start` needs node_modules and the built .next output. The app has no
# public/ directory — fonts are bundled by next/font and served from
# .next/static — so nothing else has to be copied.
COPY --from=build --chown=node:node /repo/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/apps/website/.next ./apps/website/.next
COPY --from=build --chown=node:node /repo/apps/website/package.json ./apps/website/package.json
COPY --from=build --chown=node:node /repo/apps/website/next.config.mjs ./apps/website/next.config.mjs

USER node
WORKDIR /app/apps/website

EXPOSE 3000
ENTRYPOINT ["dumb-init", "--"]
# $PORT is injected by hosts such as Render; 3000 is the local default.
CMD ["sh", "-c", "../../node_modules/.bin/next start -p ${PORT:-3000}"]
