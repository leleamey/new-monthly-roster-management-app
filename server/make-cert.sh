#!/bin/bash
# Issues the HTTPS certificate for the roster site. Run as root with the address people
# type in the browser: make-cert.sh 172.30.3.82  or  make-cert.sh roster.example.com
# First run also creates a private CA; browsers must trust its roster-ca.crt once.
# To renew, run it again and `systemctl reload nginx`. The CA stays the same.
set -euo pipefail
umask 077
ADDR=$1 CA=/root/roster-ca OUT=/etc/nginx/ssl
if [[ $ADDR =~ ^[0-9.]+$ ]]; then
  SAN=IP:$ADDR CHECK=-verify_ip
  ONLY="permitted;IP:$ADDR/255.255.255.255,permitted;DNS:roster.invalid"
else
  SAN=DNS:$ADDR CHECK=-verify_hostname
  ONLY="permitted;DNS:$ADDR,excluded;IP:0.0.0.0/0.0.0.0,excluded;IP:0:0:0:0:0:0:0:0/0:0:0:0:0:0:0:0"
fi
mkdir -p "$CA" "$OUT"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
if [ ! -e "$CA/ca.key" ]; then
  cat > "$W/ca.cnf" <<C
[req]
distinguished_name=dn
prompt=no
x509_extensions=v3
[dn]
CN=TeamRoster private CA
[v3]
basicConstraints=critical,CA:TRUE,pathlen:0
keyUsage=critical,keyCertSign,cRLSign
subjectKeyIdentifier=hash
# Can only vouch for this one address (the .invalid name rules out every real domain)
nameConstraints=critical,$ONLY,permitted;email:roster.invalid
C
  openssl ecparam -name prime256v1 -genkey -noout -out "$CA/ca.key"
  openssl req -x509 -new -sha256 -days 3650 -key "$CA/ca.key" -config "$W/ca.cnf" -out "$CA/roster-ca.crt"
fi
openssl ecparam -name prime256v1 -genkey -noout -out "$W/key"
openssl req -new -key "$W/key" -subj "/CN=TeamRoster" -out "$W/csr"
printf 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=%s\nauthorityKeyIdentifier=keyid\n' "$SAN" > "$W/ext"
openssl x509 -req -sha256 -days 820 -in "$W/csr" -CA "$CA/roster-ca.crt" -CAkey "$CA/ca.key" \
  -set_serial "0x$(openssl rand -hex 16)" -extfile "$W/ext" -out "$W/crt"
openssl verify -CAfile "$CA/roster-ca.crt" "$CHECK" "$ADDR" "$W/crt"
install -m 600 "$W/key" "$OUT/roster.key"
install -m 644 "$W/crt" "$OUT/roster.crt"
openssl x509 -in "$OUT/roster.crt" -noout -enddate
