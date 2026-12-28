import React, { useState } from 'react';
import { AlertTriangle, Delete, Lock, ShieldCheck } from 'lucide-react';
import type { AppLanguage, RetailPinCredential, RetailTill } from '../../types/domain';
import { rText } from '../../lib/retailFlowConfig';
import { verifyCashierPinOnRegisteredDevice } from '../../lib/retailPinAuth';

interface Props {
  isOpen: boolean;
  lang: AppLanguage;
  till: RetailTill;
  currentDeviceFingerprint: string;
  credentials: RetailPinCredential[];
  idleLockedReason?: boolean;
  onUnlock: (matched: RetailPinCredential, updatedCredentials: RetailPinCredential[]) => void;
  onFailedAttempt: (updatedCredentials: RetailPinCredential[]) => void;
}

export const RetailPinLockModal: React.FC<Props> = ({
  isOpen,
  lang,
  till,
  currentDeviceFingerprint,
  credentials,
  idleLockedReason = false,
  onUnlock,
  onFailedAttempt
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const submitPin = (val: string) => {
    const res = verifyCashierPinOnRegisteredDevice({
      pin: val,
      till,
      currentDeviceFingerprint,
      credentials
    });
    if (res.ok) {
      setPin('');
      setError(null);
      onUnlock(res.matched, res.updatedCredentials);
    } else {
      setPin('');
      setError(res.error);
      onFailedAttempt(res.updatedCredentials);
    }
  };

  const tapDigit = (d: string) => {
    setError(null);
    const next = (pin + d).slice(0, 6);
    setPin(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cashier PIN Login"
      data-testid="retail-pin-lock-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 print:hidden"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
          <Lock className="h-6 w-6" />
        </div>
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            {idleLockedReason
              ? rText(lang, 'Till Locked (Idle Timeout)', 'काउंटर लॉक हो गया (Idle Lock)')
              : rText(lang, 'Cashier PIN Login', 'कैशियर PIN लॉगिन')}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {till.name} ({till.seriesPrefix}) • {rText(lang, 'Registered Device Verified', 'रजिस्टर्ड डिवाइस')}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-indigo-700">
            {rText(lang, 'Demo PINs: Owner 1234 • Cashier 1111', 'Demo PIN: Owner 1234 • Cashier 1111')}
          </p>
        </div>

        <input
          type="password"
          inputMode="numeric"
          data-testid="retail-pin-input"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="••••"
          className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 text-center font-mono text-2xl tracking-[0.5em] focus:border-indigo-600 focus:outline-none"
        />

        {error && (
          <p data-testid="retail-pin-error" className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`retail-pin-digit-${d}`}
              onClick={() => tapDigit(d)}
              className="min-h-[52px] rounded-xl border border-slate-200 bg-slate-50 text-lg font-extrabold text-slate-900 hover:bg-slate-100"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin((p) => p.slice(0, -1))}
            aria-label="Backspace"
            className="flex min-h-[52px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700"
          >
            <Delete className="h-5 w-5" />
          </button>
          <button
            type="button"
            data-testid="retail-pin-digit-0"
            onClick={() => tapDigit('0')}
            className="min-h-[52px] rounded-xl border border-slate-200 bg-slate-50 text-lg font-extrabold text-slate-900 hover:bg-slate-100"
          >
            0
          </button>
          <button
            type="button"
            data-testid="retail-pin-submit-btn"
            disabled={pin.length < 4}
            onClick={() => submitPin(pin)}
            className="flex min-h-[52px] items-center justify-center gap-1 rounded-xl bg-indigo-600 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>OK</span>
          </button>
        </div>
      </div>
    </div>
  );
};
