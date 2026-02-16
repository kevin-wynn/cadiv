# ── build server ──
FROM node:22-alpine AS server-builder

WORKDIR /build/server

COPY server/package.json ./
RUN npm install

COPY server/prisma ./prisma
COPY server/prisma.config.ts ./
RUN npx prisma generate

COPY server/tsconfig.json ./
COPY server/src ./src
RUN npm run build

# ── build client ──
FROM node:22-alpine AS client-builder

WORKDIR /build/client

COPY client/package.json ./
RUN npm install

COPY client/astro.config.mjs client/tailwind.config.mjs client/tsconfig.json ./
COPY client/public ./public
COPY client/src ./src

RUN npm run build

# ── production ──
FROM node:22-alpine

WORKDIR /app

# Server
COPY server/package.json ./server/package.json
RUN cd server && npm install --omit=dev

COPY --from=server-builder /build/server/dist ./server/dist
COPY --from=server-builder /build/server/src/generated ./server/src/generated
COPY server/prisma ./server/prisma
COPY server/prisma.config.ts ./server/

# Client
COPY client/package.json ./client/package.json
RUN cd client && npm install --omit=dev

COPY --from=client-builder /build/client/dist ./client/dist
COPY client/astro.config.mjs client/tailwind.config.mjs client/tsconfig.json ./client/
COPY client/public ./client/public
COPY client/src ./client/src

# Entrypoint
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

ENV NODE_ENV=production

EXPOSE 4000 4321

ENTRYPOINT ["/app/docker-entrypoint.sh"]
