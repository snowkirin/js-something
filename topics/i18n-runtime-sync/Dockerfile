FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@10.27.0 --activate

FROM base AS dependencies
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY topics/i18n-runtime-sync/package.json topics/i18n-runtime-sync/package.json
RUN pnpm install --frozen-lockfile --filter @js-something/i18n-runtime-sync...

FROM base AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/topics/i18n-runtime-sync/node_modules ./topics/i18n-runtime-sync/node_modules
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY topics/i18n-runtime-sync ./topics/i18n-runtime-sync
RUN pnpm --filter @js-something/i18n-runtime-sync build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/topics/i18n-runtime-sync/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/topics/i18n-runtime-sync/.next/static ./topics/i18n-runtime-sync/.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "topics/i18n-runtime-sync/server.js"]
