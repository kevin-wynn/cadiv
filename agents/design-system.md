# Cadiv Design System

## Web app and marketing

Use the same slanted Cadiv mark, Manrope, italic serif accents and cycling photographs on cadiv.cc and the self-hosted web app. The web palette lives in `client/src/styles/global.css` and `client/tailwind.config.mjs`. Use warm ivory on dark forest green, with orange for actions. Keep training zones and warning colors distinct.

The sign-in scene shares the marketing peloton and crank motion. Keep a still image and a pause control. Honor reduced motion. Let each page follow a rider's task, with a chronological log, a full-width map or an uninterrupted training report. Use rules and type weight to separate sections. Reserve grids for data that benefits from direct comparison.

The original foundation below applies to native clients and documents the older interface.

## 1) North Star
Cadiv should feel like a **premium cycling brand product** translated into software:

- Luxury restraint (Rapha / Pas Normal / Pedal Mafia tone)
- Technical precision (clean data hierarchy and measured spacing)
- Performance energy (subtle kinetic accents, never flashy)
- Dark mode only (intentional and atmospheric)
- Stealth minimalism (sharp geometry, low ornament)

Design target words:

- **Sleek**
- **Purposeful**
- **Athletic**
- **Refined**
- **Modern**

---

## 2) Core Visual Principles

1. **Minimal and stealth**
   - Keep interfaces clean with solid dark surfaces and strict visual restraint.
2. **Data-first hierarchy**
   - Primary metrics should always dominate with strong typographic rhythm.
3. **Controlled accents**
   - Use hot orange and cool cyan as directional accents only.
4. **Dark neutral canvas**
   - Avoid decorative gradients and glow blobs. Use tonal blacks/graphite and line contrast.
5. **Motion with intent**
   - Entrance and focus transitions should feel performance-driven and calm.

---

## 3) Color Strategy (Dark-Only)

### Base Surfaces
- `--bg-0: #090909`
- `--bg-1: #101010`
- `--panel: #141414`
- `--panel-2: #181818`

### Typography
- `--text: #f3f3f3`
- `--text-muted: #9a9a9a`

### Lines & Dividers
- `--line: #252525`
- `--line-strong: #343434`

### Brand Accents
- `--brand-hot: #ff4d1f` (effort / energy / call-to-action)
- `--brand-cool: #6ee6ff` (signal / precision / analysis)

Usage rules:
- Hot orange is the **primary conversion accent** (login, key CTA, status emphasis).
- Cool cyan is the **data/insight accent** (analytics and secondary emphasis).
- Keep accents sparse. Most of the UI remains neutral dark.

---

## 4) Typography

### Font Stack
- Display: **Chakra Petch**
- Body/UI: **Manrope**

### Typographic intent
- Display font for hero statements, metric values, and high-level section labels.
- Body font for all explanatory text, UI controls, and dense data.

### Scale guidance
- Hero: 48–64 px equivalent on desktop
- Section title: 28–36 px
- KPI cards: 24–32 px
- Body: 15–18 px
- Metadata/chips: 11–12 px uppercase when needed

---

## 5) Spacing, Radius, and Depth

### Spacing rhythm
Use an 8px-derived scale:
- 8 / 12 / 16 / 24 / 32 / 48 / 64

### Radius
- Primary panel radius: `6px`
- Chips/labels: `2px`
- Buttons/cards: `4px`

### Shadows
- Card depth: `0 14px 40px rgba(0, 0, 0, 0.45)`
- No ambient glow treatment in core layout surfaces.

---

## 6) Motion System

### Current baseline animation
- Fade-up entrance (`cadiv-fade-up`) with performance-friendly timing:
  - 700–760ms
  - cubic-bezier(0.22, 1, 0.36, 1)

### Motion rules
- Motion should guide hierarchy, not decorate.
- Keep transitions under 200ms for button/hover interactions.
- Avoid parallax, floating blobs, and decorative kinetic effects.

---

## 7) Component Language (v1)

## `cadiv-panel`
Use for feature surfaces, cards, and right-rail modules.

## `cadiv-pill`
Use for compact brand labels and section flags.

## `cadiv-chip`
Use for metadata tags and capability descriptors.

## `cadiv-cta`, `cadiv-cta--strava`, `cadiv-cta--garmin`
Use for high-confidence action rows.

Implementation rule:
- Prefer these primitives before ad hoc per-page style blocks.

---

## 8) Layout Rules

- Main content width target: up to ~1200px
- Two-column shell on desktop (`cadiv-grid`), stacked on mobile
- Left side: narrative + metrics
- Right side: actions + account state + utility controls

---

## 9) Data UI Rules (for upcoming dashboard)

1. Each chart section should include:
   - metric title
   - period context
   - trend delta
2. Peak data should use display typography, not tiny chart labels.
3. Card content should be scannable in <2 seconds.
4. Muted text for context; accent only for action/trend importance.

---

## 10) Photography Treatment Rules

Use cycling imagery as structural mood, not visual noise.

Rules:
- Use solid dark framing (`1px` border, `4px` radius max).
- Apply a consistent filter pass (reduced saturation, slight grayscale, lowered brightness).
- Use subtle dark overlays to normalize mixed lighting conditions across images.
- No colorful duotones or heavy cinematic gradients.
- Keep metadata labels compact and uppercase to match technical UI rhythm.

Implementation classes:
- `.cadiv-photo-grid`
- `.cadiv-photo-card`
- `.cadiv-photo`
- `.cadiv-photo-meta`

Attribution note:
- Track image source links and photographer names in worklog/readme before production launch.

---

## 11) Accessibility Baseline

- Keep body text contrast high against dark surfaces.
- Ensure all interactive controls have clear hover/focus states.
- Motion should not be required to understand the UI.
- Keep touch targets comfortably sized on mobile.

---

## 12) Implemented Pages & Components

### Pages (Astro routes)
- `/` — Landing page with auth hero, ride imagery strip
- `/app/dash` — Dashboard: activity feed (left) + training panel (right)
- `/app/activity/[id]` — Activity detail with analysis, charts, fitness impact
- `/app/training` — PMC chart, TSS bars, load curve, insights
- `/app/training/levels` — 15-tier rider progression with progress bars
- `/app/coaching` — Onboarding flow, plan view, messaging, workouts
- `/app/settings` — Profile, preferences, connected providers, import history

### React Islands
- `ActivityFeed` — Ride cards with Leaflet maps, insight callouts, pagination
- `TrainingPanel` — PMC metrics, zone bars, recommendations, stats
- `ImportBanner` — Strava import modal + progress polling
- `ActivityPage` — Full ride analysis (classification, score ring, comparisons)
- `CoachingPage` — 4-step onboarding, plan view, messaging
- `TrainingPage` — Canvas-drawn PMC chart and TSS bars
- `LevelsPage` — Rider level progression display
- `WeatherBadge` — Per-ride weather conditions
- `ForecastPanel` — 7-day forecast with ride-ability scoring
- `ActivityMap` / `RideMap` — Leaflet dark map rendering
- `Tooltip` — Glossary-powered hover explanations for cycling acronyms

### Shared Components
- `cadiv-panel` — Feature surfaces, cards, sidebar modules
- `cadiv-pill` — Compact brand labels and section flags
- `cadiv-chip` — Metadata tags and capability descriptors
- `cadiv-cta` — High-confidence action rows

### Mobile (React Native / Expo)
When building mobile components, maintain visual parity with the web:
- Same color tokens (dark surfaces, chalk text, ember/cyan accents)
- Same font choices where possible (Chakra Petch display, Manrope body)
- Same spacing rhythm (8px-derived scale)
- Adapt layout patterns to mobile conventions (bottom tabs, card stacks)

## 13) Future Expansion Notes

Each new page or component must:
- Reuse tokens and component classes from global styles
- Keep one primary CTA and one secondary CTA max per viewport section
- Preserve stealth premium aesthetic and restrained accent use
- Avoid glassmorphism, heavy transparency, and obvious gradients

---

## 14) Governance

Any future design change should document:
- What token/component changed
- Why the change improves consistency or UX clarity
- Which pages were affected

Update this file whenever the visual language evolves.
