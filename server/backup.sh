#!/bin/bash
# Back up the roster database while the app keeps running.
# Usage: sudo bash backup.sh [file]     (default: /root/roster-backup-DATE-TIME.db)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run with sudo" >&2; exit 1; }
umask 077
OUT=${1:-/root/roster-backup-$(date +%Y%m%d-%H%M%S).db}
TMP=/var/lib/roster/backup.tmp
trap 'rm -f "$TMP"' EXIT
rm -f "$TMP"
cd /
runuser -u roster -- /usr/bin/python3 -I - "$TMP" <<'PY'
import sqlite3, sys
src, dst = sqlite3.connect("/var/lib/roster/roster.db"), sqlite3.connect(sys.argv[1])
src.backup(dst)
if dst.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
    sys.exit("The backup is damaged")
dst.close()
PY
install -m 600 "$TMP" "$OUT"
echo "Backup: $OUT"
