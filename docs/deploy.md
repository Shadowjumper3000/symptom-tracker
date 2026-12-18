# Deploy on a NAS (Docker + Caddy)

The app and Postgres run in Docker Compose; Caddy terminates HTTPS in front. Health data lives in the `pgdata` Docker volume.

## 1. Configure

```sh
git clone https://github.com/Shadowjumper3000/symptom-tracker.git && cd symptom-tracker
cp .env.example .env
```

Edit `.env` (never commit it):

1. `POSTGRES_PASSWORD`: long random value (`openssl rand -base64 32`).
2. `TRUST_PROXY=true`: only because Caddy sits in front and sets `X-Forwarded-For`. Leave `false` if the app is reachable without a proxy, otherwise clients can spoof their IP and dodge rate limits.
3. `ALLOW_REGISTRATION=false` (default). The first account can always be created; after that registration is closed.
4. `TZ=Europe/Berlin` (your timezone): days and times in the app use it.

## 2. Start

```sh
docker compose up -d --build
curl -s http://127.0.0.1:3000/api/health      # {"ok":true}
```

The app listens on 127.0.0.1:3000 only. Migrations run automatically at first request. Open it, create the first account.

## 3. HTTPS with Caddy

Install Caddy (or run its Docker image with host networking), copy `ops/Caddyfile.example` to your Caddyfile, set your hostname, reload. Forward ports 80 and 443 on the router to the NAS. Do not expose port 3000 or 5432.

## 4. Nightly backup

```sh
BACKUP_DIR=/volume1/backups/symptom-tracker ops/backup.sh      # test once by hand
# crontab -e   (02:30 every night, from the repo directory)
30 2 * * * cd /path/to/symptom-tracker && BACKUP_DIR=/volume1/backups/symptom-tracker ops/backup.sh >> /volume1/backups/symptom-tracker/backup.log 2>&1
```

1. Dumps are gzip files with mode 600, written outside the repo. `*.sql`, `*.dump` are also git-ignored.
2. The script never deletes. Prune old dumps by hand or with your NAS's own retention tool.
3. Restore into an empty database: `gunzip -c dump.sql.gz | docker compose exec -T db psql -U symptom symptom`. Test a restore before relying on it.
4. A backup on the same disk is not a backup against disk failure: copy the folder off the NAS too.

## 5. Update

```sh
git pull && docker compose up -d --build
```

## 6. Operations

1. Forgot a password: the reset script runs from a checkout (Node 20) against the database, so temporarily publish the db port to localhost (`ports: ["127.0.0.1:5432:5432"]` on `db`), then run `DATABASE_URL=postgres://symptom:<pw>@127.0.0.1:5432/symptom npm run admin:reset-password -- user@example.com 'new long password'` and remove the port again.
2. Open registration for a family member: set `ALLOW_REGISTRATION=true`, `docker compose up -d`, register, set it back to `false`.
3. Logs contain no health data; `docker compose logs app`.

## Reminders (Web Push)

Off until all three of `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` are set (the `/reminders` page then shows a notice). Generate the key pair once and keep it: changing it invalidates every device's subscription.

```sh
npx web-push generate-vapid-keys
```

Set `VAPID_SUBJECT=mailto:you@example.com`, put all three in `.env` and restart. The app checks for due reminders every minute in-process (one replica only). Times are Europe/Berlin and DST-correct. On iOS, the PWA must be added to the Home Screen (iOS 16.4+).
