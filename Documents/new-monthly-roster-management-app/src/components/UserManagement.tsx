import React, { useState } from 'react';
import { useStore, User, Role } from '../store/useStore';
import {
  Plus, Edit2, Trash2, ToggleLeft, ToggleRight,
  Search, Shield, X, Mail, User as UserIcon, Check, KeyRound, Smartphone
} from 'lucide-react';

interface UserModalProps {
  user?: User;
  onClose: () => void;
  onTempPassword: (email: string, password: string) => void;
}

function UserModal({ user, onClose, onTempPassword }: UserModalProps) {
  const { addUser, updateUser, darkMode, users } = useStore();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [role, setRole] = useState<Role>(user?.role || 'user');
  const [status, setStatus] = useState<'active' | 'inactive'>(user?.status || 'active');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) { setError('Name and email are required'); return; }
    if (!email.includes('@')) { setError('Enter a valid email address'); return; }

    const duplicate = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.id !== user?.id);
    if (duplicate) { setError('A user with this email already exists'); return; }

    const result = user
      ? await updateUser(user.id, { name, email, role, status })
      : await addUser({ name, email, role, status });
    if (!result.ok) { setError(result.error ?? 'Could not save'); return; }
    onClose();
    if (result.tempPassword) onTempPassword(email, result.tempPassword);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className={`w-full max-w-md rounded-2xl shadow-2xl ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'} overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">{user ? 'Edit User' : 'Add New User'}</h2>
            <p className="text-blue-200 text-sm">{user ? 'Update user information' : 'Create a team member account'}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-lg"><X className="w-5 h-5 text-white" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
              <UserIcon className="w-4 h-4 inline mr-1" />Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter full name"
              required
              className={`w-full px-3 py-2.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-800'} focus:outline-none focus:ring-2 focus:ring-blue-400`}
            />
          </div>

          <div>
            <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
              <Mail className="w-4 h-4 inline mr-1" />Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="user@company.com"
              required
              className={`w-full px-3 py-2.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-500' : 'bg-white border-gray-200 text-gray-800'} focus:outline-none focus:ring-2 focus:ring-blue-400`}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                <Shield className="w-4 h-4 inline mr-1" />Role
              </label>
              <select
                value={role}
                onChange={e => setRole(e.target.value as Role)}
                className={`w-full px-3 py-2.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-800'} focus:outline-none focus:ring-2 focus:ring-blue-400`}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className={`block text-sm font-medium mb-1.5 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                Status
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as 'active' | 'inactive')}
                className={`w-full px-3 py-2.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-800'} focus:outline-none focus:ring-2 focus:ring-blue-400`}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {error && <p className="text-red-500 text-sm bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className={`flex-1 py-2.5 rounded-lg border text-sm font-medium ${darkMode ? 'border-gray-600 text-gray-300 hover:bg-gray-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              Cancel
            </button>
            <button type="submit" className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors">
              <Check className="w-4 h-4" />{user ? 'Update User' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UserManagement() {
  const { users, deleteUser, toggleUserStatus, resetPassword, resetTwoFactor, darkMode, roster, leaves, currentUser } = useStore();
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<User | undefined>();
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState<'all' | 'admin' | 'user'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const [temp, setTemp] = useState<{ email: string; password: string } | null>(null);
  const showTemp = (email: string, password: string) => setTemp({ email, password });

  const handleReset = async (user: User, kind: 'password' | '2fa') => {
    const what = kind === '2fa' ? '2FA and password' : 'password';
    if (!window.confirm(`Reset the ${what} for ${user.name}? They will be signed out and need a new temporary password.`)) return;
    const result = await (kind === '2fa' ? resetTwoFactor : resetPassword)(user.id);
    if (result.tempPassword) showTemp(user.email, result.tempPassword);
  };

  let filteredUsers = users
    .filter(u => u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()))
    .filter(u => filterRole === 'all' || u.role === filterRole)
    .filter(u => filterStatus === 'all' || u.status === filterStatus);

  const handleEdit = (user: User) => {
    setEditUser(user);
    setShowModal(true);
  };

  const handleDelete = (id: string) => {
    if (id === currentUser?.id) return; // cannot delete own account
    if (deleteConfirm === id) {
      deleteUser(id);
      setDeleteConfirm(null);
    } else {
      setDeleteConfirm(id);
      setTimeout(() => setDeleteConfirm(null), 3000);
    }
  };

  const getUserStats = (userId: string) => {
    const now = new Date();
    const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return {
      shifts: roster.filter(r => r.userId === userId && r.date.startsWith(monthStr)).length,
      leaves: leaves.filter(l => l.userId === userId && l.status !== 'rejected').length,
    };
  };

  return (
    <div className={`p-6 space-y-6 ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>User Management</h2>
          <p className={`text-sm mt-0.5 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            {users.filter(u => u.status === 'active').length} active · {users.filter(u => u.status === 'inactive').length} inactive · {users.length} total
          </p>
        </div>
        <button
          onClick={() => { setEditUser(undefined); setShowModal(true); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/30"
        >
          <Plus className="w-4 h-4" /> Add User
        </button>
      </div>

      {/* Filters */}
      <div className={`flex flex-wrap items-center gap-3 p-3 rounded-xl border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-50 border-gray-200'}`}>
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${darkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-200'}`}>
          <Search className={`w-4 h-4 ${darkMode ? 'text-gray-400' : 'text-gray-400'}`} />
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`bg-transparent text-sm outline-none w-40 ${darkMode ? 'text-gray-100 placeholder-gray-500' : 'text-gray-800 placeholder-gray-400'}`}
          />
        </div>
        <select
          value={filterRole}
          onChange={e => setFilterRole(e.target.value as any)}
          className={`px-3 py-1.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-700'}`}
        >
          <option value="all">All Roles</option>
          <option value="admin">Admin</option>
          <option value="user">User</option>
        </select>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value as any)}
          className={`px-3 py-1.5 rounded-lg border text-sm ${darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-200 text-gray-700'}`}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <span className={`ml-auto text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
          {filteredUsers.length} of {users.length} users
        </span>
      </div>

      {/* User Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredUsers.map(user => {
          const stats = getUserStats(user.id);
          const isDeleting = deleteConfirm === user.id;

          return (
            <div
              key={user.id}
              className={`rounded-xl border p-5 transition-all hover:shadow-md ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} ${user.status === 'inactive' ? 'opacity-70' : ''}`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`relative w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-lg font-bold text-white flex-shrink-0`}>
                    {user.name.charAt(0).toUpperCase()}
                    <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 ${darkMode ? 'border-gray-800' : 'border-white'} ${user.status === 'active' ? 'bg-green-500' : 'bg-gray-400'}`} />
                  </div>
                  <div>
                    <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{user.name}</h3>
                    <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'} flex items-center gap-1 mt-0.5`}>
                      <Mail className="w-3 h-3" />{user.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {user.role === 'admin' && (
                    <span className="flex items-center gap-0.5 px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 text-[10px] font-medium rounded-full">
                      <Shield className="w-2.5 h-2.5" />Admin
                    </span>
                  )}
                </div>
              </div>

              {/* Stats */}
              <div className={`grid grid-cols-2 gap-2 mb-4 p-3 rounded-lg ${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'}`}>
                <div className="text-center">
                  <div className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{stats.shifts}</div>
                  <div className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Shifts/Month</div>
                </div>
                <div className="text-center">
                  <div className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{stats.leaves}</div>
                  <div className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Leave Requests</div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleUserStatus(user.id)}
                  disabled={user.id === currentUser?.id}
                  title={user.id === currentUser?.id ? 'Cannot change your own status' : undefined}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${user.status === 'active' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-green-200' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200'}`}
                >
                  {user.status === 'active' ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                  {user.status === 'active' ? 'Active' : 'Inactive'}
                </button>
                <button
                  onClick={() => handleEdit(user)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium ${darkMode ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'} transition-colors`}
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => handleDelete(user.id)}
                  disabled={user.id === currentUser?.id}
                  title={user.id === currentUser?.id ? 'Cannot delete your own account' : undefined}
                  className={`ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${isDeleting ? 'bg-red-600 text-white' : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100'}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isDeleting ? 'Confirm?' : 'Delete'}
                </button>
              </div>
              {user.id !== currentUser?.id && (
                <div className="flex items-center gap-4 mt-3 text-xs">
                  <span className={user.twoFactorEnabled ? 'text-green-600' : 'text-orange-500'}>
                    {user.twoFactorEnabled ? '2FA on' : '2FA not set up yet'}
                  </span>
                  <button onClick={() => handleReset(user, 'password')} className="ml-auto text-blue-500 hover:underline">
                    <KeyRound className="w-3 h-3 inline mr-1" />Reset password
                  </button>
                  <button onClick={() => handleReset(user, '2fa')} className="text-blue-500 hover:underline">
                    <Smartphone className="w-3 h-3 inline mr-1" />Reset 2FA
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredUsers.length === 0 && (
        <div className={`text-center py-16 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
          <UserIcon className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-lg font-medium">No users found</p>
          <p className="text-sm mt-1">Try adjusting your filters or add a new user</p>
        </div>
      )}

      {showModal && (
        <UserModal
          user={editUser}
          onTempPassword={showTemp}
          onClose={() => { setShowModal(false); setEditUser(undefined); }}
        />
      )}

      {temp && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div role="dialog" className="w-full max-w-sm rounded-2xl bg-white text-gray-900 p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold">Temporary password</h3>
            <p className="text-sm text-gray-600">
              Give this to {temp.email}. It is shown only once. They will set up 2FA and choose their own password when they sign in.
            </p>
            <p className="font-mono text-center text-lg p-3 bg-gray-100 rounded-lg select-all">{temp.password}</p>
            <button onClick={() => setTemp(null)} className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium">I've copied it</button>
          </div>
        </div>
      )}
    </div>
  );
}
