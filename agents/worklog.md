# Cadiv Agent Worklog

## 2026-02-13

### Session 1 — Initial foundation

- Initialized monorepo structure with `client` (Astro + Tailwind) and `server` (Express).
- Added root npm workspaces and `concurrently` scripts to run both services.
- Added Astro dark-mode login landing page with Strava and Garmin connect actions.
- Added backend auth route placeholders for Strava and Garmin integration kickoff.
- Added root `README.md` with setup instructions, architecture, and OAuth notes.

### Session 2 — TypeScript + full Strava auth

- Migrated server runtime to TypeScript (`src/index.ts`, `tsx` dev, `tsc` build, strict server `tsconfig`).
- Added TypeScript tooling and typecheck scripts across root/client/server workspaces.
- Implemented full Strava OAuth login flow with CSRF state validation, token exchange, and session persistence.
- Added `GET /api/auth/me` and `POST /api/auth/logout` endpoints.
- Added frontend auth script to show connected Strava athlete state and handle logout.

### Session 3 — Design system foundation

- Established Cadiv visual foundation inspired by premium cycling brands.
- Built shared styling tokens, component primitives, and motion patterns in `global.css`.
- Updated Tailwind theme tokens (colors, typography, depth).
- Created `agents/design-system.md` governance document.

### Session 4 — Design direction correction (stealth minimal)

- Removed gradients, glassmorphism, and high roundness.
- Shifted to solid dark surfaces, sharper geometry, restrained accent usage.
- Updated all tokens and design-system docs to enforce this direction.

### Session 5 — Curated ride imagery integration

- Added Unsplash cycling images to `client/public/images`.
- Introduced reusable image treatment classes (desaturation, contrast, dark overlay).
- Added responsive ride imagery strip to the landing page.
- Documented photography rules in `agents/design-system.md`.

### Session 6 — Logo starter pack

- Created `cadiv-mark.svg` (square app icon) and `cadiv-lockup.svg` (horizontal brand).
- Added `client/public/brand/logo-usage.md`.

### Session 7 — Logo simplification

- Simplified mark to clean C monogram with single pace accent line.
- Simplified lockup by removing extra inner marks.

### Session 8 — Database + persistence layer

- Added PostgreSQL via Docker (`server/scripts/start-db.sh`, port 5433).
- Set up Prisma ORM with `@prisma/adapter-pg` for connection pooling.
- Created core schema: `User`, `Auth`, `Session` models.
- Migrated session store from in-memory to `connect-pg-simple` (PostgreSQL-backed).
- Auth flow now upserts User + Auth records in a transaction.

### Session 9 — Strava activity import pipeline

- Added `StravaActivity` model (full Strava API mirror: power, HR, cadence, maps, etc.).
- Added `ImportJob` model for tracking background import jobs.
- Built `services/strava.ts` — API client with token refresh and paginated fetching.
- Built `services/importJob.ts` — background job runner, batch upserts (50 at a time).
- Built import routes: trigger, list jobs, single job, prompt check.
- Dashboard shows import prompt on first login + real-time progress banner with 3s polling.

### Session 10 — Dashboard + activity feed

- Built authenticated app shell (`AppLayout.astro`) with nav, auth guard, global user state.
- Built dashboard page with two-column layout: activity feed + training sidebar.
- Activity feed: paginated ride cards with Leaflet dark maps, metric cells, date grouping.
- Stats endpoint: aggregated week/month/all-time with weekly trend.
- Settings page: profile editing, connected providers, import job history.

### Session 11 — Training insights engine

- Built `services/insights.ts` — provider-agnostic training analysis:
  - FTP estimation from normalized power efforts
  - TSS/IF/NP per ride
  - PMC computation (CTL/ATL/TSB with exponential decay)
  - Zone distribution (Recovery/Endurance/Tempo/Threshold/VO2max)
  - Consistency scoring (rides per week over 8 weeks)
  - Insight generation across 7 categories
  - Recommendations engine (next ride prescriptions, zone coaching, load warnings)
- Built `/app/training` page with canvas-drawn PMC chart and TSS bars.
- Dashboard sidebar: PMC metrics, zone bars, recommendations, insight cards.

### Session 12 — Activity detail page

- Built `activity/[...id].astro` — rich ride analysis experience:
  - Ride classification (recovery/endurance/tempo/threshold/race)
  - Performance score ring (canvas-drawn, 0-100)
  - Percentiles, comparisons vs averages, fitness impact (before/after CTL/ATL/TSB)
  - Ride tags (up to 8 contextual tags)
  - Two-column layout: intensity profile, comparison bars, insights | metrics, efficiency

### Session 13 — React refactor

- Refactored dashboard from ~1929 lines inline HTML+JS to ~75 lines Astro + 3 React islands.
- Created shared libraries: `lib/api.ts`, `lib/types.ts`, `lib/format.ts`.
- Components: `ActivityFeed.tsx`, `TrainingPanel.tsx`, `ImportBanner.tsx`.
- Added `@astrojs/react` integration.

### Session 14 — Coaching system

- Added coaching schema: `CoachingPlan`, `CoachingWorkout`, `CoachingGoal`, `CoachMessage`, `CoachingProfile`.
- Built `services/coaching.ts`:
  - 5 coach personalities × 6 moods = 240+ message combinations
  - Training plan generation (phase-based, structured workouts)
  - Daily briefings, post-ride feedback, motivation with 5-min cooldown
  - Context-aware: TSB, goal, age-bracket, consistency
- Built coaching routes (plan, briefing, feedback, motivation, goals, skip, read, reset).
- Built `CoachingPage.tsx` with 4-step onboarding flow.
- Added `UserPreferences` model for feature toggles and unit preferences.

### Session 15 — Rider levels system

- Defined 15-tier progression system in `lib/levels.ts`:
  - Beginner → Casual → Recreational → Enthusiast → ... → Continental Pro → World Tour Pro
  - Scoring based on FTP, consistency, CTL, and total miles
- Built `LevelsPage.tsx` showing current level, progress bars, next-level requirements.
- Built `/app/training/levels` page.

### Session 16 — Weather integration

- Built `services/weather.ts` — Open-Meteo API integration:
  - Per-ride historical weather
  - 7-day forecast with ride-ability scoring (send_it/decent/iffy/nope)
  - Caching via `WeatherCache` model (lat/lng/date composite key)
  - Batch endpoint for feed cards
- Built weather routes: activity weather, forecast, batch.
- Built `WeatherBadge.tsx` — per-ride conditions display.
- Built `ForecastPanel` — 7-day forecast with ride-ability verdicts.
- Added `zipCode` to `UserPreferences` for location-based forecasts.
- Added glossary system (`lib/glossary.ts`) with `Tooltip` component.

### Session 17 — Documentation refresh + mobile scaffold

- Rewrote root `README.md` with full API reference, dev setup, and feature docs.
- Created `agents/architecture.md` — system design, data flow, and component map.
- Updated `agents/worklog.md` to reflect all build sessions.
- Updated `agents/design-system.md` with current state.
- Scaffolded React Native / Expo mobile app in `mobile/` directory.

## Open Items

- Token-based auth for mobile (JWT or similar, replacing session cookies)
- Strava token refresh scheduling
- Google sign-in as additional auth provider
- Garmin strategy (Health API partnership vs GPX/FIT file upload)
- Push notifications for coach messages (mobile)
- Offline activity caching (mobile)
- Production deployment pipeline
