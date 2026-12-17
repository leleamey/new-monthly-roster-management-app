import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { format, addMonths, subMonths } from 'date-fns';
import {
  ChevronLeft, ChevronRight, Bell, Moon, Sun,
  Search, Download, Share2
} from 'lucide-react';

interface HeaderProps {
  onExcelExport: () => void;
  onPdfExport: () => void;
  onShareWhatsapp: () => void;
  onShareEmail: () => void;
}

export default function Header({ onExcelExport, onPdfExport, onShareWhatsapp, onShareEmail }: HeaderProps) {
  const {
    currentUser, currentMonth, setCurrentMonth, darkMode, toggleDarkMode,
    activeView, notifications, markNotificationsRead
  } = useStore();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const unread = notifications.filter(n => !n.read).length;

  const viewLabels: Record<string, string> = {
    dashboard: 'Dashboard',
    roster: 'Roster Calendar',
    team: 'Team View',
    leaves: 'Leave Management',
    users: 'User Management',
    audit: 'Audit Logs',
    settings: 'Settings',
  };

  const notifColors: Record<string, string> = {
    info: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    success: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    warning: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    error: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  };

  return (
    <header className={`h-14 flex items-center justify-between px-4 border-b ${darkMode ? 'bg-gray-900 border-gray-700 text-white' : 'bg-white border-gray-200'} relative z-10`}>
      {/* Left: Title + Month Nav */}
      <div className="flex items-center gap-4">
        <div>
          <h2 className={`font-semibold text-sm ${darkMode ? 'text-white' : 'text-gray-900'}`}>
            {viewLabels[activeView] || 'Dashboard'}
          </h2>
          <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            Welcome back, {currentUser?.name}
          </p>
        </div>

        {(activeView === 'roster' || activeView === 'team' || activeView === 'dashboard') && (
          <div className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border ml-4 ${darkMode ? 'border-gray-600 bg-gray-800' : 'border-gray-200 bg-gray-50'}`}>
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className={`p-0.5 rounded hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className={`text-sm font-medium w-32 text-center ${darkMode ? 'text-white' : 'text-gray-800'}`}>
              {format(currentMonth, 'MMMM yyyy')}
            </span>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className={`p-0.5 rounded hover:bg-blue-100 dark:hover:bg-blue-900 transition-colors ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {/* Export */}
        <div className="relative">
          <button
            onClick={() => setShowExportMenu(!showExportMenu)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${darkMode ? 'bg-blue-700 hover:bg-blue-600 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          {showExportMenu && (
            <div className={`absolute right-0 top-full mt-1 w-40 rounded-xl shadow-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} z-50 py-1`}>
              <button
                onClick={() => { onExcelExport(); setShowExportMenu(false); }}
                className={`w-full text-left px-4 py-2 text-sm hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}
              >
                📊 Excel (.xlsx)
              </button>
              <button
                onClick={() => { onPdfExport(); setShowExportMenu(false); }}
                className={`w-full text-left px-4 py-2 text-sm hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}
              >
                📄 PDF
              </button>
            </div>
          )}
        </div>

        {/* Share */}
        <div className="relative group">
          <button
            onClick={onShareWhatsapp}
            title="Share via WhatsApp"
            className={`p-2 rounded-lg transition-colors ${darkMode ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-100 text-gray-600'}`}
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>

        {/* Dark Mode */}
        <button
          onClick={toggleDarkMode}
          className={`p-2 rounded-lg transition-colors ${darkMode ? 'hover:bg-gray-700 text-yellow-400' : 'hover:bg-gray-100 text-gray-600'}`}
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setShowNotifications(!showNotifications); markNotificationsRead(); }}
            className={`relative p-2 rounded-lg transition-colors ${darkMode ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-100 text-gray-600'}`}
          >
            <Bell className="w-4 h-4" />
            {unread > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] rounded-full flex items-center justify-center font-bold">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className={`absolute right-0 top-full mt-1 w-80 rounded-xl shadow-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} z-50`}>
              <div className={`px-4 py-3 border-b ${darkMode ? 'border-gray-700' : 'border-gray-100'}`}>
                <h3 className={`font-semibold text-sm ${darkMode ? 'text-white' : 'text-gray-900'}`}>Notifications</h3>
              </div>
              <div className="max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className={`text-center py-8 text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>No notifications</p>
                ) : (
                  notifications.slice(0, 10).map(n => (
                    <div key={n.id} className={`px-4 py-3 border-b last:border-b-0 ${darkMode ? 'border-gray-700' : 'border-gray-50'}`}>
                      <div className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium mb-1 ${notifColors[n.type]}`}>
                        {n.type.toUpperCase()}
                      </div>
                      <p className={`text-xs ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{n.message}</p>
                      <p className={`text-[10px] mt-0.5 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                        {format(new Date(n.timestamp), 'HH:mm, dd MMM')}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar */}
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-sm font-bold text-white cursor-pointer">
          {currentUser?.name.charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  );
}
