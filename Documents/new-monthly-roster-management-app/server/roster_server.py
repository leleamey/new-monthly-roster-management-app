#!/usr/bin/env python3
"""TeamRoster Pro backend. Python standard library only (3.8+), SQLite storage.

Every login needs a password and a TOTP code, both checked here. A session only
reaches stage "full" (the only stage that can read or change data) after 2FA.

  roster_server.py serve
  roster_server.py init "Name=email" ...   create first admins, print temp passwords
  roster_server.py reset-user EMAIL        recovery: new temp password, clears 2FA
"""
import base64, calendar, hashlib, hmac, json, os, re, secrets, sqlite3, struct, sys
import threading, time
from datetime import date, datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote

DB = os.environ.get("ROSTER_DB", "roster.db")
PORT = int(os.environ.get("ROSTER_PORT", "5001"))
SECURE_COOKIE = os.environ.get("ROSTER_COOKIE_SECURE") == "1"  # set once on HTTPS
PREFIX = "/roster-api/"  # also the cookie path, so other apps on this host never get it
COOKIE = "roster_session"
SESSION_TTL, PENDING_TTL = 12 * 3600, 600
WINDOW = 900  # throttle window, seconds
MIN_PASSWORD = 10
ISSUER = "TeamRoster Pro"
SHIFTS = [
    {"id": "s1", "name": "S1", "label": "Morning Shift", "startTime": "06:00", "endTime": "14:00", "color": "#10b981"},
    {"id": "s2", "name": "S2", "label": "Evening Shift", "startTime": "14:00", "endTime": "22:00", "color": "#f59e0b"},
    {"id": "s3", "name": "S3", "label": "Night Shift", "startTime": "22:00", "endTime": "06:00", "color": "#8b5cf6"},
]
SHIFT_IDS = [s["id"] for s in SHIFTS]
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE, role TEXT NOT NULL, status TEXT NOT NULL,
  pw TEXT NOT NULL, must_change INTEGER NOT NULL DEFAULT 1,
  totp TEXT, totp_last INTEGER NOT NULL DEFAULT 0, created REAL NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stage TEXT NOT NULL, new_totp TEXT, expires REAL NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY, key TEXT NOT NULL, ts REAL NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_key ON attempts(key, ts);
CREATE TABLE IF NOT EXISTS roster(id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shift_id TEXT NOT NULL, date TEXT NOT NULL, UNIQUE(user_id, date));
CREATE TABLE IF NOT EXISTS leaves(id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL,
  applied TEXT NOT NULL, reviewed TEXT, reviewer TEXT);
CREATE TABLE IF NOT EXISTS audit(n INTEGER PRIMARY KEY, id TEXT, action TEXT, user_id TEXT,
  target TEXT, details TEXT, ts TEXT);
"""
LOCK = threading.Lock()         # serialises transactions, so checks and writes are atomic
HASH_SLOTS = threading.Semaphore(4)  # caps memory used by scrypt


class Err(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code, self.msg = code, msg


class Tx:
    """One serialised transaction: commits on success, rolls back on any error."""
    def __enter__(self):
        LOCK.acquire()
        try:
            self.c = sqlite3.connect(DB, isolation_level=None, timeout=10)
            self.c.row_factory = sqlite3.Row
            self.c.execute("PRAGMA foreign_keys=ON")
            self.c.execute("BEGIN IMMEDIATE")
            return self.c
        except BaseException:
            LOCK.release()
            raise

    def __exit__(self, et, ev, tb):
        try:
            self.c.execute("ROLLBACK" if et else "COMMIT")
        finally:
            self.c.close()
            LOCK.release()


def new_id():
    return secrets.token_hex(8)


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


# ── passwords ────────────────────────────────────────────────────────────────
def scrypt(pw, salt):
    with HASH_SLOTS:
        return hashlib.scrypt(pw.encode("utf-8", "surrogatepass"), salt=salt, n=2**15, r=8, p=1,
                              maxmem=64 * 1024 * 1024, dklen=32)


def hash_pw(pw):
    salt = secrets.token_bytes(16)
    return salt.hex() + "$" + scrypt(pw, salt).hex()


def check_pw(pw, stored):
    salt, digest = stored.split("$")
    return hmac.compare_digest(scrypt(pw, bytes.fromhex(salt)).hex(), digest)


def temp_pw():
    alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "-".join("".join(secrets.choice(alphabet) for _ in range(5)) for _ in range(3))


# ── TOTP (RFC 6238: SHA1, 6 digits, 30s) ─────────────────────────────────────
def totp_at(secret, counter):
    mac = hmac.new(base64.b32decode(secret), struct.pack(">Q", counter), hashlib.sha1).digest()
    o = mac[-1] & 15
    return "%06d" % ((struct.unpack(">I", mac[o:o + 4])[0] & 0x7FFFFFFF) % 1000000)


def totp_match(secret, code, last):
    """Counter matched (±1 step), or None. Counters already used are refused (no replay)."""
    cur, hit = int(time.time() // 30), None
    for c in (cur - 1, cur, cur + 1):
        if hmac.compare_digest(totp_at(secret, c), code) and c > last:
            hit = c
    return hit


# ── validation ───────────────────────────────────────────────────────────────
def text(b, key, limit):
    v = b.get(key)
    if not isinstance(v, str) or not v.strip() or len(v) > limit:
        raise Err(400, "Invalid %s" % key)
    return v.strip()


def choice(b, key, allowed):
    if b.get(key) not in allowed:
        raise Err(400, "Invalid %s" % key)
    return b[key]


def day(v):
    if isinstance(v, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", v):
        try:
            date.fromisoformat(v)
            return v
        except ValueError:
            pass
    raise Err(400, "Invalid date")


def month(b):
    v = b.get("month")
    day(v + "-01" if isinstance(v, str) else None)
    return v


def code6(b):
    v = b.get("code")
    if not isinstance(v, str) or not re.fullmatch(r"[0-9]{6}", v):
        raise Err(400, "Enter the 6-digit code")
    return v


def email_of(b):
    v = text(b, "email", 200)
    if not re.fullmatch(r"[^@\s]+@[^@\s]+", v):
        raise Err(400, "Enter a valid email address")
    return v


def get_user(c, uid):
    u = c.execute("SELECT * FROM users WHERE id=?", (uid if isinstance(uid, str) else "",)).fetchone()
    if not u:
        raise Err(404, "User not found")
    return u


# ── throttling / audit / sessions ────────────────────────────────────────────
def throttle(c, limits):
    """Books an attempt under each key before it is judged, so parallel guesses all count."""
    now, ids = time.time(), []
    c.execute("DELETE FROM attempts WHERE ts<?", (now - WINDOW,))
    for key, limit in limits:
        if c.execute("SELECT count(*) FROM attempts WHERE key=?", (key,)).fetchone()[0] >= limit:
            raise Err(429, "Too many failed attempts. Try again in 15 minutes.")
    for key, _ in limits:
        ids.append(c.execute("INSERT INTO attempts(key,ts) VALUES(?,?)", (key, now)).lastrowid)
    return ids


def unbook(c, ids):
    c.executemany("DELETE FROM attempts WHERE id=?", [(i,) for i in ids])


def audit(c, action, uid, details, target=None):
    c.execute("INSERT INTO audit(id,action,user_id,target,details,ts) VALUES(?,?,?,?,?,?)",
              (new_id(), action, uid, target, details, now_iso()))
    c.execute("DELETE FROM audit WHERE n <= (SELECT max(n) FROM audit) - 5000")


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def new_session(c, uid, stage):
    c.execute("DELETE FROM sessions WHERE expires<?", (time.time(),))
    token = secrets.token_urlsafe(32)
    ttl = SESSION_TTL if stage == "full" else PENDING_TTL
    c.execute("INSERT INTO sessions(token,user_id,stage,expires) VALUES(?,?,?,?)",
              (digest(token), uid, stage, time.time() + ttl))
    return token


def session(c, token, *stages):
    s = c.execute("SELECT s.token AS tok, s.stage, s.new_totp, u.* FROM sessions s JOIN users u ON u.id=s.user_id"
                  " WHERE s.token=? AND s.expires>? AND u.status='active'",
                  (digest(token or ""), time.time())).fetchone()
    if not s:
        raise Err(401, "Please sign in")
    if stages and s["stage"] not in stages:
        raise Err(403, "Finish signing in first")
    return s


def advance(c, s, stage):
    """Moves a login forward on a fresh token, so an earlier token never gains rights."""
    c.execute("DELETE FROM sessions WHERE token=?", (s["tok"],))
    return new_session(c, s["id"], stage)


def pub_user(u, private):
    d = {k: u[k] for k in ("id", "name", "email", "role", "status")}
    if private:
        d["twoFactorEnabled"] = bool(u["totp"])
    return d


def state(c, s):
    admin = s["role"] == "admin"
    leaves = []
    for l in c.execute("SELECT * FROM leaves ORDER BY applied"):
        mine = admin or l["user_id"] == s["id"]
        if mine or l["status"] == "approved":  # colleagues see who is away, not why
            leaves.append({"id": l["id"], "userId": l["user_id"], "date": l["date"],
                           "reason": l["reason"] if mine else "", "status": l["status"],
                           "appliedAt": l["applied"], "reviewedAt": l["reviewed"], "reviewedBy": l["reviewer"]})
    return {
        "currentUser": pub_user(s, True),
        "users": [pub_user(u, admin) for u in c.execute("SELECT * FROM users ORDER BY created")],
        "shifts": SHIFTS,
        "roster": [{"id": r["id"], "userId": r["user_id"], "shiftId": r["shift_id"], "date": r["date"]}
                   for r in c.execute("SELECT * FROM roster ORDER BY date")],
        "leaves": leaves,
        "auditLogs": [{"id": a["id"], "action": a["action"], "userId": a["user_id"] or "", "targetId": a["target"],
                       "details": a["details"], "timestamp": a["ts"]}
                      for a in c.execute("SELECT * FROM audit ORDER BY n DESC LIMIT 200")] if admin else [],
    }


# ── auth endpoints: return (body, new cookie or None) ────────────────────────
DUMMY = hash_pw(secrets.token_hex(8))


def do_login(b, token, ip):
    email, pw = text(b, "email", 200).lower(), b.get("password")
    if not isinstance(pw, str) or not 0 < len(pw) <= 200:
        raise Err(400, "Enter your password")
    with Tx() as c:
        booked = throttle(c, [("pair:%s|%s" % (email, ip), 5), ("mail:" + email, 30), ("ip:" + ip, 50)])
        u = c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    # Unknown emails cost the same time as known ones
    ok = check_pw(pw, u["pw"] if u else DUMMY)
    if not (ok and u and u["status"] == "active"):
        with Tx() as c:
            audit(c, "LOGIN_FAILED", u["id"] if u else "", "Failed sign-in for %s from %s" % (email, ip))
        raise Err(401, "Invalid email or password.")
    with Tx() as c:
        unbook(c, booked)
        # The account may have changed while the hash was being computed
        cur = c.execute("SELECT * FROM users WHERE id=? AND pw=? AND status='active'", (u["id"], u["pw"])).fetchone()
        if not cur:
            raise Err(401, "Invalid email or password.")
        stage = "otp" if cur["totp"] else "setup"
        return {"stage": stage}, new_session(c, cur["id"], stage)


def do_setup(b, token, ip):
    with Tx() as c:
        s = session(c, token, "setup")
        secret = base64.b32encode(secrets.token_bytes(20)).decode()
        c.execute("UPDATE sessions SET new_totp=? WHERE token=?", (secret, s["tok"]))
        uri = "otpauth://totp/%s:%s?issuer=%s&secret=%s&algorithm=SHA1&digits=6&period=30" % (
            quote(ISSUER), quote(s["email"]), quote(ISSUER), secret)
        return {"secret": secret, "qrUri": uri}, None


def do_verify(b, token, ip):
    """Second factor, for both first-time enrolment and normal logins."""
    code = code6(b)
    with Tx() as c:
        s = session(c, token, "setup", "otp")
        if s["stage"] == "setup" and s["totp"]:
            raise Err(401, "2FA was already set up. Sign in again.")
        secret = s["new_totp"] if s["stage"] == "setup" else s["totp"]
        if not secret:
            raise Err(400, "Start 2FA setup first")
        booked = throttle(c, [("otp:" + s["id"], 10)])
        hit = totp_match(secret, code, s["totp_last"])
        if hit is not None:
            unbook(c, booked)
            c.execute("UPDATE users SET totp=?, totp_last=? WHERE id=?", (secret, hit, s["id"]))
            if s["stage"] == "setup":
                audit(c, "2FA_ENABLED", s["id"], "%s enabled two-factor authentication" % s["name"])
            if s["must_change"]:
                return {"stage": "change"}, advance(c, s, "change")
            audit(c, "USER_LOGIN", s["id"], "%s logged in (2FA)" % s["name"])
            return {"stage": "full"}, advance(c, s, "full")
        audit(c, "2FA_FAILED", s["id"], "Wrong 2FA code for %s from %s" % (s["email"], ip))
    raise Err(422, "Incorrect code. Wait for a new code in your authenticator app and try again.")


def do_password(b, token, ip):
    new = b.get("newPassword")
    if not isinstance(new, str) or not MIN_PASSWORD <= len(new) <= 200:
        raise Err(400, "Use at least %d characters" % MIN_PASSWORD)
    with Tx() as c:
        s = session(c, token, "change", "full")
        booked = throttle(c, [("chg:" + s["id"], 10)])
    if s["stage"] == "full" and not check_pw(str(b.get("currentPassword") or ""), s["pw"]):
        raise Err(422, "Current password is incorrect")
    if new.lower() == s["email"].lower() or check_pw(new, s["pw"]):
        raise Err(400, "Choose a password you have not been using here")
    hashed = hash_pw(new)
    with Tx() as c:
        s2 = session(c, token, "change", "full")
        if s2["pw"] != s["pw"]:
            raise Err(401, "Please sign in")
        unbook(c, booked)
        c.execute("UPDATE users SET pw=?, must_change=0 WHERE id=?", (hashed, s["id"]))
        c.execute("DELETE FROM sessions WHERE user_id=?", (s["id"],))  # signs out other devices
        audit(c, "PASSWORD_CHANGED", s["id"], "%s changed their password" % s["name"])
        return {"stage": "full"}, new_session(c, s["id"], "full")


def do_logout(b, token, ip):
    with Tx() as c:
        s = c.execute("SELECT u.id, u.name, s.stage FROM sessions s JOIN users u ON u.id=s.user_id WHERE token=?",
                      (digest(token or ""),)).fetchone()
        if s and s["stage"] == "full":
            audit(c, "USER_LOGOUT", s["id"], "%s logged out" % s["name"])
        c.execute("DELETE FROM sessions WHERE token=?", (digest(token or ""),))
    return {"stage": "login"}, ""


# ── data actions: (db, signed-in user, body) -> extra response fields ────────
def on_leave(c, uid, d):
    return c.execute("SELECT 1 FROM leaves WHERE user_id=? AND date=? AND status='approved'", (uid, d)).fetchone()


def put_shift(c, uid, sid, d):
    c.execute("INSERT INTO roster(id,user_id,shift_id,date) VALUES(?,?,?,?)"
              " ON CONFLICT(user_id,date) DO UPDATE SET shift_id=excluded.shift_id", (new_id(), uid, sid, d))


def a_assign(c, me, b):
    u, sid, d = get_user(c, b.get("userId")), choice(b, "shiftId", SHIFT_IDS), day(b.get("date"))
    if on_leave(c, u["id"], d):
        raise Err(409, "Cannot assign shift: User has approved leave on this date")
    put_shift(c, u["id"], sid, d)
    audit(c, "SHIFT_ASSIGNED", me["id"], "Assigned %s to %s on %s" % (sid.upper(), u["name"], d), u["id"])


def roster_row(c, b):
    r = c.execute("SELECT r.*, u.name FROM roster r JOIN users u ON u.id=r.user_id WHERE r.id=?",
                  (text(b, "id", 64),)).fetchone()
    if not r:
        raise Err(404, "That shift no longer exists")
    return r


def a_remove(c, me, b):
    r = roster_row(c, b)
    c.execute("DELETE FROM roster WHERE id=?", (r["id"],))
    audit(c, "SHIFT_REMOVED", me["id"], "Removed %s from %s on %s" % (r["shift_id"].upper(), r["name"], r["date"]))


def a_move(c, me, b):
    r, sid, d = roster_row(c, b), choice(b, "shiftId", SHIFT_IDS), day(b.get("date"))
    if on_leave(c, r["user_id"], d):
        raise Err(409, "Cannot move shift: User has approved leave on this date")
    if c.execute("SELECT 1 FROM roster WHERE user_id=? AND date=? AND id<>?", (r["user_id"], d, r["id"])).fetchone():
        raise Err(409, "%s already has a shift on %s" % (r["name"], d))
    c.execute("UPDATE roster SET shift_id=?, date=? WHERE id=?", (sid, d, r["id"]))
    audit(c, "SHIFT_MOVED", me["id"], "Moved %s's shift to %s" % (r["name"], d), r["id"])


def generate(c, me, b, rotate_past_leave):
    m = month(b)
    users = c.execute("SELECT id FROM users WHERE status='active' AND role='user' ORDER BY created").fetchall()
    c.execute("DELETE FROM roster WHERE substr(date,1,7)=?", (m,))
    turn = {u["id"]: i for i, u in enumerate(users)}
    for n in range(1, calendar.monthrange(int(m[:4]), int(m[5:]))[1] + 1):
        d = "%s-%02d" % (m, n)
        for u in users:
            away = on_leave(c, u["id"], d)
            if not away:
                put_shift(c, u["id"], SHIFT_IDS[turn[u["id"]] % 3], d)
            if not away or rotate_past_leave:
                turn[u["id"]] += 1
    return m


def a_bulk(c, me, b):
    audit(c, "BULK_ROSTER_CREATED", me["id"], "Bulk roster created for " + generate(c, me, b, True))


def a_auto(c, me, b):
    audit(c, "AUTO_ROSTER_GENERATED", me["id"], "Auto-generated roster for " + generate(c, me, b, False))


def a_clear(c, me, b):
    m = month(b)
    c.execute("DELETE FROM roster WHERE substr(date,1,7)=?", (m,))
    audit(c, "ROSTER_CLEARED", me["id"], "Roster cleared for " + m)


def a_copy(c, me, b):
    src, targets = day(b.get("source")), b.get("targets")
    if not isinstance(targets, list) or not 0 < len(targets) <= 31:
        raise Err(400, "Choose 1 to 31 days")
    targets = [t for t in map(day, targets) if t != src]
    rows = c.execute("SELECT user_id, shift_id FROM roster WHERE date=?", (src,)).fetchall()
    if not rows:
        raise Err(409, "No shifts on source day to copy")
    for d in targets:
        c.execute("DELETE FROM roster WHERE date=?", (d,))
        for r in rows:
            if not on_leave(c, r["user_id"], d):
                put_shift(c, r["user_id"], r["shift_id"], d)
    audit(c, "ROSTER_COPIED", me["id"], "Copied shifts from %s to %d day(s)" % (src, len(targets)))


def a_leave(c, me, b):  # always for yourself: any userId sent by the browser is ignored
    d, reason = day(b.get("date")), text(b, "reason", 1000)
    if c.execute("SELECT 1 FROM leaves WHERE user_id=? AND date=? AND status<>'rejected'", (me["id"], d)).fetchone():
        raise Err(409, "You already have a leave request for this date")
    c.execute("INSERT INTO leaves(id,user_id,date,reason,status,applied) VALUES(?,?,?,?,'pending',?)",
              (new_id(), me["id"], d, reason, now_iso()))
    audit(c, "LEAVE_APPLIED", me["id"], "%s applied for leave on %s" % (me["name"], d))


def a_review(c, me, b):
    status = choice(b, "status", ["approved", "rejected"])
    l = c.execute("SELECT l.*, u.name FROM leaves l JOIN users u ON u.id=l.user_id WHERE l.id=?",
                  (text(b, "id", 64),)).fetchone()
    if not l:
        raise Err(404, "Leave request not found")
    if l["status"] != "pending":
        raise Err(409, "This request was already reviewed")
    c.execute("UPDATE leaves SET status=?, reviewed=?, reviewer=? WHERE id=?", (status, now_iso(), me["id"], l["id"]))
    if status == "approved":
        c.execute("DELETE FROM roster WHERE user_id=? AND date=?", (l["user_id"], l["date"]))
    audit(c, "LEAVE_REVIEWED", me["id"], "Leave %s for %s on %s" % (status, l["name"], l["date"]), l["id"])


def a_user_add(c, me, b):
    name, email = text(b, "name", 100), email_of(b)
    role, status = choice(b, "role", ["admin", "user"]), choice(b, "status", ["active", "inactive"])
    uid, pw = new_id(), temp_pw()
    try:
        c.execute("INSERT INTO users(id,name,email,role,status,pw,created) VALUES(?,?,?,?,?,?,?)",
                  (uid, name, email, role, status, hash_pw(pw), time.time()))
    except sqlite3.IntegrityError:
        raise Err(409, "A user with this email already exists")
    audit(c, "USER_CREATED", me["id"], "Created user: " + name, uid)
    return {"tempPassword": pw}


def a_user_update(c, me, b):
    u = get_user(c, b.get("id"))
    name, email = text(b, "name", 100), email_of(b)
    role, status = choice(b, "role", ["admin", "user"]), choice(b, "status", ["active", "inactive"])
    if u["id"] == me["id"] and (role != "admin" or status != "active"):
        raise Err(409, "You cannot remove your own admin access")  # so an admin always remains
    try:
        c.execute("UPDATE users SET name=?, email=?, role=?, status=? WHERE id=?", (name, email, role, status, u["id"]))
    except sqlite3.IntegrityError:
        raise Err(409, "A user with this email already exists")
    if status != "active":
        c.execute("DELETE FROM sessions WHERE user_id=?", (u["id"],))
    audit(c, "USER_UPDATED", me["id"], "Updated user: %s (%s, %s)" % (name, role, status), u["id"])


def other(c, me, b, verb):
    u = get_user(c, b.get("id"))
    if u["id"] == me["id"]:
        raise Err(409, "You cannot %s your own account" % verb)
    return u


def a_user_delete(c, me, b):
    u = other(c, me, b, "delete")
    c.execute("DELETE FROM users WHERE id=?", (u["id"],))  # roster, leaves, sessions cascade
    audit(c, "USER_DELETED", me["id"], "Deleted user: " + u["name"], u["id"])


def reset(c, uid, password, twofa):
    pw = None
    if password:
        pw = temp_pw()
        c.execute("UPDATE users SET pw=?, must_change=1 WHERE id=?", (hash_pw(pw), uid))
    if twofa:
        c.execute("UPDATE users SET totp=NULL, totp_last=0 WHERE id=?", (uid,))
    c.execute("DELETE FROM sessions WHERE user_id=?", (uid,))
    return pw


def a_reset_password(c, me, b):
    u = other(c, me, b, "reset")
    audit(c, "PASSWORD_RESET", me["id"], "Reset password for " + u["name"], u["id"])
    return {"tempPassword": reset(c, u["id"], True, False)}


def a_reset_2fa(c, me, b):
    # New password too: otherwise whoever knows the old one could enrol their own phone
    u = other(c, me, b, "reset")
    audit(c, "2FA_RESET", me["id"], "Reset 2FA and password for " + u["name"], u["id"])
    return {"tempPassword": reset(c, u["id"], True, True)}


AUTH = {"login": do_login, "2fa/setup": do_setup, "2fa/verify": do_verify,
        "password": do_password, "logout": do_logout}
USER_ACTIONS = {"leave/apply": a_leave}
ADMIN_ACTIONS = {
    "roster/assign": a_assign, "roster/remove": a_remove, "roster/move": a_move, "roster/bulk": a_bulk,
    "roster/auto": a_auto, "roster/clear": a_clear, "roster/copy": a_copy, "leave/review": a_review,
    "user/add": a_user_add, "user/update": a_user_update, "user/delete": a_user_delete,
    "user/reset-password": a_reset_password, "user/reset-2fa": a_reset_2fa,
}


class Handler(BaseHTTPRequestHandler):
    server_version, sys_version = "roster", ""
    timeout = 20

    def token(self):
        for part in self.headers.get("Cookie", "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == COOKIE:
                return v
        return ""

    def reply(self, code, body, cookie=None):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        if cookie is not None:
            self.send_header("Set-Cookie", "%s=%s; Path=%s; HttpOnly; SameSite=Strict%s%s" % (
                COOKIE, cookie, PREFIX, "; Secure" if SECURE_COOKIE else "", "" if cookie else "; Max-Age=0"))
        self.end_headers()
        self.wfile.write(data)

    def run(self, fn):
        try:
            out = fn()
        except Err as e:
            return self.reply(e.code, {"error": e.msg})
        except (BrokenPipeError, ConnectionError, TimeoutError):
            raise
        except Exception as e:
            print("ERROR %s: %r" % (self.path, e), file=sys.stderr, flush=True)
            return self.reply(500, {"error": "Server error"})
        self.reply(200, *out)

    def do_GET(self):
        self.run(self.get)

    def get(self):
        if self.path == PREFIX + "health":
            return ({"ok": True},)
        if self.path != PREFIX + "state":
            raise Err(404, "Not found")
        with Tx() as c:
            s = session(c, self.token())
            # Before 2FA the browser learns which step is next, and nothing else
            return ({"stage": s["stage"], "state": state(c, s) if s["stage"] == "full" else None},)

    def do_POST(self):
        self.run(self.post)

    def post(self):
        # A JSON content type cannot be sent cross-origin without a preflight, which is never
        # granted. This matters because SameSite treats other ports on this host as same-site.
        if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
            raise Err(415, "JSON only")
        try:
            size = int(self.headers.get("Content-Length", ""))
        except ValueError:
            raise Err(411, "Length required")
        if not 0 <= size <= 65536:
            raise Err(413, "Too large")
        try:
            b = json.loads(self.rfile.read(size) or b"{}")
        except ValueError:
            raise Err(400, "Bad JSON")
        if not isinstance(b, dict) or not self.path.startswith(PREFIX):
            raise Err(400, "Bad request")
        name = self.path[len(PREFIX):]
        if name in AUTH:
            return AUTH[name](b, self.token(), self.headers.get("X-Real-IP") or self.client_address[0])
        fn = USER_ACTIONS.get(name) or ADMIN_ACTIONS.get(name)
        if not fn:
            raise Err(404, "Not found")
        with Tx() as c:
            me = session(c, self.token(), "full")
            if name in ADMIN_ACTIONS and me["role"] != "admin":
                raise Err(403, "Administrators only")
            extra = fn(c, me, b) or {}
            return (dict(extra, stage="full", state=state(c, session(c, self.token(), "full"))),)

    def log_message(self, fmt, *args):
        pass  # nginx keeps the access log


def main(argv):
    os.umask(0o077)
    c = sqlite3.connect(DB)
    c.execute("PRAGMA journal_mode=WAL")
    c.executescript(SCHEMA)
    c.close()
    cmd = argv[0] if argv else "serve"
    if cmd == "serve":
        ThreadingHTTPServer.daemon_threads = True
        print("Listening on 127.0.0.1:%d" % PORT, flush=True)
        ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
    elif cmd == "init":
        with Tx() as c:
            if c.execute("SELECT 1 FROM users").fetchone():
                sys.exit("Users already exist; nothing changed.")
            for arg in argv[1:]:
                name, email = arg.split("=")
                pw = temp_pw()
                c.execute("INSERT INTO users(id,name,email,role,status,pw,created) VALUES(?,?,?,'admin','active',?,?)",
                          (new_id(), name, email, hash_pw(pw), time.time()))
                print("%s  %s" % (email, pw))
    elif cmd == "reset-user" and len(argv) == 2:
        with Tx() as c:
            u = c.execute("SELECT * FROM users WHERE email=?", (argv[1],)).fetchone()
            if not u:
                sys.exit("No such user")
            audit(c, "2FA_RESET", "", "Reset from the server console: " + u["name"], u["id"])
            print("%s  %s" % (u["email"], reset(c, u["id"], True, True)))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
