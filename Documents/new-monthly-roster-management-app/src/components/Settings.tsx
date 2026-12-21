import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { format } from 'date-fns';
import {
  Settings as SettingsIcon, Moon, Sun, Clock, Users,
  MessageCircle, Mail, Phone, Send, Download, ExternalLink,
  ShieldCheck, KeyRound
} from 'lucide-react';
import { getWhatsAppLink, getEmailLink, generateRosterMessage, exportToPDF } from '../utils/exportUtils';
import ChangePassword from './ChangePassword';

export default function Settings() {
  const { darkMode, toggleDarkMode, shifts, users, roster, currentMonth } = useStore();
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [selectedWhatsappUser, setSelectedWhatsappUser] = useState('');
  const [minStrength, setMinStrength] = useState(3);

  const activeUsers = users.filter(u => u.status === 'active');

  const handleWhatsAppShare = () => {
    const message = generateRosterMessage(roster, users, shifts, currentMonth);
    const numberToUse = whatsappNumber || '911234567890';
    const link = getWhatsAppLink(numberToUse, message);
    window.open(link, '_blank');
  };

  const handleEmailShare = async () => {
    const subject = `Team Roster – ${format(currentMonth, 'MMMM yyyy')}`;
    const body = generateRosterMessage(roster, users, shifts, currentMonth);
    const link = getEmailLink(subject, body);
    window.location.href = link;
  };

  const handleDownloadPDF = () => {
    exportToPDF(roster, users, shifts, currentMonth);
  };

  return (
    <div className={`p-6 space-y-6 max-w-4xl ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      <div>
        <h2 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Settings & Configuration</h2>
        <p className={`text-sm mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
          Configure system preferences and integrations
        </p>
      </div>

      {/* Appearance */}
      <div className={`rounded-2xl border p-6 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
            {darkMode ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-indigo-600" />}
          </div>
          <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Appearance</h3>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className={`text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Dark Mode</p>
            <p className={`text-xs mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              Switch between light and dark themes
            </p>
          </div>
          <button
            onClick={toggleDarkMode}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${darkMode ? 'bg-blue-600' : 'bg-gray-300'}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${darkMode ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
      </div>

      {/* Account security */}
      <div className={`rounded-2xl border p-6 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-green-100 dark:bg-green-900/30">
            <ShieldCheck className="w-4 h-4 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Two-Factor Authentication</h3>
            <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
              Mandatory for every account and checked by the server. Lost your phone? Ask another admin to reset your 2FA.
            </p>
          </div>
        </div>
        <h4 className={`text-sm font-medium mb-3 ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>
          <KeyRound className="w-4 h-4 inline mr-1" /> Change password
        </h4>
        <div className="max-w-sm"><ChangePassword askCurrent /></div>
      </div>

      {/* Shift Configuration */}
      <div className={`rounded-2xl border p-6 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center">
            <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Shift Configuration</h3>
        </div>
        <div className="space-y-4">
          {shifts.map(shift => (
            <div key={shift.id} className={`flex items-center gap-4 p-4 rounded-xl ${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'}`}>
              <div className="w-3 h-10 rounded-full" style={{ backgroundColor: shift.color }} />
              <div className="flex-1">
                <p className={`font-medium ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                  {shift.name} – {shift.label}
                </p>
                <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                  {shift.startTime} – {shift.endTime}
                </p>
              </div>
              <div className="text-right">
                <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Color</p>
                <div className="w-8 h-8 rounded-lg mt-1 shadow-inner" style={{ backgroundColor: shift.color }} />
              </div>
            </div>
          ))}

          <div className={`flex items-center justify-between p-4 rounded-xl ${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'}`}>
            <div>
              <p className={`font-medium ${darkMode ? 'text-white' : 'text-gray-800'}`}>Minimum Shift Strength</p>
              <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Alert if shift members fall below this count</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setMinStrength(Math.max(1, minStrength - 1))} className={`w-8 h-8 rounded-lg font-bold ${darkMode ? 'bg-gray-600 text-white' : 'bg-gray-200 text-gray-700'}`}>-</button>
              <span className={`w-8 text-center font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{minStrength}</span>
              <button onClick={() => setMinStrength(minStrength + 1)} className={`w-8 h-8 rounded-lg font-bold ${darkMode ? 'bg-gray-600 text-white' : 'bg-gray-200 text-gray-700'}`}>+</button>
            </div>
          </div>
        </div>
      </div>

      {/* WhatsApp Integration */}
      <div className={`rounded-2xl border p-6 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
          </div>
          <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>WhatsApp Integration</h3>
        </div>

        <div className="space-y-4">
          <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
            Share roster via WhatsApp. Enter a phone number or select a team member.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                <Phone className="w-4 h-4 inline mr-1" />Phone Number (with country code)
              </label>
              <input
                type="tel"
                value={whatsappNumber}
                onChange={e => setWhatsappNumber(e.target.value)}
                placeholder="e.g., 911234567890"
                className={`w-full px-3 py-2.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-500' : 'bg-white border-gray-200'} focus:outline-none focus:ring-2 focus:ring-green-400`}
              />
            </div>
            <div>
              <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                <Users className="w-4 h-4 inline mr-1" />Or Select Team Member
              </label>
              <select
                value={selectedWhatsappUser}
                onChange={e => setSelectedWhatsappUser(e.target.value)}
                className={`w-full px-3 py-2.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200'} focus:outline-none focus:ring-2 focus:ring-green-400`}
              >
                <option value="">Select member...</option>
                {activeUsers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          </div>

          <button
            onClick={handleWhatsAppShare}
            className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-medium transition-colors"
          >
            <Send className="w-4 h-4" /> Send Roster via WhatsApp
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </button>

          <p className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'} flex items-center gap-1`}>
            ℹ️ Opens WhatsApp Web with pre-filled roster message (first week preview)
          </p>
        </div>
      </div>

      {/* Email Integration */}
      <div className={`rounded-2xl border p-6 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
            <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Email Sharing</h3>
        </div>

        <div className="space-y-4">
          <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
            Share roster via default email client with pre-filled subject and roster details.
          </p>
          <div className={`p-4 rounded-xl ${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'}`}>
            <p className={`text-xs font-medium mb-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Subject Preview:</p>
            <p className={`text-sm ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>
              Team Roster – {format(currentMonth, 'MMMM yyyy')}
            </p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <button
              onClick={handleEmailShare}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <Mail className="w-4 h-4" /> Open Email Client
            </button>
            <button
              onClick={handleDownloadPDF}
              className="flex items-center gap-2 px-5 py-2.5 bg-gray-700 dark:bg-gray-600 hover:bg-gray-600 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4" /> Download PDF First
            </button>
          </div>
        </div>
      </div>

      {/* System Info */}
      <div className={`rounded-2xl border p-6 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-8 h-8 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center">
            <SettingsIcon className="w-4 h-4 text-gray-600 dark:text-gray-400" />
          </div>
          <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>System Information</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Version', value: '2.0.0' },
            { label: 'Total Users', value: users.length },
            { label: 'Active Shifts', value: shifts.length },
            { label: 'Roster Entries', value: roster.length },
          ].map(info => (
            <div key={info.label} className={`p-3 rounded-xl ${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'} text-center`}>
              <p className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{info.value}</p>
              <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{info.label}</p>
            </div>
          ))}
        </div>
        <div className={`mt-4 p-3 rounded-xl text-xs ${darkMode ? 'bg-gray-700/50 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
          <p className="font-medium mb-1">Deployment Guide (Ubuntu + Nginx)</p>
          <code className="font-mono text-[10px] block">
            {`npm run build → dist/ folder
nginx root /var/www/teamroster/dist;
proxy_pass http://localhost:3001 (API)`}
          </code>
        </div>
      </div>

    </div>
  );
}
