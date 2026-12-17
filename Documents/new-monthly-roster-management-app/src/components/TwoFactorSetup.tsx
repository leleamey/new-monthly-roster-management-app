import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useStore } from '../store/useStore';
import { ShieldCheck, Copy, CheckCircle, X, Smartphone, KeyRound } from 'lucide-react';

interface Props {
  onClose: () => void;
  onDone?: () => void;
  inline?: boolean;
}

type Step = 'scan' | 'verify' | 'done';

export default function TwoFactorSetup({ onClose, onDone, inline = false }: Props) {
  const { darkMode, initSetupTwoFactor, confirmSetupTwoFactor } = useStore();
  const [step, setStep] = useState<Step>('scan');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualSecret, setManualSecret] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const data = initSetupTwoFactor();
    if (!data) return;
    setManualSecret(data.secret);
    QRCode.toDataURL(data.qrUri, { width: 220, margin: 2 })
      .then(url => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, []);

  const handleVerify = () => {
    setError('');
    if (token.replace(/\s/g, '').length !== 6) {
      setError('Enter the 6-digit code from your authenticator app');
      return;
    }
    const ok = confirmSetupTwoFactor(token.replace(/\s/g, ''));
    if (ok) {
      setStep('done');
      onDone?.();
    } else {
      setError('Invalid code — make sure your phone clock is accurate and try again');
      setToken('');
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(manualSecret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const card = `rounded-2xl border p-6 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`;
  const text = darkMode ? 'text-gray-100' : 'text-gray-900';
  const sub = darkMode ? 'text-gray-400' : 'text-gray-500';

  const inner = (
    <div className={`w-full max-w-md rounded-2xl shadow-2xl border ${darkMode ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-100 dark:bg-blue-900/40 rounded-xl flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className={`font-semibold ${text}`}>Enable Two-Factor Authentication</h3>
              <p className={`text-xs ${sub}`}>Step {step === 'scan' ? '1' : step === 'verify' ? '2' : '3'} of 3</p>
            </div>
          </div>
          <button onClick={onClose} className={`p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 ${sub}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {step === 'scan' && (
            <>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">1</div>
                <p className={`text-sm ${sub}`}>
                  Open <strong className={text}>Google Authenticator</strong>, <strong className={text}>Authy</strong>, or any TOTP app and scan the QR code below.
                </p>
              </div>

              {qrDataUrl ? (
                <div className="flex justify-center">
                  <div className={`p-3 rounded-2xl border-2 ${darkMode ? 'border-gray-600 bg-white' : 'border-gray-200'}`}>
                    <img src={qrDataUrl} alt="2FA QR Code" className="w-48 h-48" />
                  </div>
                </div>
              ) : (
                <div className="flex justify-center">
                  <div className={`w-48 h-48 rounded-2xl border-2 border-dashed flex items-center justify-center ${darkMode ? 'border-gray-600' : 'border-gray-300'}`}>
                    <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  </div>
                </div>
              )}

              <div>
                <p className={`text-xs font-medium mb-2 ${sub}`}>
                  <Smartphone className="w-3.5 h-3.5 inline mr-1" />
                  Can't scan? Enter this key manually:
                </p>
                <div className={`flex items-center gap-2 p-3 rounded-xl border font-mono text-xs break-all ${darkMode ? 'bg-gray-800 border-gray-600 text-gray-300' : 'bg-gray-50 border-gray-200 text-gray-700'}`}>
                  <span className="flex-1 select-all">{manualSecret}</span>
                  <button onClick={handleCopy} className="flex-shrink-0 text-blue-500 hover:text-blue-400 transition-colors">
                    {copied ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <p className={`text-xs mt-1.5 ${sub}`}>Account type: Time-based (TOTP) · Period: 30s · Digits: 6</p>
              </div>

              <button
                onClick={() => setStep('verify')}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition-colors"
              >
                I've scanned the QR code →
              </button>
            </>
          )}

          {step === 'verify' && (
            <>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">2</div>
                <p className={`text-sm ${sub}`}>
                  Enter the <strong className={text}>6-digit code</strong> shown in your authenticator app to verify setup.
                </p>
              </div>

              <div>
                <label className={`block text-sm font-medium mb-2 ${text}`}>
                  <KeyRound className="w-4 h-4 inline mr-1" />
                  Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={token}
                  onChange={e => { setToken(e.target.value.replace(/\D/g, '')); setError(''); }}
                  onKeyDown={e => e.key === 'Enter' && handleVerify()}
                  placeholder="000000"
                  autoFocus
                  className={`w-full px-4 py-4 text-center text-3xl font-mono tracking-[0.5em] rounded-xl border-2 transition-colors focus:outline-none ${
                    error
                      ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                      : 'border-gray-200 dark:border-gray-600 focus:border-blue-500'
                  } ${darkMode ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'}`}
                />
                {error && (
                  <p className="text-red-500 text-xs mt-2">{error}</p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setStep('scan')}
                  className={`flex-1 py-3 rounded-xl border font-medium transition-colors ${darkMode ? 'border-gray-600 text-gray-300 hover:bg-gray-700' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}
                >
                  ← Back
                </button>
                <button
                  onClick={handleVerify}
                  disabled={token.length < 6}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors"
                >
                  Verify & Enable
                </button>
              </div>
            </>
          )}

          {step === 'done' && (
            <>
              <div className="text-center py-4">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
                </div>
                <h4 className={`text-lg font-bold mb-2 ${text}`}>2FA Enabled!</h4>
                <p className={`text-sm ${sub}`}>
                  Your account is now protected with two-factor authentication.
                  You'll need your authenticator app every time you log in.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-full py-3 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-xl transition-colors"
              >
                Done
              </button>
            </>
          )}
        </div>
    </div>
  );

  if (inline) return inner;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      {inner}
    </div>
  );
}
