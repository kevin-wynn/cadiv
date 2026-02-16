# Cadiv API Server

Express 4 + Prisma 7 + PostgreSQL API server. All business logic, data processing, and external API integrations live here.

## Tech

- **Runtime:** Node.js ≥ 20
- **Framework:** Express 4
- **ORM:** Prisma 7 with `@prisma/adapter-pg` (PostgreSQL driver adapter)
- **Database:** PostgreSQL 16 (Docker)
- **Session:** `express-session` + `connect-pg-simple` (server-side, cookie-based)
- **Dev:** tsx (watch mode), tsc (type checking + build)

## Scripts

```bash
npm run dev          # tsx watch src/index.ts (port 4000)
npm run build        # tsc compile to dist/
npm run start        # node dist/index.js (production)
npm run typecheck    # tsc --noEmit

npm run db:start     # start/create Docker Postgres container
npm run db:migrate   # prisma migrate dev
npm run db:generate  # prisma generate
npm run db:studio    # prisma studio GUI
```

## Environment

Copy `.env.example` to `.env`:

```env
PORT=4000
APP_ORIGIN=http://localhost:4321
SESSION_SECRET=replace-with-a-long-random-secret
DATABASE_URL=postgresql://cadiv:cadiv123@localhost:5433/cadiv

# User account (auto-created on startup)
CADIV_USERNAME=admin
CADIV_PASSWORD=change-me

STRAVA_CLIENT_ID=
STRAVA_CLIENT_SECRET=
STRAVA_REDIRECT_URI=http://localhost:4000/api/auth/strava/callback
STRAVA_SUCCESS_REDIRECT=http://localhost:4321/app/dash
STRAVA_FAILURE_REDIRECT=http://localhost:4321/?auth=error
```

## Project Structure

```
src/
├── index.ts              # Express app setup, middleware, route registration
├── lib/
│   └── db.ts             # Prisma client + pg pool
├── middleware/
│   └── requireAuth.ts    # Session auth guard
├── routes/
│   ├── auth.ts           # Login, Strava/Whoop OAuth linking, /me, logout
│   ├── activities.ts     # Feed, stats, detail
│   ├── insights.ts       # Training profile, per-activity analysis
│   ├── coaching.ts       # Plans, briefings, feedback, motivation, goals
│   ├── weather.ts        # Per-ride weather, forecast, batch
│   ├── import.ts         # Strava import trigger + job tracking
│   └── user.ts           # Settings, preferences
├── services/
│   ├── insights.ts       # Training analytics engine (PMC, FTP, zones, recommendations)
│   ├── coaching.ts       # AI coach (personalities, plans, messages)
│   ├── strava.ts         # Strava API client (token refresh, pagination)
│   ├── weather.ts        # Open-Meteo integration + caching
│   ├── importJob.ts      # Background Strava import runner
│   ├── provision.ts      # Auto-create user from CADIV_USERNAME/CADIV_PASSWORD
│   └── sync.ts           # Background sync scheduler (Strava + Whoop every 5 min)
├── types/
│   └── express-session.d.ts  # Session type augmentation
└── generated/
    └── prisma/            # Generated Prisma client (gitignored)
```

## Database

### Starting Postgres

```bash
npm run db:start
```

Creates a Docker container `cadiv-postgres` running PostgreSQL 16 on port 5433.

### Migrations

```bash
npm run db:migrate    # apply pending migrations
npm run db:generate   # regenerate Prisma client after schema changes
```

### Schema Overview

| Model | Table | Purpose |
|-------|-------|---------|
| User | `users` | Core user profile |
| Auth | `auths` | OAuth tokens per provider |
| Session | `session` | Server-side session store |
| UserPreferences | `user_preferences` | Units, privacy, feature toggles |
| StravaActivity | `strava_activities` | Full Strava activity mirror |
| ImportJob | `import_jobs` | Background import tracking |
| CoachingProfile | `coaching_profiles` | Coach personality + rider context |
| CoachingPlan | `coaching_plans` | Multi-week training plans |
| CoachingWorkout | `coaching_workouts` | Individual scheduled workouts |
| CoachingGoal | `coaching_goals` | Tracked goals (FTP, distance, etc.) |
| CoachMessage | `coach_messages` | Coach communications |
| WeatherCache | `weather_cache` | Cached weather data |

## Services

### `insights.ts` — Training Analytics Engine
Provider-agnostic. Computes FTP estimation, TSS/IF/NP per ride, PMC (CTL/ATL/TSB), zone distribution, consistency scoring, and generates recommendations. Per-activity analysis includes ride classification, performance scoring (0-100), percentiles, and fitness impact.

### `coaching.ts` — AI Coach
Deterministic (no LLM). 5 personalities × 6 moods = 240+ message combinations. Generates training plans, daily briefings, post-ride feedback, and motivation with context awareness (TSB, goals, age bracket, consistency). 5-minute cooldown on motivation.

### `strava.ts` — Strava API Client
Token refresh, paginated activity fetching, cycling sport type filtering.

### `weather.ts` — Weather Service
Open-Meteo API (free, no key). Caches by lat/lng/date. Ride-ability scoring for forecasts.

### `importJob.ts` — Background Import
Fire-and-forget Strava history import. Fetches all cycling activities, upserts in batches of 50, updates job progress for real-time polling.

## Auth

Username/password authentication with bcrypt-hashed passwords. The admin user is auto-provisioned on startup from `CADIV_USERNAME` / `CADIV_PASSWORD` env vars.

- **Web:** Session-based using `cadiv.sid` cookie via `express-session` + `connect-pg-simple`
- **Mobile:** JWT-based via `POST /api/auth/mobile/login`
- **OAuth:** Strava/Whoop OAuth is a secondary linking step (post-login from Settings). Callbacks link tokens to the authenticated user — they do not create users.

The `requireAuth` middleware checks `req.session.userId` (web) or Bearer token (mobile) and returns 401 if missing.
