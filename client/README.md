# Cadiv Web Client

Astro 5 + React 19 + Tailwind CSS 3 web application. Dark-mode only, stealth premium cycling aesthetic.

## Tech

- **Framework:** Astro 5 (SSR mode) with React islands via `@astrojs/react`
- **Styling:** Tailwind CSS 3 + custom design tokens in `src/styles/global.css`
- **Fonts:** Chakra Petch (display), Manrope (body) via Google Fonts
- **Maps:** Leaflet 1.9 (loaded via CDN, dark tile layer)
- **Charts:** Canvas API (no charting library — hand-drawn PMC, TSS, score rings)

## Scripts

```bash
npm run dev        # astro dev (port 4321)
npm run build      # astro build
npm run preview    # preview production build
npm run typecheck  # astro check
```

## Project Structure

```
src/
├── components/
│   ├── activity/       # ActivityPage — full ride detail + analysis
│   ├── coaching/       # CoachingPage — onboarding, plan, messaging
│   ├── dashboard/      # ImportBanner, TrainingPanel
│   ├── feed/           # ActivityFeed — ride cards, maps, pagination
│   ├── shared/         # ActivityMap, RideMap, Tooltip, WeatherBadge
│   └── training/       # TrainingPage, LevelsPage
├── layouts/
│   ├── BaseLayout.astro    # Minimal HTML shell (landing page)
│   └── AppLayout.astro     # Authenticated shell (nav, auth guard, global state)
├── lib/
│   ├── api.ts          # apiFetch() / apiPost() with credentials
│   ├── format.ts       # Unit-aware formatters (distance, duration, elevation, speed)
│   ├── glossary.ts     # Cycling acronym definitions for Tooltip
│   ├── levels.ts       # 15-tier rider level definitions
│   └── types.ts        # Shared TypeScript interfaces
├── pages/
│   ├── index.astro                 # Landing / auth page
│   └── app/
│       ├── dash.astro              # Dashboard
│       ├── training.astro          # Training analytics
│       ├── training/levels.astro   # Rider levels
│       ├── coaching.astro          # AI coaching
│       ├── settings.astro          # User settings
│       └── activity/[...id].astro  # Activity detail
├── scripts/
│   └── auth.ts         # Landing page auth state handling
└── styles/
    └── global.css      # Design tokens, component primitives, animations
```

## Rendering Model

Astro pages (`.astro`) handle routing and layout. Interactive sections use React components mounted as islands with `client:load`. This gives us fast initial page loads with full React interactivity where needed.

## API Proxy

In development, Astro's Vite server proxies `/api/*` to `http://localhost:4000` (configured in `astro.config.mjs`). No CORS needed during local dev.

## Auth Flow

`AppLayout.astro` includes an inline script that:
1. Calls `GET /api/auth/me` on page load
2. Redirects to landing if not authenticated
3. Stores user data on `window.__cadivUser`, preferences on `window.__cadivPrefs`
4. Shows the app content after auth confirmation

## Unit System

`lib/format.ts` reads `window.__cadivPrefs.units` to switch between imperial (default) and metric. All formatters (`fmtDistance`, `fmtElevation`, `fmtSpeed`) are unit-aware.

## IDE Notes

The IDE TS server may show JSX errors in `.tsx` and `.astro` files. These are false positives — Astro's Vite pipeline handles JSX compilation at build time. `astro check` and the full build compile clean.
