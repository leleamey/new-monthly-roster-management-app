#!/bin/bash
# Make installer/roster-installer.sh: one file that installs or updates TeamRoster on an Ubuntu server.
# Usage: bash installer/build.sh        (needs Node.js 20 or later). Commit the new file afterwards.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=installer/roster-installer.sh
VERSION="$(date +%Y-%m-%d) $(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
if [ -n "$(git status --porcelain -- src server index.html package.json package-lock.json vite.config.ts installer ":!$OUT" 2>/dev/null)" ]; then VERSION+=" with uncommitted changes"; fi
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT

echo "Building the app..."
[ -d node_modules ] || npm ci --no-audit --no-fund
npx vite build --outDir "$T/web" --emptyOutDir > "$T/build.log" 2>&1 || { tail -n 30 "$T/build.log" >&2; exit 1; }
mkdir "$T/p"
cp "$T/web/index.html" server/{roster_server.py,roster-backend.service,nginx-roster.conf,make-cert.sh,backup.sh,reset-user.sh} "$T/p/"
tar -C "$T/p" --owner=0 --group=0 -czf "$T/payload" .
sed -e "s/@VERSION@/$VERSION/" -e "s/@SHA@/$(sha256sum < "$T/payload" | cut -d' ' -f1)/" installer/install.sh | cat - "$T/payload" > "$OUT.new"
mv "$OUT.new" "$OUT"
echo "Made $OUT ($(du -h "$OUT" | cut -f1), version $VERSION)"
