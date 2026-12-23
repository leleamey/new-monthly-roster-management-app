import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { format } from 'date-fns';
import { FileText, Filter, Search, Activity } from 'lucide-react';

const actionColors: Record<string, string> = {
  USER_LOGIN: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  USER_LOGOUT: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  USER_CREATED: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  USER_UPDATED: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  USER_DELETED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  USER_STATUS_CHANGED: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  SHIFT_ASSIGNED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  SHIFT_REMOVED: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  SHIFT_MOVED: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  ROSTER_CREATED: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  BULK_ROSTER_CREATED: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  AUTO_ROSTER_GENERATED: 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400',
  ROSTER_CLEARED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  LEAVE_APPLIED: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  LEAVE_REVIEWED: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400',
};

const actionIcons: Record<string, string> = {
  USER_LOGIN: '🔐',
  USER_LOGOUT: '🚪',
  USER_CREATED: '👤',
  USER_UPDATED: '✏️',
  USER_DELETED: '🗑️',
  USER_STATUS_CHANGED: '🔄',
  SHIFT_ASSIGNED: '📋',
  SHIFT_REMOVED: '❌',
  SHIFT_MOVED: '↕️',
  ROSTER_CREATED: '📅',
  BULK_ROSTER_CREATED: '📊',
  AUTO_ROSTER_GENERATED: '🤖',
  ROSTER_CLEARED: '🧹',
  LEAVE_APPLIED: '🏖️',
  LEAVE_REVIEWED: '✅',
};

export default function AuditLogs() {
  const { auditLogs, users, darkMode } = useStore();
  const [search, setSearch] = useState('');
  const [filterAction, setFilterAction] = useState('all');

  const actionTypes = [...new Set(auditLogs.map(l => l.action))];

  let filtered = auditLogs
    .filter(log => {
      const user = users.find(u => u.id === log.userId);
      return (
        log.details.toLowerCase().includes(search.toLowerCase()) ||
        (user?.name || '').toLowerCase().includes(search.toLowerCase()) ||
        log.action.toLowerCase().includes(search.toLowerCase())
      );
    })
    .filter(log => filterAction === 'all' || log.action === filterAction);

  const actionCategories = [
    { label: 'All', value: 'all' },
    { label: 'Auth', value: 'USER_LOGIN' },
    { label: 'Roster', value: 'SHIFT_ASSIGNED' },
    { label: 'Auto', value: 'AUTO_ROSTER_GENERATED' },
    { label: 'Leaves', value: 'LEAVE_APPLIED' },
    { label: 'Users', value: 'USER_CREATED' },
  ];

  return (
    <div className={`p-6 space-y-6 ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Audit Logs</h2>
          <p className={`text-sm mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            Complete activity trail – {auditLogs.length} events recorded
          </p>
        </div>
        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl ${darkMode ? 'bg-gray-800 border border-gray-700' : 'bg-green-50 border border-green-200'}`}>
          <Activity className="w-4 h-4 text-green-500" />
          <span className="text-sm font-medium text-green-600">Live Tracking</span>
        </div>
      </div>

      {/* Filters */}
      <div className={`flex flex-wrap items-center gap-3 p-3 rounded-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-200'}`}>
          <Search className="w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search logs..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`bg-transparent text-sm outline-none w-44 ${darkMode ? 'text-gray-100 placeholder-gray-500' : 'text-gray-800'}`}
          />
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {actionCategories.map(cat => (
            <button
              key={cat.value}
              onClick={() => setFilterAction(cat.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filterAction === cat.value ? 'bg-blue-600 text-white' : darkMode ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <span className={`ml-auto text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
          {filtered.length} events
        </span>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Login Events', value: auditLogs.filter(l => l.action.includes('LOGIN')).length, emoji: '🔐', color: 'blue' },
          { label: 'Roster Changes', value: auditLogs.filter(l => l.action.includes('SHIFT') || l.action.includes('ROSTER')).length, emoji: '📅', color: 'green' },
          { label: 'Leave Events', value: auditLogs.filter(l => l.action.includes('LEAVE')).length, emoji: '🏖️', color: 'amber' },
          { label: 'User Changes', value: auditLogs.filter(l => l.action.includes('USER')).length, emoji: '👤', color: 'purple' },
        ].map(stat => (
          <div key={stat.label} className={`rounded-xl border p-4 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
            <div className="text-2xl mb-1">{stat.emoji}</div>
            <div className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{stat.value}</div>
            <div className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Log Timeline */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className={`text-center py-16 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No audit logs found</p>
          </div>
        ) : (
          filtered.map((log, idx) => {
            const user = users.find(u => u.id === log.userId);
            const colorClass = actionColors[log.action] || 'bg-gray-100 text-gray-600';
            const icon = actionIcons[log.action] || '📌';
            const isFirst = idx === 0;

            return (
              <div
                key={log.id}
                className={`flex items-start gap-4 p-4 rounded-xl border transition-all hover:shadow-sm ${darkMode ? 'bg-gray-800 border-gray-700 hover:border-gray-600' : 'bg-white border-gray-200 hover:border-gray-300'}`}
              >
                {/* Icon */}
                <div className="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center text-base bg-gray-100 dark:bg-gray-700">
                  {icon}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${colorClass}`}>
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    {isFirst && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-500 text-white animate-pulse">
                        LATEST
                      </span>
                    )}
                  </div>
                  <p className={`text-sm mt-1 ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>{log.details}</p>
                  <div className={`flex items-center gap-3 mt-1.5 text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                    <span>👤 {user?.name || 'System'}</span>
                    <span>·</span>
                    <span>🕐 {format(new Date(log.timestamp), 'dd MMM yyyy, HH:mm:ss')}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
