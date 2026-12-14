import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Link2,
  Lock,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ensureUserProfile,
  isDuplicateEmailAuthError,
  isPasswordUserVerified,
  mapFirebaseAuthError,
  normalizeIranPhone,
  refreshAuthenticatedUser,
  registerWithEmail,
  resendCurrentUserVerification,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  verifyEmailWithActionLinkOrCode,
} from '../lib/firebaseAuth';
import { auth } from '../lib/firebase';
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
  const [showPassword, setShowPassword] = useState(false);

  const [awaitingVerificationEmail, setAwaitingVerificationEmail] = useState<string | null>(
    null
  );
  const [pastedVerifyLink, setPastedVerifyLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateEmailWarning, setDuplicateEmailWarning] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  const completingRef = useRef(false);

  const finalizeVerifiedUser = useCallback(
    async (verifiedUser: User) => {
      if (completingRef.current) return;
      completingRef.current = true;
      try {
        if (optionalPhone.trim()) {
          await ensureUserProfile(verifiedUser, {
            phoneNumber: normalizeIranPhone(optionalPhone),
          });
        }
        setAwaitingVerificationEmail(null);
        setPastedVerifyLink('');
        onAuthenticated(verifiedUser);
        onClose();
      } finally {
        completingRef.current = false;
      }
    },
    [optionalPhone, onAuthenticated, onClose]
  );

  useEffect(() => {
    if (isOpen) {
      const current = auth.currentUser;
      if (current && !isPasswordUserVerified(current) && current.email) {
        setAwaitingVerificationEmail(current.email);
        setEmail(current.email);
      }
    } else {
      setError(null);
      setDuplicateEmailWarning(false);
      setInfo(null);
      setShowPassword(false);
    }
  }, [isOpen]);

  // Automatically poll/re-check verification when tab regains focus or every 4s while waiting
  useEffect(() => {
    if (!isOpen || !awaitingVerificationEmail) return;

    let cancelled = false;
    const checkSilently = async () => {
      if (cancelled || completingRef.current || !auth.currentUser) return;
      try {
        const refreshed = await refreshAuthenticatedUser();
        if (!cancelled && refreshed && isPasswordUserVerified(refreshed)) {
          await finalizeVerifiedUser(refreshed);
        }
      } catch {
        // Ignore silent polling errors
      }
    };

    const handleFocus = () => {
      void checkSilently();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkSilently();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(() => {
      void checkSilently();
    }, 4000);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [isOpen, awaitingVerificationEmail, finalizeVerifiedUser]);

  if (!isOpen) return null;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDuplicateEmailWarning(false);
    setInfo(null);
    setBusy(true);

    try {
      const user =
        emailMode === 'login'
          ? await signInWithEmail(email, password)
          : await registerWithEmail(email, password, displayName);

      if (!isPasswordUserVerified(user)) {
        if (emailMode === 'login') {
          try {
            await resendCurrentUserVerification();
          } catch {
            // Non-blocking if rate-limited
          }
        }
        setAwaitingVerificationEmail(user.email || email.trim());
        setInfo(
          'لینک تایید به ایمیل شما ارسال شد. پس از کلیک روی لینک داخل ایمیل، یا به‌صورت خودکار وارد می‌شوید یا می‌توانید لینک را در کادر پایین وارد کنید.'
        );
        return;
      }

      if (emailMode === 'register' && optionalPhone.trim()) {
        await ensureUserProfile(user, {
          phoneNumber: normalizeIranPhone(optionalPhone),
        });
      }

      setAwaitingVerificationEmail(null);
      onAuthenticated(user);
      onClose();
    } catch (err) {
      setDuplicateEmailWarning(isDuplicateEmailAuthError(err));
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmVerification = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const refreshed = await refreshAuthenticatedUser();
      if (!refreshed || !isPasswordUserVerified(refreshed)) {
        setError(
          'ایمیل شما هنوز تایید نشده است. اگر روی لینک کلیک کرده‌اید اما صفحه‌ای باز نشده، آدرس لینک داخل ایمیل را در کادر پایین جای‌گذاری کرده و دکمه «اعمال تایید لینک» را بزنید.'
        );
        return;
      }

      await finalizeVerifiedUser(refreshed);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPastedLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedVerifyLink.trim()) {
      setError('لطفاً لینک تایید داخل ایمیل را در کادر وارد کنید.');
      return;
    }
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const refreshed = await verifyEmailWithActionLinkOrCode(pastedVerifyLink);
      if (refreshed && isPasswordUserVerified(refreshed)) {
        await finalizeVerifiedUser(refreshed);
        return;
      }
      setInfo('ایمیل با موفقیت تایید شد. لطفاً با ایمیل و رمز عبور وارد شوید.');
      setAwaitingVerificationEmail(null);
      setEmailMode('login');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await resendCurrentUserVerification();
      setInfo('لینک تایید مجدداً به ایمیل شما ارسال شد. پوشه Inbox و Spam را بررسی کنید.');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelVerification = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await signOutAccount();
    } catch {
      // Ignore sign-out errors
    } finally {
      setAwaitingVerificationEmail(null);
      setPastedVerifyLink('');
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
      setAwaitingVerificationEmail(null);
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
                {awaitingVerificationEmail
                  ? 'تایید ایمیل برای تکمیل ثبت‌نام'
                  : 'ورود یا ساخت حساب کاربری'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
                {awaitingVerificationEmail
                  ? 'برای تکمیل ثبت‌نام و ورود به حساب، لینک ارسال‌شده به ایمیلتان را تایید کنید.'
                  : reasonMessage ||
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

        {awaitingVerificationEmail ? (
          <div className="space-y-4">
            <div className="glass-well-sm p-4 rounded-2xl space-y-2.5 text-center">
              <div className="w-12 h-12 mx-auto rounded-2xl glass-btn flex items-center justify-center text-teal-700 dark:text-cyan-300">
                <MailCheck className="w-6 h-6" />
              </div>
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                لینک تایید به ایمیل زیر ارسال شد:
              </p>
              <p
                dir="ltr"
                className="text-xs font-mono font-semibold text-teal-800 dark:text-cyan-300 break-all"
              >
                {awaitingVerificationEmail}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                روی لینک داخل ایمیل (در Inbox یا Spam) کلیک کنید؛ این پنجره به‌صورت
                خودکار وضعیت تایید را بررسی می‌کند و بلافاصله ثبت‌نام را کامل می‌کند.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="glass-well-sm p-3.5 rounded-xl border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-semibold leading-relaxed flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="glass-well-sm p-3.5 rounded-xl text-teal-800 dark:text-cyan-200 text-xs font-medium leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmVerification()}
                className="glass-btn-primary w-full px-4 py-3 min-h-[46px] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                تایید کردم، تکمیل ثبت‌نام
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResendVerification()}
                  className="glass-btn px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 disabled:opacity-60"
                >
                  ارسال مجدد لینک
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCancelVerification()}
                  className="glass-btn px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-300 inline-flex items-center justify-center gap-1 disabled:opacity-60"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  تغییر ایمیل
                </button>
              </div>
            </div>

            {/* Direct Link / Code Verification Fallback */}
            <form
              onSubmit={handleVerifyPastedLink}
              className="glass-well-sm p-3.5 rounded-2xl space-y-2.5"
            >
              <label className="block text-[11px] font-bold text-slate-700 dark:text-zinc-200">
                اگر با کلیک روی لینک ایمیل تغییری ندیدید، لینک داخل ایمیل را اینجا جای‌گذاری کنید:
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={pastedVerifyLink}
                  onChange={(e) => setPastedVerifyLink(e.target.value)}
                  placeholder="https://...firebaseapp.com/__/auth/action?..."
                  className="glass-input flex-1 min-w-0 px-3 py-2 min-h-[40px] rounded-xl text-left text-xs text-slate-900 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  disabled={busy || !pastedVerifyLink.trim()}
                  className="glass-btn px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold text-teal-800 dark:text-cyan-200 inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  اعمال تایید لینک
                </button>
              </div>
            </form>
          </div>
        ) : (
          <>
            {/* Login / Register Toggle */}
            <div className="glass-well-sm grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setEmailMode('login');
                  setError(null);
                  setDuplicateEmailWarning(false);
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
                  setDuplicateEmailWarning(false);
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
              <div
                role="alert"
                className={`glass-well-sm p-3.5 rounded-xl text-xs font-semibold leading-relaxed space-y-2.5 border ${
                  duplicateEmailWarning
                    ? 'border-amber-500/60 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                    : 'border-rose-500/40 text-rose-700 dark:text-rose-300'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                {duplicateEmailWarning && emailMode === 'register' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('login');
                      setError(null);
                      setDuplicateEmailWarning(false);
                      setInfo('حالا می‌توانید با همین ایمیل وارد حساب خود شوید.');
                    }}
                    className="glass-btn px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    رفتن به صفحه ورود با همین ایمیل
                  </button>
                )}
              </div>
            )}

            {info && (
              <div className="glass-well-sm p-3.5 rounded-xl text-teal-800 dark:text-cyan-200 text-xs font-medium leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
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
                  autoComplete="email"
                  aria-invalid={duplicateEmailWarning}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (duplicateEmailWarning) {
                      setDuplicateEmailWarning(false);
                      setError(null);
                    }
                  }}
                  placeholder="name@example.com"
                  className={`glass-input w-full px-3.5 py-2.5 min-h-[44px] rounded-xl text-left text-sm text-slate-900 dark:text-zinc-100 ${
                    duplicateEmailWarning ? 'ring-2 ring-amber-500/70' : ''
                  }`}
                />
                {duplicateEmailWarning && (
                  <p className="mt-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    این ایمیل قبلاً استفاده شده است.
                  </p>
                )}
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
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    required
                    minLength={6}
                    autoComplete={
                      emailMode === 'login' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="glass-input w-full pl-11 pr-3.5 py-2.5 min-h-[44px] rounded-xl text-left text-sm text-slate-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                    className="absolute inset-y-0 left-1.5 my-auto w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {emailMode === 'register' && (
                  <p className="mt-1.5 text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                    پس از ثبت اطلاعات، لینک تایید به ایمیلتان ارسال می‌شود و پس از
                    تایید آن، ثبت‌نام شما کامل می‌گردد.
                  </p>
                )}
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
                  : 'ساخت حساب و ارسال لینک تایید'}
              </button>
            </form>

            {/* Divider + Google Popup */}
            <div className="relative flex items-center py-1">
              <div className="glass-divider flex-grow" />
              <span className="mx-3 text-[11px] text-slate-500 dark:text-zinc-400">
                یا
              </span>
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
          </>
        )}
      </div>
    </div>
  );
};
