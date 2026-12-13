import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Lock, Mail, ShieldCheck, X } from 'lucide-react';
import {
  ensureUserProfile,
  mapFirebaseAuthError,
  normalizeIranPhone,
  registerWithEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebaseAuth';
import { DigiVcardLogo } from './DigiVcardLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
  reasonMessage?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
  reasonMessage,
}) => {
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [optionalPhone, setOptionalPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setError(null);
      setInfo(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const user =
        emailMode === 'login'
          ? await signInWithEmail(email, password)
          : await registerWithEmail(email, password, displayName);
      if (emailMode === 'register' && optionalPhone.trim()) {
        await ensureUserProfile(user, {
          phoneNumber: normalizeIranPhone(optionalPhone),
        });
      }
      onAuthenticated(user);
      onClose();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('لطفاً ابتدا نشانی ایمیل خود را وارد کنید.');
      return;
    }
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setInfo('لینک بازیابی رمز عبور به ایمیل شما ارسال شد.');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const user = await signInWithGoogle();
      onAuthenticated(user);
      onClose();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="ورود یا ثبت‌نام در DigiVcard"
    >
      <div className="glass-surface w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <DigiVcardLogo size="md" showWordmark={false} className="mt-0.5 shrink-0" />
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-zinc-50">
                ورود یا ساخت حساب کاربری
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
                {reasonMessage ||
                  'برای ذخیره دائمی کارت‌ها، آپلود تصاویر و دسترسی به آمار بازدید وارد شوید.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="glass-btn w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-zinc-300 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Login / Register Toggle */}
        <div className="glass-well-sm grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setEmailMode('login');
              setError(null);
              setInfo(null);
            }}
            className={`px-3 py-2.5 min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
              emailMode === 'login'
                ? 'glass-segment-active text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            ورود به حساب
          </button>
          <button
            type="button"
            onClick={() => {
              setEmailMode('register');
              setError(null);
              setInfo(null);
            }}
            className={`px-3 py-2.5 min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
              emailMode === 'register'
                ? 'glass-segment-active text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            ثبت‌نام جدید
          </button>
        </div>

        {error && (
          <div className="glass-well-sm p-3 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-medium leading-relaxed">
            {error}
          </div>
        )}

        {info && (
          <div className="glass-well-sm p-3 rounded-xl text-teal-800 dark:text-cyan-200 text-xs font-medium leading-relaxed">
            {info}
          </div>
        )}

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {emailMode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  نام و نام خانوادگی
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="مثلاً سارا محمدی"
                  className="glass-input w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm text-slate-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  شماره موبایل (اختیاری)
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={optionalPhone}
                  onChange={(e) => setOptionalPhone(e.target.value)}
                  placeholder="09123456789"
                  className="glass-input w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-left text-sm text-slate-900 dark:text-zinc-100"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
              ایمیل
            </label>
            <input
              type="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="glass-input w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-left text-sm text-slate-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                رمز عبور
              </label>
              {emailMode === 'login' && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 hover:text-teal-700 dark:hover:text-cyan-300"
                >
                  فراموشی رمز عبور
                </button>
              )}
            </div>
            <input
              type="password"
              dir="ltr"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="glass-input w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-left text-sm text-slate-900 dark:text-zinc-100"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="glass-btn-primary w-full px-4 py-3 min-h-[46px] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            {busy
              ? 'در حال ارتباط...'
              : emailMode === 'login'
              ? 'ورود به حساب'
              : 'ساخت حساب کاربری'}
          </button>
        </form>

        {/* Divider + Google Popup */}
        <div className="relative flex items-center py-1">
          <div className="glass-divider flex-grow" />
          <span className="mx-3 text-[11px] text-slate-500 dark:text-zinc-400">یا</span>
          <div className="glass-divider flex-grow" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="glass-btn w-full px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-cyan-300" />
          ورود سریع با حساب گوگل
        </button>
      </div>
    </div>
  );
};
