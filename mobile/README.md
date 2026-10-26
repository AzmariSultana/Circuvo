# Circuvo Mobile

React Native + Expo (SDK 58) app for Circuvo households and collectors. It reuses the existing API in [`../server`](../server) without changes. Architecture, scope and roadmap live in [`../MOBILE_APP_PLAN.md`](../MOBILE_APP_PLAN.md).

## Prerequisites

- Node.js 20+
- The API running locally (`npm run dev -w server` from the repo root) with a valid `server/.env`
- One of:
  - **Expo Go** on a phone (Android / iOS), on the same Wi-Fi as your computer
  - Android Studio emulator or Xcode simulator
  - A browser, for the web preview

## Setup

```bash
cd mobile
npm install
cp .env.example .env
```

### Environment

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_URL` | API base URL including `/api/v1` |
| `EXPO_PUBLIC_APP_ORIGIN` | An origin listed in the server's `CLIENT_ORIGIN`. Native requests send it as `Origin` to pass the server's CSRF check |
| `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` | Same value as the web's `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`; used to render avatars and photos |

Which host to put in `EXPO_PUBLIC_API_URL`:

| Running on | Host |
|---|---|
| Web preview, iOS simulator | `localhost` |
| Android emulator | `10.0.2.2` |
| Physical phone | Your computer's LAN IP, e.g. `192.168.0.10` |

### Server configuration (local only)

The server's CORS and CSRF allowlist is `CLIENT_ORIGIN` in `server/.env`. For the **web preview**, add the Expo dev origin alongside the web app:

```
CLIENT_ORIGIN="http://localhost:3000,http://localhost:8081"
```

Native builds don't need a CORS entry; they only need `EXPO_PUBLIC_APP_ORIGIN` to match one of the listed origins.

## Run

```bash
npm start          # Expo dev server — scan the QR code with Expo Go
npm run android    # open on a connected Android device / emulator
npm run ios        # open on the iOS simulator (macOS)
npm run web        # browser preview at http://localhost:8081
```

## Checks

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Project layout

```
src/
  app/              Expo Router screens (file-based routes)
  api/              typed API client, one module per server router
  features/         TanStack Query hooks and domain components
  components/ui/    design-system primitives
  lib/              env, session, socket, formatting helpers
  theme/            tokens, fonts, ThemeProvider
```

## Builds

Release builds use EAS: `npx eas-cli@latest build --platform android|ios`. Native folders (`android/`, `ios/`) are generated on demand and are not committed.
