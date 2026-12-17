# Monthly Roster Management App

A monthly team roster management application built with React, TypeScript, Tailwind CSS, and Zustand.

---

## Tech Stack

- **React 19** + **TypeScript**
- **Tailwind CSS** for styling
- **Zustand** for state management
- **date-fns** for date handling
- **Vite** for bundling
- **xlsx** + **jsPDF** for export

---

## Getting Started

```bash
npm install
npm run dev
```

Open your browser at **http://localhost:5173/**

### Default Login
| Email | Password |
|-------|----------|
| `admin@teamroster.com` | any 4+ characters |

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
- Each user logs in with their email + any password (4+ chars)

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
- Use your email + any password (4+ characters)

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
│   └── useStore.ts           # Zustand store — all state and actions
├── components/
│   ├── Login.tsx             # Login screen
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
