import React, { useState } from 'react';
import { useStore } from '../store/useStore';
import { MessageCircle, X, Send, Phone } from 'lucide-react';
import { generateRosterMessage, getWhatsAppLink } from '../utils/exportUtils';

export default function WhatsAppButton() {
  const { roster, users, shifts, currentMonth, darkMode } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  const [phone, setPhone] = useState('');

  const activeUsers = users.filter(u => u.status === 'active');

  const handleSend = (number: string) => {
    const message = generateRosterMessage(roster, users, shifts, currentMonth);
    const link = getWhatsAppLink(number, message);
    window.open(link, '_blank');
    setIsOpen(false);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {/* Popup */}
      {isOpen && (
        <div className={`w-72 rounded-2xl shadow-2xl border overflow-hidden ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
          <div className="bg-gradient-to-r from-green-500 to-emerald-600 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-white" />
              <span className="text-white font-semibold text-sm">Share via WhatsApp</span>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-white/80 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            <div>
              <label className={`block text-xs font-medium mb-1 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                Phone number (with country code)
              </label>
              <div className="flex gap-2">
                <div className={`flex items-center gap-1.5 flex-1 px-3 py-2 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600' : 'bg-gray-50 border-gray-200'}`}>
                  <Phone className={`w-3.5 h-3.5 ${darkMode ? 'text-gray-400' : 'text-gray-400'}`} />
                  <input
                    type="tel"
                    placeholder="91XXXXXXXXXX"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className={`bg-transparent outline-none flex-1 text-sm ${darkMode ? 'text-white placeholder-gray-500' : 'text-gray-800 placeholder-gray-400'}`}
                  />
                </div>
                <button
                  onClick={() => phone && handleSend(phone)}
                  disabled={!phone}
                  className="px-3 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className={`h-px ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`} />

            <div>
              <p className={`text-xs font-medium mb-2 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Quick send to team member:</p>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {activeUsers.map(user => (
                  <button
                    key={user.id}
                    onClick={() => handleSend('911234567890')} // Demo number
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-colors ${darkMode ? 'hover:bg-gray-700 text-gray-200' : 'hover:bg-green-50 text-gray-700'}`}
                  >
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-green-400 to-emerald-500 flex items-center justify-center text-xs text-white font-bold">
                      {user.name.charAt(0)}
                    </div>
                    {user.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-14 h-14 rounded-full bg-green-500 hover:bg-green-600 shadow-2xl shadow-green-500/40 flex items-center justify-center transition-all duration-200 ${isOpen ? 'rotate-90' : 'hover:scale-110'}`}
      >
        {isOpen
          ? <X className="w-6 h-6 text-white" />
          : <MessageCircle className="w-6 h-6 text-white" />
        }
      </button>

      {!isOpen && (
        <div className="flex items-center gap-2 bg-green-500 text-white px-3 py-1.5 rounded-full text-xs font-medium shadow-lg shadow-green-500/30 animate-bounce">
          Share Roster
        </div>
      )}
    </div>
  );
}
