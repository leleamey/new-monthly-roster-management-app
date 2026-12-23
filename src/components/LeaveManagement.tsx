import React, { useState } from 'react';
import { useStore, LeaveRequest } from '../store/useStore';
import { format, parseISO } from 'date-fns';
import {
  Plus, CheckCircle, XCircle, Clock, Filter,
  X, Calendar, MessageSquare, User
} from 'lucide-react';

interface ApplyLeaveModalProps {
  onClose: () => void;
}

function ApplyLeaveModal({ onClose }: ApplyLeaveModalProps) {
  const { applyLeave, currentUser, darkMode, leaves } = useStore();
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !reason.trim()) { setError('Please fill all fields'); return; }

    // Check duplicate
    const existing = leaves.find(l => l.userId === currentUser!.id && l.date === date && l.status !== 'rejected');
    if (existing) { setError('You already have a leave request for this date'); return; }

    const result = await applyLeave(date, reason.trim());
    if (!result.ok) { setError(result.error ?? 'Request failed'); return; }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className={`w-full max-w-md rounded-2xl shadow-2xl ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'} overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Apply for Leave</h2>
            <p className="text-amber-100 text-sm">Submit a leave request</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-lg"><X className="w-5 h-5 text-white" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
              <Calendar className="w-4 h-4 inline mr-1" />Leave Date
            </label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              required
              className={`w-full px-3 py-2.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-800'} focus:outline-none focus:ring-2 focus:ring-amber-400`}
            />
          </div>
          <div>
            <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
              <MessageSquare className="w-4 h-4 inline mr-1" />Reason for Leave
            </label>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Briefly explain the reason..."
              required
              rows={3}
              className={`w-full px-3 py-2.5 rounded-lg border text-sm resize-none ${darkMode ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-800 placeholder-gray-400'} focus:outline-none focus:ring-2 focus:ring-amber-400`}
            />
          </div>
          {error && <p className="text-red-500 text-sm bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">{error}</p>}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className={`flex-1 py-2.5 rounded-lg border text-sm font-medium ${darkMode ? 'border-gray-600 text-gray-300 hover:bg-gray-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              Cancel
            </button>
            <button type="submit" className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-sm font-medium transition-colors">
              Submit Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function LeaveManagement() {
  const { leaves, users, currentUser, reviewLeave, darkMode } = useStore();
  const isAdmin = currentUser?.role === 'admin';
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [filterUser, setFilterUser] = useState('all');

  let displayedLeaves = isAdmin ? leaves : leaves.filter(l => l.userId === currentUser?.id);

  if (filterStatus !== 'all') displayedLeaves = displayedLeaves.filter(l => l.status === filterStatus);
  if (filterUser !== 'all') displayedLeaves = displayedLeaves.filter(l => l.userId === filterUser);

  // Sort by date desc
  displayedLeaves = [...displayedLeaves].sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());

  const statusConfig = {
    pending: { label: 'Pending', icon: Clock, bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-400' },
    approved: { label: 'Approved', icon: CheckCircle, bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-400', dot: 'bg-green-500' },
    rejected: { label: 'Rejected', icon: XCircle, bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', dot: 'bg-red-500' },
  };

  const counts = {
    all: (isAdmin ? leaves : leaves.filter(l => l.userId === currentUser?.id)).length,
    pending: (isAdmin ? leaves : leaves.filter(l => l.userId === currentUser?.id)).filter(l => l.status === 'pending').length,
    approved: (isAdmin ? leaves : leaves.filter(l => l.userId === currentUser?.id)).filter(l => l.status === 'approved').length,
    rejected: (isAdmin ? leaves : leaves.filter(l => l.userId === currentUser?.id)).filter(l => l.status === 'rejected').length,
  };

  return (
    <div className={`p-6 space-y-6 ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
            {isAdmin ? 'Leave Management' : 'My Leave Requests'}
          </h2>
          <p className={`text-sm mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            {isAdmin ? 'Review and manage team leave requests' : 'Track and manage your leave requests'}
          </p>
        </div>
        <button
          onClick={() => setShowApplyModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-amber-500/30"
        >
          <Plus className="w-4 h-4" /> Apply for Leave
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(['all', 'pending', 'approved', 'rejected'] as const).map(status => {
          const isActive = filterStatus === status;
          const cfg = status !== 'all' ? statusConfig[status] : null;
          return (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`p-4 rounded-xl border text-left transition-all ${isActive ? 'ring-2 ring-blue-500' : ''} ${darkMode ? 'bg-gray-800 border-gray-700 hover:border-gray-500' : 'bg-white border-gray-200 hover:border-gray-300'}`}
            >
              {cfg && <div className={`w-2 h-2 rounded-full mb-2 ${cfg.dot}`} />}
              <div className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{counts[status]}</div>
              <div className={`text-xs capitalize mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                {status === 'all' ? 'Total Requests' : cfg?.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className={`flex flex-wrap items-center gap-3 p-3 rounded-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
        <Filter className={`w-4 h-4 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`} />
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
            className={`px-3 py-1.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-700'}`}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          {isAdmin && (
            <select
              value={filterUser}
              onChange={e => setFilterUser(e.target.value)}
              className={`px-3 py-1.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-700'}`}
            >
              <option value="all">All Members</option>
              {users.filter(u => u.status === 'active').map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          )}
        </div>
        <span className={`ml-auto text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
          Showing {displayedLeaves.length} request{displayedLeaves.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Leave Cards */}
      <div className="space-y-3">
        {displayedLeaves.length === 0 ? (
          <div className={`text-center py-16 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
            <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-lg font-medium">No leave requests found</p>
            <p className="text-sm mt-1">Apply for leave using the button above</p>
          </div>
        ) : (
          displayedLeaves.map(leave => {
            const user = users.find(u => u.id === leave.userId);
            const cfg = statusConfig[leave.status];
            const Icon = cfg.icon;
            const reviewer = users.find(u => u.id === leave.reviewedBy);

            return (
              <div
                key={leave.id}
                className={`rounded-xl border p-5 transition-all hover:shadow-md ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    {/* Avatar */}
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                      {user?.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{user?.name}</h3>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
                          <Icon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Leave Date</p>
                          <p className={`text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                            📅 {format(parseISO(leave.date), 'dd MMMM yyyy (EEE)')}
                          </p>
                        </div>
                        <div>
                          <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Applied On</p>
                          <p className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            {format(new Date(leave.appliedAt), 'dd MMM, HH:mm')}
                          </p>
                        </div>
                        {leave.reviewedAt && (
                          <div>
                            <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                              {leave.status === 'approved' ? 'Approved' : 'Rejected'} by
                            </p>
                            <p className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                              {reviewer?.name || 'Admin'} · {format(new Date(leave.reviewedAt), 'dd MMM')}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className={`mt-2 p-2.5 rounded-lg text-sm ${darkMode ? 'bg-gray-700/50 text-gray-300' : 'bg-gray-50 text-gray-700'}`}>
                        <span className={`text-xs font-medium mr-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Reason:</span>
                        {leave.reason}
                      </div>
                    </div>
                  </div>

                  {/* Admin Actions */}
                  {isAdmin && leave.status === 'pending' && (
                    <div className="flex flex-col gap-2 flex-shrink-0">
                      <button
                        onClick={() => reviewLeave(leave.id, 'approved')}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-medium transition-colors"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => reviewLeave(leave.id, 'rejected')}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {showApplyModal && <ApplyLeaveModal onClose={() => setShowApplyModal(false)} />}
    </div>
  );
}
