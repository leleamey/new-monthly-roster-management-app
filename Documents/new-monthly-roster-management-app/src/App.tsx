import { useState } from 'react';
import { useStore } from './store/useStore';
import Login from './components/Login';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import RosterCalendar from './components/RosterCalendar';
import TeamView from './components/TeamView';
import LeaveManagement from './components/LeaveManagement';
import UserManagement from './components/UserManagement';
import AuditLogs from './components/AuditLogs';
import Settings from './components/Settings';
import WhatsAppButton from './components/WhatsAppButton';
import TwoFactorSetup from './components/TwoFactorSetup';
import { exportToExcel, exportToPDF, generateRosterMessage, getWhatsAppLink, getEmailLink } from './utils/exportUtils';
import { format } from 'date-fns';

export default function App() {
  const { isAuthenticated, activeView, darkMode, roster, users, shifts, currentMonth, currentUser } = useStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [skip2FASetup, setSkip2FASetup] = useState(false);

  if (!isAuthenticated) {
    return <Login />;
  }

  // Admin users who haven't set up 2FA yet → prompt them to set it up
  const needs2FASetup =
    !skip2FASetup &&
    currentUser?.role === 'admin' &&
    !currentUser?.twoFactorEnabled;

  if (needs2FASetup) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${darkMode ? 'bg-gray-900' : 'bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900'}`}>
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <p className="text-blue-300 text-sm">Logged in as <strong className="text-white">{currentUser?.name}</strong></p>
            <h2 className="text-2xl font-bold text-white mt-1">Secure Your Account</h2>
            <p className="text-blue-300/70 text-sm mt-1">Set up two-factor authentication to protect admin access</p>
          </div>
          <TwoFactorSetup inline onClose={() => setSkip2FASetup(true)} onDone={() => setSkip2FASetup(false)} />
          <button
            onClick={() => setSkip2FASetup(true)}
            className="w-full mt-3 py-2 text-blue-300/50 hover:text-blue-200 text-sm transition-colors"
          >
            Skip for now (not recommended)
          </button>
        </div>
      </div>
    );
  }

  const handleExcelExport = () => {
    exportToExcel(roster, users, shifts, currentMonth);
  };

  const handlePdfExport = () => {
    exportToPDF(roster, users, shifts, currentMonth);
  };

  const handleShareWhatsapp = () => {
    const message = generateRosterMessage(roster, users, shifts, currentMonth);
    const link = getWhatsAppLink('911234567890', message);
    window.open(link, '_blank');
  };

  const handleShareEmail = () => {
    const subject = `Team Roster – ${format(currentMonth, 'MMMM yyyy')}`;
    const body = generateRosterMessage(roster, users, shifts, currentMonth);
    window.location.href = getEmailLink(subject, body);
  };

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <Dashboard />;
      case 'roster': return <RosterCalendar />;
      case 'team': return <TeamView />;
      case 'leaves': return <LeaveManagement />;
      case 'users': return <UserManagement />;
      case 'audit': return <AuditLogs />;
      case 'settings': return <Settings />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className={`flex h-screen overflow-hidden ${darkMode ? 'dark bg-gray-900' : 'bg-gray-100'}`}>
      {/* Sidebar */}
      <Sidebar collapsed={sidebarCollapsed} setCollapsed={setSidebarCollapsed} />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onExcelExport={handleExcelExport}
          onPdfExport={handlePdfExport}
          onShareWhatsapp={handleShareWhatsapp}
          onShareEmail={handleShareEmail}
        />

        {/* Page Content */}
        <main className={`flex-1 overflow-auto ${darkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
          {renderView()}
        </main>
      </div>

      {/* WhatsApp Floating Button */}
      <WhatsAppButton />
    </div>
  );
}
