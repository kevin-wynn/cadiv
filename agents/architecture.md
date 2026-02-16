# Cadiv System Architecture

## Overview

Cadiv is a monorepo with three application targets sharing a common API server:

```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│  Web Client │  │ Mobile App  │  │  (Future)   │
│  Astro/React│  │ React Native│  │  Desktop?   │
└──────┬──────┘  └──────┬──────┘  └──────┬──────┘
       │                │                │
       └────────────────┼────────────────┘
                        │
                  ┌─────┴─────┐
                  │  Express  │
                  │  API      │
                  └─────┬─────┘
                        │
                  ┌─────┴─────┐
                  │ PostgreSQL│
                  └───────────┘
```

## Data Flow

### Authentication
1. Admin user provisioned on startup from `CADIV_USERNAME` / `CADIV_PASSWORD` env vars (bcrypt hashed)
2. Web: user signs in with username/password → `POST /api/auth/login` → session cookie (`cadiv.sid`)
3. Mobile: user enters server URL + credentials on connect screen → `POST /api/auth/mobile/login` → JWT token
4. Strava/Whoop OAuth is a secondary linking step (post-login, from Settings)
5. OAuth callback links tokens to the already-authenticated user — does NOT create users
6. All web API calls authenticated via session middleware; mobile uses Bearer JWT

### Activity Import Pipeline
1. First Strava login triggers import prompt on dashboard
2. `POST /api/import/strava` creates an `ImportJob` record
3. Background job (`services/importJob.ts`) runs fire-and-forget:
   - Fetches all cycling activities from Strava API (paginated)
   - Filters to cycling sport types: Ride, MountainBikeRide, GravelRide, EBikeRide, EMountainBikeRide, VirtualRide, Velodrome, Handcycle
   - Upserts in batches of 50 to `strava_activities`
   - Updates job progress for real-time polling
4. Dashboard polls job status every 3 seconds to show import progress

### Training Insights Engine (`services/insights.ts`)
Provider-agnostic analysis computed on-demand from activity records:

- **FTP Estimation** — Best normalized power efforts with duration weighting
- **TSS/IF/NP** — Per-ride training stress metrics
- **PMC (Performance Management Chart)** — CTL (42-day), ATL (7-day), TSB exponential decay
- **Zone Distribution** — Recovery/Endurance/Tempo/Threshold/VO2max based on IF
- **Consistency Score** — Rides per week over 8 weeks
- **Recommendations Engine** — Next ride prescriptions, zone coaching, load management
- **Activity Analysis** — Ride classification, performance scoring (0-100), percentiles, comparisons, fitness impact

### Coaching System (`services/coaching.ts`)
Deterministic AI coach (no LLM dependency):

- **5 Personalities** — chill, balanced, tough_love, drill_sergeant, science_nerd
- **Message Bank** — 240+ personality × mood message combinations
- **Plan Generation** — Phase-based training plans with structured workouts
- **Context Awareness** — TSB-aware, goal-specific, age-bracket recovery advice
- **Cooldown System** — 5-minute rate limit on motivation messages
- **Onboarding** — 4-step flow: Pick Coach → Set Goal → About You → Confirm

### Weather System (`services/weather.ts`)
- **Source** — Open-Meteo API (free, no API key)
- **Caching** — `WeatherCache` model with lat/lng/date composite key
- **Per-Ride Weather** — Historical conditions for each activity
- **7-Day Forecast** — Ride-ability scoring (send_it / decent / iffy / nope)
- **Batch Endpoint** — Feed cards fetch weather for visible activities in one call
- **Location** — Derived from user's most recent activity start coordinates or zip code

## Database Schema

### Core Models
- **User** — Profile, username, passwordHash (bcrypt), avatar, linked auths
- **Auth** — OAuth tokens per provider (Strava, Whoop)
- **Session** — Server-side session store (`connect-pg-simple`)
- **UserPreferences** — Units, privacy, feature toggles

### Activity Models
- **StravaActivity** — Full Strava activity mirror (power, HR, cadence, maps, etc.)
- **ImportJob** — Background import tracking (status, progress, errors)

### Coaching Models
- **CoachingProfile** — Personality, goals, availability, equipment, experience
- **CoachingPlan** — Multi-week training plans with phase/methodology
- **CoachingWorkout** — Individual scheduled workouts with power targets
- **CoachingGoal** — Tracked goals (FTP, distance, event, etc.)
- **CoachMessage** — Briefings, feedback, motivation messages

### Weather Models
- **WeatherCache** — Cached weather data keyed by lat/lng/date

## Client Architecture

### Rendering Model
Astro SSR with React islands (`client:load`). Pages are `.astro` files that compose React components for interactive sections.

### Key React Components
- **ActivityFeed** — Paginated ride cards, Leaflet maps, insight callouts
- **TrainingPanel** — Dashboard right sidebar (PMC, zones, recommendations, stats)
- **ImportBanner** — Strava import modal + progress polling
- **ActivityPage** — Full ride detail with analysis, charts, comparisons
- **CoachingPage** — Onboarding flow, plan view, messaging, workout schedule
- **TrainingPage** — PMC chart (canvas-drawn), TSS bars, load curve
- **LevelsPage** — 15-tier rider progression system
- **WeatherBadge** — Per-ride weather conditions display
- **ForecastPanel** — 7-day forecast with ride-ability scoring

### Shared Libraries
- **`lib/api.ts`** — `apiFetch()` / `apiPost()` helpers with credentials
- **`lib/types.ts`** — TypeScript interfaces shared across components
- **`lib/format.ts`** — Unit-aware formatters (distance, duration, elevation, speed, dates)
- **`lib/levels.ts`** — 15-tier rider level definitions and scoring
- **`lib/glossary.ts`** — Cycling acronym definitions for tooltips (CTL, ATL, TSB, FTP, etc.)

### Design System
Dark-mode only. Stealth premium cycling aesthetic. See `agents/design-system.md` for full tokens and rules.

- **Fonts** — Chakra Petch (display), Manrope (body)
- **Colors** — Solid dark surfaces (#090909–#181818), chalk text, ember/cyan accents
- **Geometry** — Sharp (2–6px radius), no glassmorphism or gradients
- **Motion** — Fade-up entrance (700ms), hover transitions under 200ms

## Mobile Architecture

React Native with Expo. Shares the same Express API server — all business logic stays server-side.

- **Auth** — JWT-based. Connect screen collects server URL + username + password, calls `/api/auth/mobile/login`, stores token + credentials in SecureStore
- **Auto-login** — On token expiry, login screen re-authenticates with stored credentials
- **Strava/Whoop linking** — Post-login via Settings, launches system browser for OAuth flow
- **Notifications** — 30s polling for sync alerts and coaching messages
- **Device tracking** — Device info sent via headers for server-side device management
