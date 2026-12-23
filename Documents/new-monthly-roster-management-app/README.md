# Monthly Roster Management App

A monthly team roster management application built with React, TypeScript, Tailwind CSS, and Zustand.

## Documentation

- **[Install on a new server (PDF)](docs/INSTALLATION-GUIDE.pdf)**: with the one-file installer in [installer/](installer/README.md)
- **[Installation and operations guide](docs/INSTALLATION.md)**: server setup, HTTPS certificate, deploying updates, backups, recovery, troubleshooting
- **[User guide and workflows](docs/USER-GUIDE.md)**: signing in with 2FA, team member and admin workflows, leave, user management

---

## Tech Stack

- **React 19** + **TypeScript**
- **Tailwind CSS** for styling
- **Zustand** for state management
- **date-fns** for date handling
- **Vite** for bundling
- **xlsx** + **jsPDF** for export
- **Python 3.8+** backend (standard library only) with **SQLite**: `server/roster_server.py`

---

## Getting Started

```bash
npm install
python3 server/roster_server.py init "Admin User=admin@teamroster.com"   # first run only: prints a temporary password
python3 server/roster_server.py serve &
npm run dev
```

Open your browser at **http://localhost:5173/**

### Signing in
Every account needs a password and a TOTP 2FA code, both checked by the server. At first sign-in with a
temporary password, the user links an authenticator app and chooses their own password.

Tests: `python3 server/test_server.py`

### Deployment
nginx serves `dist/index.html` and proxies `/roster-api/` to the backend. See `server/nginx-roster.conf` and
`server/roster-backend.service`. A static host such as GitHub Pages cannot run the backend.

The site is HTTPS only. `server/make-cert.sh SERVER_IP` (run as root) issues the certificate from a private CA that is
limited to that address. Each PC must trust `roster-ca.crt` once. Run it again and reload nginx to renew the certificate.

If every admin is locked out, run `roster_server.py reset-user EMAIL` on the server with `ROSTER_DB` set.

---

## Roles

| Role | Access |
|------|--------|
| **Admin** | Full access — manage users, assign shifts, approve leaves, view audit logs |
| **User** | View roster, apply for leave, view own schedule |

---

## Admin Workflow

### 1. Add Team Members
- Go to **User Management** → click **Add User**
- Fill in Name, Email, Role (`user`), Status (`active`)
- Give the user the temporary password shown (it appears only once)
- Use **Reset password** or **Reset 2FA** on the user's card if they are locked out

### 2. Create the Monthly Roster
Go to **Roster Calendar** and choose one of three methods:

| Option | Button | What it does |
|--------|--------|--------------|
| **Auto Generate** | Wand icon | Smart rotation — users cycle through S1→S2→S3 fairly across the month |
| **Bulk Assign** | Refresh icon | Simple round-robin assignment for every day of the month |
| **Manual** | Click any day | Opens a modal — pick a user + shift and assign individually |

### 3. Manage Shifts on the Calendar
- **Click a day** → view, add, or remove assignments for that day
- **Drag a name badge** → drop it onto another day to move that shift (admin only)
- **Red border on a day** → Low Strength alert (≤ 2 members on a shift)
- **Clear Month** → removes all roster entries for the current month

### 4. Handle Leave Requests
- Go to **Leave Management**
- Pending requests are shown with a **Review** badge
- Click **Approve** or **Reject** on each request
- Approving a leave automatically removes that user's shift on that date

### 5. Navigate Months
- Use the **← →** arrows in the header to move between months

---

## User Workflow

### 1. Login
- Use your email, your password and the 6-digit code from your authenticator app

### 2. View Your Roster
- **Dashboard** shows today's shift coverage
- **Roster Calendar** shows the full month view (read-only for users)

### 3. Apply for Leave
- Go to **Leave Management** → click **Apply for Leave**
- Pick a date and enter a reason → Submit
- Status shows as **Pending** until admin reviews it

---

## Shift Reference

| Shift | Label | Time | Colour |
|-------|-------|------|--------|
| S1 | Morning Shift | 06:00 – 14:00 | Green |
| S2 | Evening Shift | 14:00 – 22:00 | Amber |
| S3 | Night Shift | 22:00 – 06:00 | Violet |

---

## Key Rules

- A user **cannot be assigned a shift** on a date where they have an **approved leave**
- Approving a leave **automatically removes** any existing shift on that date
- Admin **cannot delete or deactivate their own account**
- **Duplicate emails** are blocked when creating or editing users
- Low strength alert triggers when a shift has **≤ 2 members**

---

## Export & Share

| Action | How |
|--------|-----|
| Download Excel | Export button (top right) → Excel (.xlsx) |
| Download PDF | Export button (top right) → PDF |
| Share via WhatsApp | Share icon → sends the first week's roster |

---

## Audit Logs

Every action is recorded — logins, shift assignments, leave approvals, and user changes. Visible to admins only under **Audit Logs**.

---

## Project Structure

```
src/
├── App.tsx                   # Root component and routing
├── main.tsx                  # Entry point
├── index.css                 # Global styles
├── store/
│   └── useStore.ts           # Zustand store — calls the backend API
├── components/
│   ├── Login.tsx             # Login screen
│   ├── TwoFactorSetup.tsx    # 2FA enrolment during login
│   ├── ChangePassword.tsx    # Password form
│   ├── Header.tsx            # Top bar — month nav, export, notifications
│   ├── Sidebar.tsx           # Navigation sidebar
│   ├── Dashboard.tsx         # Overview — stats, today's shifts, leave summary
│   ├── RosterCalendar.tsx    # Monthly calendar with shift assignment
│   ├── TeamView.tsx          # Team member overview
│   ├── LeaveManagement.tsx   # Leave requests — apply and review
│   ├── UserManagement.tsx    # Add, edit, delete team members
│   ├── AuditLogs.tsx         # Action history log
│   ├── Settings.tsx          # App settings
│   └── WhatsAppButton.tsx    # Floating WhatsApp share button
└── utils/
    ├── exportUtils.ts        # Excel, PDF, WhatsApp, email export helpers
    └── cn.ts                 # Tailwind class merge utility
```
