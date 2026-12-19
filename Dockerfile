FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma needs openssl at build time and at run time.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
ENV UPLOAD_DIR=/data/uploads
# A hospital LAN may have no internet: stop tools from trying to reach it.
ENV NEXT_IGNORE_INCORRECT_LOCKFILE=1 NPM_CONFIG_UPDATE_NOTIFIER=false PRISMA_HIDE_UPDATE_MESSAGE=1 CHECKPOINT_DISABLE=1
COPY --from=deps /app/node_modules ./node_modules
RUN mkdir -p /data/uploads /data/secrets && chown node:node /data/uploads /data/secrets
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build /app/package.json /app/next.config.ts /app/tsconfig.json ./
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/docker ./docker
# Drop development packages, then regenerate the Prisma client they do not own.
RUN npm prune --omit=dev && npx prisma generate
USER node
EXPOSE 3007
CMD ["sh", "docker/start.sh"]
