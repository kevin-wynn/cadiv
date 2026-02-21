# Cadiv.cc

Cadiv is a cycling intelligence platform — ride tracking, training analytics, AI coaching, and weather-aware ride planning. Built for cyclists who care about data.

## Stack

| Layer | Tech |
|-------|------|
| **Web client** | Astro 5, React 19, Tailwind CSS 3, TypeScript |
| **API server** | Node.js, Express 4, Prisma 7 (PostgreSQL), TypeScript |
| **Mobile** | React Native / Expo *(scaffolded — in progress)* |
| **Database** | PostgreSQL 16 (Docker) |
| **Auth** | Username/password (bcrypt) + Strava/Whoop OAuth linking, session-based (`connect-pg-simple`) + JWT (mobile) |
| **Weather** | Open-Meteo API (free, no key required) |
| **Tooling** | npm workspaces, concurrently, tsx, tsc |

## Project Structure

```text
.
├── agents/                 # AI agent context files
│   ├── architecture.md     # System design & data flow
│   ├── design-system.md    # Visual language & tokens
│   └── worklog.md          # Session-by-session build log
├── client/                 # Astro + React web app
│   ├── src/
│   │   ├── components/     # React islands (feed, training, coaching, etc.)
│   │   ├── layouts/        # BaseLayout, AppLayout (authenticated shell)
│   │   ├── lib/            # Shared types, API helpers, formatters, levels, glossary
│   │   ├── pages/          # Astro file-based routes
│   │   ├── scripts/        # Landing page auth script
│   │   └── styles/         # global.css (design tokens + primitives)
│   └── public/             # Static assets (brand SVGs, cycling images)
├── server/                 # Express API
│   ├── prisma/             # Schema + migrations
│   ├── scripts/            # start-db.sh (Docker Postgres)
│   └── src/
│       ├── lib/            # DB connection (Prisma + pg pool)
│       ├── middleware/      # requireAuth session guard
│       ├── routes/         # auth, activities, insights, coaching, weather, import, user
│       └── services/       # Business logic (insights, coaching, strava, weather, importJob)
├── mobile/                 # React Native / Expo app (scaffolded)
└── package.json            # npm workspaces root
```

## Getting Started

### Prerequisites

- **Node.js** ≥ 20
- **npm** ≥ 10 (ships with Node 20+)
- **Docker** (for PostgreSQL)

### 1. Clone & install

```bash
git clone <repo-url> cadiv
cd cadiv
npm install
```

### 2. Start the database

```bash
npm run db:start --workspace server
```

This runs a PostgreSQL 16 container on port **5433** (`cadiv-postgres`).

### 3. Configure environment

```bash
cp server/.env.example server/.env
```

Fill in the required values:

- **`CADIV_USERNAME`** / **`CADIV_PASSWORD`** — your login credentials (the user is auto-created on first startup)
- **`SESSION_SECRET`** — generate with `openssl rand -hex 32`
- **`STRAVA_CLIENT_ID`** / **`STRAVA_CLIENT_SECRET`** — optional, for Strava integration (see [Strava setup](#strava-app-setup))

The defaults for `DATABASE_URL`, `PORT`, and `APP_ORIGIN` work out of the box for local dev.

### 4. Run database migrations

```bash
npm run db:migrate --workspace server
```

### 5. Generate Prisma client

```bash
npm run db:generate --workspace server
```

### 6. Start dev servers

```bash
npm run dev
```

This runs both services concurrently:

| Service | URL |
|---------|-----|
| Astro client | `http://localhost:4321` |
| Express API | `http://localhost:4000` |

The Astro dev server proxies all `/api/*` requests to the Express server automatically.

### 7. Type-check

```bash
npm run typecheck
```

Runs `astro check` (client) and `tsc --noEmit` (server).

## Database

PostgreSQL via Docker. The convenience script creates/starts a container named `cadiv-postgres`:

| Setting | Value |
|---------|-------|
| Port | `5433` |
| User | `cadiv` |
| Password | `cadiv123` |
| Database | `cadiv` |
| Connection string | `postgresql://cadiv:cadiv123@localhost:5433/cadiv` |

Useful commands:

```bash
npm run db:start   --workspace server   # start/create container
npm run db:migrate --workspace server   # run Prisma migrations
npm run db:studio  --workspace server   # open Prisma Studio GUI
```

## API Reference

All authenticated endpoints require a valid session cookie (`cadiv.sid`).

### Auth

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/login` | Login with username/password (session) |
| POST | `/api/auth/logout` | Destroy session |
| GET | `/api/auth/me` | Current user + preferences |
| GET | `/api/auth/strava` | Start Strava OAuth linking (requires auth) |
| GET | `/api/auth/strava/callback` | Strava OAuth callback |
| POST | `/api/auth/mobile/login` | Mobile login → JWT |
| GET | `/api/auth/garmin` | Returns 501 (not yet available) |

### Activities

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/activities?page=&limit=&sportType=` | Paginated feed with Cadiv insights |
| GET | `/api/activities/stats` | Aggregated stats (week/month/all-time + weekly trend) |
| GET | `/api/activities/:id` | Single activity detail |

### Insights

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/insights` | Full training profile (PMC, zones, recommendations) |
| GET | `/api/insights/activity/:id` | Per-ride analysis (classification, percentiles, fitness impact) |

### Coaching

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/coaching` | Full coaching dashboard |
| POST | `/api/coaching/plan` | Generate training plan |
| POST | `/api/coaching/briefing` | Daily briefing message |
| POST | `/api/coaching/feedback/:activityId` | Post-ride feedback |
| POST | `/api/coaching/motivation` | Motivation message (5-min cooldown) |
| POST | `/api/coaching/profile` | Save/update coaching profile |
| PATCH | `/api/coaching/profile` | Partial profile update |
| POST | `/api/coaching/goals` | Add a goal |
| POST | `/api/coaching/workouts/:id/skip` | Skip a workout |
| POST | `/api/coaching/messages/:id/read` | Mark message read |
| DELETE | `/api/coaching/reset` | Reset all coaching data |

### Weather

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/weather/activity/:id` | Weather for a specific ride |
| GET | `/api/weather/forecast` | 7-day forecast with ride-ability scores |
| POST | `/api/weather/batch` | Batch weather for multiple activities |

### Import

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/import/strava` | Trigger full Strava import |
| GET | `/api/import/jobs` | List import jobs |
| GET | `/api/import/jobs/:id` | Single job status |
| GET | `/api/import/strava/prompt` | Check if import prompt should show |

### User

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/user/settings` | User profile + connected providers |
| PATCH | `/api/user/settings` | Update profile fields |
| GET | `/api/user/preferences` | Get preferences |
| PATCH | `/api/user/preferences` | Update preferences |

### Health

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Server health check |

## Strava App Setup

1. Create an app at [strava.com/settings/api](https://www.strava.com/settings/api).
2. Set **Authorization Callback Domain** to `localhost`.
3. Copy Client ID and Client Secret into `server/.env`:

```env
STRAVA_CLIENT_ID=your_id
STRAVA_CLIENT_SECRET=your_secret
STRAVA_REDIRECT_URI=http://localhost:4000/api/auth/strava/callback
```

4. After logging in, connect Strava from the Settings page. The app will prompt to import your history.

## Whoop

1. Create a token at [developer-dashboard.whoop.com](https://developer-dashboard.whoop.com/)

## Garmin

Garmin Connect does not provide a public OAuth flow for consumer apps. Current route returns 501 with guidance. Future options: Garmin Health API partnership, GPX/FIT file upload.

## Key Features

- **Activity Feed** — Paginated ride cards with Leaflet maps, inline Cadiv analysis insights
- **Training Analytics** — PMC (CTL/ATL/TSB), FTP estimation, zone distribution, performance scoring
- **AI Coaching** — 5 coach personalities, training plan generation, daily briefings, post-ride feedback, motivation with cooldown
- **Rider Levels** — 15-tier progression system based on FTP, consistency, CTL, and total miles
- **Weather Integration** — Per-ride weather conditions, 7-day forecast with ride-ability scoring
- **Activity Detail** — Ride classification, performance score ring, comparison charts, fitness impact
- **Route Planner** — Interactive map-based route planning with OSRM cycling routing, elevation profiles (gradient-colored), road safety analysis (Overpass/OSM), rider capability assessment vs your training history, GPX export for Garmin devices
- **Settings** — Profile editing, unit preferences (imperial/metric), privacy controls, coaching toggles

## IDE Notes

The IDE TypeScript server may show JSX errors in `.tsx` and `.astro` files. These are false positives — Astro's Vite pipeline handles JSX at build time. The actual build compiles clean with 0 errors.

## Docker

```bash
# Log in to Docker Hub (if not already)
docker login

# Create a buildx builder (one-time setup)
docker buildx create --name cadiv-builder --use

# Build and push multi-platform image
docker buildx build --platform linux/amd64,linux/arm64 \
  -t lukevinskywynn/cadiv:latest \
  -t lukevinskywynn/cadiv:0.2.7 \
  --push .
```