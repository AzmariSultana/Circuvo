# Circuvo

| Package | What it is |
|---|---|
| [`web/`](web) | Next.js web app - household, collector, admin and government dashboards |
| [`server/`](server) | Express + Prisma API (`/api/v1`) and Socket.IO realtime server |
| [`mobile/`](mobile) | React Native + Expo app for households and collectors - see [`MOBILE_APP_PLAN.md`](MOBILE_APP_PLAN.md) |

## Requirements

Node.js **24.22.1** or newer (the current LTS security release), pinned in [`.nvmrc`](.nvmrc) — run `nvm use` if you use nvm. Every `package.json` declares it under `engines`.

npm 11.19 (bundled with Node 24.22.1) only runs dependency install scripts that are approved under `allowScripts` in `package.json` (Prisma, bcrypt, esbuild and a few build tools are). If `npm install` warns about unreviewed install scripts after a dependency change, review them with `npm install-scripts ls`.

## Web + API

```bash
npm install
npm run dev
```

Web runs on http://localhost:3000, the API on http://localhost:4000 .

## Mobile

The mobile app is a standalone Expo project (not an npm workspace) that talks to the same API.

```bash
cd mobile
npm install
cp .env.example .env
npm start
```

Full setup — device networking, the server `CLIENT_ORIGIN` entries it needs, and how to run on Android, iOS and the web preview — is in [`mobile/README.md`](mobile/README.md).
