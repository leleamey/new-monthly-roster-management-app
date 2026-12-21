import { create } from 'zustand';
import { format } from 'date-fns';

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

// Where the browser is in the sign-in process. The server decides this; roster
// data is only ever sent once the stage is 'full' (password AND 2FA verified).
export type AuthStage = 'loading' | 'login' | 'otp' | 'setup' | 'change' | 'full';

type ServerState = Pick<AppState, 'users' | 'shifts' | 'roster' | 'leaves' | 'auditLogs'> & { currentUser: User };
interface ApiReply { stage: AuthStage; state?: ServerState | null; tempPassword?: string }
export interface Result { ok: boolean; error?: string; tempPassword?: string }

interface AppState {
  // Auth
  authStage: AuthStage;
  currentUser: User | null;

  // Data (a copy of what the server sent)
  users: User[];
  shifts: Shift[];
  roster: RosterEntry[];
  leaves: LeaveRequest[];
  auditLogs: AuditLog[];
  notifications: Notification[];
  errorToast: string | null;

  // UI State
  currentMonth: Date;
  darkMode: boolean;
  activeView: 'dashboard' | 'roster' | 'team' | 'leaves' | 'users' | 'audit' | 'settings';
  selectedDate: string | null;

  // Actions - Auth
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<Result>;
  startTwoFactorSetup: () => Promise<{ secret: string; qrUri: string } | null>;
  verifyTwoFactor: (code: string) => Promise<Result>;
  changePassword: (newPassword: string, currentPassword?: string) => Promise<Result>;
  logout: () => Promise<void>;

  // Actions - Users
  addUser: (user: Omit<User, 'id'>) => Promise<Result>;
  updateUser: (id: string, updates: Partial<User>) => Promise<Result>;
  deleteUser: (id: string) => Promise<Result>;
  toggleUserStatus: (id: string) => Promise<Result>;
  resetPassword: (id: string) => Promise<Result>;
  resetTwoFactor: (id: string) => Promise<Result>;

  // Actions - Roster
  assignShift: (userId: string, shiftId: string, date: string) => Promise<Result>;
  removeShift: (rosterId: string) => Promise<Result>;
  moveShift: (rosterId: string, newShiftId: string, newDate: string) => Promise<Result>;
  bulkAssignMonth: (month: Date) => Promise<Result>;
  autoGenerateRoster: (month: Date) => Promise<Result>;
  clearMonthRoster: (month: Date) => Promise<Result>;
  copyDayRoster: (sourceDate: string, targetDates: string[]) => Promise<Result>;

  // Actions - Leaves
  applyLeave: (date: string, reason: string) => Promise<Result>;
  reviewLeave: (leaveId: string, status: 'approved' | 'rejected') => Promise<Result>;

  // Actions - UI
  setCurrentMonth: (date: Date) => void;
  toggleDarkMode: () => void;
  setActiveView: (view: AppState['activeView']) => void;
  setSelectedDate: (date: string | null) => void;
  markNotificationsRead: () => void;
  addNotification: (message: string, type: Notification['type']) => void;
}

class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function api<T = ApiReply>(path: string, body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/roster-api/${path}`, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new ApiError(res.status, data?.error ?? 'The server is unavailable. Try again shortly.');
  return data as T;
}

const DARK_KEY = 'teamroster_dark';
const SIGNED_OUT = {
  authStage: 'login' as AuthStage, currentUser: null, users: [], shifts: [], roster: [], leaves: [],
  auditLogs: [], notifications: [], errorToast: null, activeView: 'dashboard' as const, selectedDate: null,
};
const generateId = () => Math.random().toString(36).substring(2, 11) + Date.now().toString(36);

export const useStore = create<AppState>()((set, get) => {
  // Replies can arrive out of order; only the newest request may update the screen
  let seq = 0, applied = 0;
  const apply = (n: number, r: ApiReply) => {
    if (n < applied) return;
    applied = n;
    if (r.stage === 'full' && r.state) set({ authStage: 'full', ...r.state });
    else set({ ...SIGNED_OUT, authStage: r.stage });
  };
  const signedOut = () => { applied = ++seq; set(SIGNED_OUT); };

  const auth = async (path: string, body: object): Promise<Result> => {
    try {
      const r = await api(path, body);
      if (r.stage === 'full') apply(++seq, await api('state'));
      else { applied = ++seq; set({ authStage: r.stage }); }
      return { ok: true };
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401 && path !== 'login') signedOut();
      return { ok: false, error: err.message };
    }
  };

  const act = async (path: string, body: object, success?: string, type: Notification['type'] = 'success'): Promise<Result> => {
    const n = ++seq;
    try {
      const r = await api(path, body);
      apply(n, r);
      if (success) get().addNotification(success, type);
      return { ok: true, tempPassword: r.tempPassword };
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) signedOut();
      else {
        get().addNotification(err.message, 'error');
        set({ errorToast: err.message });
        setTimeout(() => { if (get().errorToast === err.message) set({ errorToast: null }); }, 5000);
      }
      return { ok: false, error: err.message };
    }
  };
  const monthOf = (d: Date) => ({ month: format(d, 'yyyy-MM') });

  return {
    ...SIGNED_OUT,
    authStage: 'loading',
    currentMonth: new Date(),
    darkMode: localStorage.getItem(DARK_KEY) === '1',

    refresh: async () => {
      const n = ++seq;
      try { apply(n, await api('state')); }
      catch (e) {
        // Stay on the current screen through a short outage; only a refused session signs out
        if (((e as ApiError).status === 401 && n >= applied) || get().authStage === 'loading') signedOut();
      }
    },
    login: (email, password) => auth('login', { email, password }),
    verifyTwoFactor: (code) => auth('2fa/verify', { code }),
    changePassword: (newPassword, currentPassword) => auth('password', { newPassword, currentPassword }),
    startTwoFactorSetup: async () => {
      try { return await api<{ secret: string; qrUri: string }>('2fa/setup', {}); }
      catch (e) { if ((e as ApiError).status === 401) signedOut(); return null; }
    },
    logout: async () => {
      try { await api('logout', {}); signedOut(); }
      catch (e) { set({ errorToast: `Sign-out failed: ${(e as ApiError).message}` }); }
    },

    addUser: (u) => act('user/add', u, `User ${u.name} created successfully`),
    updateUser: (id, updates) => act('user/update', { ...get().users.find(u => u.id === id), ...updates, id }),
    deleteUser: (id) => act('user/delete', { id }, 'User deleted', 'info'),
    toggleUserStatus: (id) => {
      const u = get().users.find(x => x.id === id);
      return act('user/update', { ...u, status: u?.status === 'active' ? 'inactive' : 'active' });
    },
    resetPassword: (id) => act('user/reset-password', { id }, 'Password reset'),
    resetTwoFactor: (id) => act('user/reset-2fa', { id }, '2FA and password reset'),

    assignShift: (userId, shiftId, date) => act('roster/assign', { userId, shiftId, date }),
    removeShift: (id) => act('roster/remove', { id }),
    moveShift: (id, shiftId, date) => act('roster/move', { id, shiftId, date }),
    bulkAssignMonth: (m) => act('roster/bulk', monthOf(m), `Roster created for ${format(m, 'MMMM yyyy')}`),
    autoGenerateRoster: (m) => act('roster/auto', monthOf(m), `Auto-roster generated for ${format(m, 'MMMM yyyy')}`),
    clearMonthRoster: (m) => act('roster/clear', monthOf(m)),
    copyDayRoster: (source, targets) => act('roster/copy', { source, targets }, `Shifts copied to ${targets.length} day(s)`),

    applyLeave: (date, reason) => act('leave/apply', { date, reason }, `Leave request submitted for ${date}`, 'info'),
    reviewLeave: (id, status) => act('leave/review', { id, status }, `Leave request ${status}`, status === 'approved' ? 'success' : 'info'),

    setCurrentMonth: (date) => set({ currentMonth: date }),
    toggleDarkMode: () => {
      const darkMode = !get().darkMode;
      localStorage.setItem(DARK_KEY, darkMode ? '1' : '0');
      set({ darkMode });
    },
    setActiveView: (view) => set({ activeView: view }),
    setSelectedDate: (date) => set({ selectedDate: date }),
    markNotificationsRead: () => set(s => ({ notifications: s.notifications.map(n => ({ ...n, read: true })) })),
    addNotification: (message, type) => set(s => ({
      notifications: [{ id: generateId(), message, type, timestamp: new Date().toISOString(), read: false }, ...s.notifications].slice(0, 50),
    })),
  };
});
