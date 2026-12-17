import React from 'react';
import { useStore } from '../store/useStore';
import { format, getDaysInMonth, isToday, isSameMonth } from 'date-fns';
import {
  Users, Calendar, ClipboardCheck, AlertTriangle,
  TrendingUp, CheckCircle, Clock, XCircle, Activity
} from 'lucide-react';

export default function Dashboard() {
  const { users, roster, leaves, shifts, currentMonth, darkMode, setActiveView, currentUser } = useStore();
  const isAdmin = currentUser?.role === 'admin';
  const monthStr = format(currentMonth, 'yyyy-MM');

  const activeUsers = users.filter(u => u.status === 'active');
  const monthRoster = roster.filter(r => r.date.startsWith(monthStr));
  const pendingLeaves = leaves.filter(l => l.status === 'pending');
  const approvedLeaves = leaves.filter(l => l.status === 'approved' && l.date.startsWith(monthStr));

  // Today's shifts
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const todayRoster = roster.filter(r => r.date === todayStr);

  // Low strength days this month
  const daysInMonth = getDaysInMonth(currentMonth);
  let lowStrengthCount = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), d), 'yyyy-MM-dd');
    shifts.forEach(shift => {
      const count = roster.filter(r => r.date === date && r.shiftId === shift.id).length;
      if (count > 0 && count <= 2) lowStrengthCount++;
    });
  }

  const stats = [
    {
      label: 'Active Team Members',
      value: activeUsers.length,
      total: users.length,
      icon: Users,
      color: 'blue',
      subtext: `${users.length - activeUsers.length} inactive`,
    },
    {
      label: 'Roster Entries This Month',
      value: monthRoster.length,
      icon: Calendar,
      color: 'green',
      subtext: `${format(currentMonth, 'MMMM yyyy')}`,
    },
    {
      label: 'Pending Leave Requests',
      value: pendingLeaves.length,
      icon: ClipboardCheck,
      color: 'yellow',
      subtext: `${approvedLeaves.length} approved this month`,
    },
    {
      label: 'Low Strength Alerts',
      value: lowStrengthCount,
      icon: AlertTriangle,
      color: 'red',
      subtext: 'Shifts with ≤ 2 members',
    },
  ];

  const colorMap: Record<string, string> = {
    blue: 'from-blue-500 to-blue-600',
    green: 'from-emerald-500 to-emerald-600',
    yellow: 'from-amber-500 to-orange-500',
    red: 'from-red-500 to-rose-600',
  };

  const bgMap: Record<string, string> = {
    blue: darkMode ? 'bg-blue-900/20 border-blue-800/40' : 'bg-blue-50 border-blue-100',
    green: darkMode ? 'bg-emerald-900/20 border-emerald-800/40' : 'bg-emerald-50 border-emerald-100',
    yellow: darkMode ? 'bg-amber-900/20 border-amber-800/40' : 'bg-amber-50 border-amber-100',
    red: darkMode ? 'bg-red-900/20 border-red-800/40' : 'bg-red-50 border-red-100',
  };

  return (
    <div className={`p-6 space-y-6 ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 rounded-2xl p-6 text-white shadow-xl">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full -translate-y-32 translate-x-32" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-white rounded-full translate-y-24 -translate-x-24" />
        </div>
        <div className="relative">
          <p className="text-blue-200 text-sm font-medium mb-1">Welcome back,</p>
          <h1 className="text-2xl font-bold">{currentUser?.name} 👋</h1>
          <p className="text-blue-200 text-sm mt-1">
            {format(new Date(), 'EEEE, dd MMMM yyyy')} • {isAdmin ? 'Administrator' : 'Team Member'}
          </p>
        </div>
        <div className="relative mt-4 flex gap-3 flex-wrap">
          <button
            onClick={() => setActiveView('roster')}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg text-sm font-medium transition-colors"
          >
            📅 View Roster
          </button>
          {isAdmin && (
            <button
              onClick={() => setActiveView('users')}
              className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg text-sm font-medium transition-colors"
            >
              👥 Manage Team
            </button>
          )}
          <button
            onClick={() => setActiveView('leaves')}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg text-sm font-medium transition-colors"
          >
            🏖️ {isAdmin ? 'Leave Requests' : 'My Leaves'}
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className={`rounded-xl border p-5 transition-all hover:shadow-md ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`p-2.5 rounded-xl bg-gradient-to-br ${colorMap[stat.color]}`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                {stat.color === 'red' && stat.value > 0 && (
                  <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">Alert</span>
                )}
                {stat.color === 'yellow' && stat.value > 0 && (
                  <span className="text-xs bg-amber-100 text-amber-600 px-2 py-0.5 rounded-full font-medium">Review</span>
                )}
              </div>
              <div className={`text-3xl font-bold mb-1 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                {stat.value}
              </div>
              <div className={`text-sm font-medium mb-0.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                {stat.label}
              </div>
              <div className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>{stat.subtext}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Today's Shift Overview */}
        <div className={`xl:col-span-2 rounded-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} p-5`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Today's Shift Coverage</h3>
              <p className={`text-xs mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                {format(new Date(), 'EEEE, dd MMMM yyyy')}
              </p>
            </div>
            <Activity className={`w-5 h-5 ${darkMode ? 'text-gray-400' : 'text-gray-400'}`} />
          </div>
          <div className="space-y-3">
            {shifts.map(shift => {
              const shiftMembers = todayRoster
                .filter(r => r.shiftId === shift.id)
                .map(r => users.find(u => u.id === r.userId));
              const isLow = shiftMembers.length <= 2 && shiftMembers.length > 0;
              const isEmpty = shiftMembers.length === 0;

              return (
                <div
                  key={shift.id}
                  className={`p-4 rounded-xl border-l-4 ${isLow ? 'bg-red-50 dark:bg-red-900/20 border-red-400' : isEmpty ? (darkMode ? 'bg-gray-700/50 border-gray-600' : 'bg-gray-50 border-gray-200') : 'border-current'}`}
                  style={{ borderLeftColor: isLow ? '#ef4444' : isEmpty ? undefined : shift.color }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-xs font-bold px-2 py-0.5 rounded text-white"
                        style={{ backgroundColor: shift.color }}
                      >
                        {shift.name}
                      </span>
                      <span className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        {shift.startTime} – {shift.endTime}
                      </span>
                      {isLow && (
                        <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Low Strength
                        </span>
                      )}
                    </div>
                    <span className={`text-sm font-bold ${isLow ? 'text-red-600' : darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                      {shiftMembers.length} members
                    </span>
                  </div>
                  {shiftMembers.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {shiftMembers.map(member => (
                        <span
                          key={member?.id}
                          className={`text-xs px-2.5 py-1 rounded-full font-medium ${darkMode ? 'bg-gray-700 text-gray-200' : 'bg-white border border-gray-200 text-gray-700'} shadow-sm`}
                        >
                          {member?.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className={`text-xs italic ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>No members assigned</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          {/* Leave Summary */}
          <div className={`rounded-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} p-5`}>
            <h3 className={`font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>Leave Status</h3>
            <div className="space-y-2">
              {[
                { label: 'Pending', count: leaves.filter(l => l.status === 'pending').length, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20' },
                { label: 'Approved', count: leaves.filter(l => l.status === 'approved').length, icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/20' },
                { label: 'Rejected', count: leaves.filter(l => l.status === 'rejected').length, icon: XCircle, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className={`flex items-center gap-3 p-3 rounded-lg ${item.bg}`}>
                    <Icon className={`w-4 h-4 ${item.color}`} />
                    <span className={`text-sm flex-1 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{item.label}</span>
                    <span className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{item.count}</span>
                  </div>
                );
              })}
            </div>
            {isAdmin && pendingLeaves.length > 0 && (
              <button
                onClick={() => setActiveView('leaves')}
                className="mt-3 w-full py-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-400 text-sm font-medium rounded-lg transition-colors"
              >
                Review {pendingLeaves.length} pending request{pendingLeaves.length !== 1 ? 's' : ''}
              </button>
            )}
          </div>

          {/* Shift Color Legend */}
          <div className={`rounded-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} p-5`}>
            <h3 className={`font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>Shift Legend</h3>
            <div className="space-y-2.5">
              {shifts.map(shift => (
                <div key={shift.id} className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: shift.color }} />
                  <span className={`text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>{shift.name} – {shift.label}</span>
                  <span className={`text-xs ml-auto ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{shift.startTime}–{shift.endTime}</span>
                </div>
              ))}
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className={`text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Low Strength</span>
                <span className={`text-xs ml-auto ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>≤ 2 members</span>
              </div>
            </div>
          </div>

          {/* Quick Team Stats */}
          <div className={`rounded-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} p-5`}>
            <h3 className={`font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>Team Overview</h3>
            <div className="space-y-2">
              {activeUsers.slice(0, 5).map(user => {
                const userLeaves = leaves.filter(l => l.userId === user.id && l.status === 'approved' && l.date.startsWith(monthStr));
                const userShifts = roster.filter(r => r.userId === user.id && r.date.startsWith(monthStr));
                return (
                  <div key={user.id} className={`flex items-center gap-2.5 py-1.5`}>
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                      {user.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-medium truncate ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>{user.name}</p>
                      <p className={`text-[10px] ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                        {userShifts.length} shifts · {userLeaves.length} leaves
                      </p>
                    </div>
                    <div className={`w-2 h-2 rounded-full ${user.status === 'active' ? 'bg-green-500' : 'bg-gray-400'}`} />
                  </div>
                );
              })}
              {activeUsers.length > 5 && (
                <p className={`text-xs text-center ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                  +{activeUsers.length - 5} more members
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
