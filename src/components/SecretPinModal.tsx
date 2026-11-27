import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import {
  DEFAULT_ADMIN_PIN,
  DEFAULT_DEVELOPER_PIN,
} from '../data/defaults';

const MAX_FAILED_ATTEMPTS = 5;
const COOLDOWN_MS = 15_000;

export type PinUnlockTarget = 'owner' | 'developer';

interface SecretPinModalProps {
  isOpen: boolean;
  adminPin?: string;
  developerPin?: string;
  onClose: () => void;
  onUnlock: (target: PinUnlockTarget) => void;
}

export function SecretPinModal({
  isOpen,
  adminPin = DEFAULT_ADMIN_PIN,
  developerPin = DEFAULT_DEVELOPER_PIN,
  onClose,
  onUnlock,
}: SecretPinModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntilMs, setLockedUntilMs] = useState(0);

  if (!isOpen) return null;

  const expectedAdminPin = (adminPin || DEFAULT_ADMIN_PIN).trim();
  const expectedDeveloperPin = (developerPin || DEFAULT_DEVELOPER_PIN).trim();

  const handleClose = () => {
    setPinInput('');
    setPinError('');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (now < lockedUntilMs) {
      const remainingSec = Math.ceil((lockedUntilMs - now) / 1000);
      setPinError(
        `অনেকবার ভুল পিন দেওয়া হয়েছে। ${remainingSec} সেকেন্ড পর আবার চেষ্টা করুন।`
      );
      return;
    }

    const cleaned = pinInput.trim();
    if (cleaned === expectedAdminPin) {
      setPinInput('');
      setPinError('');
      setFailedAttempts(0);
      setLockedUntilMs(0);
      onUnlock('owner');
      return;
    }
    if (cleaned === expectedDeveloperPin) {
      setPinInput('');
      setPinError('');
      setFailedAttempts(0);
      setLockedUntilMs(0);
      onUnlock('developer');
      return;
    }

    const nextAttempts = failedAttempts + 1;
    if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
      setFailedAttempts(0);
      setLockedUntilMs(now + COOLDOWN_MS);
      setPinError('অনেকবার ভুল পিন দেওয়া হয়েছে। ১৫ সেকেন্ড পর আবার চেষ্টা করুন।');
    } else {
      setFailedAttempts(nextAttempts);
      setPinError('ভুল পিন! সঠিক ৪ সংখ্যার পিন দিন।');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="secret-pin-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#120B18]/85 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#1C1226] rounded-3xl shadow-2xl overflow-hidden border border-[#F59E0B]/40 dark:border-purple-300/20 text-[#271033] dark:text-[#FEF9F0]">
        <div className="bg-gradient-to-r from-[#3B0764] via-[#581C87] to-[#6B21A8] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-[#F59E0B]/45">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#EA580C] to-[#F59E0B] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 id="secret-pin-title" className="text-base font-bold leading-tight">
                অ্যাক্সেস ভেরিফিকেশন
              </h2>
              <p className="text-xs text-[#E9D5FF]">
                প্রবেশ করতে ৪ সংখ্যার পিন দিন
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="বন্ধ করুন"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFF9EB] dark:bg-[#160D1F] border border-[#FDE68A] dark:border-purple-300/15 flex items-center justify-center mb-3">
              <Lock className="w-7 h-7 text-[#6B21A8] dark:text-[#FBBF24]" />
            </div>
            <p className="text-sm font-bold text-[#271033] dark:text-[#FEF9F0]">
              অ্যাডমিন / কন্ট্রোল পিন প্রবেশ করান
            </p>
          </div>

          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={6}
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value.replace(/\D/g, ''));
              setPinError('');
            }}
            placeholder="••••"
            autoFocus
            className="w-full min-h-[48px] text-center tracking-[0.4em] font-bold text-lg rounded-xl border border-[#FDE68A] dark:border-purple-300/20 bg-[#FFFDF7] dark:bg-[#160D1F] text-[#271033] dark:text-white placeholder:text-[#9682A3] dark:placeholder:text-[#867296] focus:bg-white dark:focus:bg-[#231531] focus:border-[#6B21A8] dark:focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#6B21A8]/20 dark:focus:ring-[#FBBF24]/20 tabular-nums"
          />

          {pinError && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400 text-center">
              {pinError}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#F59E0B] hover:from-[#C2410C] hover:to-[#D97706] active:scale-[0.99] text-white font-extrabold text-base shadow-[0_8px_20px_-6px_rgba(234,88,12,0.55)] transition-all cursor-pointer"
          >
            আনলক করুন
          </button>
        </form>
      </div>
    </div>
  );
}
