#!/bin/bash
# For someone who is locked out: a new temporary password, and 2FA is set up again at the next sign-in.
# Usage: sudo bash reset-user.sh someone@example.com
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run with sudo" >&2; exit 1; }
[ $# = 1 ] || { echo "Usage: sudo bash reset-user.sh someone@example.com" >&2; exit 1; }
cd /
echo "Email and new temporary password:"
exec runuser -u roster -- env ROSTER_DB=/var/lib/roster/roster.db /usr/bin/python3 -I /opt/roster-backend/roster_server.py reset-user "$1"
