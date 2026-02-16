FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY astro.config.mjs tailwind.config.mjs tsconfig.json ./
COPY public ./public
COPY src ./src

# Build the Astro site in static mode for self-hosting
RUN npm run build

# ── production stage ──
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY astro.config.mjs tailwind.config.mjs tsconfig.json ./
COPY public ./public
COPY src ./src

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321

EXPOSE 4321

CMD ["node", "./dist/server/entry.mjs"]
