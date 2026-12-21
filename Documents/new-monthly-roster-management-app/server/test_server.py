"""python3 server/test_server.py   (uses a temporary database and its own port)"""
import http.client, json, os, socket, sqlite3, subprocess, sys, tempfile, threading, time, unittest
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = tempfile.TemporaryDirectory()
os.environ["ROSTER_DB"] = os.path.join(TMP.name, "t.db")
with socket.socket() as s:
    s.bind(("127.0.0.1", 0)); os.environ["ROSTER_PORT"] = str(s.getsockname()[1])
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import roster_server as rs
PW = "correct horse battery"


class Client:
    def __init__(self): self.cookie = ""; self.raw = ""
    def call(self, path, body=None, headers=None, ip="10.0.0.1"):
        h = {"Cookie": "roster_session=" + self.cookie, "X-Real-IP": ip, "Content-Type": "application/json"}
        h.update(headers or {})
        c = http.client.HTTPConnection("127.0.0.1", rs.PORT, timeout=20)
        c.request("GET" if body is None else "POST", "/roster-api/" + path, None if body is None else json.dumps(body), h)
        r = c.getresponse(); d = json.loads(r.read()); sc = r.getheader("Set-Cookie")
        if sc is not None: self.raw = sc; self.cookie = sc.split(";")[0].split("=", 1)[1]
        c.close(); return r.status, d


def sql(q, *a):
    c = sqlite3.connect(rs.DB, timeout=10); r = c.execute(q, a).fetchall(); c.commit(); c.close(); return r
def code(secret, step=0): return rs.totp_at(secret, int(time.time() // 30) + step)
def wrong(secret):
    good = {code(secret, i) for i in range(-2, 4)}
    return next(x for x in ("%06d" % i for i in range(99)) if x not in good)


class T(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        run = lambda *a: subprocess.run([sys.executable, HERE + "/roster_server.py"] + list(a), stdout=subprocess.PIPE, check=True).stdout.decode()
        cls.temp = run("init", "Boss=boss@x.com").split()[1]
        cls.p = subprocess.Popen([sys.executable, HERE + "/roster_server.py", "serve"], stdout=subprocess.DEVNULL)
        for _ in range(100):
            try: Client().call("health"); break
            except OSError: time.sleep(.05)
        cls.admin = Client(); cls.secret = cls.join(cls.admin, "boss@x.com", cls.temp)
    @classmethod
    def tearDownClass(cls): cls.p.terminate(); cls.p.wait()
    def setUp(self): sql("DELETE FROM attempts")
    @staticmethod
    def join(cl, email, temp):
        assert cl.call("login", {"email": email, "password": temp})[1] == {"stage": "setup"}
        s = cl.call("2fa/setup", {})[1]["secret"]
        assert cl.call("2fa/verify", {"code": code(s)})[1] == {"stage": "change"}
        assert cl.call("password", {"newPassword": PW})[1] == {"stage": "full"}
        return s
    def add(self, email, role="user"):
        st, d = self.admin.call("user/add", {"name": email, "email": email, "role": role, "status": "active"})
        self.assertEqual(st, 200, d)
        return next(u["id"] for u in d["state"]["users"] if u["email"] == email), d["tempPassword"]

    def test_totp_rfc_vectors(self):
        s = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
        for t, want in [(59, "287082"), (1111111109, "081804"), (20000000000, "353130")]:
            self.assertEqual(rs.totp_at(s, t // 30), want)
    def test_no_data_before_2fa(self):
        uid, temp = self.add("stages@x.com"); c = Client()
        def locked(stage):
            self.assertEqual(c.call("state"), (200, {"stage": stage, "state": None}))
            for a in list(rs.ADMIN_ACTIONS) + list(rs.USER_ACTIONS): self.assertEqual(c.call(a, {})[0], 403, a)
        self.assertEqual(c.call("state")[0], 401)
        for a in list(rs.ADMIN_ACTIONS) + ["leave/apply", "password", "2fa/setup"]: self.assertEqual(c.call(a, {"newPassword": PW})[0], 401)
        c.call("login", {"email": "stages@x.com", "password": temp}); locked("setup")
        self.assertEqual(c.call("password", {"newPassword": PW})[0], 403)
        self.assertEqual(c.call("2fa/verify", {"code": "000000"})[0], 400)
        s = c.call("2fa/setup", {})[1]["secret"]
        self.assertEqual(c.call("2fa/verify", {"code": wrong(s)})[0], 422); locked("setup")
        old = c.cookie; self.assertEqual(c.call("2fa/verify", {"code": code(s)})[1]["stage"], "change"); locked("change")
        stale = Client(); stale.cookie = old; self.assertEqual(stale.call("state")[0], 401)
        self.assertEqual(c.call("password", {"newPassword": "short"})[0], 400)
        self.assertEqual(c.call("password", {"newPassword": temp})[0], 400)
        self.assertEqual(c.call("password", {"newPassword": PW})[1]["stage"], "full")
        self.assertEqual(c.call("state")[1]["stage"], "full")
        # The original bug: a new browser cannot enrol another phone over the existing one
        n = Client(); self.assertEqual(n.call("login", {"email": "stages@x.com", "password": PW})[1], {"stage": "otp"})
        self.assertEqual(n.call("2fa/setup", {})[0], 403)
        self.assertEqual(n.call("2fa/verify", {"code": code(s)})[0], 422)  # replay refused
        self.assertEqual(n.call("2fa/verify", {"code": code(s, 1)})[1]["stage"], "full")
    def test_two_pending_enrolments(self):
        _, temp = self.add("race@x.com"); a, b = Client(), Client()
        for c in (a, b): c.call("login", {"email": "race@x.com", "password": temp})
        sa, sb = [c.call("2fa/setup", {})[1]["secret"] for c in (a, b)]
        self.assertEqual(a.call("2fa/verify", {"code": code(sa)})[0], 200)
        self.assertEqual(b.call("2fa/verify", {"code": code(sb)})[0], 401)
        self.assertEqual(b.call("2fa/setup", {})[0] in (200, 401), True)
        self.assertEqual(b.call("2fa/verify", {"code": code(sb)})[0], 401)
        self.assertEqual(sql("SELECT totp FROM users WHERE email='race@x.com'")[0][0], sa)
    def test_wrong_passwords_and_throttle(self):
        for pw in ("pass123", "1234", " " + PW, PW.upper()):
            self.assertEqual(Client().call("login", {"email": "boss@x.com", "password": pw})[0], 401)
        self.assertEqual(Client().call("login", {"email": "nobody@x.com", "password": PW}), Client().call("login", {"email": "boss@x.com", "password": "nope"}))
        sql("DELETE FROM attempts")
        with ThreadPoolExecutor(20) as ex:
            got = list(ex.map(lambda i: Client().call("login", {"email": "boss@x.com", "password": "bad%d" % i})[0], range(20)))
        self.assertEqual((got.count(401), got.count(429)), (5, 15))
        self.assertEqual(Client().call("login", {"email": "boss@x.com", "password": PW})[0], 429)
        self.assertEqual(Client().call("login", {"email": "boss@x.com", "password": PW}, ip="10.0.0.2")[0], 200)
    def test_otp_throttle(self):
        _, temp = self.add("otp@x.com"); s = self.join(Client(), "otp@x.com", temp); w = wrong(s); got = []
        for _ in range(12):
            c = Client(); c.call("login", {"email": "otp@x.com", "password": PW}); got.append(c.call("2fa/verify", {"code": w})[0])
        self.assertEqual(got, [422] * 10 + [429] * 2)
        self.assertEqual(c.call("2fa/verify", {"code": code(s, 1)})[0], 429)
    def test_user_permissions_and_privacy(self):
        uid, temp = self.add("plain@x.com"); c = Client(); self.join(c, "plain@x.com", temp)
        for a in rs.ADMIN_ACTIONS: self.assertEqual(c.call(a, {"id": uid, "role": "admin"})[0], 403, a)
        boss = self.admin.call("state")[1]["state"]["currentUser"]["id"]
        self.admin.call("leave/apply", {"date": "2027-03-01", "reason": "SECRETREASON"})
        self.assertEqual(c.call("leave/apply", {"date": "2027-03-02", "reason": "mine", "userId": boss})[0], 200)
        self.assertEqual(c.call("leave/apply", {"date": "2027-03-02", "reason": "again"})[0], 409)
        st = c.call("state")[1]["state"]
        self.assertEqual([(l["userId"], l["reason"]) for l in st["leaves"] if l["status"] != "approved"], [(uid, "mine")])
        self.assertEqual({l["reason"] for l in st["leaves"] if l["userId"] != uid} - {""}, set())
        self.assertEqual(st["auditLogs"], [])
        blob = json.dumps(self.admin.call("state")[1])
        for secret in (self.secret, "SECRETREASON", *[r[0] for r in sql("SELECT pw FROM users")]):
            self.assertNotIn(secret, json.dumps(st))
            if secret != "SECRETREASON": self.assertNotIn(secret, blob)
    def test_resets_and_deactivation_sign_out(self):
        uid, temp = self.add("reset@x.com"); c = Client(); self.join(c, "reset@x.com", temp)
        new = self.admin.call("user/reset-password", {"id": uid})[1]["tempPassword"]
        self.assertEqual(c.call("state")[0], 401)
        self.assertEqual(c.call("login", {"email": "reset@x.com", "password": PW})[0], 401)
        self.assertEqual(c.call("login", {"email": "reset@x.com", "password": new})[1]["stage"], "otp")
        new = self.admin.call("user/reset-2fa", {"id": uid})[1]["tempPassword"]
        self.join(c, "reset@x.com", new)
        self.admin.call("user/update", {"id": uid, "name": "R", "email": "reset@x.com", "role": "user", "status": "inactive"})
        self.assertEqual(c.call("state")[0], 401)
        self.assertEqual(c.call("login", {"email": "reset@x.com", "password": PW})[0], 401)
        self.assertEqual(self.admin.call("user/delete", {"id": uid})[0], 200)
    def test_admin_cannot_lock_self_out(self):
        me = self.admin.call("state")[1]["state"]["currentUser"]
        for a in ("user/delete", "user/reset-2fa", "user/reset-password"): self.assertEqual(self.admin.call(a, me)[0], 409)
        self.assertEqual(self.admin.call("user/update", dict(me, role="user"))[0], 409)
        self.assertEqual(self.admin.call("user/add", dict(me, email="BOSS@x.com"))[0], 409)
    def test_request_checks_and_cookie(self):
        self.assertEqual(self.admin.call("roster/clear", {"month": "2027-01"}, {"Content-Type": "text/plain"})[0], 415)
        for bad in ("2027-13", "2027-1", 5, None): self.assertEqual(self.admin.call("roster/clear", {"month": bad})[0], 400)
        self.assertEqual(self.admin.call("nope", {})[0], 404)
        for a in list(rs.ADMIN_ACTIONS) + list(rs.USER_ACTIONS) + ["login", "2fa/verify"]:
            for body in ({}, {"id": {}, "userId": [], "date": 1, "email": 3, "code": 1}, []): self.assertLess(self.admin.call(a, body)[0], 500, a)
        self.assertIn("HttpOnly", self.admin.raw); self.assertIn("SameSite=Strict", self.admin.raw); self.assertIn("Path=/roster-api/", self.admin.raw)
    def test_session_expiry_and_logout(self):
        uid, temp = self.add("exp@x.com"); c = Client(); self.join(c, "exp@x.com", temp)
        d = Client(); d.cookie = c.cookie; c.call("logout", {}); self.assertEqual(d.call("state")[0], 401)
        c.call("login", {"email": "exp@x.com", "password": PW}); sql("UPDATE sessions SET expires=1 WHERE user_id=?", uid)
        self.assertEqual(c.call("state")[0], 401)
    def test_roster_rules(self):
        A = lambda p, **b: self.admin.call(p, b)
        ids = [self.add("r%d@x.com" % i)[0] for i in range(2)]
        st = A("roster/assign", userId=ids[0], shiftId="s1", date="2027-05-01")[1]["state"]
        st = A("roster/assign", userId=ids[0], shiftId="s2", date="2027-05-01")[1]["state"]
        mine = lambda st, d: [r for r in st["roster"] if r["userId"] == ids[0] and r["date"] == d]
        self.assertEqual([r["shiftId"] for r in mine(st, "2027-05-01")], ["s2"])
        st = A("roster/copy", source="2027-05-01", targets=["2027-05-02", "2027-05-01"])[1]["state"]
        self.assertTrue(mine(st, "2027-05-01") and mine(st, "2027-05-02"))
        rid = mine(st, "2027-05-01")[0]["id"]
        self.assertEqual(A("roster/move", id=rid, shiftId="s2", date="2027-05-02")[0], 409)
        self.assertEqual(A("roster/move", id=rid, shiftId="s2", date="2027-05-03")[0], 200)
        sql("INSERT INTO leaves VALUES('L1',?,'2027-05-03','x','pending','t',NULL,NULL)", ids[0])
        st = A("leave/review", id="L1", status="approved")[1]["state"]; self.assertEqual(mine(st, "2027-05-03"), [])
        self.assertEqual(A("roster/assign", userId=ids[0], shiftId="s1", date="2027-05-03")[0], 409)
        for p in ("roster/bulk", "roster/auto"):
            st = A(p, month="2027-05")[1]["state"]
            self.assertEqual(len([r for r in st["roster"] if r["userId"] == ids[0]]), 30, p)
        st = A("roster/clear", month="2027-05")[1]["state"]; self.assertEqual([r for r in st["roster"] if r["date"][:7] == "2027-05"], [])

if __name__ == "__main__":
    unittest.main()
