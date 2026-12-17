import React from 'react';
import { useStore } from '../store/useStore';
import {
  Users, Calendar, LayoutDashboard, ClipboardList,
  Settings, FileText, LogOut, ChevronRight, Shield,
  Bell, User
} from 'lucide-react';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
  { id: 'roster', label: 'Roster Calendar', icon: Calendar, adminOnly: false },
  { id: 'team', label: 'Team View', icon: Users, adminOnly: false },
  { id: 'leaves', label: 'Leave Management', icon: ClipboardList, adminOnly: false },
  { id: 'users', label: 'User Management', icon: User, adminOnly: true },
  { id: 'audit', label: 'Audit Logs', icon: FileText, adminOnly: true },
  { id: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
] as const;

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}

export default function Sidebar({ collapsed, setCollapsed }: SidebarProps) {
  const { currentUser, activeView, setActiveView, logout, darkMode, notifications } = useStore();
  const unread = notifications.filter(n => !n.read).length;
  const isAdmin = currentUser?.role === 'admin';

  const visibleItems = navItems.filter(item => !item.adminOnly || isAdmin);

  return (
    <aside
      className={`${collapsed ? 'w-16' : 'w-64'} transition-all duration-300 flex flex-col
        ${darkMode
          ? 'bg-gray-900 border-gray-700 text-gray-100'
          : 'bg-slate-900 text-white'
        } border-r border-white/10 min-h-screen relative z-20`}
    >
      {/* Logo */}
      <div className={`flex items-center gap-3 p-4 border-b border-white/10 ${collapsed ? 'justify-center' : ''}`}>
        <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Users className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <div>
            <span className="font-bold text-sm text-white">TeamRoster</span>
            <span className="font-bold text-sm text-blue-400"> Pro</span>
            <div className="text-xs text-slate-400">Enterprise Edition</div>
          </div>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {visibleItems.map(item => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id as any)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150 group relative
                ${isActive
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                  : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }
                ${collapsed ? 'justify-center' : ''}
              `}
            >
              <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'}`} />
              {!collapsed && (
                <>
                  <span className="text-sm font-medium">{item.label}</span>
                  {item.id === 'leaves' && unread > 0 && (
                    <span className="ml-auto text-xs bg-red-500 text-white rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                      {unread}
                    </span>
                  )}
                  {isActive && <ChevronRight className="ml-auto w-4 h-4 opacity-70" />}
                </>
              )}
              {collapsed && item.id === 'leaves' && unread > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Admin Badge */}
      {!collapsed && isAdmin && (
        <div className="mx-3 mb-2 px-3 py-2 bg-blue-900/50 border border-blue-700/50 rounded-lg flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-400" />
          <span className="text-xs text-blue-300 font-medium">Admin Access</span>
        </div>
      )}

      {/* User info + Logout */}
      <div className="border-t border-white/10 p-3">
        {!collapsed ? (
          <div className="flex items-center gap-3 mb-2 px-1">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
              {currentUser?.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{currentUser?.name}</p>
              <p className="text-xs text-slate-400 capitalize">{currentUser?.role}</p>
            </div>
          </div>
        ) : (
          <div className="w-8 h-8 mx-auto mb-2 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-sm font-bold text-white">
            {currentUser?.name.charAt(0).toUpperCase()}
          </div>
        )}
        <button
          onClick={logout}
          title={collapsed ? 'Logout' : undefined}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:bg-red-500/20 hover:text-red-400 transition-all text-sm ${collapsed ? 'justify-center' : ''}`}
        >
          <LogOut className="w-4 h-4" />
          {!collapsed && 'Sign Out'}
        </button>
      </div>

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-slate-700 border border-slate-600 rounded-full flex items-center justify-center hover:bg-blue-600 transition-colors shadow-lg z-30"
      >
        <ChevronRight className={`w-3 h-3 text-white transition-transform ${collapsed ? '' : 'rotate-180'}`} />
      </button>
    </aside>
  );
}
