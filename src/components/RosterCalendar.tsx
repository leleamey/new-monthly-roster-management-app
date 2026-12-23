import React, { useState, useCallback } from 'react';
import { useStore } from '../store/useStore';
import {
  format, getDaysInMonth, startOfMonth, getDay,
  isToday, parseISO
} from 'date-fns';
import {
  Plus, X, Wand2, Trash2, AlertTriangle, UserPlus,
  RefreshCw, Copy, ChevronDown, CheckSquare, Square
} from 'lucide-react';

interface AssignModalProps {
  date: string;
  onClose: () => void;
}

function AssignModal({ date, onClose }: AssignModalProps) {
  const { users, shifts, roster, leaves, assignShift, removeShift, darkMode, currentUser, currentMonth, copyDayRoster } = useStore();
  const isAdmin = currentUser?.role === 'admin';
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedShift, setSelectedShift] = useState('');
  const [showReplicate, setShowReplicate] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);

  // Build list of all other days in the current month
  const daysInMonth = getDaysInMonth(currentMonth);
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDayOfMonth = getDay(startOfMonth(currentMonth));
  const otherDays = Array.from({ length: daysInMonth }, (_, i) => {
    const dayNum = i + 1;
    const d = format(new Date(year, month, dayNum), 'yyyy-MM-dd');
    return { dayNum, date: d, weekday: new Date(year, month, dayNum).getDay() };
  }).filter(d => d.date !== date);

  const toggleDate = (d: string) =>
    setSelectedDates(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  const selectAll = () => setSelectedDates(otherDays.map(d => d.date));
  const selectWeekdays = () => setSelectedDates(otherDays.filter(d => d.weekday !== 0 && d.weekday !== 6).map(d => d.date));
  const clearSelection = () => setSelectedDates([]);

  const handleCopy = () => {
    if (selectedDates.length === 0) return;
    copyDayRoster(date, selectedDates);
    setSelectedDates([]);
    setShowReplicate(false);
  };

  const dayRoster = roster.filter(r => r.date === date);
  const activeUsers = users.filter(u => u.status === 'active');
  const approvedLeaves = leaves.filter(l => l.date === date && l.status === 'approved').map(l => l.userId);

  const handleAssign = () => {
    if (!selectedUser || !selectedShift) return;
    assignShift(selectedUser, selectedShift, date);
    setSelectedUser('');
    setSelectedShift('');
  };

  const getUserLeaveStatus = (userId: string) => {
    const leave = leaves.find(l => l.userId === userId && l.date === date);
    return leave?.status;
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className={`w-full max-w-lg rounded-2xl shadow-2xl ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'} overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">
              {format(parseISO(date), 'EEEE, dd MMMM yyyy')}
            </h2>
            <p className="text-blue-200 text-sm">Shift Assignment</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-lg transition-colors">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Current assignments */}
          <div>
            <h3 className={`text-sm font-semibold mb-3 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>Current Assignments</h3>
            <div className="space-y-2">
              {shifts.map(shift => {
                const members = dayRoster
                  .filter(r => r.shiftId === shift.id)
                  .map(r => ({ roster: r, user: users.find(u => u.id === r.userId) }));
                const isLow = members.length > 0 && members.length <= 2;

                return (
                  <div
                    key={shift.id}
                    className={`p-3 rounded-xl border-l-4 ${isLow ? 'bg-red-50 dark:bg-red-900/20' : darkMode ? 'bg-gray-700' : 'bg-gray-50'}`}
                    style={{ borderLeftColor: shift.color }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded text-white" style={{ backgroundColor: shift.color }}>
                        {shift.name}
                      </span>
                      {isLow && <span className="flex items-center gap-1 text-xs text-red-500 font-medium"><AlertTriangle className="w-3 h-3" />Low Strength</span>}
                    </div>
                    {members.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {members.map(({ roster: r, user }) => (
                          <div key={r.id} className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full ${darkMode ? 'bg-gray-600 text-gray-200' : 'bg-white border border-gray-200 text-gray-700'}`}>
                            {user?.name}
                            {isAdmin && (
                              <button
                                onClick={() => removeShift(r.id)}
                                className="text-red-400 hover:text-red-600 ml-0.5"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className={`text-xs italic ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>No assignments</p>
                    )}
                  </div>
                );
              })}
              {dayRoster.length === 0 && (
                <p className={`text-sm text-center py-4 italic ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                  No shifts assigned for this day
                </p>
              )}
            </div>
          </div>

          {/* Assign new */}
          {isAdmin && (
            <div className={`p-4 rounded-xl border ${darkMode ? 'border-gray-600 bg-gray-700/50' : 'border-blue-100 bg-blue-50'}`}>
              <h3 className={`text-sm font-semibold mb-3 flex items-center gap-2 ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                <UserPlus className="w-4 h-4 text-blue-500" /> Assign New Shift
              </h3>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <select
                  value={selectedUser}
                  onChange={e => setSelectedUser(e.target.value)}
                  className={`px-3 py-2 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-800'} focus:outline-none focus:ring-2 focus:ring-blue-400`}
                >
                  <option value="">Select User</option>
                  {activeUsers.map(user => {
                    const leaveStatus = getUserLeaveStatus(user.id);
                    return (
                      <option key={user.id} value={user.id} disabled={leaveStatus === 'approved'}>
                        {user.name} {leaveStatus === 'approved' ? '(On Leave)' : leaveStatus === 'pending' ? '(Leave Pending)' : ''}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={selectedShift}
                  onChange={e => setSelectedShift(e.target.value)}
                  className={`px-3 py-2 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-800'} focus:outline-none focus:ring-2 focus:ring-blue-400`}
                >
                  <option value="">Select Shift</option>
                  {shifts.map(shift => (
                    <option key={shift.id} value={shift.id}>{shift.name} – {shift.startTime}</option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleAssign}
                disabled={!selectedUser || !selectedShift}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
              >
                Assign Shift
              </button>
            </div>
          )}

          {/* Replicate Shifts */}
          {isAdmin && dayRoster.length > 0 && (
            <div className={`rounded-xl border overflow-hidden ${darkMode ? 'border-gray-600' : 'border-blue-100'}`}>
              <button
                onClick={() => setShowReplicate(!showReplicate)}
                className={`w-full flex items-center justify-between px-4 py-3 text-sm font-semibold transition-colors ${darkMode ? 'bg-gray-700/50 hover:bg-gray-700 text-gray-200' : 'bg-blue-50 hover:bg-blue-100 text-blue-800'}`}
              >
                <span className="flex items-center gap-2">
                  <Copy className="w-4 h-4 text-blue-500" />
                  Replicate Shifts to Other Days
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showReplicate ? 'rotate-180' : ''}`} />
              </button>

              {showReplicate && (
                <div className={`p-4 space-y-3 ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
                  {/* Quick select buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button onClick={selectAll} className="text-xs px-2.5 py-1 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-lg font-medium hover:bg-blue-200 transition-colors">
                      Select All
                    </button>
                    <button onClick={selectWeekdays} className="text-xs px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-lg font-medium hover:bg-indigo-200 transition-colors">
                      Weekdays Only
                    </button>
                    <button onClick={clearSelection} className="text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded-lg font-medium hover:bg-gray-200 transition-colors">
                      Clear
                    </button>
                    {selectedDates.length > 0 && (
                      <span className="text-xs px-2.5 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-lg font-medium">
                        {selectedDates.length} day{selectedDates.length !== 1 ? 's' : ''} selected
                      </span>
                    )}
                  </div>

                  {/* Day headers */}
                  <div className="grid grid-cols-7 text-center mb-1">
                    {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
                      <div key={d} className={`text-[10px] font-semibold py-0.5 ${d === 'Su' || d === 'Sa' ? 'text-red-400' : darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{d}</div>
                    ))}
                  </div>

                  {/* Day grid */}
                  <div className="grid grid-cols-7 gap-0.5">
                    {/* Leading empty cells */}
                    {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                      <div key={`e-${i}`} />
                    ))}
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const dayNum = i + 1;
                      const d = format(new Date(year, month, dayNum), 'yyyy-MM-dd');
                      const isCurrentDay = d === date;
                      const isSelected = selectedDates.includes(d);
                      const isWeekend = new Date(year, month, dayNum).getDay() === 0 || new Date(year, month, dayNum).getDay() === 6;
                      return (
                        <button
                          key={d}
                          disabled={isCurrentDay}
                          onClick={() => toggleDate(d)}
                          className={`
                            relative w-full aspect-square flex items-center justify-center rounded-lg text-xs font-medium transition-all
                            ${isCurrentDay ? 'bg-blue-600 text-white cursor-default opacity-80' : ''}
                            ${isSelected && !isCurrentDay ? 'bg-blue-500 text-white ring-2 ring-blue-300' : ''}
                            ${!isSelected && !isCurrentDay ? (isWeekend ? (darkMode ? 'text-red-400 hover:bg-gray-700' : 'text-red-400 hover:bg-red-50') : (darkMode ? 'text-gray-300 hover:bg-gray-700' : 'text-gray-700 hover:bg-gray-100')) : ''}
                          `}
                        >
                          {dayNum}
                          {isCurrentDay && <span className="absolute -top-1 -right-1 w-2 h-2 bg-yellow-400 rounded-full" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className={`text-[11px] ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    <span className="inline-block w-2 h-2 bg-blue-600 rounded-full mr-1" />Current day &nbsp;·&nbsp;
                    <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-1" />Selected &nbsp;·&nbsp; Existing shifts on target days will be replaced.
                  </div>

                  <button
                    onClick={handleCopy}
                    disabled={selectedDates.length === 0}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Shifts to {selectedDates.length > 0 ? `${selectedDates.length} Day${selectedDates.length !== 1 ? 's' : ''}` : 'Selected Days'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Leave indicators */}
          {approvedLeaves.length > 0 && (
            <div className="p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 rounded-xl">
              <p className="text-xs font-medium text-orange-700 dark:text-orange-300 mb-1">🏖️ On Approved Leave:</p>
              <div className="flex flex-wrap gap-1">
                {approvedLeaves.map(userId => {
                  const user = users.find(u => u.id === userId);
                  return (
                    <span key={userId} className="text-xs px-2 py-0.5 bg-orange-100 dark:bg-orange-800/40 text-orange-700 dark:text-orange-300 rounded-full">
                      {user?.name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RosterCalendar() {
  const {
    currentMonth, roster, shifts, users, leaves, darkMode,
    autoGenerateRoster, clearMonthRoster, bulkAssignMonth,
    currentUser
  } = useStore();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const isAdmin = currentUser?.role === 'admin';

  const monthStr = format(currentMonth, 'yyyy-MM');
  const daysInMonth = getDaysInMonth(currentMonth);
  const firstDayOfMonth = getDay(startOfMonth(currentMonth));
  const calendarDays: (number | null)[] = [];

  // Fill leading empty cells
  for (let i = 0; i < firstDayOfMonth; i++) calendarDays.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(d);
  // Fill trailing cells to complete grid
  while (calendarDays.length % 7 !== 0) calendarDays.push(null);

  const getDateStr = (day: number) =>
    format(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day), 'yyyy-MM-dd');

  const getDayShifts = (dateStr: string) => {
    return shifts.map(shift => {
      const members = roster
        .filter(r => r.date === dateStr && r.shiftId === shift.id)
        .map(r => ({ rosterId: r.id, user: users.find(u => u.id === r.userId) }))
        .filter(m => m.user !== undefined);
      return { shift, members };
    });
  };

  const hasApprovedLeave = (dateStr: string) =>
    leaves.some(l => l.date === dateStr && l.status === 'approved');

  const handleDayClick = (day: number) => {
    const dateStr = getDateStr(day);
    setSelectedDate(dateStr);
    setShowModal(true);
  };

  const handleDragStart = (e: React.DragEvent, rosterId: string) => {
    e.dataTransfer.setData('rosterId', rosterId);
    setDragging(rosterId);
  };

  const handleDrop = useCallback((e: React.DragEvent, day: number) => {
    e.preventDefault();
    const rosterId = e.dataTransfer.getData('rosterId');
    const newDate = getDateStr(day);
    const { moveShift } = useStore.getState();
    const entry = useStore.getState().roster.find(r => r.id === rosterId);
    if (entry && isAdmin) {
      moveShift(rosterId, entry.shiftId, newDate);
    }
    setDragOver(null);
  }, [currentMonth, isAdmin]);

  const shiftColorLight: Record<string, string> = {
    s1: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    s2: 'bg-amber-50 border-amber-200 text-amber-700',
    s3: 'bg-violet-50 border-violet-200 text-violet-700',
  };
  const shiftColorDark: Record<string, string> = {
    s1: 'bg-emerald-900/30 border-emerald-700/50 text-emerald-300',
    s2: 'bg-amber-900/30 border-amber-700/50 text-amber-300',
    s3: 'bg-violet-900/30 border-violet-700/50 text-violet-300',
  };

  return (
    <div className={`flex flex-col h-full ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      {/* Toolbar */}
      <div className={`px-4 py-3 border-b flex flex-wrap items-center gap-2 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-1.5">
          {/* Shift Legend */}
          {shifts.map(s => (
            <div key={s.id} className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium text-white" style={{ backgroundColor: s.color }}>
              <span>{s.name}</span>
            </div>
          ))}
          <div className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-500 text-white">
            <AlertTriangle className="w-3 h-3" />
            <span>Low ≤2</span>
          </div>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <button
              onClick={() => autoGenerateRoster(currentMonth)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" /> Auto Generate
            </button>
            <button
              onClick={() => bulkAssignMonth(currentMonth)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Bulk Assign
            </button>
            <button
              onClick={() => clearMonthRoster(currentMonth)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Month
            </button>
          </div>
        )}
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 overflow-auto p-4">
        {/* Day Headers */}
        <div className="grid grid-cols-7 mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className={`text-center text-xs font-semibold py-2 ${day === 'Sun' || day === 'Sat' ? 'text-red-400' : darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Days */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className={`rounded-xl min-h-[120px] ${darkMode ? 'bg-gray-800/30' : 'bg-gray-50/50'}`} />;
            }

            const dateStr = getDateStr(day);
            const dayShifts = getDayShifts(dateStr);
            const todayFlag = isToday(parseISO(dateStr));
            const hasLeave = hasApprovedLeave(dateStr);
            const isWeekend = idx % 7 === 0 || idx % 7 === 6;

            // Check for low strength shifts
            const hasLowStrength = dayShifts.some(ds => ds.members.length > 0 && ds.members.length <= 2);
            const totalAssigned = dayShifts.reduce((sum, ds) => sum + ds.members.length, 0); // eslint-disable-line @typescript-eslint/no-unused-vars

            return (
              <div
                key={dateStr}
                draggable={false}
                onDragOver={e => { e.preventDefault(); setDragOver(dateStr); }}
                onDragLeave={() => setDragOver(null)}
                onDrop={e => handleDrop(e, day)}
                onClick={() => handleDayClick(day)}
                className={`
                  relative rounded-xl border min-h-[120px] p-1.5 cursor-pointer transition-all duration-150 group
                  ${hasLowStrength ? (darkMode ? 'border-red-500/60 bg-red-900/10' : 'border-red-300 bg-red-50/80') : ''}
                  ${todayFlag ? (darkMode ? 'border-blue-500 bg-blue-900/20' : 'border-blue-400 bg-blue-50') : ''}
                  ${!hasLowStrength && !todayFlag ? (darkMode ? 'border-gray-700 bg-gray-800 hover:border-blue-500/50' : 'border-gray-200 bg-white hover:border-blue-300') : ''}
                  ${dragOver === dateStr ? 'ring-2 ring-blue-500 ring-offset-1' : ''}
                  ${isWeekend && !todayFlag && !hasLowStrength ? (darkMode ? 'bg-gray-800/60' : 'bg-slate-50') : ''}
                  hover:shadow-md
                `}
              >
                {/* Day Number */}
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full
                      ${todayFlag ? 'bg-blue-600 text-white' : isWeekend ? 'text-red-500' : darkMode ? 'text-gray-300' : 'text-gray-700'}
                    `}
                  >
                    {day}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {hasLeave && <span title="Leave approved" className="text-[9px]">🏖️</span>}
                    {hasLowStrength && <AlertTriangle className="w-3 h-3 text-red-500" />}
                    {isAdmin && (
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus className={`w-3.5 h-3.5 ${darkMode ? 'text-blue-400' : 'text-blue-500'}`} />
                      </span>
                    )}
                  </div>
                </div>

                {/* Shift Members */}
                <div className="space-y-0.5">
                  {dayShifts.map(({ shift, members }) => {
                    if (members.length === 0) return null;
                    const isLow = members.length <= 2;
                    const shiftColor = darkMode ? shiftColorDark[shift.id] : shiftColorLight[shift.id];

                    return (
                      <div
                        key={shift.id}
                        className={`rounded-md border px-1 py-0.5 ${isLow ? (darkMode ? 'bg-red-900/40 border-red-600/50' : 'bg-red-100 border-red-300') : shiftColor}`}
                      >
                        <div className="flex items-center gap-0.5 mb-0.5">
                          <span
                            className="text-[9px] font-bold px-1 rounded text-white leading-tight"
                            style={{ backgroundColor: shift.color }}
                          >
                            {shift.name}
                          </span>
                          {isLow && <AlertTriangle className="w-2.5 h-2.5 text-red-500" />}
                        </div>
                        <div className="flex flex-wrap gap-0.5">
                          {members.slice(0, 2).map(({ rosterId, user: member }) => (
                            <span
                              key={member!.id}
                              draggable={isAdmin}
                              onDragStart={e => { e.stopPropagation(); handleDragStart(e, rosterId); }}
                              onDragEnd={() => setDragging(null)}
                              className={`text-[9px] leading-tight font-medium truncate max-w-[50px] ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''} ${dragging === rosterId ? 'opacity-40' : ''}`}
                            >
                              {member!.name.split(' ')[0]}
                            </span>
                          ))}
                          {members.length > 2 && (
                            <span className="text-[9px] leading-tight opacity-70">+{members.length - 2}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Drag over indicator */}
                {dragOver === dateStr && (
                  <div className="absolute inset-0 bg-blue-500/10 rounded-xl border-2 border-dashed border-blue-500 flex items-center justify-center">
                    <span className="text-blue-500 text-xs font-medium">Drop here</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Assign Modal */}
      {showModal && selectedDate && (
        <AssignModal date={selectedDate} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
