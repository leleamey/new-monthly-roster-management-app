# TeamRoster Pro: installation and operations guide

This guide covers setting up TeamRoster Pro on a Linux server, updating it, and keeping it running.
For day-to-day use of the app, see the [User guide](USER-GUIDE.md).

The examples use the current server, `172.30.3.82`. Replace it with your own server's address.

---

## 1. How the pieces fit together

```
Browser ──HTTPS 443──▶ nginx ──┬── /            → /var/www/roster/index.html   (the app, one file)
                               └── /roster-api/ → 127.0.0.1:5001               (Python backend)
                                                     └── /var/lib/roster/roster.db (SQLite)
```

| Part | What it is | Where it lives on the server |
|------|-----------|------------------------------|
| Front end | React app, built into a single `index.html` | `/var/www/roster/index.html` |
| Backend | `server/roster_server.py`: Python 3.8+ standard library only, no pip packages | `/opt/roster-backend/roster_server.py` |
| Database | SQLite: users, shifts, leaves, audit log | `/var/lib/roster/roster.db` |
| Service | systemd unit `roster-backend`, runs as the `roster` user | `/etc/systemd/system/roster-backend.service` |
| Web server | nginx: serves HTTPS and passes `/roster-api/` to the backend | `/etc/nginx/sites-available/roster` |
| Certificate | Issued by a private CA that only vouches for this server's IP | `/etc/nginx/ssl/`, CA in `/root/roster-ca/` |

Passwords and 2FA codes are checked by the backend, never in the browser. GitHub Pages or any other
static host **cannot** run the app, because there would be no backend.

---

## 2. Requirements

**Server**: Ubuntu 20.04 or later (or a similar Linux), with:
- `python3` 3.8 or later, `nginx`, `openssl`
- Port 443 open to the office network
- A fixed IP address: the certificate is tied to it

**Build PC** (where you change the code and build the app):
- Node.js 20 or later and npm
- git

**Each user**: a phone with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy or similar).

---

## 3. Fresh installation on a server

**The quick way** is the one-file installer, which does all of this section by itself:

```bash
scp installer/roster-installer.sh user@NEW-SERVER:
ssh -t user@NEW-SERVER 'sudo bash roster-installer.sh'
```

See [INSTALLATION-GUIDE.pdf](INSTALLATION-GUIDE.pdf). The steps below do the same by hand.

Run these on the server unless a step says otherwise. Copy the repository's `server/` folder to the
server first, for example to your home folder:

```bash
# On the build PC
scp -r server amey@172.30.3.82:~/roster-server
```

### 3.1 Install packages

```bash
sudo apt update
sudo apt install -y nginx python3 openssl
```

### 3.2 Install the backend

```bash
# A system account with no login, used only to run the backend
sudo useradd --system --no-create-home --shell /usr/sbin/nologin roster

sudo mkdir -p /opt/roster-backend
sudo install -m 644 ~/roster-server/roster_server.py /opt/roster-backend/roster_server.py

sudo install -m 644 ~/roster-server/roster-backend.service /etc/systemd/system/roster-backend.service
sudo systemctl daemon-reload
sudo systemctl enable --now roster-backend
systemctl status roster-backend --no-pager     # should say "active (running)"
```

systemd creates `/var/lib/roster/` (readable only by `roster`) on first start.

### 3.3 Create the first admin

```bash
sudo -u roster env ROSTER_DB=/var/lib/roster/roster.db \
  python3 -I /opt/roster-backend/roster_server.py init "Amey Lele=admin@yourcompany.com"
```

It prints the email and a **temporary password**. Write it down: it is shown only once. You can create
several admins at once by adding more `"Name=email"` arguments. `init` only works on an empty database.

### 3.4 Issue the HTTPS certificate

```bash
sudo bash ~/roster-server/make-cert.sh 172.30.3.82
```

Use the name instead of the IP address if people open the app by name, for example `roster.example.com`.

The first run creates a private certificate authority in `/root/roster-ca/`. Its certificate,
`/root/roster-ca/roster-ca.crt`, must be trusted once on every PC that opens the app (section 5).
The CA can only vouch for this one address, so trusting it does not let it impersonate other websites.
The site certificate is valid for 820 days.

### 3.5 Configure nginx

```bash
sudo install -m 644 ~/roster-server/nginx-roster.conf /etc/nginx/sites-available/roster
sudo ln -sf /etc/nginx/sites-available/roster /etc/nginx/sites-enabled/roster
sudo nginx -t && sudo systemctl reload nginx
```

If the firewall is on:

```bash
sudo ufw allow 443/tcp
```

### 3.6 Build and copy the app

On the **build PC**:

```bash
git clone https://github.com/leleamey/new-monthly-roster-management-app.git
cd new-monthly-roster-management-app/Documents/new-monthly-roster-management-app   # the app is in this subfolder
npm ci
npm run build                      # produces dist/index.html
scp dist/index.html amey@172.30.3.82:/tmp/roster-index.html
```

On the **server**:

```bash
sudo mkdir -p /var/www/roster
sudo install -m 644 /tmp/roster-index.html /var/www/roster/index.html
```

### 3.7 Check it

```bash
curl -k https://172.30.3.82/roster-api/health      # → {"ok": true}
```

Open `https://172.30.3.82/` in a browser, sign in with the admin email and temporary password, then
follow the on-screen steps to link an authenticator app and choose your own password.

---

## 4. Updating the app

### 4.1 Front-end changes (screens, text, the signature)

On the build PC:

```bash
cd ~/Documents/new-monthly-roster-management-app
git pull
npm ci
npm run build
scp dist/index.html amey@172.30.3.82:/tmp/roster-index.html
```

On the server (keeps a dated copy of the old page so you can roll back):

```bash
sudo cp /var/www/roster/index.html /var/www/roster/index.html.bak-$(date +%F)
sudo install -m 644 /tmp/roster-index.html /var/www/roster/index.html
```

No restart is needed. Users see the new version on their next page load; tell them to press
**Ctrl+Shift+R** if they still see the old one.

**Roll back:** `sudo cp /var/www/roster/index.html.bak-YYYY-MM-DD /var/www/roster/index.html`

> Pushing to GitHub does **not** update the server. Only copying `index.html` does.

### 4.2 Backend changes (`server/roster_server.py`)

```bash
scp server/roster_server.py amey@172.30.3.82:/tmp/
# then on the server:
sudo install -m 644 /tmp/roster_server.py /opt/roster-backend/roster_server.py
sudo systemctl restart roster-backend
```

Run the backend tests on the build PC first: `python3 server/test_server.py`.
Restarting keeps all data. Users stay signed in.

---

## 5. Trusting the certificate on each PC

Without this step, browsers show "Your connection is not private". Copy `roster-ca.crt` from the
server once:

```bash
ssh -t amey@172.30.3.82 'sudo cat /root/roster-ca/roster-ca.crt' > roster-ca.crt
```

Share **only `roster-ca.crt`**. Never copy `ca.key`: anyone with it could issue certificates for the site.

| PC / browser | How to trust it |
|--------------|-----------------|
| **Windows** (Chrome, Edge) | Double-click `roster-ca.crt` → **Install Certificate** → *Local Machine* → *Place all certificates in the following store* → **Trusted Root Certification Authorities** → Finish. Or, in an admin prompt: `certutil -addstore -f Root roster-ca.crt` |
| **Ubuntu** (system, curl) | `sudo cp roster-ca.crt /usr/local/share/ca-certificates/ && sudo update-ca-certificates` |
| **Ubuntu Chrome** | `certutil -d sql:$HOME/.pki/nssdb -A -t "C,," -n roster-ca -i roster-ca.crt` (from package `libnss3-tools`) |
| **Firefox** (any OS) | Settings → Privacy & Security → Certificates → **View Certificates** → Authorities → **Import** → tick *Trust this CA to identify websites* |
| **macOS** | Open in Keychain Access → System keychain → double-click it → Trust → **Always Trust** |

Restart the browser afterwards.

### Renewing the certificate

The site certificate lasts 820 days. To renew (the CA stays the same, so PCs need nothing new):

```bash
sudo bash ~/roster-server/make-cert.sh 172.30.3.82
sudo systemctl reload nginx
```

If the server's address changes, the CA is tied to the old one: move `/root/roster-ca` aside, run
`make-cert.sh` with the new address, and trust the new `roster-ca.crt` on every PC again.

---

## 6. Backups

All data is in one file. Make a consistent copy while the app is running:

```bash
sudo -u roster python3 -c "import sqlite3; s=sqlite3.connect('/var/lib/roster/roster.db'); d=sqlite3.connect('/tmp/roster-backup.db'); s.backup(d); d.close()"
sudo mv /tmp/roster-backup.db /root/roster-backup-$(date +%F).db
```

Copy the backup off the server. To restore:

```bash
sudo systemctl stop roster-backend
sudo install -o roster -g roster -m 600 /root/roster-backup-YYYY-MM-DD.db /var/lib/roster/roster.db
sudo rm -f /var/lib/roster/roster.db-wal /var/lib/roster/roster.db-shm
sudo systemctl start roster-backend
```

---

## 7. Account recovery from the server

If a user is locked out and no admin can reset them from the app (for example, **every admin** lost
their phone):

```bash
sudo -u roster env ROSTER_DB=/var/lib/roster/roster.db \
  python3 -I /opt/roster-backend/roster_server.py reset-user someone@yourcompany.com
```

It prints a new temporary password and clears that account's 2FA. The user signs in with it, links an
authenticator app again and chooses a new password. The reset is recorded in the audit log.

---

## 8. Running it on your own PC (development)

```bash
npm install
export ROSTER_DB=/tmp/roster-dev.db              # keep test data out of the project folder
python3 server/roster_server.py init "Test Admin=admin@teamroster.com"   # first time only
python3 server/roster_server.py serve &           # backend on 127.0.0.1:5001
npm run dev                                       # app on http://localhost:5173/
```

Vite passes `/roster-api/` to the backend automatically. Stop both with `kill %1` and Ctrl+C.

---

## 9. Reference

### Backend commands

| Command | What it does |
|---------|--------------|
| `roster_server.py serve` | Runs the backend (what systemd runs) |
| `roster_server.py init "Name=email" ...` | Creates the first admins on an empty database and prints temporary passwords |
| `roster_server.py reset-user EMAIL` | New temporary password and 2FA reset for one account |

### Environment variables

| Variable | Default | Meaning |
|----------|---------|---------|
| `ROSTER_DB` | `roster.db` (current folder) | Database file |
| `ROSTER_PORT` | `5001` | Backend port, on 127.0.0.1 only |
| `ROSTER_COOKIE_SECURE` | off | Set to `1` on HTTPS (the service file does) |

### Security settings built into the backend

| Setting | Value |
|---------|-------|
| Minimum password length | 10 characters |
| Signed-in session | 12 hours |
| Time allowed between password and 2FA code | 10 minutes |
| Wrong passwords before a 15-minute block | 5 for one email from one PC; 30 for one email overall; 50 from one PC |
| Wrong 2FA codes before a 15-minute block | 10 per account |
| Password hashing | scrypt |

---

## 10. Troubleshooting

| Symptom | Likely cause and fix |
|---------|----------------------|
| Browser says "Your connection is not private" | The PC doesn't trust `roster-ca.crt` yet (section 5), or you opened the site by a name instead of `https://172.30.3.82/` |
| A change doesn't show on the server | The new `dist/index.html` wasn't copied to `/var/www/roster/` (section 4.1). Check with `ls -l /var/www/roster/index.html`. Then press Ctrl+Shift+R |
| Page loads but sign-in says "Request failed" or nothing happens | Backend is down: `systemctl status roster-backend` and `journalctl -u roster-backend -n 50` |
| 502 Bad Gateway | Same as above: nginx can't reach the backend on port 5001 |
| "Too many failed attempts. Try again in 15 minutes." | The throttle in section 9. Wait 15 minutes, or have an admin reset the password |
| "Incorrect code" although the code looks right | The phone's clock is wrong. Turn on automatic date and time on the phone. Each code can be used only once, so wait for the next one |
| User lost their phone | An admin uses **Reset 2FA** on the user's card in User Management (see the user guide) |
| Every admin is locked out | `reset-user` on the server (section 7) |
| `nginx -t` fails about the certificate | Run `make-cert.sh` (section 3.4) before enabling the site |
