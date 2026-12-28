FROM node:22-alpine AS base
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
COPY client/package.json ./client/
COPY server/package.json ./server/

FROM base AS build
ENV ASTRO_TELEMETRY_DISABLED=1
RUN npm ci --no-audit --no-fund
COPY server/prisma ./server/prisma
COPY server/prisma.config.ts server/tsconfig.json ./server/
RUN npm run db:generate --workspace server
COPY server/src ./server/src
COPY client/astro.config.mjs client/tailwind.config.mjs client/tsconfig.json ./client/
COPY client/public ./client/public
COPY client/src ./client/src
# The sign-in scene shares the rider models and animation with cadiv.cc.
COPY marketing/src/scripts/crank.ts marketing/src/scripts/peloton.ts ./marketing/src/scripts/
RUN npm run build

FROM base AS production
ENV NODE_ENV=production
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/client/dist ./client/dist
COPY server/prisma ./server/prisma
COPY server/prisma.config.ts ./server/
COPY --chmod=755 docker-entrypoint.sh /app/docker-entrypoint.sh
EXPOSE 4000 4321
ENTRYPOINT ["/app/docker-entrypoint.sh"]
