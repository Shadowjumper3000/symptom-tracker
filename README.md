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
2. Timeline: one day at a time as a single list, Prev/Next to scroll back. Entries have severity 0-10, pain 0-10, duration (brief, hours, all day, ongoing) and an optional note.
3. Medications and supplements: save once, then "Log taken now" re-logs the usual dose in one tap.
4. Every query is scoped to the signed-in user; tests prove a second user cannot read or change another's rows.
5. Days and times use the server timezone: set `TZ` on the app container (for example `TZ=Europe/Berlin`).

## Today, goals and points

1. Four daily goals: mood, 4 L of water, a meal, and a body check (weight, measurement, factor or symptom).
2. Each goal gives 10 points, a full day 10 more. Two goals keep the streak. Level n takes 100 x n points.
3. Points are calculated from your logs, so deleting a log takes its points back. Several symptoms in one day count once, and caffeine gives none.
4. Caffeine per day is shown against 400 mg, the daily intake [EFSA](https://www.efsa.europa.eu/en/topics/topic/caffeine) considers safe for healthy adults (not in pregnancy).

The fasting timer counts from the last logged meal towards 16 hours; a new meal restarts it, drinks do not. It gives no points.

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

Log water from a phone shortcut or script. All endpoints live at `/api/water`.

### Setup and auth

Create a key in the web app under Account, API keys: name it, then copy the key, which is shown only once (only its hash is stored). Revoke it there at any time. Entries go to the account that owns the key. Send the key on every request as `Authorization: Bearer <key>`. Responses are `Cache-Control: private, no-store`.

### POST /api/water

Body (JSON): `amountMl` non-zero integer from -5000 to 5000 (required; a negative value is a correction, rejected with 400 if it would take that day's total below 0); `at` ISO time (default now); `source` label up to 60 characters (default "Water"); `clientId` up to 100 characters. Resending a `clientId` is a no-op, so retries are safe.

```sh
curl -X POST https://your.host/api/water \
  -H "Authorization: Bearer $API_KEY" -H 'Content-Type: application/json' \
  -d '{"amountMl":250,"source":"bottle","clientId":"2026-12-18-0900"}'
# 201 {"id":"<uuid>","duplicate":false}
# repeat with the same clientId: 200 {"id":null,"duplicate":true}
```

### PUT /api/water

Sets a day's total. Body (JSON): `total_ml` integer 0-20000 (required); `date` as `YYYY-MM-DD`, server-local (default today). Writes one adjusting entry (source "Set total") for the difference, so history stays; sending the same body again changes nothing. Entries added afterwards count on top.

```sh
curl -X PUT https://your.host/api/water \
  -H "Authorization: Bearer $API_KEY" -H 'Content-Type: application/json' \
  -d '{"date":"2026-12-18","total_ml":1500}'
# 200 {"date":"2026-12-18","totalMl":1500,"adjustmentMl":1250}
```

### GET /api/water

Query: `date` as `YYYY-MM-DD` for one day, `200 {"date":"2026-12-18","totalMl":1500}`. Or `from` and `to` as `YYYY-MM-DD`, inclusive, server-local days (default today; max range 366 days).

```sh
curl "https://your.host/api/water?from=2026-12-17&to=2026-12-18" -H "Authorization: Bearer $API_KEY"
# 200 {"from":"2026-12-17","to":"2026-12-18",
#      "totals":{"2026-12-17":1500,"2026-12-18":250},
#      "entries":[{"id":"<uuid>","at":"2026-12-18T09:00:00.000Z","amountMl":250,"source":"bottle"}]}
```

`totals` is the sum of `amountMl` per day in ml; days without entries are absent.

### Errors

Error bodies are `{"error":"..."}`.

| Status | Meaning |
|---|---|
| 400 | Invalid body (not a JSON object, bad `amountMl`, `at`, `source`, `clientId`, `total_ml`, `date`), a correction below 0, or invalid date range |
| 401 | Missing, wrong or revoked key (`WWW-Authenticate: Bearer`) |
| 429 | More than 60 requests per minute per IP, failed attempts included; see `Retry-After` (seconds). Set `TRUST_PROXY` behind a proxy |

## Drinks API

Log a drink with its caffeine, for example from a desktop widget. Same keys, rate limit and error format as the water API.

1. `POST /api/drinks`: `name` (required, up to 60 characters), `clientId` (required, up to 100; resending it is a no-op), `amountMl` 1-5000, `caffeineMg` 0-2000, `at` ISO time (default now). Returns `201 {"duplicate":false}`, or 200 for a repeat.
2. `DELETE /api/drinks?clientId=...`: undo that drink. Water entries cannot be removed this way.
3. `GET /api/drinks`: today's drinks, `{"date","yearCounts":{"White Monster":12},"caffeineMg","drinks":[...]}`, server-local day and calendar year.

### Phone shortcut

iOS Shortcuts: add "Get contents of URL" with URL `https://your.host/api/water`, Method `POST`, Headers `Authorization: Bearer <key>` and `Content-Type: application/json`, Request Body JSON with `amountMl` (Number, e.g. 250) and `clientId` (Text, e.g. the Current Date formatted `yyyy-MM-dd-HHmmss`). Add it to the Home Screen or a Siri phrase. Keep the key in the shortcut only; use HTTPS.
