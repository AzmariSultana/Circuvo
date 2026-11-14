#!/usr/bin/env bash
# Encrypted logical backup of the Circuvo database.
#   DATABASE_URL=... BACKUP_PASSPHRASE=... ./scripts/backup-db.sh [out-dir]
# Needs: pg_dump (PostgreSQL client matching the server's major version) and openssl.
# Neon already keeps point-in-time history (restore window depends on plan); this
# adds an off-site copy you control. Store the passphrase in a password manager,
# never next to the backup files.
set -euo pipefail
: "${DATABASE_URL:?set DATABASE_URL}"
: "${BACKUP_PASSPHRASE:?set BACKUP_PASSPHRASE}"
out_dir="${1:-./backups}"
mkdir -p "$out_dir"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="$out_dir/circuvo-$stamp.dump.enc"

pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_PASSPHRASE -out "$file"

echo "backup written: $file ($(du -h "$file" | cut -f1))"
echo "restore test:   openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE -in $file | pg_restore --list | head"
