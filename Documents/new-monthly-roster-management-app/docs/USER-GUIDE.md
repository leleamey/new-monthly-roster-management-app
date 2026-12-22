# TeamRoster Pro: user guide and workflows

TeamRoster Pro plans the team's monthly shifts and handles leave requests. Admins build the roster
and approve leave. Team members see their shifts and apply for leave.

**Open the app:** `https://172.30.3.82/`

If the browser says the connection is not private, your PC doesn't trust the roster certificate yet.
Ask your admin, or see section 5 of the [Installation guide](INSTALLATION.md).

---

## 1. Roles

| Role | Can do |
|------|--------|
| **Admin** | Everything a user can, plus: build and change the roster, approve or reject leave, add and edit users, reset passwords and 2FA, view audit logs |
| **User** | See the roster and today's coverage, apply for leave and track it, change their own password |

## 2. Shifts

| Shift | Name | Time | Colour |
|-------|------|------|--------|
| **S1** | Morning | 06:00 – 14:00 | Green |
| **S2** | Evening | 14:00 – 22:00 | Amber |
| **S3** | Night | 22:00 – 06:00 (next day) | Violet |

A shift with only **1 or 2 people** is marked **Low Strength** in red on the Dashboard, calendar and Team View.

---

## 3. Signing in

### 3.1 First sign-in (new account)

Your admin gives you your email and a **temporary password**. Have your phone ready with an
authenticator app: Google Authenticator, Microsoft Authenticator or Authy.

```
Email + temporary password ──▶ Scan QR code ──▶ Enter 6-digit code ──▶ Choose your own password ──▶ Dashboard
```

1. Open the app, enter your email and the temporary password, and click **Sign In**.
2. **Two-factor authentication required** appears. In your authenticator app, add an account and
   scan the QR code. If you can't scan, type the key shown under the code.
3. Enter the 6-digit code the app shows and confirm.
4. **Choose your own password**: at least 10 characters, different from the temporary one and from your email.
5. You're in. Every later sign-in uses your new password and a fresh code.

You can't skip 2FA: every account must have it.

### 3.2 Everyday sign-in

1. Enter your email and password → **Sign In**.
2. Enter the current 6-digit code from your authenticator app → **Verify Code**.

You stay signed in for 12 hours. Use **Sign Out** at the bottom of the sidebar on shared PCs.

### 3.3 Sign-in problems

| Message or problem | What to do |
|--------------------|------------|
| "Invalid email or password." | Check both. After 5 wrong tries the account is blocked from that PC for 15 minutes |
| "Too many failed attempts. Try again in 15 minutes." | Wait 15 minutes, or ask an admin to reset your password |
| "Incorrect code" | Wait for the next code and try again. If it keeps failing, set your phone's date and time to automatic |
| You took more than 10 minutes to enter the code | Go **Back to login** and start again |
| Lost or new phone | Ask an admin to **Reset 2FA** (section 6.3). You'll get a new temporary password and set up 2FA again |
| Forgot password | Ask an admin to **Reset password** |

### 3.4 Changing your password

**Settings** → **Change password**: enter your current password and the new one (at least 10
characters). Changing it signs you out on every other device.

---

## 4. Finding your way around

| Sidebar item | Who | What it shows |
|--------------|-----|---------------|
| **Dashboard** | All | Today's coverage for each shift, team totals, leave status, Low Strength alerts |
| **Roster Calendar** | All | The month's shifts, day by day. Admins edit here |
| **Team View** | All | Everyone's shifts, with search and a shift filter |
| **Leave Management** | All | Your leave requests (users) or everyone's requests (admins) |
| **User Management** | Admin | Add, edit, deactivate and delete accounts; reset passwords and 2FA |
| **Audit Logs** | Admin | Every sign-in and change, with search and filters |
| **Settings** | All | Dark mode, password, shift details, WhatsApp and email sharing |

The top bar has the month arrows **← →**, export and share buttons, and the notification bell.

---

## 5. Team member workflows

### 5.1 Check your shifts

- **Dashboard → Today's Shift Coverage** shows who is on each shift today.
- **Roster Calendar** shows the whole month. Use **← →** in the top bar to change month.
- **Team View** lets you search for a name to see that person's shifts.

### 5.2 Apply for leave

```
Apply for Leave ──▶ Pending ──▶ Approved (your shift that day is removed)
                            └─▶ Rejected (you may apply again for that date)
```

1. **Leave Management** → **Apply for Leave**.
2. Pick the date and write a short reason → **Submit**.
3. The request shows **Pending** until an admin reviews it. The bell notifies you of changes.

You can have only one open or approved request per date. If it's rejected, you can apply again.

---

## 6. Admin workflows

### 6.1 Monthly cycle

```
1. Users ready ──▶ 2. Generate roster ──▶ 3. Adjust by hand ──▶ 4. Share ──▶ 5. Handle leave during the month
```

1. **Check users** (User Management): everyone who should work has role **User** and status **Active**.
2. **Generate the month** (Roster Calendar, choose the month with **← →**):

   | Button | What it does |
   |--------|--------------|
   | **Auto Generate** | Rotates each user S1 → S2 → S3, one shift per day. On an approved leave day the user is skipped and their rotation **pauses** |
   | **Bulk Assign** | Same rotation, but it **keeps counting** through leave days, so everyone stays on the same fixed pattern |
   | **Clear Month** | Removes every shift in the month |

   > ⚠️ **All three act immediately with no confirmation, and Auto Generate and Bulk Assign replace
   > every shift already in that month**, including manual changes. Only **active users with the
   > User role** get shifts: admins are not rostered.

3. **Adjust by hand**:
   - **Click a day** to see its assignments. Choose a user and shift to add one, or **×** to remove one.
   - **Drag a name** onto another day to move that shift.
   - **Copy a day**: open a day, tick the target days, then **Copy Shifts to N Days**. This replaces
     the shifts on those days. People on approved leave are skipped.
   - A user can't be given a shift on a day they have approved leave, and has at most one shift a day.
4. **Share**:
   - **Export → Excel** or **PDF** downloads the month's roster.
   - **WhatsApp** shares a summary of the first 7 rostered days. **Email** opens your mail app with the roster.
5. **Handle leave** (next section) as requests come in.

### 6.2 Review leave requests

1. **Leave Management**. Pending requests show a **Review** badge. Filter by member or status if needed.
2. Click **Approve** or **Reject**.
3. Approving removes that person's shift on that date. Check the day for **Low Strength** afterwards and
   add cover if needed.

A request can be reviewed only once.

### 6.3 Manage users

**Add a user**
1. **User Management** → **Add User**.
2. Enter name and email, choose **Role** (User or Admin) and **Status** (Active) → **Create User**.
3. A **temporary password** appears **once**. Copy it, give it to the person privately, then click **I've copied it**.
4. They follow the first sign-in steps (section 3.1).

**Edit, deactivate or delete**
- **Edit** changes name, email, role or status. **Inactive** users can't sign in but keep their history.
- **Delete** removes the account **with all its shifts and leave requests**. Prefer Inactive if you may need the history.
- You can't deactivate, demote or delete **your own** account, so there is always at least one admin.

**Reset password**: for a forgotten password. Gives a new temporary password and signs the user out
everywhere. Their 2FA stays as it was.

**Reset 2FA**: for a lost or new phone. Clears their 2FA **and** gives a new temporary password,
so nobody who only knows the old password can link their own phone.

Both resets ask you to confirm and are written to the audit log.

> If **every** admin is locked out, the server administrator can run `reset-user` (Installation guide, section 7).

### 6.4 Audit logs

**Audit Logs** records every sign-in (and failed attempt), wrong 2FA code, password change, shift
change, roster generation, leave decision and user change, with who did it and when. Search by text or
filter by type: Auth, Roster, Leaves, Users.

---

## 7. Settings

| Setting | Notes |
|---------|-------|
| **Dark Mode** | Saved in this browser |
| **Change password** | See section 3.4 |
| **Shift Configuration** | Shows the three shifts. Times are fixed in the backend |
| **Minimum Shift Strength** | Display only for now: not saved. The Low Strength alert is always 2 or fewer |
| **WhatsApp Integration / Email Sharing** | The number entered here is used for that send only and isn't saved |
| **System Information** | Version, number of users and roster entries |

---

## 8. Rules at a glance

- Every sign-in needs a password **and** a 6-digit authenticator code.
- Passwords: at least 10 characters. New accounts and resets start with a temporary password that must be replaced.
- One shift per person per day. No shift on a day with approved leave.
- Approving leave removes that day's shift.
- One open or approved leave request per person per date.
- Auto Generate, Bulk Assign and Clear Month replace the whole month at once.
- Admins can't remove their own admin access or delete themselves.
- Every change is recorded in the audit log.

---

*TeamRoster Pro · Designed & developed by Amey Lele*
