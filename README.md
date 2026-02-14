# Cadiv.cc

Cadiv is a cycling-first platform for tracking rides, planning routes, and generating training insights.

This version sets up:

- **Astro + Tailwind client** (dark-mode auth landing page)
- **Node + Express API server** with complete Strava OAuth login flow
- **TypeScript across the repo** (client + server)
- **Monorepo root scripts** to run/build/typecheck both apps

## Stack

- **Frontend:** Astro, Tailwind CSS, TypeScript
- **Backend:** Node.js, Express, TypeScript
- **Tooling:** npm workspaces, concurrently, tsx, tsc

## Project Structure

```text
.
├── agents/
│   └── worklog.md
├── client/
│   ├── astro.config.mjs
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── layouts/
│   │   │   └── BaseLayout.astro
│   │   ├── pages/
│   │   │   └── index.astro
│   │   ├── scripts/
│   │   │   └── auth.ts
│   │   └── styles/
│   │       └── global.css
│   └── tailwind.config.mjs
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts
│       └── types/
│           └── express-session.d.ts
├── tsconfig.json
└── package.json
```

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Create env file for server:

```bash
cp server/.env.example server/.env
```

3. Run client + server:

```bash
npm run dev
```

4. (Optional but recommended) run type checks:

```bash
npm run typecheck
```

- Astro client: `http://localhost:4321`
- Express API: `http://localhost:4000`

## Proxy Setup

The Astro dev server proxies `/api/*` requests to `http://localhost:4000`.

This allows the frontend to call backend APIs with same-origin style paths during development.

## OAuth Notes (Strava + Garmin)

### Strava

Strava supports standard OAuth2 and is fully wired for login/session in this milestone.

Current routes:

- `GET /api/auth/strava` - starts OAuth flow
- `GET /api/auth/strava/callback` - validates state + exchanges code for tokens
- `GET /api/auth/me` - returns authenticated athlete profile if logged in
- `POST /api/auth/logout` - clears server session

Required env values:

- `STRAVA_CLIENT_ID`
- `STRAVA_CLIENT_SECRET`
- `STRAVA_REDIRECT_URI`
- `SESSION_SECRET`

Optional env values:

- `STRAVA_SUCCESS_REDIRECT`
- `STRAVA_FAILURE_REDIRECT`

### Strava app setup checklist

1. Create an app at `https://www.strava.com/settings/api`.
2. Set the Authorization Callback Domain to your backend domain (for local: `localhost`).
3. Set `STRAVA_REDIRECT_URI` to `http://localhost:4000/api/auth/strava/callback`.
4. Copy client ID/secret into `server/.env`.

### Garmin

Garmin Connect does **not** provide a simple public OAuth flow for general consumer apps like Strava does.

Garmin access is typically done via:

- **Garmin Health API** (partner/approval based)
- Alternative import integrations via other providers or uploaded files

Current route:

- `GET /api/auth/garmin` - returns a not-implemented guidance response

## Next Build Steps

1. Persist Strava-authenticated users/tokens to a database.
2. Add token refresh scheduling/flow and encrypted storage.
3. Add Sign up / Sign in with Google (requested next milestone).
4. Build authenticated rider dashboard (ride feed, metrics, route tools, training insights).
