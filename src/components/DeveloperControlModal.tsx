import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Gift,
  Loader2,
  LogIn,
  LogOut,
  Power,
  ShieldAlert,
  Truck,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  DEFAULT_DEVELOPER_CONTROL,
  isSubscriptionBlocked,
} from '../data/defaults';
import {
  SHOP_ID,
  isFirebaseConfigured,
  type CloudWriteResult,
} from '../firebase';
import type { CloudSyncStatus, DeveloperControlConfig } from '../types';
import { getTodayKey } from '../utils/bengali';

interface DeveloperControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  developerControl: DeveloperControlConfig;
  onSaveDeveloperControl: (
    nextControl: DeveloperControlConfig
  ) => Promise<CloudWriteResult | void> | void;
  onPushAllToCloud: () => Promise<CloudWriteResult | void> | void;
  adminUser: User | null;
  cloudStatus: CloudSyncStatus;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onNotify: (message: string) => void;
}

function addDaysToToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function DeveloperControlModal({
  isOpen,
  onClose,
  developerControl,
  onSaveDeveloperControl,
  onPushAllToCloud,
  adminUser,
  cloudStatus,
  onSignInGoogle,
  onSignOutGoogle,
  onNotify,
}: DeveloperControlModalProps) {
  const [draft, setDraft] = useState<DeveloperControlConfig>(developerControl);
  const [saving, setSaving] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const writeInFlightRef = useRef(false);
  const [cloudFeedback, setCloudFeedback] = useState<{
    type: 'saving' | 'success' | 'error';
    message: string;
    detail?: string;
  } | null>(null);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && (!wasOpenRef.current || !writeInFlightRef.current)) {
      setDraft(developerControl);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, developerControl]);

  useEffect(() => {
    if (!isOpen) {
      setCloudFeedback(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const todayKey = getTodayKey();
  const previewBlockState = isSubscriptionBlocked(draft, todayKey);

  const applyCloudResult = (res: CloudWriteResult | void) => {
    if (res && res.synced) {
      setCloudFeedback({
        type: 'success',
        message:
          '✅ ডেভেলপার সেটিংস ক্লাউডে সেভ হয়েছে — সব ফোনে আপডেট হয়েছে!',
      });
    } else if (res) {
      const friendlyDetail =
        res.reason === 'permission_denied'
          ? 'ক্লাউড অনুমতি পাওয়া যায়নি — অনুগ্রহ করে Google অ্যাকাউন্ট দিয়ে সাইন ইন করে আবার চেষ্টা করুন।'
          : res.reason === 'not_configured'
          ? 'ক্লাউড সংযোগ সক্রিয় নেই — পরিবর্তনটি এই ডিভাইসে সংরক্ষিত আছে।'
          : 'নেটওয়ার্ক সংযোগে সাময়িক সমস্যা হয়েছে — একটু পরে আবার চেষ্টা করুন।';
      setCloudFeedback({
        type: 'error',
        message: '⚠️ ক্লাউডে সেভ সম্পন্ন হয়নি (লোকাল সেভ আছে)',
        detail: friendlyDetail,
      });
    }
  };

  const buildCleanedControl = (
    source: DeveloperControlConfig
  ): DeveloperControlConfig => {
    const expiry = source.subscriptionExpiry.trim();
    const safeExpiry = /^\d{4}-\d{2}-\d{2}$/.test(expiry)
      ? expiry
      : developerControl.subscriptionExpiry ||
        DEFAULT_DEVELOPER_CONTROL.subscriptionExpiry;

    return {
      serviceActive: Boolean(source.serviceActive),
      subscriptionExpiry: safeExpiry,
      developerBrandName:
        source.developerBrandName.trim() ||
        DEFAULT_DEVELOPER_CONTROL.developerBrandName,
      developerWhatsapp:
        source.developerWhatsapp.replace(/\D/g, '') ||
        DEFAULT_DEVELOPER_CONTROL.developerWhatsapp,
      isHomeDeliveryEnabled:
        source.isHomeDeliveryEnabled === undefined
          ? true
          : Boolean(source.isHomeDeliveryEnabled),
      isSpinWheelEnabled:
        source.isSpinWheelEnabled === undefined
          ? true
          : Boolean(source.isSpinWheelEnabled),
    };
  };

  const handleToggleFeature = async (
    field: 'isHomeDeliveryEnabled' | 'isSpinWheelEnabled'
  ) => {
    if (writeInFlightRef.current) return;
    writeInFlightRef.current = true;
    const currentValue = draft[field] !== false;
    const nextValue = !currentValue;
    const nextDraft: DeveloperControlConfig = {
      ...draft,
      [field]: nextValue,
    };
    setDraft(nextDraft);

    const cleaned = buildCleanedControl(nextDraft);
    setSaving(true);
    setCloudFeedback({
      type: 'saving',
      message: '☁️ ফিচার সেটিংস Firestore ক্লাউডে সেভ হচ্ছে...',
    });
    try {
      const res = await onSaveDeveloperControl(cleaned);
      applyCloudResult(res);
      if (res && res.synced) {
        if (field === 'isHomeDeliveryEnabled') {
          onNotify(
            nextValue
              ? '✅ হোম ডেলিভারি চালু করা হয়েছে (সব ডিভাইসে লাইভ আপডেট হয়েছে)'
              : '⏸️ হোম ডেলিভারি বন্ধ করা হয়েছে — এখন শুধু টেবিল অর্ডার (Dine-In) চালু আছে'
          );
        } else {
          onNotify(
            nextValue
              ? '✅ স্পিন অ্যান্ড উইন অফার চালু করা হয়েছে (সব ডিভাইসে লাইভ)'
              : '🙈 স্পিন অ্যান্ড উইন অফার বন্ধ করা হয়েছে — গ্রাহক ও অ্যাডমিন প্যানেল থেকে লুকানো হয়েছে'
          );
        }
      }
    } catch {
      setCloudFeedback({
        type: 'error',
        message: '⚠️ ক্লাউডে সেভ সম্পন্ন হয়নি',
        detail: 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      });
    } finally {
      writeInFlightRef.current = false;
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (writeInFlightRef.current) return;
    const expiry = draft.subscriptionExpiry.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
      onNotify('সঠিক তারিখ ফরম্যাট দিন (YYYY-MM-DD)');
      return;
    }

    const cleaned = buildCleanedControl(draft);

    writeInFlightRef.current = true;
    setSaving(true);
    setCloudFeedback({
      type: 'saving',
      message: '☁️ ডেভেলপার সেটিংস Firestore ক্লাউডে সেভ হচ্ছে...',
    });
    try {
      const res = await onSaveDeveloperControl(cleaned);
      applyCloudResult(res);
    } catch {
      setCloudFeedback({
        type: 'error',
        message: '⚠️ ক্লাউডে সেভ সম্পন্ন হয়নি',
        detail: 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      });
    } finally {
      writeInFlightRef.current = false;
      setSaving(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await onSignInGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    try {
      await onSignOutGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePushAll = async () => {
    if (writeInFlightRef.current) return;
    writeInFlightRef.current = true;
    setPushing(true);
    setCloudFeedback({
      type: 'saving',
      message: '☁️ সব ডেটা Firestore ক্লাউডে পাবলিশ হচ্ছে...',
    });
    try {
      const res = await onPushAllToCloud();
      applyCloudResult(res);
    } catch {
      setCloudFeedback({
        type: 'error',
        message: '⚠️ ক্লাউডে পাবলিশ সম্পন্ন হয়নি',
        detail: 'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
      });
    } finally {
      writeInFlightRef.current = false;
      setPushing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-control-title"
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4 bg-[#11121a]/85 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#1a1b26] rounded-3xl shadow-2xl overflow-hidden border border-black/10 dark:border-white/15 max-h-[92vh] flex flex-col text-[#1d1e2c] dark:text-slate-100">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1d1e2c] via-[#26283b] to-[#1d1e2c] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#ff9f1c] text-[#1d1e2c] flex items-center justify-center shrink-0 shadow-sm">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="dev-control-title"
                className="text-base sm:text-lg font-bold leading-tight truncate"
              >
                Developer Control Panel (SaaS)
              </h2>
              <p className="text-xs text-white/75 truncate">
                Tenant: <span className="font-mono text-[#ffd166]">shops/{SHOP_ID}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Explicit Firestore Cloud Save Status Banner */}
        {cloudFeedback && (
          <div
            role={cloudFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`px-4 py-3 border-b text-xs sm:text-sm font-bold flex items-start justify-between gap-2 shrink-0 ${
              cloudFeedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
                : cloudFeedback.type === 'error'
                ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-500/40 text-[#b30322] dark:text-red-200'
                : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-500/35 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {cloudFeedback.type === 'saving' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              ) : cloudFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#d90429] dark:text-red-400" />
              )}
              <div className="min-w-0">
                <p className="leading-snug">{cloudFeedback.message}</p>
                {cloudFeedback.detail && (
                  <p className="mt-1 font-mono text-[11px] font-medium opacity-90 break-all">
                    Error: {cloudFeedback.detail}
                  </p>
                )}
              </div>
            </div>
            {cloudFeedback.type !== 'saving' && (
              <button
                type="button"
                onClick={() => setCloudFeedback(null)}
                aria-label="বিজ্ঞপ্তি বন্ধ করুন"
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* Firebase Cloud Sync Banner */}
          <div className="rounded-2xl bg-[#f4f5f7] dark:bg-[#141520] border border-slate-200 dark:border-white/10 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {isFirebaseConfigured && cloudStatus !== 'error' ? (
                  <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span className="text-xs font-bold text-[#1d1e2c] dark:text-slate-100">
                  {isFirebaseConfigured
                    ? adminUser
                      ? `☁️ Cloud Sync সক্রিয় (${adminUser.email})`
                      : `☁️ Direct Cloud Sync সক্রিয় (shops/${SHOP_ID}) — মোবাইল ও Vercel থেকে সরাসরি সেভ হবে`
                    : 'LocalStorage Fallback Mode (Firebase প্লেসহোল্ডার কী)'}
                </span>
              </div>

              {isFirebaseConfigured &&
                (adminUser ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleSignOut}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1f2130] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-[#d90429] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleSignIn}
                    className="px-3 py-1.5 rounded-lg bg-[#1d1e2c] dark:bg-[#ff9f1c] text-white dark:text-[#1d1e2c] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{authBusy ? 'লগইন হচ্ছে...' : 'Google Sign-In (ঐচ্ছিক)'}</span>
                  </button>
                ))}
            </div>

            {isFirebaseConfigured && (
              <button
                type="button"
                disabled={pushing || saving}
                onClick={handlePushAll}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {pushing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UploadCloud className="w-4 h-4" />
                )}
                <span>
                  {pushing
                    ? 'সিঙ্ক হচ্ছে...'
                    : `সব ডেটা Firestore (shops/${SHOP_ID})-এ এখনই পাবলিশ করুন`}
                </span>
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {/* 1. Service Status Toggle */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-[#f9fafb] dark:bg-[#141520] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Power
                      className={`w-4 h-4 shrink-0 ${
                        draft.serviceActive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#d90429]'
                      }`}
                    />
                    <h3 className="text-sm font-bold text-[#1d1e2c] dark:text-white">
                      Service Status (Active / Paused)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    OFF করলে সাথে সাথে সব গ্রাহকের ফোনে সার্ভিস বন্ধ স্ক্রিন দেখাবে।
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.serviceActive}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      serviceActive: !prev.serviceActive,
                    }))
                  }
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    draft.serviceActive ? 'bg-emerald-600' : 'bg-[#d90429]'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                      draft.serviceActive ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  লাইভ গ্রাহক স্ট্যাটাস:
                </span>
                <span
                  className={`font-bold px-2.5 py-0.5 rounded-md ${
                    previewBlockState.blocked
                      ? 'bg-red-100 dark:bg-red-500/20 text-[#d90429] dark:text-red-300'
                      : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {previewBlockState.blocked
                    ? previewBlockState.reason === 'paused'
                      ? '⛔ PAUSED (সার্ভিস বন্ধ)'
                      : '⚠️ EXPIRED (মেয়াদ শেষ)'
                    : '✅ ACTIVE (চলছে)'}
                </span>
              </div>
            </div>

            {/* 1B. Developer Master Feature Switches (Firestore Live Sync) */}
            <div className="rounded-2xl border-2 border-[#ff9f1c]/45 dark:border-[#ff9f1c]/30 bg-amber-50/40 dark:bg-[#141520] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#1d1e2c] dark:text-white">
                    🎛️ মাস্টার ফিচার সুইচ (Developer Only)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    সুইচ চাপলেই সরাসরি Firestore (shops/{SHOP_ID})-এ সেভ হয়ে সব ফোনে আপডেট হবে।
                  </p>
                </div>
              </div>

              {/* Switch A: Home Delivery ON/OFF */}
              <div
                className={`rounded-xl border p-3.5 transition-colors ${
                  draft.isHomeDeliveryEnabled !== false
                    ? 'bg-white dark:bg-[#1a1b26] border-emerald-300 dark:border-emerald-500/35'
                    : 'bg-white dark:bg-[#1a1b26] border-amber-300 dark:border-amber-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Truck
                        className={`w-4 h-4 shrink-0 ${
                          draft.isHomeDeliveryEnabled !== false
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      />
                      <span className="text-xs sm:text-sm font-bold text-[#1d1e2c] dark:text-white">
                        🚚 হোম ডেলিভারি ফিচার (Home Delivery ON / OFF)
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                          draft.isHomeDeliveryEnabled !== false
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#d90429] text-white'
                        }`}
                      >
                        {draft.isHomeDeliveryEnabled !== false ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {draft.isHomeDeliveryEnabled !== false
                        ? 'চালু আছে: গ্রাহকরা টেবিল অর্ডার (Dine-In) ও হোম ডেলিভারি দুটোই করতে পারবেন।'
                        : 'বন্ধ আছে: অর্ডার ফর্ম স্বয়ংক্রিয়ভাবে শুধুমাত্র হোটেলে বসে টেবিল অর্ডার (Dine-In)-এ লক থাকবে।'}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={draft.isHomeDeliveryEnabled !== false}
                    aria-label="হোম ডেলিভারি ফিচার চালু বা বন্ধ করুন"
                    disabled={saving || pushing}
                    onClick={() => handleToggleFeature('isHomeDeliveryEnabled')}
                    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                      draft.isHomeDeliveryEnabled !== false
                        ? 'bg-emerald-600'
                        : 'bg-slate-400 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                        draft.isHomeDeliveryEnabled !== false
                          ? 'translate-x-7'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Switch B: Spin & Win Wheel ON/OFF */}
              <div
                className={`rounded-xl border p-3.5 transition-colors ${
                  draft.isSpinWheelEnabled !== false
                    ? 'bg-white dark:bg-[#1a1b26] border-emerald-300 dark:border-emerald-500/35'
                    : 'bg-white dark:bg-[#1a1b26] border-slate-300 dark:border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Gift
                        className={`w-4 h-4 shrink-0 ${
                          draft.isSpinWheelEnabled !== false
                            ? 'text-[#d90429] dark:text-[#ff9f1c]'
                            : 'text-slate-400'
                        }`}
                      />
                      <span className="text-xs sm:text-sm font-bold text-[#1d1e2c] dark:text-white">
                        🎡 স্পিন অ্যান্ড উইন অফার (Spin & Win Wheel ON / OFF)
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${
                          draft.isSpinWheelEnabled !== false
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-500 text-white'
                        }`}
                      >
                        {draft.isSpinWheelEnabled !== false ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {draft.isSpinWheelEnabled !== false
                        ? 'চালু আছে: গ্রাহকরা স্পিন হুইল ঘুরিয়ে অফার জিততে পারবেন এবং অ্যাডমিন প্যানেলে স্পিন সেটিংস দেখাবে।'
                        : 'বন্ধ আছে: ফ্লোটিং স্পিন আইকন, হুইল, ডিসকাউন্ট ব্যাজ ও অ্যাডমিন স্পিন ট্যাব সম্পূর্ণ লুকানো থাকবে।'}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={draft.isSpinWheelEnabled !== false}
                    aria-label="স্পিন অ্যান্ড উইন অফার চালু বা বন্ধ করুন"
                    disabled={saving || pushing}
                    onClick={() => handleToggleFeature('isSpinWheelEnabled')}
                    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                      draft.isSpinWheelEnabled !== false
                        ? 'bg-emerald-600'
                        : 'bg-slate-400 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                        draft.isSpinWheelEnabled !== false
                          ? 'translate-x-7'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* 2. Subscription Expiry Date */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-[#f9fafb] dark:bg-[#141520] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#d90429] dark:text-[#ff9f1c]" />
                <label
                  htmlFor="sub-expiry-date"
                  className="text-sm font-bold text-[#1d1e2c] dark:text-white"
                >
                  Subscription Expiry Date (YYYY-MM-DD)
                </label>
              </div>

              <input
                id="sub-expiry-date"
                type="date"
                value={draft.subscriptionExpiry}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    subscriptionExpiry: e.target.value,
                  }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1b26] text-[#1d1e2c] dark:text-white text-sm font-semibold tabular-nums focus:border-[#d90429] focus:outline-none"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      serviceActive: true,
                      subscriptionExpiry: addDaysToToday(30),
                    }))
                  }
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1f2130] border border-slate-200 dark:border-white/10 text-xs font-bold text-[#1d1e2c] dark:text-slate-200 hover:border-[#ff9f1c] cursor-pointer"
                >
                  +৩০ দিন (১ মাস)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      serviceActive: true,
                      subscriptionExpiry: addDaysToToday(365),
                    }))
                  }
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1f2130] border border-slate-200 dark:border-white/10 text-xs font-bold text-[#1d1e2c] dark:text-slate-200 hover:border-[#ff9f1c] cursor-pointer"
                >
                  +১ বছর
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      subscriptionExpiry: addDaysToToday(-1),
                    }))
                  }
                  className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs font-bold text-[#d90429] dark:text-red-300 cursor-pointer"
                >
                  মেয়াদ শেষ টেস্ট করুন
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                আজকের তারিখ: <span className="font-mono font-semibold">{todayKey}</span>
              </p>
            </div>

            {/* 3. Developer Brand Name & WhatsApp */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1d1e2c] dark:text-slate-200 mb-1.5">
                  Developer Brand Name (ফুটারে দেখাবে)
                </label>
                <input
                  type="text"
                  value={draft.developerBrandName}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      developerBrandName: e.target.value,
                    }))
                  }
                  placeholder="যেমন: Soumdip Digital"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-[#f9fafb] dark:bg-[#141520] text-[#1d1e2c] dark:text-white text-sm focus:bg-white dark:focus:bg-[#1f2130] focus:border-[#d90429] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1d1e2c] dark:text-slate-200 mb-1.5">
                  Developer WhatsApp Number (কান্ট্রি কোড সহ)
                </label>
                <input
                  type="tel"
                  value={draft.developerWhatsapp}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      developerWhatsapp: e.target.value,
                    }))
                  }
                  placeholder="918649853354"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-[#f9fafb] dark:bg-[#141520] text-[#1d1e2c] dark:text-white text-sm tabular-nums focus:bg-white dark:focus:bg-[#1f2130] focus:border-[#d90429] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || pushing}
              className="w-full min-h-[48px] rounded-xl bg-[#d90429] hover:bg-[#b30322] disabled:opacity-60 text-white font-bold text-base shadow-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check className="w-5 h-5" />
              <span>
                {saving
                  ? 'সেভ ও সিঙ্ক হচ্ছে...'
                  : 'ডেভেলপার কন্ট্রোল সেভ করুন'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
