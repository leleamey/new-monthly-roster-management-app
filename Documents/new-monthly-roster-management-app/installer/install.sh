#!/bin/bash
# TeamRoster installer for an Ubuntu server (20.04 or later). The app is in this file; nginx is
# downloaded from Ubuntu, so the server needs internet access or a local package mirror.
#
#   sudo bash roster-installer.sh                    asks for what it needs
#   sudo bash roster-installer.sh --address 10.0.0.5 --admin-name "IT Admin" --admin-email it@example.com
#
# --address      IP address or name people will type in the browser
# --port         HTTPS port (default 443)
# --admin-name   name of the first admin
# --admin-email  login of the first admin
# --cert, --key  your own certificate and key (PEM). Without them one is made by a private authority
#                that each computer has to trust once
#
# Run a newer installer on the same server to update: data and settings are kept, a backup is made
# first, and the old version is put back if a step fails.
set -Eeuo pipefail
umask 022

VERSION='@VERSION@'
PAYLOAD_SHA='@SHA@'
APP=/opt/roster-backend
WEB=/var/www/roster
DATA=/var/lib/roster
UNIT=/etc/systemd/system/roster-backend.service
SITE=/etc/nginx/sites-available/roster
SSL=/etc/nginx/ssl
CA=/root/roster-ca
CONF=$APP/install.conf
DONE=$APP/.installed
PWFILE=/root/roster-admin-password.txt

say() { printf '\n== %s\n' "$*"; }
die() { echo "ERROR: $*" >&2; exit 1; }
http_code() { curl -sk -m 5 -o /dev/null -w '%{http_code}' "$1" || true; }
listening() { [ -n "$(ss -ltnH "sport = :$1")" ]; }
apt_get() { DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -q -y -o DPkg::Lock::Timeout=300 "$@" > "$WORK/apt.log" 2>&1 || { tail -n 20 "$WORK/apt.log" >&2; return 1; }; }
wait_backend() {
    for _ in $(seq 40); do
        [ "$(http_code http://127.0.0.1:5001/roster-api/health)" = 200 ] && return 0
        sleep 0.5
    done
    echo "The backend is not answering." >&2
    return 1
}

ask() {   # $1 = variable, $2 = question, $3 = default
    [ -z "${!1}" ] || return 0
    if [ -t 0 ]; then read -rp "$2${3:+ [$3]}: " "$1"; fi
    [ -n "${!1}" ] || printf -v "$1" '%s' "$3"
}

restore() {   # $1 = backup folder. The database is left alone: new versions only add to it.
    rm -rf "$APP" && cp -a "$1/app" "$APP"
    cp -a "$1/index.html" "$WEB/index.html"
    cp -a "$1/roster.crt" "$1/roster.key" "$SSL/"
    if [ -d "$1/ca" ]; then rm -rf "$CA" && cp -a "$1/ca" "$CA"; fi
    cp "$1/roster-backend.service" "$UNIT"
    cp "$1/nginx-roster" "$SITE"
    systemctl daemon-reload
    systemctl restart roster-backend
    nginx -t -q && systemctl reload nginx
    wait_backend
}

failed() {
    trap - ERR
    echo >&2
    echo "A step failed. The last lines of the TeamRoster log:" >&2
    journalctl -u roster-backend -n 15 --no-pager >&2 || true
    if [ -n "${BACKUP:-}" ]; then
        echo "Putting the previous version back." >&2
        restore "$BACKUP" || die "the previous version could not be started. Its files are in $BACKUP"
        die "update undone; TeamRoster is running the version it had before"
    fi
    die "TeamRoster is not installed yet. Fix the problem shown above and run this installer again; that is safe."
}

main() {
    local ADDRESS='' PORT='' ADMIN_NAME='' ADMIN_EMAIL='' CERT='' KEY=''
    while [ $# -gt 0 ]; do
        case $1 in
            -h|--help) sed -n '2,/^set -E/{/^set -E/d;s/^# \{0,1\}//;p}' "$0"; exit 0 ;;
            --address|--port|--admin-name|--admin-email|--cert|--key)
                [ -n "${2:-}" ] || die "$1 needs a value"
                case $1 in --address) ADDRESS=$2 ;; --port) PORT=$2 ;; --admin-name) ADMIN_NAME=$2 ;; --admin-email) ADMIN_EMAIL=$2 ;; --cert) CERT=$2 ;; --key) KEY=$2 ;; esac
                shift 2 ;;
            *) die "unknown option $1 (see --help)" ;;
        esac
    done

    say "TeamRoster $VERSION: 1/5 Checks"
    [ "$(id -u)" = 0 ] || die "run with sudo"
    [ -f "$0" ] || die "save this installer as a file first, then run it"
    WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
    local start; start=$(($(grep -anm1 '^__PAYLOAD__$' "$0" | cut -d: -f1) + 1))
    tail -n "+$start" "$0" > "$WORK/payload.tgz"
    [ "$(sha256sum < "$WORK/payload.tgz" | cut -d' ' -f1)" = "$PAYLOAD_SHA" ] || die "this installer file is damaged. Copy it to the server again"
    mkdir "$WORK/p"; tar -xzf "$WORK/payload.tgz" -C "$WORK/p" --no-same-owner
    local P=$WORK/p

    . /etc/os-release
    [ "$ID" = ubuntu ] && [ "${VERSION_ID%%.*}" -ge 20 ] || die "this needs Ubuntu 20.04 or later; this server has $PRETTY_NAME"
    [ -d /run/systemd/system ] || die "systemd is not running (a container?)"
    [ "$(df --output=avail -k / | tail -1)" -gt 1000000 ] || die "less than 1 GB of free disk space"
    [ "$(timedatectl show -p NTPSynchronized --value)" = yes ] || echo "Warning: the clock is not synchronised. 2FA codes fail if the time is wrong (see: timedatectl)."

    if [ ! -f "$CONF" ] && { [ -d "$APP" ] || [ -e "$DATA/roster.db" ]; }; then
        die "TeamRoster is already here but was not made by this installer (as on 172.30.3.82). Update it as described in docs/INSTALLATION.md, section 4"
    fi
    local OLD_ADDRESS='' OLD_PORT='' UPDATE=''
    if [ -f "$CONF" ]; then
        OLD_ADDRESS=$(sed -n 's/^ADDRESS=//p' "$CONF"); OLD_PORT=$(sed -n 's/^PORT=//p' "$CONF")
        ADDRESS=${ADDRESS:-$OLD_ADDRESS}; PORT=${PORT:-$OLD_PORT}
    fi
    if [ -f "$DONE" ]; then
        UPDATE=1; echo "TeamRoster is already installed: updating it. Data and settings are kept."
    else
        ask ADDRESS "IP address or name people will use to open TeamRoster" "$(hostname -I | awk '{print $1}')"
        ask ADMIN_NAME "Name of the first admin" "Admin"
        ask ADMIN_EMAIL "Email address of the first admin" ""
        ask PORT "HTTPS port" 443
        [[ $ADMIN_EMAIL =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$ ]] || die "give the first admin's email address: --admin-email it@example.com"
        [ "${#ADMIN_NAME}" -le 100 ] && [[ $ADMIN_NAME != *=* ]] || die "the admin name must be 100 characters at most, without ="
    fi
    [[ $ADDRESS =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ ]] || die "not a valid address: '$ADDRESS'"
    if [[ $ADDRESS =~ ^[0-9.]+$ ]]; then [[ $ADDRESS =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] || die "not a valid IP address: '$ADDRESS'"; fi
    [[ $PORT =~ ^[1-9][0-9]{0,4}$ ]] && [ "$PORT" -le 65535 ] || die "not a valid port: '$PORT'"
    case $PORT in 80|5001) die "port $PORT is used by TeamRoster itself. Choose another, such as 443 or 8443" ;; esac
    if [ "$PORT" != "$OLD_PORT" ] && listening "$PORT"; then die "port $PORT is already used by another program. Choose another with --port, such as 8443"; fi
    if [ ! -f "$UNIT" ] && listening 5001; then die "port 5001 is already used by another program, and TeamRoster needs it"; fi
    if [ -n "$CERT$KEY" ]; then
        [ -f "$CERT" ] && [ -f "$KEY" ] || die "give both --cert and --key, as files that exist"
        [ "$(openssl x509 -in "$CERT" -noout -pubkey)" = "$(openssl pkey -in "$KEY" -pubout)" ] || die "the certificate and key do not belong together"
        openssl x509 -in "$CERT" -noout -checkend 0 > /dev/null || die "the certificate has expired"
    fi
    echo "ok: https://$ADDRESS:$PORT"

    trap failed ERR
    BACKUP=''
    if [ -n "$UPDATE" ]; then
        say "Backup"
        local B; B=/root/roster-backup-$(date +%Y%m%d-%H%M%S)
        install -d -m 700 "$B"
        bash "$P/backup.sh" "$B/roster.db" > /dev/null
        cp -a "$APP" "$B/app"; cp -a "$WEB/index.html" "$SSL/roster.crt" "$SSL/roster.key" "$B/"
        if [ -d "$CA" ]; then cp -a "$CA" "$B/ca"; fi
        cp "$UNIT" "$B/roster-backend.service"; cp "$SITE" "$B/nginx-roster"
        BACKUP=$B
        echo "ok: $B"
    fi

    say "2/5 System packages"
    local had_nginx=''; if command -v nginx > /dev/null; then had_nginx=1; fi
    apt_get update
    apt_get install nginx python3 curl openssl ca-certificates
    # A new nginx only has its welcome page on port 80. Leave an existing nginx's sites alone.
    if [ -z "$had_nginx" ]; then rm -f /etc/nginx/sites-enabled/default; systemctl restart nginx; fi
    echo "ok"

    say "3/5 Backend"
    if ! id roster > /dev/null 2>&1; then useradd --system --no-create-home --shell /usr/sbin/nologin roster; fi
    install -d -m 755 "$APP"
    printf 'ADDRESS=%s\nPORT=%s\n' "$ADDRESS" "$PORT" > "$CONF"
    install -d -m 700 -o roster -g roster "$DATA"
    install -m 644 "$P/roster_server.py" "$APP/roster_server.py"
    install -m 755 "$P/backup.sh" "$P/reset-user.sh" "$P/make-cert.sh" "$APP/"
    install -m 644 "$P/roster-backend.service" "$UNIT"
    systemctl daemon-reload
    systemctl enable -q roster-backend
    systemctl restart roster-backend
    wait_backend
    if [ -z "$UPDATE" ]; then
        # An earlier run that failed later on may already have made the admin.
        if ! ( cd / && umask 077 && runuser -u roster -- env ROSTER_DB="$DATA/roster.db" /usr/bin/python3 -I "$APP/roster_server.py" init "$ADMIN_NAME=$ADMIN_EMAIL" ) > "$WORK/admin" 2> "$WORK/admin.err"; then
            grep -q 'Users already exist' "$WORK/admin.err" || { cat "$WORK/admin.err" >&2; false; }
            echo "The first admin was already made by an earlier run."
        else
            install -m 600 "$WORK/admin" "$PWFILE"
        fi
    fi
    echo "ok"

    say "4/5 Certificate and web server"
    install -d -m 700 "$SSL"
    local own=$APP/.own-certificate
    if [ -n "$CERT" ]; then
        install -m 600 "$KEY" "$SSL/roster.key"; install -m 644 "$CERT" "$SSL/roster.crt"
        touch "$own"; rm -f "$APP/roster-ca.crt"
    elif [ -f "$own" ]; then
        if [ "$ADDRESS" != "$OLD_ADDRESS" ]; then echo "Your own certificate is kept. Check that it covers $ADDRESS."; fi
    else
        # The private authority can only vouch for one address, so a new address needs a new one.
        if [ -d "$CA" ] && [ "$(cat "$CA/address" 2> /dev/null)" != "$ADDRESS" ]; then
            mv "$CA" "$CA-old-$(date +%Y%m%d-%H%M%S)"; rm -f "$SSL/roster.crt"
        fi
        if [ ! -f "$SSL/roster.crt" ] || ! openssl x509 -in "$SSL/roster.crt" -noout -checkend 5184000 > /dev/null; then
            bash "$P/make-cert.sh" "$ADDRESS" > "$WORK/cert.log" 2>&1 || { cat "$WORK/cert.log" >&2; false; }
            echo "$ADDRESS" > "$CA/address"
        fi
        install -m 644 "$CA/roster-ca.crt" "$APP/roster-ca.crt"
    fi
    install -d -m 755 "$WEB"
    install -m 644 "$P/index.html" "$WEB/index.html"
    local suffix=''; if [ "$PORT" != 443 ]; then suffix=:$PORT; fi
    sed -e "s/listen 443 ssl/listen $PORT ssl/" -e "s#https://\$host\$request_uri#https://\$host$suffix\$request_uri#" "$P/nginx-roster.conf" > "$WORK/site"
    # Port 80 only sends people to https, so it is optional: skip it if something else has it.
    local http=''; if grep -qs 'listen 80;' "$SITE" || ! listening 80; then http=1; fi
    if [ -n "$http" ]; then
        printf 'server {\n    listen 80;\n    server_name _;\n    return 302 https://$host%s$request_uri;\n}\n' "$suffix" >> "$WORK/site"
    else
        echo "Port 80 is used by something else, so http:// addresses will not lead to TeamRoster."
    fi
    install -m 644 "$WORK/site" "$SITE"
    ln -sfn "$SITE" /etc/nginx/sites-enabled/roster
    nginx -t -q
    systemctl enable -q nginx
    systemctl reload-or-restart nginx
    if command -v ufw > /dev/null && ufw status | grep -q '^Status: active'; then
        ufw allow "$PORT/tcp" > /dev/null; if [ -n "$http" ]; then ufw allow 80/tcp > /dev/null; fi
        echo "Opened the port in this server's firewall (ufw)."
    fi
    echo "ok"

    say "5/5 Final check"
    sleep 1
    curl -sk "https://127.0.0.1:$PORT/" | cmp - "$P/index.html"   # the new page is really being served
    [ "$(http_code "https://127.0.0.1:$PORT/roster-api/health")" = 200 ]
    [ "$(http_code "https://127.0.0.1:$PORT/roster-api/state")" = 401 ]
    if [ -n "$http" ]; then [ "$(http_code http://127.0.0.1/)" = 302 ]; fi
    trap - ERR
    echo "$VERSION" > "$DONE"
    echo "ok"

    say "Done: https://$ADDRESS$suffix"
    if [ -n "$UPDATE" ]; then
        echo "Refresh open TeamRoster pages with Ctrl+Shift+R. Backup of the previous version: $BACKUP"
    else
        if [ -f "$PWFILE" ]; then
            echo "Login:              $(awk '{print $1}' "$PWFILE")"
            echo "Temporary password: $(awk '{print $2}' "$PWFILE")"
            echo "It is also in $PWFILE. Delete that file after the first sign-in."
        fi
        echo "You need an authenticator app on your phone: TeamRoster asks you to set up 2FA at the first sign-in."
        echo "If other computers cannot open it, allow port $PORT in your network or cloud firewall."
    fi
    if [ -f "$APP/roster-ca.crt" ] && { [ -z "$UPDATE" ] || [ "$ADDRESS" != "$OLD_ADDRESS" ]; }; then
        echo "Browsers show a warning until each computer trusts $APP/roster-ca.crt (see the Installation Guide)."
    fi
    echo "Locked out: sudo bash $APP/reset-user.sh name@example.com     Backup: sudo bash $APP/backup.sh"
}

main "$@"
exit 0
__PAYLOAD__
