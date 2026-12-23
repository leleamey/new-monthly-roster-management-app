import { useEffect, useState } from 'react';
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
import { exportToExcel, exportToPDF, generateRosterMessage, getWhatsAppLink, getEmailLink } from './utils/exportUtils';
import { format } from 'date-fns';

export default function App() {
  const { authStage, activeView, darkMode, roster, users, shifts, currentMonth, refresh, errorToast } = useStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // The server owns the session: ask it on load, then keep this copy up to date
  useEffect(() => {
    refresh();
    const tick = () => {
      if (!document.hidden && useStore.getState().authStage === 'full') refresh();
    };
    const timer = setInterval(tick, 20000);
    window.addEventListener('focus', tick);
    return () => { clearInterval(timer); window.removeEventListener('focus', tick); };
  }, [refresh]);

  if (authStage === 'loading') return <div className="min-h-screen bg-blue-950" />;
  if (authStage !== 'full') return <Login />;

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
          <footer className={`py-4 text-center text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
            © {new Date().getFullYear()} TeamRoster Pro · Designed &amp; developed by{' '}
            <span className={`font-semibold italic ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>Amey Lele</span>
          </footer>
        </main>
      </div>

      {errorToast && (
        <div role="alert" className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-3 rounded-xl bg-red-600 text-white text-sm shadow-xl">
          {errorToast}
        </div>
      )}

      {/* WhatsApp Floating Button */}
      <WhatsAppButton />
    </div>
  );
}
