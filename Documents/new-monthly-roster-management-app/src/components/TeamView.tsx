import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { format, getDaysInMonth } from 'date-fns';
import { AlertTriangle, Search, ChevronDown } from 'lucide-react';

export default function TeamView() {
  const { users, roster, shifts, leaves, currentMonth, darkMode } = useStore();
  const [search, setSearch] = useState('');
  const [selectedShift, setSelectedShift] = useState('all');
  const monthStr = format(currentMonth, 'yyyy-MM');
  const daysInMonth = getDaysInMonth(currentMonth);

  const activeUsers = users.filter(u =>
    u.status === 'active' &&
    u.name.toLowerCase().includes(search.toLowerCase())
  );

  const days: number[] = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const getDateStr = (day: number) =>
    format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day), 'yyyy-MM-dd');

  const getUserShiftForDate = (userId: string, date: string) => {
    const entry = roster.find(r => r.userId === userId && r.date === date);
    if (!entry) return null;
    return shifts.find(s => s.id === entry.shiftId) || null;
  };

  const getUserLeaveForDate = (userId: string, date: string) => {
    return leaves.find(l => l.userId === userId && l.date === date);
  };

  const shiftBg: Record<string, { light: string; dark: string }> = {
    s1: { light: 'bg-emerald-100 text-emerald-700', dark: 'bg-emerald-900/40 text-emerald-300' },
    s2: { light: 'bg-amber-100 text-amber-700', dark: 'bg-amber-900/40 text-amber-300' },
    s3: { light: 'bg-violet-100 text-violet-700', dark: 'bg-violet-900/40 text-violet-300' },
  };

  return (
    <div className={`flex flex-col h-full ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      {/* Toolbar */}
      <div className={`px-4 py-3 border-b flex flex-wrap items-center gap-3 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${darkMode ? 'bg-gray-700 border-gray-600' : 'bg-gray-50 border-gray-200'}`}>
          <Search className={`w-4 h-4 ${darkMode ? 'text-gray-400' : 'text-gray-400'}`} />
          <input
            type="text"
            placeholder="Search members..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`bg-transparent text-sm outline-none w-40 ${darkMode ? 'text-gray-100 placeholder-gray-500' : 'text-gray-800 placeholder-gray-400'}`}
          />
        </div>

        <select
          value={selectedShift}
          onChange={e => setSelectedShift(e.target.value)}
          className={`px-3 py-1.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-gray-50 border-gray-200 text-gray-700'}`}
        >
          <option value="all">All Shifts</option>
          {shifts.map(s => <option key={s.id} value={s.id}>{s.name} – {s.label}</option>)}
        </select>

        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            {shifts.map(s => (
              <div key={s.id} className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                <span className={darkMode ? 'text-gray-400' : 'text-gray-500'}>{s.name}</span>
              </div>
            ))}
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full bg-orange-400" />
              <span className={darkMode ? 'text-gray-400' : 'text-gray-500'}>Leave</span>
            </div>
            <div className="flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 text-red-500" />
              <span className={darkMode ? 'text-gray-400' : 'text-gray-500'}>Low Strength</span>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-xs border-collapse min-w-[900px]">
          <thead className={`sticky top-0 z-10 ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
            <tr>
              <th className={`sticky left-0 z-20 px-3 py-2 text-left font-semibold border-b border-r min-w-[140px] ${darkMode ? 'bg-gray-800 border-gray-700 text-gray-300' : 'bg-white border-gray-200 text-gray-600'}`}>
                Team Member
              </th>
              {days.map(day => {
                const dateStr = getDateStr(day);
                const dayOfWeek = new Date(dateStr).getDay();
                const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                const isToday = dateStr === format(new Date(), 'yyyy-MM-dd');

                // Check low strength for this day
                const hasLowStrength = shifts.some(shift => {
                  const count = roster.filter(r => r.date === dateStr && r.shiftId === shift.id).length;
                  return count > 0 && count <= 2;
                });

                return (
                  <th
                    key={day}
                    className={`px-1 py-2 text-center font-medium border-b border-r min-w-[40px] ${
                      isToday
                        ? (darkMode ? 'bg-blue-900/50 text-blue-300 border-gray-700' : 'bg-blue-100 text-blue-700 border-gray-200')
                        : hasLowStrength
                        ? (darkMode ? 'bg-red-900/30 text-red-300 border-gray-700' : 'bg-red-50 text-red-600 border-gray-200')
                        : isWeekend
                        ? (darkMode ? 'bg-gray-700/50 text-red-400 border-gray-700' : 'bg-slate-50 text-red-500 border-gray-200')
                        : (darkMode ? 'bg-gray-800 text-gray-400 border-gray-700' : 'bg-white text-gray-500 border-gray-200')
                    }`}
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span className={`text-[9px] ${isWeekend ? 'text-red-400' : darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                        {format(new Date(dateStr), 'EEE').charAt(0)}
                      </span>
                      <span className={`font-bold text-xs ${isToday ? (darkMode ? 'bg-blue-500 text-white' : 'bg-blue-600 text-white') : ''} w-5 h-5 flex items-center justify-center rounded-full`}>
                        {day}
                      </span>
                      {hasLowStrength && <AlertTriangle className="w-2.5 h-2.5 text-red-500" />}
                    </div>
                  </th>
                );
              })}
              <th className={`px-3 py-2 text-center font-semibold border-b min-w-[80px] ${darkMode ? 'bg-gray-800 border-gray-700 text-gray-300' : 'bg-white border-gray-200 text-gray-600'}`}>
                Summary
              </th>
            </tr>
          </thead>
          <tbody>
            {activeUsers.map((user, userIdx) => {
              const userRoster = roster.filter(r => r.userId === user.id && r.date.startsWith(monthStr));
              const userLeaves = leaves.filter(l => l.userId === user.id && l.date.startsWith(monthStr));
              const approvedLeaves = userLeaves.filter(l => l.status === 'approved').length;

              return (
                <tr
                  key={user.id}
                  className={`border-b ${userIdx % 2 === 0 ? (darkMode ? 'bg-gray-800/50' : 'bg-white') : (darkMode ? 'bg-gray-800/20' : 'bg-gray-50/50')}`}
                >
                  {/* User Name */}
                  <td className={`sticky left-0 px-3 py-2 border-r z-10 ${userIdx % 2 === 0 ? (darkMode ? 'bg-gray-800' : 'bg-white') : (darkMode ? 'bg-gray-800/70' : 'bg-gray-50')}`}
                    style={{ borderColor: darkMode ? '#374151' : '#e5e7eb' }}>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0">
                        {user.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className={`font-medium truncate max-w-[100px] ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>{user.name}</p>
                        <p className={`text-[9px] capitalize ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>{user.role}</p>
                      </div>
                    </div>
                  </td>

                  {/* Day cells */}
                  {days.map(day => {
                    const dateStr = getDateStr(day);
                    const shift = getUserShiftForDate(user.id, dateStr);
                    const leave = getUserLeaveForDate(user.id, dateStr);

                    if (leave) {
                      const bgColors: Record<string, string> = {
                        approved: darkMode ? 'bg-orange-900/40 text-orange-300' : 'bg-orange-100 text-orange-700',
                        pending: darkMode ? 'bg-yellow-900/30 text-yellow-400' : 'bg-yellow-50 text-yellow-600',
                        rejected: darkMode ? 'bg-gray-700 text-gray-400' : 'bg-gray-100 text-gray-400',
                      };
                      return (
                        <td key={dateStr} className={`border-r px-0.5 py-1 text-center ${darkMode ? 'border-gray-700' : 'border-gray-100'}`}>
                          <div className={`w-full h-6 flex items-center justify-center rounded text-[9px] font-medium ${bgColors[leave.status]}`}>
                            {leave.status === 'approved' ? '🏖️' : leave.status === 'pending' ? '⏳' : '✗'}
                          </div>
                        </td>
                      );
                    }

                    if (shift && (selectedShift === 'all' || selectedShift === shift.id)) {
                      const colors = darkMode ? shiftBg[shift.id].dark : shiftBg[shift.id].light;
                      return (
                        <td key={dateStr} className={`border-r px-0.5 py-1 text-center ${darkMode ? 'border-gray-700' : 'border-gray-100'}`}>
                          <div className={`w-full h-6 flex items-center justify-center rounded text-[9px] font-bold ${colors}`}>
                            {shift.name}
                          </div>
                        </td>
                      );
                    }

                    return (
                      <td key={dateStr} className={`border-r px-0.5 py-1 ${darkMode ? 'border-gray-700' : 'border-gray-100'}`}>
                        <div className="w-full h-6" />
                      </td>
                    );
                  })}

                  {/* Summary */}
                  <td className={`px-2 py-2 text-center ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-medium">{userRoster.length}d</div>
                      {approvedLeaves > 0 && (
                        <div className="text-[9px] text-orange-500">{approvedLeaves}L</div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

          {/* Shift strength row */}
          <tfoot className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'}`}>
            {shifts.map(shift => (
              <tr key={shift.id} className={`border-t ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <td className={`sticky left-0 px-3 py-1.5 font-medium border-r z-10 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: shift.color }} />
                    <span className={`text-[10px] ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{shift.name} Strength</span>
                  </div>
                </td>
                {days.map(day => {
                  const dateStr = getDateStr(day);
                  const count = roster.filter(r => r.date === dateStr && r.shiftId === shift.id).length;
                  const isLow = count > 0 && count <= 2;
                  return (
                    <td
                      key={dateStr}
                      className={`px-0.5 py-1 text-center border-r text-[10px] font-bold ${darkMode ? 'border-gray-700' : 'border-gray-100'} ${isLow ? 'text-red-500 bg-red-50 dark:bg-red-900/20' : count === 0 ? (darkMode ? 'text-gray-600' : 'text-gray-300') : (darkMode ? 'text-gray-300' : 'text-gray-600')}`}
                    >
                      {count || '—'}
                    </td>
                  );
                })}
                <td />
              </tr>
            ))}
          </tfoot>
        </table>
      </div>
    </div>
  );
}
