#!/usr/bin/env bash
# Nightly Postgres dump to a directory OUTSIDE the repo (dumps contain health data).
# Usage: BACKUP_DIR=/volume1/backups/symptom-tracker ops/backup.sh
# Run from the repo directory (where docker-compose.yml is). This script never deletes old dumps;
# prune them yourself (see docs/deploy.md).
set -euo pipefail
: "${BACKUP_DIR:?set BACKUP_DIR to a path outside the repository}"
repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
case "$(realpath -m "$BACKUP_DIR")/" in "$repo"/*) echo "BACKUP_DIR must be outside $repo" >&2; exit 1;; esac
umask 077
mkdir -p "$BACKUP_DIR"
out="$BACKUP_DIR/symptom-$(date +%Y%m%d-%H%M%S).sql.gz"
cd "$repo"
docker compose exec -T db pg_dump -U symptom --no-owner symptom | gzip > "$out.part"
gzip -t "$out.part"                       # refuse to keep a truncated dump
mv "$out.part" "$out"
echo "wrote $out"
