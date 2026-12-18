import React, { useRef, useState } from 'react';
import { useStore } from '../store/useStore';
import TwoFactorSetup from './TwoFactorSetup';
import { Shield, Eye, EyeOff, Users, ChevronRight, KeyRound, ArrowLeft } from 'lucide-react';

type Step = 'credentials' | 'otp' | 'setup';

export default function Login() {
  const login = useStore(s => s.login);
  const verifyLoginOtp = useStore(s => s.verifyLoginOtp);
  const cancelPendingLogin = useStore(s => s.cancelPendingLogin);

  const [step, setStep] = useState<Step>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const otpRef = useRef<HTMLInputElement>(null);

  const quickLogins = [
    { label: 'Admin', email: 'admin@teamroster.com', role: 'Full Access' },
    { label: 'Amey', email: 'amey@teamroster.com', role: 'Admin' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    await new Promise(r => setTimeout(r, 500));
    const result = login(email, password);
    if (result === 'twofa') {
      setStep('otp');
      setTimeout(() => otpRef.current?.focus(), 100);
    } else if (result === 'setup') {
      setStep('setup');
    } else if (!result) {
      setError('Invalid email or password.');
    }
    setLoading(false);
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    await new Promise(r => setTimeout(r, 300));
    const ok = verifyLoginOtp(otp.replace(/\s/g, ''));
    if (!ok) {
      setError('Incorrect code. Check your authenticator app and try again.');
      setOtp('');
    }
    setLoading(false);
  };

  const quickLogin = (qEmail: string) => {
    setEmail(qEmail);
    setPassword('pass123');
  };

  const bg = (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-500 rounded-full opacity-10 blur-3xl" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-indigo-500 rounded-full opacity-10 blur-3xl" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-600 rounded-full opacity-5 blur-3xl" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
      {bg}

      <div className="relative w-full max-w-md">
        {/* Logo & Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500 rounded-2xl shadow-2xl mb-4">
            <Users className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">TeamRoster Pro</h1>
          <p className="text-blue-300 mt-1 text-sm">Enterprise Shift Management Platform</p>
        </div>

        {/* ── Step 1: Credentials ── */}
        {step === 'credentials' && (
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 shadow-2xl p-8">
            <h2 className="text-xl font-semibold text-white mb-6">Sign In to Continue</h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-blue-200 mb-1.5">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-blue-300/60 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-blue-200 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full px-4 py-3 pr-12 bg-white/10 border border-white/20 rounded-xl text-white placeholder-blue-300/60 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-300 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-500/20 border border-red-400/30 rounded-xl p-3 text-red-200 text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>Sign In <ChevronRight className="w-4 h-4" /></>
                )}
              </button>
            </form>

            {/* Quick Login */}
            <div className="mt-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 h-px bg-white/20" />
                <span className="text-blue-300/60 text-xs">Quick Login (Demo)</span>
                <div className="flex-1 h-px bg-white/20" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {quickLogins.map(ql => (
                  <button
                    key={ql.email}
                    onClick={() => quickLogin(ql.email)}
                    className="p-2.5 bg-white/5 hover:bg-white/15 border border-white/10 rounded-xl transition-all text-center group"
                  >
                    <div className="text-sm font-medium text-white group-hover:text-blue-200">{ql.label}</div>
                    <div className="text-xs text-blue-300/60">{ql.role}</div>
                  </button>
                ))}
              </div>
              <p className="text-center text-blue-300/50 text-xs mt-3">
                Click to fill credentials, then click Sign In
              </p>
            </div>
          </div>
        )}

        {/* ── Step 2: OTP ── */}
        {step === 'otp' && (
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 shadow-2xl p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-blue-500/30 rounded-xl flex items-center justify-center">
                <KeyRound className="w-5 h-5 text-blue-200" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">Two-Factor Authentication</h2>
                <p className="text-blue-300/70 text-xs">Open your authenticator app</p>
              </div>
            </div>

            <form onSubmit={handleOtpSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-blue-200 mb-2">6-digit verification code</label>
                <input
                  ref={otpRef}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={e => { setOtp(e.target.value.replace(/\D/g, '')); setError(''); }}
                  placeholder="000000"
                  className="w-full px-4 py-4 text-center text-3xl font-mono tracking-[0.5em] bg-white/10 border border-white/20 rounded-xl text-white placeholder-blue-300/30 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all"
                />
                <p className="text-blue-300/50 text-xs mt-2 text-center">
                  Code refreshes every 30 seconds
                </p>
              </div>

              {error && (
                <div className="bg-red-500/20 border border-red-400/30 rounded-xl p-3 text-red-200 text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className="w-full py-3 bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>Verify Code <ChevronRight className="w-4 h-4" /></>
                )}
              </button>

              <button
                type="button"
                onClick={() => { cancelPendingLogin(); setStep('credentials'); setOtp(''); setError(''); }}
                className="w-full py-2.5 text-blue-300/70 hover:text-blue-200 text-sm flex items-center justify-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to login
              </button>
            </form>
          </div>
        )}

        {/* ── Step 2b: Mandatory 2FA enrolment (cannot be skipped) ── */}
        {step === 'setup' && (
          <div>
            <div className="text-center mb-4">
              <h2 className="text-xl font-semibold text-white">Two-factor authentication required</h2>
              <p className="text-blue-300/70 text-sm mt-1">
                Your organisation requires 2FA for every account. Set it up to finish signing in.
              </p>
            </div>
            <TwoFactorSetup
              inline
              onClose={() => {
                cancelPendingLogin();
                setStep('credentials');
                setPassword('');
              }}
            />
          </div>
        )}

        {/* Security badge */}
        <div className="flex items-center justify-center gap-2 mt-6 text-blue-300/50 text-xs">
          <Shield className="w-3.5 h-3.5" />
          <span>TOTP 2FA • Enterprise Grade</span>
        </div>
      </div>
    </div>
  );
}
