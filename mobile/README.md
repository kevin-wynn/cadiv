# Cadiv Mobile

The Cadiv cycling intelligence app for iOS and Android. Built with React Native and Expo, consuming the same Express API that powers the web client.

---

## Stack

| Layer | Version |
|-------|---------|
| **Expo SDK** | 54 |
| **React Native** | 0.81.5 |
| **React** | 19.1.0 |
| **Expo Router** | 6 (file-based routing) |
| **Navigation** | React Navigation 7 (bottom tabs) |
| **Auth** | `expo-auth-session` + `expo-web-browser` (Strava OAuth) |
| **Secure Storage** | `expo-secure-store` (encrypted token persistence) |
| **Animations** | `react-native-reanimated` 4.1 |
| **TypeScript** | 5.9 |

> **Why not RN 0.84?** React Native 0.84 dropped Feb 11 2026, but Expo stable (SDK 54) tracks RN 0.81. RN 0.84 will arrive with Expo SDK 56. We stay on the stable Expo release train for reliable builds.

---

## Project Structure

```
mobile/
├── app/                        # Expo Router — file-based routes
│   ├── _layout.tsx             #   Root layout (AuthProvider, custom fonts, splash)
│   ├── index.tsx               #   Entry gate → redirects to /login or /(tabs)/dash
│   ├── login.tsx               #   Strava OAuth login screen
│   └── (tabs)/                 #   Bottom tab navigator
│       ├── _layout.tsx         #     Tab bar (Dash · Training · Coach · Settings)
│       ├── dash.tsx            #     Activity feed — FlatList, pull-to-refresh
│       ├── training.tsx        #     PMC metrics, recommendations, insights
│       ├── coaching.tsx        #     Plan, workouts, coach messages
│       └── settings.tsx        #     Profile card, connected providers, logout
│
├── src/
│   ├── contexts/
│   │   └── AuthContext.tsx      # Global auth state (login, logout, token refresh)
│   └── lib/
│       ├── api.ts              # apiFetch / apiPost / apiPatch — Bearer token auth
│       ├── auth.ts             # Strava OAuth flow (expo-auth-session)
│       ├── format.ts           # Unit-aware formatters (mirrors web client exactly)
│       └── theme.ts            # Design tokens — colors, fonts, spacing, radius
│
├── assets/
│   ├── fonts/                  # Custom font files (see setup below)
│   ├── icon.png                # App icon (1024×1024)
│   ├── splash-icon.png         # Splash screen icon
│   ├── adaptive-icon.png       # Android adaptive icon foreground
│   └── favicon.png             # Web favicon
│
├── app.json                    # Expo config
├── babel.config.js             # Babel preset + Reanimated plugin
├── tsconfig.json               # TypeScript (extends expo/tsconfig.base)
├── mobile.env.example          # Environment template
└── package.json                # Dependencies (Expo SDK 54)
```

---

## Prerequisites

| Requirement | Notes |
|-------------|-------|
| **Node.js ≥ 20** | Required. Check with `node -v` |
| **npm ≥ 10** | Ships with Node 20+ |
| **Xcode 16.2+** | macOS only — for iOS Simulator. Install from the Mac App Store |
| **Android Studio** | For Android Emulator. [Install guide](https://docs.expo.dev/get-started/set-up-your-environment/?mode=development-build&buildEnv=local&platform=android) |
| **Expo Go** | Optional — install on your phone from App Store / Play Store for quick testing |

---

## Getting Started

### 1. Install dependencies

```bash
cd mobile
npm install
```

> The mobile app is **not** in the root npm workspaces to avoid dependency conflicts with the Astro web client. Always install from within `mobile/`.

### 2. Download fonts

The app uses the same typefaces as the web client. Download both families from Google Fonts and place the `.ttf` files in `assets/fonts/`:

| Font | Files needed |
|------|-------------|
| [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) | `ChakraPetch-SemiBold.ttf`, `ChakraPetch-Bold.ttf` |
| [Manrope](https://fonts.google.com/specimen/Manrope) | `Manrope-Regular.ttf`, `Manrope-Medium.ttf`, `Manrope-SemiBold.ttf`, `Manrope-Bold.ttf` |

### 3. Add placeholder assets

You need image assets in `assets/` or the build will fail. For now, create simple placeholder PNGs:

| File | Size | Purpose |
|------|------|---------|
| `icon.png` | 1024×1024 | App icon |
| `splash-icon.png` | 200×200 | Splash screen center icon |
| `adaptive-icon.png` | 1024×1024 | Android adaptive icon foreground |
| `favicon.png` | 48×48 | Web favicon |

### 4. Configure environment

```bash
cp mobile.env.example .env
```

```env
EXPO_PUBLIC_STRAVA_CLIENT_ID=your_strava_client_id
EXPO_PUBLIC_API_URL=http://localhost:4000
```

### 5. Start the API server

The mobile app talks to the same Express API as the web client. Make sure it's running:

```bash
# From the repo root
npm run dev --workspace server
```

Verify it's up: `curl http://localhost:4000/api/health`

### 6. Start the mobile dev server

```bash
cd mobile
npx expo start
```

This opens the Expo dev tools in your terminal. From there:

| Key | Action |
|-----|--------|
| `i` | Open in iOS Simulator |
| `a` | Open in Android Emulator |
| `w` | Open in web browser |
| `r` | Reload the app |
| `j` | Open React Native DevTools |

---

## Running on Your Phone

### Option A: Expo Go (fastest, no build required)

1. Install **Expo Go** from the [App Store](https://apps.apple.com/app/expo-go/id982107779) or [Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent)
2. Make sure your phone and computer are on the **same Wi-Fi network**
3. Run `npx expo start` in the `mobile/` directory
4. **iOS:** Open Camera and scan the QR code displayed in the terminal
5. **Android:** Open Expo Go and scan the QR code

> **Note:** Expo Go has limitations — some native modules won't work. For full functionality, use a development build (Option B).

### Option B: Development Build (full native, recommended)

Development builds give you the full native experience with all Expo modules working.

#### iOS (requires macOS + Xcode)

```bash
npx expo run:ios
```

This will build a native iOS app and install it on your Simulator. To run on a physical device, connect it via USB and select it when prompted.

#### Android

```bash
npx expo run:android
```

Builds and installs on a connected device or running emulator.

### Option C: EAS Build (cloud builds, no local toolchain)

If you don't have Xcode/Android Studio set up locally, use Expo's cloud build service:

```bash
# First time: create an Expo account and link the project
npx eas login
npx eas build:configure

# Build for internal distribution
npx eas build --profile development --platform ios
npx eas build --profile development --platform android
```

Once built, EAS gives you a download link / QR code to install on your device.

---

## Connecting to the API

### Local Development

By default, the app connects to `http://localhost:4000` in dev mode (set in `src/lib/api.ts`).

**iOS Simulator** connects to `localhost` directly.

**Android Emulator** uses `10.0.2.2` to reach the host machine. If you're testing on Android, you may need to update the API base URL in `src/lib/api.ts`:

```ts
const API_BASE = __DEV__
  ? Platform.OS === "android"
    ? "http://10.0.2.2:4000"
    : "http://localhost:4000"
  : "https://api.cadiv.cc";
```

**Physical device** — your phone can't reach `localhost`. Options:
1. Use `npx expo start --tunnel` (Expo tunnels traffic via ngrok)
2. Use your computer's local IP: `http://192.168.x.x:4000`

---

## Auth Architecture

The mobile app uses **Bearer token auth** instead of the web app's session cookies. The flow:

```
┌──────────┐    ┌─────────┐    ┌──────────┐    ┌─────────┐
│  Mobile   │───>│  Strava  │───>│  Mobile   │───>│  Cadiv   │
│  App      │    │  OAuth   │    │  App      │    │  Server  │
│           │    │  (browser│    │  (gets    │    │  (issues │
│  starts   │    │  consent)│    │  auth     │    │  JWT)    │
│  OAuth    │    │          │    │  code)    │    │          │
└──────────┘    └─────────┘    └──────────┘    └─────────┘
```

1. App launches Strava OAuth via system browser (`expo-auth-session`)
2. User authorizes, Strava redirects back to `cadiv://auth/callback`
3. App sends the auth code to `POST /api/auth/mobile/callback`
4. Server exchanges code for Strava tokens, upserts user, returns a JWT
5. App stores JWT in `expo-secure-store` (encrypted on-device)
6. All subsequent API calls include `Authorization: Bearer <token>`

> **TODO:** The server-side `POST /api/auth/mobile/callback` endpoint needs to be built. The mobile auth flow is ready to consume it.

---

## Design System

`src/lib/theme.ts` provides the same design tokens as the web client:

```ts
colors.bg0       // #090909 — deepest background
colors.panel     // #141414 — card surfaces
colors.chalk     // #f3f3f3 — primary text
colors.steel     // #9a9a9a — secondary text
colors.ember     // #ff4d1f — primary accent (CTAs, energy)
colors.cyan      // #6ee6ff — data accent (analytics)
```

Fonts, spacing, and radius values all mirror `agents/design-system.md`.

---

## Scripts Reference

```bash
npm run dev           # Start Expo dev server
npm run ios           # Start + open iOS Simulator
npm run android       # Start + open Android Emulator
npm run web           # Start + open in browser
npm run typecheck     # tsc --noEmit
npm run lint          # expo lint (ESLint 9 flat config)

npm run build:dev     # EAS: development build (both platforms)
npm run build:preview # EAS: preview/internal testing build
npm run build:prod    # EAS: production App Store / Play Store build
```

---

## Current Status

**Scaffolded with full screen implementations.** Before it's fully runnable:

- [ ] Font files in `assets/fonts/` (Chakra Petch + Manrope TTFs)
- [ ] Placeholder image assets in `assets/`
- [ ] `npm install` in `mobile/`
- [ ] Server-side `POST /api/auth/mobile/callback` endpoint (JWT auth)
- [ ] Android API base URL fix for emulator (`10.0.2.2`)

---

## Troubleshooting

**"Cannot find module 'expo-*'" in IDE** — Run `npm install` first. These errors are expected before dependencies are installed.

**"Network request failed" on physical device** — Your phone can't reach `localhost`. Use `npx expo start --tunnel` or your machine's LAN IP.

**"Unable to resolve module" after upgrading** — Clear caches:
```bash
npx expo start --clear
```

**iOS Simulator not showing** — Make sure Xcode is installed and you've opened it at least once to accept the license and install components.

**Android Emulator not connecting** — Ensure an emulator is running in Android Studio, or connect a physical device with USB debugging enabled.
