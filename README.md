# Health tracker

Self-hosted symptom, medication and supplement tracker (installable web app) with charts and exports for doctors.

Installable web app (PWA) for phone and desktop. Deploy on a NAS: [docs/deploy.md](docs/deploy.md).

This repo is public: never commit health data, `.env` files or credentials.

## Run locally

Requires Node 20+ and Docker.

```sh
cp .env.example .env        # then set POSTGRES_PASSWORD (and DATABASE_URL to match)
docker compose up -d db
npm ci && npm run dev       # http://localhost:3000, migrations run on first request
```

Full stack in containers: `docker compose up --build` (app on 127.0.0.1:3000).

Checks: `npm run lint && npm run typecheck && npm test` (tests use an in-process Postgres, no database needed).

## Accounts and security

1. Email + password, argon2id hashes, min 12 / max 128 characters.
2. Sessions: random token in an HttpOnly, SameSite=Lax, Secure cookie (`__Host-` prefix in production); only its SHA-256 is stored; 14-day expiry.
3. Registration is closed once the first user exists. Set `ALLOW_REGISTRATION=true` to open it.
4. Login is rate limited (per IP and per account), in memory. Set `TRUST_PROXY=true` only behind your own reverse proxy so `X-Forwarded-For` is trusted.
5. CSRF: forms are Server Actions (POST only, cross-origin requests rejected by Next.js) plus SameSite=Lax.
6. Headers set in `src/middleware.ts`: CSP with per-request nonce, HSTS, X-Frame-Options, Referrer-Policy, nosniff, Permissions-Policy.
7. Password reset: no email flow. An admin resets it, which also revokes all sessions:
   `DATABASE_URL=... npm run admin:reset-password -- user@example.com 'new long password'`

## Data

1. Symptoms: 20 seeded presets plus your own (rename, archive). Archived symptoms stay on old entries.
2. Timeline: one day at a time, Prev/Next to scroll back. Entries have severity 0-10, pain 0-10, duration (brief, hours, all day, ongoing) and an optional note.
3. Medications and supplements: save once, then "Log taken now" re-logs the usual dose in one tap.
4. Every query is scoped to the signed-in user; tests prove a second user cannot read or change another's rows.
5. Days and times use the server timezone: set `TZ` on the app container (for example `TZ=Europe/Berlin`).

## Insights and export

1. `/insights`: date range (max 366 days, default last 30), optional symptom filter. Severity and pain over time, entries by weekday and time of day, medication doses overlaid on symptoms, summary table (count, average, max per symptom) and a symptom-days versus medication-days table. The last one shows overlap only, not cause.
2. CSV downloads for symptoms and medications (any range). Cells starting with `=`, `+`, `-`, `@` are prefixed with `'` so spreadsheets do not run them as formulas.
3. `/report`: one-page printable report for a range. Use the browser's "Print or save as PDF" (no PDF library).
4. `/account`: full JSON export of your data, and delete-my-account (password required; removes all rows owned by the user).
5. Export routes need a session and are rate limited (30 per minute per user).

## Install on a phone or desktop

Open the site over HTTPS in Chrome, Edge or Safari and choose "Install app" / "Add to Home Screen". The service worker only caches static assets and an offline page; no health data is stored on the device cache, and logging needs a connection.

## End-to-end test

`npx playwright install chromium && npm run e2e` (needs `DATABASE_URL` pointing at an empty Postgres; CI uses a service container). It registers, adds a symptom and a medication, views the charts and downloads a CSV.

## Water intake API

Off unless `WATER_API_TOKEN` is set (long random string; the endpoint returns 404 without it). Entries go to the only user, or to `WATER_API_EMAIL` if several exist. Rate limited to 60 requests per minute per IP (set `TRUST_PROXY` behind a proxy).

```sh
# add 250 ml; `at` (ISO time), `source` and `clientId` are optional. Resending the same clientId is ignored.
curl -X POST https://your.host/api/water -H "Authorization: Bearer $WATER_API_TOKEN" \
  -H 'Content-Type: application/json' -d '{"amountMl":250,"source":"bottle","clientId":"2026-12-18-0900"}'
# 201 {"id":"...","duplicate":false}; a repeat gives 200 {"id":null,"duplicate":true}

# read entries and daily totals (inclusive server-local days, default today, max 366 days)
curl "https://your.host/api/water?from=2026-12-01&to=2026-12-18" -H "Authorization: Bearer $WATER_API_TOKEN"
```
