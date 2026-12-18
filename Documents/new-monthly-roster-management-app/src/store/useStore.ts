import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { format, getDaysInMonth } from 'date-fns';
import * as OTPAuth from 'otpauth';

export type Role = 'admin' | 'user';
export type ShiftType = 'S1' | 'S2' | 'S3';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'inactive';
  avatar?: string;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
}

export interface Shift {
  id: string;
  name: ShiftType;
  label: string;
  startTime: string;
  endTime: string;
  color: string;
}

export interface RosterEntry {
  id: string;
  userId: string;
  shiftId: string;
  date: string; // YYYY-MM-DD
}

export interface LeaveRequest {
  id: string;
  userId: string;
  date: string;
  reason: string;
  status: LeaveStatus;
  appliedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  userId: string;
  targetId?: string;
  details: string;
  timestamp: string;
}

export interface Notification {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  timestamp: string;
  read: boolean;
}

interface AppState {
  // Auth
  currentUser: User | null;
  isAuthenticated: boolean;

  // Data
  users: User[];
  shifts: Shift[];
  roster: RosterEntry[];
  leaves: LeaveRequest[];
  auditLogs: AuditLog[];
  notifications: Notification[];

  // UI State
  currentMonth: Date;
  darkMode: boolean;
  activeView: 'dashboard' | 'roster' | 'team' | 'leaves' | 'users' | 'audit' | 'settings';
  selectedDate: string | null;

  // Actions - Auth
  login: (email: string, password: string) => boolean | 'twofa' | 'setup';
  verifyLoginOtp: (token: string) => boolean;
  logout: () => void;

  // Actions - 2FA
  pendingUserId: string | null;
  pendingTwoFactorSecret: string | null;
  initSetupTwoFactor: () => { secret: string; qrUri: string } | null;
  confirmSetupTwoFactor: (token: string) => boolean;
  disableTwoFactor: (token: string) => boolean;
  cancelPendingLogin: () => void;

  // Actions - Users
  addUser: (user: Omit<User, 'id'>) => void;
  updateUser: (id: string, updates: Partial<User>) => void;
  deleteUser: (id: string) => void;
  toggleUserStatus: (id: string) => void;

  // Actions - Roster
  assignShift: (userId: string, shiftId: string, date: string) => void;
  removeShift: (rosterId: string) => void;
  moveShift: (rosterId: string, newShiftId: string, newDate: string) => void;
  bulkAssignMonth: (month: Date) => void;
  autoGenerateRoster: (month: Date) => void;
  clearMonthRoster: (month: Date) => void;
  copyDayRoster: (sourceDate: string, targetDates: string[]) => void;

  // Actions - Leaves
  applyLeave: (userId: string, date: string, reason: string) => void;
  reviewLeave: (leaveId: string, status: 'approved' | 'rejected') => void;

  // Actions - UI
  setCurrentMonth: (date: Date) => void;
  toggleDarkMode: () => void;
  setActiveView: (view: AppState['activeView']) => void;
  setSelectedDate: (date: string | null) => void;
  markNotificationsRead: () => void;

  // Helpers
  addAuditLog: (action: string, userId: string, details: string, targetId?: string) => void;
  addNotification: (message: string, type: Notification['type']) => void;
}

// ─── 2FA policy ──────────────────────────────────────────────────────────────
// When true, every account must have TOTP 2FA. Users without it are forced to
// enrol during login and are NOT authenticated until enrolment is verified.
export const REQUIRE_2FA = true;

// ─── 2FA localStorage helpers ───────────────────────────────────────────────
const TFA_KEY = 'teamroster_2fa';

function load2FAMap(): Record<string, { secret: string; enabled: boolean }> {
  try { return JSON.parse(localStorage.getItem(TFA_KEY) || '{}'); }
  catch { return {}; }
}

function persist2FA(userId: string, secret: string, enabled: boolean) {
  const map = load2FAMap();
  map[userId] = { secret, enabled };
  localStorage.setItem(TFA_KEY, JSON.stringify(map));
}

function clear2FA(userId: string) {
  const map = load2FAMap();
  delete map[userId];
  localStorage.setItem(TFA_KEY, JSON.stringify(map));
}

function validateTotp(secret: string, token: string): boolean {
  try {
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });
    return totp.validate({ token: token.replace(/\s/g, ''), window: 1 }) !== null;
  } catch {
    return false;
  }
}

// ─── Sample data ─────────────────────────────────────────────────────────────
const SAMPLE_SHIFTS: Shift[] = [
  { id: 's1', name: 'S1', label: 'Morning Shift', startTime: '06:00', endTime: '14:00', color: '#10b981' },
  { id: 's2', name: 'S2', label: 'Evening Shift', startTime: '14:00', endTime: '22:00', color: '#f59e0b' },
  { id: 's3', name: 'S3', label: 'Night Shift', startTime: '22:00', endTime: '06:00', color: '#8b5cf6' },
];

const _stored2FA = load2FAMap();
const SAMPLE_USERS: User[] = [
  {
    id: 'u1', name: 'Admin User', email: 'admin@teamroster.com', role: 'admin', status: 'active',
    twoFactorEnabled: _stored2FA['u1']?.enabled ?? false,
    twoFactorSecret: _stored2FA['u1']?.secret,
  },
  {
    id: 'u2', name: 'Amey', email: 'amey@teamroster.com', role: 'admin', status: 'active',
    twoFactorEnabled: _stored2FA['u2']?.enabled ?? false,
    twoFactorSecret: _stored2FA['u2']?.secret,
  },
];

function generateSampleRoster(): RosterEntry[] {
  return [];
}

function generateSampleLeaves(): LeaveRequest[] {
  return [];
}

const generateId = () => Math.random().toString(36).substring(2, 11) + Date.now().toString(36);

export const useStore = create<AppState>()(persist((set, get) => ({
  currentUser: null,
  isAuthenticated: false,
  pendingUserId: null,
  pendingTwoFactorSecret: null,
  users: SAMPLE_USERS,
  shifts: SAMPLE_SHIFTS,
  roster: generateSampleRoster(),
  leaves: generateSampleLeaves(),
  auditLogs: [
    {
      id: 'al1',
      action: 'ROSTER_CREATED',
      userId: 'u1',
      details: 'Generated sample roster for current month',
      timestamp: new Date().toISOString(),
    },
  ],
  notifications: [],
  currentMonth: new Date(),
  darkMode: false,
  activeView: 'dashboard',
  selectedDate: null,

  login: (email, password) => {
    const users = get().users;
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (user && password.length >= 4) {
      if (user.status !== 'active') return false;
      if (user.twoFactorEnabled && user.twoFactorSecret) {
        set({ pendingUserId: user.id, currentUser: null, isAuthenticated: false });
        return 'twofa';
      }
      if (REQUIRE_2FA) {
        // No session until the user enrols 2FA and verifies a code
        set({ pendingUserId: user.id, currentUser: null, isAuthenticated: false });
        return 'setup';
      }
      set({ currentUser: user, isAuthenticated: true, pendingUserId: null });
      get().addAuditLog('USER_LOGIN', user.id, `${user.name} logged in`);
      return true;
    }
    return false;
  },

  verifyLoginOtp: (token) => {
    const { pendingUserId, users } = get();
    if (!pendingUserId) return false;
    const user = users.find(u => u.id === pendingUserId);
    if (!user?.twoFactorSecret) return false;
    if (validateTotp(user.twoFactorSecret, token)) {
      set({ currentUser: user, isAuthenticated: true, pendingUserId: null });
      get().addAuditLog('USER_LOGIN', user.id, `${user.name} logged in (2FA)`);
      return true;
    }
    return false;
  },

  logout: () => {
    const user = get().currentUser;
    if (user) get().addAuditLog('USER_LOGOUT', user.id, `${user.name} logged out`);
    set({ currentUser: null, isAuthenticated: false, activeView: 'dashboard', pendingUserId: null, pendingTwoFactorSecret: null });
  },

  cancelPendingLogin: () => {
    set({ pendingUserId: null, pendingTwoFactorSecret: null });
  },

  initSetupTwoFactor: () => {
    const { currentUser, pendingUserId, users } = get();
    // Either an authenticated user, or a user mid-login who must enrol
    const target = currentUser ?? users.find(u => u.id === pendingUserId) ?? null;
    if (!target) return null;
    const secret = new OTPAuth.Secret({ size: 20 });
    const totp = new OTPAuth.TOTP({
      issuer: 'TeamRoster Pro',
      label: target.email,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret,
    });
    const secretBase32 = secret.base32;
    const qrUri = totp.toString();
    set({ pendingTwoFactorSecret: secretBase32 });
    return { secret: secretBase32, qrUri };
  },

  confirmSetupTwoFactor: (token) => {
    const { pendingTwoFactorSecret, currentUser, pendingUserId, users } = get();
    const target = currentUser ?? users.find(u => u.id === pendingUserId) ?? null;
    if (!pendingTwoFactorSecret || !target) return false;
    if (!validateTotp(pendingTwoFactorSecret, token)) return false;
    persist2FA(target.id, pendingTwoFactorSecret, true);
    const updated: User = { ...target, twoFactorEnabled: true, twoFactorSecret: pendingTwoFactorSecret };
    const wasPendingLogin = !currentUser;
    set(state => ({
      pendingTwoFactorSecret: null,
      pendingUserId: null,
      users: state.users.map(u => (u.id === target.id ? updated : u)),
      currentUser: updated,
      isAuthenticated: true,
    }));
    if (wasPendingLogin) {
      get().addAuditLog('USER_LOGIN', target.id, `${target.name} logged in (2FA enrolled)`);
    }
    get().addAuditLog('2FA_ENABLED', target.id, `${target.name} enabled two-factor authentication`);
    get().addNotification('Two-factor authentication enabled', 'success');
    return true;
  },

  disableTwoFactor: (token) => {
    if (REQUIRE_2FA) return false; // 2FA is mandatory by policy
    const { currentUser } = get();
    if (!currentUser?.twoFactorSecret) return false;
    if (!validateTotp(currentUser.twoFactorSecret, token)) return false;
    clear2FA(currentUser.id);
    set(state => ({
      users: state.users.map(u =>
        u.id === currentUser.id
          ? { ...u, twoFactorEnabled: false, twoFactorSecret: undefined }
          : u
      ),
      currentUser: { ...currentUser, twoFactorEnabled: false, twoFactorSecret: undefined },
    }));
    get().addAuditLog('2FA_DISABLED', currentUser.id, `${currentUser.name} disabled two-factor authentication`);
    get().addNotification('Two-factor authentication disabled', 'info');
    return true;
  },

  addUser: (userData) => {
    const newUser: User = { ...userData, id: generateId() };
    set(state => ({ users: [...state.users, newUser] }));
    get().addAuditLog('USER_CREATED', get().currentUser?.id || '', `Created user: ${newUser.name}`, newUser.id);
    get().addNotification(`User ${newUser.name} created successfully`, 'success');
  },

  updateUser: (id, updates) => {
    set(state => ({
      users: state.users.map(u => u.id === id ? { ...u, ...updates } : u),
    }));
    get().addAuditLog('USER_UPDATED', get().currentUser?.id || '', `Updated user: ${id}`, id);
  },

  deleteUser: (id) => {
    const user = get().users.find(u => u.id === id);
    set(state => ({
      users: state.users.filter(u => u.id !== id),
      roster: state.roster.filter(r => r.userId !== id),
      leaves: state.leaves.filter(l => l.userId !== id),
    }));
    clear2FA(id);
    get().addAuditLog('USER_DELETED', get().currentUser?.id || '', `Deleted user: ${user?.name}`, id);
    get().addNotification(`User ${user?.name} deleted`, 'info');
  },

  toggleUserStatus: (id) => {
    const user = get().users.find(u => u.id === id);
    const newStatus = user?.status === 'active' ? 'inactive' : 'active';
    set(state => ({
      users: state.users.map(u => u.id === id ? { ...u, status: newStatus } : u),
    }));
    get().addAuditLog('USER_STATUS_CHANGED', get().currentUser?.id || '', `User ${user?.name} status changed to ${newStatus}`, id);
  },

  assignShift: (userId, shiftId, date) => {
    const { roster, leaves } = get();
    // Check no leave on this date
    const hasApprovedLeave = leaves.some(l => l.userId === userId && l.date === date && l.status === 'approved');
    if (hasApprovedLeave) {
      get().addNotification('Cannot assign shift: User has approved leave on this date', 'error');
      return;
    }
    // Check no duplicate shift for this user on this date
    const existingEntry = roster.find(r => r.userId === userId && r.date === date);
    if (existingEntry) {
      // Update existing
      set(state => ({
        roster: state.roster.map(r =>
          r.userId === userId && r.date === date ? { ...r, shiftId } : r
        ),
      }));
    } else {
      const newEntry: RosterEntry = { id: generateId(), userId, shiftId, date };
      set(state => ({ roster: [...state.roster, newEntry] }));
    }
    const user = get().users.find(u => u.id === userId);
    const shift = get().shifts.find(s => s.id === shiftId);
    get().addAuditLog('SHIFT_ASSIGNED', get().currentUser?.id || '', `Assigned ${shift?.name} to ${user?.name} on ${date}`, userId);
  },

  removeShift: (rosterId) => {
    const entry = get().roster.find(r => r.id === rosterId);
    set(state => ({ roster: state.roster.filter(r => r.id !== rosterId) }));
    const user = get().users.find(u => u.id === entry?.userId);
    const shift = get().shifts.find(s => s.id === entry?.shiftId);
    get().addAuditLog('SHIFT_REMOVED', get().currentUser?.id || '', `Removed ${shift?.name} from ${user?.name} on ${entry?.date}`);
  },

  moveShift: (rosterId, newShiftId, newDate) => {
    set(state => ({
      roster: state.roster.map(r =>
        r.id === rosterId ? { ...r, shiftId: newShiftId, date: newDate } : r
      ),
    }));
    get().addAuditLog('SHIFT_MOVED', get().currentUser?.id || '', `Moved shift to ${newDate}`, rosterId);
  },

  bulkAssignMonth: (month) => {
    const { users, shifts, leaves } = get();
    const activeUsers = users.filter(u => u.status === 'active' && u.role === 'user');
    const daysInMonth = getDaysInMonth(month);
    const year = month.getFullYear();
    const monthNum = month.getMonth();
    const newEntries: RosterEntry[] = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const date = format(new Date(year, monthNum, day), 'yyyy-MM-dd');
      activeUsers.forEach((user, idx) => {
        const hasLeave = leaves.some(l => l.userId === user.id && l.date === date && l.status === 'approved');
        if (!hasLeave) {
          const shiftIdx = (idx + day - 1) % 3;
          newEntries.push({
            id: generateId(),
            userId: user.id,
            shiftId: shifts[shiftIdx].id,
            date,
          });
        }
      });
    }

    // Remove existing entries for this month
    const monthStr = format(month, 'yyyy-MM');
    set(state => ({
      roster: [
        ...state.roster.filter(r => !r.date.startsWith(monthStr)),
        ...newEntries,
      ],
    }));
    get().addAuditLog('BULK_ROSTER_CREATED', get().currentUser?.id || '', `Bulk roster created for ${format(month, 'MMMM yyyy')}`);
    get().addNotification(`Roster created for ${format(month, 'MMMM yyyy')}`, 'success');
  },

  autoGenerateRoster: (month) => {
    const { users, shifts, leaves } = get();
    const activeUsers = users.filter(u => u.status === 'active' && u.role === 'user');
    const daysInMonth = getDaysInMonth(month);
    const year = month.getFullYear();
    const monthNum = month.getMonth();
    const newEntries: RosterEntry[] = [];

    // Rotation logic: users rotate through shifts fairly
    let userShiftIndex = new Map(activeUsers.map((u, i) => [u.id, i % 3]));

    for (let day = 1; day <= daysInMonth; day++) {
      const date = format(new Date(year, monthNum, day), 'yyyy-MM-dd');
      const shiftCounts = new Map(shifts.map(s => [s.id, 0]));

      activeUsers.forEach((user) => {
        const hasLeave = leaves.some(l => l.userId === user.id && l.date === date && l.status === 'approved');
        if (!hasLeave) {
          const currentShiftIdx = userShiftIndex.get(user.id) || 0;
          const shiftId = shifts[currentShiftIdx % 3].id;
          newEntries.push({ id: generateId(), userId: user.id, shiftId, date });
          shiftCounts.set(shiftId, (shiftCounts.get(shiftId) || 0) + 1);
          // Advance shift for next day
          userShiftIndex.set(user.id, (currentShiftIdx + 1) % 3);
        }
      });
    }

    const monthStr = format(month, 'yyyy-MM');
    set(state => ({
      roster: [
        ...state.roster.filter(r => !r.date.startsWith(monthStr)),
        ...newEntries,
      ],
    }));
    get().addAuditLog('AUTO_ROSTER_GENERATED', get().currentUser?.id || '', `Auto-generated roster for ${format(month, 'MMMM yyyy')}`);
    get().addNotification(`Auto-roster generated for ${format(month, 'MMMM yyyy')}`, 'success');
  },

  clearMonthRoster: (month) => {
    const monthStr = format(month, 'yyyy-MM');
    set(state => ({ roster: state.roster.filter(r => !r.date.startsWith(monthStr)) }));
    get().addAuditLog('ROSTER_CLEARED', get().currentUser?.id || '', `Roster cleared for ${format(month, 'MMMM yyyy')}`);
  },

  copyDayRoster: (sourceDate, targetDates) => {
    const { roster, leaves } = get();
    const sourceEntries = roster.filter(r => r.date === sourceDate);
    if (sourceEntries.length === 0) {
      get().addNotification('No shifts on source day to copy', 'warning');
      return;
    }
    const newEntries: RosterEntry[] = [];
    targetDates.forEach(targetDate => {
      sourceEntries.forEach(entry => {
        const hasLeave = leaves.some(
          l => l.userId === entry.userId && l.date === targetDate && l.status === 'approved'
        );
        if (!hasLeave) {
          newEntries.push({ id: generateId(), userId: entry.userId, shiftId: entry.shiftId, date: targetDate });
        }
      });
    });
    // Replace existing entries on target dates, then add copies
    set(state => ({
      roster: [
        ...state.roster.filter(r => !targetDates.includes(r.date)),
        ...newEntries,
      ],
    }));
    get().addAuditLog('ROSTER_COPIED', get().currentUser?.id || '', `Copied shifts from ${sourceDate} to ${targetDates.length} day(s)`);
    get().addNotification(`Shifts copied to ${targetDates.length} day(s)`, 'success');
  },

  applyLeave: (userId, date, reason) => {
    const newLeave: LeaveRequest = {
      id: generateId(),
      userId,
      date,
      reason,
      status: 'pending',
      appliedAt: new Date().toISOString(),
    };
    set(state => ({ leaves: [...state.leaves, newLeave] }));
    const user = get().users.find(u => u.id === userId);
    get().addAuditLog('LEAVE_APPLIED', userId, `${user?.name} applied for leave on ${date}`);
    get().addNotification(`Leave request submitted for ${date}`, 'info');
  },

  reviewLeave: (leaveId, status) => {
    const reviewer = get().currentUser;
    set(state => ({
      leaves: state.leaves.map(l =>
        l.id === leaveId
          ? { ...l, status, reviewedAt: new Date().toISOString(), reviewedBy: reviewer?.id }
          : l
      ),
    }));
    const leave = get().leaves.find(l => l.id === leaveId);
    const user = get().users.find(u => u.id === leave?.userId);

    // If approved, remove any roster entry on that date
    if (status === 'approved' && leave) {
      set(state => ({
        roster: state.roster.filter(r => !(r.userId === leave.userId && r.date === leave.date)),
      }));
    }

    get().addAuditLog('LEAVE_REVIEWED', reviewer?.id || '', `Leave ${status} for ${user?.name} on ${leave?.date}`, leaveId);
    get().addNotification(`Leave request ${status} for ${user?.name}`, status === 'approved' ? 'success' : 'info');
  },

  setCurrentMonth: (date) => set({ currentMonth: date }),
  toggleDarkMode: () => set(state => ({ darkMode: !state.darkMode })),
  setActiveView: (view) => set({ activeView: view }),
  setSelectedDate: (date) => set({ selectedDate: date }),
  markNotificationsRead: () =>
    set(state => ({ notifications: state.notifications.map(n => ({ ...n, read: true })) })),

  addAuditLog: (action, userId, details, targetId) => {
    const log: AuditLog = {
      id: generateId(),
      action,
      userId,
      details,
      targetId,
      timestamp: new Date().toISOString(),
    };
    set(state => ({ auditLogs: [log, ...state.auditLogs].slice(0, 200) }));
  },

  addNotification: (message, type) => {
    const notif: Notification = {
      id: generateId(),
      message,
      type,
      timestamp: new Date().toISOString(),
      read: false,
    };
    set(state => ({ notifications: [notif, ...state.notifications].slice(0, 50) }));
  },
}), {
  // Saved in the browser's localStorage so data survives logout/reload.
  // The login session is deliberately NOT saved: every visit must log in + pass 2FA.
  name: 'teamroster_data',
  version: 1,
  storage: createJSONStorage(() => localStorage),
  partialize: (state) => ({
    users: state.users,
    shifts: state.shifts,
    roster: state.roster,
    leaves: state.leaves,
    auditLogs: state.auditLogs,
    darkMode: state.darkMode,
  }),
  merge: (persisted, current) => {
    const saved = (persisted ?? {}) as Partial<AppState>;
    const tfa = load2FAMap();
    const users = (saved.users && saved.users.length ? saved.users : current.users).map(u =>
      tfa[u.id] ? { ...u, twoFactorEnabled: tfa[u.id].enabled, twoFactorSecret: tfa[u.id].secret } : u
    );
    return { ...current, ...saved, users };
  },
}));
