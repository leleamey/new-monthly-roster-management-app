import React, { useState } from 'react';
import { useStore } from '../store/useStore';

export default function ChangePassword({ askCurrent = false }: { askCurrent?: boolean }) {
  const changePassword = useStore(s => s.changePassword);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 10) { setMessage({ ok: false, text: 'Use at least 10 characters' }); return; }
    if (next !== repeat) { setMessage({ ok: false, text: 'The new passwords do not match' }); return; }
    setBusy(true);
    const result = await changePassword(next, askCurrent ? current : undefined);
    setBusy(false);
    setMessage({ ok: result.ok, text: result.ok ? 'Password changed. Other devices were signed out.' : result.error ?? 'Failed' });
    if (result.ok) { setCurrent(''); setNext(''); setRepeat(''); }
  };

  const field = (label: string, value: string, set: (v: string) => void, autoComplete: string) => (
    <input
      type="password" required aria-label={label} placeholder={label} value={value} autoComplete={autoComplete}
      onChange={e => { set(e.target.value); setMessage(null); }}
      className="w-full px-3 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
    />
  );

  return (
    <form onSubmit={submit} className="space-y-3">
      {askCurrent && field('Current password', current, setCurrent, 'current-password')}
      {field('New password (at least 10 characters)', next, setNext, 'new-password')}
      {field('Repeat new password', repeat, setRepeat, 'new-password')}
      {message && <p role="status" className={`text-sm ${message.ok ? 'text-green-600' : 'text-red-500'}`}>{message.text}</p>}
      <button type="submit" disabled={busy} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium">
        Save password
      </button>
    </form>
  );
}
