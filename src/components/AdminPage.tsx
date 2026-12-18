import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AdminRecord,
  BusinessCard,
  NearbyReportReason,
  NearbyReportRecord,
  PaymentTransaction,
  PlanId,
  UserProfile,
} from '../types';
import {
  adminDeleteCard,
  adminResolveReport,
  adminSetAdminAccess,
  adminToggleCardNearby,
  adminUpdateTransactionStatus,
  adminUpdateUserPlan,
  fetchAdminDashboardData,
} from '../lib/admin';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  isPasswordUserVerified,
  mapFirebaseAuthError,
  refreshAuthenticatedUser,
  reloadCurrentUserProfile,
  resendCurrentUserVerification,
  sendPasswordReset,
  signInWithEmail,
  verifyEmailWithActionLinkOrCode,
} from '../lib/firebaseAuth';
import { getPlanConfig, PLAN_LIST } from '../lib/plans';
import { GUILD_PRESETS } from '../templates/registry';

interface AdminPageProps {
  userProfile: UserProfile | null;
  pendingAdminEmail?: string | null;
  onAdminAuthenticated: (user: User) => Promise<void> | void;
  onAdminPendingVerification: (email: string) => void;
  onSignOut: () => Promise<void> | void;
  onProfileUpdated: () => Promise<void> | void;
  onOpenCard: (slug: string) => void;
  onEditCard: (card: BusinessCard) => void;
  onBack: () => void;
}

type AdminTab = 'users' | 'cards' | 'transactions' | 'reports' | 'admins';

const REPORT_REASON_LABELS: Record<NearbyReportReason, string> = {
  wrong_location: 'موقعیت مکانی نادرست',
  closed_business: 'کسب‌وکار تعطیل شده',
  wrong_contact: 'اطلاعات تماس اشتباه',
  spam: 'محتوای نامعتبر / اسپم',
};

function formatFaDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const AdminPage: React.FC<AdminPageProps> = ({
  userProfile,
  pendingAdminEmail,
  onAdminAuthenticated,
  onAdminPendingVerification,
  onSignOut,
  onProfileUpdated,
  onOpenCard,
  onEditCard,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Admin email/password login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [pastedVerifyLink, setPastedVerifyLink] = useState('');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [cards, setCards] = useState<BusinessCard[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [reports, setReports] = useState<NearbyReportRecord[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);

  const [userSearch, setUserSearch] = useState('');
  const [userPlanFilter, setUserPlanFilter] = useState<'all' | PlanId | 'admin'>('all');
  const [cardSearch, setCardSearch] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState<
    'all' | 'pending' | 'verified' | 'failed'
  >('all');
  const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<string | null>(null);

  const guildNameMap = useMemo(
    () => new Map(GUILD_PRESETS.map((g) => [g.id, g.nameFa])),
    []
  );

  const userMap = useMemo(
    () => new Map(users.map((u) => [u.uid, u])),
    [users]
  );

  const cardMap = useMemo(
    () => new Map(cards.map((c) => [c.id, c])),
    [cards]
  );

  const loadData = useCallback(async () => {
    if (!userProfile?.isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminDashboardData();
      setUsers(data.users);
      setCards(data.cards);
      setTransactions(data.transactions);
      setReports(data.reports);
      setAdmins(data.admins);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در دریافت اطلاعات پنل مدیریت.'
      );
    } finally {
      setLoading(false);
    }
  }, [userProfile?.isAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setError(null);
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setError('لطفاً ایمیل و رمز عبور ادمین را وارد کنید.');
      return;
    }
    setLoginBusy(true);
    setError(null);
    setNotice(null);
    try {
      const user = await signInWithEmail(trimmedEmail, loginPassword);
      setLoginPassword('');
      if (!isPasswordUserVerified(user)) {
        try {
          await resendCurrentUserVerification();
        } catch {
          // Non-blocking if rate-limited
        }
        onAdminPendingVerification(user.email || trimmedEmail);
        showToast(
          'لینک تایید به ایمیل شما ارسال شد. پس از کلیک روی لینک داخل ایمیل، تایید را بررسی کنید.'
        );
        return;
      }
      await onAdminAuthenticated(user);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAdminPasswordReset = async () => {
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      setError('لطفاً ابتدا نشانی ایمیل ادمین را وارد کنید.');
      return;
    }
    setLoginBusy(true);
    setError(null);
    setNotice(null);
    try {
      await sendPasswordReset(trimmedEmail);
      showToast('لینک بازیابی رمز عبور به ایمیل واردشده ارسال شد.');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleVerifyAdminLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedVerifyLink.trim()) {
      setError('لطفاً لینک تایید داخل ایمیل را وارد کنید.');
      return;
    }
    setBusyKey('verify-link');
    setError(null);
    setNotice(null);
    try {
      const refreshed = await verifyEmailWithActionLinkOrCode(pastedVerifyLink);
      if (refreshed && isPasswordUserVerified(refreshed)) {
        setPastedVerifyLink('');
        await onAdminAuthenticated(refreshed);
        return;
      }
      showToast('ایمیل تایید شد؛ لطفاً با ایمیل و رمز عبور وارد شوید.');
      setPastedVerifyLink('');
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setBusyKey(null);
    }
  };

  // Guard 1: Bootstrapped admin signed in, awaiting email verification
  if (pendingAdminEmail || userProfile?.isPendingAdminVerification) {
    const emailToVerify = pendingAdminEmail || userProfile?.email || '';
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="glass-surface rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl glass-well-sm flex items-center justify-center text-amber-600 dark:text-amber-300">
              <MailCheck className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white">
              تایید ایمیل برای فعال‌سازی پنل ادمین
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
              برای حفاظت امنیتی پایگاه‌داده، یک‌بار لینک تایید ارسال‌شده به ایمیل زیر
              را باز کنید تا دسترسی کامل پنل ادمین فعال شود.
            </p>
            {emailToVerify && (
              <p
                dir="ltr"
                className="text-xs font-mono font-semibold text-teal-800 dark:text-cyan-300 break-all"
              >
                {emailToVerify}
              </p>
            )}
          </div>

          {notice && (
            <div className="glass-well-sm p-3 rounded-xl text-xs font-medium text-teal-800 dark:text-cyan-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="glass-well-sm p-3 rounded-xl border border-rose-500/40 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busyKey === 'verify-reload'}
              onClick={async () => {
                setBusyKey('verify-reload');
                setError(null);
                try {
                  if (pendingAdminEmail) {
                    const refreshed = await refreshAuthenticatedUser();
                    if (refreshed && isPasswordUserVerified(refreshed)) {
                      await onAdminAuthenticated(refreshed);
                      return;
                    }
                    setError('ایمیل هنوز تایید نشده است. لطفاً لینک داخل ایمیل را باز کنید.');
                  } else {
                    const reloaded = await reloadCurrentUserProfile();
                    await onProfileUpdated();
                    if (!reloaded?.isAdmin) {
                      setError('ایمیل هنوز تایید نشده است. لطفاً لینک داخل ایمیل را باز کنید.');
                    }
                  }
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'خطا در بررسی وضعیت.');
                } finally {
                  setBusyKey(null);
                }
              }}
              className="glass-btn-primary w-full px-5 py-3 min-h-[46px] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${busyKey === 'verify-reload' ? 'animate-spin' : ''}`}
              />
              بررسی مجدد تایید ایمیل
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busyKey === 'verify-send'}
                onClick={async () => {
                  setBusyKey('verify-send');
                  setError(null);
                  try {
                    await resendCurrentUserVerification();
                    showToast('ایمیل تایید مجدداً ارسال شد. پوشه Inbox و Spam را بررسی کنید.');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'خطا در ارسال ایمیل.');
                  } finally {
                    setBusyKey(null);
                  }
                }}
                className="glass-btn px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 disabled:opacity-60"
              >
                ارسال مجدد لینک تایید
              </button>
              <button
                type="button"
                disabled={busyKey === 'verify-signout'}
                onClick={async () => {
                  setBusyKey('verify-signout');
                  setError(null);
                  setNotice(null);
                  try {
                    await onSignOut();
                  } finally {
                    setBusyKey(null);
                  }
                }}
                className="glass-btn px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-300 inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                خروج / تغییر حساب
              </button>
            </div>
          </div>

          <form
            onSubmit={handleVerifyAdminLink}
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
                disabled={busyKey === 'verify-link' || !pastedVerifyLink.trim()}
                className="glass-btn px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold text-teal-800 dark:text-cyan-200 inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <Link2 className="w-3.5 h-3.5" />
                اعمال تایید
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  // Guard 2: Not signed in — Dedicated Email & Password Admin Login Form
  if (!userProfile) {
    return (
      <main className="max-w-md mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="glass-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            <div className="w-14 h-14 mx-auto rounded-2xl glass-well-sm flex items-center justify-center text-teal-700 dark:text-cyan-300">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white">
              ورود به پنل ادمین DigiVcard
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
              برای دسترسی به مدیریت کاربران، کارت‌ها، تراکنش‌ها و گزارش‌ها، با ایمیل
              و رمز عبور مدیر وارد شوید.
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

          {notice && (
            <div className="glass-well-sm p-3.5 rounded-xl text-teal-800 dark:text-cyan-200 text-xs font-medium leading-relaxed flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-login-email"
                className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5"
              >
                ایمیل ادمین
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-login-email"
                  type="email"
                  dir="ltr"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="glass-input w-full pr-10 pl-3.5 py-2.5 min-h-[46px] rounded-xl text-left text-sm text-slate-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="admin-login-password"
                  className="text-xs font-semibold text-slate-700 dark:text-zinc-300"
                >
                  رمز عبور
                </label>
                <button
                  type="button"
                  disabled={loginBusy}
                  onClick={() => void handleAdminPasswordReset()}
                  className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 hover:text-teal-700 dark:hover:text-cyan-300 disabled:opacity-50"
                >
                  فراموشی رمز عبور
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  dir="ltr"
                  required
                  minLength={6}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input w-full pr-10 pl-11 py-2.5 min-h-[46px] rounded-xl text-left text-sm text-slate-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  aria-label={showLoginPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                  className="absolute inset-y-0 left-1.5 my-auto w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  {showLoginPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginBusy}
              className="glass-btn-primary w-full px-5 py-3 min-h-[48px] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4" />
              {loginBusy ? 'در حال بررسی اطلاعات...' : 'ورود به پنل ادمین'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBack}
            className="glass-btn w-full px-5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            بازگشت به صفحه اصلی
          </button>
        </div>
      </main>
    );
  }

  // Guard 3: Non-admin user
  if (!userProfile.isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-12">
        <div className="glass-surface rounded-3xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl glass-well-sm flex items-center justify-center text-rose-600 dark:text-rose-300">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white">
            دسترسی غیرمجاز
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
            حساب فعلی ({userProfile.email || userProfile.uid}) مجوز دسترسی به پنل
            مدیریت سامانه را ندارد.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={busyKey === 'switch-admin'}
              onClick={async () => {
                setBusyKey('switch-admin');
                setError(null);
                setNotice(null);
                try {
                  await onSignOut();
                } finally {
                  setBusyKey(null);
                }
              }}
              className="glass-btn-primary px-5 py-3 min-h-[46px] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <LogOut className="w-4 h-4" />
              خروج و ورود با حساب ادمین
            </button>
            <button
              type="button"
              onClick={onBack}
              className="glass-btn px-5 py-3 min-h-[46px] rounded-xl text-sm font-semibold text-slate-700 dark:text-zinc-200"
            >
              بازگشت به خانه
            </button>
          </div>
        </div>
      </main>
    );
  }

  const proUsersCount = users.filter((u) => u.plan !== 'free').length;
  const verifiedRevenue = transactions
    .filter((t) => t.status === 'verified')
    .reduce((sum, t) => sum + (t.amountToman || 0), 0);

  const filteredUsers = users.filter((u) => {
    if (userPlanFilter === 'admin' && !u.isAdmin) return false;
    if (userPlanFilter === 'free' && u.plan !== 'free') return false;
    if (
      userPlanFilter === 'pro' &&
      u.plan !== 'pro' &&
      u.plan !== 'enterprise'
    ) {
      return false;
    }
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phoneNumber || '').toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const filteredCards = cards.filter((c) => {
    const q = cardSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.fullName.toLowerCase().includes(q) ||
      (c.companyName || '').toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.ownerId || '').toLowerCase().includes(q)
    );
  });

  const filteredTransactions = transactions.filter((t) => {
    if (txStatusFilter === 'all') return true;
    return t.status === txStatusFilter;
  });

  const handlePlanChange = async (uid: string, planId: PlanId) => {
    setBusyKey(`plan-${uid}`);
    setError(null);
    try {
      await adminUpdateUserPlan(uid, planId);
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, plan: planId } : u))
      );
      if (uid === userProfile.uid) {
        await onProfileUpdated();
      }
      showToast(`پلن کاربر با موفقیت به «${getPlanConfig(planId).nameFa}» تغییر یافت.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تغییر پلن کاربر.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAdmin = async (targetUser: UserProfile, grant: boolean) => {
    setBusyKey(`admin-${targetUser.uid}`);
    setError(null);
    try {
      await adminSetAdminAccess(targetUser, grant);
      await loadData();
      showToast(
        grant
          ? `دسترسی ادمین برای ${targetUser.email || targetUser.uid} فعال شد.`
          : `دسترسی ادمین برای ${targetUser.email || targetUser.uid} لغو شد.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تغییر سطح دسترسی.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleNearby = async (card: BusinessCard) => {
    const nextVisible = card.nearbyVisible === false;
    setBusyKey(`nearby-${card.id}`);
    setError(null);
    try {
      const updated = await adminToggleCardNearby(card, nextVisible);
      setCards((prev) => prev.map((c) => (c.id === card.id ? updated : c)));
      showToast(
        nextVisible
          ? `کارت «${card.fullName}» در بخش نزدیک من فعال شد.`
          : `کارت «${card.fullName}» از بخش نزدیک من مخفی شد.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تغییر وضعیت نمایش مکانی.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    setBusyKey(`del-card-${cardId}`);
    setError(null);
    try {
      await adminDeleteCard(cardId);
      setCards((prev) => prev.filter((c) => c.id !== cardId));
      setConfirmDeleteCardId(null);
      showToast('کارت ویزیت و شناسه‌های مرتبط با آن با موفقیت حذف شدند.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در حذف کارت ویزیت.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateTx = async (
    tx: PaymentTransaction,
    status: 'verified' | 'failed'
  ) => {
    setBusyKey(`tx-${tx.id}`);
    setError(null);
    try {
      await adminUpdateTransactionStatus(tx, status);
      await loadData();
      showToast(
        status === 'verified'
          ? 'تراکنش تایید شد و اشتراک کاربر فعال گردید.'
          : 'تراکنش به عنوان ناموفق ثبت شد.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بروزرسانی تراکنش.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResolveReport = async (reportId: string) => {
    setBusyKey(`rep-${reportId}`);
    setError(null);
    try {
      await adminResolveReport(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      showToast('گزارش بررسی و بسته شد.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بستن گزارش.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Header Banner */}
      <section className="glass-surface rounded-3xl p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-teal-700 dark:text-cyan-300">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>مدیریت کامل سامانه · {userProfile.email || userProfile.uid}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white">
            پنل مدیریت DigiVcard
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
            مدیریت کاربران، ارتقای اشتراک‌ها، ویرایش و حذف کارت‌ها، بررسی تراکنش‌ها و
            رسیدگی به گزارش‌ها.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="glass-btn px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            بروزرسانی
          </button>
          <button
            type="button"
            onClick={onBack}
            className="glass-btn px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5"
          >
            <ArrowRight className="w-4 h-4" />
            بازگشت به سایت
          </button>
        </div>
      </section>

      {/* Alerts */}
      {error && (
        <div className="glass-well-sm p-3.5 rounded-2xl text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="glass-well-sm p-3.5 rounded-2xl text-teal-800 dark:text-cyan-200 text-xs sm:text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* KPI Overview */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-slate-600 dark:text-zinc-400">کل کاربران</div>
          <div className="text-2xl font-black text-slate-950 dark:text-white">
            {users.length.toLocaleString('fa-IR')}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-slate-600 dark:text-zinc-400">اشتراک‌های ویژه</div>
          <div className="text-2xl font-black text-teal-700 dark:text-cyan-300">
            {proUsersCount.toLocaleString('fa-IR')}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-slate-600 dark:text-zinc-400">کارت‌های منتشرشده</div>
          <div className="text-2xl font-black text-slate-950 dark:text-white">
            {cards.length.toLocaleString('fa-IR')}
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-slate-600 dark:text-zinc-400">درآمد تاییدشده</div>
          <div className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300">
            {verifiedRevenue.toLocaleString('fa-IR')}{' '}
            <span className="text-xs font-semibold">تومان</span>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-4 space-y-1 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-600 dark:text-zinc-400">گزارش‌های باز</div>
          <div className="text-2xl font-black text-amber-700 dark:text-amber-300">
            {reports.length.toLocaleString('fa-IR')}
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav
        aria-label="بخش‌های پنل مدیریت"
        className="glass-well-sm p-1.5 rounded-2xl flex flex-wrap gap-1.5"
      >
        {(
          [
            { id: 'users', label: 'کاربران و اشتراک‌ها', count: users.length, icon: Users },
            { id: 'cards', label: 'کارت‌های ویزیت', count: cards.length, icon: LayoutGrid },
            { id: 'transactions', label: 'تراکنش‌ها', count: transactions.length, icon: CreditCard },
            { id: 'reports', label: 'گزارش‌ها', count: reports.length, icon: Flag },
            { id: 'admins', label: 'مدیران', count: admins.length + 1, icon: ShieldCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-[130px] px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                active
                  ? 'glass-segment-active text-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              <span className="opacity-75">({tab.count.toLocaleString('fa-IR')})</span>
            </button>
          );
        })}
      </nav>

      {/* Tab Content */}
      {activeTab === 'users' && (
        <section className="glass-surface rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="جستجو بر اساس نام، ایمیل، موبایل یا شناسه کاربر..."
                className="glass-input w-full pr-10 pl-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm text-slate-900 dark:text-zinc-100"
              />
            </div>
            <select
              value={userPlanFilter}
              onChange={(e) =>
                setUserPlanFilter(e.target.value as 'all' | PlanId | 'admin')
              }
              aria-label="فیلتر پلن کاربران"
              className="glass-input px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold text-slate-900 dark:text-zinc-100"
            >
              <option value="all">همه کاربران</option>
              <option value="free">پلن رایگان</option>
              <option value="pro">پلن حرفه‌ای</option>
              <option value="admin">فقط مدیران</option>
            </select>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="glass-well-sm p-8 rounded-2xl text-center text-sm text-slate-600 dark:text-zinc-400">
              کاربری با این مشخصات یافت نشد.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const isBootstrap =
                  (u.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
                const isSelf = u.uid === userProfile.uid;
                const userCardsCount = cards.filter((c) => c.ownerId === u.uid).length;
                return (
                  <div
                    key={u.uid}
                    className="glass-well-sm rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-950 dark:text-white">
                          {u.displayName || 'کاربر بدون نام'}
                        </span>
                        {u.isAdmin && (
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-teal-500/15 text-teal-800 dark:text-cyan-300">
                            {isBootstrap ? 'ادمین اصلی' : 'ادمین'}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-500/10 text-slate-700 dark:text-zinc-300">
                          {userCardsCount.toLocaleString('fa-IR')} کارت
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-zinc-300">
                        <span dir="ltr">{u.email || 'بدون ایمیل'}</span>
                        {u.phoneNumber && <span dir="ltr">{u.phoneNumber}</span>}
                        <span className="opacity-70" dir="ltr">
                          UID: {u.uid.slice(0, 10)}…
                        </span>
                        <span>عضویت: {formatFaDate(u.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={getPlanConfig(u.plan).id}
                        disabled={busyKey === `plan-${u.uid}`}
                        onChange={(e) =>
                          void handlePlanChange(u.uid, e.target.value as PlanId)
                        }
                        aria-label={`تغییر پلن ${u.email || u.uid}`}
                        className="glass-input px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-slate-900 dark:text-zinc-100"
                      >
                        {PLAN_LIST.map((p) => (
                          <option key={p.id} value={p.id}>
                            پلن {p.nameFa}
                          </option>
                        ))}
                      </select>

                      {!isBootstrap && !isSelf && (
                        <button
                          type="button"
                          disabled={busyKey === `admin-${u.uid}`}
                          onClick={() => void handleToggleAdmin(u, !u.isAdmin)}
                          className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all disabled:opacity-60 ${
                            u.isAdmin
                              ? 'glass-btn text-rose-700 dark:text-rose-300'
                              : 'glass-btn text-teal-800 dark:text-cyan-300'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {u.isAdmin ? 'لغو ادمین' : 'اعطای ادمین'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'cards' && (
        <section className="glass-surface rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={cardSearch}
              onChange={(e) => setCardSearch(e.target.value)}
              placeholder="جستجوی کارت بر اساس نام، کسب‌وکار، نامک (/slug)، شماره تماس یا شناسه مالک..."
              className="glass-input w-full pr-10 pl-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm text-slate-900 dark:text-zinc-100"
            />
          </div>

          {filteredCards.length === 0 ? (
            <div className="glass-well-sm p-8 rounded-2xl text-center text-sm text-slate-600 dark:text-zinc-400">
              کارتی با این مشخصات یافت نشد.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCards.map((card) => {
                const owner = card.ownerId ? userMap.get(card.ownerId) : undefined;
                const isConfirming = confirmDeleteCardId === card.id;
                return (
                  <div
                    key={card.id}
                    className="glass-well-sm rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-950 dark:text-white">
                          {card.fullName}
                        </span>
                        {card.companyName && (
                          <span className="text-xs text-slate-600 dark:text-zinc-300">
                            · {card.companyName}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-500/10 text-slate-700 dark:text-zinc-300">
                          {guildNameMap.get(card.guild) || card.guild}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-zinc-300">
                        <span dir="ltr">/c/{card.slug}</span>
                        <span dir="ltr">{card.phone}</span>
                        <span>
                          مالک: {owner?.email || owner?.displayName || card.ownerId || '—'}
                        </span>
                        <span>بروزرسانی: {formatFaDate(card.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenCard(card.slug)}
                        className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-slate-800 dark:text-zinc-100 inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        مشاهده
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditCard(card)}
                        className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-teal-800 dark:text-cyan-300 inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        ویرایش
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `nearby-${card.id}`}
                        onClick={() => void handleToggleNearby(card)}
                        className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        {card.nearbyVisible !== false ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
                            <span>نزدیک من: فعال</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            <span>نزدیک من: مخفی</span>
                          </>
                        )}
                      </button>

                      {!isConfirming ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCardId(card.id)}
                          className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          حذف
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === `del-card-${card.id}`}
                            onClick={() => void handleDeleteCard(card.id)}
                            className="px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            تایید حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCardId(null)}
                            className="glass-btn px-2.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold"
                          >
                            انصراف
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'transactions' && (
        <section className="glass-surface rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              تراکنش‌های پرداخت اشتراک
            </h2>
            <select
              value={txStatusFilter}
              onChange={(e) =>
                setTxStatusFilter(
                  e.target.value as 'all' | 'pending' | 'verified' | 'failed'
                )
              }
              aria-label="فیلتر وضعیت تراکنش‌ها"
              className="glass-input px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold text-slate-900 dark:text-zinc-100"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="pending">در انتظار تایید</option>
              <option value="verified">تایید شده</option>
              <option value="failed">ناموفق</option>
            </select>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="glass-well-sm p-8 rounded-2xl text-center text-sm text-slate-600 dark:text-zinc-400">
              تراکنشی ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTransactions.map((tx) => {
                const owner = userMap.get(tx.userId);
                return (
                  <div
                    key={tx.id}
                    className="glass-well-sm rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-950 dark:text-white">
                          پلن {getPlanConfig(tx.planId).nameFa} ·{' '}
                          {tx.amountToman.toLocaleString('fa-IR')} تومان
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                            tx.status === 'verified'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : tx.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {tx.status === 'verified'
                            ? 'تایید شده'
                            : tx.status === 'failed'
                            ? 'ناموفق'
                            : 'در انتظار'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-zinc-300">
                        <span>
                          کاربر: {owner?.email || owner?.displayName || tx.userId}
                        </span>
                        <span>درگاه: {tx.gateway}</span>
                        {tx.refId && <span dir="ltr">Ref: {tx.refId}</span>}
                        <span>تاریخ: {formatFaDate(tx.createdAt)}</span>
                      </div>
                    </div>

                    {tx.status !== 'verified' && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyKey === `tx-${tx.id}`}
                          onClick={() => void handleUpdateTx(tx, 'verified')}
                          className="glass-btn-primary px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          تایید و فعال‌سازی پلن
                        </button>
                        {tx.status === 'pending' && (
                          <button
                            type="button"
                            disabled={busyKey === `tx-${tx.id}`}
                            onClick={() => void handleUpdateTx(tx, 'failed')}
                            className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            رد تراکنش
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'reports' && (
        <section className="glass-surface rounded-3xl p-4 sm:p-6 space-y-4">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
            گزارش‌های ثبت‌شده روی کارت‌های نزدیک من
          </h2>

          {reports.length === 0 ? (
            <div className="glass-well-sm p-8 rounded-2xl text-center text-sm text-slate-600 dark:text-zinc-400">
              در حال حاضر گزارش بازی برای بررسی وجود ندارد.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => {
                const reportedCard = cardMap.get(rep.cardId);
                return (
                  <div
                    key={rep.id}
                    className="glass-well-sm rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          {REPORT_REASON_LABELS[rep.reason] || rep.reason}
                        </span>
                        <span className="font-extrabold text-sm text-slate-950 dark:text-white">
                          {reportedCard
                            ? reportedCard.fullName
                            : `شناسه کارت: ${rep.cardId}`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-zinc-300">
                        <span dir="ltr">گزارش‌دهنده: {rep.reporterId}</span>
                        <span>تاریخ: {formatFaDate(rep.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {reportedCard && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenCard(reportedCard.slug)}
                            className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            مشاهده کارت
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditCard(reportedCard)}
                            className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-teal-800 dark:text-cyan-300 inline-flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            ویرایش کارت
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busyKey === `rep-${rep.id}`}
                        onClick={() => void handleResolveReport(rep.id)}
                        className="glass-btn-primary px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        بستن گزارش
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'admins' && (
        <section className="glass-surface rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                مدیران دارای دسترسی کامل
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                برای افزودن ادمین جدید، از تب «کاربران و اشتراک‌ها» دکمه «اعطای ادمین»
                را برای کاربر مورد نظر بزنید.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="glass-well-sm rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-slate-950 dark:text-white">
                    مدیر اصلی سامانه (Bootstrap Admin)
                  </span>
                  <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-teal-500/15 text-teal-800 dark:text-cyan-300">
                    دسترسی دائمی
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-zinc-300" dir="ltr">
                  {BOOTSTRAP_ADMIN_EMAIL}
                </div>
              </div>
            </div>

            {admins.map((adm) => {
              const targetUser = userMap.get(adm.uid) || {
                uid: adm.uid,
                email: adm.email,
                displayName: adm.displayName,
                plan: 'free' as PlanId,
                createdAt: adm.createdAt,
                updatedAt: adm.updatedAt,
              };
              const isSelf = adm.uid === userProfile.uid;
              return (
                <div
                  key={adm.uid}
                  className="glass-well-sm rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="font-extrabold text-sm text-slate-950 dark:text-white">
                      {adm.displayName || adm.email || adm.uid}
                    </div>
                    <div className="flex flex-wrap gap-x-4 text-xs text-slate-600 dark:text-zinc-300">
                      {adm.email && <span dir="ltr">{adm.email}</span>}
                      <span dir="ltr">UID: {adm.uid}</span>
                    </div>
                  </div>
                  {!isSelf && (
                    <button
                      type="button"
                      disabled={busyKey === `admin-${adm.uid}`}
                      onClick={() => void handleToggleAdmin(targetUser, false)}
                      className="glass-btn px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 disabled:opacity-60"
                    >
                      لغو دسترسی ادمین
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
};
