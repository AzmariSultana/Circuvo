# Circuvo, Operations guide

How to run Circuvo in production cheaply and safely: monitoring, backups, testing, load testing and the launch checklist. Everything here uses free tiers or tools already in the repo.

## 1. Health checks and monitoring

| Endpoint | Meaning | Use |
|---|---|---|
| `GET /health` (API) | Process is up | Render / container liveness check |
| `GET /health/ready` (API) | Database answers (and Redis, if configured) within 3 s; returns 503 otherwise | Uptime monitor |
| `GET /api/health` (web) | Next.js is serving | Uptime monitor for the website |

**Uptime alerts (free):** create two HTTP monitors in UptimeRobot (or Better Stack free tier), 5-minute interval, alert to the team's email/phone:

1. `https://<api-host>/health/ready`, expect HTTP 200 and the text `"status":"ok"`.
2. `https://<web-host>/api/health`, expect HTTP 200.

**Logs:** the API writes structured JSON logs (pino). On Render, use the service's log stream and set a log-based alert on `"level":50` (errors). Things worth searching for:

- `Invalid VAPID configuration`, push notifications are off.
- `SSLCommerz validation mismatch`, someone tampered with a payment callback.
- `Failed to create notification` / `Failed to send email`, delivery problems.

**Error budget:** if `/health/ready` fails twice in a row, check Neon status first, then Redis, then the latest deploy.

## 2. Backups and restore

1. **Neon point-in-time restore** (built in). Check the history window of your plan in the Neon console and note it here: ______ days.
2. **Weekly encrypted off-site copy** with `scripts/backup-db.sh`:

   ```bash
   DATABASE_URL=... BACKUP_PASSPHRASE=... ./scripts/backup-db.sh ./backups
   ```

   Store the file somewhere other than Neon (e.g. a private cloud-storage bucket). Keep the passphrase in the team password manager, never next to the files.
3. **Restore drill, do it once before launch, then every quarter:**

   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in backups/<file> \
     | pg_restore --no-owner --dbname "$SCRATCH_DATABASE_URL"
   ```

   Restore into a scratch Neon branch, open the admin portal against it, and check that recent pickups and payments are present.

Migrations are additive by convention (new tables/columns with defaults). CI warns when a migration contains `DROP TABLE` or `DROP COLUMN`.

**Migrations apply automatically on deploy.** The API's `npm start` runs `server/scripts/migrate-deploy.mjs` first, which runs `prisma migrate deploy` (only pending migrations; about a second when there are none). If a migration fails, the new instance doesn't start and the host keeps serving the previous version, so check the deploy log for `[migrate]` lines.

- Set `DIRECT_URL` to Neon's **non-pooled** connection string (the host without `-pooler`). Migrations need an advisory lock that the pooled URL can't hold; `DATABASE_URL` stays pooled for the app. Without `DIRECT_URL`, the start script drops `-pooler` from the host by itself.
- A deploy stuck on "Timed out trying to acquire a postgres advisory lock": an earlier run left the lock on a pooled session. End it in Neon's SQL Editor with `SELECT pg_terminate_backend(pid) FROM pg_locks WHERE locktype = 'advisory' AND objid = 72707369;`
- `SKIP_MIGRATIONS=1` turns the step off, if migrations are ever run another way.
- The migration history can't be replayed onto an empty database (an August migration re-adds an existing column), so new environments start from `prisma db push` plus `prisma migrate resolve --applied`, not from `migrate deploy` alone.

## 3. Automated tests and CI

- `npm test` runs web unit tests (`web/lib/*.test.ts`) and server tests (`server/src/**/*.test.ts`) with Node's built-in test runner, no extra dependencies.
- `.github/workflows/ci.yml` runs typecheck, lint and tests on every push and pull request. CI uses placeholder environment values only; it never needs real secrets.

## 4. Load testing, before claiming any capacity

`scripts/loadtest.mjs` has no dependencies:

```bash
node scripts/loadtest.mjs https://<staging-api> 50 60   # 50 concurrent clients for 60 s
```

It reports requests/second, p50/p95/p99 latency and status codes for the public read endpoints. Notes:

- Run it against **staging**, not production, and tell the team first.
- All traffic comes from one IP, so the rate limiter will answer with 429s at some point. That's correct behaviour. For raw capacity, run it from several machines or relax the limits on staging only.
- Local baseline (dev laptop, cached reads, Neon dev database, 20 concurrent clients): about 1,560 req/s, p95 ≤ 1 ms for cached endpoints and about 82 ms for `/health/ready` (database round-trip). This is **not** a production number. Record real staging results here before talking about scale:

| Date | Target | Concurrency | req/s | p95 | Notes |
|---|---|---|---|---|---|
| | | | | | |

Write-heavy flows (create pickup, offers, weighing) need an authenticated test; script that against staging test accounts when the pilot starts.

## 5. Launch checklist

**Environment (the API refuses to start in production without these)**

- [ ] `REDIS_URL`, shared rate limits and sockets across instances (Upstash or Render Key Value free tier).
- [ ] `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`, at least 32 random characters each, different from each other.
- [ ] `ADMIN_PASSWORD`, at least 12 characters.
- [ ] `SSLCOMMERZ_STORE_ID` / `SSLCOMMERZ_STORE_PASS`, live credentials.
- [ ] `API_URL` / `APP_URL`, https.
- [ ] `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` on the API and `NEXT_PUBLIC_VAPID_PUBLIC_KEY` on the web, push notifications. Email now only carries verification and reset codes, so without push, users only see alerts when they open the app.
- [ ] Email: `EMAIL_PASS=<Resend API key>` and `EMAIL_FROM` on a Resend-verified domain (or `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` for another provider), verification and password-reset codes only.

**Product and legal**

- [ ] Lawyer reviews `/privacy`, `/terms` and `/refund` (drafted from how the app actually works).
- [ ] Set real contact details (`NEXT_PUBLIC_SUPPORT_HOTLINE` on the web and `EXPO_PUBLIC_SUPPORT_HOTLINE` in the mobile app, the default is a placeholder).
- [ ] Decide whether e-waste stays enabled (Admin → Settings → Materials & grading). The Hazardous Waste (E-waste) Management Rules 2021 apply; restrict it until a licensed partner is in place.
- [ ] Platform fees (Admin → Finance) start at 0%. Change only after the pilot shows collector economics can bear it.
- [ ] Government handovers: only add authorised facilities with a written agreement on file.
- [ ] Demo dealers and demo government programmes are never created in production; delete any demo rows copied from development.

**Operations**

- [ ] Uptime monitors created (section 1).
- [ ] First encrypted backup taken and restore drill done (section 2).
- [ ] Staging load test recorded (section 4).
- [ ] CI is green on the release commit.
