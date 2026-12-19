#!/bin/sh
# Nightly encrypted backup of the database and uploads, kept BACKUP_KEEP_DAYS days.
#
#   backup.sh loop                   run every night (the default)
#   backup.sh now                    back up immediately
#   backup.sh list                   show the backups
#   backup.sh restore <file> --yes   restore one (stop the app first)
set -eu
set -o pipefail
umask 077

DIR=/backups
MARKER="$DIR/last-success"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
export GNUPGHOME=/tmp/gnupg
mkdir -p "$GNUPGHOME"

log() { echo "$(date '+%Y-%m-%d %H:%M') $*"; }

have_passphrase() {
  if [ "${#BACKUP_PASSPHRASE}" -lt 12 ]; then
    log "NO BACKUPS ARE BEING TAKEN: set BACKUP_PASSPHRASE (12 characters or more) in .env, then run: docker compose up -d"
    return 1
  fi
}

# The passphrase goes in on file descriptor 3, so it never shows in a process list.
crypt() {
  gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<EOF
$BACKUP_PASSPHRASE
EOF
}

backup() {
  have_passphrase || return 1
  work=$(mktemp -d)
  file="$DIR/equipcare-$(date +%Y%m%d-%H%M%S).tar.gpg"
  # This tar takes only one -C, so link the uploads in beside the dump (-h follows it).
  if pg_dump --format=custom --file="$work/db.dump" &&
    ln -s /data/uploads "$work/uploads" &&
    tar -chf - -C "$work" db.dump uploads | crypt --symmetric --cipher-algo AES256 >"$file.partial" &&
    # Prove it can be read back before calling it a backup.
    crypt --decrypt "$file.partial" | tar -tf - >/dev/null; then
    mv "$file.partial" "$file"
    date -u +%Y-%m-%dT%H:%M:%SZ >"$MARKER"
    chmod 644 "$MARKER"
    log "Backup written: ${file##*/}"
    # Only after a success, so a run of failures never removes the last good ones.
    find "$DIR" -maxdepth 1 -name 'equipcare-*.tar.gpg' -mtime "+$((KEEP_DAYS - 1))" -delete
    status=0
  else
    log "BACKUP FAILED"
    status=1
  fi
  rm -rf "$work" "$file.partial"
  return $status
}

# Due when nothing has succeeded since the last 02:00, so a PC that was switched
# off overnight catches up when it starts.
due() {
  [ -f "$MARKER" ] || return 0
  now=$(date +%s)
  slot=$(date -d "$(date +%Y-%m-%d) 02:00:00" +%s)
  [ "$now" -ge "$slot" ] || slot=$((slot - 86400))
  [ "$(stat -c %Y "$MARKER")" -lt "$slot" ]
}

restore() {
  source_file="$DIR/$(basename "${1:-}")"
  [ -f "$source_file" ] || { echo "No such backup. See: docker compose run --rm backup list"; return 1; }
  if [ "${2:-}" != "--yes" ]; then
    echo "This puts the records back to how they were in ${source_file##*/}."
    echo "Stop the app first (docker compose stop app), then add --yes to this command."
    return 1
  fi
  have_passphrase || return 1
  work=$(mktemp -d)
  crypt --decrypt "$source_file" | tar -xf - -C "$work"

  # Load into a new database first: a bad backup then changes nothing.
  stamp=$(date +%Y%m%d%H%M%S)
  createdb "restore_$stamp"
  pg_restore --exit-on-error --single-transaction --no-owner --dbname="restore_$stamp" "$work/db.dump"
  # The present records are kept under another name, never dropped.
  psql --dbname=postgres --set=ON_ERROR_STOP=1 --quiet <<EOF
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$PGDATABASE';
ALTER DATABASE "$PGDATABASE" RENAME TO "before_restore_$stamp";
ALTER DATABASE "restore_$stamp" RENAME TO "$PGDATABASE";
EOF
  cp -a "$work/uploads/." /data/uploads/
  chown -R 1000:1000 /data/uploads
  rm -rf "$work"
  log "Restored ${source_file##*/}. The previous records are in the database before_restore_$stamp."
  log "Now start the app: docker compose up -d"
}

case "${1:-loop}" in
loop)
  while true; do
    if ! have_passphrase; then
      sleep 3600
      continue
    fi
    if due; then backup || true; fi
    sleep 600
  done
  ;;
now) backup ;;
list) ls -lh "$DIR" | grep 'tar.gpg' || echo "No backups yet." ;;
restore) restore "${2:-}" "${3:-}" ;;
*)
  echo "Use: loop, now, list or restore <file> --yes"
  exit 1
  ;;
esac
