import { useEffect, useState } from 'react';
import { useStore, REQUIRE_2FA } from './store/useStore';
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
import { exportToExcel, exportToPDF, generateRosterMessage, getWhatsAppLink, getEmailLink } from './utils/exportUtils';
import { format } from 'date-fns';

export default function App() {
  const { isAuthenticated, activeView, darkMode, roster, users, shifts, currentMonth, currentUser, logout } = useStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const missing2FA = REQUIRE_2FA && isAuthenticated && !currentUser?.twoFactorEnabled;

  // Defence in depth: kill any session that somehow exists without 2FA
  useEffect(() => {
    if (missing2FA) logout();
  }, [missing2FA, logout]);

  if (!isAuthenticated || missing2FA) {
    return <Login />;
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
